"use client";

import * as React from "react";
import Link from "next/link";
import {
  Plus, Search, X, Trophy, Target, Star,
  LayoutGrid, Check, Edit, Trash2, MoreHorizontal, ArrowLeft,
  BookOpen, ChevronDown, Sparkles, Printer, FileSpreadsheet, ChevronLeft, ChevronRight, CalendarDays,
  ListTodo, Flame, CheckCircle2
} from "lucide-react";
import { useRouter } from "next/navigation";
import { format, subDays, startOfDay, addWeeks, addMonths } from "date-fns";
import { tr } from "date-fns/locale";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToastAction } from "@/components/ui/toast";
import { NewTaskForm } from "@/components/new-task-form";
import { HabitTrackerCard } from "@/components/habit-tracker-card";
import { FamilyMember, Task, MemorizationItem, MemorizationProgress, PrayerProgress, getLevelInfo } from "@/lib/data";
import {
  onTasksUpdate, addTask, updateTask, updateHabitCompletion, deleteTask,
  onMemorizationItemsUpdate, onMemorizationProgressUpdate, updateMemorizationProgress,
  onPrayerProgressUpdate, updatePrayerProgress,
  addBehaviorRecord, deleteBehaviorRecord
} from "@/lib/dataService";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/page-header";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  openTasksPrintWindow,
  downloadTasksExcelCSV,
  getPrintPeriodTitle,
  getPrintPeriodDays,
  type PrintPeriod,
} from "@/lib/printTasksSheet";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

const STAR_OPTIONS = [0, 1, 2, 3, 5, 10];
const JS_DAY_TO_ID = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const TASK_TEMPLATES: { title: string; stars: number; recurring: boolean; emoji: string }[] = [
  { title: "Odanı topla", stars: 2, recurring: false, emoji: "🛏️" },
  { title: "Oyuncakları topla", stars: 2, recurring: false, emoji: "🧸" },
  { title: "Dişlerini fırçala", stars: 1, recurring: true, emoji: "🦷" },
  { title: "20 dk kitap oku", stars: 2, recurring: true, emoji: "📖" },
  { title: "Sofraya yardım et", stars: 2, recurring: false, emoji: "🍽️" },
  { title: "Bitkileri sula", stars: 1, recurring: false, emoji: "🌱" },
];

function getTaskStars(task: Task): number {
  return typeof task.rewardStars === "number" ? task.rewardStars : 1;
}

function getTaskPenaltyStars(task: Task): number {
  if (typeof task.penaltyStars === "number") return task.penaltyStars;
  const r = getTaskStars(task);
  return r > 0 ? r : 1;
}

function computeStreakFromDates(habit: Task, completedDates: string[]): number {
  const dateSet = new Set(completedDates.map((d) => d.slice(0, 10)));
  const scheduledDays =
    habit.recurrenceType === "weekly" && habit.recurrenceDays && habit.recurrenceDays.length > 0
      ? new Set(habit.recurrenceDays)
      : null;
  const isScheduledDay = (d: Date) => !scheduledDays || scheduledDays.has(JS_DAY_TO_ID[d.getDay()]);
  let streak = 0;
  let cursor = startOfDay(new Date());
  if (!dateSet.has(format(cursor, "yyyy-MM-dd"))) {
    cursor = subDays(cursor, 1);
  }
  for (let i = 0; i < 365; i++) {
    const key = format(cursor, "yyyy-MM-dd");
    if (isScheduledDay(cursor)) {
      if (dateSet.has(key)) streak++;
      else break;
    } else if (dateSet.has(key)) {
      streak++;
    }
    cursor = subDays(cursor, 1);
  }
  return streak;
}

const DEFAULT_ACCENT = "#6366f1";
const MOD_COLOR: Record<string, string> = { Ezber: "#0d9488", Namaz: "#059669" };

const TaskRow = ({
  task, accent, todayStr,
  onToggle, onToggleSubtask, onDeductMissed, onEdit, onDelete
}: {
  task: Task;
  accent?: string;
  todayStr: string;
  onToggle: () => void;
  onToggleSubtask: (subId: string) => void;
  onDeductMissed: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const stars = getTaskStars(task);
  const penalty = getTaskPenaltyStars(task);
  const missedToday = task.missedDates?.includes(todayStr);
  const accentColor = accent || DEFAULT_ACCENT;
  const subTotal = task.subtasks?.length || 0;
  const subDone = task.subtasks?.filter((s) => s.completed).length || 0;

  return (
    <div className={cn(
      "relative rounded-2xl border transition-all duration-200 group overflow-hidden",
      task.completed
        ? "bg-slate-50/80 dark:bg-slate-800/40 border-transparent"
        : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:shadow-md hover:shadow-slate-200/60 dark:hover:shadow-none"
    )}>
      {!task.completed && <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: accentColor }} />}
      <div className="flex items-center gap-3 pl-4 pr-3 py-2.5">
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all",
            task.completed
              ? "border-transparent bg-emerald-500 text-white"
              : "bg-white dark:bg-slate-900 hover:scale-110"
          )}
          style={!task.completed ? { borderColor: accentColor, color: accentColor } : undefined}
          title={task.completed ? "Geri al" : "Tamamla"}
        >
          {task.completed && <Check className="w-3 h-3" strokeWidth={3} />}
        </button>

        <div className="flex-1 min-w-0 cursor-pointer" onClick={onToggle}>
          <span className={cn("text-sm font-bold block truncate", task.completed ? "line-through text-slate-400" : "text-slate-800 dark:text-slate-100")}>
            {task.title}
          </span>
          {(subTotal > 0 || (task.dueDate && !task.completed)) && (
            <div className="flex items-center gap-2 mt-0.5 text-[10px] font-semibold text-slate-400">
              {subTotal > 0 && <span>{subDone}/{subTotal} alt görev</span>}
              {task.dueDate && !task.completed && (
                <span>{format(new Date(task.dueDate), "d MMM", { locale: tr })}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {stars > 0 && (
            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/20">
              +{stars}⭐
            </span>
          )}
          {!task.completed && penalty > 0 && !missedToday && (
            <button
              type="button"
              onClick={onDeductMissed}
              className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/20 transition-colors"
              title="Yapılmadı (-yıldız)"
            >
              -{penalty}⭐
            </button>
          )}
          {missedToday && !task.completed && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">Ceza işlendi</span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 md:opacity-0 md:group-hover:opacity-100 transition-opacity hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-600">
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl shadow-xl">
              <DropdownMenuItem onClick={onEdit} className="cursor-pointer rounded-lg"><Edit className="w-4 h-4 mr-2 text-blue-500" /> Düzenle</DropdownMenuItem>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <DropdownMenuItem onSelect={e => e.preventDefault()} className="text-rose-600 focus:bg-rose-50 cursor-pointer rounded-lg"><Trash2 className="w-4 h-4 mr-2" /> Sil</DropdownMenuItem>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-3xl">
                  <AlertDialogHeader><AlertDialogTitle>Emin misin?</AlertDialogTitle><AlertDialogDescription>Bu görevi silmek üzeresin.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel className="rounded-xl">Vazgeç</AlertDialogCancel><AlertDialogAction onClick={onDelete} className="rounded-xl bg-rose-600 hover:bg-rose-700">Sil</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {task.subtasks && task.subtasks.length > 0 && !task.completed && (
        <div className="px-4 pb-2.5 pl-11 space-y-1">
          {task.subtasks.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onToggleSubtask(st.id)}
              className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 w-full text-left"
            >
              <span className={cn("w-3.5 h-3.5 rounded border flex items-center justify-center", st.completed ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-300 bg-white dark:bg-slate-800")}>
                {st.completed && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
              </span>
              <span className={cn(st.completed && "line-through text-slate-400")}>{st.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const ModRow = ({ task, accent }: { task: MT; accent?: string }) => {
  const [loading, setLoading] = React.useState(false);
  const accentColor = accent || MOD_COLOR[task.module] || DEFAULT_ACCENT;
  const Icon = task.icon;
  return (
    <div className={cn("relative overflow-hidden flex items-center gap-3 pl-4 pr-3 py-2.5 rounded-2xl border transition-all", task.isCompleted ? "bg-slate-50/80 dark:bg-slate-800/40 border-transparent" : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-white/10 hover:shadow-md hover:shadow-slate-200/60 dark:hover:shadow-none")}>
      {!task.isCompleted && <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: accentColor }} />}
      <button onClick={async () => { setLoading(true); try { await task.onToggle(!task.isCompleted); } finally { setLoading(false); } }} disabled={loading}
        className={cn("w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all", task.isCompleted ? "border-transparent bg-emerald-500 text-white" : "bg-white dark:bg-slate-900 hover:scale-110", loading && "opacity-50 cursor-wait")}
        style={!task.isCompleted ? { borderColor: accentColor, color: accentColor } : undefined}>
        {task.isCompleted && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
      </button>
      <span className={cn("flex-1 text-sm font-bold truncate", task.isCompleted ? "line-through text-slate-400" : "text-slate-800 dark:text-slate-100")}>{task.title}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        {task.stars > 0 && <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/20">+{task.stars}⭐</span>}
        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-lg flex items-center gap-1 bg-slate-50 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-white/10"><Icon className="w-2.5 h-2.5" />{task.module}</span>
      </div>
    </div>
  );
};

const MemberSection = ({
  member, subtitle, badges, defaultOpen = true, children
}: {
  member: FamilyMember;
  subtitle?: string;
  badges?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) => {
  const [open, setOpen] = React.useState(defaultOpen);
  const accent = member.color || DEFAULT_ACCENT;
  return (
    <section className="rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm shadow-slate-200/60 dark:shadow-none">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full relative flex items-center justify-between gap-3 pl-5 pr-4 py-4 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-white/5"
      >
        <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: accent }} />
        <div className="flex items-center gap-3 min-w-0">
          <Avatar className="w-11 h-11 shrink-0 shadow-sm">
            <AvatarFallback className="rounded-2xl font-black text-white text-base" style={{ backgroundColor: accent }}>
              {member.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="font-black text-base text-slate-900 dark:text-white truncate">{member.name}</p>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {member.role}{subtitle ? ` · ${subtitle}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {badges}
          <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform", open && "rotate-180")} />
        </div>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-3 border-t border-slate-100 dark:border-white/5 space-y-2 bg-slate-50/60 dark:bg-white/[0.02]">
          {children}
        </div>
      )}
    </section>
  );
};

const RowGroupLabel = ({ emoji, label, count }: { emoji: string; label: string; count: number }) => (
  <div className="flex items-center gap-1.5 px-1 pt-1">
    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">{emoji} {label}</span>
    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-white/10 text-slate-500 dark:text-slate-400">{count}</span>
  </div>
);

type MT = { id: string; title: string; module: string; stars: number; assigneeId: string; isCompleted: boolean; dueDate?: string; icon: any; onToggle: (c: boolean) => Promise<void> };

export default function TasksPage() {
  const router = useRouter();
  const { user, familyId, familyMembers } = useAuth();
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [mi, setMI] = React.useState<MemorizationItem[]>([]);
  const [mp, setMP] = React.useState<MemorizationProgress[]>([]);
  const [pp, setPP] = React.useState<PrayerProgress[]>([]);
  const [search, setSearch] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editTask, setEditTask] = React.useState<Task | null>(null);
  const [tab, setTab] = React.useState<"tasks" | "habits" | "leaderboard">("tasks");
  const [filter, setFilter] = React.useState<"pending" | "completed">("pending");
  const [mid, setMid] = React.useState<string | null>(null);

  // Quick inline add state (mirrors mobile)
  const [quickTitle, setQuickTitle] = React.useState("");
  const [quickStars, setQuickStars] = React.useState(2);
  const [savingQuick, setSavingQuick] = React.useState(false);
  const [quickAssigneeId, setQuickAssigneeId] = React.useState<string>("");

  // Printable Excel-style matrix modal state
  const [printOpen, setPrintOpen] = React.useState(false);
  const [printPeriod, setPrintPeriod] = React.useState<PrintPeriod>("weekly");
  const [printRefDate, setPrintRefDate] = React.useState<Date>(() => new Date());
  const [printMemberIds, setPrintMemberIds] = React.useState<string[]>([]);
  const [printAllMembers, setPrintAllMembers] = React.useState(true);
  const [printIncludeHabits, setPrintIncludeHabits] = React.useState(true);
  const [printIncludeTasks, setPrintIncludeTasks] = React.useState(true);
  const [printIncludePrayers, setPrintIncludePrayers] = React.useState(false);
  const [printPrefill, setPrintPrefill] = React.useState(false);
  const [printBlankRows, setPrintBlankRows] = React.useState(3);

  const openPrintDialog = (specificMemberId?: string | null) => {
    const targetId = specificMemberId ?? mid;
    if (targetId) {
      setPrintAllMembers(false);
      setPrintMemberIds([targetId]);
    } else {
      setPrintAllMembers(true);
      setPrintMemberIds(familyMembers.map((m) => m.id));
    }
    setPrintOpen(true);
  };

  // Store created behavior record IDs + metadata so Undo rolls back cleanly
  const sessionRecordsRef = React.useRef<Record<string, { id: string; memberId: string; stars: number; type: "positive" | "negative" }[]>>({});

  const { toast } = useToast();

  React.useEffect(() => {
    const u1 = onTasksUpdate(setTasks);
    const u3 = onMemorizationItemsUpdate(setMI);
    const u4 = onMemorizationProgressUpdate(setMP);
    const u5 = onPrayerProgressUpdate(setPP);
    return () => { u1(); u3(); u4(); u5(); };
  }, []);

  const ga = React.useCallback((id: string) => familyMembers.find(m => m.id === id), [familyMembers]);
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const defaultAssignee = React.useMemo(() => {
    if (quickAssigneeId) {
      const picked = familyMembers.find(m => m.id === quickAssigneeId);
      if (picked) return picked;
    }
    if (mid) return ga(mid);
    return familyMembers.find(m => m.role.includes("Çocuk")) || familyMembers[0];
  }, [quickAssigneeId, mid, ga, familyMembers]);

  const rollbackRecords = async (key: string) => {
    if (!familyId) return;
    const list = sessionRecordsRef.current[key] || [];
    if (list.length === 0) return;
    delete sessionRecordsRef.current[key];
    for (const rec of list) {
      await deleteBehaviorRecord(familyId, rec.id, rec.memberId, rec.stars, rec.type).catch(() => {});
    }
  };

  const awardStarsForCompletion = async (
    memberId: string,
    title: string,
    stars: number,
    recordKey?: string
  ) => {
    if (!familyId || !memberId || stars <= 0) return;
    const m = ga(memberId);
    if (!m) return;
    try {
      const recId = await addBehaviorRecord(familyId, {
        familyId,
        memberId,
        memberName: m.name,
        type: "positive",
        title,
        emoji: "⭐",
        stars,
        createdBy: user?.name || user?.email || "Görevler",
      });
      if (recId && recordKey) {
        sessionRecordsRef.current[recordKey] = [
          ...(sessionRecordsRef.current[recordKey] || []),
          { id: recId, memberId, stars, type: "positive" },
        ];
      }
    } catch {}
  };

  const handleDeductMissedTask = async (task: Task, isHabit: boolean = false) => {
    if (!familyId || !task.assigneeId) return;
    const m = ga(task.assigneeId);
    if (!m) return;
    const penalty = getTaskPenaltyStars(task);
    if (penalty <= 0) return;
    const missKey = `miss:${task.id}:${todayStr}`;
    try {
      const recId = await addBehaviorRecord(familyId, {
        familyId,
        memberId: task.assigneeId,
        memberName: m.name,
        type: "negative",
        title: `${isHabit ? "Alışkanlık Yapılmadı" : "Görev Yapılmadı"}: ${task.title}`,
        emoji: "⚠️",
        stars: penalty,
        createdBy: user?.name || "Görevler",
      });
      if (recId) {
        sessionRecordsRef.current[missKey] = [
          { id: recId, memberId: task.assigneeId, stars: penalty, type: "negative" },
        ];
      }
      const nextMissed = Array.from(new Set([...(task.missedDates || []), todayStr]));
      await updateTask(task.id, { missedDates: nextMissed });
      toast({
        title: `⚠️ ${m.name.split(" ")[0]} -${penalty} ⭐ düşüldü`,
        description: task.title,
        action: (
          <ToastAction altText="Geri Al" onClick={async () => {
            await rollbackRecords(missKey);
            await updateTask(task.id, { missedDates: (task.missedDates || []).filter(d => d !== todayStr) }).catch(() => {});
          }}>Geri Al</ToastAction>
        ),
      });
    } catch {
      toast({ title: "Hata", description: "Yıldız düşülemedi.", variant: "destructive" });
    }
  };

  const handleToggleTaskCompletion = async (task: Task) => {
    const willBeCompleted = !task.completed;
    const recKey = `task:${task.id}`;
    try {
      await updateTask(task.id, { completed: willBeCompleted });
      if (willBeCompleted) {
        const stars = getTaskStars(task);
        const undoComplete = async () => {
          await updateTask(task.id, { completed: false });
          await rollbackRecords(recKey);
        };
        if (stars > 0 && task.assigneeId) {
          const m = ga(task.assigneeId);
          await awardStarsForCompletion(task.assigneeId, `Görev: ${task.title}`, stars, recKey);
          toast({
            title: `🎉 ${m?.name.split(" ")[0] || ""} +${stars} ⭐ kazandı!`,
            description: `"${task.title}" tamamlandı ve Ödül Panosuna eklendi.`,
            action: <ToastAction altText="Geri Al" onClick={undoComplete}>Geri Al</ToastAction>,
          });
        } else {
          toast({
            title: "Görev tamamlandı ✓",
            action: <ToastAction altText="Geri Al" onClick={undoComplete}>Geri Al</ToastAction>,
          });
        }
      } else {
        await rollbackRecords(recKey);
        toast({ title: `↩ "${task.title}" bekleyene alındı` });
      }
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleToggleSubtask = async (task: Task, subId: string) => {
    if (!task.subtasks) return;
    const nextSubs = task.subtasks.map(st => st.id === subId ? { ...st, completed: !st.completed } : st);
    const allCompleted = nextSubs.length > 0 && nextSubs.every(st => st.completed);
    const wasCompleted = task.completed;
    const recKey = `task:${task.id}`;
    try {
      await updateTask(task.id, { subtasks: nextSubs, completed: allCompleted });
      if (!wasCompleted && allCompleted && task.assigneeId) {
        const stars = getTaskStars(task);
        if (stars > 0) {
          const m = ga(task.assigneeId);
          await awardStarsForCompletion(task.assigneeId, `Görev: ${task.title}`, stars, recKey);
          toast({ title: `🎉 ${m?.name.split(" ")[0] || ""} +${stars} ⭐ kazandı!`, description: task.title });
        }
      }
    } catch {}
  };

  const handleToggleHabitDayWithStars = async (habit: Task, day: Date, willBeCompleted: boolean) => {
    const dayKey = format(day, "yyyy-MM-dd");
    const recKey = `habit:${habit.id}:${dayKey}`;
    const prevStreak = habit.streak || 0;
    const prevBest = habit.bestStreak || 0;
    const nextDateSet = new Set(habit.completedDates || []);
    if (willBeCompleted) nextDateSet.add(dayKey);
    else nextDateSet.delete(dayKey);
    const nextDates = Array.from(nextDateSet).sort();
    const newStreak = computeStreakFromDates(habit, nextDates);

    try {
      await updateHabitCompletion(habit.id, day, willBeCompleted);
      await updateTask(habit.id, { streak: newStreak, bestStreak: Math.max(prevBest, newStreak) });

      if (willBeCompleted && habit.assigneeId && familyId) {
        const m = ga(habit.assigneeId);
        const dailyStars = getTaskStars(habit);
        const bonusEvery = typeof habit.streakBonusEvery === "number" ? habit.streakBonusEvery : 3;
        const bonusStars = typeof habit.streakBonusStars === "number" ? habit.streakBonusStars : 3;
        const hitMilestone = bonusEvery > 0 && bonusStars > 0 && newStreak > 0 && newStreak % bonusEvery === 0;

        if (dailyStars > 0 && m) {
          await awardStarsForCompletion(habit.assigneeId, `Alışkanlık: ${habit.title}`, dailyStars, recKey);
        }
        if (hitMilestone && m) {
          await awardStarsForCompletion(habit.assigneeId, `🔥 ${newStreak} Günlük Seri Bonusu: ${habit.title}`, bonusStars, recKey);
          toast({
            title: `🔥 SERİ BONUSU! +${dailyStars + bonusStars} ⭐`,
            description: `${m.name.split(" ")[0]} (${newStreak} gün üst üste!)`,
          });
        } else if (dailyStars > 0 && m) {
          toast({
            title: `🎉 ${m.name.split(" ")[0]} +${dailyStars} ⭐ kazandı!`,
            description: `${habit.title} (Seri: ${newStreak}🔥)`,
          });
        }
      } else if (!willBeCompleted) {
        await rollbackRecords(recKey);
      }
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleQuickAdd = async (e?: React.FormEvent, override?: { title: string; stars: number; recurring: boolean }) => {
    e?.preventDefault();
    const titleVal = override ? override.title : quickTitle.trim();
    const starsVal = override ? override.stars : quickStars;
    const isRec = override ? override.recurring : (tab === "habits");
    const assigneeId = defaultAssignee?.id || user?.uid || "";
    if (!titleVal || !assigneeId || savingQuick) return;
    setSavingQuick(true);
    try {
      await addTask({
        title: titleVal,
        assigneeId,
        startDate: todayStr,
        dueDate: todayStr,
        category: "Görev",
        points: Math.max(10, starsVal * 15),
        rewardStars: starsVal,
        penaltyStars: starsVal > 0 ? starsVal : 1,
        completed: false,
        subtasks: [],
        isRecurring: isRec,
        ...(isRec ? { recurrenceType: "daily" as const, streakBonusEvery: 3, streakBonusStars: 3 } : {}),
        completedOccurrences: 0,
        streak: 0,
        completedDates: [],
        missedDates: [],
      });
      if (!override) setQuickTitle("");
      toast({
        title: `"${titleVal}" eklendi`,
        description: `${defaultAssignee?.name.split(" ")[0] || "Üye"} · ${starsVal > 0 ? `+${starsVal}⭐ ödüllü` : "Yıldızsız"}`,
      });
    } catch {
      toast({ title: "Görev eklenemedi", variant: "destructive" });
    } finally {
      setSavingQuick(false);
    }
  };

  const handleAddStarterHabits = async () => {
    if (!user) return toast({ title: "Hata", description: "Giriş yapmalısınız.", variant: "destructive" });
    const starters = [
      { title: "💧 Su İçmek (8 Bardak)", stars: 1 },
      { title: "📖 Kitap Okumak (20 Sayfa)", stars: 2 },
      { title: "🏃 Yürüyüş Yapmak (30 Dk)", stars: 2 },
      { title: "😴 Düzenli Uyku (8 Saat)", stars: 1 },
      { title: "📝 Günlük Not Tutmak", stars: 1 },
    ];
    try {
      for (const h of starters) {
        await addTask({
          title: h.title,
          assigneeId: defaultAssignee?.id || user.uid,
          points: h.stars * 15,
          rewardStars: h.stars,
          penaltyStars: 1,
          dueDate: todayStr,
          completed: false,
          category: "Kişisel",
          isRecurring: true,
          recurrenceType: "daily",
          streakBonusEvery: 3,
          streakBonusStars: 3,
        });
      }
      toast({ title: "Başarılı!", description: "5 Temel Alışkanlık Paketi (yıldız ödüllü) eklendi." });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const modTasks = React.useMemo((): MT[] => {
    const list: MT[] = [];
    const s = search.toLowerCase();
    mi.forEach(item => {
      familyMembers.forEach(m => {
        if (mid && m.id !== mid) return;
        const prog = mp.find(p => p.itemId === item.id && p.memberId === m.id);
        if (!prog) return;
        if (!item.title.toLowerCase().includes(s) && !m.name.toLowerCase().includes(s)) return;
        const key = `mem-${item.id}-${m.id}`;
        list.push({
          id: key,
          title: item.title,
          module: "Ezber",
          stars: 2,
          assigneeId: m.id,
          isCompleted: prog.completed,
          icon: BookOpen,
          onToggle: async c => {
            await updateMemorizationProgress(item.id, m.id, c);
            if (c) {
              await awardStarsForCompletion(m.id, `Ezber: ${item.title}`, 2, key);
              toast({ title: `🎉 ${m.name.split(" ")[0]} +2 ⭐ kazandı!`, description: `Ezber: ${item.title}` });
            } else {
              await rollbackRecords(key);
            }
          }
        });
      });
    });
    const PS = ["Sabah", "Öğle", "İkindi", "Akşam", "Yatsı"];
    const LEGACY_MAP: Record<string, string> = { "Sabah": "Sabah", "Öğle": "Ogle", "İkindi": "Ikindi", "Akşam": "Aksam", "Yatsı": "Yatsi" };
    familyMembers.forEach(m => {
      if ((!m.role.includes("Çocuk") && !m.role.includes("Cocuk")) || (mid && m.id !== mid)) return;
      if (!"namaz".includes(s) && !m.name.toLowerCase().includes(s)) return;
      const pdata = pp.find(p => p.memberId === m.id);
      const comp: string[] = pdata?.completions?.[todayStr] || [];
      PS.forEach(pr => {
        const legacy = LEGACY_MAP[pr] || pr;
        const done = comp.includes(pr) || comp.includes(legacy);
        const key = `pr-${m.id}-${pr}-${todayStr}`;
        list.push({
          id: key,
          title: `${pr} Namazı`,
          module: "Namaz",
          stars: 1,
          assigneeId: m.id,
          isCompleted: done,
          icon: Target,
          onToggle: async c => {
            const nc = c ? Array.from(new Set([...comp, pr])) : comp.filter((x: string) => x !== pr && x !== legacy);
            const currentCompletions = pdata?.completions || {};
            await updatePrayerProgress(m.id, { ...currentCompletions, [todayStr]: nc });
            if (c) {
              await awardStarsForCompletion(m.id, `${pr} Namazı`, 1, key);
              toast({ title: `🎉 ${m.name.split(" ")[0]} +1 ⭐ kazandı!`, description: `${pr} Namazı` });
            } else {
              await rollbackRecords(key);
            }
          }
        });
      });
    });
    return list;
  }, [mi, mp, pp, familyMembers, search, mid, todayStr, familyId]);

  const pMod = modTasks.filter(t => !t.isCompleted);
  const cMod = modTasks.filter(t => t.isCompleted);

  const { pt, ct, habits, stats } = React.useMemo(() => {
    const s = search.toLowerCase();
    const fil = tasks.filter(t => {
      if (mid && t.assigneeId !== mid) return false;
      return t.title.toLowerCase().includes(s) || ga(t.assigneeId)?.name.toLowerCase().includes(s);
    });
    const pt = fil.filter(t => !t.isRecurring && !t.completed);
    const ct = fil.filter(t => !t.isRecurring && t.completed);
    const habits = fil.filter(t => t.isRecurring);
    const targetM = mid ? familyMembers.find(m => m.id === mid) : null;
    const starsTotal = targetM
      ? targetM.starBalance ?? 0
      : familyMembers.reduce((sum, m) => sum + (m.starBalance ?? 0), 0);
    return {
      pt,
      ct,
      habits,
      stats: {
        pend: pt.length + pMod.length,
        habs: habits.length,
        done: ct.length + cMod.length,
        stars: starsTotal,
      }
    };
  }, [tasks, search, familyMembers, pMod.length, cMod.length, mid, ga]);

  const todayLabel = format(new Date(), "d MMMM EEEE", { locale: tr });

  // Group everything by family member so similar tasks never mix up
  const groupedMembers = familyMembers.filter(m => !mid || m.id === mid);
  const pendingGroups = groupedMembers
    .map((member) => {
      const memberTasks = pt.filter(t => t.assigneeId === member.id);
      const memberEzber = pMod.filter(t => t.module === "Ezber" && t.assigneeId === member.id);
      const memberNamaz = pMod.filter(t => t.module === "Namaz" && t.assigneeId === member.id);
      return {
        member,
        tasks: memberTasks,
        ezber: memberEzber,
        namaz: memberNamaz,
        total: memberTasks.length + memberEzber.length + memberNamaz.length,
      };
    })
    .filter(g => g.total > 0);

  const completedGroups = groupedMembers
    .map((member) => {
      const memberTasks = ct.filter(t => t.assigneeId === member.id);
      const memberMods = cMod.filter(t => t.assigneeId === member.id);
      return { member, tasks: memberTasks, mods: memberMods, total: memberTasks.length + memberMods.length };
    })
    .filter(g => g.total > 0);

  const habitGroups = groupedMembers
    .map((member) => ({
      member,
      memberHabits: habits.filter(h => h.assigneeId === member.id),
    }))
    .filter(g => g.memberHabits.length > 0);

  const statCards = [
    { label: "Bekleyen Görev", value: stats.pend, icon: ListTodo, tint: "from-indigo-500 to-violet-500", soft: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" },
    { label: "Alışkanlık", value: stats.habs, icon: Flame, tint: "from-orange-500 to-amber-500", soft: "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300" },
    { label: "Tamamlanan", value: stats.done, icon: CheckCircle2, tint: "from-emerald-500 to-teal-500", soft: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" },
    { label: mid ? "Üye Yıldızı" : "Aile Yıldızı", value: stats.stars, icon: Star, tint: "from-amber-500 to-yellow-500", soft: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" },
  ];

  return (
    <div className="space-y-6 pb-32 md:pb-12 font-sans">
      <PageHeader title="Görevler & Alışkanlıklar" className="bg-gradient-to-br from-[#090d16] via-[#1b1947] to-[#4f46e5] border border-white/10">
        <div className="flex flex-col items-center gap-4">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-100/90 bg-white/10 border border-white/15 rounded-full px-3 py-1 backdrop-blur">
            <CalendarDays className="w-3.5 h-3.5" /> {todayLabel}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button onClick={() => router.back()} className="rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 font-bold backdrop-blur-md h-9 text-xs">
              <ArrowLeft className="w-4 h-4 mr-1" /> Geri
            </Button>
            <Button onClick={() => openPrintDialog()} className="rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold backdrop-blur-md h-9 px-3.5 text-xs">
              <Printer className="w-3.5 h-3.5 mr-1.5" /> Yazdır / Excel
            </Button>
            <Link href="/rewards">
              <span className="h-9 px-3.5 rounded-xl bg-amber-300/95 hover:bg-amber-300 text-amber-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition-colors shadow-sm">
                <Star className="w-3.5 h-3.5 fill-amber-700 text-amber-700" /> Ödül Marketi
              </span>
            </Link>
            <Button onClick={() => { setEditTask(null); setFormOpen(true); }} className="rounded-xl bg-white text-indigo-700 hover:bg-white/90 font-black shadow-lg shadow-indigo-900/20 h-9 px-4 text-xs">
              <Plus className="w-4 h-4 mr-1" /> Detaylı Görev
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-center w-full">
            <div className="relative flex-1 max-w-md mx-auto sm:mx-0 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/70" />
              <Input placeholder="Görev, alışkanlık veya kişi ara..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 rounded-xl h-10 bg-white/15 border-white/20 text-white placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-white/40 text-sm backdrop-blur-md" />
              {search && <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/70 hover:text-white"><X className="w-4 h-4" /></button>}
            </div>

            <div className="flex items-center justify-center gap-1.5 overflow-x-auto pb-1 flex-wrap">
              <button onClick={() => { setMid(null); setQuickAssigneeId(""); }} className={cn("px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all", mid === null ? "bg-white text-indigo-700 shadow-md" : "bg-white/15 text-white border border-white/20 hover:bg-white/25")}>
                Tümü
              </button>
              {familyMembers.map(m => (
                <button key={m.id} onClick={() => { setMid(m.id); setQuickAssigneeId(m.id); }} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border border-white/20", mid === m.id ? "text-white shadow-md" : "bg-white/15 text-white hover:bg-white/25")} style={mid === m.id ? { backgroundColor: m.color || "#6366f1" } : {}}>
                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black text-white bg-black/20">{m.name[0]}</span>
                  <span>{m.name.split(" ")[0]}</span>
                  <span className="opacity-75 text-[10px]">({m.starBalance ?? 0}⭐)</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </PageHeader>

      <div className="max-w-6xl mx-auto w-full space-y-5">
        {/* Özet Kartları */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {statCards.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-4 shadow-sm flex items-center gap-3">
                <div className={cn("w-11 h-11 rounded-2xl flex items-center justify-center shrink-0", s.soft)}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">{s.label}</p>
                  <p className="text-xl font-black text-slate-900 dark:text-white leading-tight">{s.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sekmeler */}
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm overflow-x-auto w-full sm:w-fit">
          {[
            { key: "tasks", lbl: "Görevler", cnt: pt.length + pMod.length, em: "✅" },
            { key: "habits", lbl: "Alışkanlıklar", cnt: habits.length, em: "🔥" },
            { key: "leaderboard", lbl: "Yıldız Sıralaması", cnt: familyMembers.length, em: "🏆" }
          ].map(t => (
            <button key={t.key} onClick={() => setTab(t.key as "tasks" | "habits" | "leaderboard")} className={cn("flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all flex-1 sm:flex-none", tab === t.key ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5")}>
              <span>{t.em}</span>{t.lbl}
              {t.cnt > 0 && <span className={cn("px-1.5 py-0.5 rounded-lg text-[10px] font-black", tab === t.key ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500")}>{t.cnt}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT MAIN COLUMN */}
        <div className="lg:col-span-8 space-y-5">
          {/* Quick Inline Add Bar (with Member + Star Selector) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-black text-slate-900 dark:text-white">Hızlı {tab === "habits" ? "Alışkanlık" : "Görev"} Ekle</p>
                <p className="text-[11px] font-semibold text-slate-400">Kime eklemek istediğini seç, karışıklık olmasın</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {familyMembers.map(m => {
                const active = defaultAssignee?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setQuickAssigneeId(m.id)}
                    className={cn(
                      "flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition-all shrink-0",
                      active
                        ? "text-white border-transparent shadow-sm"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                    )}
                    style={active ? { backgroundColor: m.color || "#6366f1" } : undefined}
                  >
                    <span className={cn("w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black", active ? "bg-white/25 text-white" : "bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200")}>{m.name[0]}</span>
                    {m.name.split(" ")[0]}
                  </button>
                );
              })}
            </div>

            <form onSubmit={(e) => handleQuickAdd(e)} className="flex gap-2">
              <Input
                value={quickTitle}
                onChange={e => setQuickTitle(e.target.value)}
                placeholder={`${defaultAssignee?.name.split(" ")[0] || "Üye"} için hızlı ${tab === "habits" ? "alışkanlık" : "görev"} ekle...`}
                className="h-11 rounded-2xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium"
              />
              <Button type="submit" disabled={!quickTitle.trim() || savingQuick} className="h-11 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold shrink-0 shadow-md shadow-indigo-500/20">
                <Plus className="w-4 h-4 mr-1" /> Ekle
              </Button>
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-black text-slate-400 uppercase mr-1">⭐ Ödül:</span>
              {STAR_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuickStars(s)}
                  className={cn(
                    "px-2.5 py-1 rounded-xl text-[11px] font-black border transition-all",
                    quickStars === s
                      ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  )}
                >
                  {s === 0 ? "Yıldızsız" : `+${s}⭐`}
                </button>
              ))}
            </div>
          </div>

          {tab === "tasks" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm">
                {[
                  { key: "pending", lbl: "Yapılacaklar", cnt: pt.length + pMod.length, em: "📋" },
                  { key: "completed", lbl: "Tamamlananlar", cnt: ct.length + cMod.length, em: "✅" }
                ].map(f => (
                  <button key={f.key} onClick={() => setFilter(f.key as "pending" | "completed")} className={cn("flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all", filter === f.key ? "bg-indigo-600 text-white shadow-md" : "text-slate-500 hover:bg-slate-50 dark:hover:bg-white/5")}>
                    <span>{f.em}</span>{f.lbl}<span className={cn("px-1.5 py-0.5 rounded-md text-[10px] font-black", filter === f.key ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500")}>{f.cnt}</span>
                  </button>
                ))}
              </div>

              {filter === "pending" ? (
                pendingGroups.length > 0 ? (
                  <div className="space-y-4">
                    {pendingGroups.map(({ member, tasks: memberTasks, ezber, namaz, total }) => (
                      <MemberSection
                        key={member.id}
                        member={member}
                        subtitle={`${total} bekleyen iş`}
                        badges={(
                          <>
                            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-black border border-amber-200/70 dark:border-amber-500/20">
                              ⭐ {member.starBalance ?? 0}
                            </span>
                            <span className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[11px] font-black">{total}</span>
                          </>
                        )}
                      >
                        {memberTasks.length > 0 && (
                          <div className="space-y-2">
                            {ezber.length + namaz.length > 0 && <RowGroupLabel emoji="📌" label="Görevler" count={memberTasks.length} />}
                            {memberTasks.map(t => (
                              <TaskRow
                                key={t.id}
                                task={t}
                                accent={member.color}
                                todayStr={todayStr}
                                onToggle={() => handleToggleTaskCompletion(t)}
                                onToggleSubtask={(subId) => handleToggleSubtask(t, subId)}
                                onDeductMissed={() => handleDeductMissedTask(t, false)}
                                onEdit={() => { setEditTask(t); setFormOpen(true); }}
                                onDelete={async () => { try { await deleteTask(t.id); toast({ title: "Silindi" }); } catch { toast({ title: "Hata", variant: "destructive" }); } }}
                              />
                            ))}
                          </div>
                        )}
                        {ezber.length > 0 && (
                          <div className="space-y-2">
                            <RowGroupLabel emoji="🧠" label="Ezber" count={ezber.length} />
                            {ezber.map(mt => <ModRow key={mt.id} task={mt} accent={member.color} />)}
                          </div>
                        )}
                        {namaz.length > 0 && (
                          <div className="space-y-2">
                            <RowGroupLabel emoji="🕌" label="Namaz" count={namaz.length} />
                            {namaz.map(mt => <ModRow key={mt.id} task={mt} accent={member.color} />)}
                          </div>
                        )}
                      </MemberSection>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center text-3xl">🎉</div>
                    <p className="text-lg font-black">Süpersin!</p>
                    <p className="text-sm text-slate-500 mt-1">Yapılacak görev kalmadı.</p>
                  </div>
                )
              ) : completedGroups.length > 0 ? (
                <div className="space-y-4">
                  {completedGroups.map(({ member, tasks: memberTasks, mods, total }) => (
                    <MemberSection
                      key={member.id}
                      member={member}
                      subtitle={`${total} tamamlanan iş`}
                      defaultOpen={true}
                      badges={(
                        <span className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[11px] font-black">{total}</span>
                      )}
                    >
                      {memberTasks.length > 0 && (
                        <div className="space-y-2">
                          {memberTasks.map(t => (
                            <TaskRow
                              key={t.id}
                              task={t}
                              accent={member.color}
                              todayStr={todayStr}
                              onToggle={() => handleToggleTaskCompletion(t)}
                              onToggleSubtask={(subId) => handleToggleSubtask(t, subId)}
                              onDeductMissed={() => handleDeductMissedTask(t, false)}
                              onEdit={() => { setEditTask(t); setFormOpen(true); }}
                              onDelete={async () => { try { await deleteTask(t.id); toast({ title: "Silindi" }); } catch { toast({ title: "Hata", variant: "destructive" }); } }}
                            />
                          ))}
                        </div>
                      )}
                      {mods.length > 0 && (
                        <div className="space-y-2">
                          {memberTasks.length > 0 && <RowGroupLabel emoji="📖" label="Ezber & Namaz" count={mods.length} />}
                          {mods.map(mt => <ModRow key={mt.id} task={mt} accent={member.color} />)}
                        </div>
                      )}
                    </MemberSection>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-3xl">💤</div>
                  <p className="text-lg font-black">Henüz biten yok</p>
                  <p className="text-sm text-slate-500 mt-1">Tamamlanan görevler burada görünür.</p>
                </div>
              )}
            </div>
          )}

          {tab === "habits" && (
            <div className="space-y-4">
              <button
                onClick={handleAddStarterHabits}
                className="w-full p-4 rounded-3xl bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-emerald-500/10 border border-orange-200/60 dark:border-orange-500/20 flex items-center justify-between gap-3 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900 dark:text-white">Temel Alışkanlık Paketi Yükle</h4>
                    <p className="text-xs text-slate-500 font-medium">
                      {defaultAssignee?.name.split(" ")[0] || "Üye"} için 5 hazır alışkanlık • her 3 günlük seride +3⭐
                    </p>
                  </div>
                </div>
                <Sparkles className="w-5 h-5 text-orange-500 shrink-0 group-hover:rotate-12 transition-transform" />
              </button>

              {habitGroups.length > 0 ? (
                <div className="space-y-4">
                  {habitGroups.map(({ member, memberHabits }) => (
                    <MemberSection
                      key={member.id}
                      member={member}
                      subtitle={`${memberHabits.length} alışkanlık`}
                      badges={(
                        <span className="px-2 py-1 rounded-lg bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-300 text-[11px] font-black">
                          🔥 {memberHabits.length}
                        </span>
                      )}
                    >
                      <div className="space-y-2">
                        {memberHabits.map(h => (
                          <HabitTrackerCard
                            key={h.id}
                            task={h}
                            assignee={ga(h.assigneeId)}
                            accentColor={member.color}
                            onToggleDay={(day, ic) => handleToggleHabitDayWithStars(h, day, ic)}
                            onDeductMissed={() => handleDeductMissedTask(h, true)}
                            onEdit={() => { setEditTask(h); setFormOpen(true); }}
                            onDelete={async () => { try { await deleteTask(h.id); } catch { toast({ title: "Hata", variant: "destructive" }); } }}
                          />
                        ))}
                      </div>
                    </MemberSection>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-orange-50 dark:bg-orange-500/15 flex items-center justify-center text-3xl">🔥</div>
                  <p className="text-lg font-black">Alışkanlık Edin</p>
                  <p className="text-sm text-slate-500 mt-1">Zinciri kırmadan devam edip seri bonusu yıldızları topla.</p>
                </div>
              )}
            </div>
          )}

          {tab === "leaderboard" && (
            <div className="space-y-3">
              {[...familyMembers]
                .sort((a, b) => (b.starBalance ?? 0) - (a.starBalance ?? 0))
                .map((m, idx) => {
                  const lvl = getLevelInfo(m.totalStarsEarned ?? m.starBalance ?? 0);
                  const memberDone = tasks.filter((t) => !t.isRecurring && t.completed && t.assigneeId === m.id).length;
                  const memberBestStreak = tasks
                    .filter((t) => t.isRecurring && t.assigneeId === m.id)
                    .reduce((mx, h) => Math.max(mx, h.bestStreak || h.streak || 0), 0);
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "rounded-3xl border p-4 flex items-center justify-between gap-4 transition-all",
                        idx === 0
                          ? "bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-orange-500/15 border-amber-400/50 shadow-md"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10"
                      )}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={cn(
                            "w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0",
                            idx === 0
                              ? "bg-amber-400 text-white shadow"
                              : idx === 1
                              ? "bg-slate-300 text-slate-800"
                              : idx === 2
                              ? "bg-orange-400 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                          )}
                        >
                          #{idx + 1}
                        </span>
                        <Avatar className="w-11 h-11 border-2 border-white dark:border-slate-700 shrink-0">
                          <AvatarFallback style={{ backgroundColor: m.color || "#6366f1" }} className="text-white font-black">
                            {m.name[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-black text-base text-slate-900 dark:text-white truncate">{m.name}</p>
                          <p className="text-xs font-bold text-slate-500">
                            {lvl.emoji} {lvl.label} · ✅ {memberDone} görev · 🔥 {memberBestStreak}g seri
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-lg font-black text-amber-500">⭐ {m.starBalance ?? 0}</span>
                        <span className="text-[11px] font-bold text-purple-500">🏅 {m.stickerBalance ?? 0} etiket</span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR COLUMN (Templates + Star Leaderboard) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Quick Templates */}
          <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                Hazır Şablonlar
              </h3>
              {defaultAssignee && (
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-black bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0">
                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black text-white" style={{ backgroundColor: defaultAssignee.color || DEFAULT_ACCENT }}>
                    {defaultAssignee.name[0]}
                  </span>
                  {defaultAssignee.name.split(" ")[0]} için
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-1 mb-3 pl-10">Seçili kişiye tek tıkla eklenir</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {TASK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => handleQuickAdd(undefined, tpl)}
                  className="group flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800/70 dark:hover:bg-indigo-950/40 border border-slate-200/70 dark:border-slate-700/70 hover:border-indigo-200 dark:hover:border-indigo-500/30 text-left transition-all active:scale-[0.98]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-base shrink-0">{tpl.emoji}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate text-slate-800 dark:text-slate-100">{tpl.title}</p>
                      <p className="text-[10px] text-slate-400 font-semibold">{tpl.recurring ? "Günlük alışkanlık" : "Tek seferlik görev"}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-black text-amber-600 bg-amber-100 dark:bg-amber-500/20 dark:text-amber-300 px-2 py-0.5 rounded-lg shrink-0">
                    +{tpl.stars}⭐
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Star & XP Leaderboard */}
          <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  <Trophy className="w-4 h-4" />
                </span>
                <h3 className="font-black text-sm text-slate-900 dark:text-white">Yıldız Sıralaması</h3>
              </div>
              <Link href="/rewards" className="text-xs font-bold text-indigo-600 hover:underline">
                Ödül Marketi →
              </Link>
            </div>
            <div className="p-3 space-y-1">
              {[...familyMembers].sort((a, b) => (b.starBalance ?? 0) - (a.starBalance ?? 0)).map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setMid(m.id); setQuickAssigneeId(m.id); setTab("tasks"); }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-left"
                >
                  <span className={cn("w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shrink-0", i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-slate-700" : i === 2 ? "bg-orange-300 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500")}>{i + 1}</span>
                  <Avatar className="w-8 h-8 border-2 border-white dark:border-slate-700 shrink-0">
                    <AvatarFallback style={{ backgroundColor: m.color || "#6366f1" }} className="text-white text-xs font-bold">{m.name[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate text-slate-900 dark:text-white">{m.name}</p>
                    <p className="text-[10px] text-slate-400 font-medium">Toplam {m.totalStarsEarned ?? 0}⭐</p>
                  </div>
                  <span className="font-black text-sm text-amber-500 shrink-0">⭐ {m.starBalance ?? 0}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile FAB */}
      <button onClick={() => { setEditTask(null); setFormOpen(true); }} className="sm:hidden fixed bottom-24 right-5 z-50 w-14 h-14 bg-indigo-600 text-white rounded-[1.5rem] shadow-xl shadow-indigo-500/30 flex items-center justify-center active:scale-95 transition-all hover:bg-indigo-700">
        <Plus className="w-7 h-7" />
      </button>

      {/* ── PRINT / EXCEL MATRIX DIALOG ── */}
      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto rounded-[2rem] bg-card border-border p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black flex items-center gap-2 text-foreground">
              <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
              Yazdırılabilir Görev &amp; Alışkanlık Çizelgesi
            </DialogTitle>
            <DialogDescription>
              Haftalık veya aylık Excel tarzı işaretlenebilir çizelgeyi kişiye özel ya da tüm aile için yazdırın veya CSV olarak indirin.
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const targetMembers = printAllMembers
              ? familyMembers
              : familyMembers.filter((m) => printMemberIds.includes(m.id));
            const previewDays = getPrintPeriodDays(printPeriod, printRefDate);
            const periodLabel = getPrintPeriodTitle(printPeriod, printRefDate);
            const printOpts = {
              period: printPeriod,
              referenceDate: printRefDate,
              members: targetMembers,
              tasks,
              prayerProgress: pp,
              includeHabits: printIncludeHabits,
              includeOneOffTasks: printIncludeTasks,
              includePrayers: printIncludePrayers,
              prefillCompleted: printPrefill,
              extraBlankRows: printBlankRows,
              familyTitle: "AİLEM YAŞAM ASİSTANI",
            };
            const previewMember = targetMembers[0];
            const previewRows = previewMember
              ? [
                  ...(printIncludeHabits ? tasks.filter((t) => t.assigneeId === previewMember.id && t.isRecurring) : []),
                  ...(printIncludeTasks ? tasks.filter((t) => t.assigneeId === previewMember.id && !t.isRecurring && !t.completed) : []),
                ].slice(0, 5)
              : [];

            return (
              <div className="space-y-5 pt-2">
                {/* 1. Dönem & Tarih Seçimi */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">Çizelge Dönemi</span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-secondary border border-border">
                      <button
                        type="button"
                        onClick={() => setPrintPeriod("weekly")}
                        className={cn(
                          "py-2 rounded-xl text-xs font-bold transition-all",
                          printPeriod === "weekly" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                        )}
                      >
                        Haftalık (7 gün)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintPeriod("monthly")}
                        className={cn(
                          "py-2 rounded-xl text-xs font-bold transition-all",
                          printPeriod === "monthly" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                        )}
                      >
                        Aylık (Yatay A4)
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">Tarih Aralığı</span>
                    <div className="flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-secondary border border-border">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-xl"
                        onClick={() => setPrintRefDate((d) => (printPeriod === "weekly" ? addWeeks(d, -1) : addMonths(d, -1)))}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      <span className="text-xs font-black text-foreground capitalize flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-primary" />
                        {periodLabel}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-xl"
                        onClick={() => setPrintRefDate((d) => (printPeriod === "weekly" ? addWeeks(d, 1) : addMonths(d, 1)))}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* 2. Kişi Seçimi */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">Kişi Seçimi</span>
                    <span className="text-[11px] font-bold text-primary">
                      {targetMembers.length} kişi • her kişi ayrı sayfa
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPrintAllMembers(true);
                        setPrintMemberIds(familyMembers.map((m) => m.id));
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all",
                        printAllMembers
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow-sm"
                          : "bg-background text-foreground border-border hover:bg-secondary"
                      )}
                    >
                      Tüm Aile ({familyMembers.length})
                    </button>
                    {familyMembers.map((m) => {
                      const checked = !printAllMembers && printMemberIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (printAllMembers) {
                              setPrintAllMembers(false);
                              setPrintMemberIds([m.id]);
                            } else {
                              setPrintMemberIds((prev) =>
                                prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                              );
                            }
                          }}
                          className={cn(
                            "flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl text-xs font-bold border transition-all",
                            checked
                              ? "border-primary bg-indigo-50/80 dark:bg-indigo-500/15 text-primary ring-2 ring-primary/20"
                              : "bg-background text-foreground border-border hover:bg-secondary"
                          )}
                        >
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white"
                            style={{ backgroundColor: m.color || "#4f46e5" }}
                          >
                            {m.name[0]}
                          </span>
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. İçerik Seçenekleri */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-secondary/50 border border-border">
                  <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
                    <span>🔥 Alışkanlıklar</span>
                    <Switch checked={printIncludeHabits} onCheckedChange={setPrintIncludeHabits} />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
                    <span>📌 Tek Seferlik Görevler</span>
                    <Switch checked={printIncludeTasks} onCheckedChange={setPrintIncludeTasks} />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
                    <span>🕌 5 Vakit Namaz Satırları</span>
                    <Switch checked={printIncludePrayers} onCheckedChange={setPrintIncludePrayers} />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
                    <span>✓ Mevcut İşaretleri Doldur</span>
                    <Switch checked={printPrefill} onCheckedChange={setPrintPrefill} />
                  </label>
                  <div className="sm:col-span-2 flex items-center justify-between gap-2 pt-2 border-t border-border">
                    <span className="text-xs font-bold">Elle yazmak için boş ek satır:</span>
                    <div className="flex gap-1.5">
                      {[0, 3, 5, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPrintBlankRows(n)}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-black border",
                            printBlankRows === n
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card text-foreground border-border"
                          )}
                        >
                          +{n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Mini Excel Tablo Önizleme */}
                {previewMember && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                      Önizleme — {previewMember.name} ({previewDays.length} gün)
                    </span>
                    <div className="rounded-xl border border-border overflow-x-auto bg-white text-slate-900">
                      <table className="w-full border-collapse text-[10px]">
                        <thead>
                          <tr className="bg-slate-800 text-white">
                            <th className="border border-slate-600 px-2 py-1.5 text-left min-w-[130px]">Görev / Alışkanlık</th>
                            <th className="border border-slate-600 px-1.5 py-1.5 text-center w-8">⭐</th>
                            {previewDays.slice(0, printPeriod === "weekly" ? 7 : 14).map((d) => (
                              <th key={d.toISOString()} className="border border-slate-600 px-1 py-1 text-center min-w-[24px]">
                                {format(d, "d")}
                              </th>
                            ))}
                            {printPeriod === "monthly" && (
                              <th className="border border-slate-600 px-1.5 py-1 text-center">…</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.length === 0 ? (
                            <tr>
                              <td colSpan={18} className="px-3 py-3 text-center text-slate-500 italic">
                                Boş şablon / elle yazılabilir satırlarla yazdırılacak.
                              </td>
                            </tr>
                          ) : (
                            previewRows.map((row, idx) => (
                              <tr key={row.id} className={idx % 2 === 1 ? "bg-slate-50" : ""}>
                                <td className="border border-slate-300 px-2 py-1 font-bold truncate max-w-[150px]">{row.title}</td>
                                <td className="border border-slate-300 px-1 py-1 text-center text-amber-700 font-bold">+{getTaskStars(row)}</td>
                                {previewDays.slice(0, printPeriod === "weekly" ? 7 : 14).map((d) => (
                                  <td key={d.toISOString()} className="border border-slate-300 px-1 py-1 text-center">
                                    <span className="inline-block w-3 h-3 border border-slate-500 rounded-[2px]" />
                                  </td>
                                ))}
                                {printPeriod === "monthly" && (
                                  <td className="border border-slate-300 px-1 py-1 text-center text-slate-400">…</td>
                                )}
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={targetMembers.length === 0}
                    onClick={() => {
                      downloadTasksExcelCSV(printOpts);
                      toast({ title: "Excel (.csv) indirildi", description: "Microsoft Excel veya Google E-Tablolar ile açabilirsiniz." });
                    }}
                    className="rounded-xl font-bold border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                  >
                    <FileSpreadsheet className="w-4 h-4 mr-1.5" /> Excel (.csv) İndir
                  </Button>
                  <Button
                    type="button"
                    disabled={targetMembers.length === 0}
                    onClick={() => {
                      const ok = openTasksPrintWindow(printOpts);
                      if (!ok) {
                        toast({
                          title: "Açılır pencere engellendi",
                          description: "Yazdırma penceresi için tarayıcı iznini açın.",
                          variant: "destructive",
                        });
                      }
                    }}
                    className="rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white font-black shadow-md shadow-indigo-500/20"
                  >
                    <Printer className="w-4 h-4 mr-1.5" /> Yazdır / PDF Kaydet
                  </Button>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {formOpen && (
        <div className="fixed inset-x-0 top-0 bottom-16 sm:inset-0 z-[60] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setFormOpen(false)} />
          <div className={cn("relative w-full sm:max-w-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden", "animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300", "rounded-t-[2.5rem] sm:rounded-[2rem] max-h-full sm:max-h-[90vh] sm:shadow-2xl")}>
            <div className="flex justify-center pt-4 pb-1 sm:hidden"><div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" /></div>
            <div className="flex items-center justify-between px-6 pt-4 pb-4 sm:pt-6 border-b border-slate-100 dark:border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg">{editTask ? <LayoutGrid className="w-5 h-5 text-white" /> : <Target className="w-5 h-5 text-white" />}</div>
                <div><h2 className="text-xl font-black">{editTask ? "Görevi Düzenle" : "Yeni Görev"}</h2><p className="text-xs text-slate-500 mt-0.5">{editTask ? "Yıldız ödülü & tarihleri güncelle" : "Aile için yeni yıldızlı görev ekle"}</p></div>
              </div>
              <button onClick={() => setFormOpen(false)} className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 flex items-center justify-center text-slate-500"><X className="w-4 h-4" /></button>
            </div>
            <div className="overflow-y-auto flex-1 px-6 py-4 overscroll-contain">
              <NewTaskForm familyMembers={familyMembers} onTaskProcessed={() => setFormOpen(false)} taskToEdit={editTask} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
