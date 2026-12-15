"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addDays, format, isSameMonth, isSameWeek, parseISO, subDays } from "date-fns";
import { tr } from "date-fns/locale";
import { Activity, ChevronLeft, ChevronRight, Flame, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { CalorieEntry, CalorieLog } from "@/lib/data";
import { onCalorieLogsUpdate, upsertCalorieLog } from "@/lib/dataService";
import { cn } from "@/lib/utils";

export default function CaloriesPage() {
  const { toast } = useToast();
  const [logs, setLogs] = useState<CalorieLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [activeTab, setActiveTab] = useState<"daily" | "weekly" | "monthly">("daily");

  const [modalOpen, setModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<"food" | "exercise">("food");
  const [entryName, setEntryName] = useState("");
  const [entryCal, setEntryCal] = useState("");
  const [entryProt, setEntryProt] = useState("");
  const [entryCarb, setEntryCarb] = useState("");
  const [entryFat, setEntryFat] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = onCalorieLogsUpdate((data) => {
      setLogs(data || []);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const dateKey = useMemo(() => format(selectedDate, "yyyy-MM-dd"), [selectedDate]);
  const currentLog = useMemo(() => logs.find((l) => l.id === dateKey), [logs, dateKey]);
  const entries = useMemo(() => currentLog?.entries || [], [currentLog]);

  const calculated = useMemo(() => {
    let taken = 0, burned = 0, protein = 0, carbs = 0, fat = 0;
    entries.forEach((e) => {
      if (e.type === "food") {
        taken += Number(e.calories) || 0;
        protein += Number(e.protein) || 0;
        carbs += Number(e.carbs) || 0;
        fat += Number(e.fat) || 0;
      } else {
        burned += Number(e.calories) || 0;
      }
    });
    return { taken, burned, protein, carbs, fat, net: taken - burned };
  }, [entries]);

  const weeklyCalculated = useMemo(() => {
    let taken = 0, burned = 0;
    logs
      .filter((log) => {
        try {
          return isSameWeek(parseISO(log.id), selectedDate, { weekStartsOn: 1 });
        } catch {
          return false;
        }
      })
      .forEach((log) => {
        taken += Number(log.caloriesTaken) || 0;
        burned += Number(log.caloriesBurned) || 0;
      });
    return { taken, burned, net: taken - burned };
  }, [logs, selectedDate]);

  const monthlyCalculated = useMemo(() => {
    let taken = 0, burned = 0;
    logs
      .filter((log) => {
        try {
          return isSameMonth(parseISO(log.id), selectedDate);
        } catch {
          return false;
        }
      })
      .forEach((log) => {
        taken += Number(log.caloriesTaken) || 0;
        burned += Number(log.caloriesBurned) || 0;
      });
    return { taken, burned, net: taken - burned };
  }, [logs, selectedDate]);

  const persistEntries = async (nextEntries: CalorieEntry[]) => {
    let taken = 0, burned = 0, protein = 0, carbs = 0, fat = 0;
    nextEntries.forEach((e) => {
      if (e.type === "food") {
        taken += Number(e.calories) || 0;
        protein += Number(e.protein) || 0;
        carbs += Number(e.carbs) || 0;
        fat += Number(e.fat) || 0;
      } else {
        burned += Number(e.calories) || 0;
      }
    });
    await upsertCalorieLog({
      id: dateKey,
      caloriesTaken: taken,
      caloriesBurned: burned,
      protein,
      carbs,
      fat,
      entries: nextEntries,
    });
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryName.trim() || !entryCal.trim()) {
      toast({ title: "Eksik bilgi", description: "Lütfen ad ve kalori girin.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const next: CalorieEntry = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
        name: entryName.trim(),
        type: entryType,
        calories: Number(entryCal) || 0,
        ...(entryType === "food"
          ? {
              protein: Number(entryProt) || 0,
              carbs: Number(entryCarb) || 0,
              fat: Number(entryFat) || 0,
            }
          : {}),
      };
      await persistEntries([...entries, next]);
      setEntryName("");
      setEntryCal("");
      setEntryProt("");
      setEntryCarb("");
      setEntryFat("");
      setModalOpen(false);
      toast({ title: "Kayıt eklendi" });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      await persistEntries(entries.filter((item) => item.id !== id));
      toast({ title: "Kayıt silindi" });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-rose-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-24">
      <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </Link>
            <div>
              <h1 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-rose-500" /> Kalori & Sağlık
              </h1>
              <p className="text-xs text-slate-500">Günlük beslenme, makro ve egzersiz takibi</p>
            </div>
          </div>
          <Button onClick={() => setModalOpen(true)} className="rounded-full bg-rose-500 hover:bg-rose-600 text-white font-bold gap-1.5">
            <Plus className="w-4 h-4" /> Kayıt Ekle
          </Button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-6 space-y-6">
        {/* Tabs & Date Nav */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-white dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: "daily", label: "Günlük" },
                { id: "weekly", label: "Haftalık" },
                { id: "monthly", label: "Aylık" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all",
                  activeTab === t.id ? "bg-rose-500 text-white shadow-sm" : "text-slate-500"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <button onClick={() => setSelectedDate((d) => subDays(d, 1))} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold min-w-[140px] text-center">
              {format(selectedDate, "d MMMM yyyy", { locale: tr })}
            </span>
            <button onClick={() => setSelectedDate((d) => addDays(d, 1))} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Summary & Macros */}
          <div className={cn("space-y-4", activeTab === "daily" ? "lg:col-span-5 lg:sticky lg:top-24" : "lg:col-span-12")}>
            {(() => {
              const stats = activeTab === "daily" ? calculated : activeTab === "weekly" ? weeklyCalculated : monthlyCalculated;
              return (
                <div className="bg-gradient-to-br from-rose-500 to-orange-500 rounded-3xl p-6 text-white shadow-lg grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs font-bold text-white/80 uppercase">Net Kalori</p>
                    <p className="text-2xl md:text-3xl font-black mt-1">{stats.net} kcal</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white/80 uppercase">Alınan</p>
                    <p className="text-xl md:text-2xl font-black mt-1">+{stats.taken} kcal</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white/80 uppercase">Yakılan</p>
                    <p className="text-xl md:text-2xl font-black mt-1">-{stats.burned} kcal</p>
                  </div>
                </div>
              );
            })()}

            {activeTab === "daily" && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Protein", value: `${calculated.protein} g`, color: "text-blue-600" },
                  { label: "Karbonhidrat", value: `${calculated.carbs} g`, color: "text-amber-600" },
                  { label: "Yağ", value: `${calculated.fat} g`, color: "text-emerald-600" },
                ].map((m) => (
                  <div key={m.label} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 text-center shadow-sm">
                    <p className="text-xs font-bold text-slate-400 uppercase">{m.label}</p>
                    <p className={cn("text-xl font-black mt-1", m.color)}>{m.value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeTab === "daily" && (
            <div className="lg:col-span-7 space-y-3">
              {entries.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800 text-slate-400">
                  Bu gün için henüz öğün veya egzersiz kaydı yok.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3.5">
                  {entries.map((item) => (
                    <div key={item.id} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", item.type === "food" ? "bg-rose-50 text-rose-500" : "bg-emerald-50 text-emerald-500")}>
                          {item.type === "food" ? <UtensilsCrossed className="w-5 h-5" /> : <Flame className="w-5 h-5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
                          {item.type === "food" && (
                            <p className="text-xs text-slate-500 truncate">
                              P: {item.protein || 0}g · K: {item.carbs || 0}g · Y: {item.fat || 0}g
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={cn("font-black text-sm", item.type === "food" ? "text-rose-600" : "text-emerald-600")}>
                          {item.type === "food" ? "+" : "-"}{item.calories} kcal
                        </span>
                        <button onClick={() => handleDeleteEntry(item.id)} className="text-slate-400 hover:text-rose-500 p-1">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle>Yeni Kalori / Egzersiz Kaydı</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddEntry} className="space-y-4">
            <div className="flex gap-2">
              <button type="button" onClick={() => setEntryType("food")} className={cn("flex-1 py-2.5 rounded-xl font-bold text-sm border", entryType === "food" ? "bg-rose-500 text-white border-rose-500" : "bg-slate-50 dark:bg-slate-800")}>
                Yemek / Öğün
              </button>
              <button type="button" onClick={() => setEntryType("exercise")} className={cn("flex-1 py-2.5 rounded-xl font-bold text-sm border", entryType === "exercise" ? "bg-emerald-500 text-white border-emerald-500" : "bg-slate-50 dark:bg-slate-800")}>
                Egzersiz
              </button>
            </div>
            <Input placeholder={entryType === "food" ? "Yemek adı (ör. Izgara Tavuk)" : "Egzersiz (ör. 30 dk yürüyüş)"} value={entryName} onChange={(e) => setEntryName(e.target.value)} />
            <Input type="number" placeholder="Kalori (kcal)" value={entryCal} onChange={(e) => setEntryCal(e.target.value)} />
            {entryType === "food" && (
              <div className="grid grid-cols-3 gap-2">
                <Input type="number" placeholder="Protein (g)" value={entryProt} onChange={(e) => setEntryProt(e.target.value)} />
                <Input type="number" placeholder="Karb (g)" value={entryCarb} onChange={(e) => setEntryCarb(e.target.value)} />
                <Input type="number" placeholder="Yağ (g)" value={entryFat} onChange={(e) => setEntryFat(e.target.value)} />
              </div>
            )}
            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl">
                {saving ? "Kaydediliyor..." : "Kaydet"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
