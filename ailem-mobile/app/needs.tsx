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
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  Circle,
  PackagePlus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import type { Need } from '../lib/data';
import { addNeed, deleteNeed, onNeedsUpdate, updateNeed } from '../lib/dataService';
import { useAppTheme } from '../constants/theme';
import {
  Chip,
  EmptyState,
  ProgressBar,
  ScreenHeader,
  TextField,
} from '../components/ui';

const sortNeeds = (items: Need[]) =>
  [...items].sort((a, b) => {
    if (a.isPurchased !== b.isPurchased) return a.isPurchased ? 1 : -1;
    if (!a.isPurchased && a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

type FilterKey = 'all' | 'pending' | 'bought';

export default function NeedsScreen() {
  const { theme, isDark, colors } = useAppTheme();
  const { familyId, user } = useAuth();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [needs, setNeeds] = useState<Need[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNeed, setNewNeed] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  useEffect(() => {
    if (!familyId) {
      setNeeds([]);
      setLoading(false);
      return;
    }
    const unsubscribe = onNeedsUpdate(
      (data) => {
        setNeeds(sortNeeds(data));
        setLoading(false);
      },
      familyId
    );
    return () => unsubscribe();
  }, [familyId]);

  const boughtCount = useMemo(() => needs.filter((n) => n.isPurchased).length, [needs]);
  const urgentCount = useMemo(
    () => needs.filter((n) => n.isUrgent && !n.isPurchased).length,
    [needs]
  );
  const filteredNeeds = useMemo(() => {
    if (filter === 'pending') return needs.filter((n) => !n.isPurchased);
    if (filter === 'bought') return needs.filter((n) => n.isPurchased);
    return needs;
  }, [needs, filter]);
  const progress = needs.length > 0 ? Math.round((boughtCount / needs.length) * 100) : 0;

  const handleAdd = async () => {
    const clean = newNeed.trim();
    if (!clean) {
      notify('Eksik bilgi', 'Lütfen ihtiyaç adını yazın.');
      return;
    }
    if (!familyId || !user) {
      notify('Hata', 'Aile bilgisi bulunamadı.');
      return;
    }
    try {
      setSaving(true);
      await addNeed({ name: clean, isUrgent, addedBy: user.uid });
      setNewNeed('');
      setIsUrgent(false);
    } catch (e: any) {
      notify('Hata', e?.message || 'İhtiyaç eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (need: Need) => {
    try {
      await updateNeed(need.id, { isPurchased: !need.isPurchased });
    } catch (e: any) {
      notify('Hata', e?.message || 'Durum güncellenemedi.');
    }
  };

  const confirmDelete = (need: Need) => {
    const runDelete = async () => {
      try {
        await deleteNeed(need.id);
      } catch (e: any) {
        notify('Hata', e?.message || 'İhtiyaç silinemedi.');
      }
    };
    const message = `"${need.name}" listeden kaldırılsın mı?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('İhtiyacı Sil', message, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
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
        title="İhtiyaç Listesi"
        subtitle="Acil ve gelecek ihtiyaçlar"
        icon={<PackagePlus size={19} color="#fff" />}
        iconColors={['#10b981', '#059669']}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Özet kartı */}
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: theme.card, borderColor: theme.cardBorder },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textMuted }}>
                Alışveriş ilerlemesi
              </Text>
              <Text style={{ fontSize: 22, fontWeight: '800', color: theme.textPrimary, letterSpacing: -0.5, marginTop: 1 }}>
                {boughtCount} / {needs.length}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#10b981' }}>
                %{progress} tamamlandı
              </Text>
              {urgentCount > 0 ? (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#f43f5e' }}>
                  {urgentCount} acil ihtiyaç
                </Text>
              ) : null}
            </View>
          </View>
          <ProgressBar value={progress} color="#10b981" />
        </View>

        {/* Yeni ihtiyaç ekleme */}
        <View
          style={[
            styles.addCard,
            { backgroundColor: theme.card, borderColor: theme.cardBorder },
          ]}
        >
          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary, marginBottom: 10 }}>
            Yeni İhtiyaç Ekle
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextField
              placeholder="Örn: Süt, Yumurta, Meyve..."
              value={newNeed}
              onChangeText={setNewNeed}
              returnKeyType="done"
              onSubmitEditing={handleAdd}
              containerStyle={{ flex: 1 }}
            />
            <TouchableOpacity
              onPress={handleAdd}
              disabled={saving}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="İhtiyaç ekle"
              style={[
                styles.addBtn,
                { backgroundColor: '#10b981', opacity: saving ? 0.6 : 1 },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Plus size={22} color="#fff" strokeWidth={2.6} />
              )}
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={() => setIsUrgent((v) => !v)}
            activeOpacity={0.8}
            style={styles.urgentRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isUrgent }}
          >
            <View
              style={[
                styles.checkbox,
                {
                  backgroundColor: isUrgent ? '#f43f5e' : 'transparent',
                  borderColor: isUrgent ? '#f43f5e' : isDark ? 'rgba(255,255,255,0.22)' : '#cbd5e1',
                },
              ]}
            >
              {isUrgent ? <CheckCircle2 size={13} color="#fff" /> : null}
            </View>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.textSecondary }}>
              Acil İhtiyaç
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filtreler */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <Chip label="Tümü" active={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Alınacak" active={filter === 'pending'} onPress={() => setFilter('pending')} />
          <Chip label="Alındı" active={filter === 'bought'} onPress={() => setFilter('bought')} />
        </View>

        {filteredNeeds.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={28} color="#10b981" />}
            accent="#10b981"
            title={needs.length === 0 ? 'İhtiyaç listesi boş' : 'Bu filtrede ihtiyaç yok'}
            description={
              needs.length === 0
                ? 'Eviniz için ihtiyaç duyduğunuz ürünleri ekleyin; aldıkça işaretleyin.'
                : 'Farklı bir filtre seçebilir veya yeni bir ihtiyaç ekleyebilirsiniz.'
            }
          />
        ) : (
          <View style={{ gap: 9 }}>
            {filteredNeeds.map((need) => {
              const bought = need.isPurchased;
              return (
                <View
                  key={need.id}
                  style={[
                    styles.needCard,
                    {
                      backgroundColor: theme.card,
                      borderColor: bought
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.25)'
                          : '#d1fae5'
                        : need.isUrgent
                          ? isDark
                            ? 'rgba(244, 63, 94, 0.3)'
                            : '#fecdd3'
                          : theme.cardBorder,
                      opacity: bought ? 0.72 : 1,
                    },
                  ]}
                >
                  <TouchableOpacity
                    onPress={() => toggleStatus(need)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: bought }}
                    accessibilityLabel={`${need.name} ${bought ? 'alındı' : 'alınacak'}`}
                  >
                    {bought ? (
                      <CheckCircle2 size={24} color="#10b981" />
                    ) : (
                      <Circle size={24} color={isDark ? '#64748b' : '#cbd5e1'} />
                    )}
                  </TouchableOpacity>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '700',
                        color: bought ? theme.textMuted : theme.textPrimary,
                        textDecorationLine: bought ? 'line-through' : 'none',
                      }}
                    >
                      {need.name}
                    </Text>
                    {need.isUrgent && !bought ? (
                      <View style={styles.urgentBadge}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#f43f5e', letterSpacing: 0.5 }}>
                          ACİL
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    onPress={() => confirmDelete(need)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${need.name} ihtiyacını sil`}
                    style={styles.deleteBtn}
                  >
                    <Trash2 size={17} color={isDark ? '#f87171' : '#ef4444'} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  addCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  addBtn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urgentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  needCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 13,
    paddingLeft: 14,
    paddingRight: 6,
  },
  urgentBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  deleteBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
