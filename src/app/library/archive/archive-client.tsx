"use client";

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';

import {
  Loader2, Plus, Search, Trash2, Library, FilePlus,
  Edit, ChevronRight, Settings, Download, MoreVertical,
  FolderOpen, BookOpen, ArrowLeft, LayoutGrid, LayoutList,
  Columns, Sparkles, RefreshCw, ImageOff, UserPlus, Check, X
} from 'lucide-react';

import { Book } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { FormProvider as _unused } from 'react-hook-form';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';

import { migrateImage } from '@/ai/flows/migrate-image-flow';
import {
  onBooksUpdate, onTagsUpdate, addBook, updateBook, deleteBook,
  updateTags, addBookToMemberLibrary, addLibraryCategory,
  renameLibraryCategory, deleteLibraryCategory
} from '@/lib/dataService';
import { useAuth } from '@/components/auth-provider';
import { BookDetailDialog } from '@/components/book-detail-dialog';
import { BookCoverImage } from '@/components/book-cover-image';
import { BookForm, BookFormData, bookFormSchema, normalizeBookCoverUri } from '@/components/new-book-form';
import { cn } from "@/lib/utils";

async function findBookCoverOnline(book: Book): Promise<string | null> {
  const titleOnly = (book.title || '').trim();
  const withAuthor = `${titleOnly} ${book.author || ''}`.trim();
  if (!titleOnly) return null;

  try {
    const gbRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(withAuthor)}&maxResults=3`);
    if (gbRes.ok) {
      const gbData = await gbRes.json();
      for (const item of gbData?.items || []) {
        const links = item?.volumeInfo?.imageLinks;
        const norm = normalizeBookCoverUri(links?.thumbnail || links?.smallThumbnail);
        if (norm) return norm;
      }
    }
  } catch {}

  try {
    const olRes = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(withAuthor)}&limit=5&fields=cover_i`);
    if (olRes.ok) {
      const olData = await olRes.json();
      const hit = (olData?.docs || []).find((d: any) => d?.cover_i);
      if (hit?.cover_i) return `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg`;
    }
  } catch {}

  return null;
}

export function ArchiveClient() {
  const router = useRouter();
  const { familyId, familyMembers } = useAuth();
  const { toast } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);

  const [isAddBookDialogOpen, setIsAddBookDialogOpen] = useState(false);
  const [isBulkJsonDialogOpen, setIsBulkJsonDialogOpen] = useState(false);
  const [bulkJsonText, setBulkJsonText] = useState('');

  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [viewingBook, setViewingBook] = useState<Book | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [view, setView] = useState<'books' | 'management'>('books');
  const [layoutMode, setLayoutMode] = useState<'shelves' | 'grid' | 'list'>('shelves');
  const [localSearchQuery, setLocalSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("adults");
  const [onlyMissingCovers, setOnlyMissingCovers] = useState(false);

  // Batch auto-cover recovery
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ scanned: 0, total: 0, updated: 0 });
  const batchCancelRef = useRef(false);

  // Category Management
  const [newShelfName, setNewShelfName] = useState('');
  const [renamingTag, setRenamingTag] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const formMethods = useForm<BookFormData>({ resolver: zodResolver(bookFormSchema) });

  useEffect(() => {
    const unsubscribeBooks = onBooksUpdate(setBooks);
    const unsubscribeTags = onTagsUpdate("libraryTags", setAllTags);
    return () => {
      unsubscribeBooks();
      unsubscribeTags();
    };
  }, []);

  const missingCoverBooks = useMemo(
    () => books.filter((b) => !normalizeBookCoverUri(b.image)),
    [books]
  );

  const handleOpenAddDialog = useCallback((initialData: Partial<Book> | null = null) => {
    const isEdit = !!(initialData && 'id' in initialData && initialData.id);
    setEditingBook(isEdit ? (initialData as Book) : null);
    formMethods.reset({
      title: initialData?.title || '',
      author: initialData?.author || '',
      pageCount: initialData?.pageCount,
      image: normalizeBookCoverUri(initialData?.image) || (initialData?.image?.startsWith('data:image/') ? initialData.image : ''),
      isForChildren: initialData?.isForChildren ?? (activeTab === 'children'),
      tags: initialData?.tags || [],
      description: initialData?.description || '',
      rating: initialData?.rating || 0,
    });
    setIsAddBookDialogOpen(true);
  }, [formMethods, activeTab]);

  const handleAddOrUpdateBook = async (formData: BookFormData) => {
    setIsSubmitting(true);
    try {
      let finalImageUrl = formData.image || '';
      if (finalImageUrl && finalImageUrl.startsWith('data:image')) {
        const destinationPath = `book-covers/${(formData.title || 'untitled').replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}.jpg`;
        try {
          const migrationResult = await migrateImage({ imageDataUri: finalImageUrl, destinationPath });
          if (migrationResult.success && migrationResult.newUrl) {
            finalImageUrl = migrationResult.newUrl;
          }
        } catch {}
      } else {
        finalImageUrl = normalizeBookCoverUri(finalImageUrl) || 'https://placehold.co/300x450.png';
      }

      const bookData: any = {
        ...formData,
        image: finalImageUrl || 'https://placehold.co/300x450.png',
      };
      if (bookData.pageCount === undefined) delete bookData.pageCount;

      if (bookData.tags?.length) {
        const merged = Array.from(new Set([...allTags, ...bookData.tags]));
        if (merged.length !== allTags.length) {
          await updateTags("libraryTags", merged);
        }
      }

      if (editingBook) {
        await updateBook(editingBook.id, bookData);
        toast({ title: "Kitap Güncellendi ✅" });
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
      }
      setIsAddBookDialogOpen(false);
    } catch (e: any) {
      toast({ title: "Hata", description: e.message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    try {
      await deleteBook(bookId);
      toast({ title: "Kitap Silindi" });
    } catch {
      toast({ title: "Hata", variant: 'destructive' });
    }
  };

  const handleAddToLibrary = async (bookId: string, memberId: string) => {
    if (!familyId) return;
    try {
      const result = await addBookToMemberLibrary(familyId, memberId, bookId);
      const member = familyMembers.find(m => m.id === memberId);
      if (result === 'added') {
        toast({ title: "Kitaplığa Eklendi", description: `${member?.name} kütüphanesine (Sıradakiler) eklendi.` });
      } else if (result === 'exists_reading') {
        toast({ title: "Zaten Ekli", description: `"Şu An Okudukların" listenizde bulunuyor.` });
      } else if (result === 'exists_finished') {
        toast({ title: "Zaten Ekli", description: `"Bitirdiklerim" listenizde bulunuyor.` });
      } else {
        toast({ title: "Zaten Ekli", description: `"Sıradakiler" listenizde bulunuyor.` });
      }
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleBatchCoverRepair = async () => {
    if (batchRunning) return;
    const targets = missingCoverBooks;
    if (targets.length === 0) {
      toast({ title: "Harika!", description: "Kapağı eksik kitap bulunmuyor." });
      return;
    }
    batchCancelRef.current = false;
    setBatchRunning(true);
    setBatchProgress({ scanned: 0, total: targets.length, updated: 0 });
    let scanned = 0;
    let updated = 0;
    for (const book of targets) {
      if (batchCancelRef.current) break;
      const foundUrl = await findBookCoverOnline(book);
      if (foundUrl) {
        await updateBook(book.id, { image: foundUrl }).catch(() => {});
        updated++;
      }
      scanned++;
      setBatchProgress({ scanned, total: targets.length, updated });
    }
    setBatchRunning(false);
    toast({ title: "Kapak Taraması Tamamlandı", description: `${scanned} kitap tarandı, ${updated} kapak güncellendi.` });
  };

  const handleBulkJsonImport = async () => {
    try {
      const parsed = JSON.parse(bulkJsonText);
      if (!Array.isArray(parsed)) throw new Error("JSON bir dizi (array) olmalıdır.");
      let added = 0;
      for (const item of parsed) {
        if (!item?.title) continue;
        await addBook({
          type: 'Kitap',
          title: String(item.title),
          author: item.author ? String(item.author) : '',
          pageCount: item.pageCount ? Number(item.pageCount) : undefined,
          description: item.description ? String(item.description) : '',
          image: normalizeBookCoverUri(item.image) || 'https://placehold.co/300x450.png',
          tags: Array.isArray(item.tags) ? item.tags : [],
          isForChildren: !!item.isForChildren,
          rating: 0,
          readers: [],
        });
        added++;
      }
      toast({ title: "Toplu İçe Aktarma Başarılı", description: `${added} kitap eklendi.` });
      setBulkJsonText('');
      setIsBulkJsonDialogOpen(false);
    } catch (e: any) {
      toast({ title: "Geçersiz JSON", description: e?.message || "JSON formatını kontrol edin.", variant: "destructive" });
    }
  };

  const handleDownloadList = () => {
    if (books.length === 0) {
      toast({ title: "Hata", description: "İndirilecek kitap yok.", variant: "destructive" });
      return;
    }
    const headers = ["Kitap Adı", "Yazar", "Sayfa", "Raflar", "Çocuk"];
    const rows = books.map(book => [
      `"${book.title.replace(/"/g, '""')}"`,
      `"${(book.author || '').replace(/"/g, '""')}"`,
      book.pageCount || 0,
      `"${(book.tags || []).join(', ').replace(/"/g, '""')}"`,
      book.isForChildren ? "Evet" : "Hayır"
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kitap-listesi-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Başarılı", description: "CSV dosyası indirildi." });
  };

  const { adultBooks, childrenBooks } = useMemo(() => {
    const adults: Book[] = [];
    const children: Book[] = [];
    const q = localSearchQuery.trim().toLowerCase();
    const filtered = books.filter(book => {
      if (onlyMissingCovers && normalizeBookCoverUri(book.image)) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        (book.author && book.author.toLowerCase().includes(q)) ||
        (book.tags && book.tags.some(t => t.toLowerCase().includes(q)))
      );
    });
    filtered.forEach(book => book.isForChildren ? children.push(book) : adults.push(book));
    return { adultBooks: adults, childrenBooks: children };
  }, [books, localSearchQuery, onlyMissingCovers]);

  return (
    <div className="min-h-[100dvh] font-sans pb-28 bg-[#e8f8f5] dark:bg-[#0b1b18] relative flex flex-col">
      {/* Header */}
      <header className="bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.06] sticky top-0 z-40 py-3 px-4 md:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full text-slate-600 dark:text-slate-300">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white leading-tight flex items-center gap-2">
                📚 Kitaplık Arşivi
                <Badge variant="secondary" className="text-xs font-bold">{books.length} Kitap</Badge>
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ortak aile kitaplığı, raflar ve kapak yönetimi</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/library/all">
              <Button variant="outline" size="sm" className="hidden sm:flex rounded-xl font-bold text-xs">
                Tüm Tablo
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setView(view === 'books' ? 'management' : 'books')}
              className="rounded-xl font-bold text-xs"
            >
              <Settings className="w-3.5 h-3.5 mr-1.5" />
              {view === 'books' ? 'Raf Yönetimi' : 'Kitaplara Dön'}
            </Button>
            <Button
              onClick={() => handleOpenAddDialog()}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md h-9 px-4"
            >
              <Plus className="w-4 h-4 mr-1" /> Yeni Kitap Ekle
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-xl">
                  <MoreVertical className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-2xl shadow-xl w-52 p-1.5">
                <DropdownMenuItem onClick={handleBatchCoverRepair} disabled={batchRunning} className="rounded-xl cursor-pointer py-2.5 font-semibold">
                  <RefreshCw className={cn("mr-2 h-4 w-4 text-emerald-600", batchRunning && "animate-spin")} /> Toplu Kapak Onar ({missingCoverBooks.length})
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsBulkJsonDialogOpen(true)} className="rounded-xl cursor-pointer py-2.5 font-semibold">
                  <FilePlus className="mr-2 h-4 w-4 text-indigo-600" /> Toplu Ekle (JSON)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleDownloadList} className="rounded-xl cursor-pointer py-2.5 font-semibold">
                  <Download className="mr-2 h-4 w-4 text-indigo-600" /> Listeyi İndir (CSV)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-6 relative z-10 flex flex-col gap-5">
        {batchRunning && (
          <div className="bg-emerald-600 text-white rounded-2xl p-4 flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin" />
              <div>
                <p className="font-bold text-sm">Eksik Kapaklar İnternetten Aranıyor...</p>
                <p className="text-xs opacity-90">{batchProgress.scanned} / {batchProgress.total} tarandı · {batchProgress.updated} kapak bulundu</p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => { batchCancelRef.current = true; }} className="rounded-xl font-bold text-xs">
              Durdur
            </Button>
          </div>
        )}

        {view === 'books' ? (
          <>
            {/* Search & Filters & View Switcher Toolbar */}
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white/80 dark:bg-slate-900/70 backdrop-blur-md p-3.5 rounded-3xl border border-white/80 dark:border-white/10 shadow-sm">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Kitap adı, yazar veya raf ara..."
                  value={localSearchQuery}
                  onChange={(e) => setLocalSearchQuery(e.target.value)}
                  className="pl-10 h-11 rounded-2xl bg-slate-100/80 dark:bg-slate-800 border-transparent text-sm"
                />
                {localSearchQuery && (
                  <button onClick={() => setLocalSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Missing Covers Toggle */}
                <button
                  onClick={() => setOnlyMissingCovers((v) => !v)}
                  className={cn(
                    "px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all",
                    onlyMissingCovers
                      ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent"
                  )}
                >
                  <ImageOff className="w-3.5 h-3.5" />
                  <span>Kapağı Eksik ({missingCoverBooks.length})</span>
                </button>

                {/* View Mode Switcher */}
                <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {[
                    { id: 'shelves', label: 'Raflar', icon: Columns },
                    { id: 'grid', label: 'Izgara', icon: LayoutGrid },
                    { id: 'list', label: 'Liste', icon: LayoutList },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setLayoutMode(m.id as any)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all",
                          layoutMode === m.id
                            ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-sm"
                            : "text-slate-500 hover:text-slate-700"
                        )}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col flex-grow">
              <div className="flex items-center justify-center mb-5">
                <TabsList className="bg-white/70 dark:bg-slate-900 p-1 rounded-2xl border border-white/80 dark:border-white/10 shadow-sm h-auto">
                  <TabsTrigger value="adults" className="rounded-xl px-6 py-2 text-xs md:text-sm font-bold data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
                    Yetişkinler ({adultBooks.length})
                  </TabsTrigger>
                  <TabsTrigger value="children" className="rounded-xl px-6 py-2 text-xs md:text-sm font-bold data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
                    Çocuklar ({childrenBooks.length})
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="adults" className="mt-0">
                <BookViewRenderer
                  books={adultBooks}
                  layoutMode={layoutMode}
                  onViewDetails={setViewingBook}
                  onEdit={handleOpenAddDialog}
                  onDelete={handleDeleteBook}
                  onAddNew={() => handleOpenAddDialog()}
                />
              </TabsContent>
              <TabsContent value="children" className="mt-0">
                <BookViewRenderer
                  books={childrenBooks}
                  layoutMode={layoutMode}
                  onViewDetails={setViewingBook}
                  onEdit={handleOpenAddDialog}
                  onDelete={handleDeleteBook}
                  onAddNew={() => handleOpenAddDialog({ isForChildren: true })}
                />
              </TabsContent>
            </Tabs>
          </>
        ) : (
          /* SHELF / CATEGORY MANAGER */
          <div className="space-y-5 bg-white/80 dark:bg-slate-900/70 p-6 rounded-3xl border border-white/80 dark:border-white/10 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">📚 Raf & Kategori Yönetimi</h2>
                <p className="text-xs text-slate-500">Rafları oluşturun, yeniden adlandırın veya kaldırın.</p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newShelfName.trim()) return;
                  await addLibraryCategory(newShelfName.trim());
                  setNewShelfName('');
                  toast({ title: 'Raf eklendi ✅' });
                }}
                className="flex gap-2"
              >
                <Input
                  value={newShelfName}
                  onChange={(e) => setNewShelfName(e.target.value)}
                  placeholder="Yeni raf adı..."
                  className="h-10 rounded-xl w-52"
                />
                <Button type="submit" className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs">
                  <Plus className="w-4 h-4 mr-1" /> Ekle
                </Button>
              </form>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allTags.map((tag) => (
                <div key={tag} className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  {renamingTag === tag ? (
                    <div className="flex items-center gap-2 flex-1">
                      <Input value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} className="h-9 rounded-lg text-sm" autoFocus />
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (renameDraft.trim()) {
                            await renameLibraryCategory(tag, renameDraft.trim());
                            toast({ title: 'Raf güncellendi ✅' });
                          }
                          setRenamingTag(null);
                        }}
                        className="h-9 bg-emerald-600 text-white rounded-lg"
                      >
                        <Check className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRenamingTag(null)} className="h-9 rounded-lg">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="bg-emerald-50 dark:bg-emerald-500/10 p-2 rounded-xl text-emerald-600">
                          <FolderOpen className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate text-slate-800 dark:text-slate-100">{tag}</p>
                          <p className="text-[11px] text-slate-400">{books.filter(b => b.tags?.includes(tag)).length} kitap</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" onClick={() => { setRenamingTag(tag); setRenameDraft(tag); }} className="rounded-full text-slate-400 hover:text-indigo-600">
                          <Edit className="w-4 h-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-slate-400 hover:text-rose-600 rounded-full">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="rounded-3xl">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Rafı Sil</AlertDialogTitle>
                              <AlertDialogDescription>"{tag}" rafı tüm kitaplardan kaldırılacak. Kitaplar silinmez.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="rounded-xl">İptal</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteLibraryCategory(tag, true)} className="rounded-xl bg-rose-600 hover:bg-rose-700">Rafı Sil</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Mobile FAB */}
      <button
        onClick={() => handleOpenAddDialog()}
        className="sm:hidden fixed bottom-24 right-5 h-14 w-14 rounded-full shadow-xl bg-emerald-600 hover:bg-emerald-700 text-white z-40 flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* Detail Dialog */}
      <BookDetailDialog book={viewingBook} isOpen={!!viewingBook} onOpenChange={(open) => { if (!open) setViewingBook(null); }} onEdit={handleOpenAddDialog} onDelete={handleDeleteBook} onAddToLibrary={handleAddToLibrary} familyMembers={familyMembers} />

      {/* Add / Edit Book Modal */}
      <Dialog open={isAddBookDialogOpen} onOpenChange={setIsAddBookDialogOpen}>
        <DialogContent className="w-[95vw] md:max-w-3xl flex flex-col max-h-[90dvh] bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 rounded-[2rem] p-0 overflow-hidden shadow-2xl">
          <FormProvider {...formMethods}>
            <form onSubmit={formMethods.handleSubmit(handleAddOrUpdateBook)} className="flex flex-col min-h-0 flex-1">
              <DialogHeader className="p-6 pb-4 shrink-0 border-b border-slate-100 dark:border-slate-800">
                <DialogTitle className="text-xl font-black flex items-center gap-2">
                  <Library className="w-5 h-5 text-emerald-600" />
                  {editingBook ? 'Kitabı Düzenle' : 'Yeni Kitap Ekle'}
                </DialogTitle>
              </DialogHeader>
              <div className="overflow-y-auto px-6 py-4 flex-1 min-h-0">
                <BookForm existingTags={allTags} isEditing={!!editingBook} />
              </div>
              <DialogFooter className="p-4 shrink-0 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-row justify-end gap-2">
                <Button variant="ghost" type="button" onClick={() => setIsAddBookDialogOpen(false)} className="rounded-xl font-bold">İptal</Button>
                <Button type="submit" disabled={isSubmitting} className="rounded-xl font-bold px-6 bg-emerald-600 text-white hover:bg-emerald-700 shadow-md">
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {editingBook ? 'Değişiklikleri Kaydet' : 'Kitabı Ekle'}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogContent>
      </Dialog>

      {/* Bulk JSON Dialog */}
      <Dialog open={isBulkJsonDialogOpen} onOpenChange={setIsBulkJsonDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-xl rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="font-black">Toplu Kitap Ekle (JSON)</DialogTitle>
            <DialogDescription className="text-xs">
              Örnek: {`[{"title": "Simyacı", "author": "Paulo Coelho", "pageCount": 184, "tags": ["Roman"]}]`}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={bulkJsonText}
            onChange={(e) => setBulkJsonText(e.target.value)}
            placeholder='[{"title": "...", "author": "..."}]'
            className="min-h-[200px] font-mono text-xs rounded-2xl"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBulkJsonDialogOpen(false)} className="rounded-xl">İptal</Button>
            <Button onClick={handleBulkJsonImport} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">İçe Aktar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BookViewRenderer({
  books,
  layoutMode,
  onEdit,
  onDelete,
  onViewDetails,
  onAddNew,
}: {
  books: Book[];
  layoutMode: 'shelves' | 'grid' | 'list';
  onEdit: (book: Book) => void;
  onDelete: (id: string) => void;
  onViewDetails: (book: Book) => void;
  onAddNew: () => void;
}) {
  const shelves = useMemo(() => {
    const grouped: Record<string, Book[]> = {};
    books.forEach(book => {
      const tags = book.tags && book.tags.length > 0 ? book.tags : ["Kategorisiz"];
      tags.forEach(tag => {
        if (!grouped[tag]) grouped[tag] = [];
        if (!grouped[tag].some(b => b.id === book.id)) grouped[tag].push(book);
      });
    });
    return Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b, 'tr'));
  }, [books]);

  if (books.length === 0) {
    return (
      <div className="p-12 mt-4 flex flex-col items-center text-center bg-white/60 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl">
        <BookOpen className="w-12 h-12 text-slate-400 mb-3" />
        <h3 className="text-slate-700 dark:text-slate-300 font-bold text-lg">Bu Bölümde Kitap Yok</h3>
        <p className="text-slate-500 text-sm mt-1 mb-4">Yeni bir kitap ekleyerek arşivi genişletebilirsiniz.</p>
        <Button onClick={onAddNew} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
          <Plus className="w-4 h-4 mr-1.5" /> Yeni Kitap Ekle
        </Button>
      </div>
    );
  }

  if (layoutMode === 'grid') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 pb-8">
        {books.map((book) => <BookCard key={book.id} book={book} onViewDetails={onViewDetails} onEdit={onEdit} onDelete={onDelete} />)}
      </div>
    );
  }

  if (layoutMode === 'list') {
    return (
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-sm">
        {books.map((book) => (
            <div key={book.id} onClick={() => onViewDetails(book)} className="flex items-center gap-4 p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors">
              <div className="w-12 h-16 rounded-xl overflow-hidden shrink-0 shadow-sm">
                <BookCoverImage uri={book.image} title={book.title} author={book.author} compact hideFallbackText />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{book.title}</h4>
                <p className="text-xs text-slate-500 truncate">{book.author || 'Yazar bilinmiyor'}{book.pageCount ? ` · ${book.pageCount} sf` : ''}</p>
                {book.tags && book.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {book.tags.map(t => <Badge key={t} variant="secondary" className="text-[10px] py-0 px-1.5">{t}</Badge>)}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="icon" onClick={() => onEdit(book)} className="rounded-xl text-slate-500 hover:text-indigo-600"><Edit className="w-4 h-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => onDelete(book.id)} className="rounded-xl text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-8">
      {shelves.map(([name, shelfBooks]) => (
        <div key={name} className="bg-white/60 dark:bg-slate-900/50 backdrop-blur-sm p-4 md:p-5 rounded-3xl border border-white/80 dark:border-white/10 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base md:text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
              {name}
              <span className="text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 rounded-full">
                {shelfBooks.length}
              </span>
            </h2>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </div>
          <div className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory scrollbar-hide">
            {shelfBooks.map(book => (
              <div key={book.id} className="snap-start w-[120px] sm:w-[136px] shrink-0">
                <BookCard book={book} onViewDetails={onViewDetails} onEdit={onEdit} onDelete={onDelete} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function BookCard({
  book,
  onViewDetails,
  onEdit,
  onDelete,
}: {
  book: Book;
  onViewDetails: (b: Book) => void;
  onEdit: (b: Book) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 group">
      <div
        onClick={() => onViewDetails(book)}
        className="relative aspect-[2/3] rounded-2xl shadow-md border border-slate-200/80 dark:border-slate-800 overflow-hidden cursor-pointer bg-slate-100 dark:bg-slate-800 transition-transform group-hover:-translate-y-1"
      >
        <BookCoverImage uri={book.image} title={book.title} author={book.author} />
      </div>
      <div className="flex items-start justify-between gap-1 px-0.5">
        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onViewDetails(book)}>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-tight" title={book.title}>{book.title}</p>
          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{book.author || "Bilinmiyor"}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full -mr-1 text-slate-400 shrink-0">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-2xl shadow-xl w-40 p-1">
            <DropdownMenuItem onClick={() => onViewDetails(book)} className="rounded-xl py-2 cursor-pointer font-semibold">
              <BookOpen className="w-4 h-4 mr-2 text-emerald-600" /> İncele
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEdit(book)} className="rounded-xl py-2 cursor-pointer font-semibold">
              <Edit className="w-4 h-4 mr-2 text-indigo-600" /> Düzenle
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onDelete(book.id)} className="rounded-xl py-2 cursor-pointer font-semibold text-rose-600">
              <Trash2 className="w-4 h-4 mr-2" /> Sil
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
