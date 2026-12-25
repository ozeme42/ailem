import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart2,
  Banknote,
  PieChart,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { format, subMonths } from 'date-fns';
import { tr } from 'date-fns/locale';
import { LineChart } from 'react-native-chart-kit';

import { onAccountsUpdate, onTransactionsUpdate } from '../lib/dataService';
import { getTransactionsForMonth } from '../lib/data';
import type { Account, Transaction } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Card,
  EmptyState,
  IconTile,
  ScreenHeader,
  SectionHeader,
} from '../components/ui';

const EMERALD = '#10b981';
const ROSE = '#ef4444';
const SKY = '#0ea5e9';
const AMBER = '#f59e0b';

function formatMoney(value: number): string {
  return `₺${Math.round(Number(value) || 0).toLocaleString('tr-TR')}`;
}

export default function BudgetReportsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);

  useEffect(() => {
    let unsubs: Array<(() => void) | undefined> = [];
    setLoading(true);
    try {
      unsubs.push(
        onTransactionsUpdate((data) => {
          setTransactions(data || []);
          setLoading(false);
          setRefreshing(false);
        })
      );
      unsubs.push(
        onAccountsUpdate((data) => {
          setAccounts(data || []);
          setRefreshing(false);
        })
      );
    } catch (e) {
      console.error('Error fetching budget reports:', e);
      setLoading(false);
      setRefreshing(false);
    }
    return () => {
      unsubs.forEach((u) => {
        if (typeof u === 'function') u();
      });
    };
  }, [refreshNonce]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
    setTimeout(() => setRefreshing(false), 1200);
  }, []);

  const totalBalance = useMemo(() => {
    const assets = accounts
      .filter((a) => a.type === 'cash' || a.type === 'bank' || a.type === 'other')
      .reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0);
    const debts = accounts
      .filter((a) => a.type === 'credit-card' || a.type === 'debt')
      .reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0);
    return assets - debts;
  }, [accounts]);

  const monthlyStats = useMemo(() => {
    const stats = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(new Date(), i);
      const monthStr = format(d, 'yyyy-MM');
      const mtx = getTransactionsForMonth(transactions, monthStr, accounts);
      const income = mtx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const expense = mtx
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0);
      stats.push({
        month: format(d, 'MMM', { locale: tr }),
        income,
        expense,
        net: income - expense,
      });
    }
    return stats;
  }, [transactions, accounts]);

  const overallStats = useMemo(() => {
    const totalIncome = monthlyStats.reduce((sum, s) => sum + s.income, 0);
    const totalExpense = monthlyStats.reduce((sum, s) => sum + s.expense, 0);
    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
    };
  }, [monthlyStats]);

  const screenWidth = Dimensions.get('window').width;
  const chartWidth = Math.max(screenWidth - 72, monthlyStats.length * 60);

  const labelColor = useCallback(
    (opacity = 1) =>
      isDark ? `rgba(148,163,184,${opacity})` : `rgba(100,116,139,${opacity})`,
    [isDark]
  );

  const chartConfig = useMemo(
    () => ({
      backgroundGradientFrom: theme.card,
      backgroundGradientFromOpacity: 0,
      backgroundGradientTo: theme.card,
      backgroundGradientToOpacity: 0,
      color: labelColor,
      labelColor,
      strokeWidth: 2,
      useShadowColorFromDataset: false,
      decimalPlaces: 0,
      propsForDots: { r: '4' },
      propsForLabels: { fontSize: 10 },
    }),
    [theme.card, labelColor]
  );

  const lineDataGelirGider = useMemo(
    () => ({
      labels: monthlyStats.map((s) => s.month),
      datasets: [
        {
          data: monthlyStats.map((s) => s.income),
          color: () => EMERALD,
          strokeWidth: 3,
        },
        {
          data: monthlyStats.map((s) => s.expense),
          color: () => ROSE,
          strokeWidth: 3,
        },
      ],
      legend: ['Gelir', 'Gider'],
    }),
    [monthlyStats]
  );

  const lineDataNet = useMemo(
    () => ({
      labels: monthlyStats.map((s) => s.month),
      datasets: [
        {
          data: monthlyStats.map((s) => s.net),
          color: () => SKY,
          strokeWidth: 3,
        },
      ],
    }),
    [monthlyStats]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader
          title="Finansal Analiz"
          subtitle="Son 6 aylık gelir, gider ve birikim trendi"
          icon={<BarChart2 size={19} color="#ffffff" />}
          iconColors={['#0ea5e9', '#0284c7']}
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <ActivityIndicator size="large" color={SKY} />
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textMuted }}>
            Rapor hazırlanıyor...
          </Text>
        </View>
      </View>
    );
  }

  if (transactions.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader
          title="Finansal Analiz"
          subtitle="Son 6 aylık gelir, gider ve birikim trendi"
          icon={<BarChart2 size={19} color="#ffffff" />}
          iconColors={['#0ea5e9', '#0284c7']}
        />
        <View style={{ paddingHorizontal: 18, paddingTop: 18 }}>
          <EmptyState
            icon={<BarChart2 size={30} color={SKY} />}
            title="Rapor Bulunamadı"
            description="Grafikleri görüntüleyebilmek için bütçenize gelir veya gider eklemelisiniz."
            accent={SKY}
            action={
              <AppButton title="Bütçeye Dön" onPress={() => router.back()} />
            }
          />
        </View>
      </View>
    );
  }

  const statCards = [
    {
      title: 'Varlık',
      value: formatMoney(totalBalance),
      subtext: 'Toplam Bakiye',
      color: SKY,
      icon: <Wallet size={18} color="#ffffff" />,
      iconColors: ['#0ea5e9', '#0284c7'] as [string, string],
    },
    {
      title: 'Net',
      value: formatMoney(overallStats.netBalance),
      subtext: '6 Aylık Fark',
      color: overallStats.netBalance >= 0 ? EMERALD : ROSE,
      icon: <Banknote size={18} color="#ffffff" />,
      iconColors:
        overallStats.netBalance >= 0
          ? (['#10b981', '#059669'] as [string, string])
          : (['#ef4444', '#dc2626'] as [string, string]),
    },
    {
      title: 'Gelir',
      value: formatMoney(overallStats.totalIncome),
      subtext: 'Son 6 Ay',
      color: EMERALD,
      icon: <TrendingUp size={18} color="#ffffff" />,
      iconColors: ['#10b981', '#059669'] as [string, string],
    },
    {
      title: 'Gider',
      value: formatMoney(overallStats.totalExpense),
      subtext: 'Son 6 Ay',
      color: ROSE,
      icon: <TrendingDown size={18} color="#ffffff" />,
      iconColors: ['#ef4444', '#dc2626'] as [string, string],
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Finansal Analiz"
        subtitle={`${monthlyStats.length} aylık trend • ${transactions.length} işlem`}
        icon={<BarChart2 size={19} color="#ffffff" />}
        iconColors={['#0ea5e9', '#0284c7']}
      />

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
        {/* Özet kartları */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {statCards.map((stat) => (
            <Card key={stat.title} style={{ flexBasis: '48%', flexGrow: 1 }} padded={false}>
              <View style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <IconTile colors={stat.iconColors} size={34}>
                    {stat.icon}
                  </IconTile>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: theme.textMuted,
                      letterSpacing: 0.3,
                    }}
                  >
                    {stat.title.toUpperCase()}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{ fontSize: 19, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.4 }}
                >
                  {stat.value}
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '600', color: stat.color, marginTop: 2 }}>
                  {stat.subtext}
                </Text>
              </View>
            </Card>
          ))}
        </View>

        {/* Gelir / Gider grafiği */}
        <Card padded={false}>
          <View style={{ padding: 16, paddingBottom: 8 }}>
            <SectionHeader
              title="Aylık Karşılaştırma"
              subtitle="Son 6 ay gelir ve gider"
              icon={<BarChart2 size={17} color={SKY} />}
              iconColors={['#0ea5e9', '#0284c7']}
              style={{ marginBottom: 0 }}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <LineChart
              data={lineDataGelirGider}
              width={chartWidth}
              height={220}
              chartConfig={chartConfig}
              bezier
              withDots={false}
              withInnerLines
              yAxisLabel="₺"
              yAxisSuffix=""
              style={{ paddingRight: 0 }}
            />
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, paddingBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: EMERALD }} />
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>Gelir</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ROSE }} />
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>Gider</Text>
            </View>
          </View>
        </Card>

        {/* Birikim trendi */}
        <Card padded={false}>
          <View style={{ padding: 16, paddingBottom: 8 }}>
            <SectionHeader
              title="Birikim Trendi"
              subtitle="Aylık net bakiye değişimi"
              icon={<PieChart size={17} color={AMBER} />}
              iconColors={['#f59e0b', '#d97706']}
              style={{ marginBottom: 0 }}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <LineChart
              data={lineDataNet}
              width={chartWidth}
              height={220}
              chartConfig={{ ...chartConfig, color: () => SKY, labelColor }}
              bezier
              withDots={false}
              withInnerLines
              yAxisLabel="₺"
              yAxisSuffix=""
              style={{ paddingRight: 0 }}
            />
          </ScrollView>
          <View style={{ height: 10 }} />
        </Card>

        {/* Aylık döküm */}
        <Card padded={false}>
          <View style={{ padding: 16 }}>
            <SectionHeader
              title="Aylık Döküm"
              subtitle="Ay bazında gelir, gider ve net"
              icon={<Wallet size={17} color={colors.primary} />}
              iconColors={colors.primaryGradient}
              style={{ marginBottom: 10 }}
            />
            <View style={{ gap: 8 }}>
              {monthlyStats.map((s, idx) => (
                <View
                  key={`${s.month}-${idx}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 14,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : theme.cardSubtle,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.textPrimary, flex: 1 }}>
                    {s.month}
                  </Text>
                  <View style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 10 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: EMERALD }}>
                      +{formatMoney(s.income)}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: ROSE }}>
                      -{formatMoney(s.expense)}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '900',
                        color: s.net >= 0 ? EMERALD : ROSE,
                        minWidth: 74,
                        textAlign: 'right',
                      }}
                    >
                      {s.net >= 0 ? '+' : ''}
                      {formatMoney(s.net)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}
