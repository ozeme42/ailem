import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../constants/theme';
import { Chip, HeaderAction, ScreenHeader, SegmentedControl, TextField } from '../components/ui';
import { Stack, useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { addDays, format, isSameDay, parseISO, startOfDay, subDays } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  Circle,
  Edit2,
  Flame,
  ListChecks,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Star,
  Target,
  Trash,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react-native';

import { useAuth } from '../context/auth-context';
import {
  MemorizationItem,
  MemorizationProgress,
  PrayerProgress,
  Task,
} from '../lib/data';
import {
  addBehaviorRecord,
  addTask,
  deleteBehaviorRecord,
  deleteTask,
  onMemorizationItemsUpdate,
  onMemorizationProgressUpdate,
  onPrayerProgressUpdate,
  onTasksUpdate,
  updateHabitCompletion,
  updateMemorizationProgress,
  updatePrayerProgress,
  updateTask,
} from '../lib/dataService';

const { width } = Dimensions.get('window');

const WEEK_DAYS = [
  { id: 'Mon', label: 'Pzt' },
  { id: 'Tue', label: 'Sal' },
  { id: 'Wed', label: 'Çar' },
  { id: 'Thu', label: 'Per' },
  { id: 'Fri', label: 'Cum' },
  { id: 'Sat', label: 'Cmt' },
  { id: 'Sun', label: 'Paz' },
];

const STAR_OPTIONS = [0, 1, 2, 3, 5, 10];
const PENALTY_OPTIONS = [0, 1, 2, 3, 5];
const STREAK_INTERVAL_OPTIONS = [0, 3, 5, 7, 10];
const STREAK_BONUS_OPTIONS = [2, 3, 5, 10];

const JS_DAY_TO_ID = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LABEL_MAP: Record<string, string> = {
  Mon: 'Pzt',
  Tue: 'Sal',
  Wed: 'Çar',
  Thu: 'Per',
  Fri: 'Cum',
  Sat: 'Cmt',
  Sun: 'Paz',
};

function formatSelectedDaysSummary(days?: string[]): string | null {
  if (!days || days.length === 0 || days.length === 7) return null;
  if (
    days.length === 5 &&
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].every((d) => days.includes(d))
  ) {
    return 'Hafta içi';
  }
  if (days.length === 2 && days.includes('Sat') && days.includes('Sun')) {
    return 'Hafta sonu';
  }
  return days.map((d) => DAY_LABEL_MAP[d] || d).join(', ');
}

function getTaskStars(task: Task): number {
  if (typeof task.rewardStars === 'number') return task.rewardStars;
  return 1;
}

function getTaskPenaltyStars(task: Task): number {
  if (typeof task.penaltyStars === 'number') return task.penaltyStars;
  const reward = getTaskStars(task);
  return reward > 0 ? reward : 1;
}

function computeStreakFromDates(habit: Task, completedDates: string[]): number {
  const dateSet = new Set(completedDates.map((d) => d.slice(0, 10)));
  const scheduledDays =
    habit.recurrenceType === 'weekly' && habit.recurrenceDays && habit.recurrenceDays.length > 0
      ? new Set(habit.recurrenceDays)
      : null;

  const isScheduledDay = (d: Date) => !scheduledDays || scheduledDays.has(JS_DAY_TO_ID[d.getDay()]);

  let streak = 0;
  let cursor = startOfDay(new Date());
  const todayKey = format(cursor, 'yyyy-MM-dd');

  // If today hasn't been completed yet, start checking from yesterday so streak stays alive
  if (!dateSet.has(todayKey)) {
    cursor = subDays(cursor, 1);
  }

  for (let i = 0; i < 365; i++) {
    const key = format(cursor, 'yyyy-MM-dd');
    if (isScheduledDay(cursor)) {
      if (dateSet.has(key)) {
        streak++;
      } else {
        break;
      }
    } else if (dateSet.has(key)) {
      streak++;
    }
    cursor = subDays(cursor, 1);
  }
  return streak;
}

function safeParseDate(dateStr?: string): Date {
  if (!dateStr) return new Date();
  try {
    const d = parseISO(dateStr);
    return isNaN(d.getTime()) ? new Date() : d;
  } catch {
    return new Date();
  }
}

const TASK_TEMPLATES: { title: string; stars: number; recurring: boolean; emoji: string }[] = [
  { title: 'Odanı topla', stars: 2, recurring: false, emoji: '🛏️' },
  { title: 'Oyuncakları topla', stars: 2, recurring: false, emoji: '🧸' },
  { title: 'Dişlerini fırçala', stars: 1, recurring: true, emoji: '🦷' },
  { title: '20 dk kitap oku', stars: 2, recurring: true, emoji: '📖' },
  { title: 'Sofraya yardım et', stars: 2, recurring: false, emoji: '🍽️' },
  { title: 'Bitkileri sula', stars: 1, recurring: false, emoji: '🌱' },
];

const MEMBER_ACCENTS = ['#6366F1', '#EC4899', '#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6'];


export default function TasksScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, familyMembers, familyId, loading: authLoading } = useAuth();
  const { theme, isDark, colors } = useAppTheme();

  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const onRefresh = () => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
  };

  // Data
  const [tasks, setTasks] = useState<Task[]>([]);
  const [memorizationItems, setMemorizationItems] = useState<MemorizationItem[]>([]);
  const [memorizationProgress, setMemorizationProgress] = useState<MemorizationProgress[]>([]);
  const [prayerProgress, setPrayerProgress] = useState<PrayerProgress[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & UI
  const [tab, setTab] = useState<'tasks' | 'habits' | 'completed'>('tasks');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  // Quick Inline Add Bar
  const [quickTitle, setQuickTitle] = useState('');
  const [quickStars, setQuickStars] = useState(2);
  const [savingQuick, setSavingQuick] = useState(false);

  // Floating Celebration & Undo Toast
  const [toast, setToast] = useState<{
    text: string;
    tone: 'gold' | 'green' | 'neutral';
    onUndo?: () => Promise<void> | void;
  } | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionRecordIdsRef = useRef<Record<string, string[]>>({});

  const dismissToast = () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    Animated.timing(toastAnim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() =>
      setToast(null)
    );
  };

  const showToast = (
    text: string,
    tone: 'gold' | 'green' | 'neutral' = 'gold',
    onUndo?: () => Promise<void> | void
  ) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setUndoBusy(false);
    setToast({ text, tone, onUndo });
    toastAnim.setValue(0);
    Animated.spring(toastAnim, {
      toValue: 1,
      friction: 7,
      tension: 90,
      useNativeDriver: true,
    }).start();
    toastTimer.current = setTimeout(() => {
      dismissToast();
    }, onUndo ? 5200 : 2500);
  };

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const rollbackRecords = async (key: string) => {
    const ids = sessionRecordIdsRef.current[key] || [];
    delete sessionRecordIdsRef.current[key];
    if (!familyId || ids.length === 0) return;
    for (const rid of ids) {
      await deleteBehaviorRecord(familyId, rid).catch(() => {});
    }
  };

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formAssigneeId, setFormAssigneeId] = useState('');
  const [formRewardStars, setFormRewardStars] = useState<number>(2);
  const [formPenaltyStars, setFormPenaltyStars] = useState<number>(1);
  const [formStartDate, setFormStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [formDueDate, setFormDueDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [formSubtasks, setFormSubtasks] = useState<{ title: string }[]>([]);
  const [formIsRecurring, setFormIsRecurring] = useState(false);
  const [formRecurrenceType, setFormRecurrenceType] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [formRecurrenceDays, setFormRecurrenceDays] = useState<string[]>([]);
  const [formStreakBonusEvery, setFormStreakBonusEvery] = useState<number>(3);
  const [formStreakBonusStars, setFormStreakBonusStars] = useState<number>(3);
  const [formRecurrenceEndDate, setFormRecurrenceEndDate] = useState('');
  const [formTotalOccurrences, setFormTotalOccurrences] = useState('');

  // Habit Detail Modal
  const [selectedHabit, setSelectedHabit] = useState<Task | null>(null);
  const [isHabitDetailOpen, setIsHabitDetailOpen] = useState(false);

  // Flexible Long-Press Touch Action Sheet
  const [actionTask, setActionTask] = useState<Task | null>(null);
  const [actionCustomReward, setActionCustomReward] = useState<number>(2);
  const [actionCustomPenalty, setActionCustomPenalty] = useState<number>(1);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    let unsubTasks: any, unsubMI: any, unsubMP: any, unsubPP: any;
    try {
      unsubTasks = onTasksUpdate((data) => {
        setTasks(data);
        setLoading(false);
        setRefreshing(false);
      }, familyId);
      unsubMI = onMemorizationItemsUpdate((data) => {
        setMemorizationItems(data);
        setRefreshing(false);
      }, familyId);
      unsubMP = onMemorizationProgressUpdate((data) => {
        setMemorizationProgress(data);
        setRefreshing(false);
      }, familyId);
      unsubPP = onPrayerProgressUpdate((data) => {
        setPrayerProgress(data);
        setRefreshing(false);
      }, familyId);
    } catch {
      setLoading(false);
      setRefreshing(false);
    }
    return () => {
      if (typeof unsubTasks === 'function') unsubTasks();
      if (typeof unsubMI === 'function') unsubMI();
      if (typeof unsubMP === 'function') unsubMP();
      if (typeof unsubPP === 'function') unsubPP();
    };
  }, [familyId, refreshNonce]);

  const getMember = (id: string) => familyMembers.find((m) => m.id === id);
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const defaultAssignee = useMemo(() => {
    if (selectedMemberId) return getMember(selectedMemberId);
    const firstChild = familyMembers.find((m) => m.role === 'Kız Çocuk' || m.role === 'Erkek Çocuk');
    return firstChild || familyMembers.find((m) => m.id === user?.uid) || familyMembers[0];
  }, [selectedMemberId, familyMembers, user]);

  // Helper that credits stars cleanly to Davranış & Ödüller and returns the created recordId
  const awardStarsForCompletion = async (
    memberId: string,
    label: string,
    stars: number,
    recordKey?: string,
    silent: boolean = false
  ): Promise<string | null> => {
    if (!familyId || !memberId || stars <= 0) return null;
    const m = getMember(memberId);
    if (!m) return null;
    try {
      const recId = await addBehaviorRecord(familyId, memberId, {
        type: 'positive',
        title: label,
        emoji: '✅',
        stars,
        createdBy: user?.displayName || user?.email || 'Görevler',
        memberName: m.name,
      });
      if (recId && recordKey) {
        sessionRecordIdsRef.current[recordKey] = [...(sessionRecordIdsRef.current[recordKey] || []), recId];
      }
      if (!silent) {
        showToast(`🎉 ${m.name.split(' ')[0]} +${stars} ⭐ Ödül Panosuna eklendi!`, 'gold');
      }
      return recId || null;
    } catch {
      return null;
    }
  };

  // Undo penalty on a missed task/habit
  const handleUndoMissedTask = async (task: Task, keyOverride?: string) => {
    const key = keyOverride || `miss:${task.id}:${todayStr}`;
    await rollbackRecords(key);
    const nextMissed = (task.missedDates || []).filter((d) => d !== todayStr);
    await updateTask(task.id, { missedDates: nextMissed }).catch(() => {});
    showToast(`↩ "${task.title}" cezası geri alındı`, 'green');
  };

  // Easy 1-tap negative star deduction when a task/habit is missed (with Undo!)
  const handleDeductMissedTask = async (task: Task, isHabit: boolean = false) => {
    if (!familyId || !task.assigneeId) return;
    const m = getMember(task.assigneeId);
    if (!m) return;
    const penalty = getTaskPenaltyStars(task);
    if (penalty <= 0) {
      notify('Ceza Yıldızı Yok', 'Bu görev için ceza yıldızı 0 olarak ayarlı.');
      return;
    }
    try {
      const recId = await addBehaviorRecord(familyId, task.assigneeId, {
        type: 'negative',
        title: `${isHabit ? 'Alışkanlık Yapılmadı' : 'Görev Yapılmadı'}: ${task.title}`,
        emoji: '⚠️',
        stars: penalty,
        createdBy: user?.displayName || user?.email || 'Görevler',
        memberName: m.name,
      });
      const missKey = `miss:${task.id}:${todayStr}`;
      if (recId) {
        sessionRecordIdsRef.current[missKey] = [...(sessionRecordIdsRef.current[missKey] || []), recId];
      }
      const existingMissed = task.missedDates || [];
      const nextMissed = existingMissed.includes(todayStr) ? existingMissed : [...existingMissed, todayStr];
      await updateTask(task.id, { missedDates: nextMissed });
      showToast(`⚠️ ${m.name.split(' ')[0]} -${penalty} ⭐ düşüldü (${task.title})`, 'neutral', () =>
        handleUndoMissedTask(task, missKey)
      );
    } catch {
      notify('Hata', 'Yıldız düşülemedi.');
    }
  };

  // External Module Tasks (Ezber, Namaz) — both pending & completed for instant feedback + Undo!
  const { modTasks, completedModTasks } = useMemo(() => {
    const pending: any[] = [];
    const done: any[] = [];
    const q = searchQuery.toLowerCase();

    memorizationItems.forEach((item) => {
      familyMembers.forEach((m) => {
        if (selectedMemberId && m.id !== selectedMemberId) return;
        const matches = memorizationProgress.filter((p) => p.itemId === item.id && p.memberId === m.id);
        if (matches.length === 0) return;
        const isDone = matches.some((p) => p.completed);
        if (q && !item.title.toLowerCase().includes(q) && !m.name.toLowerCase().includes(q)) return;

        const key = `mem-${item.id}-${m.id}`;
        const revertMem = async () => {
          setMemorizationProgress((prev) =>
            prev.map((p) => (p.itemId === item.id && p.memberId === m.id ? { ...p, completed: false } : p))
          );
          await updateMemorizationProgress(item.id, m.id, false);
          await rollbackRecords(key);
          showToast(`↩ Ezber geri alındı: ${item.title}`, 'neutral');
        };

        const row = {
          id: key,
          title: item.title,
          module: 'Ezber',
          accent: '#10B981',
          stars: 2,
          assigneeId: m.id,
          isCompleted: isDone,
          icon: BookOpen,
          onToggle: async () => {
            if (isDone) {
              await revertMem();
              return;
            }
            // Optimistic update so item disappears from pending list immediately
            setMemorizationProgress((prev) =>
              prev.map((p) => (p.itemId === item.id && p.memberId === m.id ? { ...p, completed: true } : p))
            );
            await updateMemorizationProgress(item.id, m.id, true);
            await awardStarsForCompletion(m.id, `Ezber: ${item.title}`, 2, key, true);
            showToast(`🎉 ${m.name.split(' ')[0]} +2 ⭐ kazandı! (Ezber: ${item.title})`, 'gold', revertMem);
          },
        };
        if (isDone) done.push(row);
        else pending.push(row);
      });
    });

    const PRAYERS = [
      { label: 'Sabah', legacy: 'Sabah' },
      { label: 'Öğle', legacy: 'Ogle' },
      { label: 'İkindi', legacy: 'Ikindi' },
      { label: 'Akşam', legacy: 'Aksam' },
      { label: 'Yatsı', legacy: 'Yatsi' },
    ];

    familyMembers.forEach((m) => {
      if (!m.role.includes('Çocuk') && !m.role.includes('Cocuk')) return;
      if (selectedMemberId && m.id !== selectedMemberId) return;
      const memberDocs = prayerProgress.filter((p) => p.memberId === m.id);
      const mergedCompletions: Record<string, string[]> = {};
      memberDocs.forEach((d) => {
        Object.entries(d.completions || {}).forEach(([k, arr]) => {
          mergedCompletions[k] = Array.from(new Set([...(mergedCompletions[k] || []), ...(arr || [])]));
        });
      });
      const completedToday = mergedCompletions[todayStr] || [];

      PRAYERS.forEach((pr) => {
        const displayTitle = `${pr.label} Namazı`;
        if (q && !displayTitle.toLowerCase().includes(q) && !m.name.toLowerCase().includes(q)) return;

        const isDone = completedToday.includes(pr.label) || completedToday.includes(pr.legacy);
        const key = `pr-${m.id}-${pr.label}-${todayStr}`;

        const revertPrayer = async () => {
          const nextArr = completedToday.filter((x) => x !== pr.label && x !== pr.legacy);
          const nextMap = { ...mergedCompletions, [todayStr]: nextArr };
          setPrayerProgress((prev) => {
            const exists = prev.some((p) => p.memberId === m.id);
            if (!exists) return prev;
            return prev.map((p) => (p.memberId === m.id ? { ...p, completions: nextMap } : p));
          });
          await updatePrayerProgress(m.id, nextMap);
          await rollbackRecords(key);
          showToast(`↩ ${displayTitle} geri alındı`, 'neutral');
        };

        const row = {
          id: key,
          title: displayTitle,
          module: 'Namaz',
          accent: '#F59E0B',
          stars: 1,
          assigneeId: m.id,
          isCompleted: isDone,
          icon: Target,
          onToggle: async () => {
            if (isDone) {
              await revertPrayer();
              return;
            }
            const nextArr = Array.from(new Set([...completedToday, pr.label]));
            const nextMap = { ...mergedCompletions, [todayStr]: nextArr };
            // Optimistic update so prayer disappears from pending list immediately
            setPrayerProgress((prev) => {
              const exists = prev.some((p) => p.memberId === m.id);
              if (!exists) {
                return [...prev, { id: m.id, familyId: familyId || '', memberId: m.id, completions: nextMap }];
              }
              return prev.map((p) => (p.memberId === m.id ? { ...p, completions: nextMap } : p));
            });
            await updatePrayerProgress(m.id, nextMap);
            await awardStarsForCompletion(m.id, displayTitle, 1, key, true);
            showToast(`🎉 ${m.name.split(' ')[0]} +1 ⭐ kazandı! (${displayTitle})`, 'gold', revertPrayer);
          },
        };
        if (isDone) done.push(row);
        else pending.push(row);
      });
    });

    return { modTasks: pending, completedModTasks: done };
  }, [memorizationItems, memorizationProgress, prayerProgress, familyMembers, searchQuery, selectedMemberId, todayStr, familyId]);

  const { pendingTasks, completedTasks, habitsList } = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const filtered = tasks.filter((t) => {
      if (selectedMemberId && t.assigneeId !== selectedMemberId) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || (getMember(t.assigneeId)?.name || '').toLowerCase().includes(q);
    });
    return {
      pendingTasks: filtered.filter((t) => !t.isRecurring && !t.completed),
      completedTasks: filtered.filter((t) => !t.isRecurring && t.completed),
      habitsList: filtered.filter((t) => t.isRecurring),
    };
  }, [tasks, selectedMemberId, searchQuery, familyMembers]);

  const totalPendingCount = pendingTasks.length + modTasks.length;

  // Quick Inline Add Task
  const handleQuickAdd = async () => {
    if (!quickTitle.trim() || savingQuick) return;
    const assigneeId = defaultAssignee?.id || '';
    if (!assigneeId) {
      notify('Hata', 'Sorumlu aile üyesi bulunamadı.');
      return;
    }
    setSavingQuick(true);
    try {
      await addTask({
        title: quickTitle.trim(),
        assigneeId,
        startDate: todayStr,
        dueDate: todayStr,
        category: 'Görev',
        points: Math.max(10, quickStars * 15),
        rewardStars: quickStars,
        penaltyStars: quickStars > 0 ? quickStars : 1,
        completed: false,
        subtasks: [],
        isRecurring: tab === 'habits',
        ...(tab === 'habits'
          ? { recurrenceType: 'daily' as const, streakBonusEvery: 3, streakBonusStars: 3 }
          : {}),
        completedOccurrences: 0,
        streak: 0,
        completedDates: [],
        missedDates: [],
      });
      const targetName = defaultAssignee?.name.split(' ')[0] || '';
      setQuickTitle('');
      showToast(
        `${targetName} için "${quickTitle.trim()}" eklendi (${quickStars > 0 ? `+${quickStars}⭐` : 'Yıldızsız'})`,
        'green'
      );
    } catch {
      notify('Hata', 'Görev eklenemedi.');
    } finally {
      setSavingQuick(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditTask(null);
    setFormTitle('');
    setFormAssigneeId(defaultAssignee?.id || '');
    setFormRewardStars(2);
    setFormPenaltyStars(1);
    setFormStartDate(todayStr);
    setFormDueDate(todayStr);
    setShowStartDatePicker(false);
    setShowEndDatePicker(false);
    setFormSubtasks([]);
    setFormIsRecurring(tab === 'habits');
    setFormRecurrenceType('daily');
    setFormRecurrenceDays([]);
    setFormStreakBonusEvery(3);
    setFormStreakBonusStars(3);
    setFormRecurrenceEndDate('');
    setFormTotalOccurrences('');
    setFormOpen(true);
  };

  const handleOpenEditModal = (task: Task) => {
    setEditTask(task);
    setFormTitle(task.title);
    setFormAssigneeId(task.assigneeId);
    setFormRewardStars(getTaskStars(task));
    setFormPenaltyStars(getTaskPenaltyStars(task));
    setFormStartDate(task.startDate || todayStr);
    setFormDueDate(task.dueDate || todayStr);
    setShowStartDatePicker(false);
    setShowEndDatePicker(false);
    setFormSubtasks((task.subtasks || []).map((st) => ({ title: st.title })));
    setFormIsRecurring(task.isRecurring || false);
    setFormRecurrenceType(task.recurrenceType || 'daily');
    setFormRecurrenceDays(task.recurrenceDays || []);
    setFormStreakBonusEvery(typeof task.streakBonusEvery === 'number' ? task.streakBonusEvery : 3);
    setFormStreakBonusStars(typeof task.streakBonusStars === 'number' ? task.streakBonusStars : 3);
    setFormRecurrenceEndDate(task.recurrenceEndDate || '');
    setFormTotalOccurrences(task.totalOccurrences ? String(task.totalOccurrences) : '');
    setFormOpen(true);
  };

  const handleSaveTask = async () => {
    if (!formTitle.trim()) {
      notify('Hata', 'Lütfen görev başlığı girin.');
      return;
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(formStartDate) || !dateRegex.test(formDueDate)) {
      notify('Hata', 'Lütfen geçerli başlangıç ve bitiş tarihleri seçin.');
      return;
    }
    const normalizedDue = formDueDate < formStartDate ? formStartDate : formDueDate;
    const taskData: any = {
      title: formTitle.trim(),
      assigneeId: formAssigneeId || defaultAssignee?.id || '',
      startDate: formStartDate,
      dueDate: normalizedDue,
      category: 'Görev' as const,
      points: Math.max(10, formRewardStars * 15),
      rewardStars: formRewardStars,
      penaltyStars: formPenaltyStars,
      completed: editTask ? editTask.completed : false,
      subtasks: formSubtasks
        .filter((s) => s.title.trim())
        .map((st) => ({ id: Math.random().toString(36).slice(2, 10), title: st.title.trim(), completed: false })),
      isRecurring: formIsRecurring,
      completedOccurrences: editTask ? editTask.completedOccurrences || 0 : 0,
      streak: editTask ? editTask.streak || 0 : 0,
      completedDates: editTask ? editTask.completedDates || [] : [],
      missedDates: editTask ? editTask.missedDates || [] : [],
      recurrenceDays: formRecurrenceDays,
    };
    if (formIsRecurring) {
      taskData.recurrenceType = formRecurrenceDays.length > 0 && formRecurrenceDays.length < 7 ? 'weekly' : formRecurrenceType;
      taskData.streakBonusEvery = formStreakBonusEvery;
      taskData.streakBonusStars = formStreakBonusStars;
      if (formRecurrenceEndDate || normalizedDue) taskData.recurrenceEndDate = formRecurrenceEndDate || normalizedDue;
      if (formTotalOccurrences) taskData.totalOccurrences = Number(formTotalOccurrences);
    }
    try {
      if (editTask) {
        await updateTask(editTask.id, taskData);
        showToast('Görev güncellendi ✓', 'green');
      } else {
        await addTask(taskData);
        showToast(
          `Görev eklendi ${formRewardStars > 0 ? `(+${formRewardStars}⭐ ödüllü)` : ''}`,
          'green'
        );
      }
      setFormOpen(false);
    } catch {
      notify('Hata', 'Görev kaydedilemedi.');
    }
  };

  const handleDeleteTask = (id: string) => {
    const remove = async () => {
      try {
        await deleteTask(id);
      } catch {
        notify('Hata', 'Görev silinemedi.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Bu görevi silmek istediğinize emin misiniz?')) void remove();
    } else {
      Alert.alert('Görevi Sil', 'Bu görevi silmek istediğinize emin misiniz?', [
        { text: 'İptal', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => { void remove(); } },
      ]);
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
          showToast(`↩ "${task.title}" geri alındı`, 'neutral');
        };
        if (stars > 0 && task.assigneeId) {
          const m = getMember(task.assigneeId);
          await awardStarsForCompletion(task.assigneeId, `Görev: ${task.title}`, stars, recKey, true);
          showToast(
            `🎉 ${m?.name.split(' ')[0] || ''} +${stars} ⭐ kazandı!`,
            'gold',
            undoComplete
          );
        } else {
          showToast('Görev tamamlandı ✓', 'green', undoComplete);
        }
      } else {
        // Reversing completed -> pending also rolls back session stars if awarded recently
        await rollbackRecords(recKey);
        showToast(`↩ "${task.title}" bekleyene alındı`, 'neutral');
      }
    } catch {}
  };

  const handleToggleSubtask = async (task: Task, subtaskId: string) => {
    if (!task.subtasks) return;
    const nextSubtasks = task.subtasks.map((st) => (st.id === subtaskId ? { ...st, completed: !st.completed } : st));
    const allCompleted = nextSubtasks.length > 0 && nextSubtasks.every((st) => st.completed);
    const wasCompleted = task.completed;
    const recKey = `task:${task.id}`;
    try {
      await updateTask(task.id, { subtasks: nextSubtasks, completed: allCompleted });
      if (!wasCompleted && allCompleted) {
        const stars = getTaskStars(task);
        const undoSub = async () => {
          await updateTask(task.id, { completed: false, subtasks: task.subtasks });
          await rollbackRecords(recKey);
          showToast(`↩ "${task.title}" geri alındı`, 'neutral');
        };
        if (stars > 0 && task.assigneeId) {
          const m = getMember(task.assigneeId);
          await awardStarsForCompletion(task.assigneeId, `Görev: ${task.title}`, stars, recKey, true);
          showToast(`🎉 ${m?.name.split(' ')[0] || ''} +${stars} ⭐ kazandı!`, 'gold', undoSub);
        }
      }
    } catch {}
  };

  const recentDays = useMemo(() => Array.from({ length: 5 }).map((_, i) => startOfDay(subDays(new Date(), 4 - i))), []);
  const isHabitCompletedOnDay = (habit: Task, day: Date) =>
    habit.completedDates?.some((d) => isSameDay(parseISO(d.slice(0, 10)), day)) || false;

  const calculateHabitStats = (habit: Task) => {
    const streak = computeStreakFromDates(habit, habit.completedDates || []);
    const best = habit.bestStreak || 0;
    const bestStreak = streak > best ? streak : best;
    const totalCompletions = habit.completedDates?.length || 0;
    const thirtyDaysAgo = subDays(new Date(), 30);
    const completionsLast30 = habit.completedDates?.filter((d) => parseISO(d.slice(0, 10)) >= thirtyDaysAgo).length || 0;
    const score = Math.round((completionsLast30 / 30) * 100);
    return { streak, bestStreak, totalCompletions, score };
  };

  const handleToggleHabitDay = async (habit: Task, day: Date, overrideDailyStars?: number) => {
    const isAlreadyDone = isHabitCompletedOnDay(habit, day);
    const willBeCompleted = overrideDailyStars !== undefined ? true : !isAlreadyDone;
    const dayKey = format(day, 'yyyy-MM-dd');
    const recKey = `habit:${habit.id}:${dayKey}`;
    const prevStreak = habit.streak || 0;
    const prevBestStreak = habit.bestStreak || 0;

    const nextDateSet = new Set(habit.completedDates || []);
    if (willBeCompleted) nextDateSet.add(dayKey);
    else nextDateSet.delete(dayKey);
    const nextDates = Array.from(nextDateSet).sort();
    const newStreak = computeStreakFromDates(habit, nextDates);

    const undoHabit = async () => {
      await updateHabitCompletion(habit.id, day, false);
      await updateTask(habit.id, { streak: prevStreak, bestStreak: prevBestStreak });
      await rollbackRecords(recKey);
      showToast(`↩ "${habit.title}" geri alındı`, 'neutral');
    };

    try {
      await updateHabitCompletion(habit.id, day, willBeCompleted);
      await updateTask(habit.id, {
        streak: newStreak,
        bestStreak: Math.max(prevBestStreak, newStreak),
      });

      if (willBeCompleted && habit.assigneeId && familyId && !isAlreadyDone) {
        const m = getMember(habit.assigneeId);
        const dailyStars = overrideDailyStars !== undefined ? overrideDailyStars : getTaskStars(habit);
        const bonusEvery = typeof habit.streakBonusEvery === 'number' ? habit.streakBonusEvery : 3;
        const bonusStars = typeof habit.streakBonusStars === 'number' ? habit.streakBonusStars : 3;
        const hitStreakMilestone = bonusEvery > 0 && bonusStars > 0 && newStreak > 0 && newStreak % bonusEvery === 0;

        if (dailyStars > 0 && m) {
          await awardStarsForCompletion(habit.assigneeId, `Alışkanlık: ${habit.title}`, dailyStars, recKey, true);
        }

        if (hitStreakMilestone && m) {
          await awardStarsForCompletion(
            habit.assigneeId,
            `🔥 ${newStreak} Günlük Seri Bonusu: ${habit.title}`,
            bonusStars,
            recKey,
            true
          );
          showToast(
            `🔥 TEBRİKLER ${m.name.split(' ')[0]}! ${newStreak} günlük seri bonusu (+${dailyStars + bonusStars}⭐)!`,
            'gold',
            undoHabit
          );
        } else if (dailyStars > 0 && m) {
          showToast(
            `🎉 ${m.name.split(' ')[0]} +${dailyStars} ⭐ kazandı! (Seri: ${newStreak}🔥)`,
            'gold',
            undoHabit
          );
        }
      } else if (!willBeCompleted) {
        await rollbackRecords(recKey);
        showToast(`↩ "${habit.title}" işareti kaldırıldı`, 'neutral');
      } else if (willBeCompleted && isAlreadyDone && overrideDailyStars !== undefined && overrideDailyStars > 0) {
        await awardStarsForCompletion(habit.assigneeId, `Ekstra Yıldız (${habit.title})`, overrideDailyStars, recKey, true);
        const m = getMember(habit.assigneeId);
        showToast(`⭐ ${m?.name.split(' ')[0] || ''} +${overrideDailyStars} ⭐ ekstra eklendi!`, 'gold', async () => {
          await rollbackRecords(recKey);
          showToast('↩ Ekstra yıldız geri alındı', 'neutral');
        });
      }
    } catch {}
  };

  const openTaskActionSheet = (task: Task) => {
    setActionTask(task);
    setActionCustomReward(Math.max(1, getTaskStars(task)));
    setActionCustomPenalty(Math.max(1, getTaskPenaltyStars(task)));
  };

  const handleActionCompleteWithStars = async () => {
    if (!actionTask || actionBusy) return;
    setActionBusy(true);
    const target = actionTask;
    const stars = Math.max(0, actionCustomReward);
    const recKey = `task:${target.id}`;
    try {
      if (target.isRecurring) {
        await handleToggleHabitDay(target, new Date(), stars);
      } else {
        await updateTask(target.id, { completed: true });
        const undoComplete = async () => {
          await updateTask(target.id, { completed: false });
          await rollbackRecords(recKey);
          showToast(`↩ "${target.title}" geri alındı`, 'neutral');
        };
        if (stars > 0 && target.assigneeId) {
          const m = getMember(target.assigneeId);
          await awardStarsForCompletion(target.assigneeId, `Görev: ${target.title}`, stars, recKey, true);
          showToast(`🎉 ${m?.name.split(' ')[0] || ''} +${stars} ⭐ kazandı!`, 'gold', undoComplete);
        } else {
          showToast('Görev tamamlandı ✓', 'green', undoComplete);
        }
      }
      setActionTask(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleActionPenalizeWithStars = async () => {
    if (!actionTask || actionBusy || !familyId || !actionTask.assigneeId) return;
    setActionBusy(true);
    const target = actionTask;
    const penalty = Math.max(1, actionCustomPenalty);
    const m = getMember(target.assigneeId);
    const missKey = `miss:${target.id}:${todayStr}`;
    try {
      if (m) {
        const recId = await addBehaviorRecord(familyId, target.assigneeId, {
          type: 'negative',
          title: `${target.isRecurring ? 'Alışkanlık Yapılmadı' : 'Görev Yapılmadı'}: ${target.title}`,
          emoji: '⚠️',
          stars: penalty,
          createdBy: user?.displayName || user?.email || 'Görevler',
          memberName: m.name,
        });
        if (recId) {
          sessionRecordIdsRef.current[missKey] = [...(sessionRecordIdsRef.current[missKey] || []), recId];
        }
        const existingMissed = target.missedDates || [];
        const nextMissed = existingMissed.includes(todayStr) ? existingMissed : [...existingMissed, todayStr];
        await updateTask(target.id, { missedDates: nextMissed });
        showToast(`⚠️ ${m.name.split(' ')[0]} -${penalty} ⭐ düşüldü (${target.title})`, 'neutral', () =>
          handleUndoMissedTask(target, missKey)
        );
      }
      setActionTask(null);
    } catch {
      notify('Hata', 'Ceza yıldızı kaydedilemedi.');
    } finally {
      setActionBusy(false);
    }
  };

  // Editorial Theme Tokens
  const canvasBg = theme.bg;
  const cardBg = theme.card;
  const subtleBg = theme.cardSubtle;
  const borderCol = theme.cardBorder;
  const textMain = theme.textPrimary;
  const textMuted = theme.textMuted;
  const accent = colors.primary;

  if (loading || authLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: canvasBg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={accent} size="large" />
        <Text style={{ color: textMuted, fontWeight: '700', fontSize: 13.5, marginTop: 14 }}>Yükleniyor...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: canvasBg }}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* HERO HEADER */}
      <ScreenHeader
        title="Görevler"
        subtitle={`${totalPendingCount} bekleyen • ${habitsList.length} alışkanlık`}
        icon={<ListChecks size={19} color="#FFFFFF" />}
        iconColors={['#6366f1', '#7c3aed']}
        onBack={() => router.back()}
        right={
          <>
            <HeaderAction onPress={() => router.push('/rewards')} label="Ödüller" tint={colors.primary} variant="soft">
              <Star size={18} color={colors.primary} />
            </HeaderAction>
            <HeaderAction
              onPress={() => setShowSearch((s) => !s)}
              label="Görev ara"
              tint={colors.primary}
              variant={showSearch ? 'solid' : 'soft'}
            >
              <Search size={18} color={showSearch ? '#FFFFFF' : colors.primary} />
            </HeaderAction>
            <HeaderAction onPress={handleOpenAddModal} label="Yeni görev ekle" tint={colors.primary} variant="solid">
              <Plus size={19} color="#FFFFFF" />
            </HeaderAction>
          </>
        }
      />

      {/* Hero stat strip */}
      <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 2 }}>
        <LinearGradient
          colors={isDark ? ['#312e81', '#4c1d95'] : ['#6366f1', '#7c3aed']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            flexDirection: 'row',
            gap: 8,
            borderRadius: 20,
            padding: 10,
            shadowColor: '#4f46e5',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.22,
            shadowRadius: 12,
            elevation: 5,
          }}
        >
          {[
            { label: 'Bekleyen', value: totalPendingCount, icon: ListChecks, tint: '#fde68a' },
            { label: 'Alışkanlık', value: habitsList.length, icon: Flame, tint: '#a7f3d0' },
            { label: 'Tamamlanan', value: completedTasks.length + completedModTasks.length, icon: CheckCircle2, tint: '#bae6fd' },
          ].map((s) => {
            const StatIcon = s.icon;
            return (
              <View
                key={s.label}
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(255,255,255,0.13)',
                  borderRadius: 14,
                  paddingVertical: 9,
                  paddingHorizontal: 8,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.18)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
                  <StatIcon size={13} color={s.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15.5, lineHeight: 19 }} numberOfLines={1}>{s.value}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.78)', fontWeight: '700', fontSize: 9.5 }} numberOfLines={1}>{s.label}</Text>
                </View>
              </View>
            );
          })}
        </LinearGradient>
      </View>


      {/* ─── FLOATING STAR & UNDO TOAST BANNER ─── */}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: insets.top + 14,
            left: 16,
            right: 16,
            zIndex: 99,
            opacity: toastAnim,
            transform: [
              { translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) },
            ],
          }}
        >
          <View
            style={{
              backgroundColor: toast.tone === 'gold' ? '#D97706' : toast.tone === 'green' ? '#059669' : '#334155',
              borderRadius: 16,
              paddingVertical: 11,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.24,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <Text style={{ flex: 1, color: '#fff', fontWeight: '800', fontSize: 13 }} numberOfLines={2}>
              {toast.text}
            </Text>
            {toast.onUndo && (
              <TouchableOpacity
                disabled={undoBusy}
                onPress={async () => {
                  const fn = toast.onUndo;
                  if (!fn || undoBusy) return;
                  setUndoBusy(true);
                  dismissToast();
                  await fn();
                }}
                activeOpacity={0.8}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: 'rgba(255,255,255,0.22)',
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 10,
                }}
              >
                <RotateCcw size={13} color="#fff" strokeWidth={2.5} />
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>Geri Al</Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      )}

      {/* Optional Search Strip */}
      {showSearch && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <TextField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Görev veya kişi ara..."
            icon={<Search size={15} color={textMuted} />}
            right={
              searchQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8} accessibilityLabel="Aramayı temizle">
                  <X size={15} color={textMuted} />
                </TouchableOpacity>
              ) : null
            }
            autoFocus
            containerStyle={{ marginBottom: 0 }}
          />
        </View>
      )}

      {/* ─── MEMBER FILTER STRIP (Showing Star Balance + Pending Count) ─── */}
      <View style={{ paddingTop: 12, paddingBottom: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          <Chip
            label="Tümü"
            active={!selectedMemberId}
            color={accent}
            onPress={() => setSelectedMemberId(null)}
          />

          {familyMembers.map((m, idx) => {
            const active = selectedMemberId === m.id;
            const col = MEMBER_ACCENTS[idx % MEMBER_ACCENTS.length];
            const memberPending =
              tasks.filter((t) => !t.isRecurring && !t.completed && t.assigneeId === m.id).length +
              modTasks.filter((mt) => mt.assigneeId === m.id).length;
            return (
              <Chip
                key={m.id}
                label={`${m.avatar || m.name[0]} ${m.name.split(' ')[0]} · ${memberPending} • ${m.starBalance ?? 0}⭐`}
                active={active}
                color={col}
                onPress={() => setSelectedMemberId(active ? null : m.id)}
              />
            );
          })}
        </ScrollView>
      </View>

      {/* Segmented Tabs */}
      <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
        <SegmentedControl
          options={[
            { key: 'tasks', label: `Görevler (${totalPendingCount})` },
            { key: 'habits', label: `Alışkanlık (${habitsList.length})` },
            { key: 'completed', label: `Biten (${completedTasks.length + completedModTasks.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>


      {/* ─── QUICK ADD TASK BAR WITH REWARD STAR PICKER ─── */}
      {tab !== 'completed' && (
        <View style={{ paddingHorizontal: 16, marginBottom: 14 }}>
          <View
            style={{
              backgroundColor: cardBg,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: borderCol,
              padding: 12,
              gap: 10,
              shadowColor: '#4f46e5',
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: isDark ? 0.28 : 0.06,
              shadowRadius: 12,
              elevation: 4,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <LinearGradient
                colors={['#6366f1', '#8b5cf6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }}
              >
                {tab === 'habits' ? <Flame size={17} color="#fff" /> : <Plus size={18} color="#fff" strokeWidth={2.5} />}
              </LinearGradient>
              <TextInput
                value={quickTitle}
                onChangeText={setQuickTitle}
                onSubmitEditing={handleQuickAdd}
                placeholder={
                  defaultAssignee
                    ? `${defaultAssignee.name.split(' ')[0]} için hızlı ${tab === 'habits' ? 'alışkanlık' : 'görev'} ekle...`
                    : 'Hızlı görev ekle...'
                }
                placeholderTextColor={textMuted}
                returnKeyType="done"
                style={{
                  flex: 1,
                  fontSize: 13.5,
                  fontWeight: '600',
                  color: textMain,
                  paddingHorizontal: 2,
                  height: 38,
                }}
              />
              <TouchableOpacity
                onPress={handleQuickAdd}
                disabled={!quickTitle.trim() || savingQuick}
                activeOpacity={0.85}
                style={{ borderRadius: 12, overflow: 'hidden' }}
              >
                <LinearGradient
                  colors={
                    quickTitle.trim()
                      ? ['#4f46e5', '#7c3aed']
                      : isDark
                      ? ['#1e293b', '#1e293b']
                      : ['#f1f5f9', '#f1f5f9']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ height: 36, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: quickTitle.trim() ? '#fff' : textMuted }}>
                    Ekle
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Quick Reward Star Selector Row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Star size={11} color="#f59e0b" />
                <Text style={{ fontSize: 11, fontWeight: '800', color: textMuted }}>Ödül yıldızı</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {[0, 1, 2, 3, 5].map((s) => {
                  const active = quickStars === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      onPress={() => setQuickStars(s)}
                      activeOpacity={0.82}
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 9,
                        backgroundColor: active ? (s === 0 ? '#64748b' : '#f59e0b') : subtleBg,
                        borderWidth: 1,
                        borderColor: active ? (s === 0 ? '#64748b' : '#f59e0b') : borderCol,
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '900', color: active ? '#fff' : textMuted }}>
                        {s === 0 ? 'Yok' : `+${s}⭐`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      )}

      {/* ─── MAIN CONTENT LIST ─── */}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 20) + 40 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
      >
        {tab === 'tasks' && (
          <>
            {totalPendingCount === 0 ? (
              <View
                style={{
                  backgroundColor: cardBg,
                  borderRadius: 26,
                  padding: 26,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: borderCol,
                  shadowColor: '#10b981',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: isDark ? 0.3 : 0.08,
                  shadowRadius: 14,
                  elevation: 4,
                }}
              >
                <LinearGradient
                  colors={['#34d399', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 66,
                    height: 66,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                    shadowColor: '#10b981',
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.32,
                    shadowRadius: 12,
                    elevation: 7,
                  }}
                >
                  <CheckCircle2 size={30} color="#fff" />
                </LinearGradient>
                <Text style={{ fontSize: 17, fontWeight: '900', color: textMain, marginBottom: 5 }}>
                  Bekleyen görev yok!
                </Text>
                <Text style={{ fontSize: 12.5, color: textMuted, textAlign: 'center', lineHeight: 19, paddingHorizontal: 4 }}>
                  Yukarıdan yıldız ödüllü yeni bir görev ekleyebilir veya alışkanlıklara göz atabilirsiniz.
                </Text>
                <TouchableOpacity onPress={handleOpenAddModal} activeOpacity={0.85} style={{ marginTop: 16, borderRadius: 14, overflow: 'hidden' }}>
                  <LinearGradient
                    colors={['#4f46e5', '#7c3aed']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, height: 42 }}
                  >
                    <Plus size={16} color="#fff" strokeWidth={2.5} />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12.5 }}>Yeni Görev Ekle</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {pendingTasks.map((t, idx) => renderTaskRow(t, idx, false))}

                {modTasks.length > 0 && (
                  <View style={{ marginTop: pendingTasks.length > 0 ? 10 : 0, gap: 9 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: textMuted, letterSpacing: 0.7, paddingHorizontal: 2 }}>
                      EZBER & NAMAZ GÖREVLERİ ({modTasks.length})
                    </Text>
                    {modTasks.map((mt) => renderModRow(mt))}
                  </View>
                )}
              </View>
            )}
          </>
        )}

        {tab === 'habits' && (
          <View style={{ gap: 10 }}>
            {habitsList.length === 0 ? (
              <View
                style={{
                  backgroundColor: cardBg,
                  borderRadius: 26,
                  padding: 26,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: borderCol,
                  shadowColor: '#f97316',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: isDark ? 0.3 : 0.08,
                  shadowRadius: 14,
                  elevation: 4,
                }}
              >
                <LinearGradient
                  colors={['#fb923c', '#f97316', '#ef4444']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 66,
                    height: 66,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                    shadowColor: '#f97316',
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.32,
                    shadowRadius: 12,
                    elevation: 7,
                  }}
                >
                  <Flame size={30} color="#fff" />
                </LinearGradient>
                <Text style={{ fontSize: 17, fontWeight: '900', color: textMain, marginBottom: 5 }}>
                  Henüz alışkanlık eklenmemiş
                </Text>
                <Text style={{ fontSize: 12.5, color: textMuted, textAlign: 'center', lineHeight: 19, paddingHorizontal: 4 }}>
                  Düzenli yapılan işleri alışkanlık olarak ekleyin; her gün işaretlendikçe otomatik yıldız kazanılsın.
                </Text>
                <TouchableOpacity onPress={handleOpenAddModal} activeOpacity={0.85} style={{ marginTop: 16, borderRadius: 14, overflow: 'hidden' }}>
                  <LinearGradient
                    colors={['#f97316', '#ea580c']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, height: 42 }}
                  >
                    <Plus size={16} color="#fff" strokeWidth={2.5} />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12.5 }}>Alışkanlık Ekle</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              habitsList.map((h) => {
                const hStats = calculateHabitStats(h);
                const assignee = getMember(h.assigneeId);
                const stars = getTaskStars(h);
                const penalty = getTaskPenaltyStars(h);
                const isTodayDone = isHabitCompletedOnDay(h, new Date());
                const missedToday = (h.missedDates || []).includes(todayStr);
                const bonusEvery = typeof h.streakBonusEvery === 'number' ? h.streakBonusEvery : 3;
                const bonusStars = typeof h.streakBonusStars === 'number' ? h.streakBonusStars : 3;
                const modStreak = bonusEvery > 0 ? hStats.streak % bonusEvery : 0;
                const progressRatio = bonusEvery > 0 ? (modStreak === 0 && hStats.streak > 0 ? 1 : modStreak / bonusEvery) : 0;
                const daysLeftForBonus = bonusEvery > 0 ? (modStreak === 0 && hStats.streak > 0 ? bonusEvery : bonusEvery - modStreak) : 0;
                const daysSummary = formatSelectedDaysSummary(h.recurrenceDays);

                return (
                  <TouchableOpacity
                    key={h.id}
                    onPress={() => {
                      setSelectedHabit(h);
                      setIsHabitDetailOpen(true);
                    }}
                    onLongPress={() => openTaskActionSheet(h)}
                    delayLongPress={260}
                    activeOpacity={0.82}
                    style={{
                      backgroundColor: cardBg,
                      borderRadius: 20,
                      padding: 15,
                      borderWidth: 1,
                      borderColor: isTodayDone ? 'rgba(16,185,129,0.35)' : borderCol,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: textMain }} numberOfLines={1}>
                          {h.title}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4, flexWrap: 'wrap' }}>
                          {assignee && (
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted }}>
                              {assignee.avatar || '👤'} {assignee.name.split(' ')[0]}
                            </Text>
                          )}
                          {daysSummary && (
                            <View style={{ backgroundColor: subtleBg, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', color: textMuted }}>{daysSummary}</Text>
                            </View>
                          )}
                          {stars > 0 && (
                            <View style={{ backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7 }}>
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#D97706' }}>+{stars}⭐/gün</Text>
                            </View>
                          )}
                        </View>
                      </View>

                      {!isTodayDone && penalty > 0 && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          {missedToday && (
                            <TouchableOpacity
                              onPress={() => handleUndoMissedTask(h)}
                              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 3,
                                paddingHorizontal: 8,
                                paddingVertical: 5,
                                borderRadius: 10,
                                backgroundColor: subtleBg,
                              }}
                            >
                              <RotateCcw size={11} color={textMain} />
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMain }}>Geri Al</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            onPress={() => handleDeductMissedTask(h, true)}
                            activeOpacity={0.78}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 3,
                              paddingHorizontal: 9,
                              paddingVertical: 5,
                              borderRadius: 10,
                              backgroundColor: missedToday ? 'rgba(244,63,94,0.22)' : 'rgba(244,63,94,0.1)',
                              borderWidth: 1,
                              borderColor: 'rgba(244,63,94,0.28)',
                            }}
                          >
                            <Minus size={11} color="#F43F5E" strokeWidth={3} />
                            <Text style={{ fontSize: 11, fontWeight: '900', color: '#F43F5E' }}>
                              {penalty}⭐ Yapılmadı
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    {/* Streak Milestone Progress Bar */}
                    {bonusEvery > 0 && bonusStars > 0 && (
                      <View
                        style={{
                          backgroundColor: isDark ? 'rgba(249,115,22,0.1)' : '#FFF7ED',
                          borderRadius: 12,
                          paddingHorizontal: 10,
                          paddingVertical: 8,
                          marginBottom: 10,
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(249,115,22,0.24)' : '#FED7AA',
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: isDark ? '#FDBA74' : '#C2410C' }}>
                            🔥 {hStats.streak} gün seri
                          </Text>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#EA580C' }}>
                            {hStats.streak > 0 && hStats.streak % bonusEvery === 0
                              ? `🎉 +${bonusStars}⭐ bonus kazanıldı!`
                              : `${daysLeftForBonus} gün sonra +${bonusStars}⭐ bonus`}
                          </Text>
                        </View>
                        <View style={{ height: 6, borderRadius: 99, backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#FFEDD5', overflow: 'hidden' }}>
                          <View
                            style={{
                              height: '100%',
                              width: `${Math.round(progressRatio * 100)}%`,
                              backgroundColor: '#F97316',
                              borderRadius: 99,
                            }}
                          />
                        </View>
                      </View>
                    )}

                    {/* 5-day touch-ergonomic check-in bar */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: subtleBg, borderRadius: 14, padding: 8 }}>
                      {recentDays.map((day) => {
                        const completed = isHabitCompletedOnDay(h, day);
                        const isToday = isSameDay(day, new Date());
                        return (
                          <TouchableOpacity
                            key={day.toISOString()}
                            onPress={() => handleToggleHabitDay(h, day)}
                            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                            style={{ alignItems: 'center', gap: 5, flex: 1, paddingVertical: 3 }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: isToday ? accent : textMuted }}>
                              {format(day, 'EEE', { locale: tr }).slice(0, 3)}
                            </Text>
                            <View
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 12,
                                borderWidth: 1.5,
                                borderColor: completed ? '#10B981' : isToday ? accent : borderCol,
                                backgroundColor: completed ? '#10B981' : cardBg,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {completed && <Check size={17} color="#fff" strokeWidth={3} />}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}

        {tab === 'completed' && (
          <View style={{ gap: 9 }}>
            {completedTasks.length === 0 && completedModTasks.length === 0 ? (
              <View
                style={{
                  backgroundColor: cardBg,
                  borderRadius: 24,
                  padding: 36,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: borderCol,
                }}
              >
                <Text style={{ fontSize: 40, marginBottom: 10 }}>✅</Text>
                <Text style={{ fontSize: 16, fontWeight: '800', color: textMain }}>Henüz tamamlanan görev yok</Text>
              </View>
            ) : (
              <>
                {completedTasks.map((t, idx) => renderTaskRow(t, idx, true))}
                {completedModTasks.length > 0 && (
                  <View style={{ marginTop: completedTasks.length > 0 ? 8 : 0, gap: 8 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: textMuted, letterSpacing: 0.7, paddingHorizontal: 2 }}>
                      TAMAMLANAN EZBER & NAMAZLAR ({completedModTasks.length})
                    </Text>
                    {completedModTasks.map((mt) => renderModRow(mt))}
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* Subtle Long-Press Hint Pill */}
        {(pendingTasks.length > 0 || habitsList.length > 0 || completedTasks.length > 0) && (
          <View style={{ marginTop: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 11.5, fontWeight: '600', color: textMuted, textAlign: 'center' }}>
              💡 İpucu: Görev veya alışkanlığa basılı tutarak farklı yıldız verebilir, ceza kesebilir veya düzenleyebilirsiniz.
            </Text>
          </View>
        )}

        {/* ── COMPACT FAMILY SCOREBOARD ── */}
        {familyMembers.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 2 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: textMain }}>Aile Yıldız Durumu</Text>
              <TouchableOpacity onPress={() => router.push('/rewards')}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#A78BFA' : accent }}>Ödül Panosuna Git →</Text>
              </TouchableOpacity>
            </View>
            <View style={{ backgroundColor: cardBg, borderRadius: 20, borderWidth: 1, borderColor: borderCol, overflow: 'hidden' }}>
              {familyMembers
                .slice()
                .sort((a, b) => (b.starBalance ?? 0) - (a.starBalance ?? 0))
                .map((m, idx, arr) => (
                  <View
                    key={m.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 14,
                      paddingVertical: 11,
                      borderBottomWidth: idx < arr.length - 1 ? StyleSheet.hairlineWidth : 0,
                      borderBottomColor: borderCol,
                      gap: 10,
                    }}
                  >
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 17 }}>{m.avatar || m.name[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: textMain }}>{m.name}</Text>
                      <Text style={{ fontSize: 11, color: textMuted, fontWeight: '600' }}>
                        {m.role || 'Üye'}
                      </Text>
                    </View>
                    <View style={{ backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#D97706' }}>{m.starBalance ?? 0} ⭐</Text>
                    </View>
                  </View>
                ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ─── ADD / EDIT TASK MODAL (CONNECTED TO REWARD STARS) ─── */}
      <Modal visible={formOpen} animationType="slide" transparent onRequestClose={() => setFormOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.58)', justifyContent: 'flex-end' }}
        >
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setFormOpen(false)} />
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 30,
              borderTopRightRadius: 30,
              maxHeight: '90%',
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            }}
          >
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1', alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 }}>
              <View>
                <Text style={{ color: textMain, fontWeight: '900', fontSize: 19 }}>
                  {editTask ? 'Görevi Düzenle' : 'Yeni Görev / Alışkanlık'}
                </Text>
                <Text style={{ color: textMuted, fontSize: 12, fontWeight: '600', marginTop: 1 }}>
                  Tamamlanınca yıldızlar otomatik ödül panosuna eklenir
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setFormOpen(false)}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={17} color={textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ paddingHorizontal: 20 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Quick Starter Templates (only on new task) */}
              {!editTask && (
                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.label, { color: textMuted }]}>Hazır Şablonlar (Tek Dokunuş)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                    {TASK_TEMPLATES.map((tpl) => (
                      <TouchableOpacity
                        key={tpl.title}
                        onPress={() => {
                          setFormTitle(tpl.title);
                          setFormRewardStars(tpl.stars);
                          setFormIsRecurring(tpl.recurring);
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 11,
                          backgroundColor: subtleBg,
                        }}
                      >
                        <Text style={{ fontSize: 14 }}>{tpl.emoji}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: textMain }}>{tpl.title}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#D97706' }}>+{tpl.stars}⭐</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              <Text style={[styles.label, { color: textMuted }]}>Görev Başlığı</Text>
              <TextInput
                placeholder="Örn: Odanı topla"
                value={formTitle}
                onChangeText={setFormTitle}
                style={[styles.input, { color: textMain, backgroundColor: subtleBg, marginBottom: 14 }]}
                placeholderTextColor={textMuted}
              />

              {/* Assignee Picker */}
              <Text style={[styles.label, { color: textMuted }]}>Sorumlu Kişi</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
                {familyMembers.map((member, idx) => {
                  const isSel = formAssigneeId === member.id;
                  const col = MEMBER_ACCENTS[idx % MEMBER_ACCENTS.length];
                  return (
                    <TouchableOpacity
                      key={member.id}
                      onPress={() => setFormAssigneeId(member.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 13,
                        borderWidth: 1.5,
                        borderColor: isSel ? col : borderCol,
                        backgroundColor: isSel ? `${col}1F` : subtleBg,
                      }}
                    >
                      <Text style={{ fontSize: 15 }}>{member.avatar || '👤'}</Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: isSel ? col : textMain }}>
                        {member.name.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* REWARD & PENALTY STARS PICKERS */}
              <View
                style={{
                  backgroundColor: isDark ? 'rgba(245,158,11,0.1)' : '#FFFBEB',
                  borderRadius: 16,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: isDark ? 'rgba(245,158,11,0.28)' : '#FDE68A',
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Award size={15} color="#D97706" />
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#FDE68A' : '#92400E' }}>
                      Yapılınca Ödül Yıldızı
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#D97706' }}>
                    {formRewardStars > 0 ? `+${formRewardStars} ⭐` : 'Yıldızsız'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {STAR_OPTIONS.map((amt) => {
                    const active = formRewardStars === amt;
                    return (
                      <TouchableOpacity
                        key={amt}
                        onPress={() => setFormRewardStars(amt)}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: 10,
                          alignItems: 'center',
                          backgroundColor: active ? (amt === 0 ? '#64748B' : '#F59E0B') : cardBg,
                          borderWidth: 1,
                          borderColor: active ? (amt === 0 ? '#64748B' : '#F59E0B') : borderCol,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : textMain }}>
                          {amt === 0 ? 'Yok' : `+${amt}⭐`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View
                style={{
                  backgroundColor: isDark ? 'rgba(244,63,94,0.1)' : '#FFF1F2',
                  borderRadius: 16,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: isDark ? 'rgba(244,63,94,0.28)' : '#FECDD3',
                  marginBottom: 14,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#FDA4AF' : '#BE123C' }}>
                    ⚠️ Yapılmazsa Düşülecek Yıldız
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#E11D48' }}>
                    {formPenaltyStars > 0 ? `-${formPenaltyStars} ⭐` : 'Ceza Yok'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {PENALTY_OPTIONS.map((amt) => {
                    const active = formPenaltyStars === amt;
                    return (
                      <TouchableOpacity
                        key={amt}
                        onPress={() => setFormPenaltyStars(amt)}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: 10,
                          alignItems: 'center',
                          backgroundColor: active ? (amt === 0 ? '#64748B' : '#F43F5E') : cardBg,
                          borderWidth: 1,
                          borderColor: active ? (amt === 0 ? '#64748B' : '#F43F5E') : borderCol,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : textMain }}>
                          {amt === 0 ? 'Yok' : `-${amt}⭐`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* START & END DATES + QUICK RANGE PRESETS */}
              <Text style={[styles.label, { color: textMuted }]}>Başlangıç ve Bitiş Tarihi</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                <TouchableOpacity
                  onPress={() => setShowStartDatePicker(true)}
                  style={{
                    flex: 1,
                    backgroundColor: subtleBg,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Calendar size={15} color={accent} />
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: textMuted }}>Başlangıç</Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: textMain }}>
                      {format(safeParseDate(formStartDate), 'd MMM yyyy', { locale: tr })}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setShowEndDatePicker(true)}
                  style={{
                    flex: 1,
                    backgroundColor: subtleBg,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Calendar size={15} color="#F59E0B" />
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: textMuted }}>Bitiş</Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: textMain }}>
                      {format(safeParseDate(formDueDate), 'd MMM yyyy', { locale: tr })}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 14 }}>
                {[
                  { label: 'Bugün', start: todayStr, end: todayStr },
                  { label: 'Yarın', start: format(addDays(new Date(), 1), 'yyyy-MM-dd'), end: format(addDays(new Date(), 1), 'yyyy-MM-dd') },
                  { label: '3 Gün', start: todayStr, end: format(addDays(new Date(), 2), 'yyyy-MM-dd') },
                  { label: '1 Hafta', start: todayStr, end: format(addDays(new Date(), 6), 'yyyy-MM-dd') },
                  { label: '1 Ay', start: todayStr, end: format(addDays(new Date(), 29), 'yyyy-MM-dd') },
                ].map((preset) => (
                  <TouchableOpacity
                    key={preset.label}
                    onPress={() => {
                      setFormStartDate(preset.start);
                      setFormDueDate(preset.end);
                    }}
                    style={{ backgroundColor: subtleBg, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 10 }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: accent }}>{preset.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {showStartDatePicker && (
                <DateTimePicker
                  value={safeParseDate(formStartDate)}
                  mode="date"
                  display="default"
                  onChange={(_, selectedDate) => {
                    setShowStartDatePicker(false);
                    if (selectedDate) {
                      const iso = format(selectedDate, 'yyyy-MM-dd');
                      setFormStartDate(iso);
                      if (formDueDate < iso) setFormDueDate(iso);
                    }
                  }}
                />
              )}

              {showEndDatePicker && (
                <DateTimePicker
                  value={safeParseDate(formDueDate)}
                  mode="date"
                  display="default"
                  minimumDate={safeParseDate(formStartDate)}
                  onChange={(_, selectedDate) => {
                    setShowEndDatePicker(false);
                    if (selectedDate) {
                      setFormDueDate(format(selectedDate, 'yyyy-MM-dd'));
                    }
                  }}
                />
              )}

              {/* DAY SELECTION (Available for Tasks & Habits!) */}
              <View style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.label, { color: textMuted, marginBottom: 0 }]}>Gün Seçimi</Text>
                  <View style={{ flexDirection: 'row', gap: 5 }}>
                    {[
                      { label: 'Her Gün', days: WEEK_DAYS.map((d) => d.id) },
                      { label: 'Hafta İçi', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
                      { label: 'Hafta Sonu', days: ['Sat', 'Sun'] },
                    ].map((p) => (
                      <TouchableOpacity
                        key={p.label}
                        onPress={() => setFormRecurrenceDays(p.days)}
                        style={{ backgroundColor: subtleBg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: accent }}>{p.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 5 }}>
                  {WEEK_DAYS.map((day) => {
                    const isSel = formRecurrenceDays.includes(day.id);
                    return (
                      <TouchableOpacity
                        key={day.id}
                        onPress={() =>
                          setFormRecurrenceDays((prev) =>
                            isSel ? prev.filter((x) => x !== day.id) : [...prev, day.id]
                          )
                        }
                        style={{
                          flex: 1,
                          paddingVertical: 9,
                          borderRadius: 11,
                          alignItems: 'center',
                          backgroundColor: isSel ? accent : subtleBg,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: isSel ? '#fff' : textMuted }}>
                          {day.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Recurring Habit Switch */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 14,
                  borderRadius: 16,
                  backgroundColor: subtleBg,
                  marginBottom: 12,
                }}
              >
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ color: textMain, fontWeight: '800', fontSize: 13.5 }}>Tekrarlı Alışkanlık</Text>
                  <Text style={{ color: textMuted, fontSize: 11.5, fontWeight: '600', marginTop: 1 }}>
                    Günlük yıldız + seri kilometre taşı bonusu
                  </Text>
                </View>
                <Switch
                  value={formIsRecurring}
                  onValueChange={setFormIsRecurring}
                  trackColor={{ false: isDark ? '#334155' : '#CBD5E1', true: '#10B981' }}
                  thumbColor="#fff"
                />
              </View>

              {formIsRecurring && (
                <View style={{ backgroundColor: subtleBg, borderRadius: 16, padding: 14, marginBottom: 14, gap: 12 }}>
                  <View>
                    <Text style={[styles.label, { color: textMuted }]}>Sıklık</Text>
                    <View style={{ flexDirection: 'row', backgroundColor: cardBg, padding: 3, borderRadius: 12 }}>
                      {(['daily', 'weekly', 'monthly'] as const).map((type) => (
                        <TouchableOpacity
                          key={type}
                          onPress={() => setFormRecurrenceType(type)}
                          style={{
                            flex: 1,
                            paddingVertical: 7,
                            borderRadius: 9,
                            backgroundColor: formRecurrenceType === type ? accent : 'transparent',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: formRecurrenceType === type ? '#fff' : textMuted }}>
                            {type === 'daily' ? 'Günlük' : type === 'weekly' ? 'Haftalık' : 'Aylık'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* Streak Milestone Bonus Config */}
                  <View
                    style={{
                      backgroundColor: isDark ? 'rgba(249,115,22,0.12)' : '#FFF7ED',
                      borderRadius: 13,
                      padding: 11,
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(249,115,22,0.28)' : '#FED7AA',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: isDark ? '#FDBA74' : '#C2410C', marginBottom: 8 }}>
                      🔥 Seri Bonusu Sistemi
                    </Text>

                    <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, marginBottom: 5 }}>
                      Seri Aralığı (Kaç günde bir ekstra?)
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 5, marginBottom: 10 }}>
                      {STREAK_INTERVAL_OPTIONS.map((iv) => {
                        const active = formStreakBonusEvery === iv;
                        return (
                          <TouchableOpacity
                            key={iv}
                            onPress={() => setFormStreakBonusEvery(iv)}
                            style={{
                              flex: 1,
                              paddingVertical: 7,
                              borderRadius: 9,
                              alignItems: 'center',
                              backgroundColor: active ? (iv === 0 ? '#64748B' : '#F97316') : cardBg,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#fff' : textMain }}>
                              {iv === 0 ? 'Kapalı' : `${iv} gün`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {formStreakBonusEvery > 0 && (
                      <>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, marginBottom: 5 }}>
                          Ekstra Bonus Yıldız
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 5 }}>
                          {STREAK_BONUS_OPTIONS.map((b) => {
                            const active = formStreakBonusStars === b;
                            return (
                              <TouchableOpacity
                                key={b}
                                onPress={() => setFormStreakBonusStars(b)}
                                style={{
                                  flex: 1,
                                  paddingVertical: 7,
                                  borderRadius: 9,
                                  alignItems: 'center',
                                  backgroundColor: active ? '#EA580C' : cardBg,
                                }}
                              >
                                <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#fff' : textMain }}>
                                  +{b}⭐
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </>
                    )}
                  </View>
                </View>
              )}

              {/* Subtasks */}
              <Text style={[styles.label, { color: textMuted }]}>Alt Görevler</Text>
              <View style={{ gap: 8, marginBottom: 18 }}>
                {formSubtasks.map((st, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      placeholder={`Alt görev ${idx + 1}`}
                      value={st.title}
                      onChangeText={(text) => {
                        const next = [...formSubtasks];
                        next[idx].title = text;
                        setFormSubtasks(next);
                      }}
                      style={[styles.input, { flex: 1, color: textMain, backgroundColor: subtleBg }]}
                      placeholderTextColor={textMuted}
                    />
                    <TouchableOpacity
                      onPress={() => setFormSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 14,
                        backgroundColor: 'rgba(244,63,94,0.12)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash size={16} color="#F43F5E" />
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  onPress={() => setFormSubtasks((prev) => [...prev, { title: '' }])}
                  style={{
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: `${accent}55`,
                    borderRadius: 14,
                    padding: 11,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Plus size={14} color={accent} />
                  <Text style={{ color: accent, fontSize: 12.5, fontWeight: '800' }}>Alt Görev Ekle</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: borderCol }}>
              <TouchableOpacity
                onPress={() => setFormOpen(false)}
                style={{ flex: 1, height: 48, borderRadius: 15, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: textMuted, fontWeight: '800', fontSize: 14 }}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveTask}
                activeOpacity={0.85}
                style={{ flex: 2, height: 48, borderRadius: 15, backgroundColor: accent, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14.5 }}>Kaydet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── HABIT DETAIL MODAL ─── */}
      {selectedHabit && (
        <Modal visible={isHabitDetailOpen} animationType="slide" transparent onRequestClose={() => setIsHabitDetailOpen(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.58)', justifyContent: 'flex-end' }}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsHabitDetailOpen(false)} />
            <View
              style={{
                backgroundColor: cardBg,
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                maxHeight: '88%',
                paddingTop: 10,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              }}
            >
              <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1', alignSelf: 'center', marginBottom: 14 }} />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: textMain, fontWeight: '900', fontSize: 18 }} numberOfLines={1}>
                    {selectedHabit.title}
                  </Text>
                  <Text style={{ color: textMuted, fontSize: 12, fontWeight: '600', marginTop: 1 }}>
                    {getMember(selectedHabit.assigneeId)?.name} • +{getTaskStars(selectedHabit)}⭐/gün
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsHabitDetailOpen(false)}
                  style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={17} color={textMuted} />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
                {(() => {
                  const s = calculateHabitStats(selectedHabit);
                  return (
                    <View style={{ gap: 12 }}>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <LinearGradient colors={['#6366F1', '#7C3AED']} style={{ flex: 1, padding: 15, borderRadius: 18, alignItems: 'center' }}>
                          <TrendingUp size={18} color="#fff" />
                          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 22, marginTop: 6 }}>{s.score}%</Text>
                          <Text style={{ color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 11 }}>Alışkanlık Skoru</Text>
                        </LinearGradient>
                        <LinearGradient colors={['#F97316', '#EF4444']} style={{ flex: 1, padding: 15, borderRadius: 18, alignItems: 'center' }}>
                          <Flame size={18} color="#fff" />
                          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 22, marginTop: 6 }}>{s.streak}</Text>
                          <Text style={{ color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 11 }}>Güncel Seri</Text>
                        </LinearGradient>
                      </View>

                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: subtleBg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Trophy size={16} color="#F59E0B" />
                          <View>
                            <Text style={{ color: textMuted, fontSize: 10.5, fontWeight: '700' }}>En İyi Seri</Text>
                            <Text style={{ color: textMain, fontWeight: '900', fontSize: 14.5 }}>{s.bestStreak} Gün</Text>
                          </View>
                        </View>
                        <View style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: subtleBg, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Check size={16} color="#10B981" />
                          <View>
                            <Text style={{ color: textMuted, fontSize: 10.5, fontWeight: '700' }}>Toplam</Text>
                            <Text style={{ color: textMain, fontWeight: '900', fontSize: 14.5 }}>{s.totalCompletions} Defa</Text>
                          </View>
                        </View>
                      </View>

                      {(selectedHabit.streakBonusEvery ?? 3) > 0 && (
                        <View style={{ padding: 12, borderRadius: 16, backgroundColor: isDark ? 'rgba(249,115,22,0.12)' : '#FFF7ED', borderWidth: 1, borderColor: isDark ? 'rgba(249,115,22,0.28)' : '#FED7AA' }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#EA580C' }}>
                            🔥 Seri Hedefi: Her {selectedHabit.streakBonusEvery ?? 3} günde +{selectedHabit.streakBonusStars ?? 3}⭐ ekstra bonus!
                          </Text>
                        </View>
                      )}

                      <View style={{ paddingTop: 6, marginBottom: 14 }}>
                        <Text style={{ color: textMain, fontWeight: '800', fontSize: 14, marginBottom: 10 }}>Son 28 Gün</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' }}>
                          {Array.from({ length: 28 }).map((_, i) => {
                            const d = subDays(new Date(), 27 - i);
                            const completed = isHabitCompletedOnDay(selectedHabit, d);
                            const isToday = isSameDay(d, new Date());
                            return (
                              <TouchableOpacity
                                key={d.toISOString()}
                                onPress={() => handleToggleHabitDay(selectedHabit, d)}
                                style={{
                                  width: (width - 84) / 7,
                                  height: 32,
                                  borderRadius: 9,
                                  backgroundColor: completed ? '#10B981' : subtleBg,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderWidth: isToday && !completed ? 1.5 : 0,
                                  borderColor: accent,
                                }}
                              >
                                {completed ? (
                                  <Check size={13} color="#fff" strokeWidth={3} />
                                ) : (
                                  <Text style={{ fontSize: 10, fontWeight: '700', color: textMuted }}>{d.getDate()}</Text>
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                  );
                })()}
              </ScrollView>

              <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: borderCol }}>
                <TouchableOpacity
                  onPress={() => {
                    const target = selectedHabit;
                    setIsHabitDetailOpen(false);
                    openTaskActionSheet(target);
                  }}
                  style={{ flex: 1.3, height: 46, borderRadius: 14, backgroundColor: `${accent}1A`, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}
                >
                  <Star size={15} color={accent} />
                  <Text style={{ color: accent, fontWeight: '800', fontSize: 13 }}>Özel Yıldız / Ceza</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setIsHabitDetailOpen(false);
                    handleOpenEditModal(selectedHabit);
                  }}
                  style={{ flex: 1, height: 46, borderRadius: 14, backgroundColor: subtleBg, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}
                >
                  <Edit2 size={14} color={textMain} />
                  <Text style={{ color: textMain, fontWeight: '800', fontSize: 13 }}>Düzenle</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setIsHabitDetailOpen(false);
                    handleDeleteTask(selectedHabit.id);
                  }}
                  style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(244,63,94,0.12)', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Trash2 size={16} color="#F43F5E" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ─── FLEXIBLE LONG-PRESS QUICK ACTION SHEET ─── */}
      <Modal visible={actionTask !== null} animationType="slide" transparent onRequestClose={() => setActionTask(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.6)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setActionTask(null)} />
          {actionTask && (
            <View
              style={{
                backgroundColor: cardBg,
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                padding: 20,
                paddingBottom: Math.max(insets.bottom, 18) + 10,
                maxHeight: '88%',
              }}
            >
              <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1', alignSelf: 'center', marginBottom: 14 }} />

              {/* Header */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: textMain }} numberOfLines={2}>
                    {actionTask.title}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: textMuted, marginTop: 2 }}>
                    {getMember(actionTask.assigneeId)?.avatar || '👤'} {getMember(actionTask.assigneeId)?.name || 'Üye'} •{' '}
                    {actionTask.isRecurring ? 'Alışkanlık' : actionTask.completed ? 'Tamamlandı' : 'Bekleyen Görev'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setActionTask(null)}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} color={textMuted} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {/* Section 1: Complete with Flexible Stars */}
                <View
                  style={{
                    backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5',
                    borderRadius: 20,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(16,185,129,0.28)' : '#A7F3D0',
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: isDark ? '#6EE7B7' : '#065F46' }}>
                      ⭐ Farklı Yıldız ile Tamamla
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => setActionCustomReward((v) => Math.max(0, v - 1))}
                        style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: cardBg, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Minus size={14} color={textMain} />
                      </TouchableOpacity>
                      <Text style={{ minWidth: 42, textAlign: 'center', fontSize: 15, fontWeight: '900', color: '#059669' }}>
                        +{actionCustomReward}⭐
                      </Text>
                      <TouchableOpacity
                        onPress={() => setActionCustomReward((v) => Math.min(25, v + 1))}
                        style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: cardBg, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={14} color={textMain} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {[1, 2, 3, 5, 10].map((amt) => {
                      const active = actionCustomReward === amt;
                      return (
                        <TouchableOpacity
                          key={amt}
                          onPress={() => setActionCustomReward(amt)}
                          style={{
                            flex: 1,
                            height: 36,
                            borderRadius: 10,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active ? '#10B981' : cardBg,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : textMain }}>+{amt}⭐</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    onPress={handleActionCompleteWithStars}
                    disabled={actionBusy}
                    activeOpacity={0.85}
                    style={{
                      height: 46,
                      borderRadius: 14,
                      backgroundColor: '#10B981',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      gap: 7,
                    }}
                  >
                    <Check size={18} color="#fff" strokeWidth={3} />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14.5 }}>
                      {actionTask.isRecurring ? 'Bugünü Tamamla' : 'Tamamlandı İşaretle'} ({actionCustomReward > 0 ? `+${actionCustomReward}⭐` : 'Yıldızsız'})
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Section 2: Deduct Flexible Penalty Stars */}
                <View
                  style={{
                    backgroundColor: isDark ? 'rgba(244,63,94,0.12)' : '#FFF1F2',
                    borderRadius: 20,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(244,63,94,0.28)' : '#FECDD3',
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: isDark ? '#FDA4AF' : '#9F1239' }}>
                      ⚠️ Yapılmadı / Ceza Yıldızı Kes
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => setActionCustomPenalty((v) => Math.max(1, v - 1))}
                        style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: cardBg, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Minus size={14} color={textMain} />
                      </TouchableOpacity>
                      <Text style={{ minWidth: 42, textAlign: 'center', fontSize: 15, fontWeight: '900', color: '#E11D48' }}>
                        -{actionCustomPenalty}⭐
                      </Text>
                      <TouchableOpacity
                        onPress={() => setActionCustomPenalty((v) => Math.min(25, v + 1))}
                        style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: cardBg, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={14} color={textMain} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {[1, 2, 3, 5, 10].map((amt) => {
                      const active = actionCustomPenalty === amt;
                      return (
                        <TouchableOpacity
                          key={amt}
                          onPress={() => setActionCustomPenalty(amt)}
                          style={{
                            flex: 1,
                            height: 36,
                            borderRadius: 10,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active ? '#F43F5E' : cardBg,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : textMain }}>-{amt}⭐</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    onPress={handleActionPenalizeWithStars}
                    disabled={actionBusy}
                    activeOpacity={0.85}
                    style={{
                      height: 46,
                      borderRadius: 14,
                      backgroundColor: '#F43F5E',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      gap: 7,
                    }}
                  >
                    <Minus size={17} color="#fff" strokeWidth={3} />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14.5 }}>
                      Yapılmadı: -{actionCustomPenalty}⭐ Düş
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Section 3: Quick Management Buttons */}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                  <TouchableOpacity
                    onPress={() => {
                      const t = actionTask;
                      setActionTask(null);
                      handleOpenEditModal(t);
                    }}
                    style={{
                      flex: 1,
                      height: 46,
                      borderRadius: 14,
                      backgroundColor: subtleBg,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Edit2 size={15} color={textMain} />
                    <Text style={{ fontWeight: '800', fontSize: 13.5, color: textMain }}>Düzenle</Text>
                  </TouchableOpacity>

                  {actionTask.completed && !actionTask.isRecurring && (
                    <TouchableOpacity
                      onPress={() => {
                        const t = actionTask;
                        setActionTask(null);
                        handleToggleTaskCompletion(t);
                      }}
                      style={{
                        flex: 1,
                        height: 46,
                        borderRadius: 14,
                        backgroundColor: subtleBg,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Text style={{ fontWeight: '800', fontSize: 13, color: accent }}>↩ Bekleyene Al</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    onPress={() => {
                      const id = actionTask.id;
                      setActionTask(null);
                      handleDeleteTask(id);
                    }}
                    style={{
                      flex: 0.75,
                      height: 46,
                      borderRadius: 14,
                      backgroundColor: 'rgba(244,63,94,0.12)',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Trash2 size={15} color="#F43F5E" />
                    <Text style={{ fontWeight: '800', fontSize: 13.5, color: '#F43F5E' }}>Sil</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );

  // ── CLEAN ROW RENDERERS ──
  function renderTaskRow(task: Task, idx: number, isCompleted: boolean) {
    const assignee = getMember(task.assigneeId);
    const stars = getTaskStars(task);
    const penalty = getTaskPenaltyStars(task);
    const hasSubtasks = task.subtasks && task.subtasks.length > 0;
    const completedSubCount = task.subtasks ? task.subtasks.filter((st) => st.completed).length : 0;
    const daysSummary = formatSelectedDaysSummary(task.recurrenceDays);
    const missedToday = (task.missedDates || []).includes(todayStr);

    const dateLabel =
      task.startDate && task.dueDate && task.startDate !== task.dueDate
        ? `${format(safeParseDate(task.startDate), 'd MMM', { locale: tr })} - ${format(safeParseDate(task.dueDate), 'd MMM', { locale: tr })}`
        : task.dueDate
        ? format(safeParseDate(task.dueDate), 'd MMM', { locale: tr })
        : '';

    return (
      <View
        key={task.id}
        style={{
          backgroundColor: cardBg,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: borderCol,
          opacity: isCompleted ? 0.65 : 1,
          overflow: 'hidden',
        }}
      >
        <View style={{ padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <TouchableOpacity
            onPress={() => handleToggleTaskCompletion(task)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
            activeOpacity={0.75}
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              borderWidth: 2,
              borderColor: isCompleted ? '#10B981' : accent,
              backgroundColor: isCompleted ? '#10B981' : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isCompleted && <Check size={16} color="#fff" strokeWidth={3} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={{ flex: 1, paddingVertical: 2 }}
            onPress={() => openTaskActionSheet(task)}
            onLongPress={() => openTaskActionSheet(task)}
            delayLongPress={240}
            activeOpacity={0.75}
          >
            <Text
              style={{
                fontWeight: '700',
                fontSize: 14.5,
                color: isCompleted ? textMuted : textMain,
                textDecorationLine: isCompleted ? 'line-through' : 'none',
              }}
              numberOfLines={2}
            >
              {task.title}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4, flexWrap: 'wrap' }}>
              {assignee && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted }}>
                  {assignee.avatar || '👤'} {assignee.name.split(' ')[0]}
                </Text>
              )}
              {dateLabel && !isCompleted && (
                <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted }}>• {dateLabel}</Text>
              )}
              {daysSummary && !isCompleted && (
                <Text style={{ fontSize: 11, fontWeight: '700', color: accent }}>• {daysSummary}</Text>
              )}
              {hasSubtasks && !isCompleted && (
                <Text style={{ fontSize: 11, fontWeight: '700', color: accent }}>
                  • {completedSubCount}/{task.subtasks?.length} adım
                </Text>
              )}
              {missedToday && !isCompleted && (
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#F43F5E' }}>• Yapılmadı (-{penalty}⭐)</Text>
              )}
            </View>
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {stars > 0 && (
              <TouchableOpacity
                onPress={() => openTaskActionSheet(task)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={{
                  backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7',
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  borderRadius: 10,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#D97706' }}>+{stars}⭐</Text>
              </TouchableOpacity>
            )}

            {isCompleted && (
              <TouchableOpacity
                onPress={() => handleToggleTaskCompletion(task)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: subtleBg,
                }}
              >
                <RotateCcw size={12} color={textMain} />
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: textMain }}>Geri Al</Text>
              </TouchableOpacity>
            )}

            {!isCompleted && missedToday && (
              <TouchableOpacity
                onPress={() => handleUndoMissedTask(task)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 3,
                  paddingHorizontal: 8,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: subtleBg,
                }}
              >
                <RotateCcw size={11} color={textMain} />
                <Text style={{ fontSize: 11, fontWeight: '800', color: textMain }}>Geri Al</Text>
              </TouchableOpacity>
            )}

            {!isCompleted && penalty > 0 && (
              <TouchableOpacity
                onPress={() => handleDeductMissedTask(task, false)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                activeOpacity={0.78}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: missedToday ? 'rgba(244,63,94,0.22)' : 'rgba(244,63,94,0.1)',
                  borderWidth: 1,
                  borderColor: 'rgba(244,63,94,0.28)',
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#F43F5E' }}>-{penalty}⭐</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {hasSubtasks && !isCompleted && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 11, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: borderCol, gap: 6, marginLeft: 34 }}>
            {task.subtasks?.map((st) => (
              <TouchableOpacity
                key={st.id}
                onPress={() => handleToggleSubtask(task, st.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 }}
              >
                {st.completed ? <CheckCircle2 size={15} color="#10B981" /> : <Circle size={15} color={textMuted} />}
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: st.completed ? textMuted : textMain,
                    textDecorationLine: st.completed ? 'line-through' : 'none',
                    flex: 1,
                  }}
                >
                  {st.title}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    );
  }

  function renderModRow(mt: any) {
    const assignee = getMember(mt.assigneeId);
    const Icon = mt.icon;
    const isDone = !!mt.isCompleted;

    return (
      <TouchableOpacity
        key={mt.id}
        onPress={mt.onToggle}
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        activeOpacity={0.78}
        style={{
          backgroundColor: cardBg,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: isDone ? 'rgba(16,185,129,0.28)' : borderCol,
          opacity: isDone ? 0.85 : 1,
          padding: 13,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 11,
        }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 10,
            borderWidth: 2,
            borderColor: isDone ? '#10B981' : mt.accent,
            backgroundColor: isDone ? '#10B981' : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isDone && <Check size={15} color="#fff" strokeWidth={3} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontWeight: '700',
              fontSize: 14,
              color: isDone ? textMuted : textMain,
              textDecorationLine: isDone ? 'line-through' : 'none',
            }}
            numberOfLines={1}
          >
            {mt.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
            <Icon size={11} color={mt.accent} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: mt.accent }}>{mt.module}</Text>
            {assignee && (
              <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted }}>
                • {assignee.avatar || '👤'} {assignee.name.split(' ')[0]}
              </Text>
            )}
          </View>
        </View>
        {isDone ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: subtleBg,
              paddingHorizontal: 9,
              paddingVertical: 5,
              borderRadius: 9,
            }}
          >
            <RotateCcw size={12} color={textMain} />
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: textMain }}>Geri Al</Text>
          </View>
        ) : (
          <View style={{ backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9 }}>
            <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#D97706' }}>+{mt.stars}⭐</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    borderRadius: 14,
    height: 46,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '600',
  },
});
