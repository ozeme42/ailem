"use client";

import * as React from "react";
import {
  Calendar, BookOpen, ShoppingCart, UtensilsCrossed,
  PlusCircle, ListChecks, Check, Users, Target, User, Flame,
  BookCheck, LayoutDashboard, Settings2, Sparkles, Trophy, Star,
  Menu, Sun, Moon, PlaySquare, Wallet, Timer, Music, HeartPulse,
  ArrowUpRight, Clock
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/components/auth-provider";
import {
  FamilyMember, ShoppingList, MealPlan, CalendarEvent, Task,
  UserLibrary, Book, Goal, GoalSection, MemorizationProgress,
  MemorizationItem, PrayerProgress, Video, ReadingSession
} from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NewFamilyMemberForm } from "@/components/new-family-member-form";
import { EditFamilyMemberForm } from "@/components/edit-family-member-form";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter
} from "@/components/ui/dialog";
import {
  onShoppingListsUpdate, onMealPlanUpdate, onCalendarEventsUpdate,
  onTasksUpdate, onUserLibrariesUpdate, onBooksUpdate, onGoalsUpdate,
  updateGoal, addBookToMemberLibrary, onMemorizationItemsUpdate,
  onMemorizationProgressUpdate, onPrayerProgressUpdate, onVideosUpdate,
  onReadingSessionsUpdate, updateBook, updateTags, onTagsUpdate
} from "@/lib/dataService";
import { format, parseISO, compareAsc, isFuture, differenceInDays, isToday, addDays } from "date-fns";
import Link from "next/link";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { tr } from "date-fns/locale";
import { BookDetailDialog } from "@/components/book-detail-dialog";
import { BookCoverImage, normalizeBookCoverUri } from "@/components/book-cover-image";
import { useToast } from "@/hooks/use-toast";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { MemberDashboardCard } from "@/components/member-dashboard-card";
import { Carousel, CarouselContent, CarouselItem } from "@/components/ui/carousel";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BookForm, BookFormData, bookFormSchema } from "@/components/new-book-form";

const themeClasses = {
  PAGE_BG: "bg-slate-50 dark:bg-slate-950",
  HEADER_BG: "bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/70",
  CARD_BG: "bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-sm",
  CARD_HOVER: "hover:shadow-md hover:-translate-y-0.5 transition-all duration-200",
  TEXT_MAIN: "text-slate-900 dark:text-slate-50",
  TEXT_MUTED: "text-slate-500 dark:text-slate-400",
};

const progressFormSchema = z.object({
  progress: z.coerce.number().min(1, "En az 1 birim ilerleme girilmelidir."),
});

export default function Home() {
  const { setTheme } = useTheme();
  const { user, familyId, familyMembers, loading } = useAuth();
  const { toast } = useToast();

  // UI States
  const [isMemberFormOpen, setIsMemberFormOpen] = React.useState(false);
  const [editingMember, setEditingMember] = React.useState<FamilyMember | null>(null);
  const [activeMemberId, setActiveMemberId] = React.useState<string>("");

  // Data States
  const [shoppingLists, setShoppingLists] = React.useState<ShoppingList[]>([]);
  const [mealPlan, setMealPlan] = React.useState<MealPlan>({});
  const [calendarEvents, setCalendarEvents] = React.useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [userLibraries, setUserLibraries] = React.useState<UserLibrary[]>([]);
  const [books, setBooks] = React.useState<Book[]>([]);
  const [videos, setVideos] = React.useState<Video[]>([]);
  const [goals, setGoals] = React.useState<Goal[]>([]);
  const [memorizationItems, setMemorizationItems] = React.useState<MemorizationItem[]>([]);
  const [memorizationProgress, setMemorizationProgress] = React.useState<MemorizationProgress[]>([]);
  const [prayerProgress, setPrayerProgress] = React.useState<PrayerProgress[]>([]);
  const [, setReadingSessions] = React.useState<ReadingSession[]>([]);

  const [viewingBook, setViewingBook] = React.useState<Book | null>(null);
  const [isAddBookDialogOpen, setIsAddBookDialogOpen] = React.useState(false);
  const [editingBook, setEditingBook] = React.useState<Book | null>(null);
  const [editingGoal, setEditingGoal] = React.useState<{ goal: Goal; section: GoalSection } | null>(null);
  const [allTags, setAllTags] = React.useState<string[]>([]);
  const [isSubmittingBook, setIsSubmittingBook] = React.useState(false);

  const progressForm = useForm<z.infer<typeof progressFormSchema>>({
    resolver: zodResolver(progressFormSchema),
    defaultValues: { progress: "" as any },
  });

  const bookFormMethods = useForm<BookFormData>({ resolver: zodResolver(bookFormSchema) });

  React.useEffect(() => {
    if (familyMembers.length > 0 && !activeMemberId) {
      const childMember = familyMembers.find((m) => m.role.includes("Çocuk"));
      setActiveMemberId(childMember ? childMember.id : familyMembers[0].id);
    }
  }, [familyMembers, activeMemberId]);

  React.useEffect(() => {
    if (!familyId) return;

    const unsubShopping = onShoppingListsUpdate(setShoppingLists);
    const unsubMeal = onMealPlanUpdate(setMealPlan);
    const unsubCalendar = onCalendarEventsUpdate(setCalendarEvents);
    const unsubTasks = onTasksUpdate(setTasks);
    const unsubBooks = onBooksUpdate(setBooks);
    const unsubVideos = onVideosUpdate(setVideos);
    const unsubGoals = onGoalsUpdate(setGoals);
    const unsubMemorizationItems = onMemorizationItemsUpdate(setMemorizationItems);
    const unsubMemorizationProgress = onMemorizationProgressUpdate(setMemorizationProgress);
    const unsubPrayerProgress = onPrayerProgressUpdate(setPrayerProgress);
    const unsubSessions = onReadingSessionsUpdate(setReadingSessions);
    const unsubLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
    const unsubTags = onTagsUpdate("libraryTags", setAllTags);

    return () => {
      unsubShopping(); unsubMeal(); unsubCalendar(); unsubTasks();
      unsubLibraries(); unsubBooks(); unsubVideos(); unsubGoals();
      unsubMemorizationItems(); unsubMemorizationProgress();
      unsubPrayerProgress(); unsubSessions(); unsubTags();
    };
  }, [familyId]);

  const handleProgressSubmit = async (values: z.infer<typeof progressFormSchema>) => {
    if (!editingGoal) return;
    const { goal, section } = editingGoal;
    const newCompletedUnits = (section.completedUnits || 0) + values.progress;
    const sectionProgress = Math.min(newCompletedUnits, section.sectionTotalUnits);
    const newSections = goal.sections.map((s) =>
      s.id === section.id ? { ...s, completedUnits: sectionProgress } : s
    );

    try {
      await updateGoal(goal.id, { sections: newSections });
      toast({
        title: "Harika Gidiyorsun! 🚀",
        description: `${values.progress} ${goal.unitName} daha eklendi.`,
      });
      setEditingGoal(null);
      progressForm.reset({ progress: "" as any });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const shoppingSummary = React.useMemo(() => {
    const allPendingItems = shoppingLists.flatMap(
      (list) => list.items?.filter((item) => !item.isBought) || []
    );
    return { totalPending: allPendingItems.length, itemsToShow: allPendingItems.slice(0, 3) };
  }, [shoppingLists]);

  const calendarSummary = React.useMemo(() => {
    const today = new Date();
    const upcoming = calendarEvents
      .map((event) => ({
        ...event,
        date: parseISO(event.startDate),
        daysLeft: differenceInDays(parseISO(event.startDate), today),
      }))
      .filter((event) => isFuture(event.date) || isToday(event.date))
      .sort((a, b) => compareAsc(a.date, b.date));
    return { upcomingEvents: upcoming };
  }, [calendarEvents]);

  const latestBooks = React.useMemo(() => {
    return [...books]
      .sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      })
      .slice(0, 12);
  }, [books]);

  const activeGoals = React.useMemo(() => {
    return goals
      .filter((goal) => goal.status === "in-progress")
      .map((goal) => {
        const sortedSections = [...(goal.sections || [])].sort((a, b) => a.order - b.order);
        const currentSection =
          sortedSections.find((s) => s.status !== "completed") || sortedSections[sortedSections.length - 1];
        const totalCompletedUnits = (goal.sections || []).reduce(
          (sum, section) => sum + (section.completedUnits || 0),
          0
        );
        const overallProgress =
          (goal.totalUnits || 0) > 0 ? (totalCompletedUnits / goal.totalUnits!) * 100 : 0;
        const sectionProgress =
          currentSection && currentSection.sectionTotalUnits > 0
            ? ((currentSection.completedUnits || 0) / currentSection.sectionTotalUnits) * 100
            : 0;
        return {
          ...goal,
          currentSection,
          totalCompletedUnits,
          overallProgress,
          sectionProgress,
          assignee: familyMembers.find((m) => m.id === goal.assigneeId),
        };
      });
  }, [goals, familyMembers]);

  const pendingTasksList = React.useMemo(
    () => tasks.filter((t) => !t.completed).slice(0, 6),
    [tasks]
  );

  const childMembers = React.useMemo(() => {
    const kids = familyMembers.filter((m) => m.role.includes("Çocuk"));
    return kids.length > 0 ? kids : familyMembers;
  }, [familyMembers]);

  const readingStats = React.useMemo(() => {
    return familyMembers
      .map((member) => {
        const memberLib = userLibraries.find((lib) => lib.memberId === member.id);
        if (!memberLib)
          return { memberId: member.id, name: member.name, color: member.color, finishedBooks: 0, pagesRead: 0 };
        let pagesRead = 0;
        const finishedBooks = memberLib.books.filter((b) => {
          if (b.status === "finished") {
            const bookDetail = books.find((bd) => bd.id === b.bookId);
            if (bookDetail?.pageCount) pagesRead += bookDetail.pageCount;
            return true;
          }
          return false;
        });
        return {
          memberId: member.id,
          name: member.name,
          color: member.color,
          finishedBooks: finishedBooks.length,
          pagesRead,
        };
      })
      .sort((a, b) => b.finishedBooks - a.finishedBooks || b.pagesRead - a.pagesRead);
  }, [familyMembers, userLibraries, books]);

  const activeMember = familyMembers.find((m) => m.id === activeMemberId) || familyMembers[0];
  const upcomingDays = React.useMemo(() => Array.from({ length: 7 }).map((_, i) => addDays(new Date(), i)), []);

  const handleOpenEditDialog = (bookToEdit: Book) => {
    setEditingBook(bookToEdit);
    bookFormMethods.reset({
      title: bookToEdit.title,
      author: bookToEdit.author,
      pageCount: bookToEdit.pageCount,
      image: normalizeBookCoverUri(bookToEdit.image) || bookToEdit.image || "",
      isForChildren: bookToEdit.isForChildren,
      tags: bookToEdit.tags || [],
      description: bookToEdit.description || "",
      rating: bookToEdit.rating || 0,
    });
    setIsAddBookDialogOpen(true);
  };

  const handleUpdateBook = async (formData: BookFormData) => {
    if (!editingBook) return;
    setIsSubmittingBook(true);
    try {
      const bookData: any = {
        ...formData,
        image:
          normalizeBookCoverUri(formData.image) ||
          (formData.image?.startsWith("data:image/") ? formData.image : "") ||
          "https://placehold.co/300x450.png",
      };
      if (bookData.pageCount === undefined) delete bookData.pageCount;

      const newTags = new Set([...allTags, ...(bookData.tags || [])]);
      await updateTags("libraryTags", Array.from(newTags));
      await updateBook(editingBook.id, bookData);

      toast({ title: "Başarılı", description: "Kitap güncellendi." });
      setIsAddBookDialogOpen(false);
      setEditingBook(null);
    } catch {
      toast({ title: "Hata", description: "Güncellenirken bir sorun oluştu", variant: "destructive" });
    } finally {
      setIsSubmittingBook(false);
    }
  };

  const handleAddToLibrary = async (bookId: string, memberId: string) => {
    if (!familyId) return;
    try {
      await addBookToMemberLibrary(familyId, memberId, bookId);
      toast({ title: "Başarılı", description: "Kitap kütüphaneye eklendi." });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    );
  }

  const greetingText =
    new Date().getHours() < 12
      ? "Günaydın ☀️"
      : new Date().getHours() < 18
      ? "İyi günler 🌤️"
      : "İyi akşamlar 🌙";

  return (
    <div className={cn("min-h-screen font-sans pb-28 md:pb-12 relative overflow-x-hidden transition-colors duration-300", themeClasses.PAGE_BG, themeClasses.TEXT_MAIN)}>
      {/* Ambient Background Blobs */}
      <div className="fixed inset-0 z-0 pointer-events-none opacity-25 dark:opacity-15">
        <div className="absolute top-[-10%] left-[-8%] w-[460px] h-[460px] bg-indigo-300/60 dark:bg-indigo-900/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[15%] right-[-6%] w-[420px] h-[420px] bg-fuchsia-300/60 dark:bg-fuchsia-900/40 rounded-full blur-[110px]" />
      </div>

      {/* ──────────────────────────────
          TOP WEB COMMAND HEADER
      ────────────────────────────── */}
      <header className={cn("sticky top-0 z-50 w-full", themeClasses.HEADER_BG)}>
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SidebarTrigger className="md:hidden text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 p-2 rounded-xl">
              <Menu className="w-5 h-5" />
            </SidebarTrigger>
            <SidebarTrigger className="hidden md:flex p-2 rounded-xl text-white bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md shadow-indigo-500/20">
              <Sparkles className="w-4 h-4" />
            </SidebarTrigger>
            <div>
              <h1 className="text-base md:text-lg font-black tracking-tight text-slate-900 dark:text-white leading-none">
                Özgürdere Ailesi
              </h1>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 capitalize">
                {format(new Date(), "d MMMM yyyy, EEEE", { locale: tr })}
              </span>
            </div>
          </div>

          {/* Desktop Quick Tools Bar */}
          <nav className="hidden lg:flex items-center gap-1.5 bg-slate-100/80 dark:bg-slate-800/70 p-1 rounded-2xl border border-slate-200/70 dark:border-slate-700/70">
            {[
              { href: "/budget", label: "Bütçe", icon: Wallet, color: "text-emerald-600" },
              { href: "/habits", label: "Alışkanlıklar", icon: Flame, color: "text-orange-500" },
              { href: "/calories", label: "Kalori", icon: HeartPulse, color: "text-rose-500" },
              { href: "/pomodoro", label: "Odak", icon: Timer, color: "text-indigo-500" },
              { href: "/ambient-sounds", label: "Ambiyans", icon: Music, color: "text-cyan-600" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 hover:shadow-xs flex items-center gap-1.5 transition-all"
                >
                  <Icon className={cn("w-3.5 h-3.5", item.color)} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <Link href="/ai-assistant" className="hidden sm:block">
              <Button variant="outline" size="sm" className="rounded-xl h-9 text-xs font-bold border-indigo-200 text-indigo-600 dark:border-indigo-900 dark:text-indigo-300">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" /> AI Asistan
              </Button>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-xl h-9 w-9 text-slate-500">
                  <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                  <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-2xl shadow-xl">
                <DropdownMenuItem onClick={() => setTheme("light")} className="rounded-xl">Açık</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTheme("dark")} className="rounded-xl">Koyu</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTheme("system")} className="rounded-xl">Sistem</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 p-[2px] shadow-sm">
              <div className="h-full w-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center">
                <span className="text-transparent bg-clip-text bg-gradient-to-br from-indigo-500 to-purple-600 font-black text-xs">
                  {user?.name?.charAt(0) || "A"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-[1440px] mx-auto px-4 md:px-8 pt-6 space-y-6">
        {/* ──────────────────────────────
            ROW 1: HERO + REWARD SYSTEM (WEB 12-COL SPLIT)
        ────────────────────────────── */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Welcome + KPI Hero (8 cols on XL) */}
          <div className="xl:col-span-8 relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 md:p-7 text-white shadow-xl shadow-indigo-500/15 flex flex-col justify-between">
            <div className="absolute -top-12 -right-12 w-56 h-56 bg-white/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-white/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-white/75 text-xs font-bold uppercase tracking-wider mb-1">
                  Aile Kontrol Merkezi
                </p>
                <h2 className="text-2xl md:text-3xl font-black leading-tight">
                  {greetingText} {user?.name ? `${user.name.split(" ")[0]}!` : ""}
                </h2>
                <p className="text-white/80 text-sm font-medium mt-1">
                  Bugünkü görevler, menü, kitaplık ve bütçe durumu tek ekranda.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <Link href="/tasks">
                  <Button size="sm" className="bg-white text-indigo-700 hover:bg-white/90 font-bold rounded-xl h-9 px-3.5 shadow-md text-xs">
                    + Görev Ekle
                  </Button>
                </Link>
                <Link href="/shopping">
                  <Button size="sm" className="bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold rounded-xl h-9 px-3.5 backdrop-blur-sm text-xs">
                    🛒 Alışveriş
                  </Button>
                </Link>
              </div>
            </div>

            {/* 4 KPI Strip */}
            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
              {[
                { label: "Bekleyen Görev", value: tasks.filter((t) => !t.completed).length, emoji: "📋", href: "/tasks" },
                { label: "Aktif Hedef", value: activeGoals.length, emoji: "🎯", href: "/goals" },
                { label: "Alınacak Ürün", value: shoppingSummary.totalPending, emoji: "🛒", href: "/shopping" },
                { label: "Kitap Arşivi", value: books.length, emoji: "📚", href: "/library/archive" },
              ].map((stat) => (
                <Link
                  key={stat.label}
                  href={stat.href}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-2xl border border-white/20 bg-white/15 hover:bg-white/20 backdrop-blur-sm transition-colors"
                >
                  <span className="text-xl leading-none">{stat.emoji}</span>
                  <div className="min-w-0">
                    <p className="text-lg font-black leading-none">{stat.value}</p>
                    <p className="text-[11px] font-bold text-white/80 mt-0.5 truncate">{stat.label}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Rewards & Stars Card (4 cols on XL) */}
          <Link href="/rewards" className="xl:col-span-4 group block">
            <div className="relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-purple-600 via-pink-600 to-amber-500 p-6 text-white shadow-xl shadow-purple-500/15 flex flex-col justify-between group-hover:-translate-y-0.5 transition-transform">
              <div className="absolute -top-8 -right-8 w-40 h-40 bg-white/15 rounded-full blur-2xl pointer-events-none" />
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-black uppercase tracking-wider mb-2">
                    ⭐ Ödül & Market
                  </span>
                  <h3 className="text-xl font-black leading-snug">Davranış & Yıldız Panosu</h3>
                  <p className="text-xs text-white/85 mt-1">Yıldız ver, etiket biriktir ve ödüle dönüştür.</p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-5 h-5" />
                </div>
              </div>

              {/* Children Stars & Stickers Quick Glance */}
              <div className="relative z-10 grid grid-cols-2 gap-2.5 mt-4">
                {childMembers.slice(0, 2).map((m) => (
                  <div key={m.id} className="rounded-2xl bg-black/20 backdrop-blur-sm border border-white/15 p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base">{m.avatar || m.name[0]}</span>
                      <span className="text-xs font-extrabold truncate">{m.name.split(" ")[0]}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-amber-200">{m.starBalance ?? 0} ⭐</span>
                      <span className="text-white/90">{m.stickerBalance ?? 0} 🌟</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Link>
        </section>

        {/* ──────────────────────────────
            ROW 2: 6-MODULE WEB DOCK GRID
        ────────────────────────────── */}
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {/* Shopping */}
          <Link href="/shopping" className="group block">
            <div className={cn("rounded-3xl p-4 h-full flex flex-col justify-between min-h-[132px]", themeClasses.CARD_BG, themeClasses.CARD_HOVER)}>
              <div className="flex items-center justify-between mb-2">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-sm">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors" />
              </div>
              <div>
                <h3 className="font-black text-sm">Alışveriş</h3>
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
                  {shoppingSummary.totalPending > 0 ? `${shoppingSummary.totalPending} ürün bekliyor` : "Liste tamam"}
                </p>
              </div>
            </div>
          </Link>

          {/* Menu */}
          <div className={cn("rounded-3xl min-h-[132px] overflow-hidden", themeClasses.CARD_BG, themeClasses.CARD_HOVER)}>
            <Carousel opts={{ loop: true }} className="w-full h-full">
              <CarouselContent className="h-full">
                {upcomingDays.map((day, idx) => {
                  const plan = mealPlan[format(day, "yyyy-MM-dd")];
                  const isTodayDay = isToday(day);
                  return (
                    <CarouselItem key={idx} className="h-full">
                      <Link href="/yemek" className="p-4 h-full flex flex-col justify-between min-h-[132px]">
                        <div className="flex items-center justify-between mb-2">
                          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-sm">
                            <UtensilsCrossed className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-bold text-orange-500 bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded-full">
                            {isTodayDay ? "Bugün" : format(day, "EEE", { locale: tr })}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-black text-sm">Günün Menüsü</h3>
                          <p className={cn("text-xs font-semibold truncate mt-0.5", themeClasses.TEXT_MUTED)}>
                            {plan?.["Akşam Yemeği"]?.title || "Planlanmadı"}
                          </p>
                        </div>
                      </Link>
                    </CarouselItem>
                  );
                })}
              </CarouselContent>
            </Carousel>
          </div>

          {/* Calendar */}
          <Link href="/calendar" className="group block">
            <div className={cn("rounded-3xl p-4 h-full flex flex-col justify-between min-h-[132px]", themeClasses.CARD_BG, themeClasses.CARD_HOVER)}>
              <div className="flex items-center justify-between mb-2">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center text-white shadow-sm">
                  <Calendar className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-pink-500 transition-colors" />
              </div>
              <div>
                <h3 className="font-black text-sm">Takvim</h3>
                <p className="text-xs font-semibold text-pink-600 dark:text-pink-400 truncate mt-0.5">
                  {calendarSummary.upcomingEvents.length > 0
                    ? `${calendarSummary.upcomingEvents[0].title} (${calendarSummary.upcomingEvents[0].daysLeft === 0 ? "Bugün" : `${calendarSummary.upcomingEvents[0].daysLeft}g`})`
                    : "Yaklaşan yok"}
                </p>
              </div>
            </div>
          </Link>

          {/* Tasks */}
          <Link href="/tasks" className="group block">
            <div className={cn("rounded-3xl p-4 h-full flex flex-col justify-between min-h-[132px]", themeClasses.CARD_BG, themeClasses.CARD_HOVER)}>
              <div className="flex items-center justify-between mb-2">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm">
                  <ListChecks className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-violet-500 transition-colors" />
              </div>
              <div>
                <h3 className="font-black text-sm">Görevler</h3>
                <p className="text-xs font-bold text-violet-600 dark:text-violet-400 mt-0.5">
                  {tasks.filter((t) => !t.completed).length} bekleyen · ⭐ kazan
                </p>
              </div>
            </div>
          </Link>

          {/* Notes */}
          <Link href="/notes" className="group block">
            <div className={cn("rounded-3xl p-4 h-full flex flex-col justify-between min-h-[132px]", themeClasses.CARD_BG, themeClasses.CARD_HOVER)}>
              <div className="flex items-center justify-between mb-2">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white shadow-sm">
                  <BookCheck className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-amber-500 transition-colors" />
              </div>
              <div>
                <h3 className="font-black text-sm">Notlar & Kasa</h3>
                <p className={cn("text-xs font-medium mt-0.5 truncate", themeClasses.TEXT_MUTED)}>
                  Kişisel & ortak notlar
                </p>
              </div>
            </div>
          </Link>

          {/* Budget & Videos */}
          <Link href="/budget" className="group block">
            <div className={cn("rounded-3xl p-4 h-full flex flex-col justify-between min-h-[132px]", themeClasses.CARD_BG, themeClasses.CARD_HOVER)}>
              <div className="flex items-center justify-between mb-2">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-sm">
                  <Wallet className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-sky-500 transition-colors" />
              </div>
              <div>
                <h3 className="font-black text-sm">Bütçe</h3>
                <p className={cn("text-xs font-medium mt-0.5 truncate", themeClasses.TEXT_MUTED)}>
                  Gelir, gider & faturalar
                </p>
              </div>
            </div>
          </Link>
        </section>

        {/* ──────────────────────────────
            ROW 3: MAIN 2-COLUMN WEB WORKSPACE
        ────────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PRIMARY WORKSPACE (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* 1. Kişisel Panolar */}
            <div className={cn("rounded-3xl p-5 md:p-6", themeClasses.CARD_BG)}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm bg-gradient-to-br from-indigo-500 to-purple-600">
                    <LayoutDashboard className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-black text-base">Kişisel Panolar</h2>
                    <p className={cn("text-[11px] font-bold", themeClasses.TEXT_MUTED)}>
                      Aile üyelerinin günlük özetleri
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeMember && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingMember(activeMember)}
                      className="rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300"
                    >
                      <Settings2 className="w-3.5 h-3.5 mr-1" /> Profili Düzenle
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsMemberFormOpen(true)}
                    className="rounded-xl border-dashed text-xs font-bold h-8"
                  >
                    <PlusCircle className="w-3.5 h-3.5 mr-1" /> Üye Ekle
                  </Button>
                </div>
              </div>

              {/* Clean Horizontal Member Pill Selector */}
              <div className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-hide">
                {familyMembers.map((member) => {
                  const isActive = activeMemberId === member.id;
                  const pendingCount = tasks.filter((t) => t.assigneeId === member.id && !t.completed).length;
                  return (
                    <button
                      key={member.id}
                      onClick={() => setActiveMemberId(member.id)}
                      className={cn(
                        "shrink-0 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border transition-all text-left",
                        isActive
                          ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-md"
                          : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                      )}
                    >
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black text-white shrink-0"
                        style={{ backgroundColor: member.color || "#6366f1" }}
                      >
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-xs font-black leading-none">{member.name.split(" ")[0]}</p>
                        <p className={cn("text-[10px] font-bold mt-0.5", isActive ? "opacity-75" : "text-slate-400")}>
                          {pendingCount} görev · {member.starBalance ?? 0}⭐
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Member Dashboard Content */}
              {activeMember ? (
                <div className="space-y-4">
                  <div
                    className="rounded-2xl p-4 text-white flex items-center justify-between shadow-sm"
                    style={{ background: `linear-gradient(135deg, ${activeMember.color}e6, ${activeMember.color}99)` }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-lg font-black">
                        {activeMember.avatar || activeMember.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-black text-base leading-tight">{activeMember.name}</h3>
                        <p className="text-white/80 text-xs font-semibold">{activeMember.role}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-black">
                      <span className="bg-black/20 px-2.5 py-1 rounded-xl">⭐ {activeMember.starBalance ?? 0}</span>
                      <span className="bg-black/20 px-2.5 py-1 rounded-xl">🌟 {activeMember.stickerBalance ?? 0}</span>
                      {activeMember.xp ? <span className="hidden sm:inline bg-black/20 px-2.5 py-1 rounded-xl">✨ {activeMember.xp.toLocaleString()} XP</span> : null}
                    </div>
                  </div>

                  <MemberDashboardCard
                    member={activeMember}
                    tasks={tasks}
                    userLibraries={userLibraries}
                    books={books}
                    videos={videos}
                    memorizationItems={memorizationItems}
                    memorizationProgress={memorizationProgress}
                    prayerProgress={prayerProgress}
                  />
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-bold">Üye eklemek için sağ üstteki + butonunu kullanın.</p>
                </div>
              )}
            </div>

            {/* 2. Kütüphane Arşivi Rafı */}
            <div className={cn("rounded-3xl p-5 md:p-6", themeClasses.CARD_BG)}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm bg-gradient-to-br from-amber-500 to-orange-500">
                    <BookOpen className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-black text-base">Son Eklenen Kitaplar</h2>
                    <p className={cn("text-[11px] font-bold", themeClasses.TEXT_MUTED)}>
                      Aile arşivinde toplam {books.length} kitap
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link href="/library">
                    <Button variant="ghost" size="sm" className="rounded-xl text-xs font-bold">
                      Kişisel Kütüphane
                    </Button>
                  </Link>
                  <Link href="/library/archive">
                    <Button size="sm" variant="outline" className="rounded-xl text-xs font-bold border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100">
                      Arşive Git →
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="flex overflow-x-auto gap-3.5 pb-2 snap-x snap-mandatory scrollbar-hide">
                {latestBooks.map((book) => (
                  <div
                    key={book.id}
                    onClick={() => setViewingBook(book)}
                    className="snap-start shrink-0 w-[104px] sm:w-[114px] cursor-pointer group/book flex flex-col gap-1.5"
                  >
                    <div className="relative aspect-[2/3] rounded-2xl overflow-hidden shadow-md ring-1 ring-slate-200 dark:ring-slate-700 group-hover/book:-translate-y-1 transition-transform duration-200">
                      <BookCoverImage uri={book.image} title={book.title} author={book.author} />
                    </div>
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 line-clamp-1 px-0.5" title={book.title}>
                      {book.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT INTELLIGENCE SIDEBAR (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            {/* 1. Pending Tasks Quick Widget */}
            <div className={cn("rounded-3xl p-5", themeClasses.CARD_BG)}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-black text-sm">Bekleyen Görevler</h2>
                    <p className="text-[10px] font-bold text-slate-400">{tasks.filter((t) => !t.completed).length} adet açık</p>
                  </div>
                </div>
                <Link href="/tasks" className="text-xs font-bold text-violet-600 hover:underline">
                  Tümü →
                </Link>
              </div>

              {pendingTasksList.length === 0 ? (
                <div className="py-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-500">🎉 Tüm görevler tamamlandı!</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingTasksList.map((t) => {
                    const assignee = familyMembers.find((m) => m.id === t.assigneeId);
                    const rewardStars = typeof t.rewardStars === "number" ? t.rewardStars : 1;
                    return (
                      <Link
                        key={t.id}
                        href="/tasks"
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0"
                            style={{ backgroundColor: assignee?.color || "#6366f1" }}
                          >
                            {assignee?.name?.[0] || "G"}
                          </span>
                          <span className="text-xs font-bold truncate">{t.title}</span>
                        </div>
                        {rewardStars > 0 && (
                          <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-0 text-[10px] font-black shrink-0">
                            +{rewardStars}⭐
                          </Badge>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Aktif Hedefler */}
            <div className={cn("rounded-3xl p-5", themeClasses.CARD_BG)}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 flex items-center justify-center">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-black text-sm">Aktif Hedefler</h2>
                    <p className="text-[10px] font-bold text-slate-400">{activeGoals.length} devam ediyor</p>
                  </div>
                </div>
                <Link href="/goals" className="text-xs font-bold text-rose-600 hover:underline">
                  Yol Haritası →
                </Link>
              </div>

              <div className="space-y-3">
                {activeGoals.length > 0 ? (
                  activeGoals.slice(0, 4).map((goal) => (
                    <div
                      key={goal.id}
                      className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <Link href={`/goals/${goal.id}`} className="font-extrabold text-xs hover:text-rose-600 truncate block">
                            {goal.title}
                          </Link>
                          <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
                            <User className="w-3 h-3" /> {goal.assignee?.name}
                          </p>
                        </div>
                        {goal.currentSection && goal.currentSection.status !== "completed" && (
                          <Button
                            size="sm"
                            className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-7 px-2.5 text-[11px] font-bold shrink-0"
                            onClick={() => setEditingGoal({ goal, section: goal.currentSection! })}
                          >
                            <Flame className="w-3 h-3 mr-1" /> Ekle
                          </Button>
                        )}
                      </div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1">
                        <span className="truncate pr-2">{goal.currentSection?.title || "İlerleme"}</span>
                        <span className="text-rose-500">%{Math.round(goal.overallProgress)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400"
                          style={{ width: `${goal.overallProgress}%` }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 rounded-2xl bg-slate-50 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-700">
                    <p className="text-xs font-medium text-slate-400">Henüz aktif hedef yok.</p>
                  </div>
                )}
              </div>
            </div>

            {/* 3. Okuma Liderleri & Videolar Link */}
            <div className={cn("rounded-3xl p-5", themeClasses.CARD_BG)}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-600 flex items-center justify-center">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-black text-sm">Okuma Liderleri</h2>
                    <p className="text-[10px] font-bold text-slate-400">Bitirilen kitap & sayfa</p>
                  </div>
                </div>
                <Link href="/library/stats" className="text-xs font-bold text-amber-600 hover:underline">
                  İstatistik →
                </Link>
              </div>
              <div className="space-y-2">
                {readingStats.map((stat, idx) => (
                  <Link
                    key={stat.memberId}
                    href="/library"
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="relative shrink-0">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-black text-white"
                        style={{ backgroundColor: stat.color }}
                      >
                        {stat.name.charAt(0)}
                      </div>
                      {idx === 0 && (
                        <div className="absolute -top-1 -right-1 bg-amber-400 text-white rounded-full p-0.5">
                          <Star className="w-2.5 h-2.5 fill-current" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs truncate">{stat.name}</p>
                      <p className="text-[10px] font-bold text-indigo-500">{stat.finishedBooks} kitap</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-sm block leading-none">{stat.pagesRead}</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase">Sayfa</span>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Extra Videos shortcut */}
              <Link
                href="/videos"
                className="mt-4 flex items-center justify-between p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <PlaySquare className="w-4 h-4" />
                  <span className="text-xs font-black">Videolar ({videos.length})</span>
                </div>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* MODALS */}
      <Dialog open={isAddBookDialogOpen} onOpenChange={setIsAddBookDialogOpen}>
        <DialogContent className="w-[95vw] md:max-w-3xl flex flex-col max-h-[90dvh] bg-white dark:bg-slate-900 rounded-[2rem] border-slate-200 dark:border-slate-800 overflow-hidden p-0">
          <FormProvider {...bookFormMethods}>
            <form onSubmit={bookFormMethods.handleSubmit(handleUpdateBook)} className="flex flex-col min-h-0 flex-1">
              <DialogHeader className="p-6 pb-4 shrink-0 border-b border-slate-100 dark:border-slate-800">
                <DialogTitle className="text-xl font-black text-slate-800 dark:text-slate-100">
                  {editingBook ? "Kitabı Düzenle" : "Yeni Kitap Ekle"}
                </DialogTitle>
              </DialogHeader>
              <div className="overflow-y-auto p-6 flex-1 min-h-0">
                <BookForm existingTags={allTags} isEditing={!!editingBook} />
              </div>
              <DialogFooter className="p-4 shrink-0 border-t border-slate-100 dark:border-slate-800 flex flex-row justify-end gap-2">
                <Button variant="ghost" type="button" onClick={() => setIsAddBookDialogOpen(false)} disabled={isSubmittingBook} className="rounded-xl font-bold px-5">İptal</Button>
                <Button type="submit" disabled={isSubmittingBook} className="rounded-xl font-bold px-6 bg-indigo-600 text-white hover:bg-indigo-700 shadow-md h-10">Kaydet</Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogContent>
      </Dialog>

      <Dialog open={isMemberFormOpen} onOpenChange={setIsMemberFormOpen}>
        <DialogContent className="w-[95%] max-w-md rounded-[2rem] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">Yeni Aile Üyesi Ekle</DialogTitle>
            <DialogDescription className="text-sm text-slate-500">Ailenize yeni bir üye ekleyin.</DialogDescription>
          </DialogHeader>
          <div className="mt-2"><NewFamilyMemberForm onMemberAdded={() => setIsMemberFormOpen(false)} /></div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="w-[95%] max-w-md rounded-[2rem] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-6">
          <DialogHeader><DialogTitle className="text-xl font-black">Profili Düzenle</DialogTitle></DialogHeader>
          <div className="mt-2">{editingMember && <EditFamilyMemberForm member={editingMember} onMemberUpdated={() => setEditingMember(null)} />}</div>
        </DialogContent>
      </Dialog>

      <BookDetailDialog
        book={viewingBook}
        isOpen={!!viewingBook}
        onOpenChange={(open) => { if (!open) setViewingBook(null); }}
        onEdit={handleOpenEditDialog}
        onAddToLibrary={handleAddToLibrary}
        familyMembers={familyMembers}
      />

      <Dialog open={!!editingGoal} onOpenChange={(open) => { if (!open) { setEditingGoal(null); progressForm.reset({ progress: "" as any }); } }}>
        <DialogContent className="w-[95%] max-w-md rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600 text-xl font-black">
              <Flame className="w-5 h-5 fill-rose-600" /> İlerleme Ekle
            </DialogTitle>
            <DialogDescription className="font-medium text-sm text-slate-500">{editingGoal?.section.title}</DialogDescription>
          </DialogHeader>
          <Form {...progressForm}>
            <form onSubmit={progressForm.handleSubmit(handleProgressSubmit)} className="space-y-4 mt-2">
              <FormField control={progressForm.control} name="progress" render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-bold text-sm">Miktar ({editingGoal?.goal.unitName})</FormLabel>
                  <FormControl><Input type="number" className="h-12 rounded-2xl text-lg font-bold" autoFocus {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <Button type="submit" className="w-full h-12 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-base font-black shadow-md">
                Kaydet
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
