import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { format, addDays, addMonths, addWeeks, isBefore, isSameDay, isToday, parseISO, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  AppButton,
  Chip,
  EmptyState,
  HeaderAction,
  ProgressBar,
  ScreenHeader,
  TextField,
} from '../components/ui';
import { useAppTheme } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import { addTask, deleteTask, onTasksUpdate, updateHabitCompletion } from '../lib/dataService';
import type { Task } from '../lib/data';

function recurrenceLabel(t?: Task['recurrenceType']): string {
  if (t === 'monthly') return 'Aylık';
  if (t === 'weekly') return 'Haftalık';
  return 'Günlük';
}

const WEEK_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAY_ID_NAMES: Record<string, string> = {
  Mon: 'Pazartesi',
  Tue: 'Salı',
  Wed: 'Çarşamba',
  Thu: 'Perşembe',
  Fri: 'Cuma',
  Sat: 'Cumartesi',
  Sun: 'Pazar',
};

function HabitCalendarModal({
  habit,
  onClose,
  onToggleDate,
}: {
  habit: Task | null;
  onClose: () => void;
  onToggleDate: (habit: Task, date: Date) => void | Promise<void>;
}) {
  const { theme, isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [calendarDate, setCalendarDate] = useState(new Date());

  useEffect(() => {
    if (habit) setCalendarDate(new Date());
  }, [habit?.id]);

  if (!habit) return null;

  const parsedStart = habit.dueDate ? parseISO(habit.dueDate) : new Date(0);
  const habitStartDate = Number.isNaN(parsedStart.getTime()) ? new Date(0) : parsedStart;
  const isWeekly =
    habit.recurrenceType === 'weekly' && (habit.recurrenceDays?.length || 0) > 0;

  const weekStart = startOfWeek(calendarDate, { weekStartsOn: 1 });
  const weekEnd = addDays(weekStart, 6);
  const monthlyStart = startOfMonth(calendarDate);
  const gridStart = startOfWeek(monthlyStart, { weekStartsOn: 1 });
  const monthDays = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weekHeaders = WEEK_ORDER.map((_, i) =>
    format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i), 'EEE', { locale: tr })
  );

  const weeklyItems = WEEK_ORDER.filter((d) => habit.recurrenceDays?.includes(d)).map((dayId) => {
    const date = addDays(weekStart, WEEK_ORDER.indexOf(dayId));
    const key = format(date, 'yyyy-MM-dd');
    return {
      dayId,
      date,
      name: DAY_ID_NAMES[dayId] || dayId,
      completed: habit.completedDates?.includes(key) || false,
      selectable: !isBefore(date, subDays(habitStartDate, 1)),
    };
  });

  const completedInView = isWeekly
    ? weeklyItems.filter((w) => w.completed).length
    : monthDays.filter((d) => habit.completedDates?.includes(format(d, 'yyyy-MM-dd'))).length;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View
          style={[
            styles.detailSheet,
            {
              backgroundColor: theme.card,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          <View style={styles.sheetHandle} />
          <View style={styles.detailHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetTitle, { color: theme.textPrimary }]} numberOfLines={2}>
                {habit.title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSecondary }}>
                  {recurrenceLabel(habit.recurrenceType)} • +{habit.points || 10} XP
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Flame size={12} color="#f97316" />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#f97316' }}>
                    {habit.streak || 0} gün seri
                  </Text>
                </View>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Kapat">
              <X size={20} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.calendarNav,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : theme.bg, borderColor: theme.cardBorder },
            ]}
          >
            <TouchableOpacity
              onPress={() =>
                setCalendarDate((d) => (isWeekly ? subWeeks(d, 1) : subMonths(d, 1)))
              }
              style={styles.navBtn}
              accessibilityLabel="Önceki"
            >
              <ChevronLeft size={18} color={theme.textPrimary} />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary }}>
                {isWeekly
                  ? `${format(weekStart, 'd MMM', { locale: tr })} - ${format(weekEnd, 'd MMM yyyy', { locale: tr })}`
                  : format(calendarDate, 'MMMM yyyy', { locale: tr })}
              </Text>
              <TouchableOpacity onPress={() => setCalendarDate(new Date())}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.primary, marginTop: 2 }}>
                  {isWeekly ? 'Bu Hafta' : 'Bugün'}
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() =>
                setCalendarDate((d) => (isWeekly ? addWeeks(d, 1) : addMonths(d, 1)))
              }
              style={styles.navBtn}
              accessibilityLabel="Sonraki"
            >
              <ChevronRight size={18} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 14 }}>
            {isWeekly ? (
              <View style={{ gap: 8 }}>
                {weeklyItems.map((item) => (
                  <TouchableOpacity
                    key={item.dayId}
                    disabled={!item.selectable}
                    activeOpacity={0.75}
                    onPress={() => onToggleDate(habit, item.date)}
                    style={[
                      styles.weeklyRow,
                      {
                        backgroundColor: item.completed
                          ? isDark
                            ? 'rgba(16,185,129,0.14)'
                            : '#ecfdf5'
                          : isDark
                            ? 'rgba(255,255,255,0.03)'
                            : theme.bg,
                        borderColor: item.completed
                          ? 'rgba(16,185,129,0.4)'
                          : theme.cardBorder,
                        opacity: item.selectable ? 1 : 0.45,
                      },
                    ]}
                  >
                    <View>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: item.completed ? (isDark ? '#6ee7b7' : '#047857') : theme.textPrimary }}>
                        {item.name}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                        {format(item.date, 'd MMMM yyyy', { locale: tr })}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.dayCheck,
                        {
                          backgroundColor: item.completed ? '#10b981' : 'transparent',
                          borderColor: item.completed ? '#10b981' : theme.cardBorder,
                        },
                      ]}
                    >
                      {item.completed ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
                  {weekHeaders.map((label, i) => (
                    <View key={i} style={styles.monthHeaderCell}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>
                        {label}
                      </Text>
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {monthDays.map((day) => {
                    const key = format(day, 'yyyy-MM-dd');
                    const completed = habit.completedDates?.includes(key) || false;
                    const selectable = !isBefore(day, subDays(habitStartDate, 1));
                    const isMonthDay = day.getMonth() === monthlyStart.getMonth();
                    const relevant =
                      habit.recurrenceType === 'monthly'
                        ? day.getDate() === habitStartDate.getDate()
                        : true;
                    const missed =
                      selectable && relevant && !completed && isBefore(day, new Date()) && !isSameDay(day, new Date());
                    const tappable = selectable && relevant;
                    return (
                      <TouchableOpacity
                        key={key}
                        disabled={!tappable}
                        activeOpacity={0.7}
                        onPress={() => onToggleDate(habit, day)}
                        style={[
                          styles.monthCell,
                          {
                            borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)',
                            opacity: !tappable ? 0.32 : isMonthDay ? 1 : 0.45,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '800',
                            color: isToday(day)
                              ? colors.primary
                              : completed
                                ? isDark
                                  ? '#6ee7b7'
                                  : '#047857'
                                : theme.textPrimary,
                          }}
                        >
                          {format(day, 'd')}
                        </Text>
                        <View style={styles.monthCellIcon}>
                          {completed ? (
                            <View style={styles.completedCircle}>
                              <Check size={13} color="#fff" strokeWidth={3} />
                            </View>
                          ) : missed ? (
                            <View style={[styles.missedCircle, { borderColor: '#f43f5e' }]}>
                              <X size={12} color="#f43f5e" strokeWidth={2.5} />
                            </View>
                          ) : isToday(day) ? (
                            <View style={[styles.todayDot, { backgroundColor: colors.primary }]} />
                          ) : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <View style={[styles.legendDot, { backgroundColor: '#10b981' }]} />
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>Tamamlandı</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <View style={[styles.legendDot, { backgroundColor: '#f43f5e' }]} />
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>Kaçırıldı</Text>
                  </View>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginLeft: 'auto' }}>
                    Bu görünümde {completedInView} tamamlanan gün
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function HabitsScreen() {
  const { familyMembers, familyId, user } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [habits, setHabits] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newPoints, setNewPoints] = useState('10');
  const [titleError, setTitleError] = useState('');
  const [saving, setSaving] = useState(false);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const allMembers = useMemo(() => {
    if (familyMembers.length > 0) return familyMembers;
    if (user) {
      return [
        {
          id: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'Ben',
          avatar: '👤',
          color: colors.primary,
        } as any,
      ];
    }
    return [];
  }, [familyMembers, user, colors.primary]);

  useEffect(() => {
    if (!selectedMemberId && allMembers.length > 0) {
      setSelectedMemberId(allMembers[0].id);
    }
  }, [allMembers, selectedMemberId]);

  useEffect(() => {
    if (!familyId) {
      setHabits([]);
      setLoading(false);
      return;
    }
    let unsubscribe: any;
    try {
      unsubscribe = onTasksUpdate((data: Task[]) => {
        setHabits(data || []);
        setLoading(false);
      }, familyId);
    } catch (e) {
      console.error('Error fetching habits:', e);
      setLoading(false);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [familyId]);

  const memberHabits = useMemo(
    () => habits.filter((t) => t.isRecurring && (!selectedMemberId || t.assigneeId === selectedMemberId)),
    [habits, selectedMemberId]
  );

  const completedCount = memberHabits.filter((h) => h.completedDates?.includes(todayStr)).length;
  const progressPercent =
    memberHabits.length > 0 ? Math.round((completedCount / memberHabits.length) * 100) : 0;

  const selectedMember = allMembers.find((m) => m.id === selectedMemberId);
  const detailHabit = useMemo(
    () => habits.find((h) => h.id === detailHabitId) || null,
    [habits, detailHabitId]
  );

  const toggleHabit = async (habit: Task, isCurrentlyCompleted: boolean) => {
    try {
      await updateHabitCompletion(habit.id, new Date(), !isCurrentlyCompleted);
    } catch (e) {
      notify('Hata', 'Alışkanlık güncellenemedi.');
    }
  };

  const toggleHabitDate = async (habit: Task, date: Date) => {
    const key = format(date, 'yyyy-MM-dd');
    const isCurrentlyCompleted = habit.completedDates?.includes(key) || false;
    try {
      await updateHabitCompletion(habit.id, date, !isCurrentlyCompleted);
    } catch (e) {
      notify('Hata', 'İşaretleme sırasında bir sorun oluştu.');
    }
  };

  const handleDelete = (habit: Task) => {
    const runDelete = async () => {
      try {
        await deleteTask(habit.id);
      } catch (e) {
        notify('Hata', 'Alışkanlık silinemedi.');
      }
    };
    const message = `"${habit.title}" silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Alışkanlığı Sil', message, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const openModal = () => {
    setNewTitle('');
    setNewPoints('10');
    setTitleError('');
    setModalOpen(true);
  };

  const handleAddHabit = async () => {
    const cleanTitle = newTitle.trim();
    if (cleanTitle.length < 2) {
      setTitleError('Alışkanlık adı en az 2 karakter olmalıdır.');
      return;
    }
    if (!selectedMemberId || !familyId) {
      notify('Hata', 'Aile veya üye bilgisi bulunamadı.');
      return;
    }
    try {
      setSaving(true);
      await addTask({
        title: cleanTitle,
        completed: false,
        dueDate: todayStr,
        assigneeId: selectedMemberId,
        points: Math.max(1, parseInt(newPoints, 10) || 10),
        category: 'Kişisel',
        isRecurring: true,
        recurrenceType: 'daily',
        completedDates: [],
        streak: 0,
      });
      setModalOpen(false);
    } catch (e: any) {
      notify('Hata', e?.message || 'Alışkanlık eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top']}>
      <ScreenHeader
        title="Alışkanlıklar"
        subtitle="Günlük rutinler ve seriler"
        icon={<Flame size={19} color="#fff" />}
        iconColors={['#f97316', '#ea580c']}
        right={
          <HeaderAction label="Yeni alışkanlık ekle" onPress={openModal} tint="#f97316" variant="solid">
            <Plus size={20} color="#fff" />
          </HeaderAction>
        }
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        {allMembers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 14 }}
          >
            {allMembers.map((m) => (
              <Chip
                key={m.id}
                label={m.name}
                emoji={m.avatar || '🙂'}
                active={selectedMemberId === m.id}
                color="#7c3aed"
                onPress={() => setSelectedMemberId(m.id)}
              />
            ))}
          </ScrollView>
        ) : null}

        {/* Bugünkü ilerleme */}
        <LinearGradient
          colors={['#7c3aed', '#4f46e5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <CalendarDays size={14} color="rgba(255,255,255,0.75)" />
              <Text style={styles.heroLabel}>
                {format(new Date(), 'd MMMM dddd', { locale: tr })}
              </Text>
            </View>
            <Text style={styles.heroTitle}>Bugünkü İlerleme</Text>
            <Text style={styles.heroSubtitle}>
              {selectedMember ? `${selectedMember.name} • ` : ''}
              {completedCount} / {memberHabits.length} tamamlandı
            </Text>
            <View style={{ marginTop: 14 }}>
              <ProgressBar
                value={progressPercent}
                height={8}
                color="#ffffff"
                trackColor="rgba(255,255,255,0.24)"
              />
            </View>
          </View>
          <View style={styles.progressRing}>
            <Text style={styles.progressRingText}>{progressPercent}%</Text>
          </View>
        </LinearGradient>

        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Günlük Rutinler</Text>
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
            {memberHabits.length} alışkanlık
          </Text>
        </View>

        {memberHabits.length === 0 ? (
          <EmptyState
            icon={<Target size={28} color="#8b5cf6" />}
            accent="#8b5cf6"
            title="Henüz alışkanlık yok"
            description={
              selectedMember
                ? `${selectedMember.name} için ilk günlük rutinini ekle ve seri kazanmaya başla.`
                : 'İlk günlük rutinini ekle ve seri kazanmaya başla.'
            }
            action={
              <AppButton
                title="Yeni Alışkanlık Ekle"
                icon={<Plus size={18} color="#fff" />}
                onPress={openModal}
                variant="primary"
              />
            }
          />
        ) : (
          <View style={{ gap: 10 }}>
            {memberHabits.map((habit) => {
              const isCompleted = habit.completedDates?.includes(todayStr) || false;
              const streak = habit.streak || 0;
              return (
                <TouchableOpacity
                  key={habit.id}
                  activeOpacity={0.82}
                  onPress={() => toggleHabit(habit, isCompleted)}
                  style={[
                    styles.habitCard,
                    {
                      backgroundColor: isCompleted
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.12)'
                          : '#ecfdf5'
                        : theme.card,
                      borderColor: isCompleted
                        ? 'rgba(16, 185, 129, 0.35)'
                        : theme.cardBorder,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      {
                        backgroundColor: isCompleted ? '#10b981' : 'transparent',
                        borderColor: isCompleted ? '#10b981' : theme.cardBorder,
                        borderWidth: 2,
                      },
                    ]}
                  >
                    {isCompleted ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 15,
                        fontWeight: '800',
                        color: isCompleted
                          ? isDark
                            ? '#6ee7b7'
                            : '#047857'
                          : theme.textPrimary,
                        textDecorationLine: isCompleted ? 'line-through' : 'none',
                        letterSpacing: -0.2,
                      }}
                    >
                      {habit.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Flame size={13} color="#f97316" />
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textSecondary }}>
                          {streak} gün seri
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Sparkles size={12} color="#8b5cf6" />
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textSecondary }}>
                          +{habit.points || 10} XP
                        </Text>
                      </View>
                      <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>
                        {recurrenceLabel(habit.recurrenceType)}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      setDetailHabitId(habit.id);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${habit.title} takvim görünümü`}
                    style={styles.deleteBtn}
                  >
                    <CalendarDays size={17} color={theme.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      handleDelete(habit);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${habit.title} alışkanlığını sil`}
                    style={styles.deleteBtn}
                  >
                    <Trash2 size={17} color={theme.textMuted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Yeni alışkanlık modalı */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setModalOpen(false)}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.card,
                paddingBottom: Math.max(insets.bottom, 18) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>Yeni Alışkanlık</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginBottom: 16 }}>
              {selectedMember ? `${selectedMember.name} için ` : ''}günlük olarak tekrarlanır.
            </Text>
            <TextField
              label="Alışkanlık Adı"
              placeholder="Örn: Günde 20 sayfa kitap oku"
              value={newTitle}
              onChangeText={(v) => {
                setNewTitle(v);
                if (titleError) setTitleError('');
              }}
              autoFocus
              error={titleError}
              containerStyle={{ marginBottom: 14 }}
            />
            <TextField
              label="XP Puanı"
              placeholder="10"
              value={newPoints}
              onChangeText={setNewPoints}
              keyboardType="number-pad"
              containerStyle={{ marginBottom: 18 }}
            />
            <AppButton
              title="Alışkanlığı Kaydet"
              loadingTitle="Kaydediliyor..."
              onPress={handleAddHabit}
              loading={saving}
              disabled={saving}
              size="lg"
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <HabitCalendarModal
        habit={detailHabit}
        onClose={() => setDetailHabitId(null)}
        onToggleDate={toggleHabitDate}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 26,
    padding: 18,
    marginBottom: 20,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.78)',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
    marginTop: 2,
  },
  progressRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#fff',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  habitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 6,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(2, 6, 23, 0.55)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.45)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  detailSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '90%',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148,163,184,0.14)',
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginTop: 14,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weeklyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dayCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthHeaderCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 6,
  },
  monthCell: {
    width: '14.2857%',
    aspectRatio: 1,
    borderWidth: 0.5,
    padding: 4,
    alignItems: 'center',
  },
  monthCellIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
  },
  missedCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
