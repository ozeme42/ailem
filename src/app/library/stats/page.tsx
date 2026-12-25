"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUpWideNarrow,
  BookOpen,
  Clock,
  Crown,
  Library,
  Star,
  Tag,
  Trophy,
  User,
} from "lucide-react";
import { parseISO, isValid } from "date-fns";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Book as BookType, ReadingSession, UserLibrary } from "@/lib/data";
import {
  onBooksUpdate,
  onReadingSessionsUpdate,
  onUserLibrariesUpdate,
} from "@/lib/dataService";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

const MONTH_LABELS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const CHART_COLORS = ["#4f46e5", "#10b981", "#f43f5e", "#7c3aed", "#f59e0b", "#0ea5e9", "#14b8a6"];

function formatMinutes(totalSeconds: number): string {
  const totalMinutes = Math.round((totalSeconds || 0) / 60);
  if (totalMinutes < 60) return `${totalMinutes} dk`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} sa ${mins} dk` : `${hours} sa`;
}

function toDate(raw: any): Date | null {
  if (!raw) return null;
  try {
    if (typeof raw === "string") {
      const d = parseISO(raw);
      if (isValid(d)) return d;
      const d2 = new Date(raw);
      return isValid(d2) ? d2 : null;
    }
    if (typeof raw === "object" && typeof raw.seconds === "number") {
      return new Date(raw.seconds * 1000);
    }
  } catch {}
  return null;
}

export default function LibraryStatsPage() {
  const { familyId, familyMembers } = useAuth();
  const [books, setBooks] = React.useState<BookType[]>([]);
  const [userLibraries, setUserLibraries] = React.useState<UserLibrary[]>([]);
  const [readingSessions, setReadingSessions] = React.useState<ReadingSession[]>([]);
  const [pageSortOrder, setPageSortOrder] = React.useState<"desc" | "asc">("desc");
  const [showAllAuthors, setShowAllAuthors] = React.useState(false);

  React.useEffect(() => {
    const unsubBooks = onBooksUpdate(setBooks);
    const unsubSessions = onReadingSessionsUpdate(setReadingSessions);
    let unsubLibs = () => {};
    if (familyId) {
      unsubLibs = onUserLibrariesUpdate(familyId, setUserLibraries);
    }
    return () => {
      unsubBooks();
      unsubSessions();
      unsubLibs();
    };
  }, [familyId]);

  const stats = React.useMemo(() => {
    const totalBooks = books.length;
    const totalPages = books.reduce((sum, b) => sum + (Number(b.pageCount) || 0), 0);
    const authors = new Set(books.map((b) => (b.author || "").trim()).filter(Boolean));
    const rated = books.filter((b) => Number(b.rating) > 0);
    const avgRating = rated.length
      ? (rated.reduce((s, b) => s + Number(b.rating || 0), 0) / rated.length).toFixed(1)
      : "—";

    const totalSessionSeconds = readingSessions.reduce(
      (sum, s) => sum + (Number(s.durationSeconds) || 0),
      0
    );
    const totalSessionPages = readingSessions.reduce(
      (sum, s) => sum + (Number(s.pagesRead) || 0),
      0
    );

    const finishedTotal = userLibraries.reduce(
      (sum, lib) => sum + (lib.books || []).filter((e) => e.status === "finished").length,
      0
    );

    const now = new Date();
    const monthly = Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: MONTH_LABELS[d.getMonth()],
        pages: 0,
        sessions: 0,
      };
    });

    readingSessions.forEach((s) => {
      const d = toDate(s.startTime);
      if (!d) return;
      const match = monthly.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
      if (match) {
        match.pages += Number(s.pagesRead) || 0;
        match.sessions += 1;
      }
    });

    return {
      totalBooks,
      totalAuthors: authors.size,
      totalPages,
      avgRating,
      finishedTotal,
      totalSessionSeconds,
      totalSessionPages,
      monthly,
    };
  }, [books, userLibraries, readingSessions]);

  const memberLeaderboard = React.useMemo(() => {
    const bookMap = new Map(books.map((b) => [b.id, b]));
    return familyMembers
      .map((m) => {
        const lib = userLibraries.find((l) => l.memberId === m.id);
        const entries = lib?.books || [];
        const finished = entries.filter((e) => e.status === "finished").length;
        const reading = entries.filter((e) => e.status === "reading").length;
        const sessions = readingSessions.filter((s) => s.memberId === m.id);
        const seconds = sessions.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0);
        const sessionPages = sessions.reduce((sum, s) => sum + (Number(s.pagesRead) || 0), 0);
        const bookPages = entries.reduce((sum, e) => {
          const bk = bookMap.get(e.bookId);
          if (!bk?.pageCount) return sum;
          if (e.status === "finished") return sum + bk.pageCount;
          return sum + Math.round(((e.progress || 0) / 100) * bk.pageCount);
        }, 0);
        const pages = Math.max(sessionPages, bookPages);
        return {
          member: m,
          finished,
          reading,
          pages,
          seconds,
          score: finished * 200 + pages + Math.round(seconds / 60),
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [familyMembers, userLibraries, books, readingSessions]);

  const genreData = React.useMemo(() => {
    const counts = new Map<string, number>();
    books.forEach((b) => {
      (b.tags || []).forEach((t) => {
        const main = t.split("/")[0].trim();
        if (main) counts.set(main, (counts.get(main) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([name, value], i) => ({ name, value, color: CHART_COLORS[i % CHART_COLORS.length] }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [books]);

  const authorList = React.useMemo(() => {
    const counts = new Map<string, number>();
    books.forEach((b) => {
      const name = (b.author || "").trim();
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [books]);

  const sortedBooksByPage = React.useMemo(() => {
    return [...books]
      .filter((b) => (Number(b.pageCount) || 0) > 0)
      .sort((a, b) =>
        pageSortOrder === "desc"
          ? (Number(b.pageCount) || 0) - (Number(a.pageCount) || 0)
          : (Number(a.pageCount) || 0) - (Number(b.pageCount) || 0)
      )
      .slice(0, 8);
  }, [books, pageSortOrder]);

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      <PageHeader title="Kütüphane İstatistikleri">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Link href="/library">
            <Button
              variant="secondary"
              size="sm"
              className="rounded-xl border border-white/20 bg-white/15 font-bold text-white backdrop-blur-md hover:bg-white/25 hover:text-white"
            >
              <BookOpen className="mr-1.5 h-4 w-4" /> Kitaplığım
            </Button>
          </Link>
          <Link href="/library/archive">
            <Button
              variant="secondary"
              size="sm"
              className="rounded-xl border border-white/20 bg-white/15 font-bold text-white backdrop-blur-md hover:bg-white/25 hover:text-white"
            >
              <Library className="mr-1.5 h-4 w-4" /> Arşiv
            </Button>
          </Link>
        </div>
      </PageHeader>

      {/* KPI Kartları */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: "Toplam Kitap", value: stats.totalBooks, icon: Library, color: "text-indigo-500" },
          { label: "Bitirilen", value: stats.finishedTotal, icon: Trophy, color: "text-emerald-500" },
          { label: "Toplam Sayfa", value: stats.totalPages.toLocaleString("tr-TR"), icon: BookOpen, color: "text-violet-500" },
          { label: "Okuma Süresi", value: formatMinutes(stats.totalSessionSeconds), icon: Clock, color: "text-amber-500" },
          { label: "Yazar Sayısı", value: stats.totalAuthors, icon: User, color: "text-sky-500" },
          { label: "Ort. Puan", value: stats.avgRating, icon: Star, color: "text-yellow-500" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-3xl border border-border bg-card p-4 shadow-sm flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground">{item.label}</span>
              <item.icon className={cn("h-4 w-4", item.color)} />
            </div>
            <p className="text-2xl font-black text-foreground">{item.value}</p>
          </div>
        ))}
      </section>

      {/* Aile Okuma Sıralaması */}
      {memberLeaderboard.length > 0 && (
        <section className="rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-foreground">Aile Okuma Sıralaması</h2>
              <p className="text-xs text-muted-foreground">Bitirilen kitap, sayfa ve okuma süresine göre</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {memberLeaderboard.map((entry, idx) => {
              const isLeader = idx === 0 && entry.score > 0;
              return (
                <div
                  key={entry.member.id}
                  className={cn(
                    "rounded-3xl border p-4 space-y-3",
                    isLeader
                      ? "bg-amber-50/70 dark:bg-amber-500/10 border-amber-300/60 dark:border-amber-500/30"
                      : "bg-secondary/40 border-border"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black text-white shrink-0"
                        style={{ backgroundColor: entry.member.color || "#4f46e5" }}
                      >
                        {entry.member.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-sm text-foreground truncate">{entry.member.name}</p>
                        <p className="text-[11px] font-bold text-muted-foreground">#{idx + 1} Sıra</p>
                      </div>
                    </div>
                    {isLeader && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                        <Crown className="w-3 h-3" /> Lider
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                    <div>
                      <p className="text-base font-black text-foreground">{entry.finished}</p>
                      <p className="text-[10px] font-bold text-muted-foreground">Biten</p>
                    </div>
                    <div>
                      <p className="text-base font-black text-primary">{entry.pages}</p>
                      <p className="text-[10px] font-bold text-muted-foreground">Sayfa</p>
                    </div>
                    <div>
                      <p className="text-base font-black text-emerald-500">{formatMinutes(entry.seconds)}</p>
                      <p className="text-[10px] font-bold text-muted-foreground">Süre</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Grafikler */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-black text-foreground">Son 6 Ay Okunan Sayfalar</h2>
            <p className="text-xs text-muted-foreground">Okuma seanslarından kaydedilen aylık sayfa sayısı</p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthly}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="pages" name="Sayfa" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-black text-foreground flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary" /> Kategori Dağılımı
            </h2>
            <p className="text-xs text-muted-foreground">En sık kullanılan raf/etiketler</p>
          </div>
          {genreData.length === 0 ? (
            <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">
              Henüz kategori verisi yok.
            </div>
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genreData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {genreData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Yazarlar & Sayfa Sayısına Göre Kitaplar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-foreground">Yazarlar</h2>
            {authorList.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllAuthors((v) => !v)}
                className="text-xs font-bold text-primary hover:underline"
              >
                {showAllAuthors ? "Daha az" : `Tümü (${authorList.length})`}
              </button>
            )}
          </div>
          <div className="space-y-2">
            {(showAllAuthors ? authorList : authorList.slice(0, 6)).map((a) => (
              <Link
                key={a.name}
                href={`/library/authors/${encodeURIComponent(a.name)}`}
                className="flex items-center justify-between p-3 rounded-2xl bg-secondary/50 border border-border hover:border-primary/40 transition-colors"
              >
                <span className="text-sm font-bold text-foreground truncate">{a.name}</span>
                <span className="text-xs font-black text-primary shrink-0 flex items-center gap-1">
                  {a.count} kitap <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black text-foreground">Sayfa Sayısına Göre Kitaplar</h2>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl font-bold"
              onClick={() => setPageSortOrder((o) => (o === "desc" ? "asc" : "desc"))}
            >
              {pageSortOrder === "desc" ? (
                <><ArrowDownWideNarrow className="w-4 h-4 mr-1.5" /> En Uzun</>
              ) : (
                <><ArrowUpWideNarrow className="w-4 h-4 mr-1.5" /> En Kısa</>
              )}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sortedBooksByPage.map((b) => (
              <Link
                key={b.id}
                href={`/library/${b.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-secondary/50 border border-border hover:border-primary/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{b.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{b.author}</p>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-primary text-xs font-black shrink-0">
                  {b.pageCount} sf
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
