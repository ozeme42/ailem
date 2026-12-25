"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  Circle,
  CheckCircle2,
  PackagePlus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { Need } from "@/lib/data";
import { addNeed, deleteNeed, onNeedsUpdate, updateNeed } from "@/lib/dataService";
import { cn } from "@/lib/utils";

type FilterKey = "all" | "pending" | "bought";

const sortNeeds = (items: Need[]) =>
  [...items].sort((a, b) => {
    if (a.isPurchased !== b.isPurchased) return a.isPurchased ? 1 : -1;
    if (!a.isPurchased && a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });

export default function NeedsPage() {
  const { user, familyId } = useAuth();
  const { toast } = useToast();

  const [needs, setNeeds] = useState<Need[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNeed, setNewNeed] = useState("");
  const [isUrgent, setIsUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("all");

  useEffect(() => {
    const unsub = onNeedsUpdate((data) => {
      setNeeds(sortNeeds(data || []));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const boughtCount = useMemo(() => needs.filter((n) => n.isPurchased).length, [needs]);
  const pendingCount = needs.length - boughtCount;
  const urgentCount = useMemo(
    () => needs.filter((n) => n.isUrgent && !n.isPurchased).length,
    [needs]
  );
  const filteredNeeds = useMemo(() => {
    if (filter === "pending") return needs.filter((n) => !n.isPurchased);
    if (filter === "bought") return needs.filter((n) => n.isPurchased);
    return needs;
  }, [needs, filter]);
  const progress = needs.length > 0 ? Math.round((boughtCount / needs.length) * 100) : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newNeed.trim();
    if (!clean) {
      toast({ title: "Eksik bilgi", description: "Lütfen ihtiyaç adını yazın.", variant: "destructive" });
      return;
    }
    if (!familyId || !user) {
      toast({ title: "Hata", description: "Aile bilgisi bulunamadı.", variant: "destructive" });
      return;
    }
    try {
      setSaving(true);
      await addNeed({ name: clean, isUrgent, addedBy: user.uid });
      setNewNeed("");
      setIsUrgent(false);
    } catch (err: any) {
      toast({
        title: "Hata",
        description: err?.message || "İhtiyaç eklenemedi.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (need: Need) => {
    try {
      await updateNeed(need.id, { isPurchased: !need.isPurchased });
    } catch (err: any) {
      toast({
        title: "Hata",
        description: err?.message || "Durum güncellenemedi.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (need: Need) => {
    if (!window.confirm(`"${need.name}" listeden kaldırılsın mı?`)) return;
    try {
      await deleteNeed(need.id);
      toast({ title: "İhtiyaç kaldırıldı" });
    } catch (err: any) {
      toast({
        title: "Hata",
        description: err?.message || "İhtiyaç silinemedi.",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-4 md:pt-6 space-y-6">
        <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#059669] via-[#10b981] to-[#0d9488] p-6 sm:p-8 text-white shadow-xl shadow-emerald-500/20">
          <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link
                href="/"
                className="w-10 h-10 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-md flex items-center justify-center transition-colors shrink-0"
              >
                <ChevronLeft className="w-5 h-5 text-white" />
              </Link>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-100/90">Ev &amp; Düzen</span>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight flex items-center gap-2.5">
                  <PackagePlus className="w-7 h-7" /> İhtiyaç Listesi
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-white/12 border border-white/20 backdrop-blur-md rounded-2xl px-4 py-2 self-start sm:self-auto">
              <span className="text-xs font-bold text-emerald-50">{needs.length - boughtCount} bekliyor</span>
              {urgentCount > 0 && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="text-xs font-black text-rose-100">{urgentCount} acil</span>
                </>
              )}
            </div>
          </div>
        </section>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl p-6 text-white shadow-lg flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-100">Alışveriş İlerlemesi</p>
                <p className="text-4xl font-black mt-1 tracking-tight">
                  {boughtCount} / {needs.length}
                </p>
                <p className="text-sm font-bold text-emerald-50 mt-0.5">%{progress} tamamlandı</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-7 h-7 text-white" />
              </div>
            </div>
            <div className="mt-5">
              <div className="h-2.5 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              {urgentCount > 0 && (
                <p className="text-xs font-bold text-rose-100 mt-2.5">
                  {urgentCount} acil ihtiyaç bekliyor
                </p>
              )}
            </div>
          </div>

          <form
            onSubmit={handleAdd}
            className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-sm"
          >
            <h2 className="text-sm font-black text-slate-900 dark:text-white mb-3">Yeni İhtiyaç Ekle</h2>
            <div className="flex items-center gap-2">
              <Input
                value={newNeed}
                onChange={(e) => setNewNeed(e.target.value)}
                placeholder="Örn: Süt, Yumurta, Meyve..."
                disabled={saving}
                className="h-12 rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
              />
              <Button
                type="submit"
                disabled={saving}
                className="h-12 w-12 p-0 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white shrink-0"
                aria-label="İhtiyaç ekle"
              >
                <Plus className="w-5 h-5" />
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setIsUrgent((v) => !v)}
              role="checkbox"
              aria-checked={isUrgent}
              className="flex items-center gap-2 mt-4 group"
            >
              <span
                className={cn(
                  "w-5 h-5 rounded-md border flex items-center justify-center transition-colors",
                  isUrgent
                    ? "bg-rose-500 border-rose-500 text-white"
                    : "border-slate-300 dark:border-slate-600 bg-transparent"
                )}
              >
                {isUrgent && <Check className="w-3.5 h-3.5" />}
              </span>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Acil İhtiyaç
              </span>
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: "Tümü", count: needs.length },
              { key: "pending", label: "Alınacak", count: pendingCount },
              { key: "bought", label: "Alındı", count: boughtCount },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "px-4 py-2 rounded-full text-xs font-bold border transition-all",
                filter === tab.key
                  ? "bg-emerald-500 text-white border-emerald-500 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-300"
              )}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        {filteredNeeds.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center mx-auto mb-3">
              <ShoppingBag className="w-7 h-7 text-emerald-500" />
            </div>
            <p className="font-black text-slate-900 dark:text-white">
              {needs.length === 0 ? "İhtiyaç listesi boş" : "Bu filtrede ihtiyaç yok"}
            </p>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              {needs.length === 0
                ? "Eviniz için ihtiyaç duyduğunuz ürünleri ekleyin; aldıkça işaretleyin."
                : "Farklı bir filtre seçebilir veya yeni bir ihtiyaç ekleyebilirsiniz."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredNeeds.map((need) => {
              const bought = need.isPurchased;
              return (
                <div
                  key={need.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border bg-white dark:bg-slate-900 p-3.5 pr-2 transition-colors",
                    bought
                      ? "border-emerald-200 dark:border-emerald-900/50 opacity-75"
                      : need.isUrgent
                        ? "border-rose-300 dark:border-rose-900/60"
                        : "border-slate-200 dark:border-slate-800"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleStatus(need)}
                    role="checkbox"
                    aria-checked={bought}
                    aria-label={`${need.name} ${bought ? "alındı" : "alınacak"}`}
                    className="p-1 shrink-0"
                  >
                    {bought ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                    ) : (
                      <Circle className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "font-bold truncate",
                        bought
                          ? "line-through text-slate-400"
                          : "text-slate-900 dark:text-white"
                      )}
                    >
                      {need.name}
                    </p>
                    {need.isUrgent && !bought && (
                      <span className="inline-block mt-1 text-[10px] font-black tracking-wide text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-950/50 px-2 py-0.5 rounded-md">
                        ACİL
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(need)}
                    aria-label={`${need.name} ihtiyacını sil`}
                    className="w-10 h-10 rounded-full flex items-center justify-center text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
