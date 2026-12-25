import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { format, isThisWeek, isToday, parseISO, startOfDay, subDays } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  BarChart3,
  ClipboardList,
  History,
  List,
  RotateCcw,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';

import { useAuth } from '../context/auth-context';
import {
  deleteBehaviorRecord,
  onBehaviorRecordsUpdate,
  onStickerRecordsUpdate,
  removeSticker,
} from '../lib/dataService';
import type { BehaviorRecord, StickerRecord } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  IconTile,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
} from '../components/ui';

type HistoryTab = 'stars' | 'stickers';
type TypeFilter = 'all' | 'positive' | 'negative';
type ViewMode = 'list' | 'chart';

const POSITIVE = '#10b981';
const NEGATIVE = '#f43f5e';
const PURPLE = '#8b5cf6';
const AMBER = '#f59e0b';

export default function BehaviorHistoryScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();
  const { familyId, familyMembers, user } = useAuth();
  const params = useLocalSearchParams<{ memberId?: string; memberName?: string }>();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [records, setRecords] = useState<BehaviorRecord[]>([]);
  const [stickerRecords, setStickerRecords] = useState<StickerRecord[]>([]);
  const [historyTab, setHistoryTab] = useState<HistoryTab>('stars');
  const [filterMemberId, setFilterMemberId] = useState<string | null>(params.memberId || null);
  const [filterType, setFilterType] = useState<TypeFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const childMembers = useMemo(
    () =>
      (familyMembers || []).filter(
        (m) => m.role === 'Kız Çocuk' || m.role === 'Erkek Çocuk'
      ),
    [familyMembers]
  );

  useEffect(() => {
    if (!familyId) return;
    const unsub1 = onBehaviorRecordsUpdate(familyId, setRecords);
    const unsub2 = onStickerRecordsUpdate(familyId, setStickerRecords);
    return () => {
      if (typeof unsub1 === 'function') unsub1();
      if (typeof unsub2 === 'function') unsub2();
    };
  }, [familyId, refreshNonce]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
    setTimeout(() => setRefreshing(false), 500);
  }, []);

  const handleUndoStickerRecord = (rec: StickerRecord) => {
    if (!familyId) return;
    const member = familyMembers?.find((m) => m.id === rec.memberId);
    if (!member || (member.stickerBalance ?? 0) < rec.count) {
      notify('Yetersiz Bakiye', `${rec.memberName} için yeterli etiket bakiyesi kalmamış.`);
      return;
    }
    const spent = rec.starsSpent ?? 0;
    const removeOnly = async () => {
      try {
        await removeSticker(
          familyId,
          rec.memberId,
          rec.memberName,
          rec.count,
          user?.displayName || user?.email || 'Ebeveyn',
          0,
          'Geçmişten geri alındı'
        );
      } catch (err: any) {
        notify('Hata', err?.message || 'Etiket geri alınamadı.');
      }
    };
    const removeWithRefund = async () => {
      try {
        await removeSticker(
          familyId,
          rec.memberId,
          rec.memberName,
          rec.count,
          user?.displayName || user?.email || 'Ebeveyn',
          spent,
          `Geçmişten iptal (+${spent} ⭐ iade)`
        );
      } catch (err: any) {
        notify('Hata', err?.message || 'Etiket geri alınamadı.');
      }
    };
    const message = `${rec.memberName} için ${rec.count} etiket geri alınsın mı?${spent > 0 ? `\n(Alınırken ${spent} ⭐ harcanmıştı)` : ''}`;
    if (Platform.OS === 'web') {
      if (spent > 0) {
        if (
          window.confirm(
            `${message}\n\nTamam: ${spent} ⭐ iade et\nİptal: sadece etiketi geri al`
          )
        ) {
          void removeWithRefund();
        } else if (window.confirm(`${rec.memberName} için sadece etiketi geri almak istiyor musunuz?`)) {
          void removeOnly();
        }
      } else if (window.confirm(message)) {
        void removeOnly();
      }
      return;
    }
    const buttons: any[] = [{ text: 'İptal', style: 'cancel' }];
    buttons.push({
      text: 'Sadece Etiket Sil',
      style: 'destructive',
      onPress: () => { void removeOnly(); },
    });
    if (spent > 0) {
      buttons.push({
        text: `+${spent}⭐ İade Et`,
        onPress: () => { void removeWithRefund(); },
      });
    }
    Alert.alert('Etiketi Geri Al', message, buttons);
  };

  const handleDeleteRecord = (rec: BehaviorRecord) => {
    if (!familyId) return;
    const verb = rec.type === 'positive' ? 'düşülecektir' : 'geri eklenecektir';
    const message = `"${rec.title}" kaydı silinecektir. ${rec.memberName} kullanıcısının bakiyesinden ${rec.stars} ⭐ ${verb}.`;
    const runDelete = async () => {
      try {
        await deleteBehaviorRecord(familyId, rec.id);
      } catch {
        notify('Hata', 'Kayıt silinirken bir hata oluştu.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Kayıt Silinsin mi?', message, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const filteredStickerRecords = useMemo(() => {
    if (!filterMemberId) return stickerRecords;
    return stickerRecords.filter((rec) => rec.memberId === filterMemberId);
  }, [stickerRecords, filterMemberId]);

  const filteredRecords = useMemo(() => {
    let r = records;
    if (filterMemberId) r = r.filter((rec) => rec.memberId === filterMemberId);
    if (filterType !== 'all') r = r.filter((rec) => rec.type === filterType);
    return r;
  }, [records, filterMemberId, filterType]);

  const chartData = useMemo(() => {
    const days: { label: string; date: Date; positive: number; negative: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = subDays(new Date(), i);
      const dayStart = startOfDay(date);
      const dayLabel = format(date, 'EEE', { locale: tr });
      const dayRecords = records.filter((r) => {
        if (filterMemberId && r.memberId !== filterMemberId) return false;
        const recDate = startOfDay(parseISO(r.createdAt));
        return recDate.getTime() === dayStart.getTime();
      });
      const positive = dayRecords
        .filter((r) => r.type === 'positive')
        .reduce((s, r) => s + r.stars, 0);
      const negative = dayRecords
        .filter((r) => r.type === 'negative')
        .reduce((s, r) => s + r.stars, 0);
      days.push({ label: dayLabel, date, positive, negative });
    }
    return days;
  }, [records, filterMemberId]);

  const maxChartValue = useMemo(
    () => Math.max(...chartData.map((d) => Math.max(d.positive, d.negative)), 5),
    [chartData]
  );

  const stats = useMemo(() => {
    const positives = filteredRecords.filter((r) => r.type === 'positive');
    const negatives = filteredRecords.filter((r) => r.type === 'negative');
    return {
      totalPositive: positives.reduce((s, r) => s + r.stars, 0),
      totalNegative: negatives.reduce((s, r) => s + r.stars, 0),
      countPositive: positives.length,
      countNegative: negatives.length,
      thisWeek: filteredRecords.filter((r) =>
        isThisWeek(parseISO(r.createdAt), { locale: tr })
      ).length,
      today: filteredRecords.filter((r) => isToday(parseISO(r.createdAt))).length,
    };
  }, [filteredRecords]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, BehaviorRecord[]>();
    filteredRecords.forEach((r) => {
      const dateKey = format(parseISO(r.createdAt), 'd MMMM yyyy', { locale: tr });
      if (!groups.has(dateKey)) groups.set(dateKey, []);
      groups.get(dateKey)!.push(r);
    });
    return Array.from(groups.entries());
  }, [filteredRecords]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Davranış Geçmişi"
        subtitle="Yıldız ve etiket kayıtları"
        icon={<History size={19} color="#ffffff" />}
        iconColors={['#8b5cf6', '#7c3aed']}
        right={
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: theme.cardSubtle,
              borderRadius: 12,
              padding: 3,
              borderWidth: 1,
              borderColor: theme.cardBorder,
            }}
          >
            {(['list', 'chart'] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  onPress={() => setViewMode(mode)}
                  accessibilityRole="button"
                  accessibilityLabel={mode === 'list' ? 'Liste görünümü' : 'Grafik görünümü'}
                  style={{
                    width: 34,
                    height: 30,
                    borderRadius: 9,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? colors.primary : 'transparent',
                  }}
                >
                  {mode === 'list' ? (
                    <List size={16} color={active ? '#ffffff' : theme.textMuted} />
                  ) : (
                    <BarChart3 size={16} color={active ? '#ffffff' : theme.textMuted} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        }
      >
        <SegmentedControl<HistoryTab>
          value={historyTab}
          onChange={setHistoryTab}
          options={[
            { key: 'stars', label: `Yıldızlar (${filteredRecords.length})` },
            { key: 'stickers', label: `Etiketler (${filteredStickerRecords.length})` },
          ]}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingTop: 10, paddingBottom: 2 }}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="Hepsi"
            active={!filterMemberId}
            color={colors.primary}
            onPress={() => setFilterMemberId(null)}
          />
          {childMembers.map((m) => (
            <Chip
              key={m.id}
              label={m.name}
              emoji={m.avatar || '👦'}
              active={filterMemberId === m.id}
              color={colors.primary}
              onPress={() => setFilterMemberId(m.id)}
            />
          ))}
          <View
            style={{
              width: 1,
              alignSelf: 'stretch',
              marginVertical: 6,
              marginHorizontal: 2,
              backgroundColor: theme.divider,
            }}
          />
          <Chip
            label="Tümü"
            active={filterType === 'all'}
            color={colors.primary}
            onPress={() => setFilterType('all')}
          />
          <Chip
            label="Olumlu"
            emoji="⭐"
            active={filterType === 'positive'}
            color={POSITIVE}
            onPress={() => setFilterType('positive')}
          />
          <Chip
            label="Olumsuz"
            emoji="📉"
            active={filterType === 'negative'}
            color={NEGATIVE}
            onPress={() => setFilterType('negative')}
          />
        </ScrollView>
      </ScreenHeader>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 16) + 28,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {historyTab === 'stickers' ? (
          filteredStickerRecords.length === 0 ? (
            <EmptyState
              icon={<Star size={28} color={PURPLE} />}
              title="Etiket kaydı yok"
              description="Etiket eklendikçe veya geri alındıkça burada görünür."
              accent={PURPLE}
            />
          ) : (
            <View style={{ gap: 10 }}>
              {filteredStickerRecords.map((rec) => {
                const isRemoved = rec.type === 'sticker_removed';
                const isBig = rec.type === 'big_reward_awarded';
                const accent = isRemoved ? NEGATIVE : isBig ? AMBER : PURPLE;
                const member = familyMembers?.find((m) => m.id === rec.memberId);
                const canUndo =
                  rec.type === 'sticker_awarded' && member && (member.stickerBalance ?? 0) >= rec.count;
                return (
                  <Card key={rec.id} padded={false} accent={accent}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 15,
                          backgroundColor: `${accent}1f`,
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '900', color: accent }}>
                          {isRemoved ? `-${rec.count}` : isBig ? '🏆' : `+${rec.count}`}🌟
                        </Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.textPrimary }}>
                          {isRemoved ? 'Etiket Geri Alındı' : isBig ? 'Büyük Ödül Verildi' : 'Etiket Verildi'}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                          {rec.memberName}
                          {rec.note ? ` • ${rec.note}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 6 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textMuted }}>
                          {format(parseISO(rec.createdAt), 'd MMM HH:mm', { locale: tr })}
                        </Text>
                        {canUndo ? (
                          <TouchableOpacity
                            onPress={() => handleUndoStickerRecord(rec)}
                            accessibilityRole="button"
                            accessibilityLabel="Etiketi geri al"
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              backgroundColor: `${NEGATIVE}1f`,
                              paddingHorizontal: 9,
                              paddingVertical: 5,
                              borderRadius: 9,
                            }}
                          >
                            <RotateCcw size={12} color={NEGATIVE} />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: NEGATIVE }}>Geri Al</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          )
        ) : (
          <>
            {/* Özet */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[
                {
                  label: 'Kazanılan',
                  value: `+${stats.totalPositive}`,
                  color: POSITIVE,
                  icon: <TrendingUp size={14} color={POSITIVE} />,
                },
                {
                  label: 'Kaybedilen',
                  value: `-${stats.totalNegative}`,
                  color: NEGATIVE,
                  icon: <TrendingDown size={14} color={NEGATIVE} />,
                },
                {
                  label: 'Bu Hafta',
                  value: `${stats.thisWeek}`,
                  color: PURPLE,
                  icon: <Star size={14} color={PURPLE} />,
                },
              ].map((s) => (
                <Card key={s.label} style={{ flex: 1 }} padded={false}>
                  <View style={{ padding: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                      {s.icon}
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 10, fontWeight: '800', color: s.color, letterSpacing: 0.3 }}
                      >
                        {s.label.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 17, fontWeight: '900', color: s.color }}>{s.value} ⭐</Text>
                  </View>
                </Card>
              ))}
            </View>

            {viewMode === 'chart' ? (
              <Card>
                <SectionHeader
                  title="Son 7 Gün"
                  subtitle="Günlük olumlu / olumsuz yıldız dağılımı"
                  icon={<BarChart3 size={17} color={PURPLE} />}
                  iconColors={['#8b5cf6', '#7c3aed']}
                  style={{ marginBottom: 14 }}
                />
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 140 }}>
                  {chartData.map((day, i) => {
                    const posH = (day.positive / maxChartValue) * 100;
                    const negH = (day.negative / maxChartValue) * 100;
                    const isTodays = isToday(day.date);
                    return (
                      <View key={i} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2, width: '100%' }}>
                          <View
                            style={{
                              flex: 1,
                              backgroundColor: `${POSITIVE}22`,
                              borderRadius: 6,
                              overflow: 'hidden',
                              justifyContent: 'flex-end',
                              height: '100%',
                            }}
                          >
                            {day.positive > 0 ? (
                              <View
                                style={{
                                  height: `${posH}%`,
                                  backgroundColor: POSITIVE,
                                  borderRadius: 6,
                                  minHeight: 4,
                                }}
                              />
                            ) : null}
                          </View>
                          <View
                            style={{
                              flex: 1,
                              backgroundColor: `${NEGATIVE}22`,
                              borderRadius: 6,
                              overflow: 'hidden',
                              justifyContent: 'flex-end',
                              height: '100%',
                            }}
                          >
                            {day.negative > 0 ? (
                              <View
                                style={{
                                  height: `${negH}%`,
                                  backgroundColor: NEGATIVE,
                                  borderRadius: 6,
                                  minHeight: 4,
                                }}
                              />
                            ) : null}
                          </View>
                        </View>
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: isTodays ? '900' : '600',
                            color: isTodays ? colors.primary : theme.textMuted,
                          }}
                        >
                          {day.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', gap: 16, marginTop: 14, justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: POSITIVE }} />
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>Olumlu</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: NEGATIVE }} />
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>Olumsuz</Text>
                  </View>
                </View>
              </Card>
            ) : null}

            {filteredRecords.length === 0 ? (
              <EmptyState
                icon={<ClipboardList size={28} color={PURPLE} />}
                title="Henüz kayıt yok"
                description="Ödüller ekranından yıldız verdikçe burada görünür."
                accent={PURPLE}
              />
            ) : (
              groupedByDate.map(([dateKey, recs]) => (
                <View key={dateKey}>
                  <SectionHeader title={dateKey} subtitle={`${recs.length} kayıt`} />
                  <View style={{ gap: 8 }}>
                    {recs.map((rec) => {
                      const isPos = rec.type === 'positive';
                      const accent = isPos ? POSITIVE : NEGATIVE;
                      return (
                        <Card key={rec.id} padded={false} accent={accent}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
                            <IconTile
                              colors={isPos ? ['#10b981', '#059669'] : ['#f43f5e', '#e11d48']}
                              size={42}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '900', color: '#ffffff' }}>
                                {isPos ? '+' : '-'}
                                {rec.stars}⭐
                              </Text>
                            </IconTile>
                            <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
                              <Text numberOfLines={1} style={{ fontSize: 14.5, fontWeight: '800', color: theme.textPrimary }}>
                                {rec.title}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                                <Badge label={rec.memberName} color={accent} />
                                {rec.note ? (
                                  <Text
                                    numberOfLines={1}
                                    style={{ flex: 1, fontSize: 11.5, fontWeight: '500', color: theme.textMuted, fontStyle: 'italic' }}
                                  >
                                    {rec.note}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 6 }}>
                              <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textMuted }}>
                                {format(parseISO(rec.createdAt), 'HH:mm')}
                              </Text>
                              <TouchableOpacity
                                onPress={() => handleDeleteRecord(rec)}
                                accessibilityRole="button"
                                accessibilityLabel={`${rec.title} kaydını sil`}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 11,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: isDark ? 'rgba(239,68,68,0.15)' : '#fef2f2',
                                }}
                              >
                                <Trash2 size={15} color={NEGATIVE} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        </Card>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({});
