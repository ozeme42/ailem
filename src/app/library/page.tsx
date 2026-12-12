"use client";

import * as React from "react";
import Image from "next/image";
import Link from 'next/link';
import { useAuth } from '@/components/auth-provider';
import { Book, UserLibrary, FamilyMember, ReadingGoals, ReadingSession, Book as BookType } from '@/lib/data';
import { onBooksUpdate, onTagsUpdate, addBook, updateBook, addBookToMemberLibrary, onUserLibrariesUpdate, updateUserBookStatus, removeBookFromMemberLibrary, addReadingSession, deleteReadingSession, onReadingSessionsUpdate, updateFamilyMemberInFamily, updateTags } from '@/lib/dataService';
import { BookForm, BookFormData, bookFormSchema, normalizeBookCoverUri } from '@/components/new-book-form';
import { FormProvider } from 'react-hook-form';
import { Loader2, Plus } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { BookOpen, CheckSquare, Target, Library, BookUp, BookCheck, Trash2, ChevronDown, PlusCircle, MoreVertical, Edit, RotateCcw, Play, Pause, BarChart2, Book as BookIcon, Clock, Heart, Check, ChevronLeft, ChevronRight, Calendar as CalendarIcon, ArrowLeft, Camera, Sparkles, History } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter as AlertDialogFooterComponent, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { SetReadingGoalForm } from '@/components/reading-goal-form';
import { format, parseISO, subDays, isFuture, isPast, isToday, startOfWeek, endOfWeek, addDays, isSameDay, isWithinInterval, startOfMonth, endOfMonth, eachMonthOfInterval, getYear } from 'date-fns';
import { tr } from 'date-fns/locale';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/page-header';
import { BookDetailDialog } from "@/components/book-detail-dialog";
import { BookCoverImage } from "@/components/book-cover-image";
import { useForm } from 'react-hook-form';
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell, PieChart, Pie, Legend, LabelList, ReferenceLine } from "recharts";
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart";
import { useRouter } from "next/navigation";

// --- TASARIM DEĞİŞKENLERİ (PREMIUM AÇIK & RENKLİ TEMA) ---
const themeColors = {
    PAGE_BG: "bg-slate-50", // Sayfa arka planı
    HEADER_BG: "bg-white/40 backdrop-blur-xl border-b border-white/60 shadow-sm", // Header
    CARD_BG: "bg-white/40 backdrop-blur-xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.06)]", // Kartlar
    CARD_HOVER: "hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] hover:bg-white/60 hover:-translate-y-1 transition-all duration-300",
    TEXT_MAIN: "text-slate-800",
    TEXT_MUTED: "text-slate-500",
    ICON_BOX: "bg-gradient-to-br from-indigo-500 to-cyan-400 p-2 rounded-xl shadow-lg shadow-indigo-500/25 text-white",
    BUTTON_Ghost: "hover:bg-white/60 text-slate-600 hover:text-slate-900 transition-colors",
};

const progressFormSchema = z.object({
    currentPage: z.coerce.number().min(0, "Sayfa numarası negatif olamaz."),
});

// --- HELPER COMPONENTS ---

function FinishChildBookDialog({ open, onOpenChange, book, onUploadAndFinish, isUploading }: {
    open: boolean,
    onOpenChange: (open: boolean) => void,
    book: any,
    onUploadAndFinish: (file: File) => void,
    isUploading: boolean
}) {
    const [selectedFile, setSelectedFile] = React.useState<File | null>(null);

    React.useEffect(() => {
        if (!open) setSelectedFile(null);
    }, [open]);

    if (!book) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl shadow-xl sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold flex items-center gap-2 text-indigo-600">
                        <Sparkles className="w-5 h-5" /> Harika Bir İş Çıkardın!
                    </DialogTitle>
                    <DialogDescription className="text-slate-600">
                        "{book.title}" kitabını bitirdiğin için seni tebrik ederiz! Kitabı bitmiş olarak işaretlemek için <strong>kendi el yazınla yazdığın özetin bir fotoğrafını</strong> çekip yüklemelisin.
                    </DialogDescription>
                </DialogHeader>
                
                <div className="py-4 space-y-4">
                    <div className="flex flex-col items-center justify-center w-full">
                        <label htmlFor="dropzone-file" className="flex flex-col items-center justify-center w-full h-40 border-2 border-indigo-200 border-dashed rounded-2xl cursor-pointer bg-indigo-50 hover:bg-indigo-100 transition-colors">
                            <div className="flex flex-col items-center justify-center pt-5 pb-6 text-indigo-600">
                                {selectedFile ? (
                                    <>
                                        <Check className="w-10 h-10 mb-2 text-green-500" />
                                        <p className="text-sm font-semibold text-center px-4 line-clamp-1">{selectedFile.name}</p>
                                    </>
                                ) : (
                                    <>
                                        <Camera className="w-10 h-10 mb-3" />
                                        <p className="mb-2 text-sm font-semibold">Fotoğraf Çek veya Seç</p>
                                        <p className="text-xs opacity-70">Sadece resim dosyaları</p>
                                    </>
                                )}
                            </div>
                            <input id="dropzone-file" type="file" className="hidden" accept="image/*" capture="environment" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} />
                        </label>
                    </div>
                </div>

                <DialogFooter className="flex-col gap-2 sm:gap-2">
                    <Button 
                        onClick={() => {
                            if (selectedFile) onUploadAndFinish(selectedFile);
                        }} 
                        disabled={!selectedFile || isUploading}
                        className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
                    >
                        {isUploading ? "Yükleniyor..." : "Yükle ve Bitir"}
                    </Button>
                    <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100">
                        İptal
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function ProgressDialog({ open, onOpenChange, book, onSaveSession }: { 
    open: boolean,
    onOpenChange: (open: boolean) => void,
    book: (BookType & { progress?: number }) | null, 
    onSaveSession: (book: BookType, session: { pagesRead: number, newProgress?: number }) => void,
}) {
    const form = useForm<z.infer<typeof progressFormSchema>>({
        resolver: zodResolver(progressFormSchema),
    });

    React.useEffect(() => {
        if (book && open) {
            const initialPage = book.pageCount && book.progress ? Math.round((book.progress / 100) * book.pageCount) : 0;
            form.reset({ currentPage: initialPage });
        }
    }, [open, book, form]);
    
    if (!book) return null;

    const handleProgressSave = (data: z.infer<typeof progressFormSchema>) => {
        const targetPage = data.currentPage;
        if (isNaN(targetPage) || targetPage < 0 || !book.pageCount) return;

        const pagesReadCurrently = book.pageCount && book.progress ? Math.round((book.progress / 100) * book.pageCount) : 0;
        
        let newPagesReadThisSession = 0;
        if (targetPage > pagesReadCurrently) {
            newPagesReadThisSession = targetPage - pagesReadCurrently;
        }

        const newProgressPercentage = Math.round((targetPage / book.pageCount) * 100);

        onSaveSession(book, { pagesRead: newPagesReadThisSession, newProgress: newProgressPercentage });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md bg-white border-slate-200 text-slate-900 rounded-2xl shadow-xl">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold text-slate-900">İlerleme Gir: {book.title}</DialogTitle>
                    <DialogDescription className="text-slate-500">Şu an kitabın kaçıncı sayfasındasın?</DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleProgressSave)} className="py-4 space-y-4">
                        <FormField
                            control={form.control}
                            name="currentPage"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-slate-700 font-bold text-xs uppercase tracking-wider">Sayfa Numarası</FormLabel>
                                    <FormControl>
                                        <Input type="number" {...field} autoFocus className="bg-slate-50 border-slate-200 text-slate-900 h-12 rounded-xl focus:border-amber-500 transition-all focus:ring-amber-500" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <DialogFooter className="gap-2">
                            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="text-slate-500 hover:text-slate-900 hover:bg-slate-100">İptal</Button>
                            <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl px-6 font-bold shadow-md">Kaydet</Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}

// --- MAIN COMPONENT ---

export default function LibraryPage() {
  const router = useRouter();
  const { familyId, familyMembers } = useAuth();
  const [allBooks, setAllBooks] = React.useState<BookType[]>([]);
  const [userLibraries, setUserLibraries] = React.useState<UserLibrary[]>([]);
  const [readingSessions, setReadingSessions] = React.useState<ReadingSession[]>([]);
  const [selectedMember, setSelectedMember] = React.useState<FamilyMember | null>(null);
  const [isGoalDialogOpen, setIsGoalDialogOpen] = React.useState(false);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = React.useState(false);
  const [viewingBook, setViewingBook] = React.useState<any | null>(null);
  const [editingProgressForBook, setEditingProgressForBook] = React.useState<any | null>(null);
  const [readingStatsPeriod, setReadingStatsPeriod] = React.useState<'weekly' | 'monthly'>('weekly');
  const [childBookToFinish, setChildBookToFinish] = React.useState<any | null>(null);
  const [isUploadingSummary, setIsUploadingSummary] = React.useState(false);
  const [allTags, setAllTags] = React.useState<string[]>([]);
  const [isBookFormOpen, setIsBookFormOpen] = React.useState(false);
  const [editingLibraryBook, setEditingLibraryBook] = React.useState<BookType | null>(null);
  const [isSavingBook, setIsSavingBook] = React.useState(false);
  const bookFormMethods = useForm<BookFormData>({ resolver: zodResolver(bookFormSchema) });
  
  // YENİ STATE: Grafik referans tarihi (Varsayılan: Bugün)
  const [chartReferenceDate, setChartReferenceDate] = React.useState(new Date());

  const { toast } = useToast();

  React.useEffect(() => {
    if (familyMembers.length > 0 && !selectedMember) {
      setSelectedMember(familyMembers[0]);
    }
  }, [familyMembers, selectedMember]);

  React.useEffect(() => {
    const unsubscribeBooks = onBooksUpdate(setAllBooks);
    const unsubscribeTags = onTagsUpdate('libraryTags', setAllTags);
    const unsubscribeSessions = onReadingSessionsUpdate(setReadingSessions);
    let unsubscribeLibraries = () => {};
    if (familyId) {
      unsubscribeLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
    }
    return () => {
      unsubscribeBooks();
      unsubscribeTags();
      unsubscribeSessions();
      unsubscribeLibraries();
    };
  }, [familyId]);

  const handleOpenBookForm = (book?: BookType | null) => {
    if (book) {
      setEditingLibraryBook(book);
      bookFormMethods.reset({
        title: book.title || '',
        author: book.author || '',
        pageCount: book.pageCount,
        image: normalizeBookCoverUri(book.image) || (book.image?.startsWith('data:image/') ? book.image : ''),
        isForChildren: !!book.isForChildren,
        tags: book.tags || [],
        description: book.description || '',
        rating: book.rating || 0,
      });
    } else {
      setEditingLibraryBook(null);
      bookFormMethods.reset({
        title: '',
        author: '',
        pageCount: undefined,
        image: '',
        isForChildren: selectedMember?.role?.includes('Çocuk') || false,
        tags: [],
        description: '',
        rating: 0,
        addToMemberLibrary: true,
      });
    }
    setIsBookFormOpen(true);
  };

  const handleSaveBookForm = async (formData: BookFormData) => {
    setIsSavingBook(true);
    try {
      const cleanImg = normalizeBookCoverUri(formData.image) || (formData.image?.startsWith('data:image/') ? formData.image : '') || 'https://placehold.co/300x450.png';
      const payload: any = {
        ...formData,
        image: cleanImg,
      };
      delete payload.addToMemberLibrary;
      if (payload.pageCount === undefined) delete payload.pageCount;

      if (payload.tags?.length) {
        const merged = Array.from(new Set([...allTags, ...payload.tags]));
        if (merged.length !== allTags.length) await updateTags('libraryTags', merged);
      }

      if (editingLibraryBook) {
        await updateBook(editingLibraryBook.id, payload);
        toast({ title: "Kitap Güncellendi ✅" });
      } else {
        const createdRef = await addBook({
          type: 'Kitap',
          rating: 0,
          description: '',
          isForChildren: false,
          readers: [],
          ...payload,
        });
        if (formData.addToMemberLibrary && familyId && selectedMember && createdRef?.id) {
          await addBookToMemberLibrary(familyId, selectedMember.id, createdRef.id);
        }
        toast({ title: "Kitap Eklendi 📚", description: formData.addToMemberLibrary && selectedMember ? `${selectedMember.name} kitaplığına da eklendi.` : undefined });
      }
      setIsBookFormOpen(false);
    } catch (e: any) {
      toast({ title: "Hata", description: e?.message || "Kaydedilemedi.", variant: "destructive" });
    } finally {
      setIsSavingBook(false);
    }
  };
  
  const handleUpdateStatus = async (bookId: string, newStatus: 'reading' | 'finished', progress?: number) => {
      if (!familyId || !selectedMember) return;

      if (newStatus === 'finished') {
          const bookDetail = allBooks.find(b => b.id === bookId);
          if (bookDetail && bookDetail.isForChildren) {
              setChildBookToFinish({ ...bookDetail, pendingProgress: progress });
              return;
          }
      }

      try {
        await updateUserBookStatus(familyId, selectedMember.id, bookId, newStatus, progress);
        toast({ title: "Durum Güncellendi", description: "Kitabın okuma durumu değiştirildi." });
      } catch (e) {
        toast({ title: "Hata", description: "Durum güncellenirken bir sorun oluştu.", variant: "destructive" });
      }
  };

  const handleRemoveFromLibrary = async (bookId: string) => {
    if (!familyId || !selectedMember) return;
    try {
        await removeBookFromMemberLibrary(familyId, selectedMember.id, bookId);
        toast({ title: "Kitap Kaldırıldı", description: "Kitap, kütüphanenizden çıkarıldı.", variant: "destructive" });
    } catch(e) {
        toast({ title: "Hata", description: "Kitap kaldırılırken bir sorun oluştu.", variant: "destructive" });
    }
  }

  const handleSaveGoals = async (goals: ReadingGoals) => {
    if (!selectedMember) return;
    try {
      await updateFamilyMemberInFamily(familyId!, selectedMember.id, { readingGoals: goals });
      toast({ title: "Hedefler Güncellendi", description: `${selectedMember.name} için yeni okuma hedefleri kaydedildi.` });
      setIsGoalDialogOpen(false);
    } catch (e) {
       toast({ title: "Hata", description: "Hedefler kaydedilirken bir sorun oluştu.", variant: "destructive" });
    }
  };
  
  const handleSaveSession = async (book: BookType, session: { pagesRead: number, newProgress?: number }) => {
     if (!familyId || !selectedMember) return;
     
     try {
        await addReadingSession({
            memberId: selectedMember.id,
            bookId: book.id,
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            durationSeconds: 0, 
            pagesRead: session.pagesRead,
        });
        
        // Kitap ilerlemesini de güncelle
        if (session.newProgress !== undefined) {
             const status = (session.newProgress >= 100 && !book.isForChildren) ? 'finished' : 'reading';
             await handleUpdateStatus(book.id, status, session.newProgress);
        }
        
        toast({ title: "Okuma İlerlemesi Kaydedildi!", description: `${session.pagesRead} sayfa okudun.` });
     } catch(e) {
         toast({ title: "Hata", description: "İlerleme kaydedilirken bir sorun oluştu.", variant: "destructive" });
     }
  };

  const handleDeleteSession = async (sessionId: string) => {
      try {
          await deleteReadingSession(sessionId);
          toast({ title: "Kayıt Silindi", description: "Okuma geçmişinden başarıyla silindi." });
      } catch(e) {
          toast({ title: "Hata", description: "Kayıt silinirken hata oluştu.", variant: "destructive" });
      }
  };

  // Grafikte haftalar arası geçiş fonksiyonları
  const handlePrevWeek = () => {
      setChartReferenceDate(prev => subDays(prev, 7));
  };

  const handleNextWeek = () => {
      setChartReferenceDate(prev => addDays(prev, 7));
  };
  
  const handleResetDate = () => {
      setChartReferenceDate(new Date());
  };

  const { readingBooks, toReadBooks, finishedBooks, stats } = React.useMemo(() => {
    if (!selectedMember) {
        return { readingBooks: [], toReadBooks: [], finishedBooks: [], stats: { finished: 0, total: 0, reading: 0, toRead: 0, percentage: 0 }};
    }
    
    // Aynı memberId'ye sahip birden fazla belge (fragmentation) varsa kitapları birleştir
    let allMemberBooks: any[] = [];
    userLibraries.forEach(lib => {
        if (lib.memberId === selectedMember.id && lib.books) {
            allMemberBooks = allMemberBooks.concat(lib.books);
        }
    });

    if (allMemberBooks.length === 0) {
        return { readingBooks: [], toReadBooks: [], finishedBooks: [], stats: { finished: 0, total: 0, reading: 0, toRead: 0, percentage: 0 }};
    }

    const uniqueBooks = new Map();
    allMemberBooks.forEach(libBook => {
      const bookDetail = allBooks.find(b => b.id === libBook.bookId);
      if (bookDetail && !uniqueBooks.has(libBook.bookId)) {
        uniqueBooks.set(libBook.bookId, { ...bookDetail, ...libBook });
      }
    });
    const myBookDetails = Array.from(uniqueBooks.values()) as (BookType & { status: 'to-read' | 'reading' | 'finished', progress?: number, startedAt?: string, finishedAt?: string })[];

    const reading = myBookDetails.filter(b => b.status === 'reading')
        .sort((a, b) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime());
    const toRead = myBookDetails.filter(b => b.status === 'to-read')
        .sort((a, b) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime());
    const finished = myBookDetails.filter(b => b.status === 'finished')
        .sort((a, b) => new Date(b.finishedAt || b.addedAt || 0).getTime() - new Date(a.finishedAt || a.addedAt || 0).getTime());
    
    const statistics = {
      finished: finished.length,
      reading: reading.length,
      toRead: toRead.length,
      total: myBookDetails.length,
    };

    return { readingBooks: reading, toReadBooks: toRead, finishedBooks: finished, stats: statistics };

  }, [selectedMember, userLibraries, allBooks]);
  
  const readingGoals = selectedMember?.readingGoals;
  
  const readingStatsByPeriod = React.useMemo(() => {
    if (!selectedMember) return { weeklyChartData: [], monthlyPageData: [], weekLabel: "" };
  
    const memberSessions = readingSessions.filter(s => s.memberId === selectedMember.id);
    const today = chartReferenceDate; 
  
    // Weekly Stats
    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 1 });
    const dailyPages = new Map<string, number>();
    const weekDaysKeys = Array.from({ length: 7 }).map((_, i) => {
      const day = addDays(weekStart, i);
      const dayKey = format(day, 'yyyy-MM-dd');
      dailyPages.set(dayKey, 0);
      return dayKey;
    });
  
    memberSessions.forEach(session => {
      const sessionDate = parseISO(session.startTime);
      if (isWithinInterval(sessionDate, { start: weekStart, end: weekEnd })) {
        const dayKey = format(sessionDate, 'yyyy-MM-dd');
        dailyPages.set(dayKey, (dailyPages.get(dayKey) || 0) + session.pagesRead);
      }
    });
  
    const weeklyChartData = weekDaysKeys.map(dayKey => ({
      day: format(parseISO(dayKey), 'EEE', { locale: tr }),
      fullDate: format(parseISO(dayKey), 'd MMM', { locale: tr }),
      pagesRead: dailyPages.get(dayKey) || 0,
      dailyGoal: readingGoals?.daily?.pages || 0,
    }));
  
    // Monthly Stats for Chart
    const currentYear = getYear(today);
    const monthsOfYear = eachMonthOfInterval({
        start: new Date(currentYear, 0, 1),
        end: new Date(currentYear, 11, 31),
    });

    const monthlyPageData = monthsOfYear.map(month => {
        const monthKey = format(month, 'MMM', { locale: tr });
        const monthStart = startOfMonth(month);
        const monthEnd = endOfMonth(month);

        const pagesRead = memberSessions
            .filter(s => {
                const sessionDate = parseISO(s.startTime);
                return isWithinInterval(sessionDate, { start: monthStart, end: monthEnd });
            })
            .reduce((sum, s) => sum + s.pagesRead, 0);
        
        return {
            month: monthKey,
            pagesRead,
        };
    });

    const weekLabel = `${format(weekStart, 'd MMM', { locale: tr })} - ${format(weekEnd, 'd MMM', { locale: tr })}`;

    return { weeklyChartData, monthlyPageData, weekLabel };
  }, [readingSessions, selectedMember, chartReferenceDate]);

  const monthlyGoalProgress = React.useMemo(() => {
    if (!readingGoals?.monthly || !selectedMember) return { pages: 0, books: 0, pagesRead: 0, booksRead: 0 };
    
    const startOfMonthDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    const memberSessions = readingSessions.filter(s => s.memberId === selectedMember.id);
    const monthlySessions = memberSessions.filter(s => parseISO(s.startTime) >= startOfMonthDate);
    const pagesRead = monthlySessions.reduce((sum, s) => sum + s.pagesRead, 0);
    
    const finishedBookIds = new Set(
        userLibraries.find(lib => lib.memberId === selectedMember.id)?.books
            .filter(b => {
                if (b.status !== 'finished' || !b.finishedAt) return false;
                const finishedDate = parseISO(b.finishedAt);
                return finishedDate >= startOfMonthDate;
            })
            .map(b => b.bookId)
    );
    const booksRead = finishedBookIds.size;

    return {
        pages: (pagesRead / (readingGoals.monthly?.pages || 1)) * 100,
        books: (booksRead / (readingGoals.monthly?.books || 1)) * 100,
        pagesRead,
        booksRead
    };
  }, [readingGoals, readingSessions, userLibraries, selectedMember]);

  const weeklyGoalProgress = React.useMemo(() => {
    if (!readingGoals?.weekly || !selectedMember) return { pages: 0, books: 0, pagesRead: 0, booksRead: 0 };
    
    const startOfWeekDate = startOfWeek(new Date(), { weekStartsOn: 1 });

    const memberSessions = readingSessions.filter(s => s.memberId === selectedMember.id);
    const weeklySessions = memberSessions.filter(s => parseISO(s.startTime) >= startOfWeekDate);
    const pagesRead = weeklySessions.reduce((sum, s) => sum + s.pagesRead, 0);
    
    const finishedBookIds = new Set(
        userLibraries.find(lib => lib.memberId === selectedMember.id)?.books
            .filter(b => {
                if (b.status !== 'finished' || !b.finishedAt) return false;
                const finishedDate = parseISO(b.finishedAt);
                return finishedDate >= startOfWeekDate;
            })
            .map(b => b.bookId)
    );
    const booksRead = finishedBookIds.size;

    return {
        pages: (pagesRead / (readingGoals.weekly?.pages || 1)) * 100,
        books: (booksRead / (readingGoals.weekly?.books || 1)) * 100,
        pagesRead,
        booksRead
    };
  }, [readingGoals, readingSessions, userLibraries, selectedMember]);

  return (
    <div className={cn("min-h-[100dvh] font-sans pb-24 relative overflow-hidden", themeColors.PAGE_BG, themeColors.TEXT_MAIN)}>
         {/* Dinamik Renkli Premium Açık Background */}
         <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-slate-50">
            {/* Animated Vibrant Light Orbs */}
            <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-violet-400/30 rounded-full blur-[100px] animate-[pulse_10s_ease-in-out_infinite]" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-cyan-400/30 rounded-full blur-[100px] animate-[pulse_12s_ease-in-out_infinite_1s]" />
            <div className="absolute top-[40%] left-[20%] w-[300px] h-[300px] bg-amber-400/20 rounded-full blur-[80px]" />
        </div>

        {/* HEADER */}
        <div className={cn("sticky top-0 z-40 py-4 sm:px-6 transition-all duration-300", themeColors.HEADER_BG)}>
            <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className={cn("rounded-full mr-1", themeColors.BUTTON_Ghost)}>
                        <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <div className={themeColors.ICON_BOX}>
                        <Library className="w-6 h-6" />
                    </div>
                    <div>
                        <p className={cn("text-xs font-semibold uppercase tracking-wider", themeColors.TEXT_MUTED)}>Kitaplık & Okuma</p>
                        <h1 className={cn("text-lg font-bold leading-none text-slate-800")}>Kişisel Kütüphane</h1>
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 w-full md:w-auto justify-between md:justify-end flex-wrap">
                    <Button className="rounded-full px-5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md" onClick={() => handleOpenBookForm(null)}>
                        <Plus className="mr-1.5 h-4 w-4"/> Kitap Ekle
                    </Button>
                    <Button variant="outline" className="rounded-full px-5 font-bold border-slate-200 text-slate-600 hover:bg-slate-50" onClick={() => setIsHistoryDialogOpen(true)}>
                        <History className="mr-2 h-4 w-4"/> Geçmiş
                    </Button>
                    <Link href="/library/archive">
                        <Button variant="outline" className="rounded-full px-5 font-bold border-slate-200 text-slate-600 hover:bg-slate-50">
                            <Library className="mr-2 h-4 w-4"/> Arşiv
                        </Button>
                    </Link>
                </div>
            </div>
        </div>

        <div className="max-w-7xl mx-auto md:p-6 p-4 relative z-10 space-y-8">
            
            {/* Member Selection */}
             <div className="overflow-x-auto pb-2 scrollbar-hide">
                <div className="flex gap-3 min-w-max">
                  {familyMembers.map((member) => (
                    <button
                      key={member.id}
                      onClick={() => setSelectedMember(member)}
                      className={cn(
                        "flex items-center gap-2 pl-2 pr-4 py-2 rounded-full transition-all duration-300 border font-bold text-sm",
                        selectedMember?.id === member.id
                          ? "bg-slate-900 text-white border-slate-900 shadow-md scale-105"
                          : "bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700 hover:bg-slate-50"
                      )}
                    >
                          <div 
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shadow-sm" 
                            style={{ backgroundColor: member.color }}
                        >
                            {member.name.charAt(0)}
                        </div>
                      {member.name}
                    </button>
                  ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Sol Kolon: İstatistikler ve Hedefler */}
                <div className="lg:col-span-1 space-y-6">
                    {/* Kütüphane Özeti */}
                    <Card className={cn(themeColors.CARD_BG)}>
                        <CardHeader className="pb-2 pt-3 sm:pt-6 px-3 sm:px-6">
                            <CardTitle className={cn("text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400")}>Kütüphane Özeti</CardTitle>
                        </CardHeader>
                        <CardContent className="grid grid-cols-4 sm:grid-cols-2 gap-2 sm:gap-4 px-3 pb-3 sm:px-6 sm:pb-6">
                            <div className="bg-white/50 backdrop-blur-sm p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-white/60 shadow-sm flex flex-col items-center justify-center text-center hover:bg-white/70 transition-colors">
                                <BookOpen className="h-4 w-4 sm:h-6 sm:w-6 text-amber-500 mb-0.5 sm:mb-1 drop-shadow-sm" />
                                <p className="text-lg sm:text-2xl font-black text-slate-800 leading-none">{stats.reading}</p>
                                <p className="text-[9px] sm:text-xs text-slate-500 font-bold uppercase mt-1">Okunuyor</p>
                            </div>
                            <div className="bg-white/50 backdrop-blur-sm p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-white/60 shadow-sm flex flex-col items-center justify-center text-center hover:bg-white/70 transition-colors">
                                <BookCheck className="h-4 w-4 sm:h-6 sm:w-6 text-emerald-500 mb-0.5 sm:mb-1 drop-shadow-sm" />
                                <p className="text-lg sm:text-2xl font-black text-slate-800 leading-none">{stats.finished}</p>
                                <p className="text-[9px] sm:text-xs text-slate-500 font-bold uppercase mt-1">Bitti</p>
                            </div>
                            <div className="bg-white/50 backdrop-blur-sm p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-white/60 shadow-sm flex flex-col items-center justify-center text-center hover:bg-white/70 transition-colors">
                                <BookUp className="h-4 w-4 sm:h-6 sm:w-6 text-blue-500 mb-0.5 sm:mb-1 drop-shadow-sm" />
                                <p className="text-lg sm:text-2xl font-black text-slate-800 leading-none">{stats.toRead}</p>
                                <p className="text-[9px] sm:text-xs text-slate-500 font-bold uppercase mt-1">Sırada</p>
                            </div>
                             <div className="bg-white/50 backdrop-blur-sm p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-white/60 shadow-sm flex flex-col items-center justify-center text-center hover:bg-white/70 transition-colors">
                                <BookIcon className="h-4 w-4 sm:h-6 sm:w-6 text-purple-500 mb-0.5 sm:mb-1 drop-shadow-sm" />
                                <p className="text-lg sm:text-2xl font-black text-slate-800 leading-none">{stats.total}</p>
                                <p className="text-[9px] sm:text-xs text-slate-500 font-bold uppercase mt-1">Toplam</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Okuma İstatistikleri ve Hedefler (Birleştirilmiş) */}
                    <Card className={cn(themeColors.CARD_BG, "relative overflow-hidden flex flex-col")}>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
                        <CardHeader className="flex flex-col gap-2 pb-2 pt-3 sm:pt-6 px-3 sm:px-6 relative z-10">
                            <div className="flex flex-row items-center justify-between w-full">
                                <CardTitle className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400">Performans Özeti</CardTitle>
                                <Tabs value={readingStatsPeriod} onValueChange={(v) => setReadingStatsPeriod(v as any)}>
                                    <TabsList className="bg-white/50 border border-white/60 h-7 sm:h-8 p-0.5 shadow-inner">
                                        <TabsTrigger value="weekly" className="text-[10px] sm:text-xs h-6 sm:h-7 px-2 sm:px-3 data-[state=active]:bg-white/90 data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 transition-colors">Haftalık</TabsTrigger>
                                        <TabsTrigger value="monthly" className="text-[10px] sm:text-xs h-6 sm:h-7 px-2 sm:px-3 data-[state=active]:bg-white/90 data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 transition-colors">Aylık</TabsTrigger>
                                    </TabsList>
                                </Tabs>
                            </div>
                        </CardHeader>
                        
                        <CardContent className="relative z-10 px-1 sm:px-6 pb-3 sm:pb-6 flex-1 flex flex-col gap-4">
                            {/* Aktif Periyoda Göre Hedefler */}
                            <div className="px-2 sm:px-0">
                                {readingStatsPeriod === 'weekly' && (readingGoals?.weekly?.pages || readingGoals?.weekly?.books) && (
                                    <div className="space-y-3">
                                        {readingGoals?.weekly?.pages ? (
                                            <div>
                                                <div className="flex justify-between text-[10px] sm:text-xs font-bold mb-1.5">
                                                    <span className="text-slate-500">Haftalık Sayfa Hedefi</span>
                                                    <span className="text-amber-600">{weeklyGoalProgress.pagesRead} / {readingGoals.weekly.pages}</span>
                                                </div>
                                                <Progress value={weeklyGoalProgress.pages} className="h-1.5 sm:h-2 bg-white/60 shadow-inner" indicatorClassName="bg-amber-500" />
                                            </div>
                                        ) : null}
                                        {readingGoals?.weekly?.books ? (
                                            <div>
                                                <div className="flex justify-between text-[10px] sm:text-xs font-bold mb-1.5">
                                                    <span className="text-slate-500">Haftalık Kitap Hedefi</span>
                                                    <span className="text-orange-600">{weeklyGoalProgress.booksRead} / {readingGoals.weekly.books}</span>
                                                </div>
                                                <Progress value={weeklyGoalProgress.books} className="h-1.5 sm:h-2 bg-white/60 shadow-inner" indicatorClassName="bg-orange-500" />
                                            </div>
                                        ) : null}
                                    </div>
                                )}

                                {readingStatsPeriod === 'monthly' && (readingGoals?.monthly?.pages || readingGoals?.monthly?.books) && (
                                    <div className="space-y-3">
                                        {readingGoals?.monthly?.pages ? (
                                            <div>
                                                <div className="flex justify-between text-[10px] sm:text-xs font-bold mb-1.5">
                                                    <span className="text-slate-500">Aylık Sayfa Hedefi</span>
                                                    <span className="text-amber-600">{monthlyGoalProgress.pagesRead} / {readingGoals.monthly.pages}</span>
                                                </div>
                                                <Progress value={monthlyGoalProgress.pages} className="h-1.5 sm:h-2 bg-white/60 shadow-inner" indicatorClassName="bg-amber-500" />
                                            </div>
                                        ) : null}
                                        {readingGoals?.monthly?.books ? (
                                            <div>
                                                <div className="flex justify-between text-[10px] sm:text-xs font-bold mb-1.5">
                                                    <span className="text-slate-500">Aylık Kitap Hedefi</span>
                                                    <span className="text-orange-600">{monthlyGoalProgress.booksRead} / {readingGoals.monthly.books}</span>
                                                </div>
                                                <Progress value={monthlyGoalProgress.books} className="h-1.5 sm:h-2 bg-white/60 shadow-inner" indicatorClassName="bg-orange-500" />
                                            </div>
                                        ) : null}
                                    </div>
                                )}
                            </div>

                            {/* Çizgi / Ayırıcı */}
                            {((readingStatsPeriod === 'weekly' && (readingGoals?.weekly?.pages || readingGoals?.weekly?.books)) || 
                              (readingStatsPeriod === 'monthly' && (readingGoals?.monthly?.pages || readingGoals?.monthly?.books))) && (
                                <div className="h-px w-full bg-slate-100 my-1"></div>
                            )}

                            {/* Grafik Gezinme ve Grafik */}
                            <div className="flex-1 flex flex-col min-h-0">
                                {/* Haftalık Gezinme Kontrolleri */}
                                {readingStatsPeriod === 'weekly' && (
                                    <div className="flex items-center justify-between bg-white/50 backdrop-blur-sm rounded-lg p-1 px-2 border border-white/60 shadow-sm mb-2 sm:mb-4 mx-2 sm:mx-0">
                                        <Button variant="ghost" size="sm" onClick={handlePrevWeek} className="h-6 w-6 sm:h-7 sm:w-7 p-0 rounded-full hover:bg-white/80 text-slate-600 transition-colors">
                                            <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
                                        </Button>
                                        
                                        <div className="flex items-center gap-1.5 sm:gap-2 cursor-pointer" onClick={handleResetDate} title="Bugüne Dön">
                                            <span className="text-[10px] sm:text-xs font-bold text-slate-700">{readingStatsByPeriod.weekLabel}</span>
                                            {!isSameDay(new Date(), chartReferenceDate) && (
                                                <span className="text-[8px] sm:text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold">Arşiv</span>
                                            )}
                                        </div>

                                        <Button variant="ghost" size="sm" onClick={handleNextWeek} className="h-6 w-6 sm:h-7 sm:w-7 p-0 rounded-full hover:bg-white/80 text-slate-600 transition-colors">
                                            <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
                                        </Button>
                                    </div>
                                )}
                                
                                <div className="h-36 sm:h-48 w-full mt-2 sm:mt-4">
                                <ChartContainer config={{ pages: { label: "Sayfa", color: "#f59e0b" } }} className="h-full w-full">
                                    <BarChart 
                                        data={readingStatsPeriod === 'weekly' ? readingStatsByPeriod.weeklyChartData : readingStatsByPeriod.monthlyPageData} 
                                        margin={{ top: 20 }}
                                    >
                                        <XAxis 
                                            dataKey={readingStatsPeriod === 'weekly' ? "day" : "month"} 
                                            tickLine={false} 
                                            axisLine={false} 
                                            tick={{fill: '#64748b', fontSize: 10}} 
                                        />
                                        <Tooltip 
                                            cursor={{fill: 'rgba(0,0,0,0.05)'}} 
                                            content={({ active, payload, label }) => {
                                                if (active && payload && payload.length) {
                                                    const data = payload[0].payload;
                                                    const isMet = data.dailyGoal && data.pagesRead >= data.dailyGoal;
                                                    const shortfall = data.dailyGoal ? Math.max(0, data.dailyGoal - data.pagesRead) : 0;
                                                    return (
                                                        <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-xl text-xs flex flex-col gap-1.5 min-w-[120px]">
                                                            <p className="font-bold text-slate-800 border-b border-slate-100 pb-1">{data.fullDate || data.month}</p>
                                                            <div className="flex items-center justify-between gap-3">
                                                              <span className="text-slate-500">Okunan:</span>
                                                              <span className="text-amber-600 font-bold">{payload[0].value} syf</span>
                                                            </div>
                                                            {data.dailyGoal > 0 && (
                                                              <div className="flex items-center justify-between gap-3">
                                                                <span className="text-slate-500">Hedef:</span>
                                                                <span className="text-slate-700 font-bold">{data.dailyGoal} syf</span>
                                                              </div>
                                                            )}
                                                            {data.dailyGoal > 0 && isMet && (
                                                              <div className="mt-1 flex items-center justify-center gap-1 bg-emerald-50 text-emerald-600 py-1 rounded-lg font-bold">
                                                                🎯 Hedef Tamam!
                                                              </div>
                                                            )}
                                                            {data.dailyGoal > 0 && !isMet && shortfall > 0 && (
                                                              <div className="mt-1 flex items-center justify-center gap-1 bg-rose-50 text-rose-600 py-1 rounded-lg font-bold">
                                                                ⚠️ {shortfall} syf eksik
                                                              </div>
                                                            )}
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        {readingStatsPeriod === 'weekly' && readingGoals?.daily?.pages && readingGoals.daily.pages > 0 && (
                                            <ReferenceLine y={readingGoals.daily.pages} stroke="#10b981" strokeDasharray="3 3" opacity={0.6} />
                                        )}
                                        <Bar dataKey="pagesRead" fill="var(--color-pages)" radius={[4, 4, 4, 4]}>
                                            {readingStatsPeriod === 'weekly' ? readingStatsByPeriod.weeklyChartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.dailyGoal > 0 && entry.pagesRead >= entry.dailyGoal ? "#10b981" : "#f59e0b"} />
                                            )) : readingStatsByPeriod.monthlyPageData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill="#f59e0b" />
                                            ))}
                                             <LabelList 
                                                dataKey="pagesRead" 
                                                content={(props: any) => {
                                                    const { x, y, width, value, index } = props;
                                                    if (value === undefined || value === null) return null;
                                                    
                                                    const isWeekly = readingStatsPeriod === 'weekly';
                                                    const entry = isWeekly ? readingStatsByPeriod.weeklyChartData[index] : readingStatsByPeriod.monthlyPageData[index];
                                                    const dailyGoal = (entry as any).dailyGoal;
                                                    
                                                    if (!isWeekly || !dailyGoal || dailyGoal <= 0) {
                                                        if (value > 0) {
                                                            return <text x={x + width / 2} y={y - 8} fill="#64748b" textAnchor="middle" fontSize={10} fontWeight="bold">{value}</text>;
                                                        }
                                                        return null;
                                                    }

                                                    const isMet = value >= dailyGoal;
                                                    const shortfall = dailyGoal - value;
                                                    
                                                    if (isMet) {
                                                        return <text x={x + width / 2} y={y - 8} fill="#10b981" textAnchor="middle" fontSize={10} fontWeight="bold">{value} ✓</text>;
                                                    } else if (value > 0) {
                                                        return (
                                                            <g>
                                                                <text x={x + width / 2} y={y - 18} fill="#64748b" textAnchor="middle" fontSize={10} fontWeight="bold">{value}</text>
                                                                <text x={x + width / 2} y={y - 6} fill="#ef4444" textAnchor="middle" fontSize={9} fontWeight="bold">-{shortfall}</text>
                                                            </g>
                                                        );
                                                    } else {
                                                        return <text x={x + width / 2} y={y - 6} fill="#ef4444" textAnchor="middle" fontSize={9} fontWeight="bold">-{shortfall}</text>;
                                                    }
                                                }}
                                            />
                                        </Bar>
                                    </BarChart>
                                </ChartContainer>
                             </div>
                            </div>
                          </CardContent>
                    </Card>
                </div>

                {/* Sağ Kolon: Kitap Listeleri */}
                <div className="lg:col-span-2 space-y-8">
                    
                    {/* Okunanlar */}
                    {readingBooks.length > 0 && (
                        <div className="space-y-4">
                            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                                <BookOpen className="w-5 h-5 text-amber-500" /> Şu An Okudukların
                            </h2>
                            <div className="grid gap-4">
                                {readingBooks.map(book => (
                                    <ReadingBookCard 
                                        key={book.id} 
                                        book={book} 
                                        memberId={selectedMember?.id}
                                        onUpdateStatus={handleUpdateStatus} 
                                        onRemove={handleRemoveFromLibrary} 
                                        onViewDetails={() => setViewingBook(book)} 
                                        onOpenProgressDialog={() => setEditingProgressForBook(book)} 
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                    
                    {/* Sıradakiler */}
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                            <BookUp className="w-5 h-5 text-blue-500" /> Sıradakiler
                        </h2>
                        {toReadBooks.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                {toReadBooks.map(book => <BookCard key={book.id} book={book} onUpdateStatus={handleUpdateStatus} onRemove={handleRemoveFromLibrary}/>)}
                            </div>
                        ) : (
                            <div className="p-8 border-2 border-dashed border-white/60 rounded-2xl flex flex-col items-center justify-center text-center bg-white/40 backdrop-blur-sm shadow-sm">
                                <BookUp className="w-8 h-8 text-slate-300 mb-2" />
                                <p className="text-sm font-medium text-slate-500">Sırada okunacak kitap bulunmuyor.</p>
                                <Link href="/library/archive" className="mt-3 text-xs font-bold text-amber-600 hover:text-amber-700 bg-amber-50 px-3 py-1.5 rounded-full mb-2">
                                    Arşivden kitap ekle
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Bitirilenler */}
                    {finishedBooks.length > 0 && (
                          <div className={cn("p-6 rounded-[2rem] relative overflow-hidden", themeColors.CARD_BG)}>
                             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-green-500"></div>
                            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2 mb-4">
                                <BookCheck className="w-5 h-5 text-emerald-500" /> Bitirdiklerim
                            </h2>
                            <div className="flex overflow-x-auto gap-4 pb-4 scrollbar-hide -mx-2 px-2">
                                {finishedBooks.map(book => <FinishedBookCard key={book.id} book={book} onUpdateStatus={handleUpdateStatus} onRemove={handleRemoveFromLibrary} onUploadSummary={(book) => setChildBookToFinish(book)} />)}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>

        {selectedMember && (
            <div className="fixed bottom-24 md:bottom-8 right-6 z-50">
                <Button 
                    onClick={() => setIsGoalDialogOpen(true)}
                    className="rounded-full w-14 h-14 bg-amber-600 text-white shadow-2xl shadow-amber-900/30 hover:bg-amber-700 transition-transform hover:scale-105 active:scale-95"
                >
                    <Target className="w-6 h-6" />
                </Button>
            </div>
        )}
      
      <BookDetailDialog 
        book={viewingBook} 
        isOpen={!!viewingBook}
        onOpenChange={(open) => { if (!open) setViewingBook(null); }}
        onEdit={(b) => handleOpenBookForm(b)}
      />
      <Dialog open={isBookFormOpen} onOpenChange={setIsBookFormOpen}>
        <DialogContent className="w-[95vw] md:max-w-3xl flex flex-col max-h-[90dvh] bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 rounded-[2rem] p-0 overflow-hidden shadow-2xl">
          <FormProvider {...bookFormMethods}>
            <form onSubmit={bookFormMethods.handleSubmit(handleSaveBookForm)} className="flex flex-col min-h-0 flex-1">
              <DialogHeader className="p-6 pb-4 shrink-0 border-b border-slate-100 dark:border-slate-800">
                <DialogTitle className="text-xl font-black flex items-center gap-2">
                  <Library className="w-5 h-5 text-emerald-600" />
                  {editingLibraryBook ? "Kitabı Düzenle" : "Yeni Kitap Ekle"}
                </DialogTitle>
              </DialogHeader>
              <div className="overflow-y-auto px-6 py-4 flex-1 min-h-0">
                <BookForm existingTags={allTags} isEditing={!!editingLibraryBook} memberName={selectedMember?.name} />
              </div>
              <DialogFooter className="p-4 shrink-0 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 flex flex-row justify-end gap-2">
                <Button variant="ghost" type="button" onClick={() => setIsBookFormOpen(false)} className="rounded-xl font-bold">İptal</Button>
                <Button type="submit" disabled={isSavingBook} className="rounded-xl font-bold px-6 bg-emerald-600 text-white hover:bg-emerald-700 shadow-md">
                  {isSavingBook && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {editingLibraryBook ? "Değişiklikleri Kaydet" : "Kitabı Ekle"}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogContent>
      </Dialog>
      <ProgressDialog 
        book={editingProgressForBook}
        open={!!editingProgressForBook}
        onOpenChange={() => setEditingProgressForBook(null)}
        onSaveSession={handleSaveSession}
      />
      <FinishChildBookDialog
         open={!!childBookToFinish}
         onOpenChange={(open) => { if (!open) setChildBookToFinish(null); }}
         book={childBookToFinish}
         isUploading={isUploadingSummary}
         onUploadAndFinish={async (file) => {
             if (!familyId || !selectedMember || !childBookToFinish) return;
             setIsUploadingSummary(true);
             try {
                 const { uploadImageToStorage } = await import('@/lib/dataService');
                 const url = await uploadImageToStorage(file, `summaries/${familyId}/${selectedMember.id}/${childBookToFinish.id}_${Date.now()}`);
                 await updateUserBookStatus(familyId, selectedMember.id, childBookToFinish.id, 'finished', childBookToFinish.pendingProgress, url);
                 toast({ title: "Tebrikler!", description: "Özetin başarıyla kaydedildi ve kitap bitirildi.", className: "bg-green-600 text-white border-none" });
                 setChildBookToFinish(null);
             } catch(e) {
                 toast({ title: "Hata", description: "Fotoğraf yüklenirken bir sorun oluştu.", variant: "destructive" });
             } finally {
                 setIsUploadingSummary(false);
             }
         }}
      />
      <Dialog open={isGoalDialogOpen} onOpenChange={setIsGoalDialogOpen}>
          <DialogContent className="sm:max-w-md bg-white border-slate-200 text-slate-900 rounded-2xl shadow-xl">
              <DialogHeader>
                  <DialogTitle>Hedef Belirle</DialogTitle>
                  <DialogDescription className="text-slate-500">{selectedMember?.name} için okuma hedeflerini düzenle.</DialogDescription>
              </DialogHeader>
              <div className="text-slate-900 [&_label]:text-slate-700 [&_input]:bg-slate-50 [&_input]:border-slate-200">
                  <SetReadingGoalForm
                      initialGoals={selectedMember?.readingGoals}
                      onSave={handleSaveGoals}
                  />
              </div>
          </DialogContent>
      </Dialog>
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
          <DialogContent className="sm:max-w-md bg-white border-slate-200 text-slate-900 rounded-2xl shadow-xl max-h-[80vh] flex flex-col">
              <DialogHeader>
                  <DialogTitle>Okuma Geçmişi</DialogTitle>
                  <DialogDescription className="text-slate-500">{selectedMember?.name} adlı kişinin son okuma kayıtları.</DialogDescription>
              </DialogHeader>
              <div className="overflow-y-auto flex-1 pr-2 space-y-3">
                  {readingSessions.filter(s => s.memberId === selectedMember?.id).sort((a,b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()).length === 0 ? (
                      <p className="text-sm text-slate-500 text-center py-4">Henüz okuma geçmişi bulunmuyor.</p>
                  ) : (
                      readingSessions.filter(s => s.memberId === selectedMember?.id).sort((a,b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()).map(session => {
                          const book = allBooks.find(b => b.id === session.bookId);
                          return (
                              <div key={session.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50">
                                  <div>
                                      <p className="text-sm font-bold text-slate-800 line-clamp-1">{book?.title || 'Bilinmeyen Kitap'}</p>
                                      <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-slate-500">{format(parseISO(session.startTime), 'd MMM yyyy HH:mm', { locale: tr })}</span>
                                          <span className="text-xs font-bold text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">+{session.pagesRead} Sayfa</span>
                                      </div>
                                  </div>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-100 rounded-full shrink-0" onClick={() => handleDeleteSession(session.id)}>
                                      <Trash2 className="h-4 w-4" />
                                  </Button>
                              </div>
                          )
                      })
                  )}
              </div>
              <div className="pt-2 border-t border-slate-100 mt-2">
                  <p className="text-[10px] text-slate-400 text-center">Not: Kayıt silindiğinde günlük grafikler güncellenir ancak kitabın okuma yüzdesini manuel düzeltmeniz gerekebilir.</p>
              </div>
          </DialogContent>
      </Dialog>
    </div>
  );
}

// --- SUB COMPONENTS (AÇIK TEMA) ---

function ReadingBookCard({ book, memberId, onUpdateStatus, onRemove, onViewDetails, onOpenProgressDialog }: { book: any, memberId?: string, onUpdateStatus: (bookId: string, status: 'reading' | 'finished', progress?: number) => void, onRemove: (bookId: string) => void, onViewDetails: () => void, onOpenProgressDialog: () => void }) {
    const pagesRead = book.pageCount ? Math.round((book.progress || 0) / 100 * book.pageCount) : 0;
    
    return (
        <div className={cn("p-3 sm:p-4 rounded-2xl flex flex-row gap-3 sm:gap-5 group relative overflow-hidden", themeColors.CARD_BG, themeColors.CARD_HOVER)}>
             {/* Progress Bar Background */}
             <div className="absolute bottom-0 left-0 h-1 bg-amber-100 w-full">
                 <div className="h-full bg-amber-500 transition-all duration-1000" style={{ width: `${book.progress || 0}%` }}></div>
             </div>

            {/* Kitap Resmi */}
            <div className="relative shrink-0 w-20 sm:w-28 aspect-[2/3] rounded-lg overflow-hidden shadow-md cursor-pointer hover:scale-105 transition-transform" onClick={onViewDetails}>
                <BookCoverImage uri={book.image} title={book.title} author={book.author} />
            </div>

            {/* İçerik Alanı */}
            <div className="flex-grow flex flex-col min-w-0 py-0.5">
                {/* Üst Kısım: Başlık ve Yazar */}
                <div className="mb-1 cursor-pointer" onClick={onViewDetails}>
                    <h3 className={cn("font-bold text-sm sm:text-lg leading-tight text-slate-800 group-hover:text-amber-600 transition-colors line-clamp-2")}>
                        {book.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 truncate mt-0.5">{book.author}</p>
                </div>
                
                {/* Alt Kısım: İstatistikler ve Butonlar */}
                <div className="mt-auto space-y-2">
                    
                    {/* İlerleme Bilgisi */}
                    <div>
                         <div className="flex items-baseline gap-1">
                             <span className="text-xl sm:text-2xl font-black text-amber-500 leading-none">{book.progress || 0}%</span>
                             <span className="text-[10px] sm:text-sm text-slate-400 font-medium">({pagesRead}/{book.pageCount || '?'} syf)</span>
                         </div>
                    </div>

                    {/* Aksiyon Butonları Grubu */}
                    <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
                         {/* Oynat / Devam Et */}
                         <Link href={`/library/session/${book.id}?memberId=${memberId}`} className="flex-1">
                            <Button className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-md h-8 sm:h-10 px-2 sm:px-4 text-xs sm:text-sm font-bold">
                                <Play className="h-3 w-3 sm:h-4 sm:w-4 fill-current mr-1.5 sm:mr-2"/> Oku
                            </Button>
                        </Link>

                        {/* Güncelle Butonu */}
                         <Button size="icon" variant="outline" className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 shrink-0" onClick={onOpenProgressDialog}>
                             <Edit className="w-3.5 h-3.5 sm:w-4 sm:h-4"/>
                         </Button>

                         {/* Diğer İşlemler Menüsü */}
                         <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon" className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 shrink-0">
                                    <MoreVertical className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-white border-slate-200 text-slate-700 mb-2 shadow-lg" align="end">
                                <DropdownMenuItem onClick={() => onUpdateStatus(book.id, 'finished', 100)} className="hover:bg-slate-50 cursor-pointer h-10 focus:bg-slate-50">
                                    <BookCheck className="mr-2 h-4 w-4 text-emerald-500"/> Kitabı Bitir
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-rose-500 focus:text-rose-600 hover:bg-rose-50 focus:bg-rose-50 cursor-pointer h-10" onClick={() => onRemove(book.id)}>
                                    <Trash2 className="mr-2 h-4 w-4"/> Kütüphaneden Kaldır
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
            </div>
        </div>
    )
}

function FinishedBookCard({ book, onUpdateStatus, onRemove, onUploadSummary }: { book: any, onUpdateStatus: (bookId: string, status: 'reading' | 'finished', progress?: number) => void, onRemove: (bookId: string) => void, onUploadSummary: (book: any) => void }) {
    const [isOpen, setIsOpen] = React.useState(false);
    const finishedDate = book.finishedAt ? format(parseISO(book.finishedAt), 'd MMM yyyy', { locale: tr }) : '';

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <div className="group/book relative w-28 shrink-0 cursor-pointer transition-transform hover:-translate-y-1 duration-300 flex flex-col gap-1.5">
                    {/* Kapak ve Yeşil Tik */}
                    <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden shadow-sm border border-slate-100">
                        <BookCoverImage uri={book.image} title={book.title} author={book.author} />
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/book:opacity-100 transition-opacity" />
                        <div className="absolute top-1.5 right-1.5 bg-emerald-500 rounded-full p-1 shadow-sm">
                            <Check className="w-3 h-3 text-white stroke-[3]" />
                        </div>
                    </div>
                    {/* Başlık ve Tarih (Kartın Altında) */}
                    <div className="px-1 text-center">
                        <p className="font-bold text-xs leading-tight line-clamp-1 text-slate-800 group-hover/book:text-emerald-600 transition-colors" title={book.title}>{book.title}</p>
                        {finishedDate && (
                            <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1 mt-0.5 font-medium">
                                <CalendarIcon className="w-3 h-3 text-slate-400" /> {finishedDate}
                            </p>
                        )}
                    </div>
                </div>
            </DialogTrigger>
            <DialogContent className="sm:max-w-xs bg-white border-slate-200 text-slate-900 rounded-3xl shadow-xl">
                 <DialogHeader>
                    <div className="mx-auto bg-emerald-100 text-emerald-700 text-[10px] font-bold px-3 py-1 rounded-full w-fit mb-2 flex items-center gap-1.5">
                        <Check className="w-3 h-3" />
                        Tamamlanma: {finishedDate}
                    </div>
                    <DialogTitle className="text-center text-lg text-slate-800">{book.title}</DialogTitle>
                    <DialogDescription className="text-center text-slate-500">{book.author}</DialogDescription>
                </DialogHeader>
                <div className="py-6 flex flex-col items-center gap-4">
                     <div className="relative w-32 aspect-[2/3] rounded-lg overflow-hidden shadow-lg rotate-3 transition-transform hover:rotate-0">
                        <BookCoverImage uri={book.image} title={book.title} author={book.author} />
                     </div>
                     {book.summaryImageUrl && (
                         <div className="w-full px-4 flex flex-col items-center mt-2">
                             <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1"><Sparkles className="w-4 h-4 text-indigo-500"/> Kitap Özeti</h4>
                             <a href={book.summaryImageUrl} target="_blank" rel="noopener noreferrer" className="block relative w-full aspect-video rounded-xl overflow-hidden border-2 border-indigo-100 shadow-sm group">
                                 <Image src={book.summaryImageUrl} alt="Kitap Özeti" fill className="object-cover group-hover:scale-105 transition-transform duration-300" />
                                 <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                     <span className="text-white font-medium text-sm">Büyütmek için tıkla</span>
                                 </div>
                             </a>
                         </div>
                     )}
                     {book.isForChildren && (
                         <div className="w-full px-4 mt-2">
                             <Button onClick={() => { setIsOpen(false); onUploadSummary(book); }} className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-0 shadow-sm rounded-xl h-10 font-bold">
                                 <Camera className="w-4 h-4 mr-2" />
                                 {book.summaryImageUrl ? "Özeti Güncelle" : "Özet Ekle"}
                             </Button>
                         </div>
                     )}
                </div>
                <DialogFooter className="flex-col gap-2 sm:gap-2">
                     <Button variant="secondary" className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 border-0" onClick={() => { onUpdateStatus(book.id, 'reading', 0); setIsOpen(false); }}>
                        <RotateCcw className="mr-2 h-4 w-4"/> Tekrar Oku
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                             <Button variant="ghost" className="w-full text-rose-500 hover:text-rose-600 hover:bg-rose-50">
                                <Trash2 className="mr-2 h-4 w-4"/> Kütüphaneden Kaldır
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-white border-slate-200 text-slate-900">
                            <AlertDialogHeader><AlertDialogTitle>Kitabı Kaldır</AlertDialogTitle><AlertDialogDescription className="text-slate-500">"{book.title}" kitabını kütüphanenizden kaldırmak istediğinize emin misiniz?</AlertDialogDescription></AlertDialogHeader>
                            <AlertDialogFooterComponent><AlertDialogCancel className="bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-600">İptal</AlertDialogCancel><AlertDialogAction onClick={() => {onRemove(book.id); setIsOpen(false);}} className="bg-rose-600 hover:bg-rose-700 text-white">Kaldır</AlertDialogAction></AlertDialogFooterComponent>
                        </AlertDialogContent>
                    </AlertDialog>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

function BookCard({ book, onUpdateStatus, onRemove }: { book: any, onUpdateStatus: (bookId: string, status: 'reading' | 'finished', progress?: number) => void, onRemove: (bookId: string) => void }) {
    return (
        <Card className={cn("overflow-hidden flex flex-col group text-center transition-all relative p-0 border-0 bg-transparent h-full shadow-none")}>
            <div className="relative aspect-[2/3] rounded-xl overflow-hidden shadow-md group-hover:shadow-xl group-hover:shadow-indigo-500/10 mb-3 group-hover:-translate-y-1.5 transition-all duration-300">
                 <BookCoverImage uri={book.image} title={book.title} author={book.author} />
                 
                 {/* Hover Overlay */}
                 <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                     <Button size="sm" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-md" onClick={() => onUpdateStatus(book.id, 'reading', 0)}>
                        <BookUp className="mr-2 h-4 w-4"/> Başla
                    </Button>
                     <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                             <Button variant="secondary" size="icon" className="h-8 w-8 rounded-full bg-white/90 hover:bg-white text-slate-700 border-0">
                                <MoreVertical className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-white border-slate-200 text-slate-700 shadow-lg">
                            <DropdownMenuItem className="text-rose-500 focus:text-rose-600 hover:bg-rose-50 cursor-pointer" onClick={() => onRemove(book.id)}>
                                <Trash2 className="mr-2 h-4 w-4"/> Kütüphaneden Kaldır
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                 </div>
            </div>
            
            <div className="px-1">
                <p className="font-bold text-sm leading-tight line-clamp-2 text-slate-800 mb-0.5 group-hover:text-amber-600 transition-colors" title={book.title}>{book.title}</p>
                <p className="text-xs text-slate-500 truncate font-medium">{book.author}</p>
            </div>
        </Card>
    )
}