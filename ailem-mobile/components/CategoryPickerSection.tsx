import {
  Check,
  Edit3,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import {
  addLibraryCategory,
  clearAllLibraryCategories,
  deleteLibraryCategory,
  renameLibraryCategory,
} from '../lib/dataService';

interface CategoryPickerSectionProps {
  allTags: string[];
  selectedTags: string[];
  onChangeSelectedTags: (next: string[]) => void;
  title?: string;
}

export default function CategoryPickerSection({
  allTags,
  selectedTags,
  onChangeSelectedTags,
  title = 'Kategoriler / Raflar',
}: CategoryPickerSectionProps) {
  const isDark = useColorScheme() === 'dark';

  const palette = useMemo(
    () => ({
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

  const [tagInput, setTagInput] = useState('');
  const [manageMode, setManageMode] = useState(false);
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [hiddenDeleted, setHiddenDeleted] = useState<string[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    setHiddenDeleted((prev) => prev.filter((c) => allTags.includes(c)));
  }, [allTags]);

  // Strictly user's own added categories (never pre-populated defaults)
  const visibleCategories = useMemo(() => {
    const merged = Array.from(
      new Set([...allTags, ...selectedTags].map((c) => String(c).trim()).filter(Boolean))
    );
    return merged
      .filter((c) => !hiddenDeleted.includes(c))
      .sort((a, b) => a.localeCompare(b, 'tr'));
  }, [allTags, selectedTags, hiddenDeleted]);

  const toggleTag = (cat: string) => {
    if (selectedTags.includes(cat)) {
      onChangeSelectedTags(selectedTags.filter((t) => t !== cat));
    } else {
      onChangeSelectedTags([...selectedTags, cat]);
    }
  };

  const handleAdd = async () => {
    const clean = tagInput.trim();
    if (!clean) return;
    setBusyKey('add');
    try {
      const saved = (await addLibraryCategory(clean)) || clean;
      if (!selectedTags.includes(saved)) {
        onChangeSelectedTags([...selectedTags, saved]);
      }
      setTagInput('');
    } catch {
      if (!selectedTags.includes(clean)) {
        onChangeSelectedTags([...selectedTags, clean]);
      }
      setTagInput('');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRenameCommit = async () => {
    if (!editingCat) return;
    const cleanNew = editingDraft.trim();
    if (!cleanNew) {
      Alert.alert('Hata', 'Kategori adı boş bırakılamaz.');
      return;
    }
    if (cleanNew === editingCat) {
      setEditingCat(null);
      return;
    }
    setBusyKey(`edit:${editingCat}`);
    try {
      const oldName = editingCat;
      await renameLibraryCategory(oldName, cleanNew);
      onChangeSelectedTags(
        Array.from(new Set(selectedTags.map((t) => (t === oldName ? cleanNew : t))))
      );
      setEditingCat(null);
      setEditingDraft('');
    } catch {
      Alert.alert('Hata', 'Kategori adı güncellenemedi.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmDelete = async (cat: string) => {
    setBusyKey(`del:${cat}`);
    setHiddenDeleted((prev) => [...prev, cat]);
    setConfirmDeleteCat(null);
    onChangeSelectedTags(selectedTags.filter((t) => t !== cat));
    try {
      await deleteLibraryCategory(cat, true);
    } catch {
      setHiddenDeleted((prev) => prev.filter((x) => x !== cat));
      Alert.alert('Hata', 'Kategori silinemedi.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleClearAll = async () => {
    const snap = [...visibleCategories];
    setBusyKey('clearAll');
    setHiddenDeleted(snap);
    setConfirmClearAll(false);
    onChangeSelectedTags([]);
    try {
      await clearAllLibraryCategories(true);
    } catch {
      setHiddenDeleted([]);
      Alert.alert('Hata', 'Kategoriler temizlenemedi.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Text style={[styles.heading, { color: palette.text }]}>{title}</Text>
          {selectedTags.length > 0 ? (
            <View style={[styles.countBadge, { backgroundColor: palette.emeraldLight }]}>
              <Text style={[styles.countText, { color: palette.emeraldText }]}>
                {selectedTags.length} seçili
              </Text>
            </View>
          ) : null}
        </View>

        {visibleCategories.length > 0 ? (
          <TouchableOpacity
            onPress={() => {
              setManageMode((v) => !v);
              setEditingCat(null);
              setConfirmDeleteCat(null);
              setConfirmClearAll(false);
            }}
            style={[
              styles.manageBtn,
              {
                backgroundColor: manageMode ? palette.emerald : palette.surface,
                borderColor: manageMode ? palette.emerald : palette.border,
              },
            ]}
          >
            <Layers size={12} color={manageMode ? '#FFFFFF' : palette.emeraldText} />
            <Text
              style={[
                styles.manageBtnText,
                { color: manageMode ? '#FFFFFF' : palette.emeraldText },
              ]}
            >
              {manageMode ? 'Bitti' : 'Düzenle / Sil'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Inline Add Input */}
      <View style={styles.addRow}>
        <TextInput
          value={tagInput}
          onChangeText={setTagInput}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
          placeholder="Kendi kategorinizi ekleyin... (Örn: Tarih)"
          placeholderTextColor={palette.subtle}
          style={[
            styles.addInput,
            {
              backgroundColor: palette.surface,
              color: palette.text,
              borderColor: palette.border,
            },
          ]}
        />
        <TouchableOpacity
          onPress={handleAdd}
          disabled={busyKey === 'add' || !tagInput.trim()}
          style={[
            styles.addBtn,
            {
              backgroundColor: tagInput.trim() ? palette.emerald : palette.surface,
              borderColor: palette.border,
              borderWidth: tagInput.trim() ? 0 : 1,
            },
          ]}
        >
          {busyKey === 'add' ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Plus size={16} color={tagInput.trim() ? '#FFFFFF' : palette.subtle} />
          )}
        </TouchableOpacity>
      </View>

      {visibleCategories.length === 0 ? (
        <Text style={[styles.emptyHint, { color: palette.muted }]}>
          Henüz eklediğiniz kategori yok. Yukarıya yazıp + butonuna basın.
        </Text>
      ) : manageMode ? (
        <View style={{ gap: 8 }}>
          {/* Clear all bar inside manage mode */}
          {!confirmClearAll ? (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => {
                  setEditingCat(null);
                  setConfirmDeleteCat(null);
                  setConfirmClearAll(true);
                }}
                style={[styles.clearAllBtn, { backgroundColor: palette.dangerBg }]}
              >
                <Trash2 size={12} color={palette.danger} />
                <Text style={[styles.clearAllText, { color: palette.danger }]}>
                  Tümünü Sil ({visibleCategories.length})
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.confirmBox,
                { backgroundColor: palette.dangerBg, borderColor: `${palette.danger}44` },
              ]}
            >
              <Text style={[styles.confirmText, { color: palette.danger }]}>
                Ekli tüm kategoriler silinsin mi?
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setConfirmClearAll(false)}
                  style={[styles.miniBtn, { backgroundColor: palette.surface }]}
                >
                  <Text style={[styles.miniBtnText, { color: palette.text }]}>İptal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleClearAll}
                  disabled={busyKey === 'clearAll'}
                  style={[styles.miniBtn, { backgroundColor: palette.danger }]}
                >
                  <Text style={[styles.miniBtnText, { color: '#FFFFFF' }]}>Evet, Sil</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {visibleCategories.map((cat) => {
            const isEditing = editingCat === cat;
            const isConfirmingDel = confirmDeleteCat === cat;
            const isBusy = busyKey === `edit:${cat}` || busyKey === `del:${cat}`;

            return (
              <View
                key={cat}
                style={[
                  styles.manageRow,
                  {
                    backgroundColor: isConfirmingDel ? palette.dangerBg : palette.surface,
                    borderColor: isConfirmingDel ? palette.danger : palette.border,
                  },
                ]}
              >
                {isEditing ? (
                  <>
                    <TextInput
                      value={editingDraft}
                      onChangeText={setEditingDraft}
                      onSubmitEditing={handleRenameCommit}
                      autoFocus
                      style={[
                        styles.renameInput,
                        {
                          backgroundColor: palette.surfaceSubtle,
                          color: palette.text,
                          borderColor: palette.emerald,
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={handleRenameCommit}
                      disabled={isBusy}
                      style={[styles.iconAction, { backgroundColor: palette.emerald }]}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Check size={14} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingCat(null);
                        setEditingDraft('');
                      }}
                      style={[styles.iconAction, { backgroundColor: palette.surfaceSubtle }]}
                    >
                      <X size={14} color={palette.muted} />
                    </TouchableOpacity>
                  </>
                ) : isConfirmingDel ? (
                  <>
                    <Text
                      style={[styles.rowName, { color: palette.danger, flex: 1 }]}
                      numberOfLines={1}
                    >
                      "{cat}" silinsin mi?
                    </Text>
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
                  </>
                ) : (
                  <>
                    <Text style={[styles.rowName, { color: palette.text, flex: 1 }]} numberOfLines={1}>
                      {cat}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setConfirmDeleteCat(null);
                        setConfirmClearAll(false);
                        setEditingCat(cat);
                        setEditingDraft(cat);
                      }}
                      style={[styles.iconAction, { backgroundColor: palette.surfaceSubtle }]}
                    >
                      <Edit3 size={13} color={palette.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingCat(null);
                        setConfirmClearAll(false);
                        setConfirmDeleteCat(cat);
                      }}
                      style={[styles.iconAction, { backgroundColor: palette.dangerBg }]}
                    >
                      <Trash2 size={13} color={palette.danger} />
                    </TouchableOpacity>
                  </>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.chipCloud}>
          {visibleCategories.map((cat) => {
            const selected = selectedTags.includes(cat);
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => toggleTag(cat)}
                activeOpacity={0.78}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: selected ? palette.emerald : palette.surface,
                    borderColor: selected ? palette.emerald : palette.border,
                  },
                ]}
              >
                {selected ? (
                  <Check size={12} color="#FFFFFF" />
                ) : (
                  <Plus size={12} color={palette.muted} />
                )}
                <Text
                  style={[
                    styles.catChipText,
                    { color: selected ? '#FFFFFF' : palette.text },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 6,
  },
  heading: { fontSize: 14, fontWeight: '800' },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  countText: { fontSize: 11, fontWeight: '800' },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  manageBtnText: { fontSize: 11.5, fontWeight: '800' },
  addRow: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    marginBottom: 10,
  },
  addInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHint: {
    fontSize: 12,
    fontStyle: 'italic',
    paddingVertical: 4,
  },
  chipCloud: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  catChipText: { fontSize: 12.5, fontWeight: '700' },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  clearAllText: { fontSize: 11.5, fontWeight: '800' },
  confirmBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 7,
  },
  confirmText: { fontSize: 12.5, fontWeight: '700' },
  manageRow: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  rowName: { fontSize: 13.5, fontWeight: '700' },
  renameInput: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    fontSize: 13.5,
    fontWeight: '700',
    paddingVertical: 0,
  },
  iconAction: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  miniBtnText: { fontSize: 11.5, fontWeight: '800' },
});
