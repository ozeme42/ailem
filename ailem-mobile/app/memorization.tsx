import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import {
  BookMarked,
  BookOpen,
  Brain,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  FilePlus,
  Hourglass,
  Image as ImageIcon,
  Layers,
  LibraryBig,
  Pencil,
  Plus,
  RefreshCcw,
  ScrollText,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useAuth } from '../context/auth-context';
import { cardShadow, useAppTheme } from '../constants/theme';
import { FamilyMember, MemorizationItem, MemorizationProgress } from '../lib/data';
import {
  addMemorizationItem,
  deleteAllMemorizationItems,
  deleteMemorizationItem,
  onMemorizationItemsUpdate,
  onMemorizationProgressUpdate,
  onTagsUpdate,
  removeMemorizationProgress,
  resetAllMemorizationProgress,
  updateMemorizationItem,
  updateMemorizationProgress,
  updateTags,
} from '../lib/dataService';
import {
  AppButton,
  Badge,
  Card,
  Chip,
  EmptyState,
  HeaderAction,
  IconTile,
  ProgressBar,
  ScreenHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';

// Web (/memorization) ile ortak hazır sure ve dua paketi
const STARTER_PRAYERS_AND_SURAHS: Array<{
  title: string;
  tags: string[];
  arabicText: string;
  pronunciation: string;
  translation: string;
}> = [
  { title: 'Sübhaneke Duası', tags: ['Namaz Duaları'], arabicText: 'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ وَتَبَارَكَ اسْمُكَ وَتَعَالَى جَدُّكَ وَلاَ إِلٰهَ غَيْرُكَ', pronunciation: 'Sübhânekellâhümme ve bi hamdik ve tebârekesmük ve teâlâ ceddük ve lâ ilâhe ğayrük.', translation: 'Allahım! Sen eksik sıfatlardan münezzehsin. Sana hamdederim. Senin ismin mübarektir.' },
  { title: 'Ettehiyyâtü Duası', tags: ['Namaz Duaları'], arabicText: 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ...', pronunciation: 'Ettehiyyâtü lillâhi vessalevâtü vettayyibât...', translation: 'Her türlü hürmet, salavat ve bütün güzel şeyler Allah’a mahsustur...' },
  { title: 'Allâhümme Salli', tags: ['Namaz Duaları'], arabicText: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ...', pronunciation: 'Allâhümme salli alâ Muhammedin...', translation: 'Allahım! Muhammed’e rahmet eyle...' },
  { title: 'Allâhümme Bârik', tags: ['Namaz Duaları'], arabicText: 'اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ...', pronunciation: 'Allâhümme bârik alâ Muhammedin...', translation: 'Allahım! Muhammed’e bereket ihsan eyle...' },
  { title: 'Rabbenâ Âtinâ & Rabbenâğfirlî', tags: ['Namaz Duaları'], arabicText: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً...', pronunciation: 'Rabbenâ âtinâ fid-dünyâ...', translation: 'Ey Rabbimiz! Bize dünyada da iyilik ver, ahirette de iyilik ver...' },
  { title: 'Fatiha Suresi', tags: ['Kuran Sureleri'], arabicText: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ...', pronunciation: 'Elhamdü lillâhi rabbil-âlemîn...', translation: 'Hamd Alemlerin Rabbi Allah’adır...' },
  { title: 'İhlas Suresi', tags: ['Kuran Sureleri'], arabicText: 'قُلْ هُوَ اللَّهُ أَحَدٌ...', pronunciation: 'Kul hüvellâhü ehad...', translation: 'De ki: O Allah tektir...' },
  { title: 'Felak Suresi', tags: ['Kuran Sureleri'], arabicText: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ...', pronunciation: 'Kul eûzü birabbil-felak...', translation: 'De ki: Sabahın Rabbine sığınırım...' },
  { title: 'Nas Suresi', tags: ['Kuran Sureleri'], arabicText: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ...', pronunciation: 'Kul eûzü birabbin-nâs...', translation: 'De ki: İnsanların Rabbine sığınırım...' },
  { title: 'Ayetel Kürsi', tags: ['Kuran Sureleri'], arabicText: 'اللَّهُ لاَ إِلٰهَ إِلاَّ هُوَ الْحَيُّ الْقَيُّومُ...', pronunciation: 'Allâhü lâ ilâhe illâ hüvel-hayyül-kayyûm...', translation: 'Allah ki O’ndan başka ilah yoktur...' },
];

/* ─── tiny ring ─── */
function ProgressRing({ pct, size = 56, stroke = 5, color = '#6366f1', trackColor = 'rgba(255,255,255,0.15)' }: { pct: number; size?: number; stroke?: number; color?: string; trackColor?: string }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
    </Svg>
  );
}

export default function MemorizationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { familyMembers } = useAuth();
  const { theme, isDark, colors } = useAppTheme();

  const emerald = theme.semantic.success;
  const danger = theme.semantic.danger;
  const amber = theme.semantic.warning;
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)';
  const dangerSoft = isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)';
  const amberSoft = isDark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.1)';

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [items, setItems] = useState<MemorizationItem[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [progress, setProgress] = useState<MemorizationProgress[]>([]);
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'mylist' | 'library'>('mylist');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedShelves, setExpandedShelves] = useState<Record<string, boolean>>({});

  // Modals
  const [viewingItem, setViewingItem] = useState<MemorizationItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MemorizationItem | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemTag, setNewItemTag] = useState('');
  const [newItemImageUrl, setNewItemImageUrl] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkCategory, setBulkCategory] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (familyMembers.length > 0 && !selectedMember) setSelectedMember(familyMembers[0]);
  }, [familyMembers]);

  useEffect(() => {
    const u1 = onMemorizationItemsUpdate(d => setItems(d));
    const u2 = onMemorizationProgressUpdate(d => { setProgress(d); setLoading(false); });
    const u3 = onTagsUpdate('memorizationTags', (tags) => setAllTags(Array.isArray(tags) ? tags : []));
    return () => { u1(); u2(); u3(); };
  }, []);

  /* ─── memoized data ─── */
  const progressMap = useMemo(() => {
    const m = new Map<string, boolean>();
    progress.forEach(p => m.set(`${p.itemId}_${p.memberId}`, p.completed));
    return m;
  }, [progress]);

  const { myItems, completedItems, libraryShelves, totalAssigned, totalDone } = useMemo(() => {
    const mId = selectedMember?.id;
    const q = searchQuery.toLowerCase();
    const filter = (i: MemorizationItem) => !q || i.title.toLowerCase().includes(q) || i.tags?.some(t => t.toLowerCase().includes(q));

    const assigned = items.filter(i => progressMap.has(`${i.id}_${mId}`) && filter(i));
    const mine = assigned.filter(i => !progressMap.get(`${i.id}_${mId}`));
    const done = assigned.filter(i => progressMap.get(`${i.id}_${mId}`));

    const lib = items.filter(filter);
    const grouped: Record<string, MemorizationItem[]> = {};
    lib.forEach(i => {
      const tags = i.tags?.length ? i.tags : ['Diğer'];
      tags.forEach(t => { if (!grouped[t]) grouped[t] = []; if (!grouped[t].some(x => x.id === i.id)) grouped[t].push(i); });
    });
    const sortNum = (title: string): [number | null, string] => {
      const m = title.match(/^(\d+)\s*[\.-]?\s*(.*)/);
      return m ? [parseInt(m[1], 10), m[2]] : [null, title];
    };
    for (const k in grouped) {
      grouped[k].sort((a, b) => {
        const [na, ta] = sortNum(a.title); const [nb, tb] = sortNum(b.title);
        if (na !== null && nb !== null && na !== nb) return na - nb;
        if (na !== null) return -1; if (nb !== null) return 1;
        return ta.localeCompare(tb);
      });
    }

    return {
      myItems: mine,
      completedItems: done,
      libraryShelves: Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b)),
      totalAssigned: assigned.length,
      totalDone: done.length,
    };
  }, [items, progress, selectedMember, searchQuery, progressMap]);

  const pct = totalAssigned > 0 ? Math.round((totalDone / totalAssigned) * 100) : 0;

  /* ─── actions ─── */
  const toggleCompletion = async (itemId: string, done: boolean) => {
    if (!selectedMember) return;
    await updateMemorizationProgress(itemId, selectedMember.id, done);
  };
  const removeFromList = async (itemId: string) => {
    if (!selectedMember) return;
    await removeMemorizationProgress(itemId, selectedMember.id);
  };
  const addToList = async (itemId: string) => {
    if (!selectedMember) return;
    await updateMemorizationProgress(itemId, selectedMember.id, false);
  };
  const openAddModal = () => {
    setEditingItem(null);
    setNewItemTitle('');
    setNewItemTag('');
    setNewItemImageUrl('');
    setIsAddModalOpen(true);
  };
  const openEditModal = (item: MemorizationItem) => {
    setEditingItem(item);
    setNewItemTitle(item.title);
    setNewItemTag(item.tags?.[0] || '');
    setNewItemImageUrl(item.imageUrl || '');
    setIsAddModalOpen(true);
  };
  const closeAddModal = () => {
    setIsAddModalOpen(false);
    setEditingItem(null);
    setNewItemTitle('');
    setNewItemTag('');
    setNewItemImageUrl('');
  };
  const handleSave = async () => {
    const title = newItemTitle.trim();
    if (!title) { notify('Eksik', 'Başlık girin.'); return; }
    const tag = newItemTag.trim();
    try {
      if (tag && !allTags.includes(tag)) {
        await updateTags('memorizationTags', [...allTags, tag]).catch(() => {});
      }
      const tags = tag ? [tag] : ['Diğer'];
      const imageUrl = newItemImageUrl.trim();
      if (editingItem) {
        await updateMemorizationItem(editingItem.id, { title, tags, imageUrl });
      } else {
        await addMemorizationItem({ title, tags, imageUrl });
      }
      closeAddModal();
    } catch {
      notify('Hata', 'Ezber öğesi kaydedilemedi.');
    }
  };
  const handleResetProgress = () => {
    const run = async () => {
      try {
        await resetAllMemorizationProgress();
        if (Platform.OS === 'web') window.alert('Ezber ilerlemesi sıfırlandı.');
        else Alert.alert('Tamam', 'Ezber ilerlemesi sıfırlandı.');
      } catch {
        if (Platform.OS === 'web') window.alert('İlerleme sıfırlanamadı.');
        else Alert.alert('Hata', 'İlerleme sıfırlanamadı.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Tüm aile üyelerinin ezber ilerlemesi sıfırlanacak. Emin misiniz?')) void run();
      return;
    }
    Alert.alert(
      'İlerlemeyi Sıfırla',
      'Tüm aile üyelerinin ezber ilerlemesi sıfırlanacak. Emin misiniz?',
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Sıfırla', style: 'destructive', onPress: () => { void run(); } },
      ]
    );
  };
  const handleDeleteAllItems = () => {
    const run = async () => {
      try {
        await deleteAllMemorizationItems();
        if (Platform.OS === 'web') window.alert('Kütüphane temizlendi.');
        else Alert.alert('Tamam', 'Kütüphane temizlendi.');
      } catch {
        if (Platform.OS === 'web') window.alert('Kütüphane temizlenemedi.');
        else Alert.alert('Hata', 'Kütüphane temizlenemedi.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Tüm ezber öğeleri ve ilerlemeleri kalıcı olarak silinecek. Emin misiniz?')) void run();
      return;
    }
    Alert.alert(
      'Kütüphaneyi Temizle',
      'Tüm ezber öğeleri ve ilerlemeleri kalıcı olarak silinecek. Emin misiniz?',
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Hepsini Sil', style: 'destructive', onPress: () => { void run(); } },
      ]
    );
  };
  const handleBulk = async () => {
    const titles = bulkText.split('\n').map(t => t.trim()).filter(Boolean);
    const category = bulkCategory.trim();
    if (!titles.length || !category) { notify('Eksik', 'Kategori ve içerik girin.'); return; }
    setIsImporting(true);
    try {
      if (!allTags.includes(category)) {
        await updateTags('memorizationTags', [...allTags, category]);
      }
      for (const t of titles) await addMemorizationItem({ title: t, tags: [category], imageUrl: '' });
      notify('Tamam', `${titles.length} öğe eklendi.`);
      setBulkText(''); setBulkCategory(''); setIsBulkModalOpen(false);
    } catch {
      notify('Hata', 'Öğeler eklenemedi.');
    } finally {
      setIsImporting(false);
    }
  };
  const handleLoadStarterPack = () => {
    const run = async () => {
      setIsImporting(true);
      try {
        const categories = Array.from(new Set(STARTER_PRAYERS_AND_SURAHS.flatMap(i => i.tags)));
        const merged = Array.from(new Set([...allTags, ...categories]));
        if (merged.length !== allTags.length) {
          await updateTags('memorizationTags', merged);
        }
        const existingTitles = new Set(items.map(i => i.title.toLocaleLowerCase('tr-TR')));
        let added = 0;
        for (const item of STARTER_PRAYERS_AND_SURAHS) {
          if (existingTitles.has(item.title.toLocaleLowerCase('tr-TR'))) continue;
          await addMemorizationItem({
            title: item.title,
            tags: item.tags,
            arabicText: item.arabicText,
            pronunciation: item.pronunciation,
            translation: item.translation,
          });
          added += 1;
        }
        const message = added > 0 ? `${added} hazır sure ve dua kütüphaneye eklendi.` : 'Hazır dualar zaten kütüphanede.';
        if (Platform.OS === 'web') window.alert(message);
        else Alert.alert('Başarılı 🎉', message);
      } catch {
        if (Platform.OS === 'web') window.alert('Hazır paket yüklenemedi.');
        else Alert.alert('Hata', 'Hazır paket yüklenemedi.');
      } finally {
        setIsImporting(false);
      }
    };
    const question = 'Namaz duaları ve Kuran surelerinden oluşan 10 hazır ezber kütüphaneye eklensin mi?';
    if (Platform.OS === 'web') {
      if (window.confirm(question)) void run();
      return;
    }
    Alert.alert(
      'Hazır Sure ve Dualar',
      question,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Yükle', onPress: () => { void run(); } },
      ]
    );
  };
  const toggleShelf = (name: string) => setExpandedShelves(p => ({ ...p, [name]: !p[name] }));

  if (loading) return (
    <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.loaderTile}>
        <LinearGradient
          colors={['#4f46e5', '#7c3aed']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Brain size={30} color="#ffffff" />
      </View>
      <ActivityIndicator size="small" color={colors.primary} />
      <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textMuted }}>Ezberler yükleniyor...</Text>
    </View>
  );

  const visibleTags = allTags.filter(t => t && !t.includes('/'));
  const viewerHasText = !!(viewingItem && (viewingItem.arabicText || viewingItem.pronunciation || viewingItem.translation));
  const viewedInList = !!(viewingItem && selectedMember && progressMap.has(`${viewingItem.id}_${selectedMember.id}`));
  const viewedDone = !!(viewingItem && selectedMember && progressMap.get(`${viewingItem.id}_${selectedMember.id}`));

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Ambient background accents */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={[
            styles.bgBlob,
            {
              top: -70,
              right: -60,
              backgroundColor: isDark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.09)',
            },
          ]}
        />
        <View
          style={[
            styles.bgBlob,
            {
              top: '46%',
              left: -80,
              backgroundColor: isDark ? 'rgba(124,58,237,0.10)' : 'rgba(124,58,237,0.07)',
            },
          ]}
        />
      </View>

      <ScreenHeader
        title="Ezber Takibi"
        subtitle="Sure · Dua · Konu"
        icon={<Brain size={19} color="#ffffff" />}
        iconColors={['#6366f1', '#7c3aed']}
        right={
          <>
            <HeaderAction
              onPress={handleLoadStarterPack}
              label="Hazır sure ve duaları yükle"
              tint={amber}
              variant="soft"
            >
              {isImporting ? (
                <ActivityIndicator size="small" color={amber} />
              ) : (
                <Sparkles size={18} color={amber} />
              )}
            </HeaderAction>
            <HeaderAction
              onPress={openAddModal}
              label="Yeni ezber ekle"
              tint={colors.primary}
              variant="solid"
            >
              <Plus size={19} color="#ffffff" strokeWidth={2.6} />
            </HeaderAction>
          </>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.mainScroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 40 },
        ]}
      >
        {/* ── PROGRESS SUMMARY HERO ── */}
        {selectedMember ? (
          <Animated.View entering={FadeInDown.delay(60).springify()}>
            <LinearGradient
              colors={
                isDark
                  ? ['#312e81', '#4338ca', '#6d28d9']
                  : ['#4f46e5', '#6366f1', '#7c3aed']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.summaryCard}
            >
              <View style={styles.heroDecorA} pointerEvents="none" />
              <View style={styles.heroDecorB} pointerEvents="none" />

              <View style={styles.heroTop}>
                <View style={styles.heroRingWrap}>
                  <ProgressRing
                    pct={pct}
                    size={68}
                    stroke={6.5}
                    color={pct === 100 ? '#6ee7b7' : '#ffffff'}
                    trackColor="rgba(255,255,255,0.22)"
                  />
                  <View style={{ position: 'absolute' }}>
                    <Text
                      style={[
                        styles.summaryPct,
                        { color: pct === 100 ? '#6ee7b7' : '#ffffff' },
                      ]}
                    >
                      %{pct}
                    </Text>
                  </View>
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={styles.heroKicker}>
                    <Sparkles size={11} color="rgba(255,255,255,0.85)" />
                    <Text style={styles.heroKickerText}>EZBER İLERLEMESİ</Text>
                  </View>
                  <Text style={styles.summaryTitle} numberOfLines={1}>
                    {selectedMember.name.split(' ')[0]}'in İlerlemesi
                  </Text>
                  <Text style={styles.summarySub}>
                    {totalDone} / {totalAssigned} tamamlandı
                  </Text>
                </View>
              </View>

              <View style={styles.heroStatsRow}>
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatValue}>{myItems.length}</Text>
                  <View style={styles.heroStatLabelRow}>
                    <View style={[styles.summaryDot, { backgroundColor: '#fcd34d' }]} />
                    <Text style={styles.heroStatLabel}>bekliyor</Text>
                  </View>
                </View>
                <View style={styles.heroStatDivider} />
                <View style={styles.heroStat}>
                  <Text
                    style={[
                      styles.heroStatValue,
                      totalDone > 0 ? { color: '#6ee7b7' } : null,
                    ]}
                  >
                    {totalDone}
                  </Text>
                  <View style={styles.heroStatLabelRow}>
                    <View style={[styles.summaryDot, { backgroundColor: '#6ee7b7' }]} />
                    <Text style={styles.heroStatLabel}>bitti</Text>
                  </View>
                </View>
                <View style={styles.heroStatDivider} />
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatValue}>{totalAssigned}</Text>
                  <View style={styles.heroStatLabelRow}>
                    <View
                      style={[styles.summaryDot, { backgroundColor: 'rgba(255,255,255,0.75)' }]}
                    />
                    <Text style={styles.heroStatLabel}>toplam</Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </Animated.View>
        ) : null}

        {/* ── MEMBER SELECTOR ── */}
        {familyMembers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2, paddingRight: 4 }}
          >
            {familyMembers.map(m => {
              const sel = selectedMember?.id === m.id;
              return (
                <Chip
                  key={m.id}
                  label={m.name.split(' ')[0]}
                  active={sel}
                  color={m.color || colors.primary}
                  onPress={() => setSelectedMember(m)}
                />
              );
            })}
          </ScrollView>
        ) : null}

        {/* ── SEARCH ── */}
        <TextField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Sure veya dua ara..."
          icon={<Search size={16} color={theme.textMuted} />}
          right={
            searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityLabel="Aramayı temizle"
              >
                <X size={16} color={theme.textMuted} />
              </TouchableOpacity>
            ) : null
          }
        />

        {/* ── TABS ── */}
        <SegmentedControl
          options={[
            {
              key: 'mylist',
              label: 'Listem',
              icon: (
                <BookMarked
                  size={14}
                  color={activeTab === 'mylist' ? colors.primary : theme.textMuted}
                />
              ),
            },
            {
              key: 'library',
              label: 'Kütüphane',
              icon: (
                <LibraryBig
                  size={14}
                  color={activeTab === 'library' ? colors.primary : theme.textMuted}
                />
              ),
            },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />

        {/* ══════════ MY LIST TAB ══════════ */}
        {activeTab === 'mylist' && (
          <View>
            {totalAssigned === 0 ? (
              <EmptyState
                icon={<BookOpen size={28} color={colors.primary} />}
                title="Liste boş"
                description={'Kütüphaneden öğe ekleyerek\nezber listenizi oluşturun'}
                accent={colors.primary}
                action={
                  <AppButton
                    title="Kütüphaneye Git"
                    onPress={() => setActiveTab('library')}
                    size="md"
                  />
                }
              />
            ) : (
              <View style={{ gap: 18 }}>
                {/* BEKLEYENLER */}
                {myItems.length > 0 && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.sectionLabelRow}>
                      <View style={[styles.sectionLabelIcon, { backgroundColor: amberSoft }]}>
                        <Hourglass size={12} color={amber} />
                      </View>
                      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                        BEKLEYENLER · {myItems.length}
                      </Text>
                    </View>
                    <View style={{ gap: 10 }}>
                      {myItems.map((item, idx) => (
                        <Animated.View
                          key={item.id}
                          entering={FadeInDown.delay(idx * 50).springify()}
                        >
                          <MemoCard
                            item={item}
                            done={false}
                            onCheck={() => toggleCompletion(item.id, true)}
                            onRemove={() => removeFromList(item.id)}
                            onView={() => setViewingItem(item)}
                          />
                        </Animated.View>
                      ))}
                    </View>
                  </View>
                )}

                {/* TAMAMLANANLAR */}
                {completedItems.length > 0 && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.sectionLabelRow}>
                      <View style={[styles.sectionLabelIcon, { backgroundColor: emeraldSoft }]}>
                        <CheckCheck size={12} color={emerald} />
                      </View>
                      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                        EZBERLENENLER · {completedItems.length}
                      </Text>
                    </View>
                    <View style={{ gap: 10 }}>
                      {completedItems.map((item, idx) => (
                        <Animated.View
                          key={item.id}
                          entering={FadeInDown.delay(idx * 40).springify()}
                        >
                          <MemoCard
                            item={item}
                            done
                            onCheck={() => toggleCompletion(item.id, false)}
                            onRemove={() => removeFromList(item.id)}
                            onView={() => setViewingItem(item)}
                          />
                        </Animated.View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* ══════════ LIBRARY TAB ══════════ */}
        {activeTab === 'library' && (
          <View style={{ gap: 12 }}>
            {items.length > 0 && (
              <View style={styles.libraryActionsRow}>
                <TouchableOpacity
                  onPress={handleResetProgress}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Ezber ilerlemesini sıfırla"
                  style={[
                    styles.utilityBtn,
                    {
                      backgroundColor: amberSoft,
                      borderColor: isDark
                        ? 'rgba(245,158,11,0.28)'
                        : 'rgba(245,158,11,0.2)',
                    },
                  ]}
                >
                  <RefreshCcw size={14} color={amber} />
                  <Text style={[styles.utilityBtnText, { color: amber }]}>İlerlemeyi Sıfırla</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDeleteAllItems}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Tüm ezberleri sil"
                  style={[
                    styles.utilityBtn,
                    {
                      backgroundColor: dangerSoft,
                      borderColor: isDark
                        ? 'rgba(239,68,68,0.28)'
                        : 'rgba(239,68,68,0.2)',
                    },
                  ]}
                >
                  <Trash2 size={14} color={danger} />
                  <Text style={[styles.utilityBtnText, { color: danger }]}>Kütüphaneyi Temizle</Text>
                </TouchableOpacity>
              </View>
            )}

            {libraryShelves.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={28} color={colors.primary} />}
                title="Kütüphane boş"
                description="İlk ezberi ekleyin"
                accent={colors.primary}
                action={
                  <View style={{ gap: 8 }}>
                    <AppButton
                      title="Ezber Ekle"
                      icon={<Plus size={17} color="#ffffff" />}
                      onPress={openAddModal}
                    />
                    <AppButton
                      title="Hazır Duaları Yükle"
                      variant="soft"
                      icon={<Sparkles size={15} color={colors.primary} />}
                      onPress={handleLoadStarterPack}
                      loading={isImporting}
                      loadingTitle="Yükleniyor..."
                    />
                  </View>
                }
              />
            ) : (
              <View style={{ gap: 12 }}>
                {libraryShelves.map(([shelf, shelfItems], si) => {
                  const isOpen = expandedShelves[shelf] !== false; // default open
                  const addedCount = shelfItems.filter(i =>
                    progressMap.has(`${i.id}_${selectedMember?.id}`)
                  ).length;
                  const shelfPct =
                    shelfItems.length > 0 ? (addedCount / shelfItems.length) * 100 : 0;
                  return (
                    <Animated.View key={shelf} entering={FadeInDown.delay(si * 60).springify()}>
                      <TouchableOpacity
                        onPress={() => toggleShelf(shelf)}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={`${shelf} kategorisini ${isOpen ? 'kapat' : 'aç'}`}
                        style={[
                          styles.shelfHeader,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.cardBorder,
                            ...cardShadow(isDark),
                          },
                        ]}
                      >
                        <View style={styles.shelfRow}>
                          <LinearGradient
                            colors={shelfGradient(si)}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.shelfIcon}
                          >
                            <Text style={{ fontSize: 18 }}>{shelfEmoji(shelf)}</Text>
                          </LinearGradient>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              style={[styles.shelfName, { color: theme.textPrimary }]}
                              numberOfLines={1}
                            >
                              {shelf}
                            </Text>
                            <Text style={[styles.shelfSub, { color: theme.textMuted }]}>
                              {addedCount}/{shelfItems.length} listede
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.shelfPctPill,
                              {
                                backgroundColor: isDark
                                  ? 'rgba(99,102,241,0.18)'
                                  : 'rgba(99,102,241,0.1)',
                              },
                            ]}
                          >
                            <Text style={[styles.shelfPctText, { color: colors.primary }]}>
                              %{Math.round(shelfPct)}
                            </Text>
                          </View>
                          <View style={[styles.shelfChevron, { backgroundColor: theme.cardSubtle }]}>
                            {isOpen ? (
                              <ChevronUp size={16} color={theme.textMuted} />
                            ) : (
                              <ChevronDown size={16} color={theme.textMuted} />
                            )}
                          </View>
                        </View>
                        <View style={{ marginTop: 12 }}>
                          <ProgressBar value={shelfPct} color={colors.primary} height={7} />
                        </View>
                      </TouchableOpacity>

                      {isOpen && (
                        <View style={{ gap: 8, marginTop: 8 }}>
                          {shelfItems.map((item, idx) => {
                            const isAdded = progressMap.has(`${item.id}_${selectedMember?.id}`);
                            return (
                              <Animated.View
                                key={item.id}
                                entering={FadeInDown.delay(idx * 30).springify()}
                              >
                                <LibraryCard
                                  item={item}
                                  isAdded={isAdded}
                                  onAdd={() => addToList(item.id)}
                                  onView={() => setViewingItem(item)}
                                  onEdit={() => openEditModal(item)}
                                  onDelete={() => {
                                    if (Platform.OS === 'web') {
                                      if (window.confirm('Bu öğeyi kütüphaneden kaldırmak istediğinize emin misiniz?')) {
                                        deleteMemorizationItem(item.id);
                                      }
                                    } else {
                                      Alert.alert('Sil', 'Bu öğeyi kütüphaneden kaldır?', [{ text: 'İptal', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => deleteMemorizationItem(item.id) }]);
                                    }
                                  }}
                                />
                              </Animated.View>
                            );
                          })}
                        </View>
                      )}
                    </Animated.View>
                  );
                })}

                {/* Quick actions */}
                <View style={styles.quickActionRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={openAddModal}
                    accessibilityRole="button"
                    accessibilityLabel="Yeni ezber ekle"
                    style={[
                      styles.quickActionCard,
                      {
                        backgroundColor: isDark
                          ? 'rgba(99,102,241,0.10)'
                          : 'rgba(99,102,241,0.06)',
                        borderColor: isDark
                          ? 'rgba(129,140,248,0.4)'
                          : 'rgba(99,102,241,0.33)',
                      },
                    ]}
                  >
                    <View style={[styles.quickActionIcon, { backgroundColor: colors.primary }]}>
                      <Plus size={18} color="#ffffff" strokeWidth={2.6} />
                    </View>
                    <Text style={[styles.quickActionLabel, { color: colors.primary }]}>
                      Yeni Ezber Ekle
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setIsBulkModalOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Toplu ezber ekle"
                    style={[
                      styles.quickActionCard,
                      {
                        backgroundColor: amberSoft,
                        borderColor: isDark
                          ? 'rgba(245,158,11,0.32)'
                          : 'rgba(245,158,11,0.28)',
                      },
                    ]}
                  >
                    <View style={[styles.quickActionIcon, { backgroundColor: amber }]}>
                      <FilePlus size={18} color="#ffffff" />
                    </View>
                    <Text style={[styles.quickActionLabel, { color: amber }]}>Toplu Ekle</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* ─── ADD / EDIT SINGLE MODAL ─── */}
      <Modal visible={isAddModalOpen} transparent animationType="slide" onRequestClose={closeAddModal}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetOverlay}
        >
          <Pressable style={{ flex: 1 }} onPress={closeAddModal} />
          <View
            style={[
              styles.bottomSheet,
              {
                backgroundColor: theme.card,
                borderColor: theme.cardBorder,
                paddingBottom: Math.max(insets.bottom, 20) + 16,
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <IconTile colors={['#6366f1', '#7c3aed']} size={40} radius={13}>
                <BookOpen size={18} color="#ffffff" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>
                  {editingItem ? 'Ezberi Düzenle' : 'Yeni Ezber Ekle'}
                </Text>
                <Text
                  style={[styles.sheetSub, { color: theme.textMuted }]}
                  numberOfLines={1}
                >
                  {editingItem
                    ? 'Ezber bilgilerini güncelle'
                    : 'Kütüphanenize yeni bir ezber ekleyin'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeAddModal}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: theme.cardSubtle }]}
              >
                <X size={17} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              <TextField
                label="BAŞLIK"
                placeholder="Örn: Yasin Suresi"
                value={newItemTitle}
                onChangeText={setNewItemTitle}
                icon={<BookOpen size={16} color={theme.textMuted} />}
              />

              <TextField
                label="KATEGORİ"
                placeholder="Örn: Sure, Dua, Hadis"
                value={newItemTag}
                onChangeText={setNewItemTag}
                icon={<Layers size={16} color={theme.textMuted} />}
              />
              {visibleTags.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingBottom: 2 }}
                >
                  {visibleTags.map(tag => {
                    const active = newItemTag.trim() === tag;
                    return (
                      <Chip
                        key={tag}
                        label={tag}
                        active={active}
                        color={colors.primary}
                        onPress={() => setNewItemTag(tag)}
                      />
                    );
                  })}
                </ScrollView>
              ) : null}

              <TextField
                label="GÖRSEL URL (OPSİYONEL)"
                placeholder="https://..."
                value={newItemImageUrl}
                onChangeText={setNewItemImageUrl}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                icon={<ImageIcon size={16} color={theme.textMuted} />}
              />

              <AppButton
                title={editingItem ? 'Değişiklikleri Kaydet' : 'Kaydet'}
                icon={<Check size={18} color="#ffffff" />}
                onPress={handleSave}
                size="lg"
                style={{ marginTop: 4 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── BULK ADD MODAL ─── */}
      <Modal
        visible={isBulkModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsBulkModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetOverlay}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setIsBulkModalOpen(false)} />
          <View
            style={[
              styles.bottomSheet,
              {
                backgroundColor: theme.card,
                borderColor: theme.cardBorder,
                paddingBottom: Math.max(insets.bottom, 20) + 16,
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <IconTile colors={['#f59e0b', '#f97316']} size={40} radius={13}>
                <FilePlus size={18} color="#ffffff" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>Toplu Ekle</Text>
                <Text
                  style={[styles.sheetSub, { color: theme.textMuted }]}
                  numberOfLines={2}
                >
                  Her satıra bir başlık yazın — hepsine aynı kategori uygulanır
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsBulkModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: theme.cardSubtle }]}
              >
                <X size={17} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              <TextField
                label="KATEGORİ"
                placeholder="Örn: Sure"
                value={bulkCategory}
                onChangeText={setBulkCategory}
                icon={<Layers size={16} color={theme.textMuted} />}
              />
              {visibleTags.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingBottom: 2 }}
                >
                  {visibleTags.map(tag => {
                    const active = bulkCategory.trim() === tag;
                    return (
                      <Chip
                        key={tag}
                        label={tag}
                        active={active}
                        color={colors.primary}
                        onPress={() => setBulkCategory(tag)}
                      />
                    );
                  })}
                </ScrollView>
              ) : null}

              <TextField
                label="LİSTE (ALT ALTA)"
                placeholder={'Fatiha Suresi\nİhlas Suresi\nAyetel Kürsi'}
                multiline
                value={bulkText}
                onChangeText={setBulkText}
                textAlignVertical="top"
                inputStyle={{ minHeight: 130, paddingTop: 12, paddingBottom: 12 }}
              />

              <AppButton
                title="İçeri Aktar"
                icon={<FilePlus size={18} color="#ffffff" />}
                onPress={handleBulk}
                loading={isImporting}
                size="lg"
                style={{ marginTop: 4 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── VIEWER MODAL ─── */}
      <Modal
        transparent
        visible={viewingItem !== null}
        animationType="slide"
        onRequestClose={() => setViewingItem(null)}
      >
        <View style={[styles.viewerWrap, { backgroundColor: theme.bg }]}>
          <LinearGradient
            colors={
              isDark
                ? ['#312e81', '#4338ca', '#6d28d9']
                : ['#4f46e5', '#6366f1', '#7c3aed']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.viewerHero}
          >
            <View style={styles.viewerDecorA} pointerEvents="none" />
            <View style={styles.viewerDecorB} pointerEvents="none" />
            <View style={styles.viewerHeroTop}>
              <View style={styles.viewerIconWrap}>
                <BookOpen size={20} color="#ffffff" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Badge
                    label={viewingItem?.tags?.[0] || 'Diğer'}
                    color="#ffffff"
                    bg="rgba(255,255,255,0.18)"
                  />
                  {viewingItem?.imageUrl ? (
                    <Badge label="Görsel" color="#ffffff" bg="rgba(255,255,255,0.14)" />
                  ) : null}
                </View>
                <Text style={styles.viewerTitle} numberOfLines={2}>
                  {viewingItem?.title}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setViewingItem(null)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={styles.viewerClose}
              >
                <X size={19} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.viewerScroll,
              { paddingBottom: Math.max(insets.bottom, 20) + 36 },
            ]}
          >
            {viewerHasText ? (
              <View style={{ gap: 12 }}>
                {viewingItem?.arabicText ? (
                  <View
                    style={[
                      styles.arabicCard,
                      {
                        backgroundColor: isDark ? 'rgba(124,58,237,0.14)' : '#F5F3FF',
                        borderColor: isDark
                          ? 'rgba(139,92,246,0.32)'
                          : 'rgba(124,58,237,0.18)',
                      },
                    ]}
                  >
                    <View style={styles.viewerBlockLabelRow}>
                      <Sparkles size={12} color={isDark ? '#c4b5fd' : '#7c3aed'} />
                      <Text
                        style={[
                          styles.viewerBlockLabel,
                          { color: isDark ? '#c4b5fd' : '#7c3aed' },
                        ]}
                      >
                        ARAPÇA METİN
                      </Text>
                    </View>
                    <Text style={[styles.arabicText, { color: theme.textPrimary }]}>
                      {viewingItem.arabicText}
                    </Text>
                  </View>
                ) : null}
                {viewingItem?.pronunciation ? (
                  <Card style={{ padding: 16 }} elevated={false}>
                    <View style={styles.viewerBlockLabelRow}>
                      <Text style={[styles.viewerBlockLabel, { color: theme.textMuted }]}>
                        OKUNUŞU
                      </Text>
                    </View>
                    <Text style={[styles.pronunciationText, { color: theme.textPrimary }]}>
                      {viewingItem.pronunciation}
                    </Text>
                  </Card>
                ) : null}
                {viewingItem?.translation ? (
                  <Card style={{ padding: 16 }} elevated={false}>
                    <View style={styles.viewerBlockLabelRow}>
                      <Text style={[styles.viewerBlockLabel, { color: theme.textMuted }]}>
                        ANLAMI
                      </Text>
                    </View>
                    <Text style={[styles.translationText, { color: theme.textSecondary }]}>
                      {viewingItem.translation}
                    </Text>
                  </Card>
                ) : null}
              </View>
            ) : null}

            {viewingItem?.imageUrl ? (
              <View
                style={[
                  styles.viewerImageWrap,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.cardBorder,
                    marginTop: viewerHasText ? 12 : 0,
                  },
                ]}
              >
                <Image
                  source={{ uri: viewingItem.imageUrl }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </View>
            ) : viewingItem && !viewerHasText ? (
              <View style={styles.viewerEmpty}>
                <View style={[styles.viewerEmptyIcon, { backgroundColor: theme.cardSubtle }]}>
                  <BookOpen size={34} color={theme.textMuted} />
                </View>
                <Text style={[styles.viewerEmptyText, { color: theme.textMuted }]}>
                  Görsel veya metin bulunmuyor.
                </Text>
              </View>
            ) : null}

            {viewingItem && selectedMember ? (
              <View style={{ marginTop: 16 }}>
                {!viewedInList ? (
                  <AppButton
                    title="Listeme Ekle"
                    icon={<Plus size={17} color="#ffffff" />}
                    onPress={() => {
                      void addToList(viewingItem.id);
                    }}
                  />
                ) : !viewedDone ? (
                  <AppButton
                    title="Ezberlendi İşaretle"
                    icon={<Check size={17} color="#ffffff" />}
                    onPress={() => {
                      void toggleCompletion(viewingItem.id, true);
                    }}
                  />
                ) : (
                  <AppButton
                    title="Geri Al"
                    variant="soft"
                    icon={<RefreshCcw size={15} color={colors.primary} />}
                    onPress={() => {
                      void toggleCompletion(viewingItem.id, false);
                    }}
                  />
                )}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

/* ─── MEMO CARD (My List) ─── */
function MemoCard({ item, done, onCheck, onRemove, onView }: {
  item: MemorizationItem;
  done: boolean;
  onCheck: () => void;
  onRemove: () => void;
  onView: () => void;
}) {
  const { theme, isDark, colors } = useAppTheme();
  const emerald = theme.semantic.success;
  const amber = theme.semantic.warning;
  const danger = theme.semantic.danger;
  const preview = item.pronunciation || item.translation || '';
  const hasText = !!(item.arabicText || item.pronunciation || item.translation);
  // Opaque yüzeyler: Android'de elevation gölgesi yarı saydam zeminden sızmasın
  const doneBg = isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5';
  const doneBorder = isDark ? 'rgba(16,185,129,0.32)' : '#A7F3D0';
  const doneThumbBg = isDark ? 'rgba(16,185,129,0.18)' : '#D1FAE5';
  const doneThumbBorder = isDark ? 'rgba(16,185,129,0.34)' : '#A7F3D0';
  const doneText = isDark ? '#6ee7b7' : '#047857';

  return (
    <View
      style={[
        styles.memoCard,
        {
          backgroundColor: done ? doneBg : theme.card,
          borderColor: done ? doneBorder : theme.cardBorder,
          ...cardShadow(isDark),
        },
      ]}
    >
      <View style={[styles.memoAccent, { backgroundColor: done ? emerald : amber }]} />

      {/* Check button */}
      <TouchableOpacity
        onPress={onCheck}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={done ? `${item.title} ezberini geri al` : `${item.title} ezberlendi olarak işaretle`}
        style={[
          styles.memoCheck,
          {
            backgroundColor: done ? emerald : theme.cardSubtle,
            borderWidth: done ? 0 : 1.5,
            borderColor: done ? emerald : theme.cardBorder,
          },
        ]}
      >
        {done ? (
          <Check size={21} color="#ffffff" strokeWidth={3} />
        ) : (
          <View style={[styles.memoCheckDot, { borderColor: theme.textMuted }]} />
        )}
      </TouchableOpacity>

      {/* Thumbnail */}
      <TouchableOpacity
        onPress={onView}
        activeOpacity={0.8}
        style={[
          styles.memoThumb,
          {
            backgroundColor: done ? doneThumbBg : theme.cardSubtle,
            borderColor: done ? doneThumbBorder : theme.cardBorder,
          },
        ]}
      >
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        ) : (
          <BookOpen size={20} color={done ? doneText : theme.textMuted} />
        )}
      </TouchableOpacity>

      {/* Info */}
      <TouchableOpacity style={{ flex: 1, minWidth: 0, gap: 4 }} onPress={onView} activeOpacity={0.8}>
        <Text
          style={[
            styles.memoTitle,
            {
              color: done ? doneText : theme.textPrimary,
              textDecorationLine: done ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        {preview ? (
          <Text style={[styles.memoPreview, { color: theme.textMuted }]} numberOfLines={1}>
            {preview}
          </Text>
        ) : null}
        <View style={styles.memoTagRow}>
          <Badge label={item.tags?.[0] || 'Diğer'} color={done ? doneText : colors.primary} />
          {hasText ? (
            <View style={[styles.memoMetaPill, { backgroundColor: theme.cardSubtle }]}>
              <ScrollText size={10} color={theme.textMuted} />
              <Text style={[styles.memoMetaText, { color: theme.textMuted }]}>Metin</Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>

      {/* Remove from my list */}
      <TouchableOpacity
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`${item.title} listeden çıkar`}
        style={[
          styles.memoRemove,
          { backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEE2E2' },
        ]}
      >
        <Trash2 size={15} color={danger} />
      </TouchableOpacity>
    </View>
  );
}

/* ─── LIBRARY CARD ─── */
function LibraryCard({ item, isAdded, onAdd, onDelete, onView, onEdit }: {
  item: MemorizationItem;
  isAdded: boolean;
  onAdd: () => void;
  onDelete: () => void;
  onView: () => void;
  onEdit: () => void;
}) {
  const { theme, isDark, colors } = useAppTheme();
  const danger = theme.semantic.danger;
  const preview = item.pronunciation || item.translation || '';
  const addedBorder = isDark ? 'rgba(16,185,129,0.32)' : '#A7F3D0';
  const addedThumbBg = isDark ? 'rgba(16,185,129,0.18)' : '#D1FAE5';
  const addedPillBg = isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5';
  const addedText = isDark ? '#6ee7b7' : '#047857';

  return (
    <View
      style={[
        styles.libraryCard,
        {
          backgroundColor: theme.card,
          borderColor: isAdded ? addedBorder : theme.cardBorder,
          ...cardShadow(isDark),
        },
      ]}
    >
      <TouchableOpacity
        onPress={onView}
        activeOpacity={0.8}
        style={[
          styles.libraryThumb,
          {
            backgroundColor: isAdded ? addedThumbBg : theme.cardSubtle,
            borderColor: isAdded ? addedBorder : theme.cardBorder,
          },
        ]}
      >
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        ) : (
          <BookOpen size={20} color={isAdded ? addedText : theme.textMuted} />
        )}
      </TouchableOpacity>

      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <TouchableOpacity onPress={onView} activeOpacity={0.8}>
          <Text style={[styles.libraryTitle, { color: theme.textPrimary }]} numberOfLines={1}>
            {item.title}
          </Text>
        </TouchableOpacity>
        {preview ? (
          <Text style={[styles.libraryPreview, { color: theme.textMuted }]} numberOfLines={1}>
            {preview}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <TouchableOpacity
            onPress={onEdit}
            accessibilityRole="button"
            accessibilityLabel={`${item.title} ezberini düzenle`}
            style={[
              styles.libraryIconBtn,
              { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)' },
            ]}
          >
            <Pencil size={12} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={`${item.title} ezberini sil`}
            style={[
              styles.libraryIconBtn,
              { backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : 'rgba(239,68,68,0.08)' },
            ]}
          >
            <Trash2 size={12} color={danger} />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        onPress={isAdded ? undefined : onAdd}
        disabled={isAdded}
        activeOpacity={0.8}
        style={[
          styles.libraryAddBtn,
          {
            backgroundColor: isAdded ? addedPillBg : colors.primary,
            borderWidth: isAdded ? 1 : 0,
            borderColor: isAdded ? addedBorder : 'transparent',
          },
        ]}
      >
        <Text style={[styles.libraryAddText, { color: isAdded ? addedText : '#ffffff' }]}>
          {isAdded ? '✓ Listede' : '+ Ekle'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/* ─── helpers ─── */
const SHELF_GRADIENTS = [
  ['#4f46e5', '#7c3aed'],
  ['#0891b2', '#0e7490'],
  ['#059669', '#047857'],
  ['#d97706', '#b45309'],
  ['#dc2626', '#b91c1c'],
  ['#7c3aed', '#6d28d9'],
] as const;

function shelfGradient(idx: number): readonly [string, string] {
  return SHELF_GRADIENTS[idx % SHELF_GRADIENTS.length];
}

function shelfEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('sure') || n.includes('sûre')) return '📖';
  if (n.includes('dua')) return '🤲';
  if (n.includes('hadis')) return '📜';
  if (n.includes('namaz')) return '🕌';
  if (n.includes('matematik') || n.includes('math')) return '📐';
  if (n.includes('fen')) return '🧬';
  if (n.includes('tarih')) return '🏛️';
  if (n.includes('coğrafya')) return '🌍';
  if (n.includes('ingilizce') || n.includes('english')) return '🇬🇧';
  return '📚';
}

const styles = StyleSheet.create({
  // ── Shell ──────────────────────────────────────────────────────
  bgBlob: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  loaderTile: {
    width: 74,
    height: 74,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4f46e5',
    shadowOpacity: 0.32,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  mainScroll: { paddingHorizontal: 16, paddingTop: 4, gap: 14 },

  // ── Hero summary ───────────────────────────────────────────────
  summaryCard: {
    borderRadius: 24,
    padding: 16,
    overflow: 'hidden',
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  heroDecorA: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.10)',
    top: -62,
    right: -38,
  },
  heroDecorB: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.07)',
    bottom: -50,
    left: -28,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroRingWrap: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryPct: { fontSize: 15, fontWeight: '900', letterSpacing: -0.3 },
  heroKicker: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroKickerText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  summaryTitle: { color: '#ffffff', fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  summarySub: { color: 'rgba(255,255,255,0.78)', fontSize: 12, fontWeight: '600' },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 6,
    marginTop: 14,
  },
  heroStat: { flex: 1, alignItems: 'center', gap: 3 },
  heroStatValue: { color: '#ffffff', fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  heroStatLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroStatLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '600' },
  heroStatDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.2)' },
  summaryDot: { width: 7, height: 7, borderRadius: 4 },

  // ── Section labels ─────────────────────────────────────────────
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginLeft: 2,
  },
  sectionLabelIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },

  // ── Library toolbar ────────────────────────────────────────────
  libraryActionsRow: { flexDirection: 'row', gap: 8 },
  utilityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  utilityBtnText: { fontSize: 11, fontWeight: '800' },

  // ── Shelves ────────────────────────────────────────────────────
  shelfHeader: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  shelfRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shelfIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shelfName: { fontSize: 14.5, fontWeight: '800', letterSpacing: -0.2 },
  shelfSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  shelfPctPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  shelfPctText: { fontSize: 11, fontWeight: '800' },
  shelfChevron: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionRow: { flexDirection: 'row', gap: 10 },
  quickActionCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: { fontSize: 12.5, fontWeight: '800' },

  // ── Memo card (my list) ────────────────────────────────────────
  memoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    paddingVertical: 12,
    paddingLeft: 15,
    paddingRight: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  memoAccent: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  memoCheck: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoCheckDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  memoThumb: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  memoTitle: { fontSize: 14, fontWeight: '800', letterSpacing: -0.1 },
  memoPreview: { fontSize: 11.5, fontWeight: '500', lineHeight: 16 },
  memoTagRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  memoMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 7,
  },
  memoMetaText: { fontSize: 9.5, fontWeight: '700' },
  memoRemove: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Library card ───────────────────────────────────────────────
  libraryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    paddingVertical: 11,
    paddingLeft: 11,
    paddingRight: 12,
    borderWidth: 1,
  },
  libraryThumb: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  libraryTitle: { fontSize: 14, fontWeight: '800', letterSpacing: -0.1 },
  libraryPreview: { fontSize: 11.5, fontWeight: '500', lineHeight: 15 },
  libraryIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryAddBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    minWidth: 78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryAddText: { fontSize: 11.5, fontWeight: '900' },

  // ── Bottom sheets (add/edit + bulk) ────────────────────────────
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.55)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    maxHeight: '92%',
  },
  sheetHandle: {
    width: 42,
    height: 4.5,
    borderRadius: 99,
    backgroundColor: 'rgba(148,163,184,0.45)',
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800' },
  sheetSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Viewer modal ───────────────────────────────────────────────
  viewerWrap: {
    flex: 1,
    marginTop: 44,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  viewerHero: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
    overflow: 'hidden',
  },
  viewerDecorA: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.10)',
    top: -66,
    right: -34,
  },
  viewerDecorB: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.06)',
    bottom: -58,
    left: -22,
  },
  viewerHeroTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  viewerIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 6,
  },
  viewerClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  viewerScroll: { padding: 16 },
  arabicCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  viewerBlockLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  viewerBlockLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  arabicText: {
    fontSize: 24,
    lineHeight: 44,
    fontWeight: '700',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  pronunciationText: { fontSize: 14.5, lineHeight: 23, fontWeight: '700' },
  translationText: { fontSize: 13.5, lineHeight: 21, fontWeight: '500' },
  viewerImageWrap: {
    width: '100%',
    height: 480,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
  },
  viewerEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 14,
  },
  viewerEmptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerEmptyText: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
});
