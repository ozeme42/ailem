"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import {
  onBooksUpdate,
  onUserLibrariesUpdate,
  onTasksUpdate,
  onVideosUpdate,
  onMemorizationItemsUpdate,
  onMemorizationProgressUpdate,
  onDailyTrackingsUpdate,
  setDailyTrackingStatus,
} from "@/lib/dataService";
import type {
  Book as BookType,
  UserLibrary,
  FamilyMember,
  Task,
  Video,
  MemorizationItem,
  MemorizationProgress,
  DailyTracking,
  TrackableItemType,
} from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format, startOfWeek, addDays, subDays, isSameDay, isFuture } from "date-fns";
import { tr } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Youtube,
  BrainCircuit,
  Flame,
  CalendarCheck,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";

type TrackableItem = {
  id: string;
  type: TrackableItemType;
  title: string;
  icon: React.ElementType;
};

const TYPE_META: Record<
  TrackableItemType,
  { label: string; badgeClass: string; iconBg: string }
> = {
  book: {
    label: "Kitap",
    badgeClass: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  video: {
    label: "Video Ders",
    badgeClass: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
    iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
  habit: {
    label: "Alışkanlık",
    badgeClass: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300",
    iconBg: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  },
  memorization: {
    label: "Ezber",
    badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
    iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  },
};

export function TrackingClient() {
  const router = useRouter();
  const { familyId, familyMembers } = useAuth();
  const [selectedMember, setSelectedMember] = React.useState<FamilyMember | null>(null);
  const [currentDate, setCurrentDate] = React.useState(new Date());
  const [typeFilter, setTypeFilter] = React.useState<"all" | TrackableItemType>("all");

  const [books, setBooks] = React.useState<BookType[]>([]);
  const [userLibraries, setUserLibraries] = React.useState<UserLibrary[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [videos, setVideos] = React.useState<Video[]>([]);
  const [memorizationItems, setMemorizationItems] = React.useState<MemorizationItem[]>([]);
  const [memorizationProgress, setMemorizationProgress] = React.useState<MemorizationProgress[]>([]);
  const [dailyTrackings, setDailyTrackings] = React.useState<DailyTracking[]>([]);

  React.useEffect(() => {
    if (familyMembers.length > 0 && !selectedMember) {
      setSelectedMember(familyMembers[0]);
    }
  }, [familyMembers, selectedMember]);

  React.useEffect(() => {
    if (!selectedMember || !familyId) return;

    const unsubBooks = onBooksUpdate(setBooks);
    const unsubLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
    const unsubTasks = onTasksUpdate(setTasks);
    const unsubVideos = onVideosUpdate(setVideos);
    const unsubMemorizationItems = onMemorizationItemsUpdate(setMemorizationItems);
    const unsubMemorizationProgress = onMemorizationProgressUpdate(setMemorizationProgress);
    const unsubDailyTrackings = onDailyTrackingsUpdate(
      familyId,
      selectedMember.id,
      setDailyTrackings
    );

    return () => {
      unsubBooks();
      unsubLibraries();
      unsubTasks();
      unsubVideos();
      unsubMemorizationItems();
      unsubMemorizationProgress();
      unsubDailyTrackings();
    };
  }, [selectedMember, familyId]);

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const trackableItems: TrackableItem[] = React.useMemo(() => {
    if (!selectedMember) return [];

    const memberLib = userLibraries.find((lib) => lib.memberId === selectedMember.id);
    const readingBooks: TrackableItem[] = (memberLib?.books || [])
      .filter((b) => b.status === "reading")
      .map((b) => {
        const bookDetail = books.find((bd) => bd.id === b.bookId);
        return bookDetail
          ? { id: bookDetail.id, type: "book" as const, title: bookDetail.title, icon: BookOpen }
          : null;
      })
      .filter((b): b is TrackableItem => b !== null);

    const assignedVideos: TrackableItem[] = videos
      .filter((v) => v.assigneeId === selectedMember.id && (v.completedVideos || 0) < v.totalVideos)
      .map((v) => ({ id: v.id, type: "video" as const, title: v.title, icon: Youtube }));

    const memberHabits: TrackableItem[] = tasks
      .filter((t) => t.isRecurring && t.assigneeId === selectedMember.id)
      .map((t) => ({ id: t.id, type: "habit" as const, title: t.title, icon: Flame }));

    const memberMemorization = memorizationProgress
      .filter((p) => p.memberId === selectedMember.id && !p.completed)
      .map((p) => {
        const itemDetail = memorizationItems.find((mi) => mi.id === p.itemId);
        return itemDetail
          ? {
              id: itemDetail.id,
              type: "memorization" as const,
              title: itemDetail.title,
              icon: BrainCircuit,
            }
          : null;
      })
      .filter((i): i is TrackableItem => i !== null);

    return [...readingBooks, ...assignedVideos, ...memberHabits, ...memberMemorization];
  }, [selectedMember, userLibraries, books, videos, tasks, memorizationItems, memorizationProgress]);

  const filteredItems = React.useMemo(() => {
    if (typeFilter === "all") return trackableItems;
    return trackableItems.filter((item) => item.type === typeFilter);
  }, [trackableItems, typeFilter]);

  const handleCheck = async (item: TrackableItem, day: Date, isChecked: boolean) => {
    if (!selectedMember) return;
    try {
      await setDailyTrackingStatus(selectedMember.id, { id: item.id, type: item.type }, day, isChecked);
    } catch (error) {
      console.error("Error updating tracking item:", error);
    }
  };

  const isChecked = (item: TrackableItem, day: Date): boolean => {
    const dateKey = format(day, "yyyy-MM-dd");
    return dailyTrackings.some(
      (tracking) =>
        tracking.date === dateKey &&
        tracking.itemId === item.id &&
        tracking.memberId === selectedMember?.id
    );
  };

  const weeklyStats = React.useMemo(() => {
    const pastOrTodayDays = weekDays.filter((d) => !isFuture(d) || isSameDay(d, new Date()));
    const possible = filteredItems.length * pastOrTodayDays.length;
    let done = 0;
    filteredItems.forEach((item) => {
      pastOrTodayDays.forEach((day) => {
        if (isChecked(item, day)) done++;
      });
    });
    const pct = possible > 0 ? Math.round((done / possible) * 100) : 0;
    return { done, possible, pct };
  }, [filteredItems, weekDays, dailyTrackings, selectedMember]);

  const isNextWeekDisabled = isFuture(weekDays[6]) && !isSameDay(weekDays[6], new Date());

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* AURORA HERO HEADER */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#122247] to-[#1e1b4b] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <SidebarTrigger className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 h-8 px-3 text-xs font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Geri
              </Button>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-sky-200">
                <CalendarCheck className="w-3.5 h-3.5" /> Haftalık Disiplin Çetelesi
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Takip Tablosu</h1>
              <p className="text-sm text-sky-100/80 font-medium mt-1">
                Kitaplar, video dersler, alışkanlıklar ve ezberlerin günlük kontrolü
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-xl px-5 py-4 flex items-center gap-5 shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center shadow-lg">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-sky-200">Haftalık Uyum</p>
              <p className="text-3xl font-black leading-none mt-1">%{weeklyStats.pct}</p>
              <p className="text-[11px] font-bold text-white/75 mt-1">
                {weeklyStats.done} / {weeklyStats.possible} tamamlandı
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* MEMBER SELECTOR + CATEGORY FILTER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {familyMembers.map((member) => {
            const active = selectedMember?.id === member.id;
            return (
              <button
                key={member.id}
                onClick={() => setSelectedMember(member)}
                className={cn(
                  "flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-black transition-all shrink-0 border",
                  active
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20"
                    : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-indigo-300"
                )}
              >
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white"
                  style={{ backgroundColor: member.color || "#6366f1" }}
                >
                  {member.name[0]}
                </span>
                {member.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(["all", "book", "habit", "video", "memorization"] as const).map((tp) => (
            <button
              key={tp}
              onClick={() => setTypeFilter(tp)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-black border shrink-0 transition-all",
                typeFilter === tp
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
              )}
            >
              {tp === "all" ? `Tümü (${trackableItems.length})` : TYPE_META[tp].label}
            </button>
          ))}
        </div>
      </div>

      {/* WEEK NAVIGATION */}
      <div className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-white/10 shadow-sm">
        <Button
          variant="ghost"
          size="icon"
          className="rounded-xl"
          onClick={() => setCurrentDate((d) => subDays(d, 7))}
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>

        <div className="text-center font-black text-sm text-slate-800 dark:text-slate-100">
          {format(weekStart, "d MMMM", { locale: tr })} -{" "}
          {format(addDays(weekStart, 6), "d MMMM yyyy", { locale: tr })}
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="rounded-xl"
          onClick={() => setCurrentDate((d) => addDays(d, 7))}
          disabled={isNextWeekDisabled}
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {/* TRACKING TABLE */}
      <div className="overflow-x-auto rounded-[1.75rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 shadow-sm">
        <Table className="min-w-full divide-y divide-slate-200 dark:divide-white/10">
          <TableHeader>
            <TableRow className="bg-slate-50/80 dark:bg-white/[0.03] hover:bg-slate-50/80 dark:hover:bg-white/[0.03] border-b border-slate-200 dark:border-white/10">
              <TableHead className="w-1/4 min-w-[230px] border-r border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-black uppercase text-[11px] tracking-wider">
                Aktivite
              </TableHead>
              {weekDays.map((day) => {
                const currentDay = isSameDay(day, new Date());
                return (
                  <TableHead
                    key={day.toISOString()}
                    className={cn(
                      "text-center border-r last:border-r-0 border-slate-200 dark:border-white/10",
                      currentDay && "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    )}
                  >
                    <p className="font-black text-xs">{format(day, "EEE", { locale: tr })}</p>
                    <p className="text-[11px] font-bold opacity-70">{format(day, "d")}</p>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.map((item) => {
              const meta = TYPE_META[item.type];
              return (
                <TableRow
                  key={`${item.type}_${item.id}`}
                  className="border-slate-100 dark:border-white/10 hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                >
                  <TableCell className="font-semibold border-r border-slate-100 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0", meta.iconBg)}>
                        <item.icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-slate-900 dark:text-white truncate">{item.title}</p>
                        <span className={cn("inline-block text-[10px] font-black px-2 py-0.5 rounded-md mt-0.5", meta.badgeClass)}>
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  {weekDays.map((day) => {
                    const isTodayOrPast = !isFuture(day) || isSameDay(day, new Date());
                    const isCurrentDay = isSameDay(day, new Date());
                    const isCheckedToday = isChecked(item, day);

                    return (
                      <TableCell
                        key={day.toISOString()}
                        className={cn(
                          "text-center border-r last:border-r-0 border-slate-100 dark:border-white/10",
                          isCurrentDay && "bg-indigo-50/60 dark:bg-indigo-500/10"
                        )}
                      >
                        <Checkbox
                          checked={isCheckedToday}
                          onCheckedChange={(checked) => handleCheck(item, day, !!checked)}
                          disabled={!isTodayOrPast}
                          className={cn(
                            "size-5 rounded-md transition-all duration-200",
                            isCheckedToday &&
                              !isCurrentDay &&
                              "data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600",
                            isCheckedToday &&
                              isCurrentDay &&
                              "data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600 ring-2 ring-indigo-500/40",
                            !isTodayOrPast && "opacity-30 cursor-not-allowed"
                          )}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center text-slate-500 py-14 bg-white dark:bg-slate-900/60 rounded-3xl border border-dashed border-slate-200 dark:border-white/10">
          <p className="font-bold">Bu filtrede takip edilecek aktif bir öğe bulunmuyor.</p>
        </div>
      )}
    </div>
  );
}
