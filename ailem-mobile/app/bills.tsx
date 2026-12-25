import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { format, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { deleteBill, onBillsUpdate } from '../lib/dataService';
import type { Bill } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Badge,
  Card,
  EmptyState,
  HeaderAction,
  IconTile,
  ScreenHeader,
  SegmentedControl,
} from '../components/ui';

type BillFilter = 'all' | 'unpaid' | 'paid';

function formatDueDate(bill: Bill): string {
  try {
    const date = parseISO(bill.dueDate);
    if (!isValid(date)) return bill.dueDate;
    return format(date, 'd MMM yyyy', { locale: tr });
  } catch {
    return bill.dueDate;
  }
}

function formatPaidDate(bill: Bill): string | null {
  if (!bill.isPaid || !bill.paidDate) return null;
  try {
    const date = parseISO(bill.paidDate);
    if (!isValid(date)) return null;
    return format(date, 'd MMM yyyy', { locale: tr });
  } catch {
    return null;
  }
}

function getDueInfo(bill: Bill): { label: string; color: string } | null {
  if (bill.isPaid) return null;
  try {
    const due = startOfDay(parseISO(bill.dueDate));
    if (!isValid(due)) return null;
    const today = startOfDay(new Date());
    if (isBefore(due, today)) {
      return { label: 'Gecikti', color: '#ef4444' };
    }
    if (due.getTime() === today.getTime()) {
      return { label: 'Bugün son gün', color: '#f59e0b' };
    }
  } catch {
    // geçersiz tarih formatı — sadece tarihi göster
  }
  return null;
}

export default function BillsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();

  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [filter, setFilter] = useState<BillFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    setLoading(true);
    try {
      unsubscribe = onBillsUpdate((data: Bill[]) => {
        setBills(data);
        setLoading(false);
        setRefreshing(false);
      });
    } catch (e) {
      console.log('Error fetching bills:', e);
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

  const { unpaidBills, paidBills, totalUnpaid, totalPaid } = useMemo(() => {
    const unpaid = bills.filter((b) => !b.isPaid);
    const paid = bills.filter((b) => b.isPaid);
    return {
      unpaidBills: unpaid,
      paidBills: paid,
      totalUnpaid: unpaid.reduce((acc, b) => acc + (Number(b.amount) || 0), 0),
      totalPaid: paid.reduce((acc, b) => acc + (Number(b.amount) || 0), 0),
    };
  }, [bills]);

  const sortedBills = useMemo(() => {
    const source = filter === 'unpaid' ? unpaidBills : filter === 'paid' ? paidBills : bills;
    return [...source].sort((a, b) => {
      if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
      return (a.dueDate || '').localeCompare(b.dueDate || '');
    });
  }, [bills, filter, paidBills, unpaidBills]);

  const openNewBill = () => {
    router.push({ pathname: '/budget-main', params: { tab: 'bills', newBill: '1' } });
  };

  // Ödeme, bütçe ekranındaki hedef hesap seçimli ödeme akışında yapılır;
  // böylece hesap bakiyesi ve gelir/gider kaydı da tutarlı kalır.
  const handlePay = (bill: Bill) => {
    router.push({ pathname: '/budget-main', params: { tab: 'bills', payBill: bill.id } });
  };

  const handleDelete = (bill: Bill) => {
    const runDelete = async () => {
      setBusyId(bill.id);
      try {
        await deleteBill(bill.id);
      } catch (e) {
        console.error('Bill delete error:', e);
        if (Platform.OS === 'web') window.alert('Fatura silinemedi.');
        else Alert.alert('Hata', 'Fatura silinemedi.');
      } finally {
        setBusyId(null);
      }
    };
    const message = `"${bill.title}" silinsin mi? Bu işlem geri alınamaz.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Faturayı Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const headerRight = (
    <HeaderAction
      onPress={openNewBill}
      label="Yeni fatura ekle"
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
          title="Faturalar"
          subtitle="Son ödeme takibi"
          icon={<FileText size={19} color="#fff" />}
          iconColors={['#6366f1', '#4f46e5']}
          right={headerRight}
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Faturalar"
        subtitle={`${bills.length} kayıtlı fatura • ${unpaidBills.length} bekliyor`}
        icon={<FileText size={19} color="#fff" />}
        iconColors={['#6366f1', '#4f46e5']}
        right={headerRight}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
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
        {/* Özet kartı */}
        <LinearGradient
          colors={isDark ? ['#312e81', '#4c1d95'] : ['#6366f1', '#7c3aed']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 24,
            padding: 20,
            shadowColor: '#4f46e5',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.25,
            shadowRadius: 16,
            elevation: 5,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.75)', letterSpacing: 0.3 }}>
                BEKLEYEN ÖDEMELER
              </Text>
              <Text style={{ fontSize: 32, fontWeight: '900', color: '#ffffff', marginTop: 4, letterSpacing: -0.8 }}>
                ₺{totalUnpaid.toLocaleString('tr-TR')}
              </Text>
            </View>
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 18,
                backgroundColor: 'rgba(255,255,255,0.18)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CalendarClock size={26} color="#ffffff" />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <View
              style={{
                flex: 1,
                backgroundColor: 'rgba(255,255,255,0.14)',
                borderRadius: 14,
                paddingVertical: 10,
                paddingHorizontal: 12,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.7)' }}>Bekleyen</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#ffffff', marginTop: 2 }}>
                {unpaidBills.length} fatura
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                backgroundColor: 'rgba(255,255,255,0.14)',
                borderRadius: 14,
                paddingVertical: 10,
                paddingHorizontal: 12,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.7)' }}>Ödenen</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#ffffff', marginTop: 2 }}>
                ₺{totalPaid.toLocaleString('tr-TR')}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <SegmentedControl<BillFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'all', label: `Tümü (${bills.length})` },
            { key: 'unpaid', label: `Bekleyen (${unpaidBills.length})` },
            { key: 'paid', label: `Ödenen (${paidBills.length})` },
          ]}
        />

        {sortedBills.length === 0 ? (
          <EmptyState
            icon={<FileText size={28} color={colors.primary} />}
            title={filter === 'paid' ? 'Ödenmiş fatura yok' : filter === 'unpaid' ? 'Bekleyen fatura yok' : 'Kayıtlı fatura bulunmuyor'}
            description="Fatura ekleyerek son ödeme günlerini takip edebilir, hatırlatıcı alabilirsiniz."
            accent={colors.primary}
            action={
              <AppButton
                title="Fatura Ekle"
                icon={<Plus size={18} color="#fff" />}
                onPress={openNewBill}
              />
            }
          />
        ) : (
          sortedBills.map((bill) => {
            const dueInfo = getDueInfo(bill);
            const paidDateLabel = formatPaidDate(bill);
            const isBusy = busyId === bill.id;
            const accentColor = bill.isPaid ? '#10b981' : dueInfo?.color || colors.primary;
            return (
              <Card key={bill.id} style={{ padding: 0 }} padded={false}>
                <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 }}>
                  <IconTile
                    colors={bill.isPaid ? ['#10b981', '#059669'] : dueInfo ? [dueInfo.color, dueInfo.color] : ['#6366f1', '#4f46e5']}
                    size={42}
                  >
                    {bill.isPaid ? <CheckCircle2 size={20} color="#fff" /> : <Clock size={20} color="#fff" />}
                  </IconTile>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 15, fontWeight: '800', color: theme.textPrimary, letterSpacing: -0.2 }}
                    >
                      {bill.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                        {bill.isPaid && paidDateLabel
                          ? 'Ödendi: ' + paidDateLabel
                          : 'Son ödeme: ' + formatDueDate(bill)}
                      </Text>
                      {bill.isRecurring ? <Badge label="Tekrarlayan" color={theme.semantic.purple} /> : null}
                      {bill.category ? <Badge label={bill.category} color={accentColor} /> : null}
                      {dueInfo ? <Badge label={dueInfo.label} color={dueInfo.color} /> : null}
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 17, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.3 }}>
                      ₺{Number(bill.amount || 0).toLocaleString('tr-TR')}
                    </Text>
                    <Badge
                      label={bill.isPaid ? 'ÖDENDİ' : 'BEKLİYOR'}
                      color={bill.isPaid ? '#10b981' : '#f59e0b'}
                    />
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 8,
                    paddingHorizontal: 14,
                    paddingBottom: 12,
                    paddingTop: 2,
                  }}
                >
                  {!bill.isPaid ? (
                    <TouchableOpacity
                      onPress={() => handlePay(bill)}
                      accessibilityRole="button"
                      accessibilityLabel={`${bill.title} faturasını öde`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 12,
                        backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ecfdf5',
                      }}
                    >
                      <Check size={14} color="#10b981" />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#10b981' }}>
                        Öde
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    onPress={() => handleDelete(bill)}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel={`${bill.title} faturasını sil`}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#fef2f2',
                      opacity: isBusy ? 0.5 : 1,
                    }}
                  >
                    <Trash2 size={15} color="#ef4444" />
                  </TouchableOpacity>
                </View>

              </Card>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
