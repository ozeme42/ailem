"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  format,
  addDays,
  subDays,
  addWeeks,
  subWeeks,
  startOfWeek,
  startOfMonth,
  addMonths,
  subMonths,
  isSameMonth,
  isToday,
  isBefore,
  startOfDay,
  parseISO,
} from "date-fns";
import { tr } from "date-fns/locale";
import {
  Flame,
  Plus,
  Check,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Sparkles,
  Trophy,
  Star,
  ArrowLeft,
  X,
  ExternalLink,
  CheckCircle2,
  Award,
  Zap,
} from "lucide-react";

import { useAuth } from "@/components/auth-provider";
import {
  onTasksUpdate,
  addTask,
  updateTask,
  deleteTask,
  updateHabitCompletion,
  addBehaviorRecord,
  deleteBehaviorRecord,
} from "@/lib/dataService";
import type { Task } from "@/lib/data";
import { getTaskStars, getTaskPenaltyStars } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const HABIT_THEMES = [
  { name: "Okyanus", bg: "from-sky-500 to-indigo-600", soft: "bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30", accent: "#0284c7" },
  { name: "Alev", bg: "from-amber-500 to-rose-600", soft: "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30", accent: "#ea580c" },
  { name: "Orman", bg: "from-emerald-500 to-teal-600", soft: "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30", accent: "#059669" },
  { name: "Safir", bg: "from-violet-500 to-fuchsia-600", soft: "bg-violet-50 dark:bg-violet-500/15 border-violet-200 dark:border-violet-500/30", accent: "#7c3aed" },
  { name: "Gül", bg: "from-pink-500 to-rose-600", soft: "bg-pink-50 dark:bg-pink-500/15 border-pink-200 dark:border-pink-500/30", accent: "#db2777" },
];

const STARTER_HABITS = [
  { title: "💧 Günde 8 Bardak Su", category: "Kişisel" as const, rewardStars: 1 },
  { title: "📖 20 Sayfa Kitap Okuma", category: "Kişisel" as const, rewardStars: 2 },
  { title: "🏃 30 Dk Hareket / Yürüyüş", category: "Kişisel" as const, rewardStars: 2 },
  { title: "🧹 Odamı & Masamı Toplama", category: "Ev İşleri" as const, rewardStars: 1 },
  { title: "🌙 Erken Yatma (22:30)", category: "Kişisel" as const, rewardStars: 1 },
];

const WEEK_DAYS = [
  { id: "Mon", label: "Pzt", idx: 1 },
  { id: "Tue", label: "Sal", idx: 2 },
  { id: "Wed", label: "Çar", idx: 3 },
  { id: "Thu", label: "Per", idx: 4 },
  { id: "Fri", label: "Cum", idx: 5 },
  { id: "Sat", label: "Cmt", idx: 6 },
  { id: "Sun", label: "Paz", idx: 0 },
];

const DAY_IDX_TO_ID: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
  0: "Sun",
};

function computeStreak(habit: Task, completedDates: string[]): number {
  const set = new Set(completedDates);
  let streak = 0;
  let cursor = startOfDay(new Date());
  if (!set.has(format(cursor, "yyyy-MM-dd"))) {
    cursor = subDays(cursor, 1);
  }
  while (set.has(format(cursor, "yyyy-MM-dd"))) {
    streak++;
    cursor = subDays(cursor, 1);
    if (streak > 365) break;
  }
  return streak;
}

function ProgressRing({
  size = 84,
  stroke = 7,
  percent = 0,
}: {
  size?: number;
  stroke?: number;
  percent: number;
}) {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#habitRingGrad)"
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
        <defs>
          <linearGradient id="habitRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="text-lg font-black leading-none">{Math.round(clamped)}%</span>
        <span className="text-[9px] font-bold uppercase tracking-wider text-white/70 mt-0.5">Bugün</span>
      </div>
    </div>
  );
}

export default function HabitsPage() {
  const router = useRouter();
  const { user, familyId, familyMembers } = useAuth();
  const { toast } = useToast();

  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [selectedMemberId, setSelectedMemberId] = React.useState<string>("all");
  const [addOpen, setAddOpen] = React.useState(false);
  const [calendarHabit, setCalendarHabit] = React.useState<Task | null>(null);
  const [calMode, setCalMode] = React.useState<"week" | "month">("week");
  const [calWeekRef, setCalWeekRef] = React.useState(new Date());
  const [calMonthRef, setCalMonthRef] = React.useState(new Date());

  // Add Habit form state
  const [newTitle, setNewTitle] = React.useState("");
  const [newAssigneeId, setNewAssigneeId] = React.useState("");
  const [newRecType, setNewRecType] = React.useState<"daily" | "weekly">("daily");
  const [newDays, setNewDays] = React.useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [newStars, setNewStars] = React.useState<number>(2);
  const [newBonusEvery, setNewBonusEvery] = React.useState<number>(3);
  const [newBonusStars, setNewBonusStars] = React.useState<number>(3);
  const [saving, setSaving] = React.useState(false);

  const undoRef = React.useRef<Record<string, { id: string; memberId: string; stars: number }[]>>({});

  React.useEffect(() => {
    const unsub = onTasksUpdate(setTasks);
    return () => unsub();
  }, []);

  React.useEffect(() => {
    if (!newAssigneeId && familyMembers.length > 0) {
      const child = familyMembers.find((m) => m.role?.includes("Çocuk") || m.role?.includes("Cocuk"));
      setNewAssigneeId(child?.id || familyMembers[0].id);
    }
  }, [familyMembers, newAssigneeId]);

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const todayDayId = DAY_IDX_TO_ID[new Date().getDay()];

  const habits = React.useMemo(() => {
    return tasks
      .filter((t) => t.isRecurring)
      .filter((t) => selectedMemberId === "all" || t.assigneeId === selectedMemberId)
      .sort((a, b) => (b.streak || 0) - (a.streak || 0));
  }, [tasks, selectedMemberId]);

  const liveCalendarHabit = React.useMemo(() => {
    if (!calendarHabit) return null;
    return tasks.find((t) => t.id === calendarHabit.id) || calendarHabit;
  }, [tasks, calendarHabit]);

  const stats = React.useMemo(() => {
    const total = habits.length;
    const completedToday = habits.filter((h) => h.completedDates?.includes(todayStr)).length;
    const bestStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak || h.streak || 0), 0);
    const activeStreaks = habits.filter((h) => (h.streak || 0) > 0).length;
    const percent = total > 0 ? Math.round((completedToday / total) * 100) : 0;
    return { total, completedToday, bestStreak, activeStreaks, percent };
  }, [habits, todayStr]);

  const weekStripDays = React.useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, []);

  const toggleDay = async (habit: Task, day: Date) => {
    const dateKey = format(day, "yyyy-MM-dd");
    const wasCompleted = Boolean(habit.completedDates?.includes(dateKey));
    const willComplete = !wasCompleted;
    const recKey = `${habit.id}:${dateKey}`;
    const member = familyMembers.find((m) => m.id === habit.assigneeId);

    const nextSet = new Set(habit.completedDates || []);
    if (willComplete) nextSet.add(dateKey);
    else nextSet.delete(dateKey);
    const nextDates = Array.from(nextSet).sort();
    const newStreak = computeStreak(habit, nextDates);

    try {
      await updateHabitCompletion(habit.id, day, willComplete);
      await updateTask(habit.id, {
        streak: newStreak,
        bestStreak: Math.max(habit.bestStreak || 0, newStreak),
      });

      if (willComplete && familyId && habit.assigneeId && member) {
        const dailyStars = getTaskStars(habit);
        const bonusEvery = typeof habit.streakBonusEvery === "number" ? habit.streakBonusEvery : 3;
        const bonusStars = typeof habit.streakBonusStars === "number" ? habit.streakBonusStars : 3;
        const hitBonus = bonusEvery > 0 && bonusStars > 0 && newStreak > 0 && newStreak % bonusEvery === 0;
        const createdRecs: { id: string; memberId: string; stars: number }[] = [];

        if (dailyStars > 0) {
          const rid = await addBehaviorRecord(familyId, {
            familyId,
            memberId: habit.assigneeId,
            memberName: member.name,
            type: "positive",
            title: `Alışkanlık: ${habit.title}`,
            emoji: "⭐",
            stars: dailyStars,
            createdBy: user?.name || "Alışkanlıklar",
          });
          if (rid) createdRecs.push({ id: rid, memberId: habit.assigneeId, stars: dailyStars });
        }
        if (hitBonus) {
          const bid = await addBehaviorRecord(familyId, {
            familyId,
            memberId: habit.assigneeId,
            memberName: member.name,
            type: "positive",
            title: `🔥 ${newStreak} Günlük Seri Bonusu: ${habit.title}`,
            emoji: "🔥",
            stars: bonusStars,
            createdBy: user?.name || "Alışkanlıklar",
          });
          if (bid) createdRecs.push({ id: bid, memberId: habit.assigneeId, stars: bonusStars });
        }
        if (createdRecs.length > 0) undoRef.current[recKey] = createdRecs;

        const earnedTotal = dailyStars + (hitBonus ? bonusStars : 0);
        toast({
          title: hitBonus
            ? `🔥 SERİ BONUSU! +${earnedTotal} ⭐`
            : earnedTotal > 0
            ? `🎉 ${member.name.split(" ")[0]} +${earnedTotal} ⭐ kazandı!`
            : "Alışkanlık tamamlandı ✓",
          description: `${habit.title} • Seri: ${newStreak} gün`,
          action: (
            <ToastAction
              altText="Geri Al"
              onClick={async () => {
                await updateHabitCompletion(habit.id, day, false);
                const list = undoRef.current[recKey] || [];
                delete undoRef.current[recKey];
                for (const r of list) {
                  await deleteBehaviorRecord(familyId, r.id, r.memberId, r.stars, "positive").catch(() => {});
                }
              }}
            >
              Geri Al
            </ToastAction>
          ),
        });
      } else if (!willComplete && familyId) {
        const list = undoRef.current[recKey] || [];
        delete undoRef.current[recKey];
        for (const r of list) {
          await deleteBehaviorRecord(familyId, r.id, r.memberId, r.stars, "positive").catch(() => {});
        }
      }
    } catch {
      toast({ title: "Hata", description: "Alışkanlık güncellenemedi.", variant: "destructive" });
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAssigneeId || saving) return;
    setSaving(true);
    try {
      await addTask({
        title: newTitle.trim(),
        assigneeId: newAssigneeId,
        startDate: todayStr,
        dueDate: todayStr,
        category: "Kişisel",
        points: Math.max(15, newStars * 15),
        rewardStars: newStars,
        penaltyStars: 1,
        streakBonusEvery: newBonusEvery,
        streakBonusStars: newBonusStars,
        completed: false,
        subtasks: [],
        isRecurring: true,
        recurrenceType: newRecType,
        ...(newRecType === "weekly" ? { recurrenceDays: newDays } : {}),
        streak: 0,
        bestStreak: 0,
        completedDates: [],
        missedDates: [],
      });
      setNewTitle("");
      setAddOpen(false);
      toast({ title: "Alışkanlık oluşturuldu!", description: "Serini başlatmak için bugün işaretle." });
    } catch {
      toast({ title: "Hata", description: "Alışkanlık kaydedilemedi.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleAddStarterPack = async () => {
    const targetId =
      selectedMemberId !== "all"
        ? selectedMemberId
        : newAssigneeId || familyMembers[0]?.id || user?.uid;
    if (!targetId) return;
    try {
      for (const h of STARTER_HABITS) {
        await addTask({
          title: h.title,
          assigneeId: targetId,
          startDate: todayStr,
          dueDate: todayStr,
          category: h.category,
          points: h.rewardStars * 15,
          rewardStars: h.rewardStars,
          penaltyStars: 1,
          streakBonusEvery: 3,
          streakBonusStars: 3,
          completed: false,
          isRecurring: true,
          recurrenceType: "daily",
          streak: 0,
          bestStreak: 0,
          completedDates: [],
        });
      }
      toast({ title: "5 Başlangıç Alışkanlığı Eklendi!", description: "Günlük takip etmeye hazır." });
    } catch {
      toast({ title: "Hata", description: "Paket eklenemedi.", variant: "destructive" });
    }
  };

  const handleDeleteHabit = async (habitId: string) => {
    try {
      await deleteTask(habitId);
      toast({ title: "Alışkanlık silindi" });
    } catch {
      toast({ title: "Silinemedi", variant: "destructive" });
    }
  };

  const monthDaysGrid = React.useMemo(() => {
    const monthStart = startOfMonth(calMonthRef);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [calMonthRef]);

  const weekModalDays = React.useMemo(() => {
    const start = startOfWeek(calWeekRef, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [calWeekRef]);

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* AURORA HERO HEADER */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#1b1246] to-[#3b0a45] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <SidebarTrigger className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 h-8 px-3 text-xs font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Geri
              </Button>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-200">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Zinciri Kırma
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Alışkanlık Takipçisi</h1>
              <p className="text-sm text-indigo-100/80 font-medium mt-1">
                {format(new Date(), "d MMMM EEEE", { locale: tr })} · Günlük seri ve yıldız bonusları
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                onClick={() => setAddOpen(true)}
                className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black shadow-lg shadow-amber-500/25 border-0"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Yeni Alışkanlık
              </Button>
              <Button
                onClick={handleAddStarterPack}
                variant="secondary"
                className="rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold backdrop-blur"
              >
                <Sparkles className="w-4 h-4 mr-1.5 text-amber-300" /> 5 Temel Paket Ekle
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-5 rounded-3xl border border-white/15 bg-white/10 backdrop-blur-xl p-4 sm:p-5 shrink-0">
            <ProgressRing size={86} stroke={8} percent={stats.percent} />
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-white/75 font-semibold">Bugün:</span>
                <span className="font-black text-white">
                  {stats.completedToday} / {stats.total}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <span className="text-white/75 font-semibold">Aktif Seri:</span>
                <span className="font-black text-white">{stats.activeStreaks}</span>
              </div>
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-300" />
                <span className="text-white/75 font-semibold">Rekor Seri:</span>
                <span className="font-black text-white">{stats.bestStreak} gün</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MEMBER FILTER CHIPS */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedMemberId("all")}
          className={cn(
            "px-4 py-2 rounded-2xl text-xs font-black transition-all shrink-0 border",
            selectedMemberId === "all"
              ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 shadow-md"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-indigo-300"
          )}
        >
          Tüm Aile ({tasks.filter((t) => t.isRecurring).length})
        </button>
        {familyMembers.map((m) => {
          const count = tasks.filter((t) => t.isRecurring && t.assigneeId === m.id).length;
          const active = selectedMemberId === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setSelectedMemberId(m.id)}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-black transition-all shrink-0 border",
                active
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-indigo-300"
              )}
            >
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white"
                style={{ backgroundColor: m.color || "#6366f1" }}
              >
                {m.name[0]}
              </span>
              {m.name.split(" ")[0]}
              <span className={cn("opacity-70", active ? "text-indigo-100" : "")}>({count})</span>
            </button>
          );
        })}
      </div>

      {/* HABITS GRID */}
      {habits.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-slate-300 dark:border-white/15 bg-white/70 dark:bg-slate-900/60 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
            <Flame className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">Henüz alışkanlık yok</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Kendin özel bir alışkanlık ekle veya tek tıkla 5 temel günlük alışkanlık paketini başlat.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => setAddOpen(true)} className="rounded-xl font-bold">
              <Plus className="w-4 h-4 mr-1.5" /> İlk Alışkanlığı Ekle
            </Button>
            <Button onClick={handleAddStarterPack} variant="outline" className="rounded-xl font-bold">
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" /> Başlangıç Paketi
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {habits.map((habit, idx) => {
            const theme = HABIT_THEMES[idx % HABIT_THEMES.length];
            const member = familyMembers.find((m) => m.id === habit.assigneeId);
            const isDoneToday = Boolean(habit.completedDates?.includes(todayStr));
            const stars = getTaskStars(habit);
            const streak = habit.streak || 0;
            const best = habit.bestStreak || streak;
            const totalDone = habit.completedDates?.length || 0;
            const isWeeklyDueToday =
              habit.recurrenceType !== "weekly" ||
              !habit.recurrenceDays?.length ||
              habit.recurrenceDays.includes(todayDayId);

            return (
              <div
                key={habit.id}
                className={cn(
                  "group relative overflow-hidden rounded-[1.75rem] border p-5 transition-all duration-200 bg-white dark:bg-slate-900/90 shadow-sm hover:shadow-xl",
                  isDoneToday
                    ? "border-emerald-300 dark:border-emerald-500/40 ring-1 ring-emerald-500/20"
                    : "border-slate-200/80 dark:border-white/10"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      onClick={() => toggleDay(habit, new Date())}
                      className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all shadow-md",
                        isDoneToday
                          ? "bg-gradient-to-br from-emerald-500 to-teal-600 text-white scale-105"
                          : cn("bg-gradient-to-br text-white hover:scale-105 opacity-90", theme.bg)
                      )}
                      title={isDoneToday ? "Bugünkü işareti kaldır" : "Bugün tamamla"}
                    >
                      {isDoneToday ? <Check className="w-6 h-6" strokeWidth={3} /> : <Flame className="w-6 h-6" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3
                          className={cn(
                            "font-black text-base tracking-tight truncate",
                            isDoneToday
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-slate-900 dark:text-white"
                          )}
                        >
                          {habit.title}
                        </h3>
                        {stars > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                            +{stars} ⭐
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {member && (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-4 h-4 rounded-full text-[9px] font-black text-white flex items-center justify-center"
                              style={{ backgroundColor: member.color || "#6366f1" }}
                            >
                              {member.name[0]}
                            </span>
                            {member.name.split(" ")[0]}
                          </span>
                        )}
                        <span>•</span>
                        <span>{habit.recurrenceType === "weekly" ? "Haftalık" : "Günlük"}</span>
                        {!isWeeklyDueToday && (
                          <span className="text-slate-400">(Bugün dinlenme günü)</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setCalendarHabit(habit);
                        setCalMode("week");
                        setCalWeekRef(new Date());
                        setCalMonthRef(new Date());
                      }}
                      className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors"
                      title="Takvimi Aç"
                    >
                      <CalendarIcon className="w-4 h-4" />
                    </button>
                    <Link
                      href={`/habits/${habit.id}`}
                      className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors"
                      title="Detay Sayfası"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleDeleteHabit(habit.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 7-DAY INTERACTIVE STRIP */}
                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {weekStripDays.map((day) => {
                      const key = format(day, "yyyy-MM-dd");
                      const done = Boolean(habit.completedDates?.includes(key));
                      const todayFlag = isToday(day);
                      return (
                        <button
                          key={key}
                          onClick={() => toggleDay(habit, day)}
                          className={cn(
                            "flex flex-col items-center justify-center w-9 h-12 rounded-xl border text-[10px] font-black transition-all",
                            done
                              ? "bg-emerald-500 text-white border-emerald-500 shadow-sm shadow-emerald-500/25"
                              : todayFlag
                              ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-400/50 text-indigo-700 dark:text-indigo-300"
                              : "bg-slate-50 dark:bg-white/5 border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:border-slate-300"
                          )}
                          title={format(day, "d MMMM EEEE", { locale: tr })}
                        >
                          <span className="text-[9px] uppercase opacity-80">
                            {format(day, "EEEEEE", { locale: tr })}
                          </span>
                          <span className="mt-0.5">{done ? "✓" : format(day, "d")}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="inline-flex items-center gap-1 text-xs font-black text-amber-600 dark:text-amber-400">
                        <Flame className="w-3.5 h-3.5" /> {streak} gün
                      </div>
                      <p className="text-[10px] font-bold text-slate-400">
                        Rekor: {best} · Top: {totalDone}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD HABIT DIALOG */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-[2rem] max-w-md border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-xl font-black flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-500" /> Yeni Alışkanlık Oluştur
            </DialogTitle>
            <DialogDescription>
              Düzenli takip et, seri yap ve her tamamlamada yıldız kazan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateHabit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500">Alışkanlık Adı</label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Örn: 💧 2 Litre Su İçmek"
                className="rounded-xl h-11 font-semibold"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500">Aile Üyesi</label>
              <div className="flex flex-wrap gap-2">
                {familyMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setNewAssigneeId(m.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5",
                      newAssigneeId === m.id
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300"
                    )}
                  >
                    <span
                      className="w-4 h-4 rounded-full text-[9px] font-black text-white flex items-center justify-center"
                      style={{ backgroundColor: m.color || "#6366f1" }}
                    >
                      {m.name[0]}
                    </span>
                    {m.name.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500">Tekrar Sıklığı</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewRecType("daily")}
                  className={cn(
                    "py-2.5 rounded-xl text-xs font-black border",
                    newRecType === "daily"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent"
                      : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                  )}
                >
                  Her Gün
                </button>
                <button
                  type="button"
                  onClick={() => setNewRecType("weekly")}
                  className={cn(
                    "py-2.5 rounded-xl text-xs font-black border",
                    newRecType === "weekly"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent"
                      : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                  )}
                >
                  Belirli Günler
                </button>
              </div>
              {newRecType === "weekly" && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {WEEK_DAYS.map((d) => {
                    const active = newDays.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setNewDays((prev) =>
                            active ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                          )
                        }
                        className={cn(
                          "px-2.5 py-1.5 rounded-lg text-xs font-bold border",
                          active
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                        )}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-500">Günlük ⭐</label>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  value={newStars}
                  onChange={(e) => setNewStars(Number(e.target.value) || 0)}
                  className="rounded-xl mt-1 font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-slate-500">Seri Eşiği (Gün)</label>
                <Input
                  type="number"
                  min={0}
                  max={30}
                  value={newBonusEvery}
                  onChange={(e) => setNewBonusEvery(Number(e.target.value) || 0)}
                  className="rounded-xl mt-1 font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-slate-500">Seri Bonusu ⭐</label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={newBonusStars}
                  onChange={(e) => setNewBonusStars(Number(e.target.value) || 0)}
                  className="rounded-xl mt-1 font-bold"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={saving || !newTitle.trim()}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-black"
            >
              {saving ? "Kaydediliyor..." : "Alışkanlığı Başlat"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* HABIT CALENDAR MODAL (7-Day & 42-Day Month View) */}
      <Dialog open={!!liveCalendarHabit} onOpenChange={(o) => !o && setCalendarHabit(null)}>
        <DialogContent className="rounded-[2rem] max-w-lg border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900">
          {liveCalendarHabit && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-black flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5 text-indigo-500" />
                  {liveCalendarHabit.title}
                </DialogTitle>
                <DialogDescription>
                  Mevcut Seri: {liveCalendarHabit.streak || 0} gün · En İyi:{" "}
                  {liveCalendarHabit.bestStreak || liveCalendarHabit.streak || 0} gün
                </DialogDescription>
              </DialogHeader>

              <div className="flex items-center justify-between gap-2 bg-slate-100 dark:bg-white/5 p-1 rounded-2xl">
                <button
                  onClick={() => setCalMode("week")}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-xs font-black transition-all",
                    calMode === "week"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  )}
                >
                  Haftalık Liste
                </button>
                <button
                  onClick={() => setCalMode("month")}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-xs font-black transition-all",
                    calMode === "month"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  )}
                >
                  Aylık Takvim
                </button>
              </div>

              {calMode === "week" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCalWeekRef((d) => subWeeks(d, 1))}
                      className="rounded-xl"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {format(weekModalDays[0], "d MMM", { locale: tr })} -{" "}
                      {format(weekModalDays[6], "d MMM yyyy", { locale: tr })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCalWeekRef((d) => addWeeks(d, 1))}
                      className="rounded-xl"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="space-y-1.5">
                    {weekModalDays.map((day) => {
                      const key = format(day, "yyyy-MM-dd");
                      const done = Boolean(liveCalendarHabit.completedDates?.includes(key));
                      const pastMissed =
                        !done && isBefore(day, startOfDay(new Date())) && !isToday(day);
                      return (
                        <button
                          key={key}
                          onClick={() => toggleDay(liveCalendarHabit, day)}
                          className={cn(
                            "w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-left transition-all",
                            done
                              ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30"
                              : pastMissed
                              ? "bg-rose-50/50 dark:bg-rose-500/10 border-rose-200/60 dark:border-rose-500/20"
                              : "bg-slate-50 dark:bg-white/5 border-slate-200/70 dark:border-white/10"
                          )}
                        >
                          <div>
                            <p className="text-sm font-black text-slate-900 dark:text-white">
                              {format(day, "EEEE", { locale: tr })}
                            </p>
                            <p className="text-xs text-slate-500">{format(day, "d MMMM yyyy", { locale: tr })}</p>
                          </div>
                          <span
                            className={cn(
                              "w-8 h-8 rounded-xl flex items-center justify-center font-black",
                              done
                                ? "bg-emerald-500 text-white"
                                : pastMissed
                                ? "bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
                                : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10"
                            )}
                          >
                            {done ? <Check className="w-4 h-4" /> : pastMissed ? <X className="w-4 h-4" /> : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCalMonthRef((d) => subMonths(d, 1))}
                      className="rounded-xl"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-sm font-black capitalize">
                      {format(calMonthRef, "MMMM yyyy", { locale: tr })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCalMonthRef((d) => addMonths(d, 1))}
                      className="rounded-xl"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black text-slate-400 uppercase">
                    {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((d) => (
                      <div key={d} className="py-1">{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {monthDaysGrid.map((day) => {
                      const key = format(day, "yyyy-MM-dd");
                      const inMonth = isSameMonth(day, calMonthRef);
                      const done = Boolean(liveCalendarHabit.completedDates?.includes(key));
                      const todayFlag = isToday(day);
                      return (
                        <button
                          key={key}
                          onClick={() => toggleDay(liveCalendarHabit, day)}
                          className={cn(
                            "h-10 rounded-xl text-xs font-black flex flex-col items-center justify-center transition-all border",
                            !inMonth && "opacity-30",
                            done
                              ? "bg-emerald-500 text-white border-emerald-500 shadow-sm"
                              : todayFlag
                              ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200"
                              : "bg-slate-50 dark:bg-white/5 border-transparent hover:border-slate-300"
                          )}
                        >
                          {format(day, "d")}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
