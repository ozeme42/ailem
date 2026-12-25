"use client";

import * as React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  format,
  isSameDay,
  parseISO,
  isAfter,
  startOfDay,
  compareAsc,
} from "date-fns";
import { tr } from "date-fns/locale";
import {
  Sparkles,
  CheckCircle2,
  Circle,
  ShoppingCart,
  UtensilsCrossed,
  Calendar as CalendarIcon,
  Target,
  Trophy,
  BookOpen,
  Flame,
  Star,
  Timer,
  Bot,
  Activity,
  Headphones,
  Notebook,
  Wallet,
  Youtube,
  Columns3,
  PackagePlus,
  Grid,
  ChevronRight,
  Pin,
  PinOff,
  Plus,
  Minus,
  Check,
  Crown,
  Sun,
  Moon,
  ArrowUpRight,
  Clock,
  Award,
  HeartHandshake,
} from "lucide-react";

import { useAuth } from "@/components/auth-provider";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { MemberDashboardCard } from "@/components/member-dashboard-card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type {
  Task,
  ShoppingList,
  MealPlan,
  CalendarEvent,
  Book,
  UserLibrary,
  Goal,
  ReadingSession,
  Need,
  Video,
  MemorizationItem,
  MemorizationProgress,
  PrayerProgress,
} from "@/lib/data";
import { getLevelInfo, getTaskStars } from "@/lib/data";
import {
  onTasksUpdate,
  updateTask,
  onShoppingListsUpdate,
  onMealPlanUpdate,
  onCalendarEventsUpdate,
  onBooksUpdate,
  onUserLibrariesUpdate,
  onGoalsUpdate,
  updateGoal,
  onReadingSessionsUpdate,
  onNeedsUpdate,
  onVideosUpdate,
  onMemorizationItemsUpdate,
  onMemorizationProgressUpdate,
  onPrayerProgressUpdate,
  addBehaviorRecord,
  updateUserBookStatus,
} from "@/lib/dataService";

const PINNED_WIDGETS_KEY = "ailem_pinned_reading_widgets";

interface PinnedReadingWidget {
  bookId: string;
  memberId: string;
}

function AuroraProgressRing({
  percent,
  size = 104,
  stroke = 9,
}: {
  percent: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, percent));
  const offset = circ - (safe / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 drop-shadow-[0_0_16px_rgba(129,140,248,0.35)]">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#auroraRingGrad)"
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
        <defs>
          <linearGradient id="auroraRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#a78bfa" />
            <stop offset="100%" stopColor="#f472b6" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="text-2xl font-black tracking-tight leading-none">{Math.round(safe)}%</span>
        <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-200/80 mt-1">
          Odak
        </span>
      </div>
    </div>
  );
}

const ALL_TOOL_SECTIONS = [
  {
    title: "Planlama & Verimlilik",
    items: [
      { href: "/tasks", label: "Görevler", desc: "Yıldız ödüllü aile işleri", icon: CheckCircle2, color: "from-indigo-500 to-blue-600" },
      { href: "/habits", label: "Alışkanlıklar", desc: "Seri & günlük takip", icon: Flame, color: "from-amber-500 to-orange-600" },
      { href: "/calendar", label: "Takvim", desc: "Etkinlikler & faturalar", icon: CalendarIcon, color: "from-violet-500 to-purple-600" },
      { href: "/goals", label: "Yol Haritaları", desc: "Adım adım hedefler", icon: Target, color: "from-cyan-500 to-sky-600" },
      { href: "/pomodoro", label: "Pomodoro", desc: "Derin odak sayacı", icon: Timer, color: "from-rose-500 to-pink-600" },
      { href: "/tracking", label: "Takip Tablosu", desc: "Haftalık kontrol", icon: Columns3, color: "from-slate-600 to-slate-800" },
    ],
  },
  {
    title: "Ev, Mutfak & Finans",
    items: [
      { href: "/shopping", label: "Alışveriş", desc: "Market listeleri", icon: ShoppingCart, color: "from-emerald-500 to-teal-600" },
      { href: "/needs", label: "İhtiyaçlar", desc: "Acil ev eksikleri", icon: PackagePlus, color: "from-teal-500 to-cyan-600" },
      { href: "/yemek", label: "Yemek Planı", desc: "Haftalık menü & tarif", icon: UtensilsCrossed, color: "from-orange-500 to-amber-600" },
      { href: "/calories", label: "Kalori & Sağlık", desc: "Makro & aktivite", icon: Activity, color: "from-emerald-600 to-green-700" },
      { href: "/budget", label: "Aile Bütçesi", desc: "Gelir, gider & hesaplar", icon: Wallet, color: "from-rose-500 to-red-600" },
      { href: "/ai-assistant", label: "Akıllı Asistan", desc: "Metinden liste & kitap", icon: Bot, color: "from-fuchsia-500 to-purple-600" },
    ],
  },
  {
    title: "Kültür, İbadet & Ödüller",
    items: [
      { href: "/rewards", label: "Davranış & Ödül", desc: "Yıldızlar & etiket albümü", icon: Star, color: "from-yellow-500 to-amber-600" },
      { href: "/library", label: "Kütüphane", desc: "Aile kitaplığı & okuma", icon: BookOpen, color: "from-indigo-600 to-violet-700" },
      { href: "/videos", label: "Aile Videoları", desc: "Ders & eğitim rafları", icon: Youtube, color: "from-red-500 to-rose-600" },
      { href: "/prayers", label: "Namaz Takibi", desc: "5 vakit çetelesi", icon: HeartHandshake, color: "from-teal-600 to-emerald-700" },
      { href: "/memorization", label: "Ezber Takibi", desc: "Sure & dua ezberleri", icon: Award, color: "from-sky-500 to-indigo-600" },
      { href: "/ambient-sounds", label: "Odak Sesleri", desc: "Yağmur & beyaz gürültü", icon: Headphones, color: "from-teal-500 to-cyan-700" },
      { href: "/notes", label: "Notlar & Kasa", desc: "Defterler & notlar", icon: Notebook, color: "from-violet-600 to-indigo-700" },
    ],
  },
];

export default function HomeDashboardPage() {
  const { user, familyId, familyMembers, loading } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { toast } = useToast();

  const [mounted, setMounted] = React.useState(false);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [shoppingLists, setShoppingLists] = React.useState<ShoppingList[]>([]);
  const [mealPlan, setMealPlan] = React.useState<MealPlan>({});
  const [events, setEvents] = React.useState<CalendarEvent[]>([]);
  const [books, setBooks] = React.useState<Book[]>([]);
  const [userLibraries, setUserLibraries] = React.useState<UserLibrary[]>([]);
  const [goals, setGoals] = React.useState<Goal[]>([]);
  const [readingSessions, setReadingSessions] = React.useState<ReadingSession[]>([]);
  const [needs, setNeeds] = React.useState<Need[]>([]);
  const [videos, setVideos] = React.useState<Video[]>([]);
  const [memorizationItems, setMemorizationItems] = React.useState<MemorizationItem[]>([]);
  const [memorizationProgress, setMemorizationProgress] = React.useState<MemorizationProgress[]>([]);
  const [prayerProgress, setPrayerProgress] = React.useState<PrayerProgress[]>([]);

  // Interactive dashboard states
  const [hubTab, setHubTab] = React.useState<"goals" | "leaders" | "pinned">("goals");
  const [toolsOpen, setToolsOpen] = React.useState(false);
  const [pinModalOpen, setPinModalOpen] = React.useState(false);
  const [pinnedWidgets, setPinnedWidgets] = React.useState<PinnedReadingWidget[]>([]);
  const [selectedMemberFocus, setSelectedMemberFocus] = React.useState<string>("all");

  React.useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(PINNED_WIDGETS_KEY);
      if (saved) setPinnedWidgets(JSON.parse(saved));
    } catch {}
  }, []);

  React.useEffect(() => {
    const unsubs = [
      onTasksUpdate(setTasks),
      onShoppingListsUpdate(setShoppingLists),
      onMealPlanUpdate(setMealPlan),
      onCalendarEventsUpdate(setEvents),
      onBooksUpdate(setBooks),
      onGoalsUpdate(setGoals),
      onReadingSessionsUpdate(setReadingSessions),
      onNeedsUpdate(setNeeds),
      onVideosUpdate(setVideos),
      onMemorizationItemsUpdate(setMemorizationItems),
      onMemorizationProgressUpdate(setMemorizationProgress),
      onPrayerProgressUpdate(setPrayerProgress),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  React.useEffect(() => {
    if (!familyId) return;
    const unsub = onUserLibrariesUpdate(familyId, setUserLibraries);
    return () => unsub();
  }, [familyId]);

  const savePinned = (next: PinnedReadingWidget[]) => {
    setPinnedWidgets(next);
    try {
      localStorage.setItem(PINNED_WIDGETS_KEY, JSON.stringify(next));
    } catch {}
  };

  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");

  const greeting = React.useMemo(() => {
    const hour = today.getHours();
    if (hour < 12) return "Günaydın";
    if (hour < 18) return "İyi Günler";
    return "İyi Akşamlar";
  }, [today]);

  const firstName = user?.name?.split(" ")[0] || "Ailem";

  // 1. Focus Progress Calculations (Tasks + Habits)
  const focusMetrics = React.useMemo(() => {
    const oneOffTasks = tasks.filter((t) => !t.isRecurring);
    const habits = tasks.filter((t) => t.isRecurring);
    const pendingTasks = oneOffTasks.filter((t) => !t.completed);
    const completedTodayTasks = oneOffTasks.filter((t) => t.completed);
    const completedTodayHabits = habits.filter((h) => h.completedDates?.includes(todayStr));

    const totalItems = oneOffTasks.length + habits.length;
    const completedItems = completedTodayTasks.length + completedTodayHabits.length;
    const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

    return {
      percent,
      pendingTasksCount: pendingTasks.length,
      habitsDone: completedTodayHabits.length,
      habitsTotal: habits.length,
      pendingTasksList: pendingTasks.slice(0, 6),
    };
  }, [tasks, todayStr]);

  // 2. Shopping & Needs
  const shoppingMetrics = React.useMemo(() => {
    const pendingItems = shoppingLists.reduce((acc, l) => acc + (l.items?.length || 0), 0);
    const urgentNeeds = needs.filter((n) => !n.isPurchased && n.isUrgent).length;
    const activeNeeds = needs.filter((n) => !n.isPurchased).length;
    const previewNames = shoppingLists
      .flatMap((l) => (l.items || []).map((i) => i.name))
      .slice(0, 3);
    return { pendingItems, urgentNeeds, activeNeeds, previewNames };
  }, [shoppingLists, needs]);

  // 3. Today's Meal Plan
  const todayMeals = React.useMemo(() => {
    const dayPlan = mealPlan[todayStr] || {};
    const entries = Object.entries(dayPlan).filter(
      ([key, val]) => key !== "id" && key !== "familyId" && val && typeof val === "object" && (val as any).title
    );
    return entries.map(([mealName, recipe]) => ({
      mealName,
      title: (recipe as any).title as string,
    }));
  }, [mealPlan, todayStr]);

  // 4. Upcoming Events
  const upcomingEvents = React.useMemo(() => {
    const todayStart = startOfDay(new Date());
    return events
      .map((ev) => ({ ...ev, dateObj: parseISO(ev.startDate) }))
      .filter((ev) => isAfter(ev.dateObj, todayStart) || isSameDay(ev.dateObj, todayStart))
      .sort((a, b) => compareAsc(a.dateObj, b.dateObj));
  }, [events]);

  // 5. Active Goals
  const activeGoals = React.useMemo(
    () => goals.filter((g) => g.status !== "completed"),
    [goals]
  );

  // 6. Reading Stats & Hall of Fame
  const readingLeaderboard = React.useMemo(() => {
    const bookMap = new Map(books.map((b) => [b.id, b]));
    return familyMembers
      .map((m) => {
        const lib = userLibraries.find((l) => l.memberId === m.id);
        const memberBooks = lib?.books || [];
        const finishedCount = memberBooks.filter((b) => b.status === "finished").length;
        const readingCount = memberBooks.filter((b) => b.status === "reading").length;
        const memberSessions = readingSessions.filter((s) => s.memberId === m.id);
        const pagesFromSessions = memberSessions.reduce((sum, s) => sum + (s.pagesRead || 0), 0);
        const minutesRead = Math.round(
          memberSessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
        );
        const pagesFromBooks = memberBooks.reduce((sum, ub) => {
          const bk = bookMap.get(ub.bookId);
          if (!bk?.pageCount) return sum;
          if (ub.status === "finished") return sum + bk.pageCount;
          return sum + Math.round(((ub.progress || 0) / 100) * bk.pageCount);
        }, 0);
        const totalPages = Math.max(pagesFromSessions, pagesFromBooks);
        const score = finishedCount * 200 + totalPages + minutesRead;

        return {
          member: m,
          finishedCount,
          readingCount,
          totalPages,
          minutesRead,
          score,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [familyMembers, userLibraries, books, readingSessions]);

  const activeReadingCount = React.useMemo(() => {
    return userLibraries.reduce(
      (acc, lib) => acc + (lib.books || []).filter((b) => b.status === "reading").length,
      0
    );
  }, [userLibraries]);

  // Quick Task Toggle Handler
  const handleQuickToggleTask = async (task: Task) => {
    const nextDone = !task.completed;
    try {
      await updateTask(task.id, { completed: nextDone });
      if (nextDone && familyId && task.assigneeId) {
        const stars = getTaskStars(task);
        const m = familyMembers.find((fm) => fm.id === task.assigneeId);
        if (stars > 0 && m) {
          await addBehaviorRecord(familyId, {
            familyId,
            memberId: m.id,
            memberName: m.name,
            type: "positive",
            title: `Görev: ${task.title}`,
            emoji: "⭐",
            stars,
            createdBy: user?.name || "Ana Sayfa",
          });
          toast({
            title: `🎉 ${m.name.split(" ")[0]} +${stars} ⭐ kazandı!`,
            description: task.title,
          });
          return;
        }
      }
      toast({ title: nextDone ? "Görev tamamlandı ✓" : "Görev yeniden açıldı" });
    } catch {
      toast({ title: "Güncellenemedi", variant: "destructive" });
    }
  };

  // Quick Goal Increment Handler (+1 / +5 / Complete)
  const handleGoalStep = async (goal: Goal, delta: number, completeSection = false) => {
    const targetSecIdx = goal.sections.findIndex((s) => s.status !== "completed");
    if (targetSecIdx === -1) return;

    const updatedSections = goal.sections.map((sec, idx) => {
      if (idx !== targetSecIdx) return sec;
      const nextUnits = completeSection
        ? sec.sectionTotalUnits
        : Math.min(sec.sectionTotalUnits, Math.max(0, (sec.completedUnits || 0) + delta));
      return {
        ...sec,
        completedUnits: nextUnits,
        status: nextUnits >= sec.sectionTotalUnits ? ("completed" as const) : ("unlocked" as const),
      };
    });

    const allCompleted = updatedSections.every((s) => s.status === "completed");
    try {
      await updateGoal(goal.id, {
        sections: updatedSections,
        status: allCompleted ? "completed" : "in-progress",
      });
      toast({
        title: allCompleted ? `🏆 Hedef Tamamlandı: ${goal.title}` : "İlerleme kaydedildi",
      });
    } catch {
      toast({ title: "Hedef güncellenemedi", variant: "destructive" });
    }
  };

  // Pinned reading progress adjuster
  const handleAdjustReadingProgress = async (
    memberId: string,
    bookId: string,
    currentPct: number,
    delta: number
  ) => {
    if (!familyId) return;
    const nextPct = Math.max(0, Math.min(100, currentPct + delta));
    const nextStatus = nextPct >= 100 ? "finished" : nextPct > 0 ? "reading" : "to-read";
    try {
      await updateUserBookStatus(familyId, memberId, bookId, nextStatus, nextPct);
      toast({ title: `Okuma ilerlemesi %${nextPct}` });
    } catch {
      toast({ title: "Güncellenemedi", variant: "destructive" });
    }
  };

  const recentBooks = React.useMemo(() => {
    return [...books]
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .slice(0, 6);
  }, [books]);

  const displayedMembers = React.useMemo(() => {
    if (selectedMemberFocus === "all") return familyMembers;
    return familyMembers.filter((m) => m.id === selectedMemberFocus);
  }, [familyMembers, selectedMemberFocus]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-56 rounded-[2.25rem] bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-28 md:pb-12">
      {/* =====================================================================
          1. AURORA MIDNIGHT HERO COVER
      ===================================================================== */}
      <section className="relative overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-[#090d16] via-[#121942] to-[#3b0a45] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        {/* Ambient Aurora Glow Orbs */}
        <div className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div className="pointer-events-none absolute top-1/2 -left-24 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-1/3 h-64 w-64 rounded-full bg-violet-500/25 blur-3xl" />

        {/* Top Bar */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 mb-7">
          <div className="flex items-center gap-2.5">
            <SidebarTrigger className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 backdrop-blur-md px-3 py-1 text-xs font-bold text-indigo-100">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {format(today, "d MMMM EEEE", { locale: tr })}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {mounted && (
              <button
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                className="h-9 w-9 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                title={resolvedTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="w-4 h-4 text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-200" />
                )}
              </button>
            )}
            <Link
              href={user ? `/profile/${user.uid}` : "/login"}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 hover:bg-white/20 backdrop-blur-md pl-1.5 pr-3 py-1 transition-all"
            >
              <span className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-400 to-pink-500 flex items-center justify-center text-xs font-black">
                {firstName[0]}
              </span>
              <span className="text-xs font-bold">{firstName}</span>
            </Link>
          </div>
        </div>

        {/* Hero Split */}
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.08]">
              {greeting},{" "}
              <span className="bg-gradient-to-r from-sky-300 via-violet-200 to-pink-300 bg-clip-text text-transparent">
                {firstName}
              </span>
            </h1>
            <p className="text-sm sm:text-base text-indigo-100/80 font-medium leading-relaxed">
              Bugün{" "}
              <span className="text-white font-black">{focusMetrics.pendingTasksCount} bekleyen görev</span>,{" "}
              <span className="text-white font-black">
                {focusMetrics.habitsDone}/{focusMetrics.habitsTotal} alışkanlık
              </span>{" "}
              ve{" "}
              <span className="text-white font-black">{shoppingMetrics.pendingItems} alışveriş ürünü</span> seni
              bekliyor.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href="/tasks">
                <Button className="rounded-xl bg-white text-slate-950 hover:bg-indigo-50 font-black shadow-lg">
                  <CheckCircle2 className="w-4 h-4 mr-1.5 text-indigo-600" /> Görevlere Git
                </Button>
              </Link>
              <Link href="/rewards">
                <Button className="rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold backdrop-blur-md">
                  <Star className="w-4 h-4 mr-1.5 text-amber-300" /> Yıldız & Ödüller
                </Button>
              </Link>
              <Button
                onClick={() => setToolsOpen(true)}
                className="rounded-xl bg-gradient-to-r from-fuchsia-500/80 to-indigo-500/80 hover:from-fuchsia-500 hover:to-indigo-500 text-white border border-white/15 font-bold"
              >
                <Grid className="w-4 h-4 mr-1.5" /> Tüm Modüller
              </Button>
            </div>
          </div>

          {/* Aurora Focus Glass Card */}
          <div className="rounded-[1.75rem] border border-white/15 bg-white/10 backdrop-blur-2xl p-5 flex items-center gap-5 shrink-0 shadow-xl">
            <AuroraProgressRing percent={focusMetrics.percent} size={104} stroke={9} />
            <div className="space-y-2 text-xs">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200/75">
                  Günlük Durum
                </p>
                <p className="text-sm font-black text-white mt-0.5">
                  {focusMetrics.habitsDone}/{focusMetrics.habitsTotal} Alışkanlık
                </p>
              </div>
              <div className="h-px bg-white/10" />
              <div className="flex items-center gap-4">
                <div>
                  <span className="text-white/65 block">Aktif Hedef</span>
                  <span className="text-sm font-black text-sky-300">{activeGoals.length}</span>
                </div>
                <div>
                  <span className="text-white/65 block">Okunan Kitap</span>
                  <span className="text-sm font-black text-pink-300">{activeReadingCount}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. AİLE NABZI (4-TILE PULSE STRIP)
      ===================================================================== */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <Link
          href="/tasks"
          className="group rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm hover:shadow-xl hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-3.5">
            {focusMetrics.pendingTasksCount}
          </p>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Bekleyen Görev</p>
        </Link>

        <Link
          href="/shopping"
          className="group rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm hover:shadow-xl hover:border-emerald-300 dark:hover:border-emerald-500/40 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-3.5">
            {shoppingMetrics.pendingItems}
            {shoppingMetrics.urgentNeeds > 0 && (
              <span className="ml-1.5 text-xs font-black text-rose-500">
                +{shoppingMetrics.urgentNeeds} acil
              </span>
            )}
          </p>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Alışveriş & İhtiyaç</p>
        </Link>

        <Link
          href="/library"
          className="group rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm hover:shadow-xl hover:border-amber-300 dark:hover:border-amber-500/40 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
              <BookOpen className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-amber-500 transition-colors" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-3.5">{books.length}</p>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
            Kütüphane ({activeReadingCount} okunuyor)
          </p>
        </Link>

        <Link
          href="/calendar"
          className="group rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm hover:shadow-xl hover:border-violet-300 dark:hover:border-violet-500/40 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center shadow-md shadow-violet-500/20">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-violet-500 transition-colors" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-3.5">
            {upcomingEvents.length}
          </p>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Yaklaşan Etkinlik</p>
        </Link>
      </section>

      {/* =====================================================================
          3. GÜNÜN AKIŞI (TIMELINE) + HIZLI BAŞLAT DARK CONSOLE
      ===================================================================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Günün Akışı */}
        <div className="lg:col-span-6 rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Canlı Özet</p>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Günün Akışı</h2>
            </div>
            <span className="text-xs font-bold text-slate-400">{format(today, "d MMM", { locale: tr })}</span>
          </div>

          <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-emerald-400 before:via-amber-400 before:to-violet-500">
            {/* Node 1: Market & İhtiyaçlar */}
            <Link href="/shopping" className="block relative group">
              <span className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20 flex items-center justify-center">
                <ShoppingCart className="w-2.5 h-2.5 text-white" />
              </span>
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3.5 group-hover:border-emerald-300 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                    Alışveriş & İhtiyaçlar
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">
                  {shoppingMetrics.pendingItems > 0
                    ? `${shoppingMetrics.pendingItems} ürün listede (${shoppingMetrics.previewNames.join(", ")}${
                        shoppingMetrics.pendingItems > 3 ? "..." : ""
                      })`
                    : "Market listesi güncel ✓"}
                </p>
              </div>
            </Link>

            {/* Node 2: Günün Menüsü */}
            <Link href="/yemek" className="block relative group">
              <span className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-amber-500 ring-4 ring-amber-500/20 flex items-center justify-center">
                <UtensilsCrossed className="w-2.5 h-2.5 text-white" />
              </span>
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3.5 group-hover:border-amber-300 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                    Günün Menüsü
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">
                  {todayMeals.length > 0
                    ? todayMeals.map((m) => `${m.mealName}: ${m.title}`).join(" · ")
                    : "Bugün için henüz menü planlanmadı"}
                </p>
              </div>
            </Link>

            {/* Node 3: Takvim & Etkinlik */}
            <Link href="/calendar" className="block relative group">
              <span className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-violet-500 ring-4 ring-violet-500/20 flex items-center justify-center">
                <CalendarIcon className="w-2.5 h-2.5 text-white" />
              </span>
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 p-3.5 group-hover:border-violet-300 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-violet-600 dark:text-violet-400">
                    Sıradaki Etkinlik
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">
                  {upcomingEvents.length > 0
                    ? `${upcomingEvents[0].title} · ${format(upcomingEvents[0].dateObj, "d MMMM", { locale: tr })}`
                    : "Yaklaşan etkinlik bulunmuyor"}
                </p>
              </div>
            </Link>
          </div>
        </div>

        {/* Hızlı Başlat Dark Console */}
        <div className="lg:col-span-6 rounded-[2rem] bg-gradient-to-br from-[#0b1124] via-[#131936] to-[#1e153a] p-6 text-white shadow-xl border border-white/10 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-sky-300">Komut Konsolu</p>
              <h2 className="text-xl font-black">Hızlı Başlat</h2>
            </div>
            <button
              onClick={() => setToolsOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black border border-white/10 transition-colors"
            >
              Tümü (18)
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { href: "/pomodoro", label: "Pomodoro", icon: Timer, grad: "from-rose-500 to-pink-600" },
              { href: "/ai-assistant", label: "AI Asistan", icon: Bot, grad: "from-fuchsia-500 to-purple-600" },
              { href: "/habits", label: "Alışkanlık", icon: Flame, grad: "from-amber-500 to-orange-600" },
              { href: "/calories", label: "Kalori", icon: Activity, grad: "from-emerald-500 to-teal-600" },
              { href: "/ambient-sounds", label: "Odak Sesi", icon: Headphones, grad: "from-cyan-500 to-teal-600" },
              { href: "/notes", label: "Notlar", icon: Notebook, grad: "from-indigo-500 to-blue-600" },
              { href: "/yemek", label: "Yemek", icon: UtensilsCrossed, grad: "from-orange-500 to-red-500" },
              { href: "/needs", label: "İhtiyaçlar", icon: PackagePlus, grad: "from-teal-400 to-emerald-600" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-2xl border border-white/10 bg-white/[0.06] hover:bg-white/[0.14] p-3.5 flex flex-col items-center text-center gap-2.5 transition-all hover:-translate-y-0.5"
              >
                <div
                  className={cn(
                    "w-11 h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform",
                    item.grad
                  )}
                >
                  <item.icon className="w-5 h-5 text-white" />
                </div>
                <span className="text-xs font-bold text-slate-100">{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. BUGÜNÜN GÖREVLERİ + ÖDÜL SPOTU
      ===================================================================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bugünün Görevleri */}
        <div className="lg:col-span-7 rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Hızlı İşlem</p>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                Bugünün Görevleri ({focusMetrics.pendingTasksCount})
              </h2>
            </div>
            <Link href="/tasks" className="text-xs font-black text-indigo-600 dark:text-indigo-400 hover:underline">
              Tümünü Yönet →
            </Link>
          </div>

          {focusMetrics.pendingTasksList.length === 0 ? (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 p-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-black text-emerald-800 dark:text-emerald-200">
                Harika! Bekleyen görevlerin tamamlandı.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {focusMetrics.pendingTasksList.map((t) => {
                const assignee = familyMembers.find((m) => m.id === t.assigneeId);
                const stars = getTaskStars(t);
                return (
                  <div
                    key={t.id}
                    onClick={() => handleQuickToggleTask(t)}
                    className="cursor-pointer flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{t.title}</p>
                        <p className="text-[11px] text-slate-500 font-semibold">
                          {t.category}
                          {t.dueDate ? ` · ${format(parseISO(t.dueDate), "d MMM", { locale: tr })}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {stars > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 text-[11px] font-black">
                          +{stars}⭐
                        </span>
                      )}
                      {assignee && (
                        <span
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white"
                          style={{ backgroundColor: assignee.color || "#6366f1" }}
                          title={assignee.name}
                        >
                          {assignee.name[0]}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Ödül Spotu */}
        <div className="lg:col-span-5 rounded-[2rem] border border-amber-200/70 dark:border-amber-500/20 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70 dark:from-[#1f160c] dark:via-slate-900 dark:to-[#24130b] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
                Yıldız Kasası
              </p>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Ödül Spotu</h2>
            </div>
            <Link href="/rewards" className="text-xs font-black text-amber-600 dark:text-amber-400 hover:underline">
              Panoya Git →
            </Link>
          </div>

          <div className="space-y-2.5">
            {familyMembers.map((m) => {
              const stars = m.starBalance ?? 0;
              const stickers = m.stickerBalance ?? 0;
              const lvl = getLevelInfo(m.totalStarsEarned ?? stars);
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/85 dark:bg-white/5 border border-amber-100 dark:border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0 shadow-sm"
                      style={{ backgroundColor: m.color || "#f59e0b" }}
                    >
                      {m.name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 dark:text-white truncate">{m.name}</p>
                      <p className="text-[11px] font-bold text-slate-500">
                        {lvl.emoji} {lvl.label}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 text-xs font-black">
                      ⭐ {stars}
                    </span>
                    <span className="px-2 py-1 rounded-xl bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300 text-xs font-black">
                      🏅 {stickers}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. AİLE MERKEZİ HUB (HEDEFLER / OKUMA LİDERLERİ / SABİTLENEN OKUMA)
      ===================================================================== */}
      <section className="rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-violet-500">Etkileşimli Merkez</p>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">Aile Merkezi</h2>
          </div>

          <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
            <button
              onClick={() => setHubTab("goals")}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-black transition-all",
                hubTab === "goals"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              )}
            >
              🎯 Hedefler ({activeGoals.length})
            </button>
            <button
              onClick={() => setHubTab("leaders")}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-black transition-all",
                hubTab === "leaders"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              )}
            >
              👑 Okuma Liderleri
            </button>
            <button
              onClick={() => setHubTab("pinned")}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-black transition-all",
                hubTab === "pinned"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              )}
            >
              📌 Sabit Okuma ({pinnedWidgets.length})
            </button>
          </div>
        </div>

        {hubTab === "goals" && (
          <div className="space-y-3">
            {activeGoals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-8 text-center space-y-2">
                <Target className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-slate-500">Aktif yol haritası bulunmuyor.</p>
                <Link href="/goals">
                  <Button size="sm" variant="outline" className="rounded-xl font-bold mt-1">
                    Yol Haritası Oluştur
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeGoals.slice(0, 4).map((g) => {
                  const totalCompleted = g.sections.reduce((acc, s) => acc + (s.completedUnits || 0), 0);
                  const pct = g.totalUnits > 0 ? Math.min(100, Math.round((totalCompleted / g.totalUnits) * 100)) : 0;
                  const assignee = familyMembers.find((m) => m.id === g.assigneeId);
                  return (
                    <div
                      key={g.id}
                      className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.04] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/goals/${g.id}`}
                            className="font-black text-sm text-slate-900 dark:text-white hover:text-indigo-600 truncate block"
                          >
                            {g.title}
                          </Link>
                          <p className="text-[11px] font-bold text-slate-500">
                            {assignee?.name.split(" ")[0] || "Aile"} · {totalCompleted}/{g.totalUnits} {g.unitName}
                          </p>
                        </div>
                        <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 shrink-0">
                          %{pct}
                        </span>
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          onClick={() => handleGoalStep(g, 1)}
                          className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs font-black hover:border-indigo-400"
                        >
                          +1
                        </button>
                        <button
                          onClick={() => handleGoalStep(g, 5)}
                          className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs font-black hover:border-indigo-400"
                        >
                          +5
                        </button>
                        <button
                          onClick={() => handleGoalStep(g, 0, true)}
                          className="ml-auto px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Bölüm Bitir
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {hubTab === "leaders" && (
          <div className="space-y-4">
            {readingLeaderboard.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">Okuma verisi henüz yok.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {readingLeaderboard.map((entry, idx) => {
                  const isChamp = idx === 0 && entry.score > 0;
                  return (
                    <div
                      key={entry.member.id}
                      className={cn(
                        "rounded-3xl border p-5 transition-all",
                        isChamp
                          ? "bg-gradient-to-br from-amber-500/15 via-yellow-500/10 to-orange-500/15 border-amber-400/50 shadow-lg"
                          : "bg-slate-50/70 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10"
                      )}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black text-white shadow"
                            style={{ backgroundColor: entry.member.color || "#6366f1" }}
                          >
                            {entry.member.name[0]}
                          </div>
                          <div>
                            <p className="font-black text-sm text-slate-900 dark:text-white">{entry.member.name}</p>
                            <p className="text-[11px] font-bold text-slate-500">#{idx + 1} Sıra</p>
                          </div>
                        </div>
                        {isChamp ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-black">
                            <Crown className="w-3 h-3" /> ŞAMPİYON
                          </span>
                        ) : (
                          <Trophy className="w-4 h-4 text-slate-400" />
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-200/60 dark:border-white/10">
                        <div>
                          <p className="text-base font-black text-slate-900 dark:text-white">{entry.finishedCount}</p>
                          <p className="text-[10px] font-bold text-slate-500">Biten</p>
                        </div>
                        <div>
                          <p className="text-base font-black text-indigo-600 dark:text-indigo-400">
                            {entry.totalPages}
                          </p>
                          <p className="text-[10px] font-bold text-slate-500">Sayfa</p>
                        </div>
                        <div>
                          <p className="text-base font-black text-emerald-600 dark:text-emerald-400">
                            {entry.minutesRead} dk
                          </p>
                          <p className="text-[10px] font-bold text-slate-500">Süre</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {hubTab === "pinned" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setPinModalOpen(true)} className="rounded-xl font-bold">
                <Pin className="w-3.5 h-3.5 mr-1.5" /> Kitap Sabitle
              </Button>
            </div>
            {pinnedWidgets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-8 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-slate-500">
                  Ana sayfadan hızlı takip etmek için okuduğun kitapları sabitleyebilirsin.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pinnedWidgets.map((pw) => {
                  const book = books.find((b) => b.id === pw.bookId);
                  const member = familyMembers.find((m) => m.id === pw.memberId);
                  const lib = userLibraries.find((l) => l.memberId === pw.memberId);
                  const ub = lib?.books?.find((b) => b.bookId === pw.bookId);
                  const pct = ub?.progress ?? 0;
                  if (!book || !member) return null;

                  return (
                    <div
                      key={`${pw.memberId}_${pw.bookId}`}
                      className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.04] p-4 flex gap-3.5 items-center"
                    >
                      <img
                        src={book.image || "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=200"}
                        alt={book.title}
                        className="w-12 h-16 rounded-xl object-cover shrink-0 shadow"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-black text-sm text-slate-900 dark:text-white truncate">{book.title}</p>
                            <p className="text-[11px] font-bold text-slate-500">{member.name.split(" ")[0]}</p>
                          </div>
                          <button
                            onClick={() =>
                              savePinned(
                                pinnedWidgets.filter(
                                  (x) => !(x.bookId === pw.bookId && x.memberId === pw.memberId)
                                )
                              )
                            }
                            className="p-1 text-slate-400 hover:text-rose-500"
                            title="Sabitlemeyi Kaldır"
                          >
                            <PinOff className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-black w-10 text-right">%{pct}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleAdjustReadingProgress(member.id, book.id, pct, -5)}
                            className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs font-black"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleAdjustReadingProgress(member.id, book.id, pct, 5)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-black"
                          >
                            +5%
                          </button>
                          <button
                            onClick={() => handleAdjustReadingProgress(member.id, book.id, pct, 15)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-black"
                          >
                            +15%
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* =====================================================================
          6. SON EKLENEN KİTAPLAR (KÜTÜPHANE RAFI)
      ===================================================================== */}
      {recentBooks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">Kütüphane Rafı</p>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Son Eklenen Kitaplar</h2>
            </div>
            <Link href="/library" className="text-xs font-black text-indigo-600 dark:text-indigo-400 hover:underline">
              Kütüphaneye Git →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {recentBooks.map((book) => {
              const readerStates = userLibraries
                .map((l) => l.books?.find((b) => b.bookId === book.id))
                .filter(Boolean);
              const avgProg =
                readerStates.length > 0
                  ? Math.round(
                      readerStates.reduce((acc, s) => acc + (s?.progress || 0), 0) / readerStates.length
                    )
                  : 0;
              return (
                <Link
                  key={book.id}
                  href={`/library/${book.id}`}
                  className="group rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col"
                >
                  <div className="relative aspect-[3/4] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={book.image || "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400"}
                      alt={book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {avgProg > 0 && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5">
                        <div className="flex items-center justify-between text-[10px] font-black text-white mb-1">
                          <span>Okuma</span>
                          <span>%{avgProg}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
                          <div className="h-full bg-amber-400 rounded-full" style={{ width: `${avgProg}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h3 className="font-black text-xs text-slate-900 dark:text-white line-clamp-1">{book.title}</h3>
                    <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">{book.author}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          7. KİŞİSEL PANOLAR (MEMBER DASHBOARD CARDS)
      ===================================================================== */}
      {familyMembers.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Üye Detayları</p>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Kişisel Panolar</h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                onClick={() => setSelectedMemberFocus("all")}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black border shrink-0",
                  selectedMemberFocus === "all"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10"
                )}
              >
                Tümü ({familyMembers.length})
              </button>
              {familyMembers.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedMemberFocus(m.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-black border shrink-0",
                    selectedMemberFocus === m.id
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10"
                  )}
                >
                  {m.name.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>

          <div
            className={cn(
              "grid gap-6 items-stretch",
              selectedMemberFocus === "all"
                ? "grid-cols-1 lg:grid-cols-2"
                : "grid-cols-1"
            )}
          >
            {displayedMembers.map((member) => (
              <MemberDashboardCard
                key={member.id}
                member={member}
                tasks={tasks}
                userLibraries={userLibraries}
                books={books}
                videos={videos}
                memorizationItems={memorizationItems}
                memorizationProgress={memorizationProgress}
                prayerProgress={prayerProgress}
                expanded={selectedMemberFocus !== "all"}
              />
            ))}
          </div>
        </section>
      )}

      {/* =====================================================================
          ALL MODULES MODAL (MOBILE "MORE" PARITY)
      ===================================================================== */}
      <Dialog open={toolsOpen} onOpenChange={setToolsOpen}>
        <DialogContent className="rounded-[2rem] max-w-3xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-500" /> Tüm Ailem Modülleri
            </DialogTitle>
            <DialogDescription>İstediğin araca tek tıkla geçiş yap.</DialogDescription>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            {ALL_TOOL_SECTIONS.map((sec) => (
              <div key={sec.title} className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">{sec.title}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {sec.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setToolsOpen(false)}
                      className="flex items-center gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 hover:border-indigo-400 dark:hover:border-indigo-500/40 bg-slate-50/70 dark:bg-white/[0.04] transition-all"
                    >
                      <div
                        className={cn(
                          "w-10 h-10 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shrink-0 shadow",
                          item.color
                        )}
                      >
                        <item.icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-sm text-slate-900 dark:text-white">{item.label}</p>
                        <p className="text-xs text-slate-500 truncate">{item.desc}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* =====================================================================
          PIN READING WIDGET MODAL
      ===================================================================== */}
      <Dialog open={pinModalOpen} onOpenChange={setPinModalOpen}>
        <DialogContent className="rounded-[2rem] max-w-md max-h-[80vh] overflow-y-auto bg-white dark:bg-slate-950">
          <DialogHeader>
            <DialogTitle className="font-black">Ana Sayfaya Kitap Sabitle</DialogTitle>
            <DialogDescription>Okunan kitaplardan birini hızlı ilerleme panosuna ekle.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 pt-2">
            {userLibraries.flatMap((lib) => {
              const member = familyMembers.find((m) => m.id === lib.memberId);
              if (!member) return [];
              return (lib.books || [])
                .filter((ub) => ub.status === "reading" || ub.status === "to-read")
                .map((ub) => {
                  const bk = books.find((b) => b.id === ub.bookId);
                  if (!bk) return null;
                  const already = pinnedWidgets.some(
                    (pw) => pw.bookId === bk.id && pw.memberId === member.id
                  );
                  return (
                    <button
                      key={`${member.id}_${bk.id}`}
                      onClick={() => {
                        if (already) {
                          savePinned(
                            pinnedWidgets.filter(
                              (x) => !(x.bookId === bk.id && x.memberId === member.id)
                            )
                          );
                        } else {
                          savePinned([...pinnedWidgets, { bookId: bk.id, memberId: member.id }]);
                        }
                      }}
                      className={cn(
                        "w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left",
                        already
                          ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-400"
                          : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="font-black text-sm truncate">{bk.title}</p>
                        <p className="text-xs text-slate-500">
                          {member.name.split(" ")[0]} · %{ub.progress || 0}
                        </p>
                      </div>
                      <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 shrink-0">
                        {already ? "Sabit ✓" : "Sabitle +"}
                      </span>
                    </button>
                  );
                });
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
