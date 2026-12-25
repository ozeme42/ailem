
"use client";

import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { ArrowUpDown, BookOpen, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { z } from "zod";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { onBooksUpdate, addBook, updateBook, deleteBook, updateTags, onTagsUpdate } from "@/lib/dataService";
import type { Book } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookForm, BookFormData, bookFormSchema, normalizeBookCoverUri } from "@/components/new-book-form";
import { BookCoverImage } from "@/components/book-cover-image";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type SortKey = keyof Book | null;

export function AllBooksClient() {
  const [books, setBooks] = React.useState<Book[]>([]);
  const [allTags, setAllTags] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  
  // Filtering states
  const [searchTerm, setSearchTerm] = React.useState("");
  const [showOnlyChildrenBooks, setShowOnlyChildrenBooks] = React.useState(false);
  const [selectedTags, setSelectedTags] = React.useState<string[]>([]);
  
  const [sortKey, setSortKey] = React.useState<SortKey>(null);
  const [sortDirection, setSortDirection] = React.useState<'asc' | 'desc'>('asc');

  const [editingBook, setEditingBook] = React.useState<Book | null>(null);
  const [isAddNewOpen, setIsAddNewOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  
  const { toast } = useToast();
  const formMethods = useForm<BookFormData>({ resolver: zodResolver(bookFormSchema) });


  React.useEffect(() => {
    const unsubscribeBooks = onBooksUpdate((allBooks) => {
      setBooks(allBooks);
      setLoading(false);
    });
    const unsubscribeTags = onTagsUpdate("libraryTags", setAllTags);
    return () => {
        unsubscribeBooks();
        unsubscribeTags();
    };
  }, []);

  const handleOpenEditDialog = React.useCallback((bookToEdit: Book) => {
    setIsAddNewOpen(false);
    setEditingBook(bookToEdit);
    formMethods.reset({
        title: bookToEdit.title,
        author: bookToEdit.author,
        pageCount: bookToEdit.pageCount,
        image: normalizeBookCoverUri(bookToEdit.image) || bookToEdit.image || '',
        isForChildren: bookToEdit.isForChildren,
        tags: bookToEdit.tags || [],
        description: bookToEdit.description || '',
        rating: bookToEdit.rating || 0,
    });
  }, [formMethods]);

  const handleOpenNewDialog = React.useCallback(() => {
    setEditingBook(null);
    formMethods.reset({
        title: '',
        author: '',
        pageCount: undefined,
        image: '',
        isForChildren: showOnlyChildrenBooks,
        tags: [],
        description: '',
        rating: 0,
    });
    setIsAddNewOpen(true);
  }, [formMethods, showOnlyChildrenBooks]);

  const handleUpdateBook = async (formData: BookFormData) => {
      setIsSubmitting(true);
      try {
          const bookData: any = {
            ...formData,
            image: normalizeBookCoverUri(formData.image) || (formData.image?.startsWith('data:image/') ? formData.image : '') || 'https://placehold.co/300x450.png',
          };
          if (bookData.pageCount === undefined) {
            delete bookData.pageCount;
          }
          const newTags = new Set([...allTags, ...(bookData.tags || [])]);
          await updateTags("libraryTags", Array.from(newTags));
          if (editingBook) {
            await updateBook(editingBook.id, bookData);
            toast({ title: "Kitap Güncellendi ✅" });
            setEditingBook(null);
          } else {
            await addBook({
              type: 'Kitap',
              rating: 0,
              description: '',
              isForChildren: false,
              readers: [],
              ...bookData,
            });
            toast({ title: "Kitap Eklendi 📚" });
            setIsAddNewOpen(false);
          }
      } catch (e: any) {
          console.error(e);
          toast({ title: "❌ Hata", description: "İşlem sırasında bir hata oluştu.", variant: 'destructive' });
      } finally {
          setIsSubmitting(false);
      }
  };


  const sortedAndFilteredBooks = React.useMemo(() => {
    let filtered = books
      .filter(book => {
          // Search term filter
          const searchLower = searchTerm.toLowerCase();
          const searchMatch = searchLower === '' ||
            book.title.toLowerCase().includes(searchLower) ||
            (book.author && book.author.toLowerCase().includes(searchLower));
          
          // Children's book filter (legacy books without the field count as adult)
          const childrenMatch = Boolean(book.isForChildren) === showOnlyChildrenBooks;

          // Tags filter
          const tagsMatch = selectedTags.length === 0 || 
            selectedTags.every(filterTag => (book.tags || []).includes(filterTag));
          
          return searchMatch && childrenMatch && tagsMatch;
      });

    if (sortKey) {
        filtered.sort((a, b) => {
            const valA = a[sortKey as keyof Book];
            const valB = b[sortKey as keyof Book];
            
            if (valA === undefined || valA === null) return 1;
            if (valB === undefined || valB === null) return -1;
            
            if (typeof valA === 'string' && typeof valB === 'string') {
                return sortDirection === 'asc' ? valA.localeCompare(valB, 'tr') : valB.localeCompare(valA, 'tr');
            }
            if (typeof valA === 'number' && typeof valB === 'number') {
                return sortDirection === 'asc' ? valA - valB : valB - valA;
            }
            return 0;
        });
    }

    return filtered;
  }, [books, searchTerm, sortKey, sortDirection, showOnlyChildrenBooks, selectedTags]);

  const handleSort = (key: SortKey) => {
      if (sortKey === key) {
          setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
      } else {
          setSortKey(key);
          setSortDirection('asc');
      }
  }

  const getSortIcon = (key: SortKey) => {
      if (sortKey !== key) {
          return <ArrowUpDown className="ml-2 h-4 w-4" />;
      }
      return sortDirection === 'asc' ? <ArrowUpDown className="ml-2 h-4 w-4" /> : <ArrowUpDown className="ml-2 h-4 w-4" />; // Could use ArrowUp/Down for more clarity
  };
  
  const handleTagSelect = (tag: string) => {
    setSelectedTags(prev => 
        prev.includes(tag) 
            ? prev.filter(t => t !== tag) 
            : [...prev, tag]
    );
  };

  const hasActiveFilters =
    searchTerm.trim().length > 0 || showOnlyChildrenBooks || selectedTags.length > 0;

  const clearFilters = () => {
    setSearchTerm("");
    setShowOnlyChildrenBooks(false);
    setSelectedTags([]);
  };

  const sortedTags = React.useMemo(
    () => Array.from(new Set(allTags.map(t => String(t).trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'tr')),
    [allTags]
  );

  const handleDeleteEditingBook = async () => {
    if (!editingBook) return;
    const message = `"${editingBook.title}" kitabını kütüphaneden ve tüm üyelerin okuma listelerinden tamamen silmek istediğinize emin misiniz?`;
    if (!window.confirm(message)) return;
    setIsSubmitting(true);
    try {
      await deleteBook(editingBook.id);
      toast({ title: "Kitap Silindi", description: `"${editingBook.title}" kaldırıldı.` });
      setEditingBook(null);
    } catch {
      toast({ title: "❌ Hata", description: "Kitap silinirken bir hata oluştu.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <>
      <div className="space-y-6">
        <PageHeader title="Tüm Kitaplar">
          <Button onClick={handleOpenNewDialog} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs">
            <Plus className="w-4 h-4 mr-1" /> Yeni Kitap Ekle
          </Button>
        </PageHeader>

        <div className="space-y-4">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative w-full flex-grow">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="Başlık veya yazar ara..." 
                    className="pl-10"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between sm:justify-start gap-4">
                  <div className="flex items-center space-x-2">
                    <Switch 
                        id="children-books-only"
                        checked={showOnlyChildrenBooks}
                        onCheckedChange={setShowOnlyChildrenBooks}
                    />
                    <Label htmlFor="children-books-only">Sadece Çocuk</Label>
                  </div>
                  {hasActiveFilters && (
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="font-semibold">
                      <X className="mr-1 h-4 w-4" /> Temizle
                    </Button>
                  )}
                </div>
              </div>

              {sortedTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Raflar</span>
                  {sortedTags.map(tag => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleTagSelect(tag)}
                        className={cn(
                          "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                          active
                            ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                            : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            {sortedAndFilteredBooks.length} kitap{hasActiveFilters ? " (filtreli)" : ""}
          </p>
        </div>
        
        <Card>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[80px]">Kapak</TableHead>
                        <TableHead><Button variant="ghost" onClick={() => handleSort('title')}>Başlık {getSortIcon('title')}</Button></TableHead>
                        <TableHead><Button variant="ghost" onClick={() => handleSort('author')}>Yazar {getSortIcon('author')}</Button></TableHead>
                        <TableHead className="text-center"><Button variant="ghost" onClick={() => handleSort('pageCount')}>Sayfa {getSortIcon('pageCount')}</Button></TableHead>
                        <TableHead>Raflar</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortedAndFilteredBooks.map(book => (
                        <TableRow key={book.id} onClick={() => handleOpenEditDialog(book)} className="cursor-pointer">
                            <TableCell>
                                <div className="w-10 h-14 rounded-md overflow-hidden shadow-xs">
                                  <BookCoverImage uri={book.image} title={book.title} compact hideFallbackText />
                                </div>
                            </TableCell>
                            <TableCell className="font-medium">{book.title}</TableCell>
                            <TableCell>{book.author}</TableCell>
                            <TableCell className="text-center">{book.pageCount}</TableCell>
                            <TableCell>
                                <div className="flex flex-wrap gap-1">
                                    {book.tags?.map(tag => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                                </div>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
             {loading && (
                <div className="p-10 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></div>
            )}
            {!loading && sortedAndFilteredBooks.length === 0 && (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                        <BookOpen className="h-7 w-7" />
                    </div>
                    <p className="text-base font-black text-slate-800 dark:text-slate-100">Kitap bulunamadı</p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                        {hasActiveFilters
                            ? "Arama ve filtrelerle eşleşen bir kitap yok. Filtreleri temizleyip tekrar deneyin."
                            : "Kataloğa henüz kitap eklenmemiş. İlk kitabı ekleyerek başlayın."}
                    </p>
                    <Button
                        variant={hasActiveFilters ? "outline" : "default"}
                        onClick={hasActiveFilters ? clearFilters : handleOpenNewDialog}
                        className={cn(
                            "mt-4 rounded-xl font-bold",
                            !hasActiveFilters && "bg-emerald-600 text-white hover:bg-emerald-700"
                        )}
                    >
                        {hasActiveFilters ? "Filtreleri Temizle" : "Yeni Kitap Ekle"}
                    </Button>
                </div>
            )}
        </Card>

      </div>
        
        <Dialog open={!!editingBook || isAddNewOpen} onOpenChange={(open) => { if (!open) { setEditingBook(null); setIsAddNewOpen(false); } }}>
          <DialogContent className="w-[95vw] md:max-w-3xl flex flex-col max-h-[90dvh] rounded-[2rem] p-0 overflow-hidden bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            <FormProvider {...formMethods}>
              <form
                id="book-form"
                onSubmit={formMethods.handleSubmit(handleUpdateBook)}
                className="flex flex-col min-h-0 flex-1"
              >
                <DialogHeader className="p-6 pb-4 shrink-0 border-b border-slate-100 dark:border-slate-800">
                  <DialogTitle className="text-xl font-black text-slate-800 dark:text-slate-100">{editingBook ? "Kitabı Düzenle" : "Yeni Kitap Ekle"}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto p-6 flex-1 min-h-0">
                  <BookForm existingTags={allTags} isEditing={!!editingBook} />
                </div>
                <DialogFooter className="p-4 shrink-0 border-t border-slate-100 dark:border-slate-800 flex flex-row items-center justify-end gap-2 sm:gap-3">
                  {editingBook && (
                    <Button
                      variant="destructive"
                      type="button"
                      onClick={handleDeleteEditingBook}
                      disabled={isSubmitting}
                      className="rounded-xl font-bold sm:mr-auto"
                    >
                      <Trash2 className="mr-1.5 h-4 w-4" /> Kitabı Sil
                    </Button>
                  )}
                  <Button variant="ghost" type="button" onClick={() => { setEditingBook(null); setIsAddNewOpen(false); }} disabled={isSubmitting} className="rounded-xl font-bold px-5">İptal</Button>
                  <Button type="submit" disabled={isSubmitting} className="rounded-xl font-bold px-6 bg-emerald-600 text-white hover:bg-emerald-700 shadow-md">
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {editingBook ? "Değişiklikleri Kaydet" : "Kitabı Ekle"}
                  </Button>
                </DialogFooter>
              </form>
            </FormProvider>
          </DialogContent>
      </Dialog>
    </>
  );
}
