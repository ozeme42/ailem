// FORCE_RELOAD_TIMESTAMP=639189397993539819
import {
  ActivityIndicator,
  Alert,
  Image,
  NativeModules,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import {
  BookCheck,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Gift,
  Heart,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Medal,
  Moon,
  PlaySquare,
  Plus,
  Settings2,
  ShoppingCart,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Target,
  Trophy,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format, parseISO, differenceInDays, isFuture, isToday, compareAsc } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useAuth } from '../../context/auth-context';
import { useAppTheme } from '../../constants/theme';
import { setThemePreference } from '../../lib/themePreference';
import {
  onTasksUpdate,
  onShoppingListsUpdate,
  onCalendarEventsUpdate,
  onBooksUpdate,
  onUserLibrariesUpdate,
  onGoalsUpdate,
  updateGoal,
  updateTask,
  updateHabitCompletion,
  onMealPlanUpdate,
  onVideosUpdate,
  onMemorizationItemsUpdate,
  onMemorizationProgressUpdate,
  onPrayerProgressUpdate,
} from '../../lib/dataService';
import {
  Task,
  Book,
  UserLibrary,
  CalendarEvent,
  Goal,
  MealPlan,
  Video,
  MemorizationItem,
  MemorizationProgress,
  PrayerProgress,
  ShoppingList,
} from '../../lib/data';
import MemberDashboardCard from '../../components/MemberDashboardCard';

// ── Gradyan ikon kutucuğu ──
const IconBox = React.memo(function IconBox({
  colors,
  icon,
  size = 40,
}: {
  colors: [string, string];
  icon: React.ReactNode;
  size?: number;
}) {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.36),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {icon}
    </LinearGradient>
  );
});

// ── Premium ilerleme halkası (SVG) ──
const ProgressRing = React.memo(function ProgressRing({
  size = 56,
  stroke = 6,
  progress,
  colors,
  trackColor,
  trackOpacity = 0.24,
  label,
  labelStyle,
}: {
  size?: number;
  stroke?: number;
  progress: number;
  colors: [string, string];
  trackColor: string;
  trackOpacity?: number;
  label?: string;
  labelStyle?: any;
}) {
  const clamped = Math.max(0, Math.min(100, progress || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (clamped / 100) * circumference;
  const gradientId = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width={size}
        height={size}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      >
        <Defs>
          <SvgLinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={colors[0]} />
            <Stop offset="100%" stopColor={colors[1]} />
          </SvgLinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeOpacity={trackOpacity}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${dash} ${Math.max(0, circumference - dash)}`}
          strokeLinecap="round"
        />
      </Svg>
      {label !== undefined ? <Text style={labelStyle}>{label}</Text> : null}
    </View>
  );
});

export default function DashboardScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
  }, []);

  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isTablet = Math.min(winWidth, winHeight) >= 600;
  const isLandscape = winWidth > winHeight;
  const isTabletLandscape = isTablet && isLandscape;
  const { user, familyId, familyName, familyMembers, loading: authLoading } = useAuth();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [shoppingLists, setShoppingLists] = useState<ShoppingList[]>([]);
  const [shoppingCount, setShoppingCount] = useState(0);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [userLibraries, setUserLibraries] = useState<UserLibrary[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [mealPlan, setMealPlan] = useState<MealPlan>({});
  const [videos, setVideos] = useState<Video[]>([]);
  const [memorizationItems, setMemorizationItems] = useState<MemorizationItem[]>([]);
  const [memorizationProgress, setMemorizationProgress] = useState<MemorizationProgress[]>([]);
  const [prayerProgress, setPrayerProgress] = useState<PrayerProgress[]>([]);
  const [activeMemberId, setActiveMemberId] = useState<string>('');
  const [pinnedReadingWidgets, setPinnedReadingWidgets] = useState<string[]>([]);
  const [isAddingReadingWidget, setIsAddingReadingWidget] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hubTab, setHubTab] = useState<'goals' | 'leaders' | 'reading'>('goals');

  const router = useRouter();
  const { colorScheme, setColorScheme } = useColorScheme();
  const { theme } = useAppTheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    if (!familyId) {
      if (!authLoading) {
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }

    let u1 = () => {},
      u2 = () => {},
      u3 = () => {},
      u4 = () => {},
      u7 = () => {},
      u8 = () => {},
      u9 = () => {},
      u10 = () => {},
      u11 = () => {},
      u12 = () => {},
      u13 = () => {};
    try {
      u1 = onTasksUpdate(setTasks, familyId);
      u2 = onShoppingListsUpdate((data) => {
        setShoppingLists(data);
        setShoppingCount(
          data.reduce((acc, l) => acc + (l.items?.filter((i) => !i.isBought).length ?? 0), 0)
        );
      }, familyId);
      u3 = onCalendarEventsUpdate(setCalendarEvents, familyId);
      u4 = onBooksUpdate(setBooks, false, familyId);
      u7 = onGoalsUpdate(setGoals, familyId);
      u8 = onMealPlanUpdate(setMealPlan, familyId);
      u10 = onVideosUpdate(setVideos, false, familyId);
      u11 = onMemorizationItemsUpdate(setMemorizationItems, familyId);
      u12 = onMemorizationProgressUpdate(setMemorizationProgress, familyId);
      u13 = onPrayerProgressUpdate(setPrayerProgress, familyId);
      u9 = onUserLibrariesUpdate(familyId, setUserLibraries);
      setLoading(false);
      setRefreshing(false);
    } catch (e) {
      setLoading(false);
      setRefreshing(false);
    }
    return () => {
      u1();
      u2();
      u3();
      u4();
      u7();
      u8();
      u9();
      u10();
      u11();
      u12();
      u13();
    };
  }, [familyId, authLoading, refreshNonce]);

  const lastWidgetHashRef = useRef('');
  const handleMemberNavigate = useCallback(
    (route: string) => {
      router.push(route as any);
    },
    [router]
  );
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Kullanıcı';
  const firstName = displayName.split(' ')[0];

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Günaydın ☀️';
    if (h < 18) return 'İyi günler 🌤️';
    return 'İyi akşamlar 🌙';
  };

  // Aile adı veritabanında yoksa, kullanıcı adının ilk harfini büyütüp "Ailesi" ekleyelim.
  const formattedName = displayName.charAt(0).toUpperCase() + displayName.slice(1);
  const displayFamilyName = familyName ? `${familyName} Ailesi` : `${formattedName} Ailesi`;
  const totalFamilyStars = useMemo(
    () => familyMembers.reduce((sum, m) => sum + (Number(m.starBalance) || 0), 0),
    [familyMembers]
  );

  useEffect(() => {
    if (familyMembers.length > 0 && !activeMemberId) {
      const child = familyMembers.find((m) => m.role?.includes('Çocuk'));
      setActiveMemberId(child ? child.id : familyMembers[0].id);
    }
  }, [familyMembers, activeMemberId]);

  useEffect(() => {
    const loadPinned = async () => {
      try {
        const saved = await AsyncStorage.getItem('@ailem_pinned_reading_widgets');
        if (saved) setPinnedReadingWidgets(JSON.parse(saved));
      } catch (e) {}
    };
    loadPinned();
  }, []);

  const addPinnedWidget = async (memberId: string) => {
    if (pinnedReadingWidgets.includes(memberId)) return;
    const next = [...pinnedReadingWidgets, memberId];
    setPinnedReadingWidgets(next);
    setIsAddingReadingWidget(false);
    AsyncStorage.setItem('@ailem_pinned_reading_widgets', JSON.stringify(next));
  };

  const removePinnedWidget = async (memberId: string) => {
    const next = pinnedReadingWidgets.filter((id) => id !== memberId);
    setPinnedReadingWidgets(next);
    AsyncStorage.setItem('@ailem_pinned_reading_widgets', JSON.stringify(next));
  };

  const activeMember = useMemo(
    () => familyMembers.find((m) => m.id === activeMemberId) || familyMembers[0],
    [familyMembers, activeMemberId]
  );

  // ── Bugünün görev hesapları (tekrarlayan alışkanlıklar bugüne göre) ──
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const isDoneToday = useCallback(
    (task: Task) =>
      task.isRecurring ? (task.completedDates || []).includes(todayKey) : !!task.completed,
    [todayKey]
  );

  const todayTasks = useMemo(() => {
    const mapped = tasks.map((t) => ({ t, done: isDoneToday(t) }));
    return [...mapped.filter((x) => !x.done), ...mapped.filter((x) => x.done)];
  }, [tasks, isDoneToday]);

  const completedTodayCount = useMemo(
    () => tasks.filter((t) => isDoneToday(t)).length,
    [tasks, isDoneToday]
  );
  const pendingTasksCount = Math.max(0, tasks.length - completedTodayCount);
  const taskProgressPct =
    tasks.length > 0 ? Math.round((completedTodayCount / tasks.length) * 100) : 0;

  const handleToggleTask = async (task: Task) => {
    try {
      if (task.isRecurring) {
        const today = new Date();
        const key = format(today, 'yyyy-MM-dd');
        await updateHabitCompletion(task.id, today, !(task.completedDates || []).includes(key));
      } else {
        await updateTask(task.id, { completed: !task.completed });
      }
    } catch {}
  };

  const handleGoalProgress = (goal: Goal) => {
    const sorted = [...(goal.sections || [])].sort((a, b) => a.order - b.order);
    const sec = sorted.find((s) => s.status !== 'completed') || sorted[sorted.length - 1];
    if (!sec) return;
    const remaining = Math.max(0, (sec.sectionTotalUnits || 0) - (sec.completedUnits || 0));
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          `"${goal.title}" — ${sec.title}\n\nTamam: +1 ilerleme ekle\nİptal: +5 / Tamamla seçenekleri`
        )
      ) {
        void saveProgress(goal, sec, 1);
        return;
      }
      if (window.confirm(`${sec.title} için +5 ilerleme eklensin mi?`)) {
        void saveProgress(goal, sec, 5);
        return;
      }
      if (remaining > 0 && window.confirm(`${sec.title} tamamlansın mı? (${remaining} kaldı)`)) {
        void saveProgress(goal, sec, remaining);
      }
      return;
    }
    Alert.alert('Hedef İlerlemesi', `"${goal.title}"`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: '+1', onPress: () => saveProgress(goal, sec, 1) },
      { text: '+5', onPress: () => saveProgress(goal, sec, 5) },
      {
        text: 'Tamamla',
        onPress: () => saveProgress(goal, sec, sec.sectionTotalUnits - (sec.completedUnits || 0)),
      },
    ]);
  };

  const saveProgress = async (goal: Goal, section: any, inc: number) => {
    const done = Math.min((section.completedUnits || 0) + inc, section.sectionTotalUnits);
    const status = done === section.sectionTotalUnits ? 'completed' : 'unlocked';
    const newSections = goal.sections.map((s) =>
      s.id === section.id ? { ...s, completedUnits: done, status } : s
    );
    try {
      await updateGoal(goal.id, { sections: newSections as any });
    } catch {}
  };

  const activeMemberTasks = useMemo(
    () => (!activeMember ? [] : tasks.filter((t) => t.assigneeId === activeMember.id)),
    [activeMember, tasks]
  );
  const activeMemberReadingBooks = useMemo(() => {
    if (!activeMember) return [];
    const lib = userLibraries.find((l) => l.memberId === activeMember.id);
    return (lib?.books || [])
      .filter((b) => b.status === 'reading')
      .map((b) => {
        const detail = books.find((bk) => bk.id === b.bookId);
        return detail ? { ...detail, progress: b.progress || 0 } : null;
      })
      .filter(Boolean) as (Book & { progress: number })[];
  }, [activeMember, userLibraries, books]);

  const upcomingEvent = useMemo(() => {
    const today = new Date();
    return (
      calendarEvents
        .map((e) => ({
          ...e,
          date: parseISO(e.startDate),
          daysLeft: differenceInDays(parseISO(e.startDate), today),
        }))
        .filter((e) => isFuture(e.date) || isToday(e.date))
        .sort((a, b) => compareAsc(a.date, b.date))[0] || null
    );
  }, [calendarEvents]);

  // ── Alışveriş özeti ──
  const shoppingSummary = useMemo(() => {
    const pending = shoppingLists.flatMap((l) =>
      (l.items || [])
        .filter((i) => !i.isBought)
        .map((i) => ({ ...i, listName: l.name, colorId: l.colorId }))
    );
    const bought = shoppingLists.reduce(
      (acc, l) =>
        acc + (l.boughtItems?.length || 0) + (l.items || []).filter((i) => i.isBought).length,
      0
    );
    const total = pending.length + bought;
    return {
      pending,
      bought,
      total,
      pct: total > 0 ? Math.round((bought / total) * 100) : 0,
    };
  }, [shoppingLists]);

  // ── Bugünün menüsü ──
  const todayMeals = useMemo(() => {
    const plan = mealPlan[format(new Date(), 'yyyy-MM-dd')];
    if (!plan) return [] as { meal: string; title: string }[];
    return (['Kahvaltı', 'Öğle Yemeği', 'Akşam Yemeği'] as const)
      .map((meal) => ({ meal, title: plan[meal]?.title || '' }))
      .filter((x) => !!x.title);
  }, [mealPlan]);

  // Native Android Widget Sync
  useEffect(() => {
    const helper = NativeModules.WidgetHelper;
    if (
      Platform.OS === 'android' &&
      helper &&
      (typeof helper.syncFamilyMembers === 'function' ||
        typeof helper.updateReadingWidgetData === 'function')
    ) {
      const activeBooks: any[] = [];
      familyMembers.forEach((member) => {
        const memberLib = userLibraries.find((l) => l.memberId === member.id);
        if (memberLib && memberLib.books) {
          memberLib.books
            .filter((b) => b.status === 'reading')
            .forEach((b) => {
              const bookInfo = books.find((bk) => bk.id === b.bookId);
              if (bookInfo) {
                const pagesRead = b.progress || 0;
                const totalPages = bookInfo.pageCount || 0;
                const percent = totalPages > 0 ? Math.round((pagesRead / totalPages) * 100) : 0;
                activeBooks.push({
                  memberId: member.id,
                  memberName: member.name,
                  bookTitle: bookInfo.title,
                  pagesRead: pagesRead,
                  totalPages: totalPages,
                  progress: percent,
                  bookImage: bookInfo.image,
                });
              }
            });
        }
      });
      const membersPayload = JSON.stringify(familyMembers.map((m) => ({ id: m.id, name: m.name })));
      const booksPayload = JSON.stringify(activeBooks.slice(0, 10));
      const combinedHash = `${membersPayload}|${booksPayload}`;
      if (combinedHash !== lastWidgetHashRef.current) {
        lastWidgetHashRef.current = combinedHash;
        if (typeof helper.syncFamilyMembers === 'function') {
          helper.syncFamilyMembers(membersPayload);
        }
        if (typeof helper.updateReadingWidgetData === 'function') {
          helper.updateReadingWidgetData(booksPayload);
        }
      }
    }
  }, [familyMembers, userLibraries, books]);

  const readingStats = useMemo(
    () =>
      familyMembers
        .map((m) => {
          const lib = userLibraries.find((l) => l.memberId === m.id);
          let pagesRead = 0;
          const finished = (lib?.books || []).filter((b) => {
            if (b.status === 'finished') {
              const d = books.find((bk) => bk.id === b.bookId);
              if (d?.pageCount) pagesRead += d.pageCount;
              return true;
            }
            return false;
          });
          return {
            memberId: m.id,
            name: m.name,
            color: m.color,
            finishedBooks: finished.length,
            pagesRead,
          };
        })
        .sort((a, b) => b.finishedBooks - a.finishedBooks),
    [familyMembers, userLibraries, books]
  );

  const latestBooks = useMemo(
    () =>
      [...books]
        .sort(
          (a, b) =>
            (b.createdAt ? new Date(b.createdAt).getTime() : 0) -
            (a.createdAt ? new Date(a.createdAt).getTime() : 0)
        )
        .slice(0, 12),
    [books]
  );

  const bookProgressMap = useMemo(() => {
    const map: Record<string, number> = {};
    userLibraries.forEach((lib) =>
      (lib.books || []).forEach((b) => {
        if (b.status === 'reading' && typeof b.progress === 'number') {
          map[b.bookId] = Math.max(map[b.bookId] || 0, b.progress);
        }
      })
    );
    return map;
  }, [userLibraries]);
  const readingCount = useMemo(() => Object.keys(bookProgressMap).length, [bookProgressMap]);

  const activeGoals = useMemo(
    () =>
      goals
        .filter((g) => g.status === 'in-progress')
        .map((goal) => {
          const sorted = [...(goal.sections || [])].sort((a, b) => a.order - b.order);
          const currentSection =
            sorted.find((s) => s.status !== 'completed') || sorted[sorted.length - 1];
          const done = (goal.sections || []).reduce((s, sec) => s + (sec.completedUnits || 0), 0);
          const totalUnits = goal.totalUnits || 0;
          const overallProgress = totalUnits > 0 ? (done / totalUnits) * 100 : 0;

          const secDone = currentSection?.completedUnits || 0;
          const secTotal = currentSection?.sectionTotalUnits || 0;
          const sectionProgress = secTotal > 0 ? (secDone / secTotal) * 100 : 0;

          return {
            ...goal,
            done,
            totalUnits,
            currentSection,
            overallProgress,
            sectionProgress,
            assignee: familyMembers.find((m) => m.id === goal.assigneeId),
          };
        }),
    [goals, familyMembers]
  );

  // ── THEME ──
  const bg = theme.bg;
  const cardBg = theme.card;
  const cardBorder = theme.cardBorder;
  const textMain = theme.textPrimary;
  const textSub = theme.textSecondary;
  const textMuted = theme.textMuted;
  const divider = theme.divider;

  const softShadow = (
    color: string,
    opacityDark = 0.24,
    opacityLight = 0.08,
    radius = 14,
    offsetY = 6
  ) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: offsetY },
    shadowOpacity: isDark ? opacityDark : opacityLight,
    shadowRadius: radius,
    elevation: 4,
  });

  if (loading || authLoading) {
    return (
      <LinearGradient
        colors={isDark ? ['#1e1b4b', '#4c1d95', '#86198f'] : ['#312e81', '#6d28d9', '#a21caf']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.loadingRoot}
      >
        <View pointerEvents="none" style={styles.loadingOrbCyan} />
        <View pointerEvents="none" style={styles.loadingOrbGold} />
        <View pointerEvents="none" style={styles.loadingOrbPink} />
        <SafeAreaView edges={['top', 'bottom']} style={styles.loadingSafe}>
          <View style={styles.loadingLogoWrap}>
            <Heart size={36} color="#ffffff" fill="#ffffff" />
          </View>
          <Text style={styles.loadingWordmark}>Ailem</Text>
          <Text style={styles.loadingTagline}>Ailenizin dijital kontrol merkezi</Text>
          <View style={styles.loadingPill}>
            <ActivityIndicator color="#ffffff" size="small" />
            <Text style={styles.loadingPillText}>Hazırlanıyor</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  // ══════════ BÖLÜM BAŞLIĞI ══════════
  const sectionHead = (
    title: string,
    sub: string,
    icon: React.ReactNode,
    colors: [string, string],
    action?: { label: string; onPress: () => void }
  ) => (
    <View style={styles.secHead}>
      <View style={styles.secHeadLeft}>
        <IconBox colors={colors} icon={icon} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.secTitle, { color: textMain }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.secSub, { color: textMuted }]} numberOfLines={1}>
            {sub}
          </Text>
        </View>
      </View>
      {action ? (
        <TouchableOpacity
          onPress={action.onPress}
          activeOpacity={0.82}
          style={[styles.secAction, { backgroundColor: cardBg, borderColor: cardBorder }]}
        >
          <Text style={[styles.secActionText, { color: textMain }]}>{action.label}</Text>
          <ChevronRight size={13} color={textMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );

  // ══════════ AURORA KAPAK (yeni kimlik) ══════════
  const renderCover = () => {
    const hour = new Date().getHours();
    const GreetingIcon = hour < 12 ? Sun : hour < 18 ? Sparkles : Moon;
    const dateLabel = format(new Date(), 'd MMMM, EEEE', { locale: tr });

    const coverPills = [
      { value: familyMembers.length, label: 'AİLE ÜYESİ' },
      { value: readingCount, label: 'OKUNAN KİTAP' },
      { value: completedTodayCount, label: 'BİTEN GÖREV' },
    ];

    return (
      <LinearGradient
        colors={['#070b1a', '#10173a', '#241354', '#3b0a45']}
        locations={[0, 0.38, 0.76, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cover}
      >
        {/* Aurora ışık kütleleri */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(34,211,238,0.5)', 'rgba(34,211,238,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.coverGlowCyan}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(232,121,249,0.48)', 'rgba(232,121,249,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.coverGlowPink}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(251,191,36,0.32)', 'rgba(251,191,36,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.coverGlowGold}
        />
        <View pointerEvents="none" style={styles.coverGridLineOne} />
        <View pointerEvents="none" style={styles.coverGridLineTwo} />

        <SafeAreaView edges={['top']} />

        <View style={styles.coverTopBar}>
          <View style={styles.coverBrand}>
            <LinearGradient
              colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0.1)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.coverLogo}
            >
              <Heart size={18} color="#ffffff" fill="#ffffff" />
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.coverBrandName}>Ailem</Text>
              <Text style={styles.coverBrandSub} numberOfLines={1}>
                {displayFamilyName}
              </Text>
            </View>
          </View>

          <View style={styles.coverActions}>
            <TouchableOpacity
              onPress={() => {
                const next = isDark ? 'light' : 'dark';
                setColorScheme(next);
                void setThemePreference(next);
              }}
              accessibilityRole="button"
              accessibilityLabel={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
              activeOpacity={0.82}
              style={styles.coverGlassBtn}
            >
              {isDark ? <Sun size={17} color="#fde68a" /> : <Moon size={17} color="#e0e7ff" />}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/profile' as any)}
              accessibilityRole="button"
              accessibilityLabel="Profilim"
              activeOpacity={0.85}
              style={styles.coverAvatarRing}
            >
              <LinearGradient
                colors={['#ffffff', '#ede9fe']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.coverAvatarInner}
              >
                <Text style={styles.coverAvatarInitial}>
                  {displayName.charAt(0).toUpperCase()}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.coverGreetingBlock}>
          <View style={styles.coverDateRow}>
            <View style={styles.coverDatePill}>
              <CalendarIcon size={12} color="#a5f3fc" />
              <Text style={styles.coverDateText}>{dateLabel}</Text>
            </View>
            {familyMembers.length > 0 ? (
              <View style={styles.coverAvatarStack}>
                {familyMembers.slice(0, 5).map((m, idx) => (
                  <View
                    key={m.id}
                    style={[
                      styles.coverMiniAvatar,
                      {
                        backgroundColor: m.color || '#6366f1',
                        marginLeft: idx === 0 ? 0 : -8,
                      },
                    ]}
                  >
                    <Text style={styles.coverMiniAvatarText}>
                      {m.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                ))}
                {familyMembers.length > 5 ? (
                  <View
                    style={[
                      styles.coverMiniAvatar,
                      { backgroundColor: 'rgba(255,255,255,0.22)', marginLeft: -8 },
                    ]}
                  >
                    <Text style={styles.coverMiniAvatarText}>+{familyMembers.length - 5}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.coverGreetingRow}>
            <View style={{ flex: 1, paddingRight: 14 }}>
              <Text style={styles.coverEyebrow}>AİLE KONTROL MERKEZİ</Text>
              <Text style={styles.coverGreeting}>{getGreeting()}</Text>
              <Text style={styles.coverFamilyName} numberOfLines={1}>
                {displayFamilyName} · hoş geldin {firstName}
              </Text>
            </View>
            <LinearGradient
              colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.06)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.coverGreetingBadge}
            >
              <GreetingIcon size={24} color="#fef3c7" />
            </LinearGradient>
          </View>
        </View>

        {/* Odak paneli */}
        <View style={styles.coverFocusPanel}>
          <View pointerEvents="none" style={styles.coverFocusSheen} />
          <TouchableOpacity
            onPress={() => router.push('/tasks' as any)}
            activeOpacity={0.86}
            style={styles.coverRingWrap}
          >
            <ProgressRing
              size={104}
              stroke={10}
              progress={taskProgressPct}
              colors={['#22d3ee', '#f472b6']}
              trackColor="rgba(255,255,255,0.18)"
              trackOpacity={1}
              label={`%${taskProgressPct}`}
              labelStyle={styles.coverRingLabel}
            />
          </TouchableOpacity>

          <View style={styles.coverFocusInfo}>
            <Text style={styles.coverFocusEyebrow}>BUGÜNÜN ODAĞI</Text>
            <Text style={styles.coverFocusTitle}>Günlük görev planı</Text>
            <Text style={styles.coverFocusSub} numberOfLines={2}>
              {tasks.length > 0
                ? `${completedTodayCount} / ${tasks.length} görev tamamlandı · ${pendingTasksCount} bekliyor`
                : 'Bugün için henüz görev eklenmedi'}
            </Text>
            <View style={styles.coverFocusMetaRow}>
              <View style={styles.coverFocusChip}>
                <Flame size={11} color="#fbbf24" />
                <Text style={styles.coverFocusChipText}>
                  {tasks.length > 0 ? `%${taskProgressPct} tamam` : 'Yeni plan'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/tasks' as any)}
                activeOpacity={0.82}
                style={styles.coverFocusCta}
              >
                <Text style={styles.coverFocusCtaText}>Görevler</Text>
                <ChevronRight size={13} color="#0f172a" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Kapak alt istatistikleri */}
        <View style={styles.coverPillsRow}>
          {coverPills.map((p) => (
            <View key={p.label} style={styles.coverPill}>
              <Text style={styles.coverPillValue}>{p.value}</Text>
              <Text style={styles.coverPillLabel} numberOfLines={1}>
                {p.label}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    );
  };

  // ══════════ AİLE NABZI (kompakt şerit) ══════════
  const renderPulse = () => {
    const pulseItems = [
      {
        key: 'tasks',
        label: 'Bekleyen',
        value: pendingTasksCount,
        icon: ListChecks,
        colors: ['#6366f1', '#8b5cf6'] as [string, string],
        route: '/tasks',
      },
      {
        key: 'stars',
        label: 'Yıldız',
        value: totalFamilyStars,
        icon: Star,
        colors: ['#fbbf24', '#f59e0b'] as [string, string],
        route: '/rewards',
      },
      {
        key: 'shopping',
        label: 'Alınacak',
        value: shoppingCount,
        icon: ShoppingCart,
        colors: ['#34d399', '#059669'] as [string, string],
        route: '/shopping',
      },
      {
        key: 'books',
        label: 'Kitap',
        value: books.length,
        icon: BookOpen,
        colors: ['#38bdf8', '#2563eb'] as [string, string],
        route: '/library',
      },
    ];

    return (
      <View style={styles.sectionBlock}>
        {sectionHead(
          'Aile Nabzı',
          'Anlık özet · dokunarak geç',
          <Sparkles size={17} color="#ffffff" />,
          ['#0ea5e9', '#6366f1']
        )}
        <View
          style={[
            styles.pulseStrip,
            { backgroundColor: cardBg, borderColor: cardBorder },
            softShadow('#4f46e5', 0.2, 0.08, 14, 6),
          ]}
        >
          {pulseItems.map((p, idx) => {
            const PIcon = p.icon;
            return (
              <TouchableOpacity
                key={p.key}
                onPress={() => router.push(p.route as any)}
                activeOpacity={0.82}
                style={[
                  styles.pulseTile,
                  idx > 0 && { borderLeftWidth: 1, borderLeftColor: divider },
                ]}
              >
                <LinearGradient
                  colors={p.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.pulseTileIcon}
                >
                  <PIcon size={14} color="#ffffff" />
                </LinearGradient>
                <Text
                  style={[styles.pulseTileValue, { color: textMain }]}
                  numberOfLines={1}
                >
                  {p.value}
                </Text>
                <Text
                  style={[styles.pulseTileLabel, { color: textMuted }]}
                  numberOfLines={1}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  // ══════════ GÜNÜN AKIŞI (zaman çizelgesi) ══════════
  const renderFlow = () => {
    const event = upcomingEvent;
    const eventCountdown = event
      ? event.daysLeft === 0
        ? 'BUGÜN'
        : event.daysLeft === 1
        ? 'YARIN'
        : `${event.daysLeft} GÜN`
      : null;

    return (
      <View style={styles.sectionBlock}>
        {sectionHead(
          'Günün Akışı',
          'Alışveriş, menü ve takvim',
          <Clock size={17} color="#ffffff" />,
          ['#0ea5e9', '#4f46e5']
        )}

        <View
          style={[
            styles.flowCard,
            { backgroundColor: cardBg, borderColor: cardBorder },
            softShadow('#0f172a', 0.24, 0.07, 16, 7),
          ]}
        >
          {/* Alışveriş */}
          <TouchableOpacity
            onPress={() => router.push('/shopping' as any)}
            activeOpacity={0.86}
            style={styles.flowRow}
          >
            <View style={styles.flowRailCol}>
              <IconBox
                colors={['#34d399', '#059669']}
                icon={<ShoppingCart size={18} color="#ffffff" />}
                size={40}
              />
              <View style={[styles.flowRailLine, { backgroundColor: divider }]} />
            </View>
            <View style={styles.flowBody}>
              <View style={styles.flowTitleRow}>
                <Text style={[styles.flowTitle, { color: textMain }]}>Alışveriş</Text>
                {shoppingSummary.total > 0 ? (
                  <Text style={[styles.flowBigStat, { color: '#10b981' }]}>
                    {shoppingCount}
                    <Text style={[styles.flowBigStatUnit, { color: textMuted }]}>
                      {' '}
                      ürün
                    </Text>
                  </Text>
                ) : (
                  <View
                    style={[
                      styles.flowChevronCircle,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(15,23,42,0.035)',
                      },
                    ]}
                  >
                    <ChevronRight size={14} color={textMuted} />
                  </View>
                )}
              </View>
              {shoppingSummary.total > 0 ? (
                <>
                  <Text style={[styles.flowSub, { color: textMuted }]} numberOfLines={1}>
                    {shoppingCount > 0
                      ? `${shoppingSummary.bought} ürün alındı · %${shoppingSummary.pct} tamamlandı`
                      : 'Tüm ürünler alındı, liste hazır'}
                  </Text>
                  <View
                    style={[
                      styles.flowTrack,
                      {
                        backgroundColor: isDark
                          ? 'rgba(16,185,129,0.15)'
                          : 'rgba(16,185,129,0.09)',
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={['#34d399', '#059669']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[
                        styles.flowTrackFill,
                        { width: `${Math.max(4, shoppingSummary.pct)}%` as any },
                      ]}
                    />
                  </View>
                  <View style={styles.flowPreviewRow}>
                    <View style={styles.flowPreviewDot} />
                    <Text
                      style={[styles.flowPreviewText, { color: textSub }]}
                      numberOfLines={1}
                    >
                      {shoppingSummary.pending[0]
                        ? `Sıradaki: ${shoppingSummary.pending[0].name}${
                            shoppingSummary.pending.length > 1
                              ? ` +${shoppingSummary.pending.length - 1}`
                              : ''
                          }`
                        : 'Bekleyen ürün kalmadı'}
                    </Text>
                  </View>
                </>
              ) : (
                <Text style={[styles.flowSub, { color: textMuted }]} numberOfLines={2}>
                  Henüz alışveriş listesi yok. İlk listeyi ekleyerek başla.
                </Text>
              )}
            </View>
          </TouchableOpacity>

          {/* Bugünkü Menü */}
          <TouchableOpacity
            onPress={() => router.push('/meal-plan' as any)}
            activeOpacity={0.86}
            style={styles.flowRow}
          >
            <View style={styles.flowRailCol}>
              <IconBox
                colors={['#fb923c', '#ea580c']}
                icon={<UtensilsCrossed size={18} color="#ffffff" />}
                size={40}
              />
              <View style={[styles.flowRailLine, { backgroundColor: divider }]} />
            </View>
            <View style={styles.flowBody}>
              <View style={styles.flowTitleRow}>
                <Text style={[styles.flowTitle, { color: textMain }]}>Bugünkü Menü</Text>
                <View
                  style={[
                    styles.flowMiniBadge,
                    {
                      backgroundColor: isDark
                        ? 'rgba(249,115,22,0.16)'
                        : 'rgba(249,115,22,0.09)',
                    },
                  ]}
                >
                  <Text style={styles.flowMiniBadgeText}>BUGÜN</Text>
                </View>
              </View>
              {todayMeals.length > 0 ? (
                <View style={styles.flowMeals}>
                  {todayMeals.slice(0, 3).map((m) => (
                    <View key={m.meal} style={styles.flowMealLine}>
                      <View
                        style={[
                          styles.flowMealDot,
                          {
                            backgroundColor:
                              m.meal === 'Kahvaltı'
                                ? '#fbbf24'
                                : m.meal === 'Öğle Yemeği'
                                ? '#fb923c'
                                : '#f97316',
                          },
                        ]}
                      />
                      <Text style={[styles.flowMealLabel, { color: textMuted }]}>
                        {m.meal}
                      </Text>
                      <Text
                        style={[styles.flowMealTitle, { color: textMain }]}
                        numberOfLines={1}
                      >
                        {m.title}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.flowSub, { color: textMuted }]} numberOfLines={2}>
                  Bugün için menü planlanmadı. Haftalık planı oluştur.
                </Text>
              )}
            </View>
          </TouchableOpacity>

          {/* Sıradaki Etkinlik */}
          <TouchableOpacity
            onPress={() => router.push('/calendar' as any)}
            activeOpacity={0.86}
            style={[styles.flowRow, styles.flowRowLast]}
          >
            <View style={styles.flowRailCol}>
              <IconBox
                colors={['#f472b6', '#db2777']}
                icon={<CalendarIcon size={18} color="#ffffff" />}
                size={40}
              />
            </View>
            <View style={styles.flowBody}>
              <View style={styles.flowTitleRow}>
                <Text style={[styles.flowSub, { color: textMuted }]}>SIRADAKİ ETKİNLİK</Text>
                {eventCountdown ? (
                  <View style={styles.flowCountdownPill}>
                    <Text style={styles.flowCountdownText}>{eventCountdown}</Text>
                  </View>
                ) : null}
              </View>
              {event ? (
                <>
                  <Text style={[styles.flowEventTitle, { color: textMain }]} numberOfLines={1}>
                    {event.title}
                  </Text>
                  <View style={styles.flowEventMetaRow}>
                    <Clock size={11} color={textMuted} />
                    <Text style={[styles.flowEventMeta, { color: textMuted }]} numberOfLines={1}>
                      {format(parseISO(event.startDate), 'd MMMM, EEEE', { locale: tr })}
                      {event.startTime
                        ? ` · ${event.startTime}${
                            event.endTime ? `-${event.endTime}` : ''
                          }`
                        : ''}
                    </Text>
                    {event.location ? (
                      <>
                        <MapPin size={11} color={textMuted} />
                        <Text
                          style={[styles.flowEventMeta, { color: textMuted, flex: 1 }]}
                          numberOfLines={1}
                        >
                          {event.location}
                        </Text>
                      </>
                    ) : null}
                  </View>
                </>
              ) : (
                <Text style={[styles.flowEventTitle, { color: textMain }]} numberOfLines={1}>
                  Takvimde etkinlik yok
                </Text>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ══════════ HIZLI BAŞLAT (koyu konsol) ══════════
  const renderQuickStart = () => {
    const tools = [
      {
        title: 'Notlar',
        sub: 'Defter',
        icon: BookCheck,
        colors: ['#fbbf24', '#d97706'] as [string, string],
        route: '/notes',
      },
      {
        title: 'Videolar',
        sub: `${videos.length} kayıt`,
        icon: PlaySquare,
        colors: ['#fb7185', '#e11d48'] as [string, string],
        route: '/videos',
      },
      {
        title: 'Ezberler',
        sub: `${memorizationItems.length} içerik`,
        icon: BookOpen,
        colors: ['#38bdf8', '#0284c7'] as [string, string],
        route: '/memorization',
      },
      {
        title: 'Namaz',
        sub: '5 vakit',
        icon: Sunrise,
        colors: ['#2dd4bf', '#0d9488'] as [string, string],
        route: '/prayers',
      },
      {
        title: 'Pomodoro',
        sub: 'Odaklan',
        icon: Clock,
        colors: ['#f472b6', '#db2777'] as [string, string],
        route: '/pomodoro',
      },
    ];

    return (
      <LinearGradient
        colors={
          isDark
            ? ['#0b1226', '#1e1b4b', '#3b0764']
            : ['#111827', '#1e1b4b', '#4c1d95']
        }
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.quickConsole, softShadow('#312e81', 0.42, 0.24, 18, 9)]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(34,211,238,0.28)', 'rgba(34,211,238,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.quickGlowOne}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(232,121,249,0.3)', 'rgba(232,121,249,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.quickGlowTwo}
        />

        <View style={styles.quickHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.quickEyebrow}>HIZLI ERİŞİM</Text>
            <Text style={styles.quickTitle}>Hızlı Başlat</Text>
            <Text style={styles.quickSub}>Aile araçlarına tek dokunuşla geç</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/more' as any)}
            activeOpacity={0.82}
            style={styles.quickAllBtn}
          >
            <Text style={styles.quickAllText}>Tümü</Text>
            <ChevronRight size={13} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={styles.quickToolsRow}>
          {tools.map((tool) => {
            const TIcon = tool.icon;
            return (
              <TouchableOpacity
                key={tool.title}
                onPress={() => router.push(tool.route as any)}
                activeOpacity={0.82}
                style={styles.quickTool}
              >
                <LinearGradient
                  colors={tool.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.quickToolCircle}
                >
                  <TIcon size={19} color="#ffffff" />
                </LinearGradient>
                <Text style={styles.quickToolTitle} numberOfLines={1}>
                  {tool.title}
                </Text>
                <Text style={styles.quickToolSub} numberOfLines={1}>
                  {tool.sub}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </LinearGradient>
    );
  };

  // ══════════ ÖDÜL SPOTU ══════════
  const renderRewardsSpotlight = () => (
    <TouchableOpacity
      onPress={() => router.push('/rewards' as any)}
      activeOpacity={0.88}
      accessibilityLabel="Ödül Panosu"
    >
      <LinearGradient
        colors={['#0b1020', '#3b0764', '#86198f', '#be185d']}
        locations={[0, 0.36, 0.72, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.rewardsCard, softShadow('#be185d', 0.45, 0.26, 18, 9)]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(251,191,36,0.35)', 'rgba(251,191,36,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.rewardsGlowGold}
        />
        <View pointerEvents="none" style={styles.rewardsWatermark}>
          <Gift size={130} color="#ffffff" />
        </View>

        <View style={styles.rewardsTopRow}>
          <View style={styles.rewardsBadge}>
            <Star size={12} color="#fde68a" fill="#fde68a" />
            <Text style={styles.rewardsBadgeText}>DAVRANIŞ & ÖDÜL SİSTEMİ</Text>
          </View>
          <View style={styles.rewardsIconTile}>
            <Gift size={21} color="#fef3c7" />
          </View>
        </View>

        <Text style={styles.rewardsTitle}>Ödül Panosu</Text>
        <Text style={styles.rewardsSub} numberOfLines={2}>
          Sticker dükkânı, ödül marketi ve tüm aile yıldızların tek yerde.
        </Text>

        <View style={styles.rewardsBottomRow}>
          <View style={styles.rewardsStarsBox}>
            <Star size={18} color="#fde68a" fill="#fde68a" />
            <View>
              <Text style={styles.rewardsStarsValue}>{totalFamilyStars}</Text>
              <Text style={styles.rewardsStarsLabel}>AİLE YILDIZI</Text>
            </View>
          </View>
          <View style={styles.rewardsOpenBtn}>
            <Text style={styles.rewardsOpenText}>Panoyu Aç</Text>
            <ChevronRight size={15} color="#4c0519" />
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  // ══════════ KÜTÜPHANE ══════════
  const renderLibrary = () => (
    <View style={styles.sectionBlock}>
      {sectionHead(
        'Kütüphane',
        `${books.length} kitap${readingCount > 0 ? ` · ${readingCount} okunuyor` : ''}`,
        <BookOpen size={17} color="#ffffff" />,
        ['#f59e0b', '#ea580c'],
        { label: 'Tümü', onPress: () => router.push('/library' as any) }
      )}

      {latestBooks.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: cardBg, borderColor: cardBorder },
            softShadow('#f59e0b', 0.2, 0.08, 16, 6),
          ]}
        >
          <LinearGradient
            colors={['#fbbf24', '#ea580c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.emptyIconTile}
          >
            <BookOpen size={26} color="#ffffff" />
          </LinearGradient>
          <Text style={[styles.emptyTitle, { color: textMain }]}>
            Kitaplık henüz boş
          </Text>
          <Text style={[styles.emptyText, { color: textMuted }]}>
            İlk kitabı ekleyerek aile kütüphanesini başlatın.
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/library' as any)}
            activeOpacity={0.86}
            style={styles.emptyCtaWrap}
          >
            <LinearGradient
              colors={['#fbbf24', '#ea580c']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.emptyCta}
            >
              <Plus size={15} color="#ffffff" />
              <Text style={styles.emptyCtaText}>Kitap Ekle</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.libraryScroll}
        >
          {latestBooks.map((book) => {
            const progress = bookProgressMap[book.id];
            return (
              <TouchableOpacity
                key={book.id}
                onPress={() => router.push('/library' as any)}
                activeOpacity={0.86}
                style={styles.bookCard}
              >
                <View
                  style={[
                    styles.bookCover,
                    { backgroundColor: isDark ? '#1e1b4b' : '#eef2ff' },
                    softShadow('#0f172a', 0.4, 0.16, 12, 7),
                  ]}
                >
                  {book.image ? (
                    <Image
                      source={{ uri: book.image }}
                      style={styles.bookCoverImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <LinearGradient
                      colors={['#fbbf24', '#ea580c']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.bookCoverFallback}
                    >
                      <BookOpen size={32} color="rgba(255,255,255,0.86)" />
                    </LinearGradient>
                  )}
                  {progress !== undefined ? (
                    <View style={styles.bookPctPill}>
                      <Text style={styles.bookPctText}>%{progress}</Text>
                    </View>
                  ) : null}
                  {progress !== undefined ? (
                    <View style={styles.bookBottomTrack}>
                      <LinearGradient
                        colors={['#22d3ee', '#818cf8']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[
                          styles.bookBottomFill,
                          { width: `${Math.min(100, progress)}%` as any },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>
                <Text
                  style={[styles.bookTitle, { color: textMain }]}
                  numberOfLines={2}
                >
                  {book.title}
                </Text>
                <Text
                  style={[styles.bookAuthor, { color: textMuted }]}
                  numberOfLines={1}
                >
                  {book.author || 'Yazar belirtilmemiş'}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={() => router.push('/library' as any)}
            activeOpacity={0.86}
            style={styles.bookCard}
          >
            <View
              style={[
                styles.bookAddCover,
                {
                  borderColor: isDark
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(15,23,42,0.13)',
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.025)'
                    : 'rgba(15,23,42,0.02)',
                },
              ]}
            >
              <View
                style={[
                  styles.bookAddIcon,
                  {
                    backgroundColor: isDark
                      ? 'rgba(245,158,11,0.16)'
                      : 'rgba(245,158,11,0.1)',
                  },
                ]}
              >
                <Plus size={20} color="#f59e0b" />
              </View>
              <Text style={[styles.bookAddLabel, { color: textMuted }]}>
                Kitap Ekle
              </Text>
            </View>
            <Text style={[styles.bookTitle, { color: textMuted }]} numberOfLines={2}>
              Yeni kitap
            </Text>
            <Text style={[styles.bookAuthor, { color: textMuted }]} numberOfLines={1}>
              Rafa ekle
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );

  // ══════════ OKUMA TAKİBİ (sabitlenen widget'lar) ══════════
  const renderReadingProgressWidget = (embedded = false) => (
    <View style={!embedded ? styles.sectionBlock : undefined}>
      {sectionHead(
        'Okuma Takibi',
        pinnedReadingWidgets.length > 0
          ? 'Kişisel kitap ilerlemesi'
          : 'Üye ekleyerek takip edin',
        <BookOpen size={17} color="#ffffff" />,
        ['#fb923c', '#db2777']
      )}

      <View style={{ gap: 12 }}>
        {pinnedReadingWidgets.map((memberId) => {
          const readingMember = familyMembers.find((m) => m.id === memberId);
          if (!readingMember) return null;

          const memberLib = userLibraries.find((l) => l.memberId === readingMember.id);
          const memberReadingBooks = (memberLib?.books || [])
            .filter((b) => b.status === 'reading')
            .map((b) => {
              const detail = books.find((bk) => bk.id === b.bookId);
              return detail ? { ...detail, progress: b.progress || 0 } : null;
            })
            .filter(Boolean) as (Book & { progress: number })[];

          const accent = readingMember.color || '#f59e0b';

          return (
            <View
              key={readingMember.id}
              style={[
                styles.widgetBoard,
                { backgroundColor: cardBg, borderColor: cardBorder },
                softShadow(accent, 0.22, 0.08, 14, 6),
              ]}
            >
              <View style={styles.widgetHeader}>
                <View style={styles.widgetHeaderLeft}>
                  <LinearGradient
                    colors={[accent, `${accent}a8`]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.widgetAvatar}
                  >
                    <Text style={styles.widgetAvatarText}>
                      {readingMember.name.charAt(0).toUpperCase()}
                    </Text>
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.widgetTitle, { color: textMain }]}
                      numberOfLines={1}
                    >
                      {readingMember.name.split(' ')[0]}’in okuma masası
                    </Text>
                    <Text style={[styles.widgetSub, { color: textMuted }]}>
                      {memberReadingBooks.length > 0
                        ? `${memberReadingBooks.length} kitap okunuyor`
                        : 'Şu an okuduğu kitap yok'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => removePinnedWidget(readingMember.id)}
                  activeOpacity={0.8}
                  accessibilityLabel="Okuma widget'ını kaldır"
                  style={[
                    styles.widgetRemoveBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.055)'
                        : 'rgba(15,23,42,0.04)',
                      borderColor: cardBorder,
                    },
                  ]}
                >
                  <X size={12} color={textMuted} />
                  <Text style={[styles.widgetRemoveText, { color: textMuted }]}>Kaldır</Text>
                </TouchableOpacity>
              </View>

              {memberReadingBooks.length > 0 ? (
                <View style={{ gap: 9 }}>
                  {memberReadingBooks.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => router.push('/library' as any)}
                      activeOpacity={0.86}
                      style={[
                        styles.widgetBookRow,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(15,23,42,0.022)',
                          borderColor: cardBorder,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.widgetBookCover,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.07)'
                              : '#fef3c7',
                          },
                        ]}
                      >
                        {b.image ? (
                          <Image source={{ uri: b.image }} style={styles.widgetBookCoverImg} />
                        ) : (
                          <BookOpen size={19} color="#f59e0b" opacity={0.6} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.widgetBookTitle, { color: textMain }]}
                          numberOfLines={1}
                        >
                          {b.title}
                        </Text>
                        <Text
                          style={[styles.widgetBookAuthor, { color: textMuted }]}
                          numberOfLines={1}
                        >
                          {b.author || 'Yazar belirtilmemiş'}
                        </Text>
                        <View style={styles.widgetBookMetaRow}>
                          <View style={styles.widgetPctPill}>
                            <Text style={styles.widgetPctText}>%{b.progress}</Text>
                          </View>
                          <Text style={[styles.widgetPagesText, { color: textMuted }]}>
                            {Math.round((b.progress / 100) * (b.pageCount || 0))} /{' '}
                            {b.pageCount || 0} sf
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.widgetTrack,
                            {
                              backgroundColor: isDark
                                ? 'rgba(255,255,255,0.09)'
                                : 'rgba(15,23,42,0.06)',
                            },
                          ]}
                        >
                          <LinearGradient
                            colors={['#fbbf24', '#f97316']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[
                              styles.widgetFill,
                              { width: `${Math.min(100, b.progress)}%` as any },
                            ]}
                          />
                        </View>
                      </View>
                      <ChevronRight size={16} color={textMuted} />
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View
                  style={[
                    styles.widgetEmpty,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.025)'
                        : 'rgba(15,23,42,0.02)',
                      borderColor: cardBorder,
                    },
                  ]}
                >
                  <BookOpen size={21} color={textMuted} opacity={0.6} />
                  <Text style={[styles.widgetEmptyText, { color: textMuted }]}>
                    Okuma listesi boş — kütüphaneden kitap ekleyin
                  </Text>
                </View>
              )}
            </View>
          );
        })}

        {familyMembers.some((m) => !pinnedReadingWidgets.includes(m.id)) &&
          (!isAddingReadingWidget ? (
            <TouchableOpacity
              onPress={() => setIsAddingReadingWidget(true)}
              activeOpacity={0.85}
              style={[
                styles.widgetAddBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.025)'
                    : 'rgba(255,255,255,0.72)',
                  borderColor: cardBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.widgetAddBtnIcon,
                  {
                    backgroundColor: isDark
                      ? 'rgba(245,158,11,0.15)'
                      : 'rgba(245,158,11,0.1)',
                  },
                ]}
              >
                <Plus size={15} color="#f59e0b" />
              </View>
              <Text style={[styles.widgetAddBtnText, { color: textSub }]}>
                Okuma Takibi Widget’ı Ekle
              </Text>
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.widgetBoard,
                { backgroundColor: cardBg, borderColor: cardBorder },
              ]}
            >
              <View style={styles.widgetPickerHeader}>
                <Text style={[styles.widgetPickerTitle, { color: textMain }]}>
                  Kimin için takip edilsin?
                </Text>
                <TouchableOpacity
                  onPress={() => setIsAddingReadingWidget(false)}
                  activeOpacity={0.8}
                  style={[
                    styles.widgetCancelBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(239,68,68,0.12)'
                        : 'rgba(239,68,68,0.08)',
                    },
                  ]}
                >
                  <Text style={styles.widgetCancelText}>İptal</Text>
                </TouchableOpacity>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 9 }}
              >
                {familyMembers
                  .filter((m) => !pinnedReadingWidgets.includes(m.id))
                  .map((member) => (
                    <TouchableOpacity
                      key={member.id}
                      onPress={() => addPinnedWidget(member.id)}
                      activeOpacity={0.85}
                      style={[
                        styles.widgetMemberChip,
                        {
                          borderColor: cardBorder,
                          backgroundColor: isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(15,23,42,0.02)',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.widgetMemberChipAvatar,
                          { backgroundColor: member.color || '#f59e0b' },
                        ]}
                      >
                        <Text style={styles.widgetMemberChipAvatarText}>
                          {member.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[styles.widgetMemberChipText, { color: textMain }]}>
                        {member.name.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          ))}
      </View>
    </View>
  );

  // ══════════ AKTİF HEDEFLER ══════════
  const renderActiveGoals = (embedded = false) => {
    if (activeGoals.length === 0) {
      if (!embedded) return null;
      return (
        <View
          style={[
            styles.hubEmpty,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}
        >
          <LinearGradient
            colors={['#fb7185', '#e11d48']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hubEmptyIcon}
          >
            <Target size={22} color="#ffffff" />
          </LinearGradient>
          <Text style={[styles.hubEmptyTitle, { color: textMain }]}>Aktif hedef yok</Text>
          <Text style={[styles.hubEmptyText, { color: textMuted }]}>
            Aile için yeni bir hedef belirleyin.
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/goals' as any)}
            activeOpacity={0.86}
            style={styles.hubEmptyCtaWrap}
          >
            <LinearGradient
              colors={['#fb7185', '#e11d48']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hubEmptyCta}
            >
              <Plus size={14} color="#ffffff" />
              <Text style={styles.hubEmptyCtaText}>Hedef Ekle</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      );
    }
    const palettes: [string, string][] = [
      ['#fb7185', '#e11d48'],
      ['#a78bfa', '#7c3aed'],
      ['#38bdf8', '#0284c7'],
    ];

    return (
      <View style={!embedded ? styles.sectionBlock : undefined}>
        {sectionHead(
          'Aktif Hedefler',
          `${activeGoals.length} hedef devam ediyor`,
          <Target size={17} color="#ffffff" />,
          ['#fb7185', '#e11d48'],
          { label: 'Tümü', onPress: () => router.push('/goals' as any) }
        )}

        <View style={{ gap: 12 }}>
          {activeGoals.slice(0, 3).map((goal, idx) => {
            const [c1, c2] = palettes[idx % palettes.length];
            const unitLabel = goal.unitName || (goal as any).unit || 'birim';
            const overallPct = Math.min(100, goal.overallProgress || 0);
            const sectionPct = Math.min(100, goal.sectionProgress || 0);
            const assigneeInitial = goal.assignee?.name?.charAt(0).toUpperCase();

            return (
              <View
                key={goal.id}
                style={[
                  styles.goalCard,
                  { backgroundColor: cardBg, borderColor: cardBorder },
                  softShadow(c1, 0.22, 0.09, 14, 6),
                ]}
              >
                <View style={styles.goalTop}>
                  <LinearGradient
                    colors={[c1, c2]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.goalRingHalo}
                  >
                    <ProgressRing
                      size={58}
                      stroke={6}
                      progress={overallPct}
                      colors={[c1, c2]}
                      trackColor="rgba(255,255,255,0.22)"
                      trackOpacity={1}
                      label={`%${Math.round(overallPct)}`}
                      labelStyle={styles.goalRingLabel}
                    />
                  </LinearGradient>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.goalEyebrow, { color: c1 }]}>
                      AKTİF HEDEF
                    </Text>
                    <Text
                      style={[styles.goalTitle, { color: textMain }]}
                      numberOfLines={1}
                    >
                      {goal.title}
                    </Text>
                    {goal.assignee ? (
                      <View style={styles.goalAssigneeRow}>
                        <View
                          style={[
                            styles.goalAssigneeAvatar,
                            { backgroundColor: goal.assignee.color || c1 },
                          ]}
                        >
                          <Text style={styles.goalAssigneeAvatarText}>
                            {assigneeInitial}
                          </Text>
                        </View>
                        <Text
                          style={[styles.goalAssigneeName, { color: textMuted }]}
                          numberOfLines={1}
                        >
                          {goal.assignee.name}
                        </Text>
                      </View>
                    ) : (
                      <Text style={[styles.goalAssigneeName, { color: textMuted }]}>
                        {unitLabel} hedefi
                      </Text>
                    )}
                  </View>
                </View>

                <View style={{ marginTop: 13 }}>
                  <View style={styles.goalProgressMetaRow}>
                    <Text style={[styles.goalProgressLabel, { color: textSub }]}>
                      Genel ilerleme ·{' '}
                      <Text style={{ color: c1, fontWeight: '900' }}>
                        {goal.done} / {goal.totalUnits || 0} {unitLabel}
                      </Text>
                    </Text>
                    <Text style={[styles.goalProgressPct, { color: c1 }]}>
                      %{Math.round(overallPct)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.goalTrack,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.08)'
                          : 'rgba(15,23,42,0.06)',
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={[c1, c2]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[
                        styles.goalTrackFill,
                        { width: `${overallPct}%` as any },
                      ]}
                    />
                  </View>
                </View>

                {goal.currentSection ? (
                  <View
                    style={[
                      styles.goalSectionBox,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.028)'
                          : 'rgba(15,23,42,0.022)',
                        borderColor: cardBorder,
                      },
                    ]}
                  >
                    <View style={styles.goalProgressMetaRow}>
                      <Text
                        style={[styles.goalSectionLabel, { color: textSub }]}
                        numberOfLines={1}
                      >
                        Bölüm ·{' '}
                        <Text style={{ color: textMain, fontWeight: '900' }}>
                          {goal.currentSection.title}
                        </Text>
                      </Text>
                      <Text style={[styles.goalSectionCount, { color: c2 }]}>
                        {goal.currentSection.completedUnits || 0}/
                        {goal.currentSection.sectionTotalUnits} {unitLabel}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.goalSectionTrack,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(15,23,42,0.06)',
                        },
                      ]}
                    >
                      <LinearGradient
                        colors={[c2, c1]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[
                          styles.goalSectionFill,
                          { width: `${sectionPct}%` as any },
                        ]}
                      />
                    </View>
                  </View>
                ) : null}

                <View style={styles.goalFooterRow}>
                  <View style={styles.goalRemaining}>
                    <Flame size={12} color={c1} />
                    <Text style={[styles.goalRemainingText, { color: textMuted }]}>
                      Kalan {Math.max(0, (goal.totalUnits || 0) - goal.done)} {unitLabel}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleGoalProgress(goal)}
                    activeOpacity={0.86}
                    style={{ borderRadius: 12, overflow: 'hidden' }}
                  >
                    <LinearGradient
                      colors={[c1, c2]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.goalActionBtn}
                    >
                      <Plus size={12} color="#ffffff" />
                      <Text style={styles.goalActionText}>İlerleme Ekle</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  // ══════════ OKUMA ŞAMPİYONLARI (hall of fame) ══════════
  const renderReadingLeaders = (embedded = false) => {
    if (readingStats.length === 0) return null;
    const champion = readingStats[0];
    const runners = readingStats.slice(1, 3);
    const rest = readingStats.slice(3);
    const championColor = champion.color || '#f59e0b';

    return (
      <View style={!embedded ? styles.sectionBlock : undefined}>
        {sectionHead(
          'Okuma Liderleri',
          'Aile kitap sıralaması',
          <Trophy size={17} color="#ffffff" />,
          ['#fbbf24', '#f59e0b']
        )}

        {/* Şampiyon */}
        <LinearGradient
          colors={['#0b1020', '#3b2a08', '#78350f']}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.champCard, softShadow('#d97706', 0.38, 0.22, 16, 8)]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(251,191,36,0.4)', 'rgba(251,191,36,0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.champGlow}
          />
          <Crown size={110} color="#fbbf24" style={styles.champWatermarkCrown} />
          <View style={styles.champBadge}>
            <Crown size={12} color="#78350f" />
            <Text style={styles.champBadgeText}>OKUMA ŞAMPİYONU</Text>
          </View>
          <View style={styles.champRow}>
            <LinearGradient
              colors={[championColor, `${championColor}b0`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.champAvatar}
            >
              <Text style={styles.champAvatarText}>
                {champion.name.charAt(0).toUpperCase()}
              </Text>
            </LinearGradient>
            <View style={{ flex: 1, marginLeft: 13 }}>
              <Text style={styles.champName} numberOfLines={1}>
                {champion.name}
              </Text>
              <Text style={styles.champSub}>
                {champion.finishedBooks} biten kitap · aile lideri
              </Text>
            </View>
            <View style={styles.champStat}>
              <Text style={styles.champPages}>{champion.pagesRead}</Text>
              <Text style={styles.champPagesLabel}>SAYFA</Text>
            </View>
          </View>
        </LinearGradient>

        {/* 2. ve 3. */}
        {runners.length > 0 ? (
          <View style={styles.runnersRow}>
            {runners.map((stat, i) => {
              const rank = i + 2;
              const accent = rank === 2 ? '#94a3b8' : '#d97706';
              const statColor = stat.color || '#6366f1';
              return (
                <View
                  key={stat.memberId}
                  style={[
                    styles.runnerCard,
                    { backgroundColor: cardBg, borderColor: cardBorder },
                    softShadow(accent, 0.2, 0.07, 12, 5),
                  ]}
                >
                  <View style={styles.runnerTop}>
                    <View
                      style={[
                        styles.runnerMedal,
                        {
                          backgroundColor:
                            rank === 2
                              ? 'rgba(148,163,184,0.16)'
                              : 'rgba(217,119,6,0.14)',
                        },
                      ]}
                    >
                      <Medal size={14} color={accent} />
                    </View>
                    <Text style={[styles.runnerRank, { color: textMuted }]}>
                      #{rank}
                    </Text>
                  </View>
                  <LinearGradient
                    colors={[statColor, `${statColor}b8`]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.runnerAvatar}
                  >
                    <Text style={styles.runnerAvatarText}>
                      {stat.name.charAt(0).toUpperCase()}
                    </Text>
                  </LinearGradient>
                  <Text
                    style={[styles.runnerName, { color: textMain }]}
                    numberOfLines={1}
                  >
                    {stat.name.split(' ')[0]}
                  </Text>
                  <Text style={[styles.runnerPages, { color: textMain }]}>
                    {stat.pagesRead}{' '}
                    <Text style={[styles.runnerPagesUnit, { color: textMuted }]}>
                      sayfa
                    </Text>
                  </Text>
                  <Text style={[styles.runnerBooks, { color: textMuted }]} numberOfLines={1}>
                    {stat.finishedBooks} biten kitap
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {rest.length > 0 ? (
          <View
            style={[
              styles.leaderRestCard,
              { backgroundColor: cardBg, borderColor: cardBorder },
              softShadow('#f59e0b', 0.16, 0.06, 12, 4),
            ]}
          >
            {rest.map((stat, i) => (
              <View
                key={stat.memberId}
                style={[
                  styles.leaderRestRow,
                  i > 0 && { borderTopWidth: 1, borderTopColor: divider },
                ]}
              >
                <View
                  style={[
                    styles.leaderRank,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.06)'
                        : 'rgba(15,23,42,0.045)',
                    },
                  ]}
                >
                  <Text style={[styles.leaderRankText, { color: textMuted }]}>
                    {i + 4}
                  </Text>
                </View>
                <LinearGradient
                  colors={[stat.color || '#6366f1', `${stat.color || '#6366f1'}b8`]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.leaderAvatar}
                >
                  <Text style={styles.leaderAvatarText}>
                    {stat.name.charAt(0).toUpperCase()}
                  </Text>
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.leaderName, { color: textMain }]}
                    numberOfLines={1}
                  >
                    {stat.name}
                  </Text>
                  <Text style={[styles.leaderSub, { color: textMuted }]}>
                    {stat.finishedBooks} biten kitap
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.leaderPages, { color: textMain }]}>
                    {stat.pagesRead}
                  </Text>
                  <Text style={[styles.leaderPagesLabel, { color: textMuted }]}>
                    SAYFA
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  // ══════════ AİLE MERKEZİ (sekmeli ikincil bölümler) ══════════
  const renderHub = () => {
    const hubTabs = [
      {
        key: 'goals' as const,
        label: 'Hedefler',
        icon: Target,
        tint: '#e11d48',
        badge: activeGoals.length,
      },
      {
        key: 'leaders' as const,
        label: 'Liderler',
        icon: Trophy,
        tint: '#d97706',
        badge: readingStats.length,
      },
      {
        key: 'reading' as const,
        label: 'Okuma',
        icon: BookOpen,
        tint: '#f59e0b',
        badge: pinnedReadingWidgets.length,
      },
    ];

    return (
      <View style={styles.sectionBlock}>
        {sectionHead(
          'Aile Merkezi',
          'Hedefler, liderler ve okuma takibi',
          <Sparkles size={17} color="#ffffff" />,
          ['#0ea5e9', '#7c3aed']
        )}

        <View
          style={[
            styles.hubTabs,
            {
              backgroundColor: isDark
                ? 'rgba(255,255,255,0.04)'
                : 'rgba(15,23,42,0.035)',
              borderColor: cardBorder,
            },
          ]}
        >
          {hubTabs.map((tab) => {
            const active = hubTab === tab.key;
            const TabIcon = tab.icon;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setHubTab(tab.key)}
                activeOpacity={0.85}
                style={[
                  styles.hubTab,
                  active && { backgroundColor: cardBg, borderColor: cardBorder },
                  active && softShadow(tab.tint, 0.22, 0.08, 8, 3),
                ]}
              >
                <TabIcon size={14} color={active ? tab.tint : textMuted} />
                <Text
                  style={[
                    styles.hubTabText,
                    { color: active ? textMain : textMuted },
                  ]}
                >
                  {tab.label}
                </Text>
                {tab.badge > 0 ? (
                  <View
                    style={[
                      styles.hubTabBadge,
                      {
                        backgroundColor: active
                          ? tab.tint
                          : isDark
                          ? 'rgba(255,255,255,0.08)'
                          : 'rgba(15,23,42,0.06)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.hubTabBadgeText,
                        { color: active ? '#ffffff' : textMuted },
                      ]}
                    >
                      {tab.badge}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ marginTop: 14 }}>
          {hubTab === 'goals'
            ? renderActiveGoals(true)
            : hubTab === 'leaders'
            ? renderReadingLeaders(true)
            : renderReadingProgressWidget(true)}
        </View>
      </View>
    );
  };

  // ══════════ KİŞİSEL PANOLAR ══════════
  const renderPersonalDashboards = () => (
    <View style={styles.sectionBlock}>
      {sectionHead(
        'Kişisel Panolar',
        'Görevler, okuma ve gelişim',
        <LayoutDashboard size={17} color="#ffffff" />,
        ['#6366f1', '#7c3aed']
      )}

      {/* Kompakt üye seçici */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dashPickerScroll}
      >
        {familyMembers.map((member) => {
          const isActive = activeMemberId === member.id;
          const pendingCount = tasks.filter(
            (t) => t.assigneeId === member.id && !isDoneToday(t)
          ).length;
          const memberColor = member.color || '#6366f1';
          return (
            <TouchableOpacity
              key={member.id}
              onPress={() => setActiveMemberId(member.id)}
              activeOpacity={0.86}
              style={[
                styles.dashPill,
                {
                  backgroundColor: isActive
                    ? isDark
                      ? `${memberColor}2e`
                      : `${memberColor}16`
                    : isDark
                    ? 'rgba(255,255,255,0.04)'
                    : cardBg,
                  borderColor: isActive ? memberColor : cardBorder,
                },
              ]}
            >
              <LinearGradient
                colors={[memberColor, `${memberColor}b0`]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.dashPillAvatar}
              >
                <Text style={styles.dashPillAvatarText}>
                  {member.name.charAt(0).toUpperCase()}
                </Text>
              </LinearGradient>
              <Text
                style={[
                  styles.dashPillName,
                  { color: isActive ? textMain : textMuted },
                ]}
                numberOfLines={1}
              >
                {member.name.split(' ')[0]}
              </Text>
              {pendingCount > 0 ? (
                <View
                  style={[
                    styles.dashPillBadge,
                    {
                      backgroundColor: isActive
                        ? memberColor
                        : isDark
                        ? 'rgba(255,255,255,0.1)'
                        : 'rgba(15,23,42,0.07)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dashPillBadgeText,
                      { color: isActive ? '#ffffff' : textMuted },
                    ]}
                  >
                    {pendingCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Aktif üye kompakt kimlik şeridi + detay panosu */}
      {activeMember ? (
        <View style={{ marginTop: 9 }}>
          <LinearGradient
            colors={[
              '#0b1020',
              `${activeMember.color || '#6366f1'}dd`,
              `${activeMember.color || '#6366f1'}99`,
            ]}
            locations={[0, 0.6, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.dashHero,
              softShadow(activeMember.color || '#6366f1', 0.36, 0.28, 16, 8),
            ]}
          >
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0.25)', 'rgba(255,255,255,0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.dashHeroGlow}
            />
            <View style={styles.dashHeroTop}>
              <View style={styles.dashHeroLeft}>
                <View style={styles.dashHeroAvatar}>
                  <Text style={styles.dashHeroAvatarText}>
                    {activeMember.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dashHeroName} numberOfLines={1}>
                    {activeMember.name}
                  </Text>
                  <View style={styles.dashHeroMetaRow}>
                    <Text style={styles.dashHeroRole} numberOfLines={1}>
                      {activeMember.role}
                    </Text>
                    {activeMember.xp ? (
                      <View style={styles.dashHeroXpPill}>
                        <Text style={styles.dashHeroXpText}>
                          ✨ {activeMember.xp.toLocaleString()} XP
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/profile' as any)}
                accessibilityRole="button"
                accessibilityLabel="Profili düzenle"
                activeOpacity={0.82}
                style={styles.dashHeroEditBtn}
              >
                <Settings2 size={14} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <View style={styles.dashHeroStatsRow}>
              {[
                {
                  label: 'Bekleyen görev',
                  value: activeMemberTasks.filter((t) => !isDoneToday(t)).length,
                  icon: ListChecks,
                },
                {
                  label: 'Okunan kitap',
                  value: activeMemberReadingBooks.length,
                  icon: BookOpen,
                },
                {
                  label: 'Kitap ilerlemesi',
                  value: `%${
                    activeMemberReadingBooks.length > 0
                      ? Math.round(
                          activeMemberReadingBooks.reduce(
                            (s, b) => s + (b.progress || 0),
                            0
                          ) / activeMemberReadingBooks.length
                        )
                      : 0
                  }`,
                  icon: Sparkles,
                },
              ].map((item) => {
                const MiniIcon = item.icon;
                return (
                  <View key={item.label} style={styles.dashHeroStatTile}>
                    <MiniIcon size={11} color="rgba(255,255,255,0.82)" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dashHeroStatValue} numberOfLines={1}>
                        {item.value}
                      </Text>
                      <Text style={styles.dashHeroStatLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </LinearGradient>

          <View style={{ marginTop: 9 }}>
            <MemberDashboardCard
              member={activeMember}
              tasks={tasks}
              userLibraries={userLibraries}
              books={books}
              videos={videos}
              memorizationItems={memorizationItems}
              memorizationProgress={memorizationProgress}
              prayerProgress={prayerProgress}
              isDark={isDark}
              onNavigate={handleMemberNavigate}
            />
          </View>
        </View>
      ) : null}
    </View>
  );

  // ══════════ ANA GÖRÜNÜM ══════════
  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={isDark ? '#ffffff' : '#4f46e5'}
            colors={['#7c3aed']}
            progressBackgroundColor={cardBg}
          />
        }
      >
        {renderCover()}

        <View style={[styles.bodyWrap, isTabletLandscape && styles.bodyWrapTablet]}>
          {isTabletLandscape ? (
            <>
              <View style={styles.tabletCol}>
                {renderPulse()}
                {renderFlow()}
                {renderQuickStart()}
              </View>
              <View style={styles.tabletCol}>
                {renderHub()}
                {renderPersonalDashboards()}
              </View>
            </>
          ) : (
            <>
              {renderPulse()}
              {renderFlow()}
              {renderQuickStart()}
              {renderHub()}
              {renderPersonalDashboards()}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 140 },
  bodyWrap: { paddingTop: 0 },
  bodyWrapTablet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 6,
    gap: 4,
  },
  tabletCol: { flex: 1, minWidth: 0 },

  // ── Loading ──
  loadingRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  loadingOrbCyan: {
    position: 'absolute',
    top: -70,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(34,211,238,0.22)',
  },
  loadingOrbGold: {
    position: 'absolute',
    bottom: 40,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(251,191,36,0.16)',
  },
  loadingOrbPink: {
    position: 'absolute',
    bottom: -80,
    right: -40,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(236,72,153,0.22)',
  },
  loadingSafe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  loadingLogoWrap: {
    width: 86,
    height: 86,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  loadingWordmark: {
    color: '#ffffff',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -1.4,
  },
  loadingTagline: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 5,
    textAlign: 'center',
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 28,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  loadingPillText: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },

  // ── Cover ──
  cover: {
    borderBottomLeftRadius: 42,
    borderBottomRightRadius: 42,
    overflow: 'hidden',
    paddingBottom: 34,
    paddingHorizontal: 18,
  },
  coverGlowCyan: {
    position: 'absolute',
    top: -120,
    left: -90,
    width: 300,
    height: 340,
    borderRadius: 170,
  },
  coverGlowPink: {
    position: 'absolute',
    top: -60,
    right: -120,
    width: 300,
    height: 360,
    borderRadius: 180,
  },
  coverGlowGold: {
    position: 'absolute',
    bottom: -140,
    left: 40,
    width: 320,
    height: 260,
    borderRadius: 160,
  },
  coverGridLineOne: {
    position: 'absolute',
    top: 118,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.045)',
  },
  coverGridLineTwo: {
    position: 'absolute',
    top: 246,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.045)',
  },
  coverTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginBottom: 26,
  },
  coverBrand: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 },
  coverLogo: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  coverBrandName: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  coverBrandSub: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  coverActions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  coverGlassBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverAvatarRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverAvatarInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverAvatarInitial: { color: '#5b21b6', fontSize: 13.5, fontWeight: '900' },
  coverGreetingBlock: { marginBottom: 22 },
  coverDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  coverDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(34,211,238,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.24)',
  },
  coverDateText: {
    color: '#cffafe',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  coverAvatarStack: { flexDirection: 'row', alignItems: 'center' },
  coverMiniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#10173a',
  },
  coverMiniAvatarText: { color: '#ffffff', fontSize: 10.5, fontWeight: '900' },
  coverGreetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coverEyebrow: {
    color: 'rgba(165,243,252,0.86)',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1.6,
    marginBottom: 6,
  },
  coverGreeting: {
    color: '#ffffff',
    fontSize: 33,
    fontWeight: '900',
    letterSpacing: -1.1,
    lineHeight: 38,
  },
  coverFamilyName: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 4,
  },
  coverGreetingBadge: {
    width: 52,
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverFocusPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    padding: 15,
    marginBottom: 14,
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    overflow: 'hidden',
  },
  coverFocusSheen: {
    position: 'absolute',
    top: -60,
    left: 30,
    width: 180,
    height: 150,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.055)',
  },
  coverRingWrap: { alignItems: 'center', justifyContent: 'center' },
  coverRingLabel: { color: '#ffffff', fontSize: 20, fontWeight: '900', letterSpacing: -0.6 },
  coverFocusInfo: { flex: 1, marginLeft: 15 },
  coverFocusEyebrow: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  coverFocusTitle: {
    color: '#ffffff',
    fontSize: 16.5,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  coverFocusSub: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 15,
    marginTop: 3,
  },
  coverFocusMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  coverFocusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.09)',
    flexShrink: 1,
  },
  coverFocusChipText: { color: 'rgba(255,255,255,0.88)', fontSize: 9.5, fontWeight: '800' },
  coverFocusCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: '#ffffff',
  },
  coverFocusCtaText: { color: '#0f172a', fontSize: 10, fontWeight: '900' },
  coverPillsRow: { flexDirection: 'row', gap: 8 },
  coverPill: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  coverPillValue: { color: '#ffffff', fontSize: 18, fontWeight: '900', lineHeight: 21 },
  coverPillLabel: {
    color: 'rgba(255,255,255,0.52)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: 2,
  },

  // ── Today sheet ──
  todaySheetWrap: { paddingHorizontal: 16, marginTop: -40 },
  todaySheet: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 16,
  },
  todaySheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  todaySheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    marginRight: 8,
  },
  todaySheetTitle: { fontSize: 16.5, fontWeight: '900', letterSpacing: -0.35 },
  todaySheetSub: { fontSize: 10.5, fontWeight: '700', marginTop: 2 },
  todaySheetAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  todaySheetAllText: { fontSize: 10.5, fontWeight: '800' },
  todayProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 13,
  },
  todayProgressTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  todayProgressFill: { height: '100%', borderRadius: 3 },
  todayProgressText: { fontSize: 10, fontWeight: '900', width: 30, textAlign: 'right' },
  todayEmpty: {
    marginTop: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  todayEmptyIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  todayEmptyTitle: { fontSize: 14, fontWeight: '900' },
  todayEmptyText: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 4,
  },
  todayEmptyCtaWrap: { marginTop: 13, borderRadius: 13, overflow: 'hidden' },
  todayEmptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 13,
  },
  todayEmptyCtaText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  todayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
  },
  todayCheck: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayRowTitle: { fontSize: 13.5, fontWeight: '800', letterSpacing: -0.1 },
  todayRowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  todayRowMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  todayRowDot: { width: 7, height: 7, borderRadius: 4 },
  todayRowMetaText: { fontSize: 10.5, fontWeight: '700' },
  todayRowTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  todayRowTagText: { fontSize: 9.5, fontWeight: '800' },
  todayPointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    backgroundColor: 'rgba(245,158,11,0.12)',
  },
  todayPointsText: { color: '#d97706', fontSize: 10.5, fontWeight: '900' },
  todayMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingTop: 12,
    marginTop: 2,
    borderTopWidth: 1,
  },
  todayMoreText: { color: '#6366f1', fontSize: 11.5, fontWeight: '900' },

  // ── Section heading ──
  sectionBlock: { paddingHorizontal: 16, marginTop: 26 },
  secHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  secHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    marginRight: 8,
  },
  secTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.4 },
  secSub: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1.5,
  },
  secAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingLeft: 11,
    paddingRight: 6,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  secActionText: { fontSize: 11, fontWeight: '800' },

  // ── Pulse cards ──
  pulseScroll: { gap: 11, paddingVertical: 3, paddingRight: 6 },
  pulseCardWrap: { width: 148 },
  pulseCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 14,
    minHeight: 172,
    overflow: 'hidden',
  },
  pulseWatermark: { position: 'absolute', bottom: -18, right: -18, opacity: 0.055 },
  pulseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pulseArrow: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseValue: { fontSize: 30, fontWeight: '900', letterSpacing: -1, lineHeight: 33 },
  pulseLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: 3,
  },
  pulseSub: {
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13.5,
    marginTop: 5,
  },

  // ── Flow timeline ──
  // ── Flow timeline ──
  flowCard: {
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 2,
    overflow: 'hidden',
  },
  flowRow: { flexDirection: 'row', alignItems: 'stretch' },
  flowRowLast: {},
  flowRailCol: { width: 40, alignItems: 'center' },
  flowRailLine: {
    width: 2,
    flex: 1,
    minHeight: 10,
    marginVertical: 6,
    borderRadius: 1,
  },
  flowBody: { flex: 1, marginLeft: 13, paddingBottom: 18 },
  flowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  flowTitle: { fontSize: 14.5, fontWeight: '900', letterSpacing: -0.25 },
  flowBigStat: { fontSize: 16, fontWeight: '900' },
  flowBigStatUnit: { fontSize: 10, fontWeight: '800' },
  flowChevronCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowSub: { fontSize: 10.5, fontWeight: '700', marginTop: 3, lineHeight: 14 },
  flowTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 8 },
  flowTrackFill: { height: '100%', borderRadius: 3 },
  flowPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7 },
  flowPreviewDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#10b981' },
  flowPreviewText: { fontSize: 10.5, fontWeight: '700', flex: 1 },
  flowMiniBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  flowMiniBadgeText: {
    color: '#f97316',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  flowMeals: { gap: 6, marginTop: 7 },
  flowMealLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flowMealDot: { width: 6, height: 6, borderRadius: 3 },
  flowMealLabel: { width: 68, fontSize: 9.5, fontWeight: '800' },
  flowMealTitle: { flex: 1, fontSize: 11.5, fontWeight: '800' },
  flowCountdownPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(219,39,119,0.12)',
  },
  flowCountdownText: {
    color: '#db2777',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  flowEventTitle: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  flowEventMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  flowEventMeta: { fontSize: 10, fontWeight: '700' },

  // ── Quick start console ──
  quickConsole: {
    marginHorizontal: 16,
    marginTop: 26,
    borderRadius: 28,
    padding: 18,
    overflow: 'hidden',
  },
  quickGlowOne: {
    position: 'absolute',
    top: -90,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
  },
  quickGlowTwo: {
    position: 'absolute',
    bottom: -110,
    right: -50,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  quickHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  quickEyebrow: {
    color: 'rgba(165,243,252,0.85)',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  quickTitle: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  quickSub: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  quickAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingLeft: 11,
    paddingRight: 6,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  quickAllText: { color: '#ffffff', fontSize: 10.5, fontWeight: '800' },
  quickToolsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  quickTool: { width: '19%', alignItems: 'center' },
  quickToolCircle: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  quickToolTitle: { color: '#ffffff', fontSize: 10.5, fontWeight: '900' },
  quickToolSub: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 8.5,
    fontWeight: '700',
    marginTop: 1,
  },

  // ── Rewards spotlight ──
  rewardsCard: { borderRadius: 28, padding: 18, overflow: 'hidden' },
  rewardsGlowGold: {
    position: 'absolute',
    top: -100,
    right: -60,
    width: 250,
    height: 250,
    borderRadius: 125,
  },
  rewardsWatermark: { position: 'absolute', right: -26, bottom: -30, opacity: 0.075 },
  rewardsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rewardsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  rewardsBadgeText: {
    color: '#fde68a',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  rewardsIconTile: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  rewardsTitle: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginTop: 16,
  },
  rewardsSub: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: 4,
    maxWidth: '88%',
  },
  rewardsBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  rewardsStarsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
  },
  rewardsStarsValue: { color: '#ffffff', fontSize: 18, fontWeight: '900', lineHeight: 20 },
  rewardsStarsLabel: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: 1,
  },
  rewardsOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#fde68a',
    paddingLeft: 13,
    paddingRight: 8,
    paddingVertical: 9,
    borderRadius: 13,
  },
  rewardsOpenText: { color: '#4c0519', fontSize: 11, fontWeight: '900' },

  // ── Empty states ──
  emptyCard: {
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 1,
    paddingVertical: 26,
    paddingHorizontal: 20,
  },
  emptyIconTile: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '900' },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
  emptyCtaWrap: { marginTop: 14, borderRadius: 14, overflow: 'hidden' },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
  },
  emptyCtaText: { color: '#ffffff', fontSize: 12.5, fontWeight: '900' },

  // ── Library ──
  libraryScroll: { gap: 12, paddingVertical: 4, paddingRight: 6 },
  bookCard: { width: 132 },
  bookCover: { width: 132, height: 182, borderRadius: 20, overflow: 'hidden' },
  bookCoverImg: { width: '100%', height: '100%' },
  bookCoverFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookPctPill: {
    position: 'absolute',
    top: 9,
    left: 9,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  bookPctText: { color: '#4338ca', fontSize: 9.5, fontWeight: '900' },
  bookBottomTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 5,
    backgroundColor: 'rgba(15,23,42,0.35)',
  },
  bookBottomFill: { height: '100%' },
  bookTitle: { fontSize: 11.5, fontWeight: '900', lineHeight: 14.5, marginTop: 8 },
  bookAuthor: { fontSize: 10, fontWeight: '700', marginTop: 3 },
  bookAddCover: {
    width: 132,
    height: 182,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bookAddIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookAddLabel: { fontSize: 10.5, fontWeight: '800' },

  // ── Reading widgets ──
  widgetBoard: { borderRadius: 26, borderWidth: 1, padding: 15 },
  widgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  widgetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    marginRight: 8,
  },
  widgetAvatar: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetAvatarText: { color: '#ffffff', fontSize: 17, fontWeight: '900' },
  widgetTitle: { fontSize: 14, fontWeight: '900', letterSpacing: -0.2 },
  widgetSub: { fontSize: 10.5, fontWeight: '700', marginTop: 2 },
  widgetRemoveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  widgetRemoveText: { fontSize: 10, fontWeight: '800' },
  widgetBookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 18,
    padding: 10,
    borderWidth: 1,
  },
  widgetBookCover: {
    width: 44,
    height: 62,
    borderRadius: 11,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetBookCoverImg: { width: '100%', height: '100%' },
  widgetBookTitle: { fontSize: 13, fontWeight: '900' },
  widgetBookAuthor: { fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  widgetBookMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
    marginBottom: 5,
  },
  widgetPctPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
    backgroundColor: 'rgba(245,158,11,0.14)',
  },
  widgetPctText: { color: '#d97706', fontSize: 10, fontWeight: '900' },
  widgetPagesText: { fontSize: 9.5, fontWeight: '800' },
  widgetTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  widgetFill: { height: '100%', borderRadius: 3 },
  widgetEmpty: {
    paddingVertical: 18,
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  widgetEmptyText: { fontSize: 11.5, fontWeight: '700', marginTop: 7 },
  widgetAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  widgetAddBtnIcon: {
    width: 27,
    height: 27,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetAddBtnText: { fontSize: 12, fontWeight: '800' },
  widgetPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  widgetPickerTitle: { fontSize: 14, fontWeight: '900' },
  widgetCancelBtn: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 10 },
  widgetCancelText: { color: '#ef4444', fontSize: 11, fontWeight: '800' },
  widgetMemberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  widgetMemberChipAvatar: {
    width: 27,
    height: 27,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetMemberChipAvatarText: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
  widgetMemberChipText: { fontSize: 12, fontWeight: '800' },

  // ── Goals ──
  goalCard: { borderRadius: 26, borderWidth: 1, padding: 15 },
  goalTop: { flexDirection: 'row', alignItems: 'center' },
  goalRingHalo: {
    width: 70,
    height: 70,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalRingLabel: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
  goalEyebrow: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 2,
  },
  goalTitle: { fontSize: 15.5, fontWeight: '900', letterSpacing: -0.3 },
  goalAssigneeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  goalAssigneeAvatar: {
    width: 18,
    height: 18,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalAssigneeAvatarText: { color: '#ffffff', fontSize: 8.5, fontWeight: '900' },
  goalAssigneeName: { fontSize: 10.5, fontWeight: '700', marginTop: 3 },
  goalProgressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  goalProgressLabel: { fontSize: 10.5, fontWeight: '700', flex: 1, marginRight: 8 },
  goalProgressPct: { fontSize: 11.5, fontWeight: '900' },
  goalTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  goalTrackFill: { height: '100%', borderRadius: 4 },
  goalSectionBox: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 11,
  },
  goalSectionLabel: { fontSize: 10.5, fontWeight: '700', flex: 1, marginRight: 8 },
  goalSectionCount: { fontSize: 10.5, fontWeight: '900' },
  goalSectionTrack: { height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  goalSectionFill: { height: '100%', borderRadius: 3 },
  goalFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  goalRemaining: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  goalRemainingText: { fontSize: 10.5, fontWeight: '700' },
  goalActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  goalActionText: { color: '#ffffff', fontSize: 11, fontWeight: '900' },

  // ── Reading leaders ──
  champCard: { borderRadius: 26, padding: 16, overflow: 'hidden' },
  champGlow: {
    position: 'absolute',
    top: -110,
    right: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  champWatermarkCrown: { position: 'absolute', right: -10, bottom: -24, opacity: 0.14 },
  champBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
    backgroundColor: '#fde68a',
    marginBottom: 13,
  },
  champBadgeText: {
    color: '#78350f',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  champRow: { flexDirection: 'row', alignItems: 'center' },
  champAvatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  champAvatarText: { color: '#ffffff', fontSize: 23, fontWeight: '900' },
  champName: { color: '#ffffff', fontSize: 17, fontWeight: '900', letterSpacing: -0.3 },
  champSub: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
  },
  champStat: {
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
  },
  champPages: { color: '#fde68a', fontSize: 19, fontWeight: '900', lineHeight: 22 },
  champPagesLabel: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: 1,
  },
  runnersRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  runnerCard: { flex: 1, borderRadius: 22, borderWidth: 1, padding: 13 },
  runnerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  runnerMedal: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runnerRank: { fontSize: 10, fontWeight: '900' },
  runnerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  runnerAvatarText: { color: '#ffffff', fontSize: 16, fontWeight: '900' },
  runnerName: { fontSize: 13, fontWeight: '900' },
  runnerPages: { fontSize: 15, fontWeight: '900', marginTop: 3 },
  runnerPagesUnit: { fontSize: 9.5, fontWeight: '700' },
  runnerBooks: { fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  leaderRestCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: 12,
  },
  leaderRestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  leaderRank: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderRankText: { fontSize: 11, fontWeight: '900' },
  leaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderAvatarText: { color: '#ffffff', fontSize: 15, fontWeight: '900' },
  leaderName: { fontSize: 13, fontWeight: '900' },
  leaderSub: { fontSize: 10.5, fontWeight: '700', marginTop: 1 },
  leaderPages: { fontSize: 16, fontWeight: '900', lineHeight: 19 },
  leaderPagesLabel: { fontSize: 8.5, fontWeight: '900', letterSpacing: 0.6 },

  // ── Kişisel panolar (kompakt) ──
  dashPickerScroll: { gap: 7, paddingVertical: 1, paddingRight: 8 },
  dashPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 4,
    paddingRight: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dashPillAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashPillAvatarText: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
  dashPillName: { fontSize: 11.5, fontWeight: '800', maxWidth: 76 },
  dashPillBadge: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashPillBadgeText: { fontSize: 8.5, fontWeight: '900' },
  dashHero: { borderRadius: 22, padding: 12, overflow: 'hidden' },
  dashHeroGlow: {
    position: 'absolute',
    top: -90,
    right: -60,
    width: 190,
    height: 190,
    borderRadius: 95,
  },
  dashHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dashHeroLeft: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 },
  dashHeroAvatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashHeroAvatarText: { color: '#ffffff', fontSize: 17, fontWeight: '900' },
  dashHeroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  dashHeroName: { color: '#ffffff', fontSize: 15.5, fontWeight: '900', letterSpacing: -0.3 },
  dashHeroRole: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 10,
    fontWeight: '700',
  },
  dashHeroXpPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  dashHeroXpText: { color: '#ffffff', fontSize: 9, fontWeight: '900' },
  dashHeroEditBtn: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashHeroStatsRow: { flexDirection: 'row', gap: 6, marginTop: 9 },
  dashHeroStatTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.11)',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dashHeroStatLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 7.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  dashHeroStatValue: { color: '#ffffff', fontSize: 14, fontWeight: '900', lineHeight: 16 },
  // ── Aile Nabzı kompakt şerit ──
  pulseStrip: {
    flexDirection: 'row',
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  pulseTile: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  pulseTileIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  pulseTileValue: { fontSize: 18, fontWeight: '900', lineHeight: 21, letterSpacing: -0.4 },
  pulseTileLabel: { fontSize: 9.5, fontWeight: '800', marginTop: 2 },

  // ── Aile Merkezi sekmeleri ──
  hubTabs: {
    flexDirection: 'row',
    gap: 5,
    padding: 5,
    borderRadius: 18,
    borderWidth: 1,
  },
  hubTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  hubTabText: { fontSize: 11.5, fontWeight: '900' },
  hubTabBadge: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTabBadgeText: { fontSize: 8.5, fontWeight: '900' },
  hubEmpty: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 26,
    paddingHorizontal: 20,
  },
  hubEmptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  hubEmptyTitle: { fontSize: 15, fontWeight: '900' },
  hubEmptyText: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  hubEmptyCtaWrap: { marginTop: 13, borderRadius: 12, overflow: 'hidden' },
  hubEmptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 12,
  },
  hubEmptyCtaText: { color: '#ffffff', fontSize: 11.5, fontWeight: '900' },


});
