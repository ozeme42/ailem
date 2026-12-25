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
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banknote,
  Briefcase,
  Bus,
  Check,
  CircleEllipsis,
  CreditCard,
  DollarSign,
  FileText,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Landmark,
  List,
  ListTree,
  Pencil,
  Plus,
  Printer,
  Settings,
  Shirt,
  ShoppingCart,
  Tags,
  Trash2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react-native';

import {
  addBudgetCategory,
  deleteBudgetCategory,
  onBudgetCategoriesUpdate,
  updateBudgetCategory,
} from '../lib/dataService';
import type { BudgetCategory } from '../lib/data';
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

const AVAILABLE_ICONS = [
  { name: 'ShoppingCart', icon: ShoppingCart },
  { name: 'Utensils', icon: Utensils },
  { name: 'Bus', icon: Bus },
  { name: 'FileText', icon: FileText },
  { name: 'Gamepad2', icon: Gamepad2 },
  { name: 'HeartPulse', icon: HeartPulse },
  { name: 'Shirt', icon: Shirt },
  { name: 'GraduationCap', icon: GraduationCap },
  { name: 'DollarSign', icon: DollarSign },
  { name: 'CircleEllipsis', icon: CircleEllipsis },
  { name: 'Wallet', icon: Wallet },
  { name: 'Banknote', icon: Banknote },
  { name: 'Landmark', icon: Landmark },
  { name: 'CreditCard', icon: CreditCard },
  { name: 'Briefcase', icon: Briefcase },
  { name: 'List', icon: List },
  { name: 'Settings', icon: Settings },
  { name: 'Printer', icon: Printer },
  { name: 'Pencil', icon: Pencil },
  { name: 'ListTree', icon: ListTree },
];

const AVAILABLE_COLORS = [
  '#f97316',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#14b8a6',
  '#eab308',
  '#84cc16',
  '#06b6d4',
  '#6366f1',
  '#f43f5e',
  '#8b5cf6',
];

type CategoryFilter = 'all' | 'expense' | 'income';

function isStandardIcon(icon?: string): boolean {
  return !!icon && AVAILABLE_ICONS.some((item) => item.name === icon);
}

export default function BudgetCategoriesScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'income' | 'expense'>('expense');
  const [catIcon, setCatIcon] = useState('CircleEllipsis');
  const [catColor, setCatColor] = useState('#8b5cf6');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    setLoading(true);
    try {
      unsubscribe = onBudgetCategoriesUpdate((data: BudgetCategory[]) => {
        setCategories(data);
        setLoading(false);
        setRefreshing(false);
      });
    } catch (e) {
      console.error('Error fetching budget categories:', e);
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

  const incomeCount = useMemo(() => categories.filter((c) => c.type === 'income').length, [categories]);
  const expenseCount = useMemo(() => categories.filter((c) => c.type === 'expense').length, [categories]);

  const filteredCategories = useMemo(() => {
    const list = filter === 'all' ? categories : categories.filter((c) => c.type === filter);
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [categories, filter]);

  const openAddModal = () => {
    setEditingId(null);
    setCatName('');
    setCatType(filter === 'income' ? 'income' : 'expense');
    setCatIcon('CircleEllipsis');
    setCatColor('#8b5cf6');
    setIsModalOpen(true);
  };

  const openEditModal = (cat: BudgetCategory) => {
    setEditingId(cat.id);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatIcon(cat.icon || 'CircleEllipsis');
    setCatColor(cat.color || (cat.type === 'income' ? '#10b981' : '#ef4444'));
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!catName.trim()) {
      notify('Eksik Bilgi', 'Kategori adı boş olamaz.');
      return;
    }
    if (categories.some((c) => c.name.trim().toLocaleLowerCase('tr') === catName.trim().toLocaleLowerCase('tr') && c.id !== editingId)) {
      notify('Tekrar Eden Kategori', 'Bu adla bir kategori zaten var.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: catName.trim(),
        type: catType,
        icon: catIcon || 'CircleEllipsis',
        color: catColor,
      };
      if (editingId) {
        await updateBudgetCategory(editingId, payload);
      } else {
        await addBudgetCategory(payload);
      }
      setIsModalOpen(false);
    } catch (e) {
      console.error('Error saving category:', e);
      notify('Hata', 'Kategori kaydedilirken bir sorun oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editingId) return;
    const idToDelete = editingId;
    const runDelete = async () => {
      try {
        await deleteBudgetCategory(idToDelete);
        setIsModalOpen(false);
        setEditingId(null);
      } catch (e) {
        console.error('Error deleting category:', e);
        notify('Hata', 'Kategori silinirken bir sorun oluştu.');
      }
    };
    const message =
      'Bu kategoriyi silmek istediğinize emin misiniz? Geçmiş işlemlerinizde bu kategori adı görünmeye devam edebilir.';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Kategoriyi Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const headerRight = (
    <HeaderAction onPress={openAddModal} label="Yeni kategori ekle" tint={colors.primary} variant="solid">
      <Plus size={20} color="#ffffff" />
    </HeaderAction>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader
          title="Kategoriler"
          subtitle="Gelir ve gider kategorileri"
          icon={<Tags size={19} color="#ffffff" />}
          iconColors={['#ec4899', '#db2777']}
          right={headerRight}
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textMuted }}>Yükleniyor...</Text>
        </View>
      </View>
    );
  }

  const selectedIconIsStandard = isStandardIcon(catIcon);
  const SelectedIcon = AVAILABLE_ICONS.find((item) => item.name === catIcon)?.icon;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Kategoriler"
        subtitle={`${categories.length} kategori • ${incomeCount} gelir, ${expenseCount} gider`}
        icon={<Tags size={19} color="#ffffff" />}
        iconColors={['#ec4899', '#db2777']}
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
                <DollarSign size={18} color="#ffffff" />
              </IconTile>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>GELİR</Text>
                <Text style={{ fontSize: 22, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.5 }}>
                  {incomeCount}
                </Text>
              </View>
            </View>
          </Card>
          <Card style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconTile colors={['#ef4444', '#dc2626']} size={38}>
                <ShoppingCart size={18} color="#ffffff" />
              </IconTile>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>GİDER</Text>
                <Text style={{ fontSize: 22, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.5 }}>
                  {expenseCount}
                </Text>
              </View>
            </View>
          </Card>
        </View>

        <SegmentedControl<CategoryFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'all', label: `Tümü (${categories.length})` },
            { key: 'expense', label: `Gider (${expenseCount})` },
            { key: 'income', label: `Gelir (${incomeCount})` },
          ]}
        />

        <SectionHeader
          title="Kategori Listesi"
          subtitle="Düzenlemek için bir kategoriye dokunun"
          icon={<ListTree size={17} color={colors.primary} />}
          iconColors={colors.primaryGradient}
        />

        {filteredCategories.length === 0 ? (
          <EmptyState
            icon={<Tags size={28} color="#ec4899" />}
            title={categories.length === 0 ? 'Henüz kategori yok' : 'Bu türde kategori yok'}
            description={
              categories.length === 0
                ? 'Gelir ve giderlerinizi sınıflandırmak için ilk kategorinizi oluşturun.'
                : 'Farklı bir filtre seçin veya yeni bir kategori ekleyin.'
            }
            accent="#ec4899"
            action={
              <AppButton
                title="Kategori Ekle"
                icon={<Plus size={18} color="#ffffff" />}
                onPress={openAddModal}
              />
            }
          />
        ) : (
          <View style={{ gap: 10 }}>
            {filteredCategories.map((cat) => {
              const tint = cat.color || (cat.type === 'income' ? '#10b981' : '#ef4444');
              const standard = isStandardIcon(cat.icon);
              const IconComp = AVAILABLE_ICONS.find((item) => item.name === cat.icon)?.icon || Tags;
              return (
                <Card key={cat.id} onPress={() => openEditModal(cat)} padded={false}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
                    <View
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 15,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: `${tint}22`,
                      }}
                    >
                      {standard ? (
                        <IconComp size={21} color={tint} />
                      ) : (
                        <Text style={{ fontSize: 22 }}>{cat.icon || '🏷️'}</Text>
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 15, fontWeight: '800', color: theme.textPrimary }}
                      >
                        {cat.name}
                      </Text>
                      <View style={{ flexDirection: 'row', marginTop: 4 }}>
                        <Badge
                          label={cat.type === 'income' ? 'Gelir' : 'Gider'}
                          color={cat.type === 'income' ? '#10b981' : '#ef4444'}
                        />
                      </View>
                    </View>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle,
                      }}
                    >
                      <Pencil size={14} color={theme.textMuted} />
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
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: `${catColor}22`,
                    }}
                  >
                    {selectedIconIsStandard && SelectedIcon ? (
                      <SelectedIcon size={20} color={catColor} />
                    ) : (
                      <Text style={{ fontSize: 21 }}>{catIcon || '🏷️'}</Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 19, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.3 }}>
                      {editingId ? 'Kategoriyi Düzenle' : 'Yeni Kategori'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                      İsim, tür, simge ve renk seçin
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
                  <SegmentedControl<'income' | 'expense'>
                    value={catType}
                    onChange={(next) => {
                      setCatType(next);
                      if (next === 'income' && catColor === '#ef4444') setCatColor('#10b981');
                    }}
                    options={[
                      { key: 'expense', label: 'Gider (-)' },
                      { key: 'income', label: 'Gelir (+)' },
                    ]}
                  />

                  <TextField
                    label="Kategori Adı"
                    placeholder="Örn: Market, Kira, Eğlence..."
                    value={catName}
                    onChangeText={setCatName}
                    icon={<Tags size={17} color={colors.primary} />}
                  />

                  <View>
                    <Text style={styles.fieldLabel}>Simge ve Emoji</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                      <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 2 }}>
                        <View
                          style={{
                            width: 46,
                            height: 46,
                            borderRadius: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: 2,
                            borderColor: !selectedIconIsStandard ? '#6366f1' : theme.inputBorder,
                            backgroundColor: !selectedIconIsStandard ? 'rgba(99,102,241,0.12)' : theme.inputBg,
                          }}
                        >
                          <TextInput
                            maxLength={3}
                            placeholder="😊"
                            placeholderTextColor={theme.textMuted}
                            style={{
                              fontSize: 20,
                              textAlign: 'center',
                              width: '100%',
                              height: '100%',
                              color: theme.textPrimary,
                            }}
                            value={!selectedIconIsStandard ? catIcon : ''}
                            onChangeText={(text) => setCatIcon(text)}
                            onFocus={() => {
                              if (selectedIconIsStandard) setCatIcon('');
                            }}
                          />
                        </View>
                        {AVAILABLE_ICONS.map((item) => {
                          const IconComp = item.icon;
                          const selected = catIcon === item.name;
                          return (
                            <TouchableOpacity
                              key={item.name}
                              onPress={() => setCatIcon(item.name)}
                              accessibilityRole="button"
                              accessibilityLabel={`${item.name} simgesi`}
                              style={{
                                width: 46,
                                height: 46,
                                borderRadius: 14,
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderWidth: 2,
                                borderColor: selected ? catColor : theme.inputBorder,
                                backgroundColor: selected ? `${catColor}22` : theme.inputBg,
                              }}
                            >
                              <IconComp size={20} color={selected ? catColor : theme.textMuted} />
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
                  </View>

                  <View>
                    <Text style={styles.fieldLabel}>Renk</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={{ flexDirection: 'row', gap: 9, paddingVertical: 2 }}>
                        {AVAILABLE_COLORS.map((color) => {
                          const selected = catColor === color;
                          return (
                            <TouchableOpacity
                              key={color}
                              onPress={() => setCatColor(color)}
                              accessibilityRole="button"
                              accessibilityLabel={`Renk ${color}`}
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 19,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: color,
                                borderWidth: 2,
                                borderColor: selected ? theme.textPrimary : 'transparent',
                              }}
                            >
                              {selected ? <Check size={16} color="#ffffff" /> : null}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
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

const styles = StyleSheet.create({
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 7,
    marginLeft: 2,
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
