import { LinearGradient } from 'expo-linear-gradient';
import {
  Check,
  Edit3,
  Layers,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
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
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { cardShadow, useAppTheme } from '../constants/theme';
import { Book } from '../lib/data';
import {
  addLibraryCategory,
  clearAllLibraryCategories,
  deleteLibraryCategory,
  renameLibraryCategory,
} from '../lib/dataService';

interface LibraryCategoryManagerModalProps {
  visible: boolean;
  categories: string[];
  books?: Book[];
  selectedCategories?: string[];
  onToggleSelect?: (category: string) => void;
  onClose: () => void;
  onCategoryRenamed?: (oldName: string, newName: string) => void;
  onCategoryDeleted?: (name: string) => void;
  onCategoryAdded?: (name: string) => void;
}

const ACCENT_PALETTE = [
  '#10b981',
  '#6366f1',
  '#f59e0b',
  '#f43f5e',
  '#0ea5e9',
  '#8b5cf6',
  '#14b8a6',
];

const colorForCategory = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  }
  return ACCENT_PALETTE[Math.abs(hash) % ACCENT_PALETTE.length];
};

export default function LibraryCategoryManagerModal({
  visible,
  categories,
  books = [],
  selectedCategories,
  onToggleSelect,
  onClose,
  onCategoryRenamed,
  onCategoryDeleted,
  onCategoryAdded,
}: LibraryCategoryManagerModalProps) {
  const { theme, isDark } = useAppTheme();

  const emerald = '#10b981';
  const emeraldText = isDark ? '#6ee7b7' : '#047857';
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)';
  const danger = '#ef4444';
  const dangerSoft = isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)';

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [newCategoryName, setNewCategoryName] = useState('');
  const [addFocused, setAddFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [hiddenDeleted, setHiddenDeleted] = useState<string[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setConfirmDeleteCat(null);
      setConfirmClearAll(false);
      setEditingCategory(null);
      setHiddenDeleted([]);
    }
  }, [visible]);

  // Clear optimistic delete tracking once parent categories reflect deletion
  useEffect(() => {
    setHiddenDeleted((prev) => prev.filter((name) => categories.includes(name)));
  }, [categories]);

  const bookCountMap = useMemo(() => {
    const map = new Map<string, number>();
    books.forEach((b) => {
      (b.tags || []).forEach((t) => {
        map.set(t, (map.get(t) || 0) + 1);
      });
    });
    return map;
  }, [books]);

  const activeCategories = useMemo(() => {
    const unique = Array.from(new Set(categories.map((c) => c.trim()).filter(Boolean)));
    return unique.filter((c) => !hiddenDeleted.includes(c));
  }, [categories, hiddenDeleted]);

  const sortedCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeCategories
      .filter((c) => !q || c.toLowerCase().includes(q))
      .sort((a, b) => a.localeCompare(b, 'tr'));
  }, [activeCategories, searchQuery]);

  const handleCreate = async () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    setBusyKey('add');
    try {
      const saved = await addLibraryCategory(clean);
      if (saved) {
        onCategoryAdded?.(saved);
        setNewCategoryName('');
      }
    } catch {
      notify('Hata', 'Kategori eklenemedi.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartEdit = (cat: string) => {
    setConfirmDeleteCat(null);
    setConfirmClearAll(false);
    setEditingCategory(cat);
    setEditingDraft(cat);
  };

  const handleCommitRename = async () => {
    if (!editingCategory) return;
    const cleanNew = editingDraft.trim();
    if (!cleanNew) {
      notify('Hata', 'Kategori adı boş bırakılamaz.');
      return;
    }
    if (cleanNew === editingCategory) {
      setEditingCategory(null);
      return;
    }
    setBusyKey(`edit:${editingCategory}`);
    try {
      const oldName = editingCategory;
      await renameLibraryCategory(oldName, cleanNew);
      onCategoryRenamed?.(oldName, cleanNew);
      setEditingCategory(null);
      setEditingDraft('');
    } catch {
      notify('Hata', 'Kategori adı değiştirilemedi.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmDelete = async (cat: string) => {
    setBusyKey(`del:${cat}`);
    setHiddenDeleted((prev) => [...prev, cat]);
    setConfirmDeleteCat(null);
    try {
      await deleteLibraryCategory(cat, true);
      onCategoryDeleted?.(cat);
    } catch {
      setHiddenDeleted((prev) => prev.filter((x) => x !== cat));
      notify('Hata', 'Kategori silinirken hata oluştu.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmClearAll = async () => {
    const snapshot = [...activeCategories];
    setBusyKey('clearAll');
    setHiddenDeleted(snapshot);
    setConfirmClearAll(false);
    try {
      await clearAllLibraryCategories(true);
      snapshot.forEach((cat) => onCategoryDeleted?.(cat));
    } catch {
      setHiddenDeleted([]);
      notify('Hata', 'Kategoriler temizlenirken hata oluştu.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: 'flex-end' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.backdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
          <View
            style={[
              styles.sheet,
              { backgroundColor: theme.bg, borderColor: theme.cardBorder },
            ]}
          >
            <View
              style={[
                styles.handle,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)' },
              ]}
            />

            {/* Header */}
            <View style={[styles.header, { borderBottomColor: theme.headerBorder }]}>
              <View style={styles.headerLeft}>
                <LinearGradient
                  colors={['#10b981', '#0d9488']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.headerIconBox}
                >
                  <Layers size={19} color="#ffffff" />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: theme.textPrimary }]}>
                    Kategorilerim ({activeCategories.length})
                  </Text>
                  <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                    Yalnızca sizin eklediğiniz kategoriler listelenir
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.8}
                style={[styles.closeBtn, { backgroundColor: theme.cardSubtle }]}
              >
                <X size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Quick Add Row */}
            <View style={[styles.addSection, { borderBottomColor: theme.headerBorder }]}>
              <View style={styles.addRow}>
                <View
                  style={[
                    styles.addInputWrap,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: addFocused ? emerald : theme.inputBorder,
                      borderWidth: addFocused ? 1.5 : 1,
                    },
                  ]}
                >
                  <Tag size={15} color={addFocused ? emerald : theme.textMuted} />
                  <TextInput
                    value={newCategoryName}
                    onChangeText={setNewCategoryName}
                    onFocus={() => setAddFocused(true)}
                    onBlur={() => setAddFocused(false)}
                    onSubmitEditing={handleCreate}
                    returnKeyType="done"
                    placeholder="Yeni kategori adı yazın... (Örn: Polisiye)"
                    placeholderTextColor={theme.textMuted}
                    style={[styles.addInput, { color: theme.textPrimary }]}
                  />
                </View>
                <TouchableOpacity
                  onPress={handleCreate}
                  disabled={busyKey === 'add' || !newCategoryName.trim()}
                  activeOpacity={0.85}
                  style={[
                    styles.addBtn,
                    {
                      backgroundColor: newCategoryName.trim() ? emerald : theme.cardSubtle,
                      borderColor: newCategoryName.trim() ? emerald : theme.cardBorder,
                      borderWidth: newCategoryName.trim() ? 0 : 1,
                      opacity: busyKey === 'add' ? 0.7 : 1,
                    },
                  ]}
                >
                  {busyKey === 'add' ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Plus
                        size={16}
                        color={newCategoryName.trim() ? '#ffffff' : theme.textMuted}
                      />
                      <Text
                        style={[
                          styles.addBtnText,
                          {
                            color: newCategoryName.trim() ? '#ffffff' : theme.textMuted,
                          },
                        ]}
                      >
                        Ekle
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {/* Toolbar: Search + Clear All */}
              {activeCategories.length > 0 ? (
                <View style={styles.toolbarRow}>
                  {activeCategories.length >= 5 ? (
                    <View
                      style={[
                        styles.searchBox,
                        { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                      ]}
                    >
                      <Search size={14} color={theme.textMuted} />
                      <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="Kategorilerimde ara..."
                        placeholderTextColor={theme.textMuted}
                        style={[styles.searchInput, { color: theme.textPrimary }]}
                      />
                      {searchQuery ? (
                        <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
                          <X size={14} color={theme.textMuted} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : (
                    <View style={{ flex: 1 }} />
                  )}

                  {!confirmClearAll ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        setConfirmDeleteCat(null);
                        setEditingCategory(null);
                        setConfirmClearAll(true);
                      }}
                      style={[styles.clearAllChip, { backgroundColor: dangerSoft }]}
                    >
                      <Trash2 size={12} color={danger} />
                      <Text style={[styles.clearAllText, { color: danger }]}>
                        Tümünü Sil
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}

              {/* Inline Clear-All Confirmation Bar */}
              {confirmClearAll ? (
                <View
                  style={[
                    styles.confirmBanner,
                    { backgroundColor: dangerSoft, borderColor: `${danger}40` },
                  ]}
                >
                  <Text style={[styles.confirmBannerText, { color: danger }]}>
                    Tüm kategoriler ({activeCategories.length}) silinsin mi?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 7 }}>
                    <TouchableOpacity
                      onPress={() => setConfirmClearAll(false)}
                      style={[styles.miniBtn, { backgroundColor: theme.card }]}
                    >
                      <Text style={[styles.miniBtnText, { color: theme.textPrimary }]}>Vazgeç</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleConfirmClearAll}
                      disabled={busyKey === 'clearAll'}
                      style={[styles.miniBtn, { backgroundColor: danger }]}
                    >
                      <Text style={[styles.miniBtnText, { color: '#ffffff' }]}>
                        Evet, Hepsini Sil
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Category List */}
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {sortedCategories.length === 0 ? (
                <View
                  style={[
                    styles.emptyBox,
                    {
                      backgroundColor: theme.card,
                      borderColor: theme.cardBorder,
                    },
                  ]}
                >
                  <LinearGradient
                    colors={['#6366f1', '#8b5cf6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyIcon}
                  >
                    <Tag size={26} color="#ffffff" />
                  </LinearGradient>
                  <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
                    {searchQuery ? 'Eşleşen kategori yok' : 'Henüz kendi kategoriniz yok'}
                  </Text>
                  <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                    Yukarıdaki kutuya istediğiniz kategori adını yazıp "Ekle" butonuna basabilirsiniz.
                  </Text>
                </View>
              ) : (
                sortedCategories.map((cat) => {
                  const accent = colorForCategory(cat);
                  const count = bookCountMap.get(cat);
                  const isEditing = editingCategory === cat;
                  const isConfirmingDel = confirmDeleteCat === cat;
                  const isSelected = selectedCategories?.includes(cat);
                  const isBusy = busyKey === `edit:${cat}` || busyKey === `del:${cat}`;

                  return (
                    <View
                      key={cat}
                      style={[
                        styles.catRow,
                        {
                          backgroundColor: isConfirmingDel
                            ? dangerSoft
                            : isSelected
                            ? emeraldSoft
                            : theme.card,
                          borderColor: isConfirmingDel
                            ? danger
                            : isSelected
                            ? emerald
                            : theme.cardBorder,
                          ...cardShadow(isDark),
                        },
                      ]}
                    >
                      {isEditing ? (
                        <View style={styles.editRow}>
                          <TextInput
                            value={editingDraft}
                            onChangeText={setEditingDraft}
                            onSubmitEditing={handleCommitRename}
                            autoFocus
                            style={[
                              styles.editInput,
                              {
                                backgroundColor: theme.inputBg,
                                color: theme.textPrimary,
                                borderColor: emerald,
                              },
                            ]}
                          />
                          <TouchableOpacity
                            onPress={handleCommitRename}
                            disabled={isBusy}
                            style={[styles.rowIconBtn, { backgroundColor: emerald }]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                              <Check size={16} color="#ffffff" />
                            )}
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingCategory(null);
                              setEditingDraft('');
                            }}
                            style={[styles.rowIconBtn, { backgroundColor: theme.cardSubtle }]}
                          >
                            <X size={16} color={theme.textMuted} />
                          </TouchableOpacity>
                        </View>
                      ) : isConfirmingDel ? (
                        <View style={styles.confirmRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.catName, { color: danger }]} numberOfLines={1}>
                              "{cat}" silinsin mi?
                            </Text>
                            {typeof count === 'number' && count > 0 ? (
                              <Text style={[styles.catCount, { color: danger }]}>
                                {count} kitaptan da kaldırılacak
                              </Text>
                            ) : null}
                          </View>
                          <TouchableOpacity
                            onPress={() => setConfirmDeleteCat(null)}
                            style={[styles.miniBtn, { backgroundColor: theme.card }]}
                          >
                            <Text style={[styles.miniBtnText, { color: theme.textPrimary }]}>İptal</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleConfirmDelete(cat)}
                            disabled={isBusy}
                            style={[styles.miniBtn, { backgroundColor: danger }]}
                          >
                            <Text style={[styles.miniBtnText, { color: '#ffffff' }]}>Sil</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <>
                          <TouchableOpacity
                            style={styles.catRowLeft}
                            activeOpacity={onToggleSelect ? 0.75 : 1}
                            onPress={() => onToggleSelect?.(cat)}
                          >
                            {onToggleSelect ? (
                              <View
                                style={[
                                  styles.checkBox,
                                  {
                                    backgroundColor: isSelected ? emerald : theme.cardSubtle,
                                    borderColor: isSelected ? emerald : theme.cardBorder,
                                  },
                                ]}
                              >
                                {isSelected ? <Check size={12} color="#ffffff" /> : null}
                              </View>
                            ) : (
                              <View
                                style={[
                                  styles.colorTile,
                                  {
                                    backgroundColor: isDark ? `${accent}26` : `${accent}16`,
                                  },
                                ]}
                              >
                                <Tag size={13} color={accent} />
                              </View>
                            )}
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.catName,
                                  { color: isSelected ? emeraldText : theme.textPrimary },
                                ]}
                                numberOfLines={1}
                              >
                                {cat}
                              </Text>
                              {typeof count === 'number' ? (
                                <Text style={[styles.catCount, { color: theme.textMuted }]}>
                                  {count === 0 ? 'Henüz kitap yok' : `${count} kitap`}
                                </Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>

                          <View style={styles.rowActions}>
                            <TouchableOpacity
                              onPress={() => handleStartEdit(cat)}
                              disabled={isBusy}
                              activeOpacity={0.8}
                              style={[styles.actionChip, { backgroundColor: theme.cardSubtle }]}
                            >
                              <Edit3 size={14} color={theme.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => {
                                setEditingCategory(null);
                                setConfirmClearAll(false);
                                setConfirmDeleteCat(cat);
                              }}
                              disabled={isBusy}
                              activeOpacity={0.8}
                              style={[styles.actionChip, { backgroundColor: dangerSoft }]}
                            >
                              {busyKey === `del:${cat}` ? (
                                <ActivityIndicator size="small" color={danger} />
                              ) : (
                                <Trash2 size={14} color={danger} />
                              )}
                            </TouchableOpacity>
                          </View>
                        </>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* Footer */}
            <View style={[styles.footer, { borderTopColor: theme.headerBorder }]}>
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.85}
                style={styles.doneBtnWrap}
              >
                <LinearGradient
                  colors={['#10b981', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.doneBtn}
                >
                  <Check size={16} color="#ffffff" />
                  <Text style={styles.doneBtnText}>
                    {onToggleSelect
                      ? `Tamam (${selectedCategories?.length || 0} seçili)`
                      : 'Tamam'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '88%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
    paddingTop: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800', letterSpacing: -0.25 },
  subtitle: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSection: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  addInputWrap: {
    flex: 1,
    height: 46,
    borderRadius: 15,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  addBtn: {
    height: 46,
    paddingHorizontal: 15,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  addBtnText: { fontSize: 13.5, fontWeight: '800' },
  toolbarRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '600', paddingVertical: 0 },
  clearAllChip: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  clearAllText: { fontSize: 12, fontWeight: '800' },
  confirmBanner: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  confirmBannerText: { fontSize: 13, fontWeight: '700' },
  confirmRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  miniBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  miniBtnText: { fontSize: 12, fontWeight: '800' },
  listContent: {
    padding: 16,
    gap: 9,
    paddingBottom: 24,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 7,
    borderRadius: 24,
    borderWidth: 1,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', lineHeight: 18 },
  catRow: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  catRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  colorTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: { fontSize: 14.5, fontWeight: '800' },
  catCount: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionChip: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  editInput: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1.5,
    paddingHorizontal: 11,
    fontSize: 14,
    fontWeight: '700',
    paddingVertical: 0,
  },
  rowIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  doneBtnWrap: {
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.26,
    shadowRadius: 9,
    elevation: 4,
  },
  doneBtn: {
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  doneBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
});
