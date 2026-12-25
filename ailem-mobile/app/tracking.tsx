import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format, startOfWeek, addDays, subDays, isSameDay, isFuture } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Flame,
  Video as VideoIcon,
} from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import {
  onBooksUpdate,
  onUserLibrariesUpdate,
  onTasksUpdate,
  onVideosUpdate,
  onMemorizationItemsUpdate,
  onMemorizationProgressUpdate,
  onDailyTrackingsUpdate,
  setDailyTrackingStatus,
} from '../lib/dataService';
import type {
  Book as BookType,
  UserLibrary,
  FamilyMember,
  Task,
  Video,
  MemorizationItem,
  MemorizationProgress,
  DailyTracking,
  TrackableItemType,
} from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  Card,
  Chip,
  EmptyState,
  IconTile,
  ScreenHeader,
  SectionHeader,
} from '../components/ui';

type TrackableItem = {
  id: string;
  type: TrackableItemType;
  title: string;
  icon: any;
  color: string;
  bgColor: string;
  label: string;
};

export default function TrackingScreen() {
  const { familyId, familyMembers, user } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [loading, setLoading] = useState(true);

  const [books, setBooks] = useState<BookType[]>([]);
  const [userLibraries, setUserLibraries] = useState<UserLibrary[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [memorizationItems, setMemorizationItems] = useState<MemorizationItem[]>([]);
  const [memorizationProgress, setMemorizationProgress] = useState<MemorizationProgress[]>([]);
  const [dailyTrackings, setDailyTrackings] = useState<DailyTracking[]>([]);

  const members = useMemo(() => {
    if (familyMembers.length > 0) return familyMembers;
    if (user) {
      return [
        {
          id: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'Ben',
          role: 'Ebeveyn',
          color: colors.primary,
          avatar: '👤',
        } as any,
      ];
    }
    return [];
  }, [familyMembers, user, colors.primary]);

  useEffect(() => {
    if (!selectedMember && members.length > 0) {
      const child = members.find((m: any) => String(m.role || '').includes('Çocuk'));
      setSelectedMember(child || members[0]);
    }
  }, [members, selectedMember]);

  useEffect(() => {
    if (!selectedMember || !familyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let unsubBooks: any = () => {};
    let unsubLibraries: any = () => {};
    let unsubTasks: any = () => {};
    let unsubVideos: any = () => {};
    let unsubMemorizationItems: any = () => {};
    let unsubMemorizationProgress: any = () => {};
    let unsubDailyTrackings: any = () => {};

    try {
      unsubBooks = onBooksUpdate((data) => setBooks(data || []), false, familyId);
      unsubLibraries = onUserLibrariesUpdate(familyId, (data) => setUserLibraries(data || []));
      unsubTasks = onTasksUpdate((data) => setTasks(data || []), familyId);
      unsubVideos = onVideosUpdate((data) => setVideos(data || []), false, familyId);
      unsubMemorizationItems = onMemorizationItemsUpdate((data) => setMemorizationItems(data || []), familyId);
      unsubMemorizationProgress = onMemorizationProgressUpdate((data) => setMemorizationProgress(data || []), familyId);
      unsubDailyTrackings = onDailyTrackingsUpdate(familyId, selectedMember.id, (data) => {
        setDailyTrackings(data || []);
        setLoading(false);
      });
    } catch (e) {
      console.error('Error loading tracking data:', e);
      setLoading(false);
    }

    return () => {
      [unsubBooks, unsubLibraries, unsubTasks, unsubVideos, unsubMemorizationItems, unsubMemorizationProgress, unsubDailyTrackings].forEach((u) => {
        if (typeof u === 'function') u();
      });
    };
  }, [selectedMember, familyId]);

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = new Date();

  const trackableItems = useMemo<TrackableItem[]>(() => {
    if (!selectedMember) return [];
    const list: TrackableItem[] = [];

    const memberLib = userLibraries.find((lib) => lib.memberId === selectedMember.id);
    (memberLib?.books || []).forEach((b) => {
      if (b.status === 'reading') {
        const bookDetail = books.find((bd) => bd.id === b.bookId);
        if (bookDetail) {
          list.push({
            id: bookDetail.id,
            type: 'book',
            title: bookDetail.title,
            icon: BookOpen,
            color: '#10b981',
            bgColor: isDark ? 'rgba(16,185,129,0.18)' : 'rgba(16,185,129,0.12)',
            label: 'Kitap',
          });
        }
      }
    });

    videos.forEach((v) => {
      if (v.assigneeId === selectedMember.id && (v.completedVideos || 0) < v.totalVideos) {
        list.push({
          id: v.id,
          type: 'video',
          title: v.title,
          icon: VideoIcon,
          color: '#ef4444',
          bgColor: isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.12)',
          label: 'Video Ders',
        });
      }
    });

    tasks.forEach((t) => {
      if (t.isRecurring && t.assigneeId === selectedMember.id) {
        list.push({
          id: t.id,
          type: 'habit',
          title: t.title,
          icon: Flame,
          color: '#f97316',
          bgColor: isDark ? 'rgba(249,115,22,0.18)' : 'rgba(249,115,22,0.12)',
          label: 'Alışkanlık',
        });
      }
    });

    memorizationProgress.forEach((p) => {
      if (p.memberId === selectedMember.id && !(p as any).completed) {
        const itemDetail = memorizationItems.find((mi) => mi.id === p.itemId);
        if (itemDetail) {
          list.push({
            id: itemDetail.id,
            type: 'memorization',
            title: itemDetail.title,
            icon: Activity,
            color: '#6366f1',
            bgColor: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.12)',
            label: 'Ezber',
          });
        }
      }
    });

    return list;
  }, [selectedMember, userLibraries, books, videos, tasks, memorizationItems, memorizationProgress, isDark]);

  const isCheckedOn = (item: TrackableItem, day: Date): boolean => {
    const dateKey = format(day, 'yyyy-MM-dd');
    return dailyTrackings.some(
      (t) =>
        t.date === dateKey &&
        t.itemId === item.id &&
        t.memberId === selectedMember?.id
    );
  };

  const handleToggle = async (item: TrackableItem, day: Date, currentlyChecked: boolean) => {
    if (!selectedMember) return;
    // Optimistic update
    const dateKey = format(day, 'yyyy-MM-dd');
    if (currentlyChecked) {
      setDailyTrackings((prev) =>
        prev.filter((t) => !(t.date === dateKey && t.itemId === item.id && t.memberId === selectedMember.id))
      );
    } else {
      setDailyTrackings((prev) => [
        ...prev,
        {
          id: `${selectedMember.id}_${item.id}_${dateKey}`,
          familyId: familyId || '',
          memberId: selectedMember.id,
          itemId: item.id,
          itemType: item.type,
          date: dateKey,
        } as any,
      ]);
    }
    try {
      await setDailyTrackingStatus(selectedMember.id, { id: item.id, type: item.type }, day, !currentlyChecked);
    } catch (e: any) {
      notify('Hata', e?.message || 'Takip durumu güncellenemedi.');
      // Revert by re-subscribing isn't necessary; remove optimistic change
      if (!currentlyChecked) {
        setDailyTrackings((prev) =>
          prev.filter((t) => !(t.date === dateKey && t.itemId === item.id && t.memberId === selectedMember.id))
        );
      }
    }
  };

  const changeWeek = (delta: number) => {
    const nextWeek = delta > 0 ? addDays(weekStart, 7) : subDays(weekStart, 7);
    setCurrentDate(nextWeek);
    const nextWeekEnd = addDays(nextWeek, 6);
    const todayInNext = nextWeek.getTime() <= today.getTime() && today.getTime() <= nextWeekEnd.getTime();
    setSelectedDate(todayInNext ? today : nextWeek);
  };

  const selectedDateKey = format(selectedDate, 'yyyy-MM-dd');
  const completedOnSelected = trackableItems.filter((item) => isCheckedOn(item, selectedDate)).length;
  const isSelectedFuture = isFuture(selectedDate) && !isSameDay(selectedDate, today);
  const isNextWeekDisabled = isFuture(weekDays[6]) && !isSameDay(weekDays[6], today);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Takip Tablosu"
        subtitle="Kitap, video, alışkanlık ve ezber takibi"
        icon={<Activity size={19} color="#fff" />}
        iconColors={['#0ea5e9', '#0284c7']}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 18) + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {members.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {members.map((m: any) => (
              <Chip
                key={m.id}
                label={m.name}
                emoji={m.avatar || '👤'}
                active={selectedMember?.id === m.id}
                color="#0ea5e9"
                onPress={() => setSelectedMember(m as FamilyMember)}
              />
            ))}
          </ScrollView>
        ) : null}

        {/* Hafta navigasyonu */}
        <Card style={{ marginBottom: 14 }} padded={false}>
          <View style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <TouchableOpacity
                onPress={() => changeWeek(-1)}
                style={[styles.weekArrow, { backgroundColor: theme.cardSubtle }]}
                accessibilityLabel="Önceki hafta"
              >
                <ChevronLeft size={19} color={theme.textSecondary} />
              </TouchableOpacity>
              <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary }}>
                {format(weekStart, 'd MMM', { locale: tr })} – {format(addDays(weekStart, 6), 'd MMMM yyyy', { locale: tr })}
              </Text>
              <TouchableOpacity
                onPress={() => changeWeek(1)}
                disabled={isNextWeekDisabled}
                style={[styles.weekArrow, { backgroundColor: theme.cardSubtle, opacity: isNextWeekDisabled ? 0.35 : 1 }]}
                accessibilityLabel="Sonraki hafta"
              >
                <ChevronRight size={19} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {weekDays.map((day, idx) => {
                const selected = isSameDay(day, selectedDate);
                const future = isFuture(day) && !isSameDay(day, today);
                const isToday = isSameDay(day, today);
                return (
                  <TouchableOpacity
                    key={idx}
                    disabled={future}
                    onPress={() => setSelectedDate(day)}
                    activeOpacity={0.8}
                    style={[
                      styles.dayPill,
                      {
                        backgroundColor: selected ? colors.primary : 'transparent',
                        opacity: future ? 0.3 : 1,
                        borderColor: selected ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: selected ? 'rgba(255,255,255,0.8)' : theme.textMuted,
                      }}
                    >
                      {format(day, 'EEEEE', { locale: tr })}
                    </Text>
                    <Text
                      style={{
                        fontSize: 14.5,
                        fontWeight: '800',
                        color: selected ? '#fff' : isToday ? colors.primary : theme.textPrimary,
                        marginTop: 3,
                      }}
                    >
                      {format(day, 'd')}
                    </Text>
                    {isToday ? (
                      <View
                        style={{
                          width: 4,
                          height: 4,
                          borderRadius: 2,
                          marginTop: 3,
                          backgroundColor: selected ? '#fff' : colors.primary,
                        }}
                      />
                    ) : (
                      <View style={{ height: 4, marginTop: 3 }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Card>

        <SectionHeader
          title={format(selectedDate, 'd MMMM yyyy, EEEE', { locale: tr })}
          subtitle={`${selectedMember?.name || ''} • ${completedOnSelected}/${trackableItems.length} tamamlandı`}
          icon={<CheckCircle2 size={17} color="#0284c7" />}
          iconColors={['#0284c7', '#0ea5e9']}
        />

        {isSelectedFuture ? (
          <EmptyState
            icon={<Activity size={28} color="#0ea5e9" />}
            accent="#0ea5e9"
            title="Gelecek bir gün seçtiniz"
            description="Gelecek günler için takip işaretlemesi yapılamaz."
          />
        ) : trackableItems.length === 0 ? (
          <EmptyState
            icon={<Activity size={28} color="#0ea5e9" />}
            accent="#0ea5e9"
            title="Takip edilecek öğe yok"
            description={
              selectedMember
                ? `${selectedMember.name} için okunan kitap, video ders, alışkanlık veya ezber eklenince burada görünür.`
                : 'Bu üye için aktif takip öğesi bulunmuyor.'
            }
          />
        ) : (
          <View style={{ gap: 10 }}>
            {trackableItems.map((item) => {
              const checked = isCheckedOn(item, selectedDate);
              const Icon = item.icon;
              return (
                <TouchableOpacity
                  key={`${item.type}-${item.id}`}
                  activeOpacity={0.82}
                  onPress={() => handleToggle(item, selectedDate, checked)}
                  style={[
                    styles.itemCard,
                    {
                      backgroundColor: checked
                        ? isDark
                          ? 'rgba(14, 165, 233, 0.12)'
                          : '#f0f9ff'
                        : theme.card,
                      borderColor: checked ? 'rgba(14, 165, 233, 0.35)' : theme.cardBorder,
                    },
                  ]}
                >
                  <IconTile colors={[item.color, item.color]} size={42} radius={14}>
                    <Icon size={20} color="#fff" />
                  </IconTile>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 14.5,
                        fontWeight: '800',
                        color: checked ? (isDark ? '#7dd3fc' : '#0369a1') : theme.textPrimary,
                      }}
                    >
                      {item.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: item.color, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                        {item.label}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        {weekDays.map((day) => {
                          const active = isCheckedOn(item, day);
                          return (
                            <View
                              key={format(day, 'yyyy-MM-dd')}
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: 3,
                                backgroundColor: active ? item.color : theme.cardBorder,
                              }}
                            />
                          );
                        })}
                      </View>
                    </View>
                  </View>
                  {checked ? (
                    <CheckCircle2 size={25} color={colors.primary} />
                  ) : (
                    <Circle size={25} color={isDark ? theme.textMuted : '#cbd5e1'} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  weekArrow: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
    marginHorizontal: 2,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
});
