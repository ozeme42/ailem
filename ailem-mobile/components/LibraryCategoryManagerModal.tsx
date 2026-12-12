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
  useColorScheme,
  View,
} from 'react-native';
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
  '#059669',
  '#6366F1',
  '#D97706',
  '#E11D48',
  '#0284C7',
  '#7C3AED',
  '#0D9488',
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
  const isDark = useColorScheme() === 'dark';

  const palette = useMemo(
    () => ({
      bg: isDark ? '#090B12' : '#F4F5F9',
      surface: isDark ? '#131624' : '#FFFFFF',
      surfaceSubtle: isDark ? '#1B1F33' : '#F1F5F9',
      border: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
      text: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#64748B',
      subtle: isDark ? '#64748B' : '#94A3B8',
      emerald: '#059669',
      emeraldLight: isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
      emeraldText: isDark ? '#6EE7B7' : '#047857',
      danger: '#E11D48',
      dangerBg: isDark ? 'rgba(225, 29, 72, 0.16)' : '#FFE4E6',
    }),
    [isDark]
  );

  const [newCategoryName, setNewCategoryName] = useState('');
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
      Alert.alert('Hata', 'Kategori eklenemedi.');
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
      Alert.alert('Hata', 'Kategori adı boş bırakılamaz.');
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
      Alert.alert('Hata', 'Kategori adı değiştirilemedi.');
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
      Alert.alert('Hata', 'Kategori silinirken hata oluştu.');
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
      Alert.alert('Hata', 'Kategoriler temizlenirken hata oluştu.');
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
          <View style={[styles.sheet, { backgroundColor: palette.surface }]}>
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: palette.border }]}>
              <View style={styles.headerLeft}>
                <View style={[styles.headerIconBox, { backgroundColor: palette.emeraldLight }]}>
                  <Layers size={18} color={palette.emeraldText} />
                </View>
                <View>
                  <Text style={[styles.title, { color: palette.text }]}>
                    Kategorilerim ({activeCategories.length})
                  </Text>
                  <Text style={[styles.subtitle, { color: palette.muted }]}>
                    Yalnızca sizin eklediğiniz kategoriler listelenir
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            {/* Quick Add Row */}
            <View style={[styles.addSection, { borderBottomColor: palette.border }]}>
              <View style={styles.addRow}>
                <TextInput
                  value={newCategoryName}
                  onChangeText={setNewCategoryName}
                  onSubmitEditing={handleCreate}
                  returnKeyType="done"
                  placeholder="Yeni kategori adı yazın... (Örn: Polisiye)"
                  placeholderTextColor={palette.subtle}
                  style={[
                    styles.addInput,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      color: palette.text,
                      borderColor: palette.border,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={handleCreate}
                  disabled={busyKey === 'add' || !newCategoryName.trim()}
                  style={[
                    styles.addBtn,
                    {
                      backgroundColor:
                        newCategoryName.trim() ? palette.emerald : palette.surfaceSubtle,
                    },
                  ]}
                >
                  {busyKey === 'add' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Plus
                        size={16}
                        color={newCategoryName.trim() ? '#FFFFFF' : palette.subtle}
                      />
                      <Text
                        style={[
                          styles.addBtnText,
                          { color: newCategoryName.trim() ? '#FFFFFF' : palette.subtle },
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
                        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                      ]}
                    >
                      <Search size={14} color={palette.subtle} />
                      <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="Kategorilerimde ara..."
                        placeholderTextColor={palette.subtle}
                        style={[styles.searchInput, { color: palette.text }]}
                      />
                      {searchQuery ? (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                          <X size={14} color={palette.subtle} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : (
                    <View style={{ flex: 1 }} />
                  )}

                  {!confirmClearAll ? (
                    <TouchableOpacity
                      onPress={() => {
                        setConfirmDeleteCat(null);
                        setEditingCategory(null);
                        setConfirmClearAll(true);
                      }}
                      style={[styles.clearAllChip, { backgroundColor: palette.dangerBg }]}
                    >
                      <Trash2 size={12} color={palette.danger} />
                      <Text style={[styles.clearAllText, { color: palette.danger }]}>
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
                    { backgroundColor: palette.dangerBg, borderColor: `${palette.danger}40` },
                  ]}
                >
                  <Text style={[styles.confirmBannerText, { color: palette.danger }]}>
                    Tüm kategoriler ({activeCategories.length}) silinsin mi?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 7 }}>
                    <TouchableOpacity
                      onPress={() => setConfirmClearAll(false)}
                      style={[styles.miniBtn, { backgroundColor: palette.surface }]}
                    >
                      <Text style={[styles.miniBtnText, { color: palette.text }]}>Vazgeç</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleConfirmClearAll}
                      disabled={busyKey === 'clearAll'}
                      style={[styles.miniBtn, { backgroundColor: palette.danger }]}
                    >
                      <Text style={[styles.miniBtnText, { color: '#FFFFFF' }]}>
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
                <View style={styles.emptyBox}>
                  <Tag size={30} color={palette.subtle} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    {searchQuery ? 'Eşleşen kategori yok' : 'Henüz kendi kategoriniz yok'}
                  </Text>
                  <Text style={[styles.emptySub, { color: palette.muted }]}>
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
                            ? palette.dangerBg
                            : isSelected
                            ? palette.emeraldLight
                            : palette.surfaceSubtle,
                          borderColor: isConfirmingDel
                            ? palette.danger
                            : isSelected
                            ? palette.emerald
                            : palette.border,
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
                                backgroundColor: palette.surface,
                                color: palette.text,
                                borderColor: palette.emerald,
                              },
                            ]}
                          />
                          <TouchableOpacity
                            onPress={handleCommitRename}
                            disabled={isBusy}
                            style={[styles.rowIconBtn, { backgroundColor: palette.emerald }]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <Check size={16} color="#FFFFFF" />
                            )}
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingCategory(null);
                              setEditingDraft('');
                            }}
                            style={[styles.rowIconBtn, { backgroundColor: palette.surface }]}
                          >
                            <X size={16} color={palette.muted} />
                          </TouchableOpacity>
                        </View>
                      ) : isConfirmingDel ? (
                        <View style={styles.confirmRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.catName, { color: palette.danger }]} numberOfLines={1}>
                              "{cat}" silinsin mi?
                            </Text>
                            {typeof count === 'number' && count > 0 ? (
                              <Text style={[styles.catCount, { color: palette.danger }]}>
                                {count} kitaptan da kaldırılacak
                              </Text>
                            ) : null}
                          </View>
                          <TouchableOpacity
                            onPress={() => setConfirmDeleteCat(null)}
                            style={[styles.miniBtn, { backgroundColor: palette.surface }]}
                          >
                            <Text style={[styles.miniBtnText, { color: palette.text }]}>İptal</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleConfirmDelete(cat)}
                            disabled={isBusy}
                            style={[styles.miniBtn, { backgroundColor: palette.danger }]}
                          >
                            <Text style={[styles.miniBtnText, { color: '#FFFFFF' }]}>Sil</Text>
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
                                    backgroundColor: isSelected ? palette.emerald : palette.surface,
                                    borderColor: isSelected ? palette.emerald : palette.border,
                                  },
                                ]}
                              >
                                {isSelected ? <Check size={12} color="#FFFFFF" /> : null}
                              </View>
                            ) : (
                              <View style={[styles.dot, { backgroundColor: accent }]} />
                            )}
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.catName,
                                  { color: isSelected ? palette.emeraldText : palette.text },
                                ]}
                                numberOfLines={1}
                              >
                                {cat}
                              </Text>
                              {typeof count === 'number' ? (
                                <Text style={[styles.catCount, { color: palette.muted }]}>
                                  {count === 0 ? 'Henüz kitap yok' : `${count} kitap`}
                                </Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>

                          <View style={styles.rowActions}>
                            <TouchableOpacity
                              onPress={() => handleStartEdit(cat)}
                              disabled={isBusy}
                              style={[styles.actionChip, { backgroundColor: palette.surface }]}
                            >
                              <Edit3 size={14} color={palette.text} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => {
                                setEditingCategory(null);
                                setConfirmClearAll(false);
                                setConfirmDeleteCat(cat);
                              }}
                              disabled={isBusy}
                              style={[styles.actionChip, { backgroundColor: palette.dangerBg }]}
                            >
                              {busyKey === `del:${cat}` ? (
                                <ActivityIndicator size="small" color={palette.danger} />
                              ) : (
                                <Trash2 size={14} color={palette.danger} />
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
            <View style={[styles.footer, { borderTopColor: palette.border }]}>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.doneBtn, { backgroundColor: palette.emerald }]}
              >
                <Check size={16} color="#FFFFFF" />
                <Text style={styles.doneBtnText}>
                  {onToggleSelect
                    ? `Tamam (${selectedCategories?.length || 0} seçili)`
                    : 'Tamam'}
                </Text>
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
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  subtitle: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSection: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  addInput: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    paddingHorizontal: 13,
    fontSize: 14,
    fontWeight: '600',
    borderWidth: 1,
  },
  addBtn: {
    height: 44,
    paddingHorizontal: 15,
    borderRadius: 13,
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
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '600', paddingVertical: 0 },
  clearAllChip: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  clearAllText: { fontSize: 12, fontWeight: '800' },
  confirmBanner: {
    marginTop: 10,
    borderRadius: 13,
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
    paddingVertical: 7,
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
    paddingVertical: 44,
    paddingHorizontal: 24,
    gap: 7,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
  catRow: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  catRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: { fontSize: 14.5, fontWeight: '700' },
  catCount: { fontSize: 11.5, fontWeight: '600', marginTop: 1 },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionChip: {
    width: 34,
    height: 34,
    borderRadius: 10,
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
    height: 38,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 11,
    fontSize: 14,
    fontWeight: '700',
  },
  rowIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderTopWidth: 1,
  },
  doneBtn: {
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  doneBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
