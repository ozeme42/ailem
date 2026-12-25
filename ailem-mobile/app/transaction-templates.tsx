import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
  Zap,
} from 'lucide-react-native';

import {
  addTransactionTemplate,
  deleteTransactionTemplate,
  onAccountsUpdate,
  onBudgetCategoriesUpdate,
  onTransactionTemplatesUpdate,
  updateTransactionTemplate,
} from '../lib/dataService';
import type { Account, BudgetCategory, TransactionTemplate } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Badge,
  Card,
  Chip,
  EmptyState,
  HeaderAction,
  IconTile,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';

type TemplateType = 'income' | 'expense';

function formatAmount(value: number): string {
  return Number(value || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

export default function TransactionTemplatesScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [templates, setTemplates] = useState<TransactionTemplate[]>([]);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let catUnsub: (() => void) | undefined;
    let accUnsub: (() => void) | undefined;
    setLoading(true);
    try {
      unsubscribe = onTransactionTemplatesUpdate((data: TransactionTemplate[]) => {
        setTemplates(data);
        setLoading(false);
        setRefreshing(false);
      });
      catUnsub = onBudgetCategoriesUpdate((data) => setCategories(data));
      accUnsub = onAccountsUpdate((data) => setAccounts(data));
    } catch (e) {
      console.log('Error fetching templates:', e);
      setLoading(false);
      setRefreshing(false);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      if (typeof catUnsub === 'function') catUnsub();
      if (typeof accUnsub === 'function') accUnsub();
    };
  }, [refreshNonce]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');
  const [tempType, setTempType] = useState<TemplateType>('expense');
  const [tempAmount, setTempAmount] = useState('');
  const [tempCategory, setTempCategory] = useState('');
  const [tempAccountId, setTempAccountId] = useState('');
  const [saving, setSaving] = useState(false);

  const incomeTemplates = useMemo(() => templates.filter((t) => t.type === 'income').length, [templates]);
  const expenseTemplates = useMemo(() => templates.filter((t) => t.type === 'expense').length, [templates]);

  const eligibleAccounts = useMemo(() => {
    if (tempType === 'income') {
      return accounts.filter((a) => a.type !== 'credit-card' && a.type !== 'debt');
    }
    return accounts;
  }, [accounts, tempType]);

  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === tempType),
    [categories, tempType]
  );

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name || 'Hesap Seçilmemiş';

  const openAddModal = () => {
    setEditingId(null);
    setTempName('');
    setTempType('expense');
    setTempAmount('');
    setTempCategory('');
    setTempAccountId(accounts[0]?.id || '');
    setIsModalOpen(true);
  };

  const openEditModal = (t: TransactionTemplate) => {
    setEditingId(t.id);
    setTempName(t.name);
    setTempType(t.type);
    setTempAmount(t.amount ? t.amount.toString() : '');
    setTempCategory(t.category || '');
    setTempAccountId(t.accountId || accounts[0]?.id || '');
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!tempName.trim()) {
      notify('Eksik Bilgi', 'Şablon adı boş olamaz.');
      return;
    }
    const parsed = tempAmount.trim() ? parseFloat(tempAmount.replace(',', '.')) : 0;
    const amt = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;

    setSaving(true);
    try {
      const dataToSave = {
        name: tempName.trim(),
        type: tempType,
        amount: amt,
        category: tempCategory,
        accountId: tempAccountId,
      };
      if (editingId) {
        await updateTransactionTemplate(editingId, dataToSave);
      } else {
        await addTransactionTemplate(dataToSave as any);
      }
      setIsModalOpen(false);
    } catch (e) {
      console.log('Error saving template:', e);
      notify('Hata', 'Şablon kaydedilirken bir sorun oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editingId) return;
    const idToDelete = editingId;
    const runDelete = async () => {
      try {
        await deleteTransactionTemplate(idToDelete);
        setIsModalOpen(false);
        setEditingId(null);
      } catch (e) {
        console.log('Error deleting template:', e);
        notify('Hata', 'Şablon silinirken bir sorun oluştu.');
      }
    };
    const message = 'Bu şablonu silmek istediğinize emin misiniz?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Şablonu Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const headerRight = (
    <HeaderAction onPress={openAddModal} label="Yeni şablon ekle" tint={colors.primary} variant="solid">
      <Plus size={20} color="#ffffff" />
    </HeaderAction>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader
          title="Hızlı İşlemler"
          subtitle="Kaydedilmiş şablonlarla tek dokunuşta işlem"
          icon={<Zap size={19} color="#ffffff" />}
          iconColors={['#10b981', '#059669']}
          right={headerRight}
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textMuted }}>Yükleniyor...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Hızlı İşlemler"
        subtitle={`${templates.length} şablon • ${expenseTemplates} gider, ${incomeTemplates} gelir`}
        icon={<Zap size={19} color="#ffffff" />}
        iconColors={['#10b981', '#059669']}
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
        {/* Özet kartları */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconTile colors={['#10b981', '#059669']} size={38}>
                <ArrowUpCircle size={18} color="#ffffff" />
              </IconTile>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>GELİR ŞABLONU</Text>
                <Text style={{ fontSize: 22, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.5 }}>
                  {incomeTemplates}
                </Text>
              </View>
            </View>
          </Card>
          <Card style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconTile colors={['#f43f5e', '#e11d48']} size={38}>
                <ArrowDownCircle size={18} color="#ffffff" />
              </IconTile>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>GİDER ŞABLONU</Text>
                <Text style={{ fontSize: 22, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.5 }}>
                  {expenseTemplates}
                </Text>
              </View>
            </View>
          </Card>
        </View>

        <SectionHeader
          title="Şablonlarım"
          subtitle="Düzenlemek için bir şablona dokunun"
          icon={<Zap size={17} color={colors.primary} />}
          iconColors={colors.primaryGradient}
        />

        {templates.length === 0 ? (
          <EmptyState
            icon={<Wallet size={28} color="#10b981" />}
            title="Henüz hızlı işlem şablonu yok"
            description="Sık kullandığınız gelir ve giderleri şablon olarak kaydedin, bütçe ekranında tek dokunuşla uygulayın."
            accent="#10b981"
            action={
              <AppButton
                title="İlk Şablonu Ekle"
                icon={<Plus size={18} color="#ffffff" />}
                onPress={openAddModal}
              />
            }
          />
        ) : (
          <View style={{ gap: 10 }}>
            {templates.map((t) => {
              const isIncome = t.type === 'income';
              const tint = isIncome ? '#10b981' : '#f43f5e';
              return (
                <Card key={t.id} onPress={() => openEditModal(t)} padded={false}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
                    <IconTile colors={isIncome ? ['#10b981', '#059669'] : ['#f43f5e', '#e11d48']} size={44}>
                      {isIncome ? (
                        <ArrowUpCircle size={21} color="#ffffff" />
                      ) : (
                        <ArrowDownCircle size={21} color="#ffffff" />
                      )}
                    </IconTile>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '800', color: theme.textPrimary }}>
                        {t.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                        <Badge label={t.category || 'Kategorisiz'} color={isIncome ? '#10b981' : '#f43f5e'} />
                        <Badge label={accountName(t.accountId)} color={colors.primary} />
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: tint }}>
                        {isIncome ? '+' : '-'}₺{formatAmount(t.amount || 0)}
                      </Text>
                      <View style={{ marginTop: 4 }}>
                        <Pencil size={13} color={theme.textMuted} />
                      </View>
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Ekle / Düzenle modalı */}
      <Modal visible={isModalOpen} animationType="slide" transparent onRequestClose={() => setIsModalOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.55)' }}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <TouchableOpacity activeOpacity={1} onPress={() => setIsModalOpen(false)} style={{ flex: 1 }} />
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
                maxHeight: '92%',
              }}
            >
              <View style={styles.sheetHandle} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <IconTile colors={['#10b981', '#059669']} size={42}>
                    <Zap size={20} color="#ffffff" />
                  </IconTile>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 19, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.3 }}>
                      {editingId ? 'Şablonu Düzenle' : 'Yeni Şablon'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                      Tek dokunuşla uygulanacak işlem bilgileri
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setIsModalOpen(false)}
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
                <View style={{ gap: 14 }}>
                  <SegmentedControl<TemplateType>
                    value={tempType}
                    onChange={(next) => {
                      setTempType(next);
                      setTempCategory('');
                      if (next === 'income') {
                        const validAccounts = accounts.filter(
                          (a) => a.type !== 'credit-card' && a.type !== 'debt'
                        );
                        if (validAccounts.length > 0 && !validAccounts.find((a) => a.id === tempAccountId)) {
                          setTempAccountId(validAccounts[0].id);
                        }
                      }
                    }}
                    options={[
                      { key: 'expense', label: 'Gider (-)' },
                      { key: 'income', label: 'Gelir (+)' },
                    ]}
                  />

                  <TextField
                    label="Şablon Adı"
                    placeholder="Örn: Market Alışverişi..."
                    value={tempName}
                    onChangeText={setTempName}
                    icon={<Pencil size={16} color={colors.primary} />}
                  />

                  <View>
                    <Text style={styles.fieldLabel}>Hesap</Text>
                    {eligibleAccounts.length === 0 ? (
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, paddingVertical: 6 }}>
                        Bu işlem tipi için uygun hesap bulunamadı.
                      </Text>
                    ) : (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 2 }}>
                          {eligibleAccounts.map((acc) => (
                            <Chip
                              key={acc.id}
                              label={acc.name}
                              active={tempAccountId === acc.id}
                              color="#10b981"
                              onPress={() => setTempAccountId(acc.id)}
                            />
                          ))}
                        </View>
                      </ScrollView>
                    )}
                  </View>

                  <TextField
                    label="Varsayılan Tutar (₺)"
                    placeholder="0,00 (Opsiyonel)"
                    value={tempAmount}
                    onChangeText={setTempAmount}
                    keyboardType="numeric"
                    icon={<Wallet size={16} color={colors.primary} />}
                  />

                  <View>
                    <Text style={styles.fieldLabel}>Kategori</Text>
                    {typeCategories.length === 0 ? (
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, paddingVertical: 6 }}>
                        Bu tipte kategori bulunmuyor. Kategoriler ekranından ekleyebilirsiniz.
                      </Text>
                    ) : (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 2 }}>
                          {typeCategories.map((cat) => (
                            <Chip
                              key={cat.id}
                              label={cat.name}
                              active={tempCategory === cat.name}
                              color={cat.color || colors.primary}
                              onPress={() => setTempCategory(tempCategory === cat.name ? '' : cat.name)}
                            />
                          ))}
                        </View>
                      </ScrollView>
                    )}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    {editingId ? (
                      <AppButton
                        title="Sil"
                        variant="danger"
                        icon={<Trash2 size={17} color="#ffffff" />}
                        onPress={handleDelete}
                        fullWidth={false}
                        style={{ paddingHorizontal: 18 }}
                      />
                    ) : null}
                    <AppButton
                      title={editingId ? 'Güncelle' : 'Kaydet'}
                      loading={saving}
                      loadingTitle="Kaydediliyor..."
                      icon={<Check size={18} color="#ffffff" />}
                      onPress={handleSave}
                      style={{ flex: 1 }}
                      fullWidth={false}
                    />
                  </View>
                </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = {
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#64748b',
    marginBottom: 7,
    marginLeft: 2,
  },
  sheetHandle: {
    alignSelf: 'center' as const,
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.4)',
    marginBottom: 14,
  },
};
