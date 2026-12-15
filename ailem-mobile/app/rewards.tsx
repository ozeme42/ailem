import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Alert,
  Dimensions,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Edit3,
  History,
  Minus,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Settings,
  ShoppingBag,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react-native';

import { useAuth } from '../context/auth-context';
import {
  BehaviorOption,
  BehaviorRecord,
  DEFAULT_NEGATIVE_BEHAVIORS,
  DEFAULT_POSITIVE_BEHAVIORS,
  DEFAULT_REWARD_SETTINGS,
  FamilyMember,
  FamilyRewardSettings,
  LEVEL_THRESHOLDS,
  getLevelInfo,
} from '../lib/data';
import {
  addBehaviorRecord,
  addOrUpdateBehaviorOption,
  awardBigReward,
  awardSticker,
  deleteBehaviorOption,
  onBehaviorRecordsUpdate,
  onRewardSettingsUpdate,
  removeSticker,
  saveFamilyRewardSettings,
  saveMemberRewardTarget,
  updateFamilyMemberInFamily,
} from '../lib/dataService';
import { printOrShareRewardChart } from '../lib/printRewardChart';

const { width } = Dimensions.get('window');

const HERO_PALETTES: [string, string][] = [
  ['#4F46E5', '#7C3AED'], // Royal Indigo-Violet
  ['#0284C7', '#2563EB'], // Ocean Sapphire
  ['#059669', '#0D9488'], // Emerald Teal
  ['#E11D48', '#F97316'], // Warm Coral
  ['#9333EA', '#C026D3'], // Berry Plum
  ['#D97706', '#EA580C'], // Golden Amber
];

const QUICK_STAR_AMOUNTS = [1, 2, 3, 5, 10];

const SYMBOL_CATEGORIES: { key: string; label: string; icons: string[] }[] = [
  {
    key: 'kids',
    label: 'Çocuk & Kahraman',
    icons: ['👧', '👦', '👶', '🧒', '🦸‍♂️', '🦸‍♀️', '🧚‍♀️', '🧜‍♀️', '🧙‍♂️', '🤴', '👸', '🥷', '🧑‍🚀', '🕵️‍♂️', '🧑‍🎨', '🧑‍🔬', '🧑‍🍳', '🤠', '🥳', '😎'],
  },
  {
    key: 'animals',
    label: 'Hayvanlar',
    icons: ['🦁', '🐯', '🐼', '🐨', '🦊', '🐰', '🐶', '🐱', '🦄', '🐸', '🐵', '🐥', '🐧', '🦉', '🦋', '🐝', '🐞', '🐢', '🐬', '🐳', '🦕', '🦖', '🐘', '🦒'],
  },
  {
    key: 'stars',
    label: 'Yıldız & Başarı',
    icons: ['⭐', '🌟', '✨', '💫', '🏆', '🥇', '🎖️', '👑', '💎', '🔥', '⚡', '🎯', '🚀', '🌈', '☀️', '🍀', '🎉', '🎊', '🎈', '🪄'],
  },
  {
    key: 'rewards',
    label: 'Ödül & Oyun',
    icons: ['🎁', '🎮', '🕹️', '🚲', '🛴', '🛹', '🎢', '🎡', '🎬', '🎟️', '🎧', '📱', '⌚', '🧩', '🎲', '🧸', '🪁', '🚗', '🚂', '✈️'],
  },
  {
    key: 'habits',
    label: 'Okul & Alışkanlık',
    icons: ['📚', '📖', '✏️', '🎨', '🎭', '🎵', '🎹', '🎸', '⚽', '🏀', '🏊', '🥋', '🦷', '🧼', '🛏️', '🧹', '🧺', '🤲', '🕰️', '💡'],
  },
  {
    key: 'treats',
    label: 'İkram & Meyve',
    icons: ['🍦', '🍩', '🍪', '🧁', '🍰', '🍫', '🍓', '🍉', '🍎', '🍌', '🍕', '🍔', '🍟', '🍿', '🧃', '🥛'],
  },
];

const ALL_SYMBOLS = SYMBOL_CATEGORIES.flatMap((c) => c.icons);

function SymbolPickerGrid({
  selected,
  onSelect,
  initialCategory = 'all',
  isDark,
  accentColor,
  subtleBg,
  textMain,
  textMuted,
  maxHeight = 250,
}: {
  selected: string;
  onSelect: (sym: string) => void;
  initialCategory?: string;
  isDark: boolean;
  accentColor: string;
  subtleBg: string;
  textMain: string;
  textMuted: string;
  maxHeight?: number;
}) {
  const [cat, setCat] = useState(initialCategory);
  const [customVal, setCustomVal] = useState('');

  const visibleIcons = useMemo(() => {
    if (cat === 'all') return ALL_SYMBOLS;
    return SYMBOL_CATEGORIES.find((c) => c.key === cat)?.icons || ALL_SYMBOLS;
  }, [cat]);

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
        <TouchableOpacity
          onPress={() => setCat('all')}
          style={{
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: 99,
            backgroundColor: cat === 'all' ? accentColor : subtleBg,
          }}
        >
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: cat === 'all' ? '#fff' : textMuted }}>
            Tümü ({ALL_SYMBOLS.length})
          </Text>
        </TouchableOpacity>
        {SYMBOL_CATEGORIES.map((c) => {
          const active = cat === c.key;
          return (
            <TouchableOpacity
              key={c.key}
              onPress={() => setCat(c.key)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 99,
                backgroundColor: active ? accentColor : subtleBg,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#fff' : textMuted }}>
                {c.icons[0]} {c.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView style={{ maxHeight }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingBottom: 6 }}>
          {visibleIcons.map((em, idx) => {
            const active = selected === em;
            return (
              <TouchableOpacity
                key={`${em}_${idx}`}
                onPress={() => onSelect(em)}
                activeOpacity={0.75}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? `${accentColor}28` : subtleBg,
                  borderWidth: active ? 2 : 0,
                  borderColor: active ? accentColor : 'transparent',
                }}
              >
                <Text style={{ fontSize: 22 }}>{em}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <TextInput
          placeholder="Veya klavyeden farklı emoji yaz..."
          placeholderTextColor={textMuted}
          value={customVal}
          onChangeText={setCustomVal}
          style={{
            flex: 1,
            backgroundColor: subtleBg,
            borderRadius: 12,
            paddingHorizontal: 12,
            height: 40,
            color: textMain,
            fontSize: 13.5,
          }}
        />
        <TouchableOpacity
          onPress={() => {
            const trimmed = customVal.trim();
            if (!trimmed) return;
            onSelect(trimmed);
            setCustomVal('');
          }}
          disabled={!customVal.trim()}
          style={{
            backgroundColor: accentColor,
            borderRadius: 12,
            paddingHorizontal: 14,
            height: 40,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: customVal.trim() ? 1 : 0.45,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>Kullan</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function isSameLocalDay(iso: string) {
  try {
    const d = new Date(iso);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  } catch {
    return false;
  }
}

function formatRecordTime(iso: string) {
  try {
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (isSameLocalDay(iso)) return `Bugün ${hh}:${mm}`;
    return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

function CleanProgressTrack({ value, max, tint = '#FDE047' }: { value: number; max: number; tint?: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.min(1, max > 0 ? value / max : 0),
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, max]);

  const widthInterp = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={{ height: 7, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 99, overflow: 'hidden' }}>
      <Animated.View style={{ height: '100%', width: widthInterp, backgroundColor: tint, borderRadius: 99 }} />
    </View>
  );
}

function MinimalStickerDots({ count, max }: { count: number; max: number }) {
  const displayMax = Math.min(Math.max(max, 1), 16);
  const ratioCount = max > displayMax ? Math.round((count / max) * displayMax) : count;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
      {Array.from({ length: displayMax }).map((_, i) => {
        const filled = i < ratioCount;
        return (
          <View
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: filled ? '#FDE047' : 'rgba(255,255,255,0.2)',
              borderWidth: filled ? 0 : 1,
              borderColor: 'rgba(255,255,255,0.35)',
              shadowColor: filled ? '#FDE047' : 'transparent',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: filled ? 0.65 : 0,
              shadowRadius: 4,
            }}
          />
        );
      })}
    </View>
  );
}

export default function RewardsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { familyId, familyMembers, user } = useAuth();

  const [behaviorRecords, setBehaviorRecords] = useState<BehaviorRecord[]>([]);
  const [settings, setSettings] = useState<FamilyRewardSettings>({
    familyId: familyId || '',
    ...DEFAULT_REWARD_SETTINGS,
  });

  // Active child selector & horizontal swipe pager
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const pagerRef = useRef<FlatList<FamilyMember>>(null);
  const switcherRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Main-screen instant symbol picker (avatar or sticker)
  const [iconPickerTarget, setIconPickerTarget] = useState<
    | { kind: 'avatar'; member: FamilyMember }
    | { kind: 'stickerInstant' }
    | null
  >(null);

  // Inline symbol pickers inside modals (avoids nested Modal stacking on iOS/Android)
  const [showPresetIconPicker, setShowPresetIconPicker] = useState(false);
  const [settingsIconField, setSettingsIconField] = useState<'sticker' | 'bigReward' | null>(null);
  const [showTargetIconPicker, setShowTargetIconPicker] = useState(false);

  // Subtle floating toast feedback
  const [toast, setToast] = useState<{ text: string; tone: 'positive' | 'negative' | 'gold' } | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (text: string, tone: 'positive' | 'negative' | 'gold' = 'positive') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, tone });
    toastAnim.setValue(0);
    Animated.spring(toastAnim, {
      toValue: 1,
      friction: 7,
      tension: 90,
      useNativeDriver: true,
    }).start();
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setToast(null));
    }, 2200);
  };

  // Behavior Modal
  const [showBehaviorModal, setShowBehaviorModal] = useState(false);
  const [modalMember, setModalMember] = useState<FamilyMember | null>(null);
  const [behaviorType, setBehaviorType] = useState<'positive' | 'negative'>('positive');
  const [customTitle, setCustomTitle] = useState('');
  const [customStars, setCustomStars] = useState('2');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Settings Modal
  const [showSettings, setShowSettings] = useState(false);
  const [editStarsPerSticker, setEditStarsPerSticker] = useState('10');
  const [editStickersPerBigReward, setEditStickersPerBigReward] = useState('10');
  const [editBigRewardTitle, setEditBigRewardTitle] = useState('Büyük Ödül');
  const [editBigRewardEmoji, setEditBigRewardEmoji] = useState('🎁');
  const [editStickerEmoji, setEditStickerEmoji] = useState('🌟');

  // Manage Preset Behaviors Modal
  const [showManageBehaviors, setShowManageBehaviors] = useState(false);
  const [manageTab, setManageTab] = useState<'positive' | 'negative'>('positive');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [newPresetTitle, setNewPresetTitle] = useState('');
  const [newPresetEmoji, setNewPresetEmoji] = useState('⭐');
  const [newPresetStars, setNewPresetStars] = useState('2');
  const [newPresetType, setNewPresetType] = useState<'positive' | 'negative'>('positive');

  // Member Specific Target Modal
  const [showMemberTargetModal, setShowMemberTargetModal] = useState(false);
  const [targetMember, setTargetMember] = useState<FamilyMember | null>(null);
  const [targetTitle, setTargetTitle] = useState('');
  const [targetEmoji, setTargetEmoji] = useState('🎁');
  const [targetStickers, setTargetStickers] = useState('10');

  // Remove / Undo Sticker Modal
  const [showRemoveStickerModal, setShowRemoveStickerModal] = useState(false);
  const [removingStickerMember, setRemovingStickerMember] = useState<FamilyMember | null>(null);
  const [removeStickerCount, setRemoveStickerCount] = useState(1);
  const [refundStarsOnRemove, setRefundStarsOnRemove] = useState(false);
  const [removeStickerNote, setRemoveStickerNote] = useState('');

  const childMembers = useMemo(
    () => (familyMembers || []).filter((m) => m.role === 'Kız Çocuk' || m.role === 'Erkek Çocuk'),
    [familyMembers]
  );

  useEffect(() => {
    if (childMembers.length === 0) {
      setSelectedChildId(null);
      return;
    }
    if (!selectedChildId || !childMembers.some((c) => c.id === selectedChildId)) {
      setSelectedChildId(childMembers[0].id);
    }
  }, [childMembers, selectedChildId]);

  const activeChildIndex = useMemo(() => {
    if (childMembers.length === 0) return 0;
    const idx = childMembers.findIndex((c) => c.id === selectedChildId);
    return idx >= 0 ? idx : 0;
  }, [childMembers, selectedChildId]);

  const activeChild = childMembers[activeChildIndex] || null;

  const selectChildAt = (idx: number) => {
    const member = childMembers[idx];
    if (!member) return;
    setSelectedChildId(member.id);
    pagerRef.current?.scrollToIndex({ index: idx, animated: true });
    switcherRef.current?.scrollTo({ x: Math.max(0, idx * 124 - 36), animated: true });
  };

  const handlePagerMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
    const member = childMembers[idx];
    if (member && member.id !== selectedChildId) {
      setSelectedChildId(member.id);
      switcherRef.current?.scrollTo({ x: Math.max(0, idx * 124 - 36), animated: true });
    }
  };

  const handleSelectMainSymbol = async (sym: string) => {
    if (!familyId || !iconPickerTarget) return;
    const target = iconPickerTarget;
    setIconPickerTarget(null);
    try {
      if (target.kind === 'avatar') {
        await updateFamilyMemberInFamily(familyId, target.member.id, { avatar: sym });
        showToast(`${target.member.name.split(' ')[0]} simgesi ${sym} oldu ✨`, 'positive');
      } else {
        await saveFamilyRewardSettings(familyId, { stickerEmoji: sym });
        showToast(`Etiket simgesi ${sym} olarak değiştirildi`, 'gold');
      }
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'Simge güncellenemedi.');
    }
  };

  useEffect(() => {
    if (!familyId) return;
    const u1 = onBehaviorRecordsUpdate(familyId, setBehaviorRecords);
    const u2 = onRewardSettingsUpdate(familyId, (s) => {
      setSettings(s);
      setEditStarsPerSticker(String(s.starsPerSticker));
      setEditStickersPerBigReward(String(s.stickersPerBigReward));
      setEditBigRewardTitle(s.bigRewardTitle);
      setEditBigRewardEmoji(s.bigRewardEmoji);
      setEditStickerEmoji(s.stickerEmoji);
    });
    return () => {
      u1();
      u2();
    };
  }, [familyId]);

  const positivePresets = useMemo(() => {
    if (settings.customBehaviors && settings.customBehaviors.length > 0) {
      return settings.customBehaviors.filter((b) => b.type === 'positive');
    }
    return DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `positive_${i}`, ...b, type: 'positive' as const }));
  }, [settings.customBehaviors]);

  const activePresetBehaviors = useMemo(() => {
    if (settings.customBehaviors && settings.customBehaviors.length > 0) {
      return settings.customBehaviors.filter((b) => b.type === behaviorType);
    }
    const defaults = behaviorType === 'positive' ? DEFAULT_POSITIVE_BEHAVIORS : DEFAULT_NEGATIVE_BEHAVIORS;
    return defaults.map((b, i) => ({ id: `${behaviorType}_${i}`, ...b, type: behaviorType }));
  }, [settings.customBehaviors, behaviorType]);

  const allPresets = useMemo(() => {
    if (settings.customBehaviors && settings.customBehaviors.length > 0) {
      return settings.customBehaviors;
    }
    return [
      ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `pos_${i}`, ...b, type: 'positive' as const })),
      ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({ id: `neg_${i}`, ...b, type: 'negative' as const })),
    ];
  }, [settings.customBehaviors]);

  const manageFilteredPresets = useMemo(
    () => allPresets.filter((p) => p.type === manageTab),
    [allPresets, manageTab]
  );

  const openBehaviorModal = (member: FamilyMember, type: 'positive' | 'negative') => {
    setModalMember(member);
    setBehaviorType(type);
    setCustomTitle('');
    setCustomStars('2');
    setNote('');
    setShowBehaviorModal(true);
  };

  const openMemberTargetModal = (member: FamilyMember) => {
    setTargetMember(member);
    const target = settings.memberTargets?.[member.id];
    setTargetTitle(target?.bigRewardTitle || settings.bigRewardTitle);
    setTargetEmoji(target?.bigRewardEmoji || settings.bigRewardEmoji);
    setTargetStickers(String(target?.stickersPerBigReward || settings.stickersPerBigReward));
    setShowMemberTargetModal(true);
  };

  const handleSaveMemberTarget = async () => {
    if (!familyId || !targetMember) return;
    const count = parseInt(targetStickers, 10) || settings.stickersPerBigReward;
    await saveMemberRewardTarget(familyId, targetMember.id, {
      bigRewardTitle: targetTitle.trim() || settings.bigRewardTitle,
      bigRewardEmoji: targetEmoji.trim() || settings.bigRewardEmoji,
      stickersPerBigReward: Math.max(1, count),
    });
    setShowMemberTargetModal(false);
    showToast(`${targetMember.name.split(' ')[0]} için hedef güncellendi 🎯`, 'gold');
  };

  const handleQuickAddPositive = async (member: FamilyMember, opt: BehaviorOption) => {
    if (!familyId || saving) return;
    setSaving(true);
    try {
      await addBehaviorRecord(familyId, member.id, {
        type: 'positive',
        title: opt.title,
        stars: opt.stars,
        createdBy: user?.displayName || user?.email || 'Ebeveyn',
        memberName: member.name,
      });
      showToast(`${member.name.split(' ')[0]} +${opt.stars} ⭐ • ${opt.title}`, 'positive');
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'İşlem sırasında bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBehavior = async (title: string, stars: number) => {
    if (!familyId || !modalMember) {
      Alert.alert('Hata', 'Aile veya çocuk bilgisi bulunamadı.');
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        type: behaviorType,
        title,
        stars,
        createdBy: user?.displayName || user?.email || 'Ebeveyn',
        memberName: modalMember.name,
      };
      if (note.trim()) payload.note = note.trim();
      await addBehaviorRecord(familyId, modalMember.id, payload);
      setShowBehaviorModal(false);
      if (behaviorType === 'positive') {
        showToast(`${modalMember.name.split(' ')[0]} +${stars} ⭐ kazandı!`, 'positive');
      } else {
        showToast(`${modalMember.name.split(' ')[0]} -${stars} ⭐ kaydedildi`, 'negative');
      }
    } catch (err: any) {
      console.error('Error adding behavior:', err);
      Alert.alert('Hata', err?.message || 'İşlem sırasında bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleAwardSticker = async (member: FamilyMember, deductStars: boolean = true) => {
    if (!familyId) return;
    const starBalance = member.starBalance ?? 0;
    const needed = Number(settings.starsPerSticker) || 10;
    if (deductStars && starBalance < needed) {
      Alert.alert('Yetersiz Yıldız ⭐', `${member.name} için ${needed} yıldız gerekiyor.\nMevcut: ${starBalance} ⭐`);
      return;
    }
    const titleText = deductStars ? '🌟 Yıldız ile Etiket Al' : '🌟 Doğrudan Etiket Ekle';
    const msgText = deductStars
      ? `${member.name} için ${needed} yıldız harcanarak 1 ${settings.stickerEmoji} etiket verilecek.`
      : `${member.name} için yıldız harcamadan 1 ${settings.stickerEmoji} etiket eklenecek.`;

    Alert.alert(titleText, msgText, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Etiketi Ver',
        onPress: async () => {
          try {
            await awardSticker(
              familyId,
              member.id,
              member.name,
              needed,
              1,
              user?.displayName || user?.email || 'Ebeveyn',
              undefined,
              deductStars
            );
            showToast(`${settings.stickerEmoji} ${member.name.split(' ')[0]} yeni etiket kazandı!`, 'gold');
          } catch (err: any) {
            console.error('awardSticker error:', err);
            Alert.alert('Hata', err?.message || 'İşlem başarısız oldu.');
          }
        },
      },
    ]);
  };

  const handlePrintChart = async (member: FamilyMember) => {
    try {
      await printOrShareRewardChart(member, settings, allPresets);
    } catch (err: any) {
      console.error('Error printing chart:', err);
      Alert.alert('Hata', err?.message || 'Yazdırılabilir çizelge oluşturulurken bir hata oluştu.');
    }
  };

  const handleAwardBigReward = async (member: FamilyMember) => {
    if (!familyId) return;
    const target = settings.memberTargets?.[member.id];
    const memberBigRewardTitle = target?.bigRewardTitle || settings.bigRewardTitle;
    const memberBigRewardEmoji = target?.bigRewardEmoji || settings.bigRewardEmoji;
    const needed = Number(target?.stickersPerBigReward) || Number(settings.stickersPerBigReward) || 10;

    const stickerBalance = member.stickerBalance ?? 0;
    if (stickerBalance < needed) {
      Alert.alert('Yetersiz Etiket', `${member.name} için ${needed} etiket gerekiyor.\nMevcut: ${stickerBalance} ${settings.stickerEmoji}`);
      return;
    }
    Alert.alert(
      `${memberBigRewardEmoji} Büyük Ödül`,
      `${member.name} ${needed} etiket biriktirdi!\n"${memberBigRewardTitle}" ödülünü kazandı!`,
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Ödülü Ver',
          onPress: async () => {
            try {
              await awardBigReward(
                familyId,
                member.id,
                member.name,
                needed,
                user?.displayName || user?.email || 'Ebeveyn',
                memberBigRewardTitle
              );
              showToast(`${memberBigRewardEmoji} Tebrikler ${member.name.split(' ')[0]}! Büyük Ödül Verildi!`, 'gold');
            } catch (err: any) {
              console.error('awardBigReward error:', err);
              Alert.alert('Hata', err?.message || 'İşlem başarısız oldu.');
            }
          },
        },
      ]
    );
  };

  const handleRemoveSticker = (member: FamilyMember) => {
    if (!familyId) return;
    if ((member.stickerBalance ?? 0) <= 0) {
      Alert.alert('Etiket Yok', `${member.name} için geri alınacak etiket bulunmuyor (Bakiye: 0).`);
      return;
    }
    setRemovingStickerMember(member);
    setRemoveStickerCount(1);
    setRefundStarsOnRemove(false);
    setRemoveStickerNote('');
    setShowRemoveStickerModal(true);
  };

  const handleConfirmRemoveSticker = async () => {
    if (!familyId || !removingStickerMember || saving) return;
    const count = Math.max(1, Math.min(removeStickerCount, removingStickerMember.stickerBalance ?? 1));
    const refundStars = refundStarsOnRemove ? count * (Number(settings.starsPerSticker) || 10) : 0;
    setSaving(true);
    try {
      await removeSticker(
        familyId,
        removingStickerMember.id,
        removingStickerMember.name,
        count,
        user?.displayName || user?.email || 'Ebeveyn',
        refundStars,
        removeStickerNote.trim() || undefined
      );
      setShowRemoveStickerModal(false);
      showToast(
        refundStars > 0
          ? `${removingStickerMember.name.split(' ')[0]} için ${count} etiket geri alındı (+${refundStars} ⭐ iade)`
          : `${removingStickerMember.name.split(' ')[0]} için ${count} etiket geri alındı`,
        'negative'
      );
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'Etiket geri alınamadı.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!familyId) return;
    const s = parseInt(editStarsPerSticker, 10);
    const b = parseInt(editStickersPerBigReward, 10);
    if (!s || !b || s < 1 || b < 1) {
      Alert.alert('Hata', 'Lütfen geçerli sayılar girin (minimum 1).');
      return;
    }
    await saveFamilyRewardSettings(familyId, {
      starsPerSticker: s,
      stickersPerBigReward: b,
      bigRewardTitle: editBigRewardTitle.trim() || 'Büyük Ödül',
      bigRewardEmoji: editBigRewardEmoji.trim() || '🎁',
      stickerEmoji: editStickerEmoji.trim() || '🌟',
    });
    setShowSettings(false);
    showToast('Ayarlar kaydedildi ✓', 'gold');
  };

  const handleAddNewPreset = async () => {
    if (!familyId || !newPresetTitle.trim()) return;
    const newOpt: BehaviorOption = {
      id: editingPresetId || `custom_${Date.now()}`,
      title: newPresetTitle.trim(),
      emoji: newPresetEmoji.trim() || (newPresetType === 'positive' ? '⭐' : '😤'),
      stars: Math.max(1, parseInt(newPresetStars, 10) || 1),
      type: newPresetType,
    };
    await addOrUpdateBehaviorOption(familyId, newOpt);
    const wasEditing = !!editingPresetId;
    setEditingPresetId(null);
    setNewPresetTitle('');
    setNewPresetEmoji('⭐');
    setNewPresetStars('2');
    showToast(wasEditing ? `"${newOpt.title}" güncellendi` : `"${newOpt.title}" eklendi`, 'positive');
  };

  const handleEditPreset = (b: BehaviorOption) => {
    setEditingPresetId(b.id);
    setNewPresetTitle(b.title);
    setNewPresetEmoji(b.emoji);
    setNewPresetStars(String(b.stars));
    setNewPresetType(b.type);
    setManageTab(b.type);
  };

  const handleCancelEditPreset = () => {
    setEditingPresetId(null);
    setNewPresetTitle('');
    setNewPresetEmoji('⭐');
    setNewPresetStars('2');
  };

  const handleDeletePreset = async (id: string, title: string) => {
    if (!familyId) return;
    Alert.alert('Davranışı Sil', `"${title}" silinsin mi?`, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteBehaviorOption(familyId, id);
        },
      },
    ]);
  };

  const handleResetPresetsToDefault = async () => {
    if (!familyId) return;
    Alert.alert('Varsayılana Sıfırla', 'Hazır davranış listesi varsayılana sıfırlansın mı?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sıfırla',
        style: 'destructive',
        onPress: async () => {
          const defaults = [
            ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `pos_${i}`, ...b, type: 'positive' as const })),
            ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({ id: `neg_${i}`, ...b, type: 'negative' as const })),
          ];
          await saveFamilyRewardSettings(familyId, { customBehaviors: defaults });
        },
      },
    ]);
  };

  const handleReorderPreset = async (presetId: string, direction: 'up' | 'down') => {
    if (!familyId) return;
    const index = allPresets.findIndex((p) => p.id === presetId);
    if (index < 0) return;
    const newPresets = [...allPresets];
    if (direction === 'up' && index > 0) {
      [newPresets[index - 1], newPresets[index]] = [newPresets[index], newPresets[index - 1]];
    } else if (direction === 'down' && index < newPresets.length - 1) {
      [newPresets[index + 1], newPresets[index]] = [newPresets[index], newPresets[index + 1]];
    } else {
      return;
    }
    await saveFamilyRewardSettings(familyId, { customBehaviors: newPresets });
  };

  // Refined Editorial Theme Tokens
  const canvasBg = isDark ? '#090B12' : '#F4F5F9';
  const cardBg = isDark ? '#131624' : '#FFFFFF';
  const subtleBg = isDark ? '#1B1F33' : '#F1F5F9';
  const borderCol = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)';
  const textMain = isDark ? '#F8FAFC' : '#0F172A';
  const textMuted = isDark ? '#94A3B8' : '#64748B';
  const accentPurple = '#6D28D9';

  const renderChildPage = ({ item: member, index }: { item: FamilyMember; index: number }) => {
    const palette = HERO_PALETTES[index % HERO_PALETTES.length];
    const starBalance = member.starBalance ?? 0;
    const totalStars = member.totalStarsEarned ?? 0;
    const stickerBalance = member.stickerBalance ?? 0;
    const totalBigRewards = member.totalBigRewardsEarned ?? 0;
    const levelInfo = getLevelInfo(totalStars);
    const nextLevel = LEVEL_THRESHOLDS.find((l) => l.min > totalStars);

    const memberTarget = settings.memberTargets?.[member.id];
    const memberBigRewardTitle = memberTarget?.bigRewardTitle || settings.bigRewardTitle;
    const memberBigRewardEmoji = memberTarget?.bigRewardEmoji || settings.bigRewardEmoji;
    const memberStickersNeeded = memberTarget?.stickersPerBigReward || settings.stickersPerBigReward;

    const starProgress = starBalance % settings.starsPerSticker;
    const readyStickers = Math.floor(starBalance / settings.starsPerSticker);
    const canEarnSticker = starBalance >= settings.starsPerSticker;
    const canEarnBigReward = stickerBalance >= memberStickersNeeded;

    const memberRecords = behaviorRecords.filter((r) => r.memberId === member.id);
    const todayNet = memberRecords
      .filter((r) => isSameLocalDay(r.createdAt))
      .reduce((s, r) => (r.type === 'positive' ? s + r.stars : s - r.stars), 0);

    return (
      <ScrollView
        style={{ width }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 20) + 32 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {/* ─── HERO WALLET-STYLE KID CARD ─── */}
        <View
          style={{
            borderRadius: 28,
            overflow: 'hidden',
            marginBottom: 16,
            shadowColor: palette[0],
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: isDark ? 0.42 : 0.25,
            shadowRadius: 20,
            elevation: 10,
          }}
        >
          <LinearGradient colors={palette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20 }}>
            {/* Subtle Ambient Light Circle */}
            <View
              style={{
                position: 'absolute',
                top: -50,
                right: -40,
                width: 170,
                height: 170,
                borderRadius: 85,
                backgroundColor: 'rgba(255,255,255,0.1)',
              }}
            />

            {/* Top Row: Tappable Avatar + Identity + Utility Icons */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <TouchableOpacity
                  onPress={() => setIconPickerTarget({ kind: 'avatar', member })}
                  activeOpacity={0.8}
                  style={{ position: 'relative' }}
                >
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 28,
                      backgroundColor: 'rgba(255,255,255,0.24)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 2,
                      borderColor: 'rgba(255,255,255,0.65)',
                    }}
                  >
                    <Text style={{ fontSize: 29 }}>
                      {member.avatar || (member.role === 'Kız Çocuk' ? '👧' : '👦')}
                    </Text>
                  </View>
                  <View
                    style={{
                      position: 'absolute',
                      bottom: -1,
                      right: -1,
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      backgroundColor: '#FFFFFF',
                      alignItems: 'center',
                      justifyContent: 'center',
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.18,
                      shadowRadius: 3,
                      elevation: 3,
                    }}
                  >
                    <Pencil size={10} color={palette[0]} strokeWidth={2.5} />
                  </View>
                </TouchableOpacity>

                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 21, fontWeight: '900', color: '#fff', letterSpacing: -0.4 }}>
                    {member.name}
                  </Text>
                  <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.88)', fontWeight: '700', marginTop: 1 }}>
                    {levelInfo.emoji} {levelInfo.label}
                    {nextLevel ? ` • Sonraki: ${nextLevel.min - totalStars}⭐` : ''}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => openMemberTargetModal(member)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: 'rgba(255,255,255,0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Target size={16} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handlePrintChart(member)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: 'rgba(255,255,255,0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Printer size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Centerpiece Stats: Star Balance + Tappable Sticker Symbol & Count */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 18 }}>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.75)', letterSpacing: 1 }}>
                  YILDIZ BAKİYESİ
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
                  <Text style={{ fontSize: 42, fontWeight: '900', color: '#fff', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>
                    {starBalance}
                  </Text>
                  <Text style={{ fontSize: 22 }}>⭐</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.82)' }}>
                  Bugün {todayNet >= 0 ? `+${todayNet}` : todayNet}⭐ • Toplam {totalStars}⭐
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.75)', letterSpacing: 1 }}>
                  ETİKETLER
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 }}>
                  <Text style={{ fontSize: 26, fontWeight: '900', color: '#fff', fontVariant: ['tabular-nums'] }}>
                    {stickerBalance}
                    <Text style={{ fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.72)' }}>
                      /{memberStickersNeeded}
                    </Text>
                  </Text>
                  <TouchableOpacity
                    onPress={() => setIconPickerTarget({ kind: 'stickerInstant' })}
                    activeOpacity={0.78}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 11,
                      backgroundColor: 'rgba(255,255,255,0.2)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 19 }}>{settings.stickerEmoji}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 7 }}>
                  <TouchableOpacity
                    onPress={() => handleAwardSticker(member, false)}
                    activeOpacity={0.8}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 9,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: 'rgba(255,255,255,0.24)',
                    }}
                  >
                    <Plus size={12} color="#fff" strokeWidth={2.8} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#fff' }}>Ekle</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleRemoveSticker(member)}
                    activeOpacity={0.8}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 9,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: stickerBalance > 0 ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.12)',
                      opacity: stickerBalance > 0 ? 1 : 0.55,
                    }}
                  >
                    <RotateCcw size={11} color="#fff" strokeWidth={2.6} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#fff' }}>Geri Al</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Hairline Progress Tracks */}
            <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.16)', paddingTop: 14, gap: 12 }}>
              <View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.9)' }}>
                    Sonraki {settings.stickerEmoji} etiket
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#FDE047' }}>
                    {canEarnSticker ? `${readyStickers} hazır!` : `${starProgress}/${settings.starsPerSticker}⭐`}
                  </Text>
                </View>
                <CleanProgressTrack value={canEarnSticker ? settings.starsPerSticker : starProgress} max={settings.starsPerSticker} />
              </View>

              <View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                  <TouchableOpacity
                    onPress={() => openMemberTargetModal(member)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.9)' }}>
                      {memberBigRewardEmoji} Hedef: {memberBigRewardTitle}
                    </Text>
                    {totalBigRewards > 0 && (
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#FDE68A' }}>
                        (×{totalBigRewards})
                      </Text>
                    )}
                  </TouchableOpacity>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: 'rgba(255,255,255,0.9)' }}>
                    {stickerBalance >= memberStickersNeeded
                      ? 'Tamamlandı!'
                      : `${memberStickersNeeded - stickerBalance} kaldı`}
                  </Text>
                </View>
                <MinimalStickerDots count={stickerBalance} max={memberStickersNeeded} />
              </View>

              {(canEarnSticker || canEarnBigReward) && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                  {canEarnSticker && (
                    <TouchableOpacity
                      onPress={() => handleAwardSticker(member)}
                      activeOpacity={0.85}
                      style={{
                        flex: 1,
                        backgroundColor: '#FFFFFF',
                        borderRadius: 14,
                        paddingVertical: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ color: '#0F172A', fontWeight: '900', fontSize: 13 }}>
                        {settings.stickerEmoji} Etiket Al ({settings.starsPerSticker}⭐)
                      </Text>
                    </TouchableOpacity>
                  )}
                  {canEarnBigReward && (
                    <TouchableOpacity
                      onPress={() => handleAwardBigReward(member)}
                      activeOpacity={0.85}
                      style={{
                        flex: 1,
                        backgroundColor: '#FDE047',
                        borderRadius: 14,
                        paddingVertical: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexDirection: 'row',
                        gap: 5,
                      }}
                    >
                      <Trophy size={15} color="#78350F" />
                      <Text style={{ color: '#78350F', fontWeight: '900', fontSize: 13 }}>Ödülü Ver!</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          </LinearGradient>
        </View>

        {/* ─── PRIMARY ACTION PAIR ─── */}
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
          <TouchableOpacity
            onPress={() => openBehaviorModal(member, 'positive')}
            activeOpacity={0.85}
            style={{
              flex: 1.4,
              backgroundColor: '#10B981',
              borderRadius: 18,
              paddingVertical: 15,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              shadowColor: '#10B981',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.25,
              shadowRadius: 10,
              elevation: 4,
            }}
          >
            <Plus size={19} color="#fff" strokeWidth={3} />
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>Yıldız Ver</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => openBehaviorModal(member, 'negative')}
            activeOpacity={0.85}
            style={{
              flex: 1,
              backgroundColor: cardBg,
              borderRadius: 18,
              paddingVertical: 15,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              borderWidth: 1,
              borderColor: isDark ? 'rgba(244,63,94,0.28)' : 'rgba(244,63,94,0.2)',
            }}
          >
            <Minus size={18} color="#F43F5E" strokeWidth={2.8} />
            <Text style={{ color: '#F43F5E', fontWeight: '800', fontSize: 14.5 }}>Yıldız Al</Text>
          </TouchableOpacity>
        </View>

        {/* ─── QUICK 1-TAP BEHAVIORS ─── */}
        <View style={{ marginBottom: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 2 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: textMain, letterSpacing: -0.2 }}>
              Tek Dokunuşla Ekle
            </Text>
            <TouchableOpacity
              onPress={() => setShowManageBehaviors(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Edit3 size={13} color={accentPurple} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#A78BFA' : accentPurple }}>
                Düzenle
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 }}>
            {positivePresets.slice(0, 6).map((opt) => (
              <TouchableOpacity
                key={opt.id}
                onPress={() => handleQuickAddPositive(member, opt)}
                disabled={saving}
                activeOpacity={0.78}
                style={{
                  width: (width - 41) / 2,
                  backgroundColor: cardBg,
                  borderRadius: 18,
                  padding: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  borderWidth: 1,
                  borderColor: borderCol,
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 19 }}>{opt.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: textMain }} numberOfLines={1}>
                    {opt.title}
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#10B981', marginTop: 1 }}>
                    +{opt.stars} ⭐
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ─── CLEAN RECENT ACTIVITY CARD ─── */}
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 2 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: textMain, letterSpacing: -0.2 }}>
              Son Hareketler
            </Text>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: '/behavior-history',
                  params: { memberId: member.id, memberName: member.name },
                })
              }
              style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#A78BFA' : accentPurple }}>
                Tüm Geçmiş
              </Text>
              <ChevronRight size={14} color={isDark ? '#A78BFA' : accentPurple} />
            </TouchableOpacity>
          </View>

          <View
            style={{
              backgroundColor: cardBg,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: borderCol,
              overflow: 'hidden',
            }}
          >
            {memberRecords.length === 0 ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: textMuted, fontWeight: '600' }}>
                  Henüz kayıt yok — yukarıdan kolayca yıldız verebilirsiniz.
                </Text>
              </View>
            ) : (
              memberRecords.slice(0, 4).map((rec, i, arr) => (
                <View
                  key={rec.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 15,
                    paddingVertical: 12,
                    borderBottomWidth: i < arr.length - 1 ? StyleSheet.hairlineWidth : 0,
                    borderBottomColor: borderCol,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: rec.type === 'positive' ? '#10B981' : '#F43F5E',
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: textMain }} numberOfLines={1}>
                        {rec.title}
                      </Text>
                      <Text style={{ fontSize: 11, color: textMuted, fontWeight: '600', marginTop: 1 }}>
                        {formatRecordTime(rec.createdAt)}
                        {rec.note ? ` • ${rec.note}` : ''}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '900',
                      color: rec.type === 'positive' ? '#10B981' : '#F43F5E',
                      marginLeft: 10,
                    }}
                  >
                    {rec.type === 'positive' ? `+${rec.stars}` : `-${rec.stars}`} ⭐
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: canvasBg }}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ─── CALM MINIMAL TOP BAR ─── */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingBottom: 12,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: canvasBg,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: cardBg,
              borderWidth: 1,
              borderColor: borderCol,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ChevronLeft size={20} color={textMain} />
          </TouchableOpacity>
          <View>
            <Text style={{ fontSize: 19, fontWeight: '900', color: textMain, letterSpacing: -0.4 }}>
              Ödül Panosu
            </Text>
            <Text style={{ fontSize: 11.5, color: textMuted, fontWeight: '600' }}>
              {settings.starsPerSticker}⭐ = 1 {settings.stickerEmoji} • {settings.stickersPerBigReward}{' '}
              {settings.stickerEmoji} = {settings.bigRewardEmoji}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <TouchableOpacity
            onPress={() => router.push('/reward-market')}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 12,
              height: 38,
              borderRadius: 19,
              backgroundColor: isDark ? 'rgba(124,58,237,0.22)' : '#EDE9FE',
            }}
          >
            <ShoppingBag size={15} color={isDark ? '#C4B5FD' : accentPurple} />
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#EDE9FE' : accentPurple }}>Market</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/behavior-history')}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: cardBg,
              borderWidth: 1,
              borderColor: borderCol,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <History size={17} color={textMain} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowSettings(true)}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: cardBg,
              borderWidth: 1,
              borderColor: borderCol,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Settings size={17} color={textMain} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── FLOATING TOAST FEEDBACK ─── */}
      {toast && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: insets.top + 14,
            left: 20,
            right: 20,
            zIndex: 99,
            opacity: toastAnim,
            transform: [
              {
                translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }),
              },
            ],
          }}
        >
          <View
            style={{
              backgroundColor:
                toast.tone === 'gold' ? '#D97706' : toast.tone === 'negative' ? '#E11D48' : '#059669',
              borderRadius: 16,
              paddingVertical: 12,
              paddingHorizontal: 16,
              alignItems: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.24,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13.5, textAlign: 'center' }}>{toast.text}</Text>
          </View>
        </Animated.View>
      )}

      {childMembers.length === 0 ? (
        <View style={{ paddingHorizontal: 16 }}>
          <View
            style={{
              alignItems: 'center',
              paddingVertical: 56,
              paddingHorizontal: 28,
              backgroundColor: cardBg,
              borderRadius: 28,
              borderWidth: 1,
              borderColor: borderCol,
              marginTop: 12,
            }}
          >
            <Text style={{ fontSize: 52, marginBottom: 14 }}>🧒</Text>
            <Text style={{ fontSize: 18, fontWeight: '900', color: textMain, marginBottom: 6 }}>Henüz çocuk eklenmemiş</Text>
            <Text style={{ fontSize: 13.5, color: textMuted, textAlign: 'center', lineHeight: 20, marginBottom: 20 }}>
              Aile Profili sayfasından çocuklarınızı eklediğinizde ödül panoları burada görünecek.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/profile')}
              style={{ backgroundColor: accentPurple, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 14 }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Aile Üyelerine Git</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* ─── SLEEK SYNCED CHILD SWITCHER (shown when 2+ children) ─── */}
          {childMembers.length > 1 && (
            <View style={{ paddingBottom: 10 }}>
              <ScrollView
                ref={switcherRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 }}
              >
                {childMembers.map((m, idx) => {
                  const isSelected = activeChild?.id === m.id;
                  const p = HERO_PALETTES[idx % HERO_PALETTES.length];
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => selectChildAt(idx)}
                      activeOpacity={0.82}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 9,
                        paddingHorizontal: 13,
                        borderRadius: 20,
                        backgroundColor: cardBg,
                        borderWidth: isSelected ? 2 : 1,
                        borderColor: isSelected ? p[0] : borderCol,
                        shadowColor: isSelected ? p[0] : '#000',
                        shadowOffset: { width: 0, height: isSelected ? 4 : 2 },
                        shadowOpacity: isSelected ? 0.16 : 0.04,
                        shadowRadius: 8,
                        elevation: isSelected ? 4 : 1,
                      }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: isSelected ? `${p[0]}1F` : subtleBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 18 }}>{m.avatar || (m.role === 'Kız Çocuk' ? '👧' : '👦')}</Text>
                      </View>
                      <View>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: textMain }}>
                          {m.name.split(' ')[0]}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: isSelected ? p[0] : textMuted }}>
                          {m.starBalance ?? 0}⭐ • {m.stickerBalance ?? 0}
                          {settings.stickerEmoji}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Subtle Swipe Dots */}
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 6 }}>
                {childMembers.map((m, idx) => {
                  const active = activeChild?.id === m.id;
                  const p = HERO_PALETTES[idx % HERO_PALETTES.length];
                  return (
                    <View
                      key={m.id}
                      style={{
                        width: active ? 18 : 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: active ? p[0] : isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)',
                      }}
                    />
                  );
                })}
              </View>
            </View>
          )}

          {/* ─── SWIPEABLE HORIZONTAL PAGER ─── */}
          <FlatList
            ref={pagerRef}
            data={childMembers}
            horizontal
            pagingEnabled
            bounces={false}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            renderItem={renderChildPage}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            onMomentumScrollEnd={handlePagerMomentumEnd}
            onScrollToIndexFailed={() => {}}
          />
        </View>
      )}

      {/* ─── BEHAVIOR BOTTOM SHEET MODAL ─── */}
      <Modal visible={showBehaviorModal} transparent animationType="slide" onRequestClose={() => setShowBehaviorModal(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 6, 23, 0.55)' }}
        >
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowBehaviorModal(false)} />
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 30,
              borderTopRightRadius: 30,
              maxHeight: '86%',
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            }}
          >
            <View style={{ width: 38, height: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1', borderRadius: 2, alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ fontSize: 28 }}>{modalMember?.avatar || '⭐'}</Text>
                <View>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: textMain }}>
                    {modalMember?.name} • {modalMember?.starBalance ?? 0}⭐
                  </Text>
                  <Text style={{ fontSize: 12, color: textMuted, fontWeight: '600' }}>
                    Davranış seçin veya özel ekleyin
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowBehaviorModal(false)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={17} color={textMuted} />
              </TouchableOpacity>
            </View>

            {/* Clean Segmented Toggle */}
            <View style={{ marginHorizontal: 20, flexDirection: 'row', backgroundColor: subtleBg, borderRadius: 14, padding: 4, marginBottom: 16 }}>
              <TouchableOpacity
                onPress={() => setBehaviorType('positive')}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 11,
                  alignItems: 'center',
                  backgroundColor: behaviorType === 'positive' ? '#10B981' : 'transparent',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: behaviorType === 'positive' ? '#fff' : textMuted }}>
                  + Olumlu
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setBehaviorType('negative')}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 11,
                  alignItems: 'center',
                  backgroundColor: behaviorType === 'negative' ? '#F43F5E' : 'transparent',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: behaviorType === 'negative' ? '#fff' : textMuted }}>
                  - Olumsuz
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 18 }}>
                {activePresetBehaviors.map((b) => {
                  const isPos = behaviorType === 'positive';
                  return (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => handleAddBehavior(b.title, b.stars)}
                      disabled={saving}
                      activeOpacity={0.8}
                      style={{
                        width: (width - 48) / 2,
                        backgroundColor: subtleBg,
                        borderRadius: 16,
                        padding: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 9,
                        borderWidth: 1,
                        borderColor: borderCol,
                      }}
                    >
                      <Text style={{ fontSize: 21 }}>{b.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: textMain }} numberOfLines={2}>
                          {b.title}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '900', color: isPos ? '#10B981' : '#F43F5E', marginTop: 2 }}>
                          {isPos ? '+' : '-'}
                          {b.stars} ⭐
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ fontSize: 11, fontWeight: '800', color: textMuted, letterSpacing: 0.8, marginBottom: 8 }}>
                ÖZEL GİRİŞ
              </Text>
              <TextInput
                placeholder="Davranış yazın..."
                placeholderTextColor={textMuted}
                value={customTitle}
                onChangeText={setCustomTitle}
                style={{
                  backgroundColor: subtleBg,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  height: 46,
                  color: textMain,
                  fontSize: 14,
                  fontWeight: '600',
                  marginBottom: 10,
                }}
              />

              <View style={{ flexDirection: 'row', gap: 7, marginBottom: 10 }}>
                {QUICK_STAR_AMOUNTS.map((num) => {
                  const active = customStars === String(num);
                  return (
                    <TouchableOpacity
                      key={num}
                      onPress={() => setCustomStars(String(num))}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        borderRadius: 11,
                        alignItems: 'center',
                        backgroundColor: active ? accentPurple : subtleBg,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#fff' : textMain }}>
                        {behaviorType === 'positive' ? '+' : '-'}
                        {num}⭐
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  placeholder="Not (opsiyonel)"
                  placeholderTextColor={textMuted}
                  value={note}
                  onChangeText={setNote}
                  style={{
                    flex: 1,
                    backgroundColor: subtleBg,
                    borderRadius: 14,
                    paddingHorizontal: 14,
                    height: 46,
                    color: textMain,
                    fontSize: 13.5,
                  }}
                />
                <TouchableOpacity
                  onPress={() => {
                    if (!customTitle.trim()) return;
                    handleAddBehavior(customTitle.trim(), Math.max(1, Math.min(20, parseInt(customStars, 10) || 1)));
                  }}
                  disabled={saving || !customTitle.trim()}
                  style={{
                    backgroundColor: behaviorType === 'positive' ? '#10B981' : '#F43F5E',
                    borderRadius: 14,
                    paddingHorizontal: 20,
                    height: 46,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: customTitle.trim() ? 1 : 0.45,
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>Ekle</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── MANAGE PRESETS MODAL ─── */}
      <Modal visible={showManageBehaviors} animationType="slide" onRequestClose={() => setShowManageBehaviors(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={['top']}>
          <View style={{ flex: 1, paddingHorizontal: 18, paddingTop: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <View>
                <Text style={{ fontSize: 19, fontWeight: '900', color: textMain }}>Hazır Davranışlar</Text>
                <Text style={{ fontSize: 12, color: textMuted, marginTop: 1 }}>Listeyi düzenleyin veya sıralayın</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowManageBehaviors(false)}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: cardBg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: borderCol }}
              >
                <X size={18} color={textMain} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              {/* Add/Edit Card */}
              <View style={{ backgroundColor: cardBg, borderRadius: 22, padding: 14, marginBottom: 18, borderWidth: 1, borderColor: borderCol }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: isDark ? '#A78BFA' : accentPurple }}>
                    {editingPresetId ? 'DAVRANIŞI GÜNCELLE' : 'YENİ EKLE'}
                  </Text>
                  {editingPresetId && (
                    <TouchableOpacity onPress={handleCancelEditPreset}>
                      <Text style={{ fontSize: 12, color: '#F43F5E', fontWeight: '800' }}>İptal</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <View style={{ flexDirection: 'row', backgroundColor: subtleBg, borderRadius: 12, padding: 3, marginBottom: 10 }}>
                  <TouchableOpacity
                    onPress={() => setNewPresetType('positive')}
                    style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: newPresetType === 'positive' ? '#10B981' : 'transparent' }}
                  >
                    <Text style={{ color: newPresetType === 'positive' ? '#fff' : textMuted, fontWeight: '800', fontSize: 12.5 }}>+ Olumlu</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setNewPresetType('negative')}
                    style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: newPresetType === 'negative' ? '#F43F5E' : 'transparent' }}
                  >
                    <Text style={{ color: newPresetType === 'negative' ? '#fff' : textMuted, fontWeight: '800', fontSize: 12.5 }}>- Olumsuz</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TouchableOpacity
                    onPress={() => setShowPresetIconPicker((v) => !v)}
                    activeOpacity={0.8}
                    style={{
                      width: 46,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: showPresetIconPicker ? `${accentPurple}22` : subtleBg,
                      borderWidth: 1,
                      borderColor: showPresetIconPicker ? accentPurple : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 22 }}>{newPresetEmoji}</Text>
                  </TouchableOpacity>
                  <TextInput
                    placeholder="Başlık (örn: Kitap okuma)"
                    placeholderTextColor={textMuted}
                    value={newPresetTitle}
                    onChangeText={setNewPresetTitle}
                    style={{ flex: 1, backgroundColor: subtleBg, borderRadius: 12, paddingHorizontal: 12, height: 44, color: textMain, fontSize: 14, fontWeight: '600' }}
                  />
                  <TextInput
                    value={newPresetStars}
                    onChangeText={setNewPresetStars}
                    keyboardType="number-pad"
                    placeholder="⭐"
                    style={{ width: 54, backgroundColor: subtleBg, borderRadius: 12, height: 44, color: textMain, fontSize: 15, fontWeight: '800', textAlign: 'center' }}
                  />
                </View>

                {showPresetIconPicker ? (
                  <View style={{ marginBottom: 12, paddingTop: 4 }}>
                    <SymbolPickerGrid
                      selected={newPresetEmoji}
                      onSelect={(sym) => {
                        setNewPresetEmoji(sym);
                        setShowPresetIconPicker(false);
                      }}
                      initialCategory="habits"
                      isDark={isDark}
                      accentColor={accentPurple}
                      subtleBg={subtleBg}
                      textMain={textMain}
                      textMuted={textMuted}
                      maxHeight={210}
                    />
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => setShowPresetIconPicker(true)}
                    style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: subtleBg, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 11 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: textMuted }}>Simgeyi değiştirmek için dokun ({ALL_SYMBOLS.length}+ simge)</Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: accentPurple }}>Değiştir →</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={handleAddNewPreset}
                  disabled={!newPresetTitle.trim()}
                  style={{
                    backgroundColor: accentPurple,
                    borderRadius: 13,
                    height: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: newPresetTitle.trim() ? 1 : 0.45,
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>
                    {editingPresetId ? 'Kaydet' : 'Listeye Ekle'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Filter Tab + Reset */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', backgroundColor: cardBg, borderRadius: 12, padding: 3, borderWidth: 1, borderColor: borderCol }}>
                  <TouchableOpacity
                    onPress={() => setManageTab('positive')}
                    style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 9, backgroundColor: manageTab === 'positive' ? '#10B981' : 'transparent' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: manageTab === 'positive' ? '#fff' : textMuted }}>Olumlu</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setManageTab('negative')}
                    style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 9, backgroundColor: manageTab === 'negative' ? '#F43F5E' : 'transparent' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: manageTab === 'negative' ? '#fff' : textMuted }}>Olumsuz</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={handleResetPresetsToDefault} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <RotateCcw size={13} color="#F43F5E" />
                  <Text style={{ fontSize: 12, color: '#F43F5E', fontWeight: '700' }}>Sıfırla</Text>
                </TouchableOpacity>
              </View>

              <View style={{ backgroundColor: cardBg, borderRadius: 20, borderWidth: 1, borderColor: borderCol, overflow: 'hidden', marginBottom: 32 }}>
                {manageFilteredPresets.map((b, i) => (
                  <View
                    key={b.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      borderBottomWidth: i < manageFilteredPresets.length - 1 ? StyleSheet.hairlineWidth : 0,
                      borderBottomColor: borderCol,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <View>
                        <TouchableOpacity onPress={() => handleReorderPreset(b.id, 'up')} style={{ padding: 2 }}>
                          <ArrowUp size={13} color={textMuted} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleReorderPreset(b.id, 'down')} style={{ padding: 2 }}>
                          <ArrowDown size={13} color={textMuted} />
                        </TouchableOpacity>
                      </View>
                      <Text style={{ fontSize: 20 }}>{b.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: textMain }}>{b.title}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: b.type === 'positive' ? '#10B981' : '#F43F5E' }}>
                          {b.type === 'positive' ? '+' : '-'}
                          {b.stars} ⭐
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <TouchableOpacity onPress={() => handleEditPreset(b)} style={{ padding: 7 }}>
                        <Edit3 size={16} color={accentPurple} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeletePreset(b.id, b.title)} style={{ padding: 7 }}>
                        <Trash2 size={16} color="#F43F5E" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ─── CLEAN SETTINGS SHEET ─── */}
      <Modal visible={showSettings} transparent animationType="slide" onRequestClose={() => setShowSettings(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.55)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowSettings(false)} />
          <View style={{ backgroundColor: cardBg, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, paddingBottom: Math.max(insets.bottom, 20) + 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <Text style={{ fontSize: 18, fontWeight: '900', color: textMain }}>Ödül Sistemi Ayarları</Text>
              <TouchableOpacity onPress={() => setShowSettings(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}>
                <X size={17} color={textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Kaç yıldız = 1 etiket</Text>
                <TextInput
                  value={editStarsPerSticker}
                  onChangeText={setEditStarsPerSticker}
                  keyboardType="number-pad"
                  style={{ backgroundColor: subtleBg, borderRadius: 14, height: 46, color: textMain, fontSize: 17, fontWeight: '800', textAlign: 'center' }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Etiket simgesi (dokun)</Text>
                <TouchableOpacity
                  onPress={() => setSettingsIconField((f) => (f === 'sticker' ? null : 'sticker'))}
                  style={{
                    backgroundColor: settingsIconField === 'sticker' ? `${accentPurple}22` : subtleBg,
                    borderRadius: 14,
                    height: 46,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: settingsIconField === 'sticker' ? accentPurple : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 24 }}>{editStickerEmoji}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Büyük ödül etiketi</Text>
                <TextInput
                  value={editStickersPerBigReward}
                  onChangeText={setEditStickersPerBigReward}
                  keyboardType="number-pad"
                  style={{ backgroundColor: subtleBg, borderRadius: 14, height: 46, color: textMain, fontSize: 17, fontWeight: '800', textAlign: 'center' }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Ödül simgesi (dokun)</Text>
                <TouchableOpacity
                  onPress={() => setSettingsIconField((f) => (f === 'bigReward' ? null : 'bigReward'))}
                  style={{
                    backgroundColor: settingsIconField === 'bigReward' ? `${accentPurple}22` : subtleBg,
                    borderRadius: 14,
                    height: 46,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: settingsIconField === 'bigReward' ? accentPurple : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 24 }}>{editBigRewardEmoji}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {settingsIconField && (
              <View style={{ marginBottom: 14 }}>
                <SymbolPickerGrid
                  selected={settingsIconField === 'sticker' ? editStickerEmoji : editBigRewardEmoji}
                  onSelect={(sym) => {
                    if (settingsIconField === 'sticker') setEditStickerEmoji(sym);
                    else setEditBigRewardEmoji(sym);
                    setSettingsIconField(null);
                  }}
                  initialCategory={settingsIconField === 'sticker' ? 'stars' : 'rewards'}
                  isDark={isDark}
                  accentColor={accentPurple}
                  subtleBg={subtleBg}
                  textMain={textMain}
                  textMuted={textMuted}
                  maxHeight={185}
                />
              </View>
            )}

            <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Varsayılan büyük ödül</Text>
            <TextInput
              value={editBigRewardTitle}
              onChangeText={setEditBigRewardTitle}
              placeholder="örn: Sinema Gecesi, Bisiklet"
              placeholderTextColor={textMuted}
              style={{ backgroundColor: subtleBg, borderRadius: 14, paddingHorizontal: 14, height: 46, color: textMain, fontSize: 14.5, fontWeight: '700', marginBottom: 16 }}
            />

            <TouchableOpacity
              onPress={() => {
                setShowSettings(false);
                setShowManageBehaviors(true);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: subtleBg,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                marginBottom: 16,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Sparkles size={16} color={accentPurple} />
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: textMain }}>Hazır Davranış Listelerini Düzenle</Text>
              </View>
              <ChevronRight size={16} color={textMuted} />
            </TouchableOpacity>

            <TouchableOpacity onPress={handleSaveSettings} style={{ height: 50, backgroundColor: accentPurple, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>Kaydet</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── MEMBER PERSONAL GOAL MODAL ─── */}
      <Modal visible={showMemberTargetModal} transparent animationType="slide" onRequestClose={() => setShowMemberTargetModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.55)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowMemberTargetModal(false)} />
          <View style={{ backgroundColor: cardBg, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, paddingBottom: Math.max(insets.bottom, 20) + 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '900', color: textMain }}>Kişisel Ödül Hedefi</Text>
                <Text style={{ fontSize: 12, color: textMuted, marginTop: 2 }}>{targetMember?.name} için hedef belirleyin</Text>
              </View>
              <TouchableOpacity onPress={() => setShowMemberTargetModal(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}>
                <X size={17} color={textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 6 }}>Ödül adı</Text>
            <TextInput
              value={targetTitle}
              onChangeText={setTargetTitle}
              placeholder="örn: Bisiklet, Paten, Sinema"
              placeholderTextColor={textMuted}
              style={{ backgroundColor: subtleBg, borderRadius: 14, paddingHorizontal: 14, height: 46, color: textMain, fontSize: 14.5, fontWeight: '700', marginBottom: 12 }}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Simge (dokun)</Text>
                <TouchableOpacity
                  onPress={() => setShowTargetIconPicker((v) => !v)}
                  style={{
                    backgroundColor: showTargetIconPicker ? `${accentPurple}22` : subtleBg,
                    borderRadius: 14,
                    height: 46,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: showTargetIconPicker ? accentPurple : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 25 }}>{targetEmoji}</Text>
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 5 }}>Gereken etiket</Text>
                <TextInput
                  value={targetStickers}
                  onChangeText={setTargetStickers}
                  keyboardType="number-pad"
                  style={{ backgroundColor: subtleBg, borderRadius: 14, height: 46, color: textMain, fontSize: 17, fontWeight: '800', textAlign: 'center' }}
                />
              </View>
            </View>

            {showTargetIconPicker && (
              <View style={{ marginBottom: 16 }}>
                <SymbolPickerGrid
                  selected={targetEmoji}
                  onSelect={(sym) => {
                    setTargetEmoji(sym);
                    setShowTargetIconPicker(false);
                  }}
                  initialCategory="rewards"
                  isDark={isDark}
                  accentColor={accentPurple}
                  subtleBg={subtleBg}
                  textMain={textMain}
                  textMuted={textMuted}
                  maxHeight={200}
                />
              </View>
            )}

            <TouchableOpacity onPress={handleSaveMemberTarget} style={{ height: 50, backgroundColor: accentPurple, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>Hedefi Kaydet</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── MAIN SCREEN INSTANT SYMBOL PICKER MODAL ─── */}
      <Modal visible={iconPickerTarget !== null} transparent animationType="slide" onRequestClose={() => setIconPickerTarget(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.55)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIconPickerTarget(null)} />
          <View style={{ backgroundColor: cardBg, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 20, paddingBottom: Math.max(insets.bottom, 18) + 12, maxHeight: '80%' }}>
            <View style={{ width: 38, height: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1', borderRadius: 2, alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '900', color: textMain }}>
                  {iconPickerTarget?.kind === 'avatar' ? 'Profil Simgesi Seç' : 'Etiket Simgesi Seç'}
                </Text>
                <Text style={{ fontSize: 12, color: textMuted, marginTop: 1 }}>
                  {iconPickerTarget?.kind === 'avatar'
                    ? `${iconPickerTarget.member.name} için ${ALL_SYMBOLS.length}+ simge`
                    : `Koleksiyon etiketi için ${ALL_SYMBOLS.length}+ simge`}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIconPickerTarget(null)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={17} color={textMuted} />
              </TouchableOpacity>
            </View>

            <SymbolPickerGrid
              selected={
                iconPickerTarget?.kind === 'avatar'
                  ? iconPickerTarget.member.avatar || ''
                  : settings.stickerEmoji
              }
              onSelect={handleSelectMainSymbol}
              initialCategory={iconPickerTarget?.kind === 'avatar' ? 'kids' : 'stars'}
              isDark={isDark}
              accentColor={accentPurple}
              subtleBg={subtleBg}
              textMain={textMain}
              textMuted={textMuted}
              maxHeight={290}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── REMOVE / UNDO STICKER MODAL ─── */}
      <Modal visible={showRemoveStickerModal} transparent animationType="slide" onRequestClose={() => setShowRemoveStickerModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.55)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowRemoveStickerModal(false)} />
          <View style={{ backgroundColor: cardBg, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, paddingBottom: Math.max(insets.bottom, 20) + 12 }}>
            <View style={{ width: 38, height: 4, backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1', borderRadius: 2, alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '900', color: textMain }}>Etiket Geri Al</Text>
                <Text style={{ fontSize: 12, color: textMuted, marginTop: 2 }}>
                  {removingStickerMember?.name} • Mevcut: {removingStickerMember?.stickerBalance ?? 0} {settings.stickerEmoji}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowRemoveStickerModal(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: subtleBg, alignItems: 'center', justifyContent: 'center' }}>
                <X size={17} color={textMuted} />
              </TouchableOpacity>
            </View>

            {/* Count stepper */}
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 6 }}>Geri Alınacak Adet</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 }}>
              <TouchableOpacity
                onPress={() => setRemoveStickerCount((c) => Math.max(1, c - 1))}
                disabled={removeStickerCount <= 1}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 13,
                  backgroundColor: subtleBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: removeStickerCount <= 1 ? 0.45 : 1,
                }}
              >
                <Minus size={18} color={textMain} />
              </TouchableOpacity>
              <Text style={{ fontSize: 22, fontWeight: '900', color: textMain, minWidth: 32, textAlign: 'center' }}>
                {removeStickerCount}
              </Text>
              <TouchableOpacity
                onPress={() => setRemoveStickerCount((c) => Math.min(removingStickerMember?.stickerBalance ?? 1, c + 1))}
                disabled={removeStickerCount >= (removingStickerMember?.stickerBalance ?? 1)}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 13,
                  backgroundColor: subtleBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: removeStickerCount >= (removingStickerMember?.stickerBalance ?? 1) ? 0.45 : 1,
                }}
              >
                <Plus size={18} color={textMain} />
              </TouchableOpacity>
            </View>

            {/* Mode choices */}
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted, marginBottom: 6 }}>Geri Alma Şekli</Text>
            <View style={{ gap: 8, marginBottom: 14 }}>
              <TouchableOpacity
                onPress={() => setRefundStarsOnRemove(false)}
                activeOpacity={0.8}
                style={{
                  padding: 13,
                  borderRadius: 14,
                  backgroundColor: !refundStarsOnRemove ? (isDark ? 'rgba(244,63,94,0.16)' : '#FFF1F2') : subtleBg,
                  borderWidth: 1.5,
                  borderColor: !refundStarsOnRemove ? '#F43F5E' : 'transparent',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: textMain }}>Sadece Etiketi Geri Al</Text>
                <Text style={{ fontSize: 11.5, color: textMuted, marginTop: 2 }}>
                  Yıldız bakiyesi değişmeden {removeStickerCount} etiket düşülür.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setRefundStarsOnRemove(true)}
                activeOpacity={0.8}
                style={{
                  padding: 13,
                  borderRadius: 14,
                  backgroundColor: refundStarsOnRemove ? (isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB') : subtleBg,
                  borderWidth: 1.5,
                  borderColor: refundStarsOnRemove ? '#F59E0B' : 'transparent',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: textMain }}>
                  Etiketi Geri Al & +{removeStickerCount * (Number(settings.starsPerSticker) || 10)} ⭐ İade Et
                </Text>
                <Text style={{ fontSize: 11.5, color: textMuted, marginTop: 2 }}>
                  Yıldız harcanarak alınan etiketi iptal edip yıldızları geri yükler.
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              placeholder="Not (opsiyonel)"
              placeholderTextColor={textMuted}
              value={removeStickerNote}
              onChangeText={setRemoveStickerNote}
              style={{
                backgroundColor: subtleBg,
                borderRadius: 14,
                paddingHorizontal: 14,
                height: 44,
                color: textMain,
                fontSize: 13.5,
                marginBottom: 16,
              }}
            />

            <TouchableOpacity
              onPress={handleConfirmRemoveSticker}
              disabled={saving}
              style={{
                height: 50,
                backgroundColor: '#F43F5E',
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 8,
                opacity: saving ? 0.6 : 1,
              }}
            >
              <RotateCcw size={16} color="#fff" strokeWidth={2.5} />
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>Etiketi Geri Al</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
