"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  format,
  addDays,
  subDays,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isToday,
  addWeeks,
  subWeeks,
  addMonths,
  subMonths,
} from "date-fns";
import { tr } from "date-fns/locale";
import {
  Flame,
  Plus,
  Utensils,
  Dumbbell,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  TrendingUp,
  Target,
  Activity,
} from "lucide-react";

import { useAuth } from "@/components/auth-provider";
import { onCalorieLogsUpdate, upsertCalorieLog } from "@/lib/dataService";
import type { CalorieEntry, CalorieLog } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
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

const DAILY_GOAL = 2000;

export default function CaloriesPage() {
  const router = useRouter();
  const { user, familyMembers } = useAuth();
  const { toast } = useToast();

  const [logs, setLogs] = React.useState<CalorieLog[]>([]);
  const [period, setPeriod] = React.useState<"daily" | "weekly" | "monthly">("daily");
  const [refDate, setRefDate] = React.useState<Date>(new Date());
  const [selectedMemberId, setSelectedMemberId] = React.useState<string>("all");

  // Entry dialog
  const [entryModalOpen, setEntryModalOpen] = React.useState(false);
  const [entryType, setEntryType] = React.useState<"food" | "exercise">("food");
  const [entryName, setEntryName] = React.useState("");
  const [entryCalories, setEntryCalories] = React.useState("");
  const [entryProtein, setEntryProtein] = React.useState("");
  const [entryCarbs, setEntryCarbs] = React.useState("");
  const [entryFat, setEntryFat] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const unsub = onCalorieLogsUpdate(setLogs);
    return () => unsub();
  }, []);

  const currentMember = React.useMemo(() => {
    if (selectedMemberId !== "all") {
      return familyMembers.find((m) => m.id === selectedMemberId);
    }
    return familyMembers.find((m) => m.uid === user?.uid || m.id === user?.uid) || familyMembers[0];
  }, [familyMembers, selectedMemberId, user]);

  const dateKey = format(refDate, "yyyy-MM-dd");

  const filterLogEntries = React.useCallback(
    (log?: CalorieLog) => {
      if (!log) return [];
      const entries = log.entries || [];
      if (selectedMemberId === "all") return entries;
      return entries.filter((e) => !e.memberId || e.memberId === selectedMemberId);
    },
    [selectedMemberId]
  );

  const summarizeDay = React.useCallback(
    (dayStr: string) => {
      const log = logs.find((l) => l.id === dayStr);
      if (!log) {
        return { taken: 0, burned: 0, net: 0, protein: 0, carbs: 0, fat: 0, entries: [] as CalorieEntry[] };
      }
      if (selectedMemberId === "all") {
        const taken = log.caloriesTaken || 0;
        const burned = log.caloriesBurned || 0;
        return {
          taken,
          burned,
          net: taken - burned,
          protein: log.protein || 0,
          carbs: log.carbs || 0,
          fat: log.fat || 0,
          entries: log.entries || [],
        };
      }
      const entries = filterLogEntries(log);
      let taken = 0,
        burned = 0,
        protein = 0,
        carbs = 0,
        fat = 0;
      entries.forEach((e) => {
        if (e.type === "food") {
          taken += e.calories || 0;
          protein += e.protein || 0;
          carbs += e.carbs || 0;
          fat += e.fat || 0;
        } else {
          burned += e.calories || 0;
        }
      });
      return { taken, burned, net: taken - burned, protein, carbs, fat, entries };
    },
    [logs, selectedMemberId, filterLogEntries]
  );

  const dailySummary = React.useMemo(() => summarizeDay(dateKey), [summarizeDay, dateKey]);

  const periodDays = React.useMemo(() => {
    if (period === "weekly") {
      return eachDayOfInterval({
        start: startOfWeek(refDate, { weekStartsOn: 1 }),
        end: endOfWeek(refDate, { weekStartsOn: 1 }),
      });
    }
    if (period === "monthly") {
      return eachDayOfInterval({
        start: startOfMonth(refDate),
        end: endOfMonth(refDate),
      });
    }
    return [refDate];
  }, [period, refDate]);

  const periodSummary = React.useMemo(() => {
    if (period === "daily") {
      return { ...dailySummary, avgNet: dailySummary.net, goalTotal: DAILY_GOAL };
    }
    let taken = 0,
      burned = 0,
      protein = 0,
      carbs = 0,
      fat = 0,
      activeDays = 0;
    const dayBars = periodDays.map((d) => {
      const s = summarizeDay(format(d, "yyyy-MM-dd"));
      taken += s.taken;
      burned += s.burned;
      protein += s.protein;
      carbs += s.carbs;
      fat += s.fat;
      if (s.taken > 0 || s.burned > 0) activeDays++;
      return { date: d, ...s };
    });
    const net = taken - burned;
    return {
      taken,
      burned,
      net,
      protein,
      carbs,
      fat,
      avgNet: activeDays > 0 ? Math.round(net / activeDays) : 0,
      goalTotal: DAILY_GOAL * periodDays.length,
      dayBars,
    };
  }, [period, dailySummary, periodDays, summarizeDay]);

  const shiftDate = (dir: -1 | 1) => {
    if (period === "daily") setRefDate((d) => (dir === 1 ? addDays(d, 1) : subDays(d, 1)));
    else if (period === "weekly") setRefDate((d) => (dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    else setRefDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const cal = Number(entryCalories) || 0;
    if (!entryName.trim() || cal <= 0 || saving) return;
    setSaving(true);
    try {
      const existing = logs.find((l) => l.id === dateKey);
      const prevEntries: CalorieEntry[] = existing?.entries || [];
      const newEntry: CalorieEntry = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: entryName.trim(),
        type: entryType,
        calories: cal,
        ...(entryType === "food"
          ? {
              protein: Number(entryProtein) || 0,
              carbs: Number(entryCarbs) || 0,
              fat: Number(entryFat) || 0,
            }
          : {}),
        ...(currentMember
          ? {
              memberId: currentMember.id,
              memberName: currentMember.name,
              memberAvatar: currentMember.avatar,
            }
          : {}),
      };
      const nextEntries = [newEntry, ...prevEntries];
      const totals = nextEntries.reduce(
        (acc, item) => {
          if (item.type === "food") {
            acc.caloriesTaken += item.calories || 0;
            acc.protein += item.protein || 0;
            acc.carbs += item.carbs || 0;
            acc.fat += item.fat || 0;
          } else {
            acc.caloriesBurned += item.calories || 0;
          }
          return acc;
        },
        { caloriesTaken: 0, caloriesBurned: 0, protein: 0, carbs: 0, fat: 0 }
      );
      await upsertCalorieLog({ id: dateKey, ...totals, entries: nextEntries });
      setEntryName("");
      setEntryCalories("");
      setEntryProtein("");
      setEntryCarbs("");
      setEntryFat("");
      setEntryModalOpen(false);
      toast({
        title: entryType === "food" ? "Öğün eklendi" : "Egzersiz eklendi",
        description: `${newEntry.name} (${cal} kcal)`,
      });
    } catch {
      toast({ title: "Hata", description: "Kayıt eklenemedi.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    const existing = logs.find((l) => l.id === dateKey);
    if (!existing) return;
    const nextEntries = (existing.entries || []).filter((e) => e.id !== entryId);
    const totals = nextEntries.reduce(
      (acc, item) => {
        if (item.type === "food") {
          acc.caloriesTaken += item.calories || 0;
          acc.protein += item.protein || 0;
          acc.carbs += item.carbs || 0;
          acc.fat += item.fat || 0;
        } else {
          acc.caloriesBurned += item.calories || 0;
        }
        return acc;
      },
      { caloriesTaken: 0, caloriesBurned: 0, protein: 0, carbs: 0, fat: 0 }
    );
    try {
      await upsertCalorieLog({ id: dateKey, ...totals, entries: nextEntries });
      toast({ title: "Kayıt silindi" });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const netPct =
    periodSummary.goalTotal > 0
      ? Math.min(100, Math.max(0, Math.round((periodSummary.net / periodSummary.goalTotal) * 100)))
      : 0;

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* AURORA HEALTH HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#0f2933] to-[#064e3b] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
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
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-200">
                <Activity className="w-3.5 h-3.5 text-emerald-300" /> Sağlık & Beslenme
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Kalori & Aktivite</h1>
              <p className="text-sm text-emerald-100/80 font-medium mt-1">
                Öğün, makro (protein / karbonhidrat / yağ) ve egzersiz dengesi
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                onClick={() => {
                  setEntryType("food");
                  setEntryModalOpen(true);
                }}
                className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black shadow-lg shadow-emerald-500/25 border-0"
              >
                <Utensils className="w-4 h-4 mr-1.5" /> Öğün Ekle
              </Button>
              <Button
                onClick={() => {
                  setEntryType("exercise");
                  setEntryModalOpen(true);
                }}
                className="rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold backdrop-blur"
              >
                <Dumbbell className="w-4 h-4 mr-1.5 text-amber-300" /> Egzersiz Ekle
              </Button>
            </div>
          </div>

          {/* CALORIE NET SUMMARY GLASS PANEL */}
          <div className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-xl p-5 min-w-[280px] space-y-3">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-emerald-200">Net Kalori</p>
                <p className="text-4xl font-black tracking-tight mt-0.5">
                  {periodSummary.net.toLocaleString("tr-TR")}
                  <span className="text-sm font-bold text-white/70 ml-1">kcal</span>
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="text-white/70 font-semibold">Hedef</p>
                <p className="font-black">{periodSummary.goalTotal.toLocaleString("tr-TR")} kcal</p>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-500"
                style={{ width: `${netPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
              <div className="rounded-2xl bg-black/20 px-3 py-2">
                <span className="text-white/70 font-semibold block">Alınan</span>
                <span className="text-sm font-black text-emerald-300">+{periodSummary.taken} kcal</span>
              </div>
              <div className="rounded-2xl bg-black/20 px-3 py-2">
                <span className="text-white/70 font-semibold block">Yakılan</span>
                <span className="text-sm font-black text-amber-300">-{periodSummary.burned} kcal</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CONTROLS: PERIOD + DATE NAV + MEMBER FILTER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
          {(["daily", "weekly", "monthly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-black transition-all",
                period === p
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              )}
            >
              {p === "daily" ? "Günlük" : p === "weekly" ? "Haftalık" : "Aylık"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl px-2 py-1.5 shadow-sm">
          <Button variant="ghost" size="icon" onClick={() => shiftDate(-1)} className="h-8 w-8 rounded-xl">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs sm:text-sm font-black px-2 min-w-[160px] text-center">
            {period === "daily"
              ? isToday(refDate)
                ? `Bugün · ${format(refDate, "d MMM", { locale: tr })}`
                : format(refDate, "d MMMM yyyy", { locale: tr })
              : period === "weekly"
              ? `${format(periodDays[0], "d MMM", { locale: tr })} - ${format(
                  periodDays[periodDays.length - 1],
                  "d MMM",
                  { locale: tr }
                )}`
              : format(refDate, "MMMM yyyy", { locale: tr })}
          </span>
          <Button variant="ghost" size="icon" onClick={() => shiftDate(1)} className="h-8 w-8 rounded-xl">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            onClick={() => setSelectedMemberId("all")}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-black border shrink-0",
              selectedMemberId === "all"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
            )}
          >
            Tümü
          </button>
          {familyMembers.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelectedMemberId(m.id)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-black border shrink-0",
                selectedMemberId === m.id
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
              )}
            >
              {m.name.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* MACROS STRIP */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: "Protein", val: periodSummary.protein, unit: "g", color: "from-indigo-500 to-blue-600", soft: "text-indigo-600 dark:text-indigo-400" },
          { label: "Karbonhidrat", val: periodSummary.carbs, unit: "g", color: "from-amber-500 to-orange-500", soft: "text-amber-600 dark:text-amber-400" },
          { label: "Yağ", val: periodSummary.fat, unit: "g", color: "from-rose-500 to-pink-600", soft: "text-rose-600 dark:text-rose-400" },
        ].map((macro) => (
          <div
            key={macro.label}
            className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 shadow-sm"
          >
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">{macro.label}</p>
            <p className={cn("text-2xl font-black mt-1", macro.soft)}>
              {macro.val}
              <span className="text-xs font-bold ml-1 text-slate-400">{macro.unit}</span>
            </p>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/10 mt-2.5 overflow-hidden">
              <div
                className={cn("h-full rounded-full bg-gradient-to-r", macro.color)}
                style={{ width: `${Math.min(100, (macro.val / (period === "daily" ? 150 : 900)) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* BODY: DAILY ENTRIES OR PERIOD BARS */}
      {period === "daily" ? (
        <div className="rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Günün Öğün & Aktivite Kayıtları ({dailySummary.entries.length})
            </h2>
            <Button
              size="sm"
              onClick={() => {
                setEntryType("food");
                setEntryModalOpen(true);
              }}
              className="rounded-xl font-bold"
            >
              <Plus className="w-4 h-4 mr-1" /> Ekle
            </Button>
          </div>

          {dailySummary.entries.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Flame className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-500">Bu tarih için henüz kayıt girilmemiş.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {dailySummary.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                        entry.type === "food"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {entry.type === "food" ? <Utensils className="w-5 h-5" /> : <Dumbbell className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-sm text-slate-900 dark:text-white truncate">{entry.name}</p>
                      <p className="text-[11px] font-bold text-slate-500 flex flex-wrap gap-2">
                        <span>{entry.type === "food" ? "Öğün" : "Egzersiz"}</span>
                        {entry.memberName && <span>• {entry.memberName.split(" ")[0]}</span>}
                        {entry.type === "food" && (entry.protein || entry.carbs || entry.fat) ? (
                          <span>
                            • P:{entry.protein || 0}g K:{entry.carbs || 0}g Y:{entry.fat || 0}g
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-xl text-xs font-black",
                        entry.type === "food"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                      )}
                    >
                      {entry.type === "food" ? "+" : "-"}
                      {entry.calories} kcal
                    </span>
                    <button
                      onClick={() => handleDeleteEntry(entry.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-500" />
              {period === "weekly" ? "Haftalık Gün Dağılımı" : "Aylık Gün Dağılımı"}
            </h2>
            <span className="text-xs font-black text-slate-500">
              Günlük Ort: {periodSummary.avgNet} kcal
            </span>
          </div>
          <div className="space-y-2.5">
            {(periodSummary as any).dayBars?.map((bar: any) => {
              const ratio = Math.min(100, Math.max(0, Math.round((bar.net / DAILY_GOAL) * 100)));
              return (
                <div
                  key={format(bar.date, "yyyy-MM-dd")}
                  onClick={() => {
                    setRefDate(bar.date);
                    setPeriod("daily");
                  }}
                  className="cursor-pointer p-3 rounded-2xl border border-slate-100 dark:border-white/5 hover:border-emerald-300 dark:hover:border-emerald-500/40 bg-slate-50/70 dark:bg-white/5 transition-all"
                >
                  <div className="flex items-center justify-between text-xs font-black mb-1.5">
                    <span>{format(bar.date, "d MMMM EEEE", { locale: tr })}</span>
                    <span>
                      <span className="text-emerald-600 dark:text-emerald-400">+{bar.taken}</span>
                      {" / "}
                      <span className="text-amber-600 dark:text-amber-400">-{bar.burned}</span>
                      {" · Net "}
                      {bar.net} kcal
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        bar.net > DAILY_GOAL ? "bg-rose-500" : "bg-emerald-500"
                      )}
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ADD ENTRY MODAL */}
      <Dialog open={entryModalOpen} onOpenChange={setEntryModalOpen}>
        <DialogContent className="rounded-[2rem] max-w-md border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">
              {entryType === "food" ? "🍽️ Öğün Ekle" : "🏃 Egzersiz Ekle"}
            </DialogTitle>
            <DialogDescription>{format(refDate, "d MMMM yyyy", { locale: tr })}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddEntry} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEntryType("food")}
                className={cn(
                  "py-2.5 rounded-xl text-xs font-black border",
                  entryType === "food"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                )}
              >
                Öğün (+)
              </button>
              <button
                type="button"
                onClick={() => setEntryType("exercise")}
                className={cn(
                  "py-2.5 rounded-xl text-xs font-black border",
                  entryType === "exercise"
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                )}
              >
                Egzersiz (-)
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase text-slate-500">Açıklama</label>
              <Input
                value={entryName}
                onChange={(e) => setEntryName(e.target.value)}
                placeholder={entryType === "food" ? "Örn: Izgara Tavuk Salata" : "Örn: 40 dk Tempolu Yürüyüş"}
                className="rounded-xl h-11 font-semibold"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase text-slate-500">Kalori (kcal)</label>
              <Input
                type="number"
                min={1}
                value={entryCalories}
                onChange={(e) => setEntryCalories(e.target.value)}
                placeholder="350"
                className="rounded-xl h-11 font-black"
                required
              />
            </div>

            {entryType === "food" && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500">Protein (g)</label>
                  <Input
                    type="number"
                    min={0}
                    value={entryProtein}
                    onChange={(e) => setEntryProtein(e.target.value)}
                    placeholder="0"
                    className="rounded-xl mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500">Karb (g)</label>
                  <Input
                    type="number"
                    min={0}
                    value={entryCarbs}
                    onChange={(e) => setEntryCarbs(e.target.value)}
                    placeholder="0"
                    className="rounded-xl mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500">Yağ (g)</label>
                  <Input
                    type="number"
                    min={0}
                    value={entryFat}
                    onChange={(e) => setEntryFat(e.target.value)}
                    placeholder="0"
                    className="rounded-xl mt-1"
                  />
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black"
            >
              {saving ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
