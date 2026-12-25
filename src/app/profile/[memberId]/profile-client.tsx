"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckSquare, Crown, Flame, Settings, Sparkles, Star, Trophy } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { onTasksUpdate } from "@/lib/dataService";
import { Task, getLevelInfo } from "@/lib/data";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TaskItem } from "@/components/task-item";
import { cn } from "@/lib/utils";

const badgeDefinitions: Record<string, { name: string; description: string }> = {
  "✨": { name: "İlk Adım", description: "İlk görevini tamamladın!" },
  "🔥": { name: "Görev Ustası", description: "10 görev tamamladın!" },
  "🚀": { name: "Süper Kahraman", description: "50 görev tamamladın!" },
  "🏆": { name: "Efsane", description: "100 görev tamamladın!" },
  "📅": { name: "Azimli", description: "7 günlük görev serisi yakaladın!" },
  "🧡": { name: "Ateşli Seri", description: "7 günlük alışkanlık serisi yakaladın!" },
  "❤️‍🔥": { name: "İstikrar Abidesi", description: "30 günlük alışkanlık serisi yakaladın!" },
  "📖": { name: "Kitap Kurdu", description: "İlk kitabını bitirdin!" },
  "📚": { name: "Koleksiyoner", description: "10 kitap bitirdin!" },
  "🏛️": { name: "Kütüphaneci", description: "25 kitap bitirdin!" },
  "🏃": { name: "Maratoncu", description: "500 sayfadan uzun bir kitap bitirdin!" },
  "🧐": { name: "Sayfa Canavarı", description: "Toplam 5000 sayfa okudun!" },
  "🎭": { name: "Türlerin Efendisi", description: "5 farklı türde kitap okudun!" },
  "🕌": { name: "İlk Vakit", description: "İlk namazını işaretledin!" },
  "🌙": { name: "Namaz Müdavimi", description: "7 gün boyunca namazlarını takip ettin!" },
  "🌟": { name: "Günün Yıldızı", description: "Bir günde 5 vakit namazı tamamladın!" },
  "💡": { name: "İlk Işık", description: "İlk ezberini tamamladın!" },
  "🧠+": { name: "Hafıza Şampiyonu", description: "10 ezber tamamladın!" },
  "👑": { name: "Hafız-ı Kelam", description: "Bir kategorideki tüm ezberleri tamamladın!" },
  "🗺️": { name: "Yolun Başında", description: "İlk yol haritası bölümünü tamamladın!" },
  "🏁": { name: "Hedef Avcısı", description: "Bir yol haritasını tamamen bitirdin!" },
};

export default function ProfileClient() {
  const router = useRouter();
  const params = useParams();
  const memberId = params.memberId as string;

  const { user, familyMembers, loading: authLoading } = useAuth();
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = React.useState(true);

  const member = React.useMemo(
    () => familyMembers.find((m) => m.id === memberId),
    [familyMembers, memberId]
  );

  React.useEffect(() => {
    const unsubscribe = onTasksUpdate((allTasks) => {
      setTasks(allTasks);
      setLoadingTasks(false);
    });
    return () => unsubscribe();
  }, []);

  const memberTasks = React.useMemo(
    () => tasks.filter((task) => task.assigneeId === memberId),
    [tasks, memberId]
  );

  const todoTasks = memberTasks.filter((task) => !task.completed);
  const completedTasks = memberTasks.filter((task) => task.completed);

  if (authLoading || loadingTasks) {
    return (
      <div className="space-y-6 animate-pulse pb-24">
        <div className="h-44 rounded-3xl bg-secondary" />
        <div className="h-32 rounded-[2rem] bg-secondary" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-3xl bg-secondary" />
          ))}
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <p className="text-xl font-black text-foreground">Üye Bulunamadı</p>
        <Button onClick={() => router.back()} className="rounded-xl font-bold">
          <ArrowLeft className="mr-2 h-4 w-4" /> Geri Dön
        </Button>
      </div>
    );
  }

  const xpForNextLevel = 1000;
  const currentLevelXp = (member.xp || 0) % xpForNextLevel;
  const levelInfo = getLevelInfo(member.totalStarsEarned ?? member.starBalance ?? 0);
  const isOwnProfile = user?.uid === member.id;

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      <PageHeader title={`${member.name}`}>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => router.back()}
            className="rounded-xl border border-white/20 bg-white/15 font-bold text-white backdrop-blur-md hover:bg-white/25 hover:text-white"
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Geri Dön
          </Button>
          {isOwnProfile && (
            <Link href="/settings">
              <Button
                variant="secondary"
                size="sm"
                className="rounded-xl border border-white/20 bg-white/15 font-bold text-white backdrop-blur-md hover:bg-white/25 hover:text-white"
              >
                <Settings className="mr-1.5 h-4 w-4" /> Ayarlar
              </Button>
            </Link>
          )}
        </div>
      </PageHeader>

      {/* Üye Özet Kartı */}
      <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl font-black text-white shadow-md shrink-0"
            style={{ backgroundColor: member.color || "#4f46e5" }}
          >
            {member.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-grow w-full text-center sm:text-left space-y-3">
            <div>
              <h2 className="text-2xl font-black text-foreground">{member.name}</h2>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25">
                  {member.role}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/25">
                  {levelInfo.emoji} {levelInfo.label}
                </span>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center text-xs font-bold mb-1.5 text-muted-foreground">
                <span>Seviye {member.level || 1}</span>
                <span>{currentLevelXp} / {xpForNextLevel} XP</span>
                <span>Seviye {(member.level || 1) + 1}</span>
              </div>
              <Progress value={(currentLevelXp / xpForNextLevel) * 100} className="h-2.5 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      {/* İstatistik Kartları */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: "Toplam XP", value: (member.xp || 0).toLocaleString(), icon: Sparkles, color: "text-indigo-500" },
          { label: "Seviye", value: member.level || 1, icon: Crown, color: "text-amber-500" },
          { label: "Biten Görev", value: member.completedTasks || 0, icon: CheckSquare, color: "text-emerald-500" },
          { label: "Seri", value: `${member.streak || 0} gün`, icon: Flame, color: "text-orange-500" },
          { label: "Yıldız Bakiyesi", value: `${member.starBalance || 0} ⭐`, icon: Star, color: "text-yellow-500" },
          { label: "Büyük Ödül", value: `${member.totalBigRewardsEarned || 0} 🏆`, icon: Trophy, color: "text-pink-500" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-3xl border border-border bg-card p-4 shadow-sm flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground">{stat.label}</span>
              <stat.icon className={cn("h-4 w-4", stat.color)} />
            </div>
            <p className="text-xl font-black text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Görevler & Ödül Kısayolu */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-foreground">Görevleri</h3>
            <Link href="/tasks" className="text-xs font-bold text-primary hover:underline">
              Görevlere Git →
            </Link>
          </div>
          <Tabs defaultValue="todo">
            <TabsList className="grid w-full grid-cols-2 rounded-2xl">
              <TabsTrigger value="todo" className="rounded-xl font-bold">
                Yapılacaklar ({todoTasks.length})
              </TabsTrigger>
              <TabsTrigger value="completed" className="rounded-xl font-bold">
                Tamamlananlar ({completedTasks.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="todo" className="mt-4 space-y-2.5">
              {todoTasks.length > 0 ? (
                todoTasks.map((task) => (
                  <TaskItem key={task.id} task={task} assignee={member} onEdit={() => {}} />
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground font-medium">
                  Bekleyen görev yok.
                </div>
              )}
            </TabsContent>
            <TabsContent value="completed" className="mt-4 space-y-2.5">
              {completedTasks.length > 0 ? (
                completedTasks.map((task) => (
                  <TaskItem key={task.id} task={task} assignee={member} onEdit={() => {}} />
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground font-medium">
                  Henüz tamamlanan görev yok.
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Rozetler */}
        <div className="lg:col-span-5 rounded-[2rem] border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-foreground">Rozetler</h3>
              <p className="text-xs text-muted-foreground">Kazanılan ve hedeflenen başarılar</p>
            </div>
            <Link href="/rewards" className="text-xs font-bold text-primary hover:underline">
              Ödül Panosu →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
            {Object.entries(badgeDefinitions).map(([emoji, def]) => {
              const isEarned = member.badges?.includes(emoji);
              return (
                <div
                  key={emoji}
                  className={cn(
                    "rounded-2xl border p-3 text-center transition-all",
                    isEarned
                      ? "bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/25"
                      : "bg-secondary/50 border-border opacity-55 grayscale"
                  )}
                >
                  <div className="text-3xl mb-1.5">{emoji}</div>
                  <h4 className="text-xs font-black text-foreground">{def.name}</h4>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{def.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
