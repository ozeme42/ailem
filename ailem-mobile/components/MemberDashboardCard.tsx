import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Image, Alert, Platform, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { format, isToday, subDays } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  Flame,
  BrainCircuit,
  PlaySquare,
  BookOpen,
  ListChecks,
  Heart,
  Check,
  Plus,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Star,
} from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import {
  FamilyMember,
  Task,
  UserLibrary,
  MemorizationProgress,
  MemorizationItem,
  Book as BookType,
  PrayerProgress,
  Video,
} from '../lib/data';
import {
  updateTask,
  updateHabitCompletion,
  updatePrayerProgress,
  updateFamilyMemberInFamily,
} from '../lib/dataService';

interface MemberDashboardCardProps {
  member: FamilyMember;
  tasks: Task[];
  userLibraries: UserLibrary[];
  books: BookType[];
  videos: Video[];
  memorizationItems: MemorizationItem[];
  memorizationProgress: MemorizationProgress[];
  prayerProgress: PrayerProgress[];
  isDark: boolean;
  onNavigate: (route: string, params?: any) => void;
}

type ModuleKey = 'prayer' | 'habits' | 'memorization' | 'videos' | 'reading';

interface DashboardModule {
  key: ModuleKey;
  label: string;
  meta: string;
  colors: [string, string];
  tint: string;
  icon: React.ReactNode;
}

function MemberDashboardCard({
  member,
  tasks,
  userLibraries,
  books,
  videos,
  memorizationItems,
  memorizationProgress,
  prayerProgress,
  isDark,
  onNavigate,
}: MemberDashboardCardProps) {
  const { familyId } = useAuth();
  const [openModule, setOpenModule] = useState<ModuleKey | null>(null);

  useEffect(() => {
    setOpenModule(null);
  }, [member.id]);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  // ── Tema token'ları ──
  const bgCard = isDark ? '#131a2a' : '#ffffff';
  const bgSubtle = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.026)';
  const textMain = isDark ? '#f8fafc' : '#0f172a';
  const textSub = isDark ? '#cbd5e1' : '#475569';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.08)' : '#e5e8f0';
  const divider = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const trackBg = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)';

  const softShadow = (color: string, oD = 0.22, oL = 0.07) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: isDark ? oD : oL,
    shadowRadius: 12,
    elevation: 3,
  });

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const {
    habits,
    taskList,
    doneTodayCount,
    readingBooks,
    pendingVideos,
    pendingMemorization,
    todaysPrayers,
  } = useMemo(() => {
    const today = new Date();
    const key = format(today, 'yyyy-MM-dd');
    const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
    const doneToday = (t: Task) =>
      t.isRecurring ? (t.completedDates || []).includes(key) : !!t.completed;

    const sortedTasks = [...memberTasks].sort(
      (a, b) => Number(doneToday(a)) - Number(doneToday(b))
    );
    const memberHabits = memberTasks.filter((t) => t.isRecurring);
    const doneCount = memberTasks.filter(doneToday).length;

    const memberLib = userLibraries.find((l) => l.memberId === member.id);
    const reading = (memberLib?.books || [])
      .filter((b) => b.status === 'reading')
      .map((b) => {
        const detail = books.find((bk) => bk.id === b.bookId);
        return detail ? { ...detail, progress: b.progress || 0 } : null;
      })
      .filter(Boolean) as (BookType & { progress: number })[];

    const pendingVids = videos.filter(
      (v) => v.assigneeId === member.id && (v.completedVideos || 0) < v.totalVideos
    );

    const memProg = memorizationProgress.filter(
      (p) => p.memberId === member.id && !p.completed
    );
    const pendingMem = Array.from(new Set(memProg.map((p) => p.itemId)))
      .map((id) => memorizationItems.find((i) => i.id === id))
      .filter(Boolean) as MemorizationItem[];

    const pData = prayerProgress.find((p) => p.memberId === member.id);
    const todaysCompletions = pData?.completions?.[key] || [];
    const prayerTimes = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
    const prayers = prayerTimes.map((p) => ({
      name: p,
      completed: todaysCompletions.includes(p),
    }));

    return {
      habits: memberHabits,
      taskList: sortedTasks,
      doneTodayCount: doneCount,
      readingBooks: reading,
      pendingVideos: pendingVids,
      pendingMemorization: pendingMem,
      todaysPrayers: prayers,
    };
  }, [member.id, tasks, userLibraries, books, videos, memorizationItems, memorizationProgress, prayerProgress]);

  const lastSevenDays = useMemo(
    () => Array.from({ length: 7 }).map((_, i) => subDays(new Date(), i)).reverse(),
    []
  );

  // ── Görev / alışkanlık tamamlama ──
  const handleTaskToggle = async (task: Task) => {
    const wasCompleted = task.isRecurring
      ? (task.completedDates || []).includes(todayKey)
      : !!task.completed;
    try {
      if (task.isRecurring) {
        await updateHabitCompletion(task.id, new Date(), !wasCompleted);
      } else {
        await updateTask(task.id, { completed: !wasCompleted });
        if (!wasCompleted && familyId) {
          const xp = task.points || 0;
          if (xp > 0) {
            await updateFamilyMemberInFamily(familyId, member.id, {
              xp: (member.xp || 0) + xp,
            });
          }
        }
      }
    } catch (e) {
      notify('Hata', 'Görev güncellenemedi');
    }
  };

  const handleHabitCompletion = async (habitId: string, day: Date) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;
    const isCompleted = (habit.completedDates || []).includes(format(day, 'yyyy-MM-dd'));
    try {
      await updateHabitCompletion(habit.id, day, !isCompleted);
    } catch (e) {}
  };

  const handlePrayerCompletion = async (prayerName: string) => {
    if (!familyId) return;
    const pData = prayerProgress.find((p) => p.memberId === member.id);
    const current = pData?.completions || {};
    const todays = current[todayKey] || [];
    const isCompleted = todays.includes(prayerName);
    const newTodays = isCompleted
      ? todays.filter((p: string) => p !== prayerName)
      : [...todays, prayerName];
    try {
      await updatePrayerProgress(member.id, { ...current, [todayKey]: newTodays });
      if (!isCompleted) {
        await updateFamilyMemberInFamily(familyId, member.id, {
          xp: (member.xp || 0) + 5,
        });
      }
    } catch (e) {
      notify('Hata', 'Namaz kaydedilemedi');
    }
  };

  const taskProgressPct =
    taskList.length > 0 ? Math.round((doneTodayCount / taskList.length) * 100) : 0;
  const pendingPrayers = todaysPrayers.filter((p) => !p.completed).length;
  const isEmpty =
    taskList.length === 0 &&
    readingBooks.length === 0 &&
    pendingVideos.length === 0 &&
    pendingMemorization.length === 0 &&
    pendingPrayers === 0;

  const cardHead = (
    icon: React.ReactNode,
    colors: [string, string],
    title: string,
    sub: string,
    right?: React.ReactNode
  ) => (
    <View style={styles.cardHead}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.iconTile}
      >
        {icon}
      </LinearGradient>
      <View style={{ flex: 1 }}>
        <Text style={[styles.cardTitle, { color: textMain }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.cardSub, { color: textMuted }]} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {right}
    </View>
  );

  const panelHead = (
    icon: React.ReactNode,
    colors: [string, string],
    title: string,
    sub: string,
    right?: React.ReactNode
  ) => (
    <View style={styles.panelHead}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.panelIconTile}
      >
        {icon}
      </LinearGradient>
      <View style={{ flex: 1 }}>
        <Text style={[styles.panelTitle, { color: textMain }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.panelSub, { color: textMuted }]} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {right}
    </View>
  );

  const panelAction = (label: string, route: string) => (
    <TouchableOpacity
      onPress={() => onNavigate(route)}
      activeOpacity={0.82}
      style={[styles.panelAction, { backgroundColor: bgCard, borderColor: border }]}
    >
      <Text style={[styles.panelActionText, { color: textSub }]}>{label}</Text>
      <ChevronRight size={11} color={textMuted} />
    </TouchableOpacity>
  );

  if (isEmpty) {
    return (
      <View
        style={[
          styles.emptyState,
          { backgroundColor: bgCard, borderColor: border },
          softShadow('#6366f1', 0.2, 0.07),
        ]}
      >
        <LinearGradient
          colors={['#6366f1', '#a855f7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.emptyIconTile}
        >
          <Sparkles size={22} color="#ffffff" />
        </LinearGradient>
        <Text style={[styles.emptyTitle, { color: textMain }]}>Harika!</Text>
        <Text style={[styles.emptyText, { color: textMuted }]}>
          Tüm görevler tamamlandı. Yeni bir hedef eklemek için görevler sayfasına göz at.
        </Text>
      </View>
    );
  }

  // ── Kompakt modül listesi ──
  const modules: DashboardModule[] = [];
  if (member.role?.includes('Çocuk') && pendingPrayers > 0) {
    modules.push({
      key: 'prayer',
      label: 'Namaz Takibi',
      meta: `${pendingPrayers} vakit kaldı`,
      colors: ['#2dd4bf', '#0d9488'],
      tint: '#0d9488',
      icon: <Heart size={14} color="#ffffff" />,
    });
  }
  if (habits.length > 0) {
    modules.push({
      key: 'habits',
      label: 'Alışkanlık Zinciri',
      meta: `${habits.length} alışkanlık`,
      colors: ['#fb923c', '#ea580c'],
      tint: '#ea580c',
      icon: <Flame size={14} color="#ffffff" />,
    });
  }
  if (pendingMemorization.length > 0) {
    modules.push({
      key: 'memorization',
      label: 'Ezberler',
      meta: `${pendingMemorization.length} içerik`,
      colors: ['#a78bfa', '#7c3aed'],
      tint: '#7c3aed',
      icon: <BrainCircuit size={14} color="#ffffff" />,
    });
  }
  if (pendingVideos.length > 0) {
    modules.push({
      key: 'videos',
      label: 'Video Dersler',
      meta: `${pendingVideos.length} video`,
      colors: ['#fb7185', '#e11d48'],
      tint: '#e11d48',
      icon: <PlaySquare size={14} color="#ffffff" />,
    });
  }
  if (readingBooks.length > 0) {
    modules.push({
      key: 'reading',
      label: 'Okuma Köşesi',
      meta: `${readingBooks.length} kitap`,
      colors: ['#fbbf24', '#ea580c'],
      tint: '#d97706',
      icon: <BookOpen size={14} color="#ffffff" />,
    });
  }
  const activeModule = modules.find((m) => m.key === openModule);

  const renderModuleDetail = (key: ModuleKey) => {
    if (key === 'prayer') {
      return (
        <View style={[styles.modulePanel, { backgroundColor: bgSubtle, borderColor: border }]}>
          {panelHead(
            <Heart size={14} color="#ffffff" />,
            ['#2dd4bf', '#0d9488'],
            'Namaz Takibi',
            `${todaysPrayers.length - pendingPrayers}/${todaysPrayers.length} vakit tamamlandı`,
            <View
              style={[
                styles.softPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(20,184,166,0.16)'
                    : 'rgba(20,184,166,0.09)',
                },
              ]}
            >
              <Text style={[styles.softPillText, { color: '#0d9488' }]}>
                {pendingPrayers} kaldı
              </Text>
            </View>
          )}
          <View style={styles.prayerGrid}>
            {todaysPrayers.map((p) => (
              <TouchableOpacity
                key={p.name}
                onPress={() => void handlePrayerCompletion(p.name)}
                activeOpacity={0.8}
                style={styles.prayerItem}
              >
                {p.completed ? (
                  <LinearGradient
                    colors={['#2dd4bf', '#0d9488']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.prayerCircle}
                  >
                    <Check size={15} color="#ffffff" strokeWidth={3} />
                  </LinearGradient>
                ) : (
                  <View
                    style={[
                      styles.prayerCircle,
                      {
                        backgroundColor: isDark
                          ? 'rgba(20,184,166,0.12)'
                          : 'rgba(20,184,166,0.07)',
                        borderWidth: 1,
                        borderColor: isDark
                          ? 'rgba(45,212,191,0.24)'
                          : 'rgba(20,184,166,0.2)',
                      },
                    ]}
                  >
                    <Heart size={14} color="#14b8a6" opacity={0.7} />
                  </View>
                )}
                <Text
                  style={[
                    styles.prayerLabel,
                    { color: p.completed ? '#0d9488' : textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      );
    }

    if (key === 'habits') {
      return (
        <View style={[styles.modulePanel, { backgroundColor: bgSubtle, borderColor: border }]}>
          {panelHead(
            <Flame size={14} color="#ffffff" />,
            ['#fb923c', '#ea580c'],
            'Alışkanlık Zinciri',
            'Son 7 günün işaretleri',
            <View
              style={[
                styles.softPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(249,115,22,0.16)'
                    : 'rgba(249,115,22,0.09)',
                },
              ]}
            >
              <Text style={[styles.softPillText, { color: '#ea580c' }]}>
                {habits.length} alışkanlık
              </Text>
            </View>
          )}
          <View style={{ gap: 7 }}>
            {habits.map((habit) => (
              <View
                key={habit.id}
                style={[
                  styles.habitRow,
                  { backgroundColor: bgCard, borderColor: border },
                ]}
              >
                <View style={styles.habitTop}>
                  <Text
                    style={[styles.habitTitle, { color: textMain }]}
                    numberOfLines={1}
                  >
                    {habit.title}
                  </Text>
                  {habit.points ? (
                    <View style={styles.taskPoints}>
                      <Star size={9} color="#f59e0b" fill="#f59e0b" />
                      <Text style={styles.taskPointsText}>+{habit.points} XP</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.habitDaysRow}>
                  {lastSevenDays.map((day) => {
                    const completed = (habit.completedDates || []).includes(
                      format(day, 'yyyy-MM-dd')
                    );
                    const isT = isToday(day);
                    return (
                      <TouchableOpacity
                        key={day.toISOString()}
                        onPress={() => void handleHabitCompletion(habit.id, day)}
                        activeOpacity={0.8}
                        style={styles.habitDayCol}
                      >
                        {completed ? (
                          <LinearGradient
                            colors={['#fb923c', '#ea580c']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.habitDayCircle}
                          >
                            <Check size={13} color="#ffffff" strokeWidth={3} />
                          </LinearGradient>
                        ) : (
                          <View
                            style={[
                              styles.habitDayCircle,
                              {
                                backgroundColor: isDark
                                  ? 'rgba(255,255,255,0.04)'
                                  : '#fff7ed',
                                borderWidth: isT ? 2 : 1,
                                borderColor: isT
                                  ? '#fb923c'
                                  : isDark
                                  ? 'rgba(255,255,255,0.09)'
                                  : '#fed7aa',
                              },
                            ]}
                          />
                        )}
                        <Text
                          style={[
                            styles.habitDayLabel,
                            { color: isT ? '#ea580c' : textMuted },
                          ]}
                        >
                          {format(day, 'EEEEEE', { locale: tr }).slice(0, 1).toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        </View>
      );
    }

    if (key === 'memorization') {
      return (
        <View style={[styles.modulePanel, { backgroundColor: bgSubtle, borderColor: border }]}>
          {panelHead(
            <BrainCircuit size={14} color="#ffffff" />,
            ['#a78bfa', '#7c3aed'],
            'Ezberler',
            `${pendingMemorization.length} içerik çalışılmayı bekliyor`,
            panelAction('Aç', '/memorization')
          )}
          <View style={styles.memGrid}>
            {pendingMemorization.slice(0, 4).map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => onNavigate('/memorization')}
                activeOpacity={0.85}
                style={[
                  styles.memCard,
                  {
                    backgroundColor: isDark
                      ? 'rgba(139,92,246,0.1)'
                      : 'rgba(237,233,254,0.72)',
                    borderColor: isDark
                      ? 'rgba(139,92,246,0.22)'
                      : 'rgba(139,92,246,0.18)',
                  },
                ]}
              >
                <View
                  style={[
                    styles.memIcon,
                    {
                      backgroundColor: isDark
                        ? 'rgba(139,92,246,0.2)'
                        : '#ede9fe',
                    },
                  ]}
                >
                  <BookOpen size={14} color="#7c3aed" />
                </View>
                <Text
                  style={[styles.memTitle, { color: textMain }]}
                  numberOfLines={2}
                >
                  {item.title}
                </Text>
                <View style={styles.memBadge}>
                  <Text style={styles.memBadgeText}>ÇALIŞILIYOR</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
          {pendingMemorization.length > 4 ? (
            <TouchableOpacity
              onPress={() => onNavigate('/memorization')}
              activeOpacity={0.82}
              style={[styles.panelMoreBtn, { borderTopColor: divider }]}
            >
              <Text style={[styles.panelMoreText, { color: '#7c3aed' }]}>
                {pendingMemorization.length - 4} içerik daha · Tümünü gör
              </Text>
              <ChevronRight size={12} color="#7c3aed" />
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }

    if (key === 'videos') {
      return (
        <View style={[styles.modulePanel, { backgroundColor: bgSubtle, borderColor: border }]}>
          {panelHead(
            <PlaySquare size={14} color="#ffffff" />,
            ['#fb7185', '#e11d48'],
            'Video Dersler',
            `${pendingVideos.length} video devam ediyor`,
            panelAction('Tümü', '/videos')
          )}
          <View style={{ gap: 7 }}>
            {pendingVideos.slice(0, 2).map((v) => {
              const pct =
                v.totalVideos > 0
                  ? Math.min(100, ((v.completedVideos || 0) / v.totalVideos) * 100)
                  : 0;
              return (
                <TouchableOpacity
                  key={v.id}
                  onPress={() => onNavigate('/videos')}
                  activeOpacity={0.86}
                  style={[
                    styles.mediaRow,
                    { backgroundColor: bgCard, borderColor: border },
                  ]}
                >
                  <LinearGradient
                    colors={['#fb7185', '#e11d48']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.mediaIcon}
                  >
                    <PlaySquare size={15} color="#ffffff" />
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.mediaTitle, { color: textMain }]}
                      numberOfLines={1}
                    >
                      {v.title}
                    </Text>
                    <View style={styles.mediaMetaRow}>
                      <Text style={[styles.mediaMeta, { color: textMuted }]}>
                        {v.completedVideos || 0} / {v.totalVideos} izlendi
                      </Text>
                      <Text style={[styles.mediaPct, { color: '#e11d48' }]}>
                        %{Math.round(pct)}
                      </Text>
                    </View>
                    <View style={[styles.mediaTrack, { backgroundColor: trackBg }]}>
                      <LinearGradient
                        colors={['#fb7185', '#e11d48']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[styles.mediaFill, { width: `${pct}%` as any }]}
                      />
                    </View>
                  </View>
                  <ChevronRight size={14} color={textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>
          {pendingVideos.length > 2 ? (
            <TouchableOpacity
              onPress={() => onNavigate('/videos')}
              activeOpacity={0.82}
              style={[styles.panelMoreBtn, { borderTopColor: divider }]}
            >
              <Text style={[styles.panelMoreText, { color: '#e11d48' }]}>
                {pendingVideos.length - 2} video daha · Tümünü gör
              </Text>
              <ChevronRight size={12} color="#e11d48" />
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }

    return (
      <View style={[styles.modulePanel, { backgroundColor: bgSubtle, borderColor: border }]}>
        {panelHead(
          <BookOpen size={14} color="#ffffff" />,
          ['#fbbf24', '#ea580c'],
          'Okuma Köşesi',
          `${readingBooks.length} kitap okunuyor`,
          panelAction('Kütüphane', '/library')
        )}
        <View style={{ gap: 7 }}>
          {readingBooks.slice(0, 2).map((b) => (
            <TouchableOpacity
              key={b.id}
              onPress={() => onNavigate('/library')}
              activeOpacity={0.86}
              style={[
                styles.bookRow,
                { backgroundColor: bgCard, borderColor: border },
              ]}
            >
              <View
                style={[
                  styles.bookCover,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#fef3c7',
                  },
                ]}
              >
                {b.image ? (
                  <Image source={{ uri: b.image }} style={styles.bookCoverImg} />
                ) : (
                  <BookOpen size={16} color="#f59e0b" opacity={0.6} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.bookTitle, { color: textMain }]}
                  numberOfLines={1}
                >
                  {b.title}
                </Text>
                <Text
                  style={[styles.bookAuthor, { color: textMuted }]}
                  numberOfLines={1}
                >
                  {b.author || 'Yazar belirtilmemiş'}
                </Text>
                <View style={styles.bookProgressMeta}>
                  <Text style={[styles.bookPct, { color: '#d97706' }]}>
                    %{b.progress}
                  </Text>
                  <Text style={[styles.bookPages, { color: textMuted }]}>
                    {Math.round((b.progress / 100) * (b.pageCount || 0))} /{' '}
                    {b.pageCount || 0} sf
                  </Text>
                </View>
                <View style={[styles.bookTrack, { backgroundColor: trackBg }]}>
                  <LinearGradient
                    colors={['#fbbf24', '#f97316']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.bookFill,
                      { width: `${Math.min(100, b.progress)}%` as any },
                    ]}
                  />
                </View>
              </View>
              <ChevronRight size={14} color={textMuted} />
            </TouchableOpacity>
          ))}
        </View>
        {readingBooks.length > 2 ? (
          <TouchableOpacity
            onPress={() => onNavigate('/library')}
            activeOpacity={0.82}
            style={[styles.panelMoreBtn, { borderTopColor: divider }]}
          >
            <Text style={[styles.panelMoreText, { color: '#d97706' }]}>
              {readingBooks.length - 2} kitap daha · Kütüphane
            </Text>
            <ChevronRight size={12} color="#d97706" />
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  return (
    <View style={{ gap: 9 }}>
      {/* 1. BUGÜNÜN GÖREVLERİ (kompakt) */}
      <View
        style={[
          styles.card,
          { backgroundColor: bgCard, borderColor: border },
          softShadow('#6366f1', 0.22, 0.08),
        ]}
      >
        {cardHead(
          <ListChecks size={16} color="#ffffff" />,
          ['#6366f1', '#c026d3'],
          'Bugünün Görevleri',
          taskList.length > 0
            ? `${doneTodayCount}/${taskList.length} tamamlandı · ${member.name.split(' ')[0]}`
            : `${member.name.split(' ')[0]} için bugün görev yok`,
          <TouchableOpacity
            onPress={() => onNavigate('/tasks')}
            activeOpacity={0.82}
            style={[
              styles.headerAction,
              { backgroundColor: bgSubtle, borderColor: border },
            ]}
          >
            <Text style={[styles.headerActionText, { color: textSub }]}>Tümü</Text>
            <ChevronRight size={12} color={textMuted} />
          </TouchableOpacity>
        )}

        {taskList.length > 0 ? (
          <>
            <View style={styles.progressRow}>
              <View style={[styles.progressTrack, { backgroundColor: trackBg }]}>
                <LinearGradient
                  colors={['#22d3ee', '#6366f1', '#d946ef']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[
                    styles.progressFill,
                    { width: `${Math.max(4, taskProgressPct)}%` as any },
                  ]}
                />
              </View>
              <Text style={[styles.progressLabel, { color: textMuted }]}>
                %{taskProgressPct}
              </Text>
            </View>

            <View style={{ marginTop: 5 }}>
              {taskList.slice(0, 4).map((t, idx) => {
                const done = t.isRecurring
                  ? (t.completedDates || []).includes(todayKey)
                  : !!t.completed;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => void handleTaskToggle(t)}
                    activeOpacity={0.78}
                    style={[
                      styles.taskRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: divider },
                    ]}
                  >
                    {done ? (
                      <LinearGradient
                        colors={['#34d399', '#059669']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.taskCheck}
                      >
                        <Check size={12} color="#ffffff" strokeWidth={3} />
                      </LinearGradient>
                    ) : (
                      <View
                        style={[
                          styles.taskCheck,
                          {
                            backgroundColor: 'transparent',
                            borderWidth: 2,
                            borderColor: isDark
                              ? 'rgba(255,255,255,0.22)'
                              : 'rgba(15,23,42,0.16)',
                          },
                        ]}
                      />
                    )}
                    <View style={{ flex: 1 }}>
                      <View style={styles.taskTitleRow}>
                        <Text
                          style={[
                            styles.taskTitle,
                            {
                              color: done ? textMuted : textMain,
                              textDecorationLine: done ? 'line-through' : 'none',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {t.title}
                        </Text>
                        {t.points ? (
                          <View style={styles.taskPoints}>
                            <Star size={9} color="#f59e0b" fill="#f59e0b" />
                            <Text style={styles.taskPointsText}>+{t.points} XP</Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.taskMetaRow}>
                        <View
                          style={[
                            styles.taskTag,
                            {
                              backgroundColor: t.isRecurring
                                ? isDark
                                  ? 'rgba(249,115,22,0.16)'
                                  : 'rgba(249,115,22,0.09)'
                                : isDark
                                ? 'rgba(99,102,241,0.18)'
                                : 'rgba(99,102,241,0.09)',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.taskTagText,
                              { color: t.isRecurring ? '#f97316' : '#6366f1' },
                            ]}
                          >
                            {t.isRecurring ? 'Alışkanlık' : t.category || 'Görev'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
              {taskList.length > 4 ? (
                <TouchableOpacity
                  onPress={() => onNavigate('/tasks')}
                  activeOpacity={0.82}
                  style={[styles.taskMoreBtn, { borderTopColor: divider }]}
                >
                  <Text style={styles.taskMoreText}>
                    {taskList.length - 4} görev daha · Tümünü gör
                  </Text>
                  <ChevronRight size={12} color="#6366f1" />
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        ) : (
          <View
            style={[
              styles.taskEmptyCompact,
              {
                backgroundColor: bgSubtle,
                borderColor: isDark
                  ? 'rgba(255,255,255,0.1)'
                  : 'rgba(99,102,241,0.16)',
              },
            ]}
          >
            <View
              style={[
                styles.taskEmptyIconWrap,
                {
                  backgroundColor: isDark
                    ? 'rgba(99,102,241,0.16)'
                    : 'rgba(99,102,241,0.09)',
                },
              ]}
            >
              <ListChecks size={16} color="#6366f1" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.taskEmptyTitle, { color: textMain }]}>
                Bugün için görev yok
              </Text>
              <Text style={[styles.taskEmptyText, { color: textMuted }]}>
                {member.name.split(' ')[0]} için yeni bir görev ekleyerek günü planla.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => onNavigate('/tasks')}
              activeOpacity={0.86}
            >
              <LinearGradient
                colors={['#6366f1', '#a855f7']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.taskEmptyCta}
              >
                <Plus size={12} color="#ffffff" />
                <Text style={styles.taskEmptyCtaText}>Görev Ekle</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* 2. DİĞER MODÜLLER (kompakt ızgara + açılır detay) */}
      {modules.length > 0 ? (
        <View
          style={[
            styles.modulesCard,
            { backgroundColor: bgCard, borderColor: border },
            softShadow('#7c3aed', 0.18, 0.06),
          ]}
        >
          <View style={styles.modulesHead}>
            <View style={styles.modulesTitleRow}>
              <Sparkles size={13} color="#7c3aed" />
              <Text style={[styles.modulesTitle, { color: textMain }]}>
                Diğer Modüller
              </Text>
            </View>
            <Text style={[styles.modulesSub, { color: textMuted }]}>
              {modules.length} başlık · dokun ve aç
            </Text>
          </View>
          <View style={styles.moduleGrid}>
            {modules.map((m) => {
              const active = openModule === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  onPress={() => setOpenModule(active ? null : m.key)}
                  activeOpacity={0.85}
                  style={[
                    styles.moduleTile,
                    {
                      backgroundColor: active
                        ? isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(99,102,241,0.06)'
                        : bgSubtle,
                      borderColor: active ? m.tint : border,
                    },
                  ]}
                >
                  <LinearGradient
                    colors={m.colors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.moduleIcon}
                  >
                    {m.icon}
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.moduleTileTitle, { color: textMain }]}
                      numberOfLines={1}
                    >
                      {m.label}
                    </Text>
                    <Text
                      style={[
                        styles.moduleTileMeta,
                        { color: active ? m.tint : textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {m.meta}
                    </Text>
                  </View>
                  {active ? (
                    <ChevronDown size={13} color={m.tint} />
                  ) : (
                    <ChevronRight size={13} color={textMuted} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
          {activeModule ? renderModuleDetail(activeModule.key) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // ── Kompakt kart iskeleti ──
  card: { borderRadius: 22, borderWidth: 1, padding: 12 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 10,
  },
  iconTile: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 14, fontWeight: '900', letterSpacing: -0.25 },
  cardSub: { fontSize: 9.5, fontWeight: '700', marginTop: 1 },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingLeft: 8,
    paddingRight: 5,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  headerActionText: { fontSize: 9.5, fontWeight: '800' },
  softPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  softPillText: { fontSize: 8.5, fontWeight: '900' },

  // ── Görev ilerlemesi ──
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  progressTrack: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressLabel: {
    fontSize: 9,
    fontWeight: '900',
    width: 28,
    textAlign: 'right',
  },

  // ── Görev satırları ──
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 7.5,
  },
  taskCheck: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  taskTitle: { fontSize: 12.5, fontWeight: '800', letterSpacing: -0.1, flex: 1 },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  taskTag: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 5 },
  taskTagText: { fontSize: 8.5, fontWeight: '800' },
  taskPoints: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
    backgroundColor: 'rgba(245,158,11,0.12)',
  },
  taskPointsText: { color: '#d97706', fontSize: 8.5, fontWeight: '900' },
  taskMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderTopWidth: 1,
    paddingTop: 9,
    marginTop: 2,
  },
  taskMoreText: { color: '#6366f1', fontSize: 10.5, fontWeight: '900' },

  // ── Görev boş durumu ──
  taskEmptyCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 10,
  },
  taskEmptyIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskEmptyTitle: { fontSize: 12, fontWeight: '900' },
  taskEmptyText: { fontSize: 9.5, fontWeight: '600', marginTop: 2, lineHeight: 13 },
  taskEmptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
  },
  taskEmptyCtaText: { color: '#ffffff', fontSize: 9.5, fontWeight: '900' },

  // ── Modül ızgarası ──
  modulesCard: { borderRadius: 22, borderWidth: 1, padding: 12 },
  modulesHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  modulesTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modulesTitle: { fontSize: 12.5, fontWeight: '900' },
  modulesSub: { fontSize: 9, fontWeight: '700' },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  moduleTile: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
  },
  moduleIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleTileTitle: { fontSize: 10.5, fontWeight: '900' },
  moduleTileMeta: { fontSize: 8.5, fontWeight: '800', marginTop: 1 },

  // ── Açılır modül detayı ──
  modulePanel: { marginTop: 9, borderRadius: 16, borderWidth: 1, padding: 10 },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 9,
  },
  panelIconTile: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: { fontSize: 12.5, fontWeight: '900' },
  panelSub: { fontSize: 9, fontWeight: '700', marginTop: 1 },
  panelAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingLeft: 7,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  panelActionText: { fontSize: 9, fontWeight: '800' },
  panelMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 7,
  },
  panelMoreText: { fontSize: 9.5, fontWeight: '900' },

  // ── Namaz ──
  prayerGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  prayerItem: { flex: 1, alignItems: 'center', gap: 4 },
  prayerCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prayerLabel: { fontSize: 8.5, fontWeight: '800', textAlign: 'center' },

  // ── Alışkanlık ──
  habitRow: { borderRadius: 14, borderWidth: 1, padding: 9 },
  habitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 7,
  },
  habitTitle: { fontSize: 11.5, fontWeight: '800', flex: 1 },
  habitDaysRow: { flexDirection: 'row', justifyContent: 'space-between' },
  habitDayCol: { alignItems: 'center', gap: 3 },
  habitDayCircle: {
    width: 27,
    height: 27,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitDayLabel: { fontSize: 8.5, fontWeight: '800' },

  // ── Ezberler ──
  memGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  memCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 13,
    borderWidth: 1,
    padding: 9,
    alignItems: 'center',
  },
  memIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  memTitle: {
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 14,
  },
  memBadge: {
    marginTop: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(139,92,246,0.14)',
  },
  memBadgeText: {
    color: '#7c3aed',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },

  // ── Video / Medya ──
  mediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
  },
  mediaIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaTitle: { fontSize: 11.5, fontWeight: '900' },
  mediaMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
    marginBottom: 4,
  },
  mediaMeta: { fontSize: 8.5, fontWeight: '700' },
  mediaPct: { fontSize: 8.5, fontWeight: '900' },
  mediaTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  mediaFill: { height: '100%', borderRadius: 2 },

  // ── Okuma ──
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
  },
  bookCover: {
    width: 34,
    height: 46,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookCoverImg: { width: '100%', height: '100%' },
  bookTitle: { fontSize: 11.5, fontWeight: '900' },
  bookAuthor: { fontSize: 8.5, fontWeight: '600', marginTop: 1 },
  bookProgressMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 3,
  },
  bookPct: { fontSize: 8.5, fontWeight: '900' },
  bookPages: { fontSize: 8.5, fontWeight: '800' },
  bookTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  bookFill: { height: '100%', borderRadius: 2 },

  // ── Boş durum ──
  emptyState: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
  },
  emptyIconTile: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '900' },
  emptyText: {
    fontSize: 10.5,
    fontWeight: '600',
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 3,
  },
});

export default React.memo(MemberDashboardCard);
