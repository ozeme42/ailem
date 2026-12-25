import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Activity,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isSameWeek,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import { tr } from 'date-fns/locale';

import { onCalorieLogsUpdate, upsertCalorieLog } from '../lib/dataService';
import type { CalorieEntry, CalorieLog } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Badge,
  Card,
  EmptyState,
  HeaderAction,
  IconTile,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';

type CalorieTab = 'daily' | 'weekly' | 'monthly';
type EntryType = 'food' | 'exercise';

interface Totals {
  taken: number;
  burned: number;
  protein: number;
  carbs: number;
  fat: number;
  net: number;
}

function summarizeEntries(entries: CalorieEntry[]): Totals {
  let taken = 0;
  let burned = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  entries.forEach((entry) => {
    const cal = Number(entry.calories) || 0;
    if (entry.type === 'food') {
      taken += cal;
      protein += Number(entry.protein) || 0;
      carbs += Number(entry.carbs) || 0;
      fat += Number(entry.fat) || 0;
    } else {
      burned += cal;
    }
  });
  return { taken, burned, protein, carbs, fat, net: taken - burned };
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('tr-TR');
}

function safeParseDateLogId(id: string): Date | null {
  try {
    const d = parseISO(id);
    return isValid(d) ? d : null;
  } catch {
    return null;
  }
}

export default function CaloriesScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [logs, setLogs] = useState<CalorieLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [activeTab, setActiveTab] = useState<CalorieTab>('daily');

  // Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [entryType, setEntryType] = useState<EntryType>('food');
  const [entryName, setEntryName] = useState('');
  const [entryCal, setEntryCal] = useState('');
  const [entryProt, setEntryProt] = useState('');
  const [entryCarb, setEntryCarb] = useState('');
  const [entryFat, setEntryFat] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    setLoading(true);
    try {
      unsubscribe = onCalorieLogsUpdate((data: CalorieLog[]) => {
        setLogs(data);
        setLoading(false);
        setRefreshing(false);
      });
    } catch (e) {
      console.error('Error fetching calories:', e);
      setLoading(false);
      setRefreshing(false);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [refreshNonce]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
  }, []);

  const dateKey = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);

  const currentLog = useMemo(() => logs.find((log) => log.id === dateKey), [logs, dateKey]);
  const entries = useMemo(() => currentLog?.entries || [], [currentLog]);
  const daily = useMemo(() => summarizeEntries(entries), [entries]);

  const weekly = useMemo(() => {
    const weekLogs = logs.filter((log) => {
      const d = safeParseDateLogId(log.id);
      return d ? isSameWeek(d, selectedDate, { weekStartsOn: 1 }) : false;
    });
    const taken = weekLogs.reduce((s, l) => s + (Number(l.caloriesTaken) || 0), 0);
    const burned = weekLogs.reduce((s, l) => s + (Number(l.caloriesBurned) || 0), 0);
    return { taken, burned, net: taken - burned, logs: weekLogs };
  }, [logs, selectedDate]);

  const monthly = useMemo(() => {
    const monthLogs = logs.filter((log) => {
      const d = safeParseDateLogId(log.id);
      return d ? isSameMonth(d, selectedDate) : false;
    });
    const taken = monthLogs.reduce((s, l) => s + (Number(l.caloriesTaken) || 0), 0);
    const burned = monthLogs.reduce((s, l) => s + (Number(l.caloriesBurned) || 0), 0);
    return { taken, burned, net: taken - burned, logs: monthLogs };
  }, [logs, selectedDate]);

  const periodDays = useMemo(() => {
    if (activeTab === 'weekly') {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      const end = endOfWeek(selectedDate, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end });
    }
    if (activeTab === 'monthly') {
      return eachDayOfInterval({
        start: startOfMonth(selectedDate),
        end: endOfMonth(selectedDate),
      });
    }
    return [];
  }, [activeTab, selectedDate]);

  const periodSummary = activeTab === 'weekly' ? weekly : monthly;

  const periodMaxTaken = useMemo(() => {
    let max = 0;
    periodDays.forEach((d) => {
      const log = logs.find((l) => l.id === format(d, 'yyyy-MM-dd'));
      max = Math.max(max, Number(log?.caloriesTaken) || 0);
    });
    return max || 1;
  }, [periodDays, logs]);

  const resetForm = () => {
    setEntryName('');
    setEntryCal('');
    setEntryProt('');
    setEntryCarb('');
    setEntryFat('');
  };

  const openModal = (type: EntryType) => {
    setEntryType(type);
    resetForm();
    setModalVisible(true);
  };

  const persistEntries = async (newEntries: CalorieEntry[]) => {
    const totals = summarizeEntries(newEntries);
    await upsertCalorieLog({
      id: dateKey,
      caloriesTaken: totals.taken,
      caloriesBurned: totals.burned,
      protein: totals.protein,
      carbs: totals.carbs,
      fat: totals.fat,
      entries: newEntries,
    });
  };

  const handleAddEntry = async () => {
    const calories = Number(entryCal.replace(',', '.'));
    if (!entryName.trim()) {
      notify('Eksik Bilgi', 'Lütfen bir ad girin.');
      return;
    }
    if (!entryCal.trim() || !Number.isFinite(calories) || calories <= 0) {
      notify('Eksik Bilgi', 'Lütfen geçerli bir kalori değeri girin.');
      return;
    }

    setSaving(true);
    const newEntry: CalorieEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: entryName.trim(),
      type: entryType,
      calories,
      protein: entryType === 'food' ? Number(entryProt.replace(',', '.')) || 0 : undefined,
      carbs: entryType === 'food' ? Number(entryCarb.replace(',', '.')) || 0 : undefined,
      fat: entryType === 'food' ? Number(entryFat.replace(',', '.')) || 0 : undefined,
    };

    try {
      await persistEntries([...entries, newEntry]);
      setModalVisible(false);
      resetForm();
    } catch (e) {
      console.error('Error saving entry:', e);
      notify('Hata', 'Kayıt eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = (entry: CalorieEntry) => {
    const runDelete = async () => {
      setDeletingId(entry.id);
      try {
        await persistEntries(entries.filter((e) => e.id !== entry.id));
      } catch (e) {
        console.error('Error deleting entry:', e);
        notify('Hata', 'Kayıt silinemedi.');
      } finally {
        setDeletingId(null);
      }
    };
    const message = `"${entry.name}" kaydı silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Kaydı Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const dateLabel =
    activeTab === 'daily'
      ? format(selectedDate, 'd MMMM yyyy', { locale: tr })
      : activeTab === 'weekly'
        ? `${format(startOfWeek(selectedDate, { weekStartsOn: 1 }), 'd MMM', { locale: tr })} - ${format(endOfWeek(selectedDate, { weekStartsOn: 1 }), 'd MMM yyyy', { locale: tr })}`
        : format(selectedDate, 'MMMM yyyy', { locale: tr });

  const shiftDate = (direction: -1 | 1) => {
    if (activeTab === 'daily') {
      setSelectedDate((d) => (direction === 1 ? addDays(d, 1) : subDays(d, 1)));
    } else if (activeTab === 'weekly') {
      setSelectedDate((d) => addDays(d, direction * 7));
    } else {
      setSelectedDate((d) => {
        const next = new Date(d);
        next.setMonth(d.getMonth() + direction);
        return next;
      });
    }
  };

  const todayText = format(new Date(), 'd MMMM yyyy', { locale: tr });

  const headerRight = (
    <HeaderAction
      onPress={() => openModal('food')}
      label="Yiyecek ekle"
      tint={colors.primary}
      variant="solid"
    >
      <Plus size={20} color="#ffffff" />
    </HeaderAction>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader
          title="Kalori Takibi"
          subtitle="Beslenme ve aktivite günlüğü"
          icon={<Flame size={19} color="#ffffff" />}
          iconColors={['#f97316', '#ea580c']}
          right={headerRight}
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Activity size={30} color={colors.primary} />
        </View>
      </View>
    );
  }

  const summaryForDisplay =
    activeTab === 'daily'
      ? daily
      : activeTab === 'weekly'
        ? weekly
        : monthly;

  const rangeLabel =
    activeTab === 'daily' ? 'Günlük Net' : activeTab === 'weekly' ? 'Haftalık Net' : 'Aylık Net';

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Kalori Takibi"
        subtitle={`${logs.length} günlük kayıt • Bugün ${todayText}`}
        icon={<Flame size={19} color="#ffffff" />}
        iconColors={['#f97316', '#ea580c']}
        right={headerRight}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: Math.max(insets.bottom, 16) + 28,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <SegmentedControl<CalorieTab>
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { key: 'daily', label: 'Günlük' },
            { key: 'weekly', label: 'Haftalık' },
            { key: 'monthly', label: 'Aylık' },
          ]}
        />

        {/* Tarih seçici */}
        <Card padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10 }}>
            <TouchableOpacity
              onPress={() => shiftDate(-1)}
              accessibilityRole="button"
              accessibilityLabel="Önceki dönem"
              style={{
                width: 40,
                height: 40,
                borderRadius: 13,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle,
              }}
            >
              <ChevronLeft size={20} color={colors.primary} />
            </TouchableOpacity>

            <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
              <Text
                numberOfLines={1}
                style={{ fontSize: 15, fontWeight: '800', color: theme.textPrimary, letterSpacing: -0.2 }}
              >
                {dateLabel}
              </Text>
              {activeTab === 'daily' && isSameDay(selectedDate, new Date()) ? (
                <Badge label="Bugün" color={colors.primary} />
              ) : (
                <TouchableOpacity
                  onPress={() => setSelectedDate(new Date())}
                  accessibilityRole="button"
                  accessibilityLabel="Bugüne dön"
                  style={{ marginTop: 2, paddingHorizontal: 8, paddingVertical: 2 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>Bugüne dön</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              onPress={() => shiftDate(1)}
              accessibilityRole="button"
              accessibilityLabel="Sonraki dönem"
              style={{
                width: 40,
                height: 40,
                borderRadius: 13,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle,
              }}
            >
              <ChevronRight size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </Card>

        {/* Özet hero */}
        <LinearGradient
          colors={isDark ? ['#7c2d12', '#9a3412', '#0f172a'] : ['#f97316', '#fb923c', '#fdba74']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { shadowColor: '#f97316' }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>{rangeLabel}</Text>
              <Text style={styles.heroValue}>
                {summaryForDisplay.net >= 0 ? '+' : ''}
                {formatNumber(summaryForDisplay.net)} kcal
              </Text>
            </View>
            <View style={styles.heroIcon}>
              <Flame size={26} color="#ffffff" />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Alınan</Text>
              <Text style={styles.heroStatValue}>{formatNumber(summaryForDisplay.taken)} kcal</Text>
            </View>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Yakılan</Text>
              <Text style={styles.heroStatValue}>{formatNumber(summaryForDisplay.burned)} kcal</Text>
            </View>
          </View>
        </LinearGradient>

        {activeTab === 'daily' ? (
          <>
            {/* Makrolar */}
            <Card padded>
              <SectionHeader
                title="Makrolar"
                subtitle="Günlük protein, karbonhidrat ve yağ"
                icon={<UtensilsCrossed size={17} color="#8b5cf6" />}
                iconColors={['#8b5cf6', '#7c3aed']}
                style={{ marginBottom: 10 }}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[
                  { label: 'Protein', value: daily.protein, color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
                  { label: 'Karb.', value: daily.carbs, color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
                  { label: 'Yağ', value: daily.fat, color: '#f43f5e', bg: 'rgba(244,63,94,0.12)' },
                ].map((macro) => (
                  <View
                    key={macro.label}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: 12,
                      borderRadius: 16,
                      backgroundColor: macro.bg,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: macro.color, textTransform: 'uppercase' }}>
                      {macro.label}
                    </Text>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: macro.color, marginTop: 3 }}>
                      {formatNumber(macro.value)}g
                    </Text>
                  </View>
                ))}
              </View>
            </Card>

            {/* Aksiyon butonları */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AppButton
                title="Yiyecek Ekle"
                icon={<UtensilsCrossed size={17} color="#ffffff" />}
                onPress={() => openModal('food')}
                style={{ flex: 1 }}
                fullWidth={false}
              />
              <AppButton
                title="Egzersiz Ekle"
                variant="soft"
                icon={<Activity size={17} color={colors.primary} />}
                onPress={() => openModal('exercise')}
                style={{ flex: 1 }}
                fullWidth={false}
              />
            </View>

            {/* Kayıtlar */}
            <SectionHeader
              title="Günün Kayıtları"
              subtitle={`${entries.length} kayıt`}
              icon={<CalendarDays size={17} color={colors.primary} />}
              iconColors={colors.primaryGradient}
            />

            {entries.length === 0 ? (
              <EmptyState
                compact
                icon={<UtensilsCrossed size={26} color={colors.primary} />}
                title="Bu güne henüz kayıt yok"
                description="Yiyecek veya egzersiz ekleyerek günlük kalori dengenizi takip edin."
                accent={colors.primary}
                action={
                  <AppButton
                    title="İlk Kaydı Ekle"
                    icon={<Plus size={18} color="#ffffff" />}
                    onPress={() => openModal('food')}
                  />
                }
              />
            ) : (
              <View style={{ gap: 10 }}>
                {entries.map((entry) => {
                  const isFood = entry.type === 'food';
                  const tint = isFood ? '#6366f1' : '#10b981';
                  const busy = deletingId === entry.id;
                  return (
                    <Card key={entry.id} padded={false}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
                        <IconTile colors={isFood ? ['#6366f1', '#4f46e5'] : ['#10b981', '#059669']} size={42}>
                          {isFood ? (
                            <UtensilsCrossed size={19} color="#ffffff" />
                          ) : (
                            <Activity size={19} color="#ffffff" />
                          )}
                        </IconTile>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 15, fontWeight: '800', color: theme.textPrimary }}
                          >
                            {entry.name}
                          </Text>
                          {isFood ? (
                            <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                              P {formatNumber(entry.protein || 0)}g • K {formatNumber(entry.carbs || 0)}g • Y{' '}
                              {formatNumber(entry.fat || 0)}g
                            </Text>
                          ) : (
                            <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                              Egzersiz / aktivite
                            </Text>
                          )}
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <Text style={{ fontSize: 16, fontWeight: '900', color: tint }}>
                            {isFood ? '+' : '-'}
                            {formatNumber(entry.calories || 0)}
                          </Text>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>kcal</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteEntry(entry)}
                          disabled={busy}
                          accessibilityRole="button"
                          accessibilityLabel={`${entry.name} kaydını sil`}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: isDark ? 'rgba(239,68,68,0.15)' : '#fef2f2',
                            opacity: busy ? 0.45 : 1,
                          }}
                        >
                          <Trash2 size={15} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}
          </>
        ) : (
          <>
            {/* Dönem dağılımı */}
            <SectionHeader
              title={activeTab === 'weekly' ? 'Haftalık Dağılım' : 'Aylık Dağılım'}
              subtitle={`${periodSummary.logs.length} kayıtlı gün`}
              icon={<CalendarDays size={17} color={colors.primary} />}
              iconColors={colors.primaryGradient}
            />

            {periodDays.every((d) => {
              const log = logs.find((l) => l.id === format(d, 'yyyy-MM-dd'));
              return !log || (!log.caloriesTaken && !log.caloriesBurned && (log.entries?.length || 0) === 0);
            }) ? (
              <EmptyState
                compact
                icon={<Flame size={26} color="#f97316" />}
                title="Bu dönemde kayıt yok"
                description="Günlük kayıt ekledikçe burada haftalık ve aylık dağılımınızı görebilirsiniz."
                accent="#f97316"
                action={
                  <AppButton
                    title="Bugüne Kayıt Ekle"
                    onPress={() => {
                      setSelectedDate(new Date());
                      setActiveTab('daily');
                      openModal('food');
                    }}
                  />
                }
              />
            ) : (
              <Card padded>
                {periodDays
                  .filter((d) => {
                    const log = logs.find((l) => l.id === format(d, 'yyyy-MM-dd'));
                    return (
                      log &&
                      ((log.caloriesTaken || 0) > 0 || (log.caloriesBurned || 0) > 0 || (log.entries?.length || 0) > 0)
                    );
                  })
                  .map((d) => {
                    const log = logs.find((l) => l.id === format(d, 'yyyy-MM-dd'));
                    const taken = Number(log?.caloriesTaken) || 0;
                    const burned = Number(log?.caloriesBurned) || 0;
                    const net = taken - burned;
                    const isSelected = isSameDay(d, selectedDate);
                    return (
                      <TouchableOpacity
                        key={d.toISOString()}
                        activeOpacity={0.75}
                        onPress={() => {
                          setSelectedDate(d);
                          setActiveTab('daily');
                        }}
                        style={{
                          paddingVertical: 10,
                          borderBottomWidth: 1,
                          borderBottomColor: theme.cardBorderSubtle,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <CalendarDays size={13} color={isSelected ? colors.primary : theme.textMuted} />
                            <Text
                              style={{
                                fontSize: 12.5,
                                fontWeight: '800',
                                color: isSelected ? colors.primary : theme.textPrimary,
                              }}
                            >
                              {format(d, 'd MMM, EEE', { locale: tr })}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#6366f1' }}>
                              +{formatNumber(taken)}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#10b981' }}>
                              -{formatNumber(burned)}
                            </Text>
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '900',
                                color: net >= 0 ? '#f97316' : '#10b981',
                                minWidth: 44,
                                textAlign: 'right',
                              }}
                            >
                              {net >= 0 ? '+' : ''}
                              {formatNumber(net)}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={{
                              height: 6,
                              borderRadius: 3,
                              width: `${Math.max(4, Math.round((taken / periodMaxTaken) * 100))}%`,
                              backgroundColor: '#f97316',
                            }}
                          />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
              </Card>
            )}
          </>
        )}
      </ScrollView>

      {/* Kayıt ekleme modalı */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.55)' }}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setModalVisible(false)}
              style={{ flex: 1 }}
            />
            <View
              style={{
                backgroundColor: theme.card,
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                borderWidth: 1,
                borderColor: theme.cardBorder,
                paddingHorizontal: 18,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 16) + 16,
                maxHeight: '90%',
              }}
            >
              <View style={styles.sheetHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <View>
                  <Text style={{ fontSize: 19, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.3 }}>
                    {entryType === 'food' ? 'Yiyecek Ekle' : 'Egzersiz Ekle'}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>
                    {dateLabel}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.cardSubtle,
                  }}
                >
                  <X size={19} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={{ gap: 12 }}>
                  <SegmentedControl<EntryType>
                    value={entryType}
                    onChange={setEntryType}
                    options={[
                      { key: 'food', label: 'Yiyecek' },
                      { key: 'exercise', label: 'Egzersiz' },
                    ]}
                  />

                  <TextField
                    label={entryType === 'food' ? 'Yiyecek / Öğün Adı' : 'Egzersiz Adı'}
                    placeholder={entryType === 'food' ? 'Örn: Yulaf ezmesi' : 'Örn: Tempolu yürüyüş'}
                    value={entryName}
                    onChangeText={setEntryName}
                  />

                  <TextField
                    label="Kalori (kcal)"
                    placeholder="Örn: 350"
                    value={entryCal}
                    onChangeText={setEntryCal}
                    keyboardType="numeric"
                    icon={<Flame size={17} color="#f97316" />}
                  />

                  {entryType === 'food' ? (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextField
                        containerStyle={{ flex: 1 }}
                        label="Protein (g)"
                        placeholder="0"
                        value={entryProt}
                        onChangeText={setEntryProt}
                        keyboardType="numeric"
                      />
                      <TextField
                        containerStyle={{ flex: 1 }}
                        label="Karb. (g)"
                        placeholder="0"
                        value={entryCarb}
                        onChangeText={setEntryCarb}
                        keyboardType="numeric"
                      />
                      <TextField
                        containerStyle={{ flex: 1 }}
                        label="Yağ (g)"
                        placeholder="0"
                        value={entryFat}
                        onChangeText={setEntryFat}
                        keyboardType="numeric"
                      />
                    </View>
                  ) : null}

                  <AppButton
                    title="Kaydet"
                    loading={saving}
                    loadingTitle="Kaydediliyor..."
                    icon={<Check size={18} color="#ffffff" />}
                    onPress={handleAddEntry}
                    style={{ marginTop: 4 }}
                  />
                </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 24,
    padding: 20,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 5,
  },
  heroLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.78)',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  heroValue: {
    fontSize: 30,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.8,
    marginTop: 4,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  heroStat: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroStatLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.72)',
  },
  heroStatValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 2,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: 'rgba(148,163,184,0.16)',
    overflow: 'hidden',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.4)',
    marginBottom: 14,
  },
});
