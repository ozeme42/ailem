import { LinearGradient } from 'expo-linear-gradient';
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
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { cardShadow, useAppTheme } from '../constants/theme';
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
  const { theme, isDark, colors } = useAppTheme();

  const emerald = '#10b981';
  const emeraldDark = '#059669';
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

  const [tagInput, setTagInput] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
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
      notify('Hata', 'Kategori adı boş bırakılamaz.');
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
      notify('Hata', 'Kategori adı güncellenemedi.');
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
      notify('Hata', 'Kategori silinemedi.');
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
      notify('Hata', 'Kategoriler temizlenemedi.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.cardBorder,
          ...cardShadow(isDark),
        },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <LinearGradient
            colors={['#10b981', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerIcon}
          >
            <Layers size={16} color="#ffffff" />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <Text style={[styles.heading, { color: theme.textPrimary }]}>{title}</Text>
              {selectedTags.length > 0 ? (
                <View style={[styles.countBadge, { backgroundColor: emeraldSoft }]}>
                  <Text style={[styles.countText, { color: emeraldText }]}>
                    {selectedTags.length} seçili
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.headingSub, { color: theme.textMuted }]}>
              Kendi raflarınızı oluşturun ve kitapları etiketleyin
            </Text>
          </View>
        </View>

        {visibleCategories.length > 0 ? (
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              setManageMode((v) => !v);
              setEditingCat(null);
              setConfirmDeleteCat(null);
              setConfirmClearAll(false);
            }}
            style={[
              styles.manageBtn,
              {
                backgroundColor: manageMode ? emerald : theme.cardSubtle,
                borderColor: manageMode ? emerald : theme.cardBorder,
              },
            ]}
          >
            <Layers size={12} color={manageMode ? '#ffffff' : emeraldText} />
            <Text
              style={[
                styles.manageBtnText,
                { color: manageMode ? '#ffffff' : emeraldText },
              ]}
            >
              {manageMode ? 'Bitti' : 'Düzenle / Sil'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Inline Add Input */}
      <View style={styles.addRow}>
        <View
          style={[
            styles.addInputWrap,
            {
              backgroundColor: theme.inputBg,
              borderColor: inputFocused ? emerald : theme.inputBorder,
              borderWidth: inputFocused ? 1.5 : 1,
            },
          ]}
        >
          <TextInput
            value={tagInput}
            onChangeText={setTagInput}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            onSubmitEditing={handleAdd}
            returnKeyType="done"
            placeholder="Kendi kategorinizi ekleyin... (Örn: Tarih)"
            placeholderTextColor={theme.textMuted}
            style={[styles.addInput, { color: theme.textPrimary }]}
          />
          {tagInput.trim() ? (
            <TouchableOpacity onPress={() => setTagInput('')} hitSlop={8}>
              <X size={15} color={theme.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={handleAdd}
          disabled={busyKey === 'add' || !tagInput.trim()}
          activeOpacity={0.85}
          style={[
            styles.addBtn,
            {
              backgroundColor: tagInput.trim() ? emerald : theme.cardSubtle,
              borderColor: tagInput.trim() ? emerald : theme.cardBorder,
              borderWidth: tagInput.trim() ? 0 : 1,
              opacity: busyKey === 'add' ? 0.7 : 1,
            },
          ]}
        >
          {busyKey === 'add' ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Plus size={18} color={tagInput.trim() ? '#ffffff' : theme.textMuted} />
          )}
        </TouchableOpacity>
      </View>

      {visibleCategories.length === 0 ? (
        <View
          style={[
            styles.emptyHintBox,
            { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
          ]}
        >
          <View style={[styles.emptyIcon, { backgroundColor: emeraldSoft }]}>
            <Layers size={16} color={emeraldText} />
          </View>
          <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
            Henüz eklediğiniz kategori yok. Yukarıya yazıp + butonuna basın.
          </Text>
        </View>
      ) : manageMode ? (
        <View style={{ gap: 8 }}>
          {/* Clear all bar inside manage mode */}
          {!confirmClearAll ? (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setEditingCat(null);
                  setConfirmDeleteCat(null);
                  setConfirmClearAll(true);
                }}
                style={[styles.clearAllBtn, { backgroundColor: dangerSoft }]}
              >
                <Trash2 size={12} color={danger} />
                <Text style={[styles.clearAllText, { color: danger }]}>
                  Tümünü Sil ({visibleCategories.length})
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.confirmBox,
                { backgroundColor: dangerSoft, borderColor: `${danger}40` },
              ]}
            >
              <Text style={[styles.confirmText, { color: danger }]}>
                Ekli tüm kategoriler silinsin mi?
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setConfirmClearAll(false)}
                  style={[styles.miniBtn, { backgroundColor: theme.card }]}
                >
                  <Text style={[styles.miniBtnText, { color: theme.textPrimary }]}>İptal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleClearAll}
                  disabled={busyKey === 'clearAll'}
                  style={[styles.miniBtn, { backgroundColor: danger }]}
                >
                  <Text style={[styles.miniBtnText, { color: '#ffffff' }]}>Evet, Sil</Text>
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
                    backgroundColor: isConfirmingDel ? dangerSoft : theme.cardSubtle,
                    borderColor: isConfirmingDel ? danger : theme.cardBorder,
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
                          backgroundColor: theme.inputBg,
                          color: theme.textPrimary,
                          borderColor: emerald,
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={handleRenameCommit}
                      disabled={isBusy}
                      style={[styles.iconAction, { backgroundColor: emerald }]}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Check size={14} color="#ffffff" />
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingCat(null);
                        setEditingDraft('');
                      }}
                      style={[styles.iconAction, { backgroundColor: theme.card }]}
                    >
                      <X size={14} color={theme.textMuted} />
                    </TouchableOpacity>
                  </>
                ) : isConfirmingDel ? (
                  <>
                    <Text
                      style={[styles.rowName, { color: danger, flex: 1 }]}
                      numberOfLines={1}
                    >
                      "{cat}" silinsin mi?
                    </Text>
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
                  </>
                ) : (
                  <>
                    <Text style={[styles.rowName, { color: theme.textPrimary, flex: 1 }]} numberOfLines={1}>
                      {cat}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setConfirmDeleteCat(null);
                        setConfirmClearAll(false);
                        setEditingCat(cat);
                        setEditingDraft(cat);
                      }}
                      style={[styles.iconAction, { backgroundColor: theme.card }]}
                    >
                      <Edit3 size={13} color={theme.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingCat(null);
                        setConfirmClearAll(false);
                        setConfirmDeleteCat(cat);
                      }}
                      style={[styles.iconAction, { backgroundColor: dangerSoft }]}
                    >
                      <Trash2 size={13} color={danger} />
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
                    backgroundColor: selected ? emerald : theme.cardSubtle,
                    borderColor: selected ? emerald : theme.cardBorder,
                  },
                ]}
              >
                {selected ? (
                  <Check size={12} color="#ffffff" />
                ) : (
                  <Plus size={12} color={theme.textMuted} />
                )}
                <Text
                  style={[
                    styles.catChipText,
                    { color: selected ? '#ffffff' : theme.textPrimary },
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
    borderRadius: 24,
    borderWidth: 1,
    padding: 15,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 14.5, fontWeight: '800', letterSpacing: -0.2 },
  headingSub: { fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  countText: { fontSize: 10.5, fontWeight: '800' },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  manageBtnText: { fontSize: 11, fontWeight: '800' },
  addRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginBottom: 11,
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
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  emptyIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHint: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  catChipText: { fontSize: 12.5, fontWeight: '700' },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  clearAllText: { fontSize: 11.5, fontWeight: '800' },
  confirmBox: {
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 7,
  },
  confirmText: { fontSize: 12.5, fontWeight: '700' },
  manageRow: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  rowName: { fontSize: 13.5, fontWeight: '700' },
  renameInput: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    fontSize: 13.5,
    fontWeight: '700',
    paddingVertical: 0,
  },
  iconAction: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  miniBtnText: { fontSize: 11.5, fontWeight: '800' },
});
