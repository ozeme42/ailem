"use client";

import * as React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Bell,
  BookOpen,
  ChevronRight,
  Layers,
  Library,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Settings,
  Sun,
  User as UserIcon,
  Users,
  BarChart3,
  Archive,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { onBooksUpdate } from "@/lib/dataService";
import type { Book } from "@/lib/data";

const NOTIF_STORAGE_KEY = "ailem_web_notifications_enabled";

export default function SettingsPage() {
  const { user, familyMembers, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [mounted, setMounted] = React.useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [books, setBooks] = React.useState<Book[]>([]);

  React.useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(NOTIF_STORAGE_KEY);
      if (saved !== null) setNotificationsEnabled(saved === "true");
    } catch {}
  }, []);

  React.useEffect(() => {
    const unsub = onBooksUpdate(setBooks);
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, []);

  const librarySummary = React.useMemo(() => {
    const tags = new Set<string>();
    let missingCovers = 0;
    books.forEach((b) => {
      (b.tags || []).forEach((t) => tags.add(t));
      if (!b.image || b.image.includes("placehold.co")) missingCovers++;
    });
    return {
      totalBooks: books.length,
      totalTags: tags.size,
      missingCovers,
    };
  }, [books]);

  const handleToggleNotifications = (checked: boolean) => {
    setNotificationsEnabled(checked);
    try {
      localStorage.setItem(NOTIF_STORAGE_KEY, String(checked));
    } catch {}
    if (checked && typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    toast({
      title: checked ? "Bildirimler açıldı" : "Bildirimler kapatıldı",
      description: "Tercihiniz bu tarayıcı için kaydedildi.",
    });
  };

  const themeOptions = [
    { id: "light", label: "Açık", desc: "Aydınlık ve ferah yüzey", icon: Sun },
    { id: "dark", label: "Koyu", desc: "OLED koyu slate tema", icon: Moon },
    { id: "system", label: "Sistem", desc: "Cihaz tercihine uy", icon: Monitor },
  ] as const;

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      <PageHeader title="Ayarlar">
        <p className="text-sm sm:text-base text-indigo-100 font-medium">
          Hesap, tema görünümü, bildirimler ve kütüphane yönetimi.
        </p>
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hesap & Aile */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] text-white flex items-center justify-center text-2xl font-black shadow-md shadow-indigo-500/20 shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-7 h-7" />}
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-black text-foreground truncate">{user?.name || "Misafir"}</h2>
                <p className="text-sm text-muted-foreground truncate">{user?.email || "Giriş yapılmadı"}</p>
                {user?.role && (
                  <span className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25">
                    {user.role}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              {user && (
                <Link
                  href={`/profile/${user.uid}`}
                  className="flex items-center justify-between p-3 rounded-2xl bg-secondary/70 hover:bg-secondary transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm font-bold text-foreground">
                    <UserIcon className="w-4 h-4 text-primary" /> Profilim & Rozetlerim
                  </span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </Link>
              )}
              <Link
                href="/rewards"
                className="flex items-center justify-between p-3 rounded-2xl bg-secondary/70 hover:bg-secondary transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-bold text-foreground">
                  <Star className="w-4 h-4 text-amber-500" /> Yıldız & Ödül Ayarları
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </Link>
            </div>

            <Button
              variant="outline"
              onClick={() => logout()}
              className="w-full rounded-2xl h-11 font-bold text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <LogOut className="w-4 h-4 mr-2" /> Çıkış Yap
            </Button>
          </div>

          <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-foreground flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" /> Aile Üyeleri
              </h3>
              <span className="text-xs font-bold text-muted-foreground">{familyMembers.length} kişi</span>
            </div>
            <div className="space-y-2">
              {familyMembers.map((m) => (
                <Link
                  key={m.id}
                  href={`/profile/${m.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-border bg-background/50 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black text-white shrink-0"
                      style={{ backgroundColor: m.color || "#4f46e5" }}
                    >
                      {m.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.role}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Görünüm, Bildirimler & Kütüphane */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] text-white flex items-center justify-center">
                <Palette className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground">Görünüm & Tema</h3>
                <p className="text-xs text-muted-foreground">Mobil uygulamayla aynı açık ve koyu renk paleti</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {themeOptions.map((opt) => {
                const isActive = mounted && theme === opt.id;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setTheme(opt.id)}
                    className={cn(
                      "flex flex-col items-start gap-2 p-4 rounded-2xl border text-left transition-all",
                      isActive
                        ? "border-primary bg-indigo-50/70 dark:bg-indigo-500/15 ring-2 ring-primary/20"
                        : "border-border bg-background/60 hover:bg-secondary/70"
                    )}
                  >
                    <opt.icon className={cn("w-5 h-5", isActive ? "text-primary" : "text-muted-foreground")} />
                    <div>
                      <p className="text-sm font-black text-foreground">{opt.label}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-foreground">Bildirimler</h3>
                  <p className="text-xs text-muted-foreground">Görev, alışkanlık ve etkinlik hatırlatmaları</p>
                </div>
              </div>
              <Switch checked={notificationsEnabled} onCheckedChange={handleToggleNotifications} />
            </div>
          </div>

          <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0">
                <Library className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground">Kütüphane Yönetimi</h3>
                <p className="text-xs text-muted-foreground">Kitap, kategori ve kapak durumu özeti</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-secondary/70 border border-border p-3.5 text-center">
                <p className="text-2xl font-black text-foreground">{librarySummary.totalBooks}</p>
                <p className="text-[11px] font-bold text-muted-foreground mt-0.5">Toplam Kitap</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 border border-border p-3.5 text-center">
                <p className="text-2xl font-black text-primary">{librarySummary.totalTags}</p>
                <p className="text-[11px] font-bold text-muted-foreground mt-0.5">Kategori / Raf</p>
              </div>
              <div className="rounded-2xl bg-secondary/70 border border-border p-3.5 text-center">
                <p className={cn("text-2xl font-black", librarySummary.missingCovers > 0 ? "text-amber-500" : "text-emerald-500")}>
                  {librarySummary.missingCovers}
                </p>
                <p className="text-[11px] font-bold text-muted-foreground mt-0.5">Eksik Kapak</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Link
                href="/library"
                className="flex items-center gap-2.5 p-3 rounded-2xl border border-border bg-background/60 hover:border-primary/40 transition-colors"
              >
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-sm font-bold text-foreground">Kitaplığım</span>
              </Link>
              <Link
                href="/library/archive"
                className="flex items-center gap-2.5 p-3 rounded-2xl border border-border bg-background/60 hover:border-primary/40 transition-colors"
              >
                <Archive className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="text-sm font-bold text-foreground">Arşiv</span>
              </Link>
              <Link
                href="/library/stats"
                className="flex items-center gap-2.5 p-3 rounded-2xl border border-border bg-background/60 hover:border-primary/40 transition-colors"
              >
                <BarChart3 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="text-sm font-bold text-foreground">İstatistikler</span>
              </Link>
            </div>
          </div>

          <div className="rounded-[2rem] border border-border bg-card p-5 shadow-sm flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-2 font-bold">
              <Settings className="w-4 h-4 text-primary" /> Ailem Web & Mobil Ortak Tasarım Sistemi
            </span>
            <span className="font-mono font-bold">v2.0</span>
          </div>
        </section>
      </div>
    </div>
  );
}
