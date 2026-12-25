import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronRight,
  Clock,
  History,
  Minus,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { cardShadow, useAppTheme } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import {
  BehaviorOption,
  BehaviorRecord,
  DEFAULT_NEGATIVE_BEHAVIORS,
  DEFAULT_POSITIVE_BEHAVIORS,
  DEFAULT_REWARD_SETTINGS,
  DEFAULT_STICKER_SHOP_CATALOG,
  EarnedSticker,
  FamilyMember,
  FamilyRewardSettings,
  LEVEL_THRESHOLDS,
  ShopSticker,
  getLevelInfo,
  getShopStickerPrice,
} from '../lib/data';
import {
  addBehaviorRecord,
  addOrUpdateBehaviorOption,
  addOrUpdateCustomShopSticker,
  awardBigReward,
  awardSticker,
  deleteBehaviorOption,
  deleteCustomShopSticker,
  onBehaviorRecordsUpdate,
  onRewardSettingsUpdate,
  removeSticker,
  saveFamilyRewardSettings,
  saveMemberRewardTarget,
  updateFamilyMemberInFamily,
} from '../lib/dataService';
import { printOrShareRewardChart } from '../lib/printRewardChart';

/* ─────────────────────────── Sabitler & paletler ─────────────────────────── */

const AMBER = '#f59e0b';
const INDIGO = '#4f46e5';
const GOLD_STOPS: [string, string] = ['#fcd34d', '#f59e0b'];
const GOLD_INK = '#3b1503';
const INDIGO_STOPS: [string, string] = ['#4f46e5', '#7c3aed'];
const EMERALD_STOPS: [string, string] = ['#059669', '#047857'];
const ROSE_STOPS: [string, string] = ['#f43f5e', '#be123c'];
const HERO_STOPS: [string, string, string] = ['#0d1024', '#171533', '#221a45'];

const QUICK_STAR_AMOUNTS = [1, 2, 3, 5, 10];

const SYMBOL_CATEGORIES: { key: string; label: string; icons: string[] }[] = [
  {
    key: 'kids',
    label: 'Çocuk & Kahraman',
    icons: [
      '👧', '👦', '👶', '🧒', '🦸‍♂️', '🦸‍♀️', '🧚‍♀️', '🧜‍♀️', '🧙‍♂️', '🤴',
      '👸', '🥷', '🧑‍🚀', '🕵️‍♂️', '🧑‍🎨', '🧑‍🔬', '🧑‍🍳', '🤠', '🥳', '😎',
    ],
  },
  {
    key: 'animals',
    label: 'Hayvanlar',
    icons: [
      '🦁', '🐯', '🐼', '🐨', '🦊', '🐰', '🐶', '🐱', '🦄', '🐸',
      '🐵', '🐥', '🐧', '🦉', '🦋', '🐝', '🐞', '🐢', '🐬', '🐳',
      '🦕', '🦖', '🐘', '🦒',
    ],
  },
  {
    key: 'stars',
    label: 'Yıldız & Başarı',
    icons: [
      '⭐', '🌟', '✨', '💫', '🏆', '🥇', '🎖️', '👑', '💎', '🔥',
      '⚡', '🎯', '🚀', '🌈', '☀️', '🍀', '🎉', '🎊', '🎈', '🪄',
    ],
  },
  {
    key: 'rewards',
    label: 'Ödül & Oyun',
    icons: [
      '🎁', '🎮', '🕹️', '🚲', '🛴', '🛹', '🎢', '🎡', '🎬', '🎟️',
      '🎧', '📱', '⌚', '🧩', '🎲', '🧸', '🪁', '🚗', '🚂', '✈️',
    ],
  },
  {
    key: 'habits',
    label: 'Okul & Alışkanlık',
    icons: [
      '📚', '📖', '✏️', '🎨', '🎭', '🎵', '🎹', '🎸', '⚽', '🏀',
      '🏊', '🥋', '🦷', '🧼', '🛏️', '🧹', '🧺', '🤲', '🕰️', '💡',
    ],
  },
  {
    key: 'treats',
    label: 'İkram & Meyve',
    icons: [
      '🍦', '🍩', '🍪', '🧁', '🍰', '🍫', '🍓', '🍉', '🍎', '🍌',
      '🍕', '🍔', '🍟', '🍿', '🧃', '🥛',
    ],
  },
];

const ALL_SYMBOLS = SYMBOL_CATEGORIES.flatMap((c) => c.icons);

const SHOP_CATEGORIES: { id: 'all' | ShopSticker['category']; label: string; emoji: string }[] = [
  { id: 'all', label: 'Tümü', emoji: '✨' },
  { id: 'islamic', label: 'İslami', emoji: '🕌' },
  { id: 'animals', label: 'Hayvanlar', emoji: '🦁' },
  { id: 'space', label: 'Uzay', emoji: '🚀' },
  { id: 'heroes', label: 'Kahraman', emoji: '🏆' },
  { id: 'games', label: 'Oyun', emoji: '🎮' },
  { id: 'treats', label: 'Tatlı', emoji: '🍦' },
  { id: 'custom', label: 'Özel', emoji: '🎨' },
];

type ChildPalette = {
  base: string;
  bright: string;
  deep: string;
  softLight: string;
  softDark: string;
  borderLight: string;
  borderDark: string;
  glow: string;
  gradient: [string, string, string];
};

/** Her çocuğa döngüsel kimlik rengi veren paletler */
const CHILD_PALETTES: ChildPalette[] = [
  {
    base: '#4f46e5',
    bright: '#a5b4fc',
    deep: '#7c3aed',
    softLight: '#EEF2FF',
    softDark: 'rgba(129,140,248,0.16)',
    borderLight: '#C7D2FE',
    borderDark: 'rgba(129,140,248,0.32)',
    glow: 'rgba(129,140,248,0.32)',
    gradient: ['#4338ca', '#6d28d9', '#9333ea'],
  },
  {
    base: '#0f766e',
    bright: '#5eead4',
    deep: '#0d9488',
    softLight: '#CCFBF1',
    softDark: 'rgba(45,212,191,0.14)',
    borderLight: '#99F6E4',
    borderDark: 'rgba(45,212,191,0.30)',
    glow: 'rgba(94,234,212,0.28)',
    gradient: ['#0f766e', '#0d9488', '#0e7490'],
  },
  {
    base: '#b45309',
    bright: '#fcd34d',
    deep: '#d97706',
    softLight: '#FEF3C7',
    softDark: 'rgba(251,191,36,0.14)',
    borderLight: '#FDE68A',
    borderDark: 'rgba(251,191,36,0.30)',
    glow: 'rgba(252,211,77,0.26)',
    gradient: ['#b45309', '#d97706', '#ea580c'],
  },
  {
    base: '#be185d',
    bright: '#f9a8d4',
    deep: '#db2777',
    softLight: '#FCE7F3',
    softDark: 'rgba(244,114,182,0.14)',
    borderLight: '#FBCFE8',
    borderDark: 'rgba(244,114,182,0.30)',
    glow: 'rgba(249,168,212,0.26)',
    gradient: ['#9d174d', '#be185d', '#db2777'],
  },
  {
    base: '#6d28d9',
    bright: '#c4b5fd',
    deep: '#8b5cf6',
    softLight: '#EDE9FE',
    softDark: 'rgba(167,139,250,0.16)',
    borderLight: '#DDD6FE',
    borderDark: 'rgba(167,139,250,0.30)',
    glow: 'rgba(196,181,253,0.26)',
    gradient: ['#5b21b6', '#6d28d9', '#7c3aed'],
  },
  {
    base: '#047857',
    bright: '#6ee7b7',
    deep: '#10b981',
    softLight: '#D1FAE5',
    softDark: 'rgba(52,211,153,0.14)',
    borderLight: '#A7F3D0',
    borderDark: 'rgba(52,211,153,0.30)',
    glow: 'rgba(110,231,183,0.26)',
    gradient: ['#065f46', '#047857', '#059669'],
  },
];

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

/* ─────────────────────────── GradientAction ─────────────────────────── */

function GradientAction({
  label,
  onPress,
  colors = INDIGO_STOPS,
  textColor = '#ffffff',
  icon,
  loading = false,
  disabled = false,
  height = 52,
  radius = 16,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  colors?: [string, string];
  textColor?: string;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const isDisabled = disabled || loading;
  const solid = colors[1];
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[
        {
          height,
          borderRadius: radius,
          backgroundColor: solid,
          opacity: isDisabled ? 0.5 : 1,
          shadowColor: solid,
          shadowOffset: { width: 0, height: 7 },
          shadowOpacity: 0.26,
          shadowRadius: 14,
          elevation: 5,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.actionInner, { borderRadius: radius }]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={textColor} />
        ) : icon ? (
          icon
        ) : null}
        <Text
          numberOfLines={1}
          style={{
            color: textColor,
            fontSize: 14.5,
            fontWeight: '900',
            letterSpacing: -0.2,
          }}
        >
          {label}
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

/* ─────────────────────────── ProgressRail ─────────────────────────── */

function ProgressRail({
  value,
  max,
  tint,
  track,
  height = 7,
}: {
  value: number;
  max: number;
  tint: string;
  track: string;
  height?: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.min(1, max > 0 ? value / max : 0),
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, max, anim]);

  const widthInterp = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={{
        height,
        backgroundColor: track,
        borderRadius: 99,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          height: '100%',
          width: widthInterp,
          backgroundColor: tint,
          borderRadius: 99,
        }}
      />
    </View>
  );
}

/* ─────────────────────────── StickerDots ─────────────────────────── */

function StickerDots({
  count,
  max,
  collection,
  fallbackEmoji = '🌟',
}: {
  count: number;
  max: number;
  collection?: EarnedSticker[];
  fallbackEmoji?: string;
}) {
  const { isDark } = useAppTheme();
  const displayMax = Math.min(Math.max(max, count, 1), 20);

  return (
    <View style={styles.stickerDotsRow}>
      {Array.from({ length: displayMax }).map((_, i) => {
        const filled = i < count;
        const itemEmoji = filled ? collection?.[i]?.emoji || fallbackEmoji : null;
        return (
          <View
            key={i}
            style={[
              styles.stickerDot,
              {
                backgroundColor: filled
                  ? isDark
                    ? 'rgba(245,158,11,0.16)'
                    : '#FFFBEB'
                  : isDark
                    ? 'rgba(255,255,255,0.04)'
                    : '#F8FAFC',
                borderColor: filled
                  ? isDark
                    ? 'rgba(245,158,11,0.34)'
                    : '#FDE68A'
                  : isDark
                    ? 'rgba(255,255,255,0.10)'
                    : '#E2E8F0',
              },
            ]}
          >
            {filled ? (
              <Text style={{ fontSize: 16 }}>{itemEmoji}</Text>
            ) : (
              <Text
                style={[
                  styles.stickerDotNum,
                  { color: isDark ? 'rgba(255,255,255,0.35)' : '#94A3B8' },
                ]}
              >
                {i + 1}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

/* ─────────────────────────── SheetHead ─────────────────────────── */

function SheetHead({
  title,
  subtitle,
  onClose,
  icon,
  iconBg,
  iconBorder,
  extra,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  icon?: React.ReactNode;
  iconBg?: string;
  iconBorder?: string;
  extra?: React.ReactNode;
}) {
  const { theme, isDark } = useAppTheme();
  return (
    <View style={styles.sheetHead}>
      {icon ? (
        <View
          style={[
            styles.sheetHeadIcon,
            {
              backgroundColor: iconBg || (isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7'),
              borderColor: iconBorder || (isDark ? 'rgba(245,158,11,0.32)' : '#FDE68A'),
            },
          ]}
        >
          {icon}
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.sheetHeadTitle, { color: theme.textPrimary }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={2}
            style={[styles.sheetHeadSub, { color: theme.textMuted }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {extra}
      <TouchableOpacity
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Kapat"
        style={[
          styles.sheetClose,
          { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle },
        ]}
      >
        <X size={17} color={theme.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

/* ─────────────────────────── SymbolPickerGrid ─────────────────────────── */

function SymbolPickerGrid({
  selected,
  onSelect,
  initialCategory = 'all',
  accentColor,
  maxHeight = 250,
}: {
  selected: string;
  onSelect: (sym: string) => void;
  initialCategory?: string;
  accentColor?: string;
  maxHeight?: number;
}) {
  const { theme, isDark } = useAppTheme();
  const [cat, setCat] = useState(initialCategory);
  const [customVal, setCustomVal] = useState('');
  const accent = accentColor || (isDark ? '#a5b4fc' : INDIGO);

  const visibleIcons = useMemo(() => {
    if (cat === 'all') return ALL_SYMBOLS;
    return SYMBOL_CATEGORIES.find((c) => c.key === cat)?.icons || ALL_SYMBOLS;
  }, [cat]);

  const categories = [
    { key: 'all', label: `Tümü (${ALL_SYMBOLS.length})` },
    ...SYMBOL_CATEGORIES.map((c) => ({ key: c.key, label: `${c.icons[0]} ${c.label}` })),
  ];

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.symbolCatRail}
      >
        {categories.map((c) => {
          const active = cat === c.key;
          return (
            <TouchableOpacity
              key={c.key}
              onPress={() => setCat(c.key)}
              activeOpacity={0.8}
              style={[
                styles.symbolCatPill,
                {
                  backgroundColor: active
                    ? accent
                    : isDark
                      ? 'rgba(255,255,255,0.05)'
                      : theme.cardSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.symbolCatText,
                  { color: active ? (isDark ? '#1e1b4b' : '#ffffff') : theme.textSecondary },
                ]}
              >
                {c.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView style={{ maxHeight }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
        <View style={styles.symbolGrid}>
          {visibleIcons.map((em, idx) => {
            const active = selected === em;
            return (
              <TouchableOpacity
                key={`${em}_${idx}`}
                onPress={() => onSelect(em)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`${em} simgesi`}
                style={[
                  styles.symbolCell,
                  {
                    backgroundColor: active
                      ? isDark
                        ? 'rgba(129,140,248,0.22)'
                        : '#EEF2FF'
                      : isDark
                        ? 'rgba(255,255,255,0.04)'
                        : theme.inputBg,
                    borderColor: active ? accent : theme.inputBorder,
                  },
                ]}
              >
                <Text style={{ fontSize: 21 }}>{em}</Text>
                {active ? (
                  <View
                    style={[
                      styles.symbolCheck,
                      { backgroundColor: accent, borderColor: theme.card },
                    ]}
                  >
                    <Check size={9} color={isDark ? '#1e1b4b' : '#ffffff'} strokeWidth={3.4} />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.symbolCustomRow}>
        <TextInput
          placeholder="Veya klavyeden farklı emoji yaz..."
          placeholderTextColor={theme.textMuted}
          value={customVal}
          onChangeText={setCustomVal}
          style={[
            styles.input,
            styles.symbolInput,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.inputBorder,
              color: theme.textPrimary,
            },
          ]}
        />
        <TouchableOpacity
          onPress={() => {
            const trimmed = customVal.trim();
            if (!trimmed) return;
            onSelect(trimmed);
            setCustomVal('');
          }}
          disabled={!customVal.trim()}
          accessibilityRole="button"
          accessibilityLabel="Özel simgeyi kullan"
          style={[
            styles.symbolCustomBtn,
            { backgroundColor: accent, opacity: customVal.trim() ? 1 : 0.45 },
          ]}
        >
          <Text style={[styles.symbolCustomBtnText, { color: isDark ? '#1e1b4b' : '#ffffff' }]}>
            Kullan
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function RewardsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { theme, isDark } = useAppTheme();
  const { familyId, familyMembers, user } = useAuth();

  const [behaviorRecords, setBehaviorRecords] = useState<BehaviorRecord[]>([]);
  const [settings, setSettings] = useState<FamilyRewardSettings>({
    familyId: familyId || '',
    ...DEFAULT_REWARD_SETTINGS,
  });

  // Seçili çocuk ve yatay kaydırma sayfalayıcısı
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const pagerRef = useRef<FlatList<FamilyMember>>(null);
  const switcherRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Ana ekrandaki anlık simge seçici (avatar veya etiket)
  const [iconPickerTarget, setIconPickerTarget] = useState<
    | { kind: 'avatar'; member: FamilyMember }
    | { kind: 'stickerInstant' }
    | null
  >(null);

  // Modalların içindeki satır içi simge seçicileri
  const [showPresetIconPicker, setShowPresetIconPicker] = useState(false);
  const [settingsIconField, setSettingsIconField] = useState<'sticker' | 'bigReward' | null>(null);
  const [showTargetIconPicker, setShowTargetIconPicker] = useState(false);

  // Yüzen geri bildirim bildirimi
  const [toast, setToast] = useState<{
    text: string;
    tone: 'positive' | 'negative' | 'gold';
  } | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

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

  // Davranış modalı
  const [showBehaviorModal, setShowBehaviorModal] = useState(false);
  const [modalMember, setModalMember] = useState<FamilyMember | null>(null);
  const [behaviorType, setBehaviorType] = useState<'positive' | 'negative'>('positive');
  const [customTitle, setCustomTitle] = useState('');
  const [customStars, setCustomStars] = useState('2');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Ayarlar modalı
  const [showSettings, setShowSettings] = useState(false);
  const [editStarsPerSticker, setEditStarsPerSticker] = useState('20');
  const [editStickersPerBigReward, setEditStickersPerBigReward] = useState('10');
  const [editBigRewardTitle, setEditBigRewardTitle] = useState(
    DEFAULT_REWARD_SETTINGS.bigRewardTitle
  );
  const [editBigRewardEmoji, setEditBigRewardEmoji] = useState('🎁');
  const [editStickerEmoji, setEditStickerEmoji] = useState('🌟');

  // Hazır davranış yönetimi modalı
  const [showManageBehaviors, setShowManageBehaviors] = useState(false);
  const [manageTab, setManageTab] = useState<'positive' | 'negative'>('positive');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [newPresetTitle, setNewPresetTitle] = useState('');
  const [newPresetEmoji, setNewPresetEmoji] = useState('⭐');
  const [newPresetStars, setNewPresetStars] = useState('2');
  const [newPresetType, setNewPresetType] = useState<'positive' | 'negative'>('positive');

  // Kişisel hedef modalı
  const [showMemberTargetModal, setShowMemberTargetModal] = useState(false);
  const [targetMember, setTargetMember] = useState<FamilyMember | null>(null);
  const [targetTitle, setTargetTitle] = useState('');
  const [targetEmoji, setTargetEmoji] = useState('🎁');
  const [targetStickers, setTargetStickers] = useState('10');

  // Etiket geri alma modalı
  const [showRemoveStickerModal, setShowRemoveStickerModal] = useState(false);
  const [removingStickerMember, setRemovingStickerMember] = useState<FamilyMember | null>(null);
  const [removeStickerCount, setRemoveStickerCount] = useState(1);
  const [refundStarsOnRemove, setRefundStarsOnRemove] = useState(false);
  const [removeStickerNote, setRemoveStickerNote] = useState('');

  // Etiket dükkanı modalı
  const [showStickerShopModal, setShowStickerShopModal] = useState(false);
  const [shopMemberId, setShopMemberId] = useState<string>('');
  const [shopPurchaseMode, setShopPurchaseMode] = useState<'stars' | 'gift'>('stars');
  const [shopCategory, setShopCategory] = useState<'all' | ShopSticker['category']>('all');
  const [shopSearch, setShopSearch] = useState('');
  const [showCustomStickerForm, setShowCustomStickerForm] = useState(false);
  const [customStickerEmoji, setCustomStickerEmoji] = useState('🦄');
  const [customStickerName, setCustomStickerName] = useState('');
  const [customStickerCost, setCustomStickerCost] = useState('20');

  const childMembers = useMemo(
    () =>
      (familyMembers || []).filter(
        (m) => m.role === 'Kız Çocuk' || m.role === 'Erkek Çocuk'
      ),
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
    switcherRef.current?.scrollTo({ x: Math.max(0, idx * 138 - 18), animated: true });
  };

  const handlePagerMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
    const member = childMembers[idx];
    if (member && member.id !== selectedChildId) {
      setSelectedChildId(member.id);
      switcherRef.current?.scrollTo({ x: Math.max(0, idx * 138 - 18), animated: true });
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
      notify('Hata', err?.message || 'Simge güncellenemedi.');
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
    return DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({
      id: `positive_${i}`,
      ...b,
      type: 'positive' as const,
    }));
  }, [settings.customBehaviors]);

  const activePresetBehaviors = useMemo(() => {
    if (settings.customBehaviors && settings.customBehaviors.length > 0) {
      return settings.customBehaviors.filter((b) => b.type === behaviorType);
    }
    const defaults =
      behaviorType === 'positive' ? DEFAULT_POSITIVE_BEHAVIORS : DEFAULT_NEGATIVE_BEHAVIORS;
    return defaults.map((b, i) => ({ id: `${behaviorType}_${i}`, ...b, type: behaviorType }));
  }, [settings.customBehaviors, behaviorType]);

  const allPresets = useMemo(() => {
    if (settings.customBehaviors && settings.customBehaviors.length > 0) {
      return settings.customBehaviors;
    }
    return [
      ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({
        id: `pos_${i}`,
        ...b,
        type: 'positive' as const,
      })),
      ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({
        id: `neg_${i}`,
        ...b,
        type: 'negative' as const,
      })),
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
        emoji: opt.emoji,
        stars: opt.stars,
        createdBy: user?.displayName || user?.email || 'Ebeveyn',
        memberName: member.name,
      });
      showToast(`${member.name.split(' ')[0]} +${opt.stars} ⭐ • ${opt.title}`, 'positive');
    } catch (err: any) {
      notify('Hata', err?.message || 'İşlem sırasında bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBehavior = async (title: string, stars: number, emoji?: string) => {
    if (!familyId || !modalMember) {
      notify('Hata', 'Aile veya çocuk bilgisi bulunamadı.');
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        type: behaviorType,
        title,
        emoji: emoji || (behaviorType === 'positive' ? '⭐' : '⚠️'),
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
      notify('Hata', err?.message || 'İşlem sırasında bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const allShopStickers = useMemo(
    () => [...(settings.customShopStickers || []), ...DEFAULT_STICKER_SHOP_CATALOG],
    [settings.customShopStickers]
  );

  const filteredShopStickers = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    return allShopStickers.filter((s) => {
      if (shopCategory !== 'all' && s.category !== shopCategory) return false;
      if (q && !`${s.name} ${s.emoji}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allShopStickers, shopCategory, shopSearch]);

  const selectedShopMember = useMemo(
    () => childMembers.find((m) => m.id === shopMemberId) || activeChild || childMembers[0] || null,
    [childMembers, shopMemberId, activeChild]
  );

  const openStickerShop = (member?: FamilyMember | null, mode: 'stars' | 'gift' = 'stars') => {
    const target = member || activeChild || childMembers[0];
    if (target) setShopMemberId(target.id);
    setShopPurchaseMode(mode);
    setShowCustomStickerForm(false);
    setCustomStickerCost('20');
    setShowStickerShopModal(true);
  };

  const handleBuyShopSticker = async (sticker: ShopSticker) => {
    if (!familyId || !selectedShopMember || saving) return;
    const cost = getShopStickerPrice(sticker, settings.starsPerSticker);
    const deductStars = shopPurchaseMode === 'stars';
    const currentStars = selectedShopMember.starBalance ?? 0;
    if (deductStars && currentStars < cost) {
      notify(
        'Yetersiz Yıldız ⭐',
        `${selectedShopMember.name} için ${cost} ⭐ gerekiyor.\nMevcut: ${currentStars} ⭐`
      );
      return;
    }
    setSaving(true);
    try {
      await awardSticker(
        familyId,
        selectedShopMember.id,
        selectedShopMember.name,
        cost,
        1,
        user?.displayName || user?.email || 'Ebeveyn',
        undefined,
        deductStars,
        { emoji: sticker.emoji, name: sticker.name }
      );
      showToast(
        deductStars
          ? `${sticker.emoji} ${sticker.name} alındı! (-${cost} ⭐)`
          : `${sticker.emoji} ${sticker.name} hediye edildi!`,
        'gold'
      );
    } catch (err: any) {
      notify('Hata', err?.message || 'Etiket eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCustomShopSticker = async () => {
    if (!familyId || !customStickerName.trim()) {
      notify('Hata', 'Lütfen etiket adını yazın.');
      return;
    }
    try {
      await addOrUpdateCustomShopSticker(familyId, {
        id: `custom_st_${Date.now()}`,
        emoji: customStickerEmoji.trim() || '🌟',
        name: customStickerName.trim(),
        category: 'custom',
        starCost: Math.max(1, parseInt(customStickerCost, 10) || 20),
      });
      setCustomStickerName('');
      setCustomStickerEmoji('🦄');
      setShowCustomStickerForm(false);
      setShopCategory('all');
      showToast('Özel etiket dükkana eklendi! ✨', 'positive');
    } catch (err: any) {
      notify('Hata', err?.message || 'Özel etiket eklenemedi.');
    }
  };

  const handleAwardSticker = async (member: FamilyMember, deductStars: boolean = true) => {
    openStickerShop(member, deductStars ? 'stars' : 'gift');
  };

  const handlePrintChart = async (member: FamilyMember) => {
    try {
      await printOrShareRewardChart(member, settings, allPresets);
    } catch (err: any) {
      console.error('Error printing chart:', err);
      notify('Hata', err?.message || 'Yazdırılabilir çizelge oluşturulurken bir hata oluştu.');
    }
  };

  const handleAwardBigReward = async (member: FamilyMember) => {
    if (!familyId) return;
    const target = settings.memberTargets?.[member.id];
    const memberBigRewardTitle = target?.bigRewardTitle || settings.bigRewardTitle;
    const memberBigRewardEmoji = target?.bigRewardEmoji || settings.bigRewardEmoji;
    const needed =
      Number(target?.stickersPerBigReward) || Number(settings.stickersPerBigReward) || 10;

    const stickerBalance = member.stickerBalance ?? 0;
    if (stickerBalance < needed) {
      notify(
        'Yetersiz Etiket',
        `${member.name} için ${needed} etiket gerekiyor.\nMevcut: ${stickerBalance} ` +
          `${settings.stickerEmoji}`
      );
      return;
    }
    const awardNow = async () => {
      try {
        await awardBigReward(
          familyId,
          member.id,
          member.name,
          needed,
          user?.displayName || user?.email || 'Ebeveyn',
          memberBigRewardTitle
        );
        showToast(
          `${memberBigRewardEmoji} Tebrikler ${member.name.split(' ')[0]}! Büyük Ödül Verildi!`,
          'gold'
        );
      } catch (err: any) {
        console.error('awardBigReward error:', err);
        notify('Hata', err?.message || 'İşlem başarısız oldu.');
      }
    };
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          `${memberBigRewardEmoji} Büyük Ödül\n\n${member.name} ${needed} etiket biriktirdi!\n` +
            `"${memberBigRewardTitle}" ödülünü kazandı!\n\nÖdülü vermek istiyor musunuz?`
        )
      ) {
        void awardNow();
      }
      return;
    }
    Alert.alert(
      `${memberBigRewardEmoji} Büyük Ödül`,
      `${member.name} ${needed} etiket biriktirdi!\n"${memberBigRewardTitle}" ödülünü kazandı!`,
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Ödülü Ver', onPress: awardNow },
      ]
    );
  };

  const handleRemoveSticker = (member: FamilyMember) => {
    if (!familyId) return;
    if ((member.stickerBalance ?? 0) <= 0) {
      notify('Etiket Yok', `${member.name} için geri alınacak etiket bulunmuyor (Bakiye: 0).`);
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
    const count = Math.max(
      1,
      Math.min(removeStickerCount, removingStickerMember.stickerBalance ?? 1)
    );
    const starsPerStickerValue = Math.max(1, Number(settings.starsPerSticker) || 20);
    const refundStars = refundStarsOnRemove ? count * starsPerStickerValue : 0;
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
          ? `${removingStickerMember.name.split(' ')[0]} için ${count} etiket geri alındı ` +
              `(+${refundStars} ⭐ iade)`
          : `${removingStickerMember.name.split(' ')[0]} için ${count} etiket geri alındı`,
        'negative'
      );
    } catch (err: any) {
      notify('Hata', err?.message || 'Etiket geri alınamadı.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!familyId) return;
    const s = parseInt(editStarsPerSticker, 10);
    const b = parseInt(editStickersPerBigReward, 10);
    if (!s || !b || s < 1 || b < 1) {
      notify('Hata', 'Lütfen geçerli sayılar girin (minimum 1).');
      return;
    }
    await saveFamilyRewardSettings(familyId, {
      starsPerSticker: s,
      stickersPerBigReward: b,
      bigRewardTitle: editBigRewardTitle.trim() || DEFAULT_REWARD_SETTINGS.bigRewardTitle,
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
    showToast(
      wasEditing ? `"${newOpt.title}" güncellendi` : `"${newOpt.title}" eklendi`,
      'positive'
    );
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
    const message = `"${title}" silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) await deleteBehaviorOption(familyId, id);
      return;
    }
    Alert.alert('Davranışı Sil', message, [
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
    const resetNow = async () => {
      const defaults = [
        ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({
          id: `pos_${i}`,
          ...b,
          type: 'positive' as const,
        })),
        ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({
          id: `neg_${i}`,
          ...b,
          type: 'negative' as const,
        })),
      ];
      await saveFamilyRewardSettings(familyId, { customBehaviors: defaults });
    };
    const message = 'Hazır davranış listesi varsayılana sıfırlansın mı?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) await resetNow();
      return;
    }
    Alert.alert('Varsayılana Sıfırla', message, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sıfırla',
        style: 'destructive',
        onPress: async () => {
          await resetNow();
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

  /* ─────────────── Tema türetmeleri ─────────────── */

  const cardBg = theme.card;
  const subtleBg = theme.cardSubtle;
  const borderCol = theme.cardBorder;
  const textMain = theme.textPrimary;
  const textMuted = theme.textMuted;
  const textSub = theme.textSecondary;
  const inputBg = theme.inputBg;
  const inputBorder = theme.inputBorder;
  const positiveText = isDark ? '#34d399' : '#047857';
  const negativeText = isDark ? '#fb7185' : '#be123c';
  const indigoText = isDark ? '#c4b5fd' : '#4f46e5';
  const indigoSoft = isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF';
  const indigoBorder = isDark ? 'rgba(129,140,248,0.32)' : '#C7D2FE';
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5';
  const emeraldBorder = isDark ? 'rgba(16,185,129,0.30)' : '#A7F3D0';
  const roseSoft = isDark ? 'rgba(244,63,94,0.14)' : '#FFF1F2';
  const roseBorder = isDark ? 'rgba(244,63,94,0.32)' : '#FECDD3';
  const amberSoft = isDark ? 'rgba(245,158,11,0.14)' : '#FFFBEB';
  const amberBorder = isDark ? 'rgba(245,158,11,0.32)' : '#FDE68A';
  const amberInk = isDark ? '#fcd34d' : '#92400e';
  const violetSoft = isDark ? 'rgba(139,92,246,0.16)' : '#F5F3FF';
  const violetBorder = isDark ? 'rgba(139,92,246,0.32)' : '#DDD6FE';
  const violetInk = isDark ? '#c4b5fd' : '#5b21b6';
  const overlayBg = 'rgba(2,6,23,0.62)';
  const shopPaletteIndex = selectedShopMember
    ? Math.max(
        0,
        childMembers.findIndex((c) => c.id === selectedShopMember.id)
      )
    : 0;
  const shopPalette = CHILD_PALETTES[shopPaletteIndex % CHILD_PALETTES.length];
  const shopNeeded = selectedShopMember
    ? settings.memberTargets?.[selectedShopMember.id]?.stickersPerBigReward ||
      settings.stickersPerBigReward
    : settings.stickersPerBigReward;
  const perStickerValue = Math.max(1, Number(settings.starsPerSticker) || 20);
  const refundPreview = removeStickerCount * perStickerValue;
  const quickCardWidth = (width - 32 - 9) / 2;
  const behaviorCardWidth = (width - 40 - 9) / 2;


  const renderChildPage = ({ item: member, index }: { item: FamilyMember; index: number }) => {
    const palette = CHILD_PALETTES[index % CHILD_PALETTES.length];
    const memberStars = member.starBalance ?? 0;
    const totalStars = member.totalStarsEarned ?? 0;
    const stickerBalance = member.stickerBalance ?? 0;
    const totalBigRewards = member.totalBigRewardsEarned ?? 0;
    const levelInfo = getLevelInfo(totalStars);
    const nextLevel = LEVEL_THRESHOLDS.find((l) => l.min > totalStars);

    const memberTarget = settings.memberTargets?.[member.id];
    const memberBigRewardTitle = memberTarget?.bigRewardTitle || settings.bigRewardTitle;
    const memberBigRewardEmoji = memberTarget?.bigRewardEmoji || settings.bigRewardEmoji;
    const memberStickersNeeded = memberTarget?.stickersPerBigReward || settings.stickersPerBigReward;

    const starsPerStickerValue = Math.max(1, Number(settings.starsPerSticker) || 20);
    const starProgress = memberStars % starsPerStickerValue;
    const readyStickers = Math.floor(memberStars / starsPerStickerValue);
    const canEarnSticker = memberStars >= starsPerStickerValue;
    const canEarnBigReward = stickerBalance >= memberStickersNeeded;

    const memberRecords = behaviorRecords.filter((r) => r.memberId === member.id);
    const todayNet = memberRecords
      .filter((r) => isSameLocalDay(r.createdAt))
      .reduce((s, r) => (r.type === 'positive' ? s + r.stars : s - r.stars), 0);

    return (
      <ScrollView
        style={{ width }}
        contentContainerStyle={[
          styles.pageContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 36 },
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {/* ─── YILDIZ CÜZDANI ─── */}
        <View style={[styles.walletCard, { backgroundColor: cardBg }, cardShadow(isDark)]}>
          <View style={styles.walletInner}>
            <LinearGradient
              colors={palette.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.walletRibbon}
            />
            <View style={styles.walletBody}>
              {/* Kimlik satırı */}
              <View style={styles.identityRow}>
                <TouchableOpacity
                  onPress={() => setIconPickerTarget({ kind: 'avatar', member })}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${member.name} profil simgesini değiştir`}
                  style={styles.avatarBtn}
                >
                  <View
                    style={[
                      styles.avatarCircle,
                      {
                        backgroundColor: isDark ? palette.softDark : palette.softLight,
                        borderColor: isDark ? palette.borderDark : palette.borderLight,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 28 }}>
                      {member.avatar || (member.role === 'Kız Çocuk' ? '👧' : '👦')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.avatarEditBadge,
                      { backgroundColor: palette.base, borderColor: cardBg },
                    ]}
                  >
                    <Pencil size={10} color="#ffffff" strokeWidth={2.6} />
                  </View>
                </TouchableOpacity>

                <View style={styles.identityText}>
                  <Text
                    numberOfLines={1}
                    style={[styles.childName, { color: textMain }]}
                  >
                    {member.name}
                  </Text>
                  <View
                    style={[
                      styles.levelChip,
                      {
                        backgroundColor: isDark ? palette.softDark : palette.softLight,
                        borderColor: isDark ? palette.borderDark : palette.borderLight,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.levelChipText,
                        { color: isDark ? palette.bright : palette.base },
                      ]}
                    >
                      {levelInfo.emoji} {levelInfo.label}
                    </Text>
                  </View>
                  {nextLevel ? (
                    <Text style={[styles.levelNextText, { color: textMuted }]}>
                      Sonraki seviye: {nextLevel.min - totalStars}⭐
                    </Text>
                  ) : null}
                </View>

                <View style={styles.iconBtnGroup}>
                  <TouchableOpacity
                    onPress={() => openMemberTargetModal(member)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Kişisel hedefi düzenle"
                    style={[
                      styles.iconBtn,
                      { backgroundColor: subtleBg, borderColor: borderCol },
                    ]}
                  >
                    <Target size={16} color={textSub} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handlePrintChart(member)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Çizelgeyi yazdır"
                    style={[
                      styles.iconBtn,
                      { backgroundColor: subtleBg, borderColor: borderCol },
                    ]}
                  >
                    <Printer size={16} color={textSub} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Bakiye destesi */}
              <View style={styles.deckRow}>
                <View
                  style={[
                    styles.starTile,
                    { backgroundColor: amberSoft, borderColor: amberBorder },
                  ]}
                >
                  <Text style={[styles.tileLabel, { color: amberInk }]}>
                    YILDIZ BAKİYESİ
                  </Text>
                  <View style={styles.tileValueRow}>
                    <Text
                      style={[styles.tileValue, { color: textMain }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {memberStars}
                    </Text>
                    <Text style={styles.tileUnit}>⭐</Text>
                  </View>
                  <View style={styles.tileTodayRow}>
                    {todayNet >= 0 ? (
                      <TrendingUp size={11} color={positiveText} strokeWidth={2.6} />
                    ) : (
                      <TrendingDown size={11} color={negativeText} strokeWidth={2.6} />
                    )}
                    <Text
                      style={[
                        styles.tileTodayText,
                        { color: todayNet >= 0 ? positiveText : negativeText },
                      ]}
                    >
                      {todayNet >= 0 ? `Bugün +${todayNet} ⭐` : `Bugün ${todayNet} ⭐`}
                    </Text>
                  </View>
                  <Text style={[styles.tileSubText, { color: textMuted }]}>
                    Toplam {totalStars}⭐
                  </Text>
                </View>

                <View
                  style={[
                    styles.stickerTile,
                    { backgroundColor: violetSoft, borderColor: violetBorder },
                  ]}
                >
                  <View style={styles.stickerTileHead}>
                    <Text style={[styles.tileLabel, { color: violetInk }]}>ETİKET</Text>
                    <TouchableOpacity
                      onPress={() => setIconPickerTarget({ kind: 'stickerInstant' })}
                      activeOpacity={0.78}
                      accessibilityRole="button"
                      accessibilityLabel="Etiket simgesini değiştir"
                      style={[
                        styles.stickerEmojiBtn,
                        { backgroundColor: cardBg, borderColor: violetBorder },
                      ]}
                    >
                      <Text style={{ fontSize: 16 }}>{settings.stickerEmoji}</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.tileValueRow}>
                    <Text
                      style={[styles.tileValue, { color: textMain }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {stickerBalance}
                    </Text>
                    <Text style={[styles.stickerNeed, { color: textMuted }]}>
                      /{memberStickersNeeded}
                    </Text>
                  </View>
                  <Text style={[styles.tileSubText, { color: textMuted }]}>
                    Büyük ödül koleksiyonu
                  </Text>
                </View>
              </View>

              {/* Hızlı cüzdan işlemleri */}
              <View style={styles.walletChipsRow}>
                <TouchableOpacity
                  onPress={() => handleAwardSticker(member, false)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Etiket dükkanını aç"
                  style={[
                    styles.softChip,
                    { backgroundColor: amberSoft, borderColor: amberBorder },
                  ]}
                >
                  <Store size={14} color={amberInk} strokeWidth={2.3} />
                  <Text style={[styles.softChipText, { color: amberInk }]}>Dükkan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleRemoveSticker(member)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Etiketi geri al"
                  style={[
                    styles.softChip,
                    {
                      backgroundColor: roseSoft,
                      borderColor: roseBorder,
                      opacity: stickerBalance > 0 ? 1 : 0.55,
                    },
                  ]}
                >
                  <RotateCcw size={13} color={negativeText} strokeWidth={2.4} />
                  <Text style={[styles.softChipText, { color: negativeText }]}>
                    Geri Al
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Etikete doğru ilerleme */}
              <View style={styles.progressBlock}>
                <View style={styles.progressHeadRow}>
                  <Text style={[styles.progressTitle, { color: textMain }]}>
                    Sonraki {settings.stickerEmoji} etiket
                  </Text>
                  <Text
                    style={[
                      styles.progressValue,
                      { color: canEarnSticker ? amberInk : textMuted },
                    ]}
                  >
                    {canEarnSticker
                      ? `${readyStickers} hazır!`
                      : `${starProgress}/${starsPerStickerValue}⭐`}
                  </Text>
                </View>
                <ProgressRail
                  value={canEarnSticker ? starsPerStickerValue : starProgress}
                  max={starsPerStickerValue}
                  tint={AMBER}
                  track={isDark ? 'rgba(255,255,255,0.08)' : '#EEF1F6'}
                  height={8}
                />
              </View>

              {/* Büyük ödül hedefi */}
              <View style={[styles.rewardBlock, { borderTopColor: borderCol }]}>
                <View style={styles.rewardHeadRow}>
                  <TouchableOpacity
                    onPress={() => openMemberTargetModal(member)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Kişisel ödül hedefini düzenle"
                    style={styles.rewardTitleBtn}
                  >
                    <Text style={{ fontSize: 16 }}>{memberBigRewardEmoji}</Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.rewardTitle, { color: textMain }]}
                    >
                      Hedef: {memberBigRewardTitle}
                    </Text>
                    {totalBigRewards > 0 ? (
                      <Text style={[styles.rewardCount, { color: amberInk }]}>
                        ×{totalBigRewards}
                      </Text>
                    ) : null}
                    <Pencil size={11} color={textMuted} />
                  </TouchableOpacity>
                  <Text
                    style={[
                      styles.rewardStatus,
                      { color: canEarnBigReward ? positiveText : textMuted },
                    ]}
                  >
                    {canEarnBigReward
                      ? 'Tamamlandı!'
                      : `${memberStickersNeeded - stickerBalance} kaldı`}
                  </Text>
                </View>
                <View style={styles.dotsWrap}>
                  <StickerDots
                    count={stickerBalance}
                    max={memberStickersNeeded}
                    collection={member.stickerCollection}
                    fallbackEmoji={settings.stickerEmoji || '🌟'}
                  />
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* ─── HAZIR ÖDÜL ÇAĞRISI ─── */}
        {(canEarnSticker || canEarnBigReward) && (
          <View
            style={[
              styles.readyCard,
              { backgroundColor: amberSoft, borderColor: amberBorder },
            ]}
          >
            <View style={styles.readyHead}>
              <Sparkles size={14} color={AMBER} />
              <Text style={[styles.readyTitle, { color: amberInk }]}>Ödül hazır!</Text>
            </View>
            {canEarnSticker && (
              <TouchableOpacity
                onPress={() => handleAwardSticker(member, true)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Etiket dükkandan seç"
                style={[
                  styles.readyGhostBtn,
                  { backgroundColor: cardBg, borderColor: amberBorder },
                ]}
              >
                <Store size={15} color={amberInk} strokeWidth={2.3} />
                <Text
                  numberOfLines={1}
                  style={[styles.readyGhostText, { color: amberInk }]}
                >
                  Etiket Dükkandan Seç ({memberStars}⭐)
                </Text>
              </TouchableOpacity>
            )}
            {canEarnBigReward && (
              <GradientAction
                label="Ödülü Ver!"
                colors={GOLD_STOPS}
                textColor={GOLD_INK}
                height={46}
                radius={14}
                icon={<Trophy size={16} color={GOLD_INK} />}
                onPress={() => handleAwardBigReward(member)}
              />
            )}
          </View>
        )}

        {/* ─── BİRİNCİL İŞLEMLER ─── */}
        <View style={styles.primaryRow}>
          <TouchableOpacity
            onPress={() => openBehaviorModal(member, 'positive')}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Olumlu davranış ekle"
            style={styles.primaryPosShell}
          >
            <LinearGradient
              colors={EMERALD_STOPS}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryPosInner}
            >
              <View style={styles.primaryIconBubble}>
                <Plus size={17} color="#ffffff" strokeWidth={3} />
              </View>
              <View style={{ minWidth: 0 }}>
                <Text style={styles.primaryTitle}>Yıldız Ver</Text>
                <Text style={styles.primarySub}>Olumlu davranış</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => openBehaviorModal(member, 'negative')}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Olumsuz davranış kaydet"
            style={[
              styles.primaryNeg,
              { backgroundColor: cardBg, borderColor: roseBorder },
            ]}
          >
            <View style={[styles.primaryNegBubble, { backgroundColor: roseSoft }]}>
              <Minus size={17} color={negativeText} strokeWidth={2.8} />
            </View>
            <View style={{ minWidth: 0 }}>
              <Text style={[styles.primaryTitle, { color: negativeText }]}>
                Yıldız Al
              </Text>
              <Text style={[styles.primarySub, { color: textMuted }]}>
                Olumsuz davranış
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ─── ATÖLYE KISAYOLLARI ─── */}
        <View style={styles.studioRow}>
          <TouchableOpacity
            onPress={() => openStickerShop(member, 'stars')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Etiket dükkanını aç"
            style={[
              styles.studioCard,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={[styles.studioIcon, { backgroundColor: amberSoft }]}>
              <Store size={16} color={amberInk} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={[styles.studioTitle, { color: textMain }]}
              >
                Etiket Dükkanı
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.studioSub, { color: textMuted }]}
              >
                Çıkartma & hediye
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/reward-market')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Ödül marketine git"
            style={[
              styles.studioCard,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={[styles.studioIcon, { backgroundColor: violetSoft }]}>
              <ShoppingBag size={16} color={violetInk} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={[styles.studioTitle, { color: textMain }]}
              >
                Ödül Marketi
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.studioSub, { color: textMuted }]}
              >
                Biletle ödül kazan
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ─── TEK DOKUNUŞLA EKLE ─── */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.kickerRow}>
                <View style={[styles.kickerDot, { backgroundColor: AMBER }]} />
                <Text style={[styles.kickerText, { color: amberInk }]}>HIZLI EKLE</Text>
              </View>
              <Text style={[styles.sectionTitle, { color: textMain }]}>
                Tek Dokunuşla Ekle
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowManageBehaviors(true)}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel="Hazır davranışları düzenle"
              style={[
                styles.editPill,
                { backgroundColor: indigoSoft, borderColor: indigoBorder },
              ]}
            >
              <Pencil size={12} color={indigoText} strokeWidth={2.4} />
              <Text style={[styles.editPillText, { color: indigoText }]}>Düzenle</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.quickGrid}>
            {positivePresets.slice(0, 6).map((opt) => (
              <TouchableOpacity
                key={opt.id}
                onPress={() => handleQuickAddPositive(member, opt)}
                disabled={saving}
                activeOpacity={0.78}
                accessibilityRole="button"
                accessibilityLabel={`${opt.title} ekle, artı ${opt.stars} yıldız`}
                style={[
                  styles.quickCard,
                  {
                    width: quickCardWidth,
                    backgroundColor: cardBg,
                    borderColor: borderCol,
                    opacity: saving ? 0.6 : 1,
                  },
                ]}
              >
                <View style={[styles.quickEmoji, { backgroundColor: emeraldSoft }]}>
                  <Text style={{ fontSize: 19 }}>{opt.emoji}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={[styles.quickTitle, { color: textMain }]}
                  >
                    {opt.title}
                  </Text>
                  <Text style={[styles.quickStars, { color: positiveText }]}>
                    +{opt.stars} ⭐
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ─── SON HAREKETLER ─── */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.kickerRow}>
                <View style={[styles.kickerDot, { backgroundColor: '#8b5cf6' }]} />
                <Text style={[styles.kickerText, { color: violetInk }]}>GÜNLÜK</Text>
              </View>
              <Text style={[styles.sectionTitle, { color: textMain }]}>
                Son Hareketler
              </Text>
            </View>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: '/behavior-history',
                  params: { memberId: member.id, memberName: member.name },
                })
              }
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Tüm davranış geçmişini gör"
              style={styles.historyLink}
            >
              <Text style={[styles.historyLinkText, { color: indigoText }]}>
                Tüm Geçmiş
              </Text>
              <ChevronRight size={14} color={indigoText} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.activityShell,
              { backgroundColor: cardBg },
              cardShadow(isDark),
            ]}
          >
            <View
              style={[
                styles.activityInner,
                { backgroundColor: cardBg, borderColor: borderCol },
              ]}
            >
              {memberRecords.length === 0 ? (
                <View style={styles.activityEmpty}>
                  <View style={[styles.activityEmptyIcon, { backgroundColor: indigoSoft }]}>
                    <Clock size={17} color={indigoText} />
                  </View>
                  <Text style={[styles.activityEmptyText, { color: textMuted }]}>
                    Henüz kayıt yok — yukarıdan kolayca yıldız verebilirsiniz.
                  </Text>
                </View>
              ) : (
                memberRecords.slice(0, 4).map((rec, i, arr) => {
                  const isPos = rec.type === 'positive';
                  return (
                    <View
                      key={rec.id}
                      style={[
                        styles.recRow,
                        {
                          borderBottomWidth:
                            i < arr.length - 1 ? StyleSheet.hairlineWidth : 0,
                          borderBottomColor: borderCol,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.recEmoji,
                          { backgroundColor: isPos ? emeraldSoft : roseSoft },
                        ]}
                      >
                        <Text style={{ fontSize: 16 }}>
                          {rec.emoji || (isPos ? '⭐' : '⚠️')}
                        </Text>
                      </View>
                      <View style={styles.recBody}>
                        <Text
                          numberOfLines={1}
                          style={[styles.recTitle, { color: textMain }]}
                        >
                          {rec.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.recMeta, { color: textMuted }]}
                        >
                          {formatRecordTime(rec.createdAt)}
                          {rec.note ? ` • ${rec.note}` : ''}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.recDelta,
                          { backgroundColor: isPos ? emeraldSoft : roseSoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.recDeltaText,
                            { color: isPos ? positiveText : negativeText },
                          ]}
                        >
                          {isPos ? `+${rec.stars}` : `-${rec.stars}`} ⭐
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    );
  };


  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={showManageBehaviors && !isDark ? 'dark' : 'light'} />

      {/* ─── GECE SAHNESİ: BAŞLIK + ÇOCUK RAYI ─── */}
      <LinearGradient
        colors={HERO_STOPS}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.heroDecorA} pointerEvents="none" />
        <View style={styles.heroDecorB} pointerEvents="none" />
        <View style={styles.heroSparkA} pointerEvents="none">
          <Sparkles size={14} color="#fcd34d" />
        </View>
        <View style={styles.heroSparkB} pointerEvents="none">
          <Star size={10} color="#fcd34d" fill="#fcd34d" />
        </View>
        <View style={styles.heroSparkC} pointerEvents="none">
          <Sparkles size={10} color="#c4b5fd" />
        </View>

        <View style={styles.heroTopBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Geri dön"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.heroGlassBtn}
          >
            <ArrowLeft size={20} color="#ffffff" strokeWidth={2.4} />
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            onPress={() => router.push('/behavior-history')}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Davranış geçmişi"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={styles.heroGlassBtn}
          >
            <History size={18} color="#ffffff" strokeWidth={2.2} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowSettings(true)}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Ödül ayarları"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={styles.heroGlassBtn}
          >
            <Settings size={18} color="#ffffff" strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        <View style={styles.heroKickerRow}>
          <Sparkles size={12} color="#fcd34d" />
          <Text style={styles.heroKickerText}>AİLE ÖDÜL SİSTEMİ</Text>
        </View>
        <Text style={styles.heroTitle}>Ödül Panosu</Text>
        <Text numberOfLines={1} style={styles.heroTagline}>
          {`${perStickerValue}⭐ = 1 ${settings.stickerEmoji} • ` +
            `${settings.stickersPerBigReward} ${settings.stickerEmoji} = ` +
            `${settings.bigRewardEmoji}`}
        </Text>

        {childMembers.length > 0 && (
          <View style={styles.heroRailWrap}>
            <ScrollView
              ref={switcherRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.heroRail}
            >
              {childMembers.map((m, idx) => {
                const active = activeChild?.id === m.id;
                const p = CHILD_PALETTES[idx % CHILD_PALETTES.length];
                return (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => selectChildAt(idx)}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={`${m.name} panosunu aç`}
                    style={[
                      styles.heroKid,
                      {
                        backgroundColor: active
                          ? 'rgba(255,255,255,0.16)'
                          : 'rgba(255,255,255,0.07)',
                        borderColor: active ? p.bright : 'rgba(255,255,255,0.10)',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.heroKidAvatar,
                        {
                          backgroundColor: active
                            ? 'rgba(252,211,77,0.20)'
                            : 'rgba(255,255,255,0.10)',
                          borderColor: active ? '#fcd34d' : 'rgba(255,255,255,0.08)',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 18 }}>
                        {m.avatar || (m.role === 'Kız Çocuk' ? '👧' : '👦')}
                      </Text>
                    </View>
                    <View style={{ minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.heroKidName,
                          { color: active ? '#ffffff' : 'rgba(255,255,255,0.72)' },
                        ]}
                      >
                        {m.name.split(' ')[0]}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.heroKidMeta,
                          { color: active ? '#fde68a' : 'rgba(255,255,255,0.55)' },
                        ]}
                      >
                        {m.starBalance ?? 0}⭐ • {m.stickerBalance ?? 0}{' '}
                        {settings.stickerEmoji}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {childMembers.length > 1 && (
              <View style={styles.heroDots}>
                {childMembers.map((m, idx) => {
                  const active = activeChild?.id === m.id;
                  const p = CHILD_PALETTES[idx % CHILD_PALETTES.length];
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.heroDot,
                        {
                          width: active ? 20 : 6,
                          backgroundColor: active ? p.bright : 'rgba(255,255,255,0.22)',
                        },
                      ]}
                    />
                  );
                })}
              </View>
            )}
          </View>
        )}
      </LinearGradient>

      {/* ─── YÜZEN GERİ BİLDİRİM ─── */}
      {toast && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            {
              top: insets.top + 8,
              opacity: toastAnim,
              transform: [
                {
                  translateY: toastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-14, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.toastBox,
              {
                backgroundColor:
                  toast.tone === 'gold'
                    ? '#b45309'
                    : toast.tone === 'negative'
                      ? '#be123c'
                      : '#047857',
              },
            ]}
          >
            <Text style={styles.toastText}>{toast.text}</Text>
          </View>
        </Animated.View>
      )}

      {/* ─── SAYFA GÖVDESİ ─── */}
      {childMembers.length === 0 ? (
        <View style={[styles.pagerSheet, { backgroundColor: theme.bg }]}>
          <View style={styles.pagerGrip} />
          <ScrollView
            contentContainerStyle={styles.emptyWrap}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: cardBg, borderColor: borderCol },
                cardShadow(isDark),
              ]}
            >
              <LinearGradient
                colors={INDIGO_STOPS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.emptyOrb}
              >
                <Text style={{ fontSize: 40 }}>🧒</Text>
              </LinearGradient>
              <Text style={[styles.emptyTitle, { color: textMain }]}>
                Henüz çocuk eklenmemiş
              </Text>
              <Text style={[styles.emptyDesc, { color: textMuted }]}>
                Aile Profili sayfasından çocuklarınızı eklediğinizde ödül panoları
                burada görünecek.
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/profile')}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Aile üyelerine git"
                style={styles.emptyBtnShell}
              >
                <LinearGradient
                  colors={INDIGO_STOPS}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.emptyBtnInner}
                >
                  <Text style={styles.emptyBtnText}>Aile Üyelerine Git</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      ) : (
        <View style={[styles.pagerSheet, { backgroundColor: theme.bg }]}>
          <View style={styles.pagerGrip} />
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


      {/* ─── DAVRANIŞ SAYFASI ─── */}
      <Modal
        visible={showBehaviorModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBehaviorModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.sheetBackdrop, { backgroundColor: overlayBg }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowBehaviorModal(false)}
          />
          <View
            style={[
              styles.sheetPanel,
              { backgroundColor: cardBg, paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHeadPad}>
              <SheetHead
                title={`${modalMember?.name} • ${modalMember?.starBalance ?? 0}⭐`}
                subtitle="Davranış seçin veya özel ekleyin"
                onClose={() => setShowBehaviorModal(false)}
                icon={<Text style={{ fontSize: 22 }}>{modalMember?.avatar || '⭐'}</Text>}
                iconBg={amberSoft}
                iconBorder={amberBorder}
              />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetBody}
            >
              <View style={[styles.segment, { backgroundColor: subtleBg }]}>
                <TouchableOpacity
                  onPress={() => setBehaviorType('positive')}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Olumlu davranış seç"
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        behaviorType === 'positive'
                          ? isDark
                            ? '#059669'
                            : '#047857'
                          : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: behaviorType === 'positive' ? '#ffffff' : textSub,
                      },
                    ]}
                  >
                    + Olumlu
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setBehaviorType('negative')}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Olumsuz davranış seç"
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        behaviorType === 'negative' ? '#be123c' : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: behaviorType === 'negative' ? '#ffffff' : textSub,
                      },
                    ]}
                  >
                    - Olumsuz
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.behaviorGrid}>
                {activePresetBehaviors.map((b) => {
                  const isPos = behaviorType === 'positive';
                  return (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => handleAddBehavior(b.title, b.stars, b.emoji)}
                      disabled={saving}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`${b.title} kaydet`}
                      style={[
                        styles.behaviorCard,
                        {
                          width: behaviorCardWidth,
                          backgroundColor: subtleBg,
                          borderColor: borderCol,
                          opacity: saving ? 0.6 : 1,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.behaviorEmoji,
                          { backgroundColor: isPos ? emeraldSoft : roseSoft },
                        ]}
                      >
                        <Text style={{ fontSize: 19 }}>{b.emoji}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          numberOfLines={2}
                          style={[styles.behaviorTitle, { color: textMain }]}
                        >
                          {b.title}
                        </Text>
                        <Text
                          style={[
                            styles.behaviorStars,
                            { color: isPos ? positiveText : negativeText },
                          ]}
                        >
                          {isPos ? '+' : '-'}
                          {b.stars} ⭐
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text
                style={[
                  styles.fieldLabel,
                  styles.sectionLabelSpaced,
                  { color: textMuted },
                ]}
              >
                ÖZEL GİRİŞ
              </Text>
              <TextInput
                placeholder="Davranış yazın..."
                placeholderTextColor={textMuted}
                value={customTitle}
                onChangeText={setCustomTitle}
                style={[
                  styles.input,
                  styles.inputSpaced,
                  { backgroundColor: inputBg, borderColor: inputBorder, color: textMain },
                ]}
              />

              <View style={styles.starAmountsRow}>
                {QUICK_STAR_AMOUNTS.map((num) => {
                  const active = customStars === String(num);
                  return (
                    <TouchableOpacity
                      key={num}
                      onPress={() => setCustomStars(String(num))}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`${num} yıldız`}
                      style={[
                        styles.starAmountBtn,
                        {
                          backgroundColor: active
                            ? isDark
                              ? '#c4b5fd'
                              : INDIGO
                            : subtleBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.starAmountText,
                          {
                            color: active
                              ? isDark
                                ? '#1e1b4b'
                                : '#ffffff'
                              : textMain,
                          },
                        ]}
                      >
                        {behaviorType === 'positive' ? '+' : '-'}
                        {num}⭐
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.customRow}>
                <TextInput
                  placeholder="Not (opsiyonel)"
                  placeholderTextColor={textMuted}
                  value={note}
                  onChangeText={setNote}
                  style={[
                    styles.input,
                    styles.customNoteInput,
                    {
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                      color: textMain,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => {
                    if (!customTitle.trim()) return;
                    handleAddBehavior(
                      customTitle.trim(),
                      Math.max(1, Math.min(20, parseInt(customStars, 10) || 1)),
                      behaviorType === 'positive' ? '⭐' : '⚠️'
                    );
                  }}
                  disabled={saving || !customTitle.trim()}
                  activeOpacity={0.86}
                  accessibilityRole="button"
                  accessibilityLabel="Özel davranışı ekle"
                  style={[
                    styles.addCustomBtn,
                    {
                      backgroundColor:
                        behaviorType === 'positive'
                          ? isDark
                            ? '#059669'
                            : '#047857'
                          : '#be123c',
                      opacity: saving || !customTitle.trim() ? 0.45 : 1,
                    },
                  ]}
                >
                  <Text style={styles.addCustomText}>Ekle</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── HAZIR DAVRANIŞ ATÖLYESİ ─── */}
      <Modal
        visible={showManageBehaviors}
        animationType="slide"
        onRequestClose={() => setShowManageBehaviors(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top']}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1 }}
          >
            <View style={styles.manageRoot}>
              <SheetHead
                title="Hazır Davranışlar"
                subtitle="Listeyi düzenleyin veya sıralayın"
                onClose={() => setShowManageBehaviors(false)}
                icon={<Sparkles size={17} color={indigoText} />}
                iconBg={indigoSoft}
                iconBorder={indigoBorder}
              />

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  paddingBottom: Math.max(insets.bottom, 16) + 28,
                }}
              >
                <View
                  style={[
                    styles.manageCard,
                    { backgroundColor: cardBg, borderColor: borderCol },
                    cardShadow(isDark),
                  ]}
                >
                  <View style={styles.manageCardHead}>
                    <Text style={[styles.manageCardLabel, { color: indigoText }]}>
                      {editingPresetId ? 'DAVRANIŞI GÜNCELLE' : 'YENİ EKLE'}
                    </Text>
                    {editingPresetId ? (
                      <TouchableOpacity
                        onPress={handleCancelEditPreset}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel="Düzenlemeyi iptal et"
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            color: negativeText,
                            fontWeight: '800',
                          }}
                        >
                          İptal
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <View style={[styles.segment, styles.segmentCompact, { backgroundColor: subtleBg }]}>
                    <TouchableOpacity
                      onPress={() => setNewPresetType('positive')}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Yeni davranış olumlu"
                      style={[
                        styles.segmentBtn,
                        {
                          backgroundColor:
                            newPresetType === 'positive'
                              ? isDark
                                ? '#059669'
                                : '#047857'
                              : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: newPresetType === 'positive' ? '#ffffff' : textSub,
                          },
                        ]}
                      >
                        + Olumlu
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setNewPresetType('negative')}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Yeni davranış olumsuz"
                      style={[
                        styles.segmentBtn,
                        {
                          backgroundColor:
                            newPresetType === 'negative' ? '#be123c' : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: newPresetType === 'negative' ? '#ffffff' : textSub,
                          },
                        ]}
                      >
                        - Olumsuz
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.presetInputRow}>
                    <TouchableOpacity
                      onPress={() => setShowPresetIconPicker((v) => !v)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel="Hazır davranış simgesi seç"
                      style={[
                        styles.emojiField,
                        {
                          backgroundColor: showPresetIconPicker ? indigoSoft : subtleBg,
                          borderColor: showPresetIconPicker ? indigoText : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 22 }}>{newPresetEmoji}</Text>
                    </TouchableOpacity>
                    <TextInput
                      placeholder="Başlık (örn: Kitap okuma)"
                      placeholderTextColor={textMuted}
                      value={newPresetTitle}
                      onChangeText={setNewPresetTitle}
                      style={[
                        styles.input,
                        styles.presetTitleInput,
                        {
                          backgroundColor: subtleBg,
                          borderColor: borderCol,
                          color: textMain,
                        },
                      ]}
                    />
                    <TextInput
                      value={newPresetStars}
                      onChangeText={setNewPresetStars}
                      keyboardType="number-pad"
                      placeholder="⭐"
                      placeholderTextColor={textMuted}
                      style={[
                        styles.input,
                        styles.presetStarsInput,
                        {
                          backgroundColor: subtleBg,
                          borderColor: borderCol,
                          color: textMain,
                        },
                      ]}
                    />
                  </View>

                  {showPresetIconPicker ? (
                    <View
                      style={[
                        styles.pickerTray,
                        {
                          backgroundColor: subtleBg,
                          borderColor: borderCol,
                          marginBottom: 11,
                        },
                      ]}
                    >
                      <SymbolPickerGrid
                        selected={newPresetEmoji}
                        onSelect={(sym) => {
                          setNewPresetEmoji(sym);
                          setShowPresetIconPicker(false);
                        }}
                        initialCategory="habits"
                        accentColor={INDIGO}
                        maxHeight={210}
                      />
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={() => setShowPresetIconPicker(true)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel="Simge seçicisini aç"
                      style={[
                        styles.pickerHint,
                        { backgroundColor: subtleBg, borderColor: borderCol },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.pickerHintText, { color: textMuted }]}
                      >
                        Simgeyi değiştirmek için dokun ({ALL_SYMBOLS.length}+ simge)
                      </Text>
                      <Text style={[styles.pickerHintAction, { color: indigoText }]}>
                        Değiştir →
                      </Text>
                    </TouchableOpacity>
                  )}

                  <GradientAction
                    label={editingPresetId ? 'Kaydet' : 'Listeye Ekle'}
                    onPress={handleAddNewPreset}
                    disabled={!newPresetTitle.trim()}
                    colors={INDIGO_STOPS}
                    height={46}
                    radius={14}
                    icon={
                      editingPresetId ? (
                        <Check size={16} color="#ffffff" strokeWidth={2.8} />
                      ) : (
                        <Plus size={16} color="#ffffff" strokeWidth={2.8} />
                      )
                    }
                  />
                </View>

                <View style={styles.manageFilterRow}>
                  <View
                    style={[
                      styles.manageTabs,
                      { backgroundColor: cardBg, borderColor: borderCol },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => setManageTab('positive')}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Olumlu davranışları göster"
                      style={[
                        styles.manageTab,
                        {
                          backgroundColor:
                            manageTab === 'positive'
                              ? isDark
                                ? '#059669'
                                : '#047857'
                              : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.manageTabText,
                          {
                            color: manageTab === 'positive' ? '#ffffff' : textSub,
                          },
                        ]}
                      >
                        Olumlu
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setManageTab('negative')}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Olumsuz davranışları göster"
                      style={[
                        styles.manageTab,
                        {
                          backgroundColor:
                            manageTab === 'negative' ? '#be123c' : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.manageTabText,
                          {
                            color: manageTab === 'negative' ? '#ffffff' : textSub,
                          },
                        ]}
                      >
                        Olumsuz
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={handleResetPresetsToDefault}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Varsayılana sıfırla"
                    style={styles.resetLink}
                  >
                    <RotateCcw size={13} color={negativeText} strokeWidth={2.4} />
                    <Text style={[styles.resetLinkText, { color: negativeText }]}>
                      Sıfırla
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.manageList,
                    { backgroundColor: cardBg, borderColor: borderCol },
                  ]}
                >
                  {manageFilteredPresets.length === 0 ? (
                    <Text style={[styles.manageEmpty, { color: textMuted }]}>
                      Bu listede henüz davranış yok.
                    </Text>
                  ) : (
                    manageFilteredPresets.map((b, i) => {
                      const isPos = b.type === 'positive';
                      return (
                        <View
                          key={b.id}
                          style={[
                            styles.manageRow,
                            {
                              borderBottomWidth:
                                i < manageFilteredPresets.length - 1
                                  ? StyleSheet.hairlineWidth
                                  : 0,
                              borderBottomColor: borderCol,
                            },
                          ]}
                        >
                          <View style={styles.reorderCol}>
                            <TouchableOpacity
                              onPress={() => handleReorderPreset(b.id, 'up')}
                              hitSlop={{ top: 4, bottom: 2, left: 4, right: 4 }}
                              accessibilityRole="button"
                              accessibilityLabel={`${b.title} yukarı taşı`}
                              style={styles.reorderBtn}
                            >
                              <ArrowUp size={13} color={textMuted} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleReorderPreset(b.id, 'down')}
                              hitSlop={{ top: 2, bottom: 4, left: 4, right: 4 }}
                              accessibilityRole="button"
                              accessibilityLabel={`${b.title} aşağı taşı`}
                              style={styles.reorderBtn}
                            >
                              <ArrowDown size={13} color={textMuted} />
                            </TouchableOpacity>
                          </View>
                          <View
                            style={[
                              styles.manageEmoji,
                              { backgroundColor: isPos ? emeraldSoft : roseSoft },
                            ]}
                          >
                            <Text style={{ fontSize: 18 }}>{b.emoji}</Text>
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              numberOfLines={1}
                              style={[styles.manageRowTitle, { color: textMain }]}
                            >
                              {b.title}
                            </Text>
                            <Text
                              style={[
                                styles.manageRowStars,
                                { color: isPos ? positiveText : negativeText },
                              ]}
                            >
                              {isPos ? '+' : '-'}
                              {b.stars} ⭐
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => handleEditPreset(b)}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel={`${b.title} düzenle`}
                            style={[styles.rowIconBtn, { backgroundColor: indigoSoft }]}
                          >
                            <Pencil size={14} color={indigoText} strokeWidth={2.3} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDeletePreset(b.id, b.title)}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel={`${b.title} sil`}
                            style={[styles.rowIconBtn, { backgroundColor: roseSoft }]}
                          >
                            <Trash2 size={14} color={negativeText} strokeWidth={2.3} />
                          </TouchableOpacity>
                        </View>
                      );
                    })
                  )}
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* ─── ÖDÜL AYARLARI SAYFASI ─── */}
      <Modal
        visible={showSettings}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSettings(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.sheetBackdrop, { backgroundColor: overlayBg }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowSettings(false)}
          />
          <View
            style={[
              styles.sheetPanelTall,
              { backgroundColor: cardBg, paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHeadPad}>
              <SheetHead
                title="Ödül Sistemi Ayarları"
                subtitle="Yıldız, etiket ve büyük ödül kurallarını belirleyin"
                onClose={() => setShowSettings(false)}
                icon={<Settings size={17} color={indigoText} />}
                iconBg={indigoSoft}
                iconBorder={indigoBorder}
              />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetBody}
            >
              <View
                style={[
                  styles.rulePreview,
                  { backgroundColor: indigoSoft, borderColor: indigoBorder },
                ]}
              >
                <Sparkles size={14} color={indigoText} />
                <Text
                  style={[
                    styles.rulePreviewText,
                    { color: isDark ? '#c7d2fe' : '#3730a3' },
                  ]}
                >
                  {`${editStarsPerSticker || '20'}⭐ = 1 ${editStickerEmoji}  •  ` +
                    `${editStickersPerBigReward || '10'} ${editStickerEmoji} = ` +
                    `${editBigRewardEmoji} ${editBigRewardTitle || 'Büyük Ödül'}`}
                </Text>
              </View>

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Kaç yıldız = 1 etiket
                  </Text>
                  <TextInput
                    value={editStarsPerSticker}
                    onChangeText={setEditStarsPerSticker}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      styles.numInput,
                      {
                        backgroundColor: subtleBg,
                        borderColor: borderCol,
                        color: textMain,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Etiket simgesi (dokun)
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setSettingsIconField((f) => (f === 'sticker' ? null : 'sticker'))
                    }
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel="Etiket simgesi seç"
                    style={[
                      styles.emojiFieldWide,
                      {
                        backgroundColor:
                          settingsIconField === 'sticker' ? indigoSoft : subtleBg,
                        borderColor:
                          settingsIconField === 'sticker' ? indigoText : borderCol,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 24 }}>{editStickerEmoji}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Büyük ödül etiketi
                  </Text>
                  <TextInput
                    value={editStickersPerBigReward}
                    onChangeText={setEditStickersPerBigReward}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      styles.numInput,
                      {
                        backgroundColor: subtleBg,
                        borderColor: borderCol,
                        color: textMain,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Ödül simgesi (dokun)
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setSettingsIconField((f) =>
                        f === 'bigReward' ? null : 'bigReward'
                      )
                    }
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel="Büyük ödül simgesi seç"
                    style={[
                      styles.emojiFieldWide,
                      {
                        backgroundColor:
                          settingsIconField === 'bigReward' ? indigoSoft : subtleBg,
                        borderColor:
                          settingsIconField === 'bigReward' ? indigoText : borderCol,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 24 }}>{editBigRewardEmoji}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {settingsIconField ? (
                <View
                  style={[
                    styles.pickerTray,
                    {
                      backgroundColor: subtleBg,
                      borderColor: borderCol,
                      marginBottom: 14,
                    },
                  ]}
                >
                  <SymbolPickerGrid
                    selected={
                      settingsIconField === 'sticker'
                        ? editStickerEmoji
                        : editBigRewardEmoji
                    }
                    onSelect={(sym) => {
                      if (settingsIconField === 'sticker') setEditStickerEmoji(sym);
                      else setEditBigRewardEmoji(sym);
                      setSettingsIconField(null);
                    }}
                    initialCategory={settingsIconField === 'sticker' ? 'stars' : 'rewards'}
                    accentColor={INDIGO}
                    maxHeight={185}
                  />
                </View>
              ) : null}

              <Text style={[styles.fieldLabel, { color: textMuted }]}>
                Varsayılan büyük ödül
              </Text>
              <TextInput
                value={editBigRewardTitle}
                onChangeText={setEditBigRewardTitle}
                placeholder="örn: Sinema Gecesi, Bisiklet"
                placeholderTextColor={textMuted}
                style={[
                  styles.input,
                  styles.titleInput,
                  {
                    backgroundColor: subtleBg,
                    borderColor: borderCol,
                    color: textMain,
                  },
                ]}
              />

              <TouchableOpacity
                onPress={() => {
                  setShowSettings(false);
                  setShowManageBehaviors(true);
                }}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Hazır davranış listelerini düzenle"
                style={[
                  styles.manageLinkRow,
                  { backgroundColor: subtleBg, borderColor: borderCol },
                ]}
              >
                <View style={[styles.manageLinkIcon, { backgroundColor: indigoSoft }]}>
                  <Sparkles size={15} color={indigoText} />
                </View>
                <Text style={[styles.manageLinkText, { color: textMain }]}>
                  Hazır Davranış Listelerini Düzenle
                </Text>
                <ChevronRight size={16} color={textMuted} />
              </TouchableOpacity>

              <GradientAction
                label="Kaydet"
                onPress={handleSaveSettings}
                colors={INDIGO_STOPS}
                height={50}
                radius={16}
                icon={<Check size={16} color="#ffffff" strokeWidth={2.8} />}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── KİŞİSEL ÖDÜL HEDEFİ SAYFASI ─── */}
      <Modal
        visible={showMemberTargetModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMemberTargetModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.sheetBackdrop, { backgroundColor: overlayBg }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowMemberTargetModal(false)}
          />
          <View
            style={[
              styles.sheetPanelTall,
              { backgroundColor: cardBg, paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHeadPad}>
              <SheetHead
                title="Kişisel Ödül Hedefi"
                subtitle={`${targetMember?.name} için hedef belirleyin`}
                onClose={() => setShowMemberTargetModal(false)}
                icon={<Target size={17} color={indigoText} />}
                iconBg={indigoSoft}
                iconBorder={indigoBorder}
              />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetBody}
            >
              <Text style={[styles.fieldLabel, { color: textMuted }]}>Ödül adı</Text>
              <TextInput
                value={targetTitle}
                onChangeText={setTargetTitle}
                placeholder="örn: Bisiklet, Paten, Sinema"
                placeholderTextColor={textMuted}
                style={[
                  styles.input,
                  styles.titleInput,
                  {
                    backgroundColor: subtleBg,
                    borderColor: borderCol,
                    color: textMain,
                  },
                ]}
              />

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Simge (dokun)
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowTargetIconPicker((v) => !v)}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel="Hedef simgesi seç"
                    style={[
                      styles.emojiFieldWide,
                      {
                        backgroundColor: showTargetIconPicker ? indigoSoft : subtleBg,
                        borderColor: showTargetIconPicker ? indigoText : borderCol,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 24 }}>{targetEmoji}</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Gereken etiket
                  </Text>
                  <TextInput
                    value={targetStickers}
                    onChangeText={setTargetStickers}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      styles.numInput,
                      {
                        backgroundColor: subtleBg,
                        borderColor: borderCol,
                        color: textMain,
                      },
                    ]}
                  />
                </View>
              </View>

              {showTargetIconPicker ? (
                <View
                  style={[
                    styles.pickerTray,
                    {
                      backgroundColor: subtleBg,
                      borderColor: borderCol,
                      marginBottom: 14,
                    },
                  ]}
                >
                  <SymbolPickerGrid
                    selected={targetEmoji}
                    onSelect={(sym) => {
                      setTargetEmoji(sym);
                      setShowTargetIconPicker(false);
                    }}
                    initialCategory="rewards"
                    accentColor={INDIGO}
                    maxHeight={200}
                  />
                </View>
              ) : null}

              <GradientAction
                label="Hedefi Kaydet"
                onPress={handleSaveMemberTarget}
                colors={INDIGO_STOPS}
                height={50}
                radius={16}
                icon={<Target size={16} color="#ffffff" />}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>


      {/* ─── ANLIK SİMGE SEÇİCİ ─── */}
      <Modal
        visible={iconPickerTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setIconPickerTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.sheetBackdrop, { backgroundColor: overlayBg }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIconPickerTarget(null)}
          />
          <View
            style={[
              styles.sheetPanel,
              {
                backgroundColor: cardBg,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
                maxHeight: '84%',
              },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHeadPad}>
              <SheetHead
                title={
                  iconPickerTarget?.kind === 'avatar'
                    ? 'Profil Simgesi Seç'
                    : 'Etiket Simgesi Seç'
                }
                subtitle={
                  iconPickerTarget?.kind === 'avatar'
                    ? `${iconPickerTarget.member.name} için ${ALL_SYMBOLS.length}+ simge`
                    : `Koleksiyon etiketi için ${ALL_SYMBOLS.length}+ simge`
                }
                onClose={() => setIconPickerTarget(null)}
                icon={
                  <Text style={{ fontSize: 21 }}>
                    {iconPickerTarget?.kind === 'avatar'
                      ? iconPickerTarget.member.avatar || '🙂'
                      : settings.stickerEmoji}
                  </Text>
                }
                iconBg={indigoSoft}
                iconBorder={indigoBorder}
              />
            </View>
            <View style={styles.sheetBody}>
              <SymbolPickerGrid
                selected={
                  iconPickerTarget?.kind === 'avatar'
                    ? iconPickerTarget.member.avatar || ''
                    : settings.stickerEmoji
                }
                onSelect={handleSelectMainSymbol}
                initialCategory={iconPickerTarget?.kind === 'avatar' ? 'kids' : 'stars'}
                accentColor={INDIGO}
                maxHeight={290}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── ETİKET GERİ ALMA SAYFASI ─── */}
      <Modal
        visible={showRemoveStickerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRemoveStickerModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.sheetBackdrop, { backgroundColor: overlayBg }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowRemoveStickerModal(false)}
          />
          <View
            style={[
              styles.sheetPanelTall,
              { backgroundColor: cardBg, paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHeadPad}>
              <SheetHead
                title="Etiket Geri Al"
                subtitle={
                  `${removingStickerMember?.name} • Mevcut: ` +
                  `${removingStickerMember?.stickerBalance ?? 0} ${settings.stickerEmoji}`
                }
                onClose={() => setShowRemoveStickerModal(false)}
                icon={<RotateCcw size={17} color={negativeText} />}
                iconBg={roseSoft}
                iconBorder={roseBorder}
              />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetBody}
            >
              <Text style={[styles.fieldLabel, { color: textMuted }]}>
                Geri Alınacak Adet
              </Text>
              <View
                style={[
                  styles.stepperCard,
                  { backgroundColor: subtleBg, borderColor: borderCol },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setRemoveStickerCount((c) => Math.max(1, c - 1))}
                  disabled={removeStickerCount <= 1}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Adet azalt"
                  style={[
                    styles.stepperBtn,
                    {
                      backgroundColor: cardBg,
                      borderColor: borderCol,
                      opacity: removeStickerCount <= 1 ? 0.4 : 1,
                    },
                  ]}
                >
                  <Minus size={18} color={textMain} strokeWidth={2.6} />
                </TouchableOpacity>
                <View style={styles.stepperCenter}>
                  <Text style={[styles.stepperValue, { color: textMain }]}>
                    {removeStickerCount}
                  </Text>
                  <Text style={[styles.stepperUnit, { color: textMuted }]}>
                    etiket
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    setRemoveStickerCount((c) =>
                      Math.min(removingStickerMember?.stickerBalance ?? 1, c + 1)
                    )
                  }
                  disabled={
                    removeStickerCount >= (removingStickerMember?.stickerBalance ?? 1)
                  }
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Adet artır"
                  style={[
                    styles.stepperBtn,
                    {
                      backgroundColor: cardBg,
                      borderColor: borderCol,
                      opacity:
                        removeStickerCount >=
                        (removingStickerMember?.stickerBalance ?? 1)
                          ? 0.4
                          : 1,
                    },
                  ]}
                >
                  <Plus size={18} color={textMain} strokeWidth={2.6} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, { color: textMuted }]}>
                Geri Alma Şekli
              </Text>
              <View style={{ gap: 8, marginBottom: 14 }}>
                <TouchableOpacity
                  onPress={() => setRefundStarsOnRemove(false)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Sadece etiketi geri al"
                  style={[
                    styles.removeOption,
                    {
                      backgroundColor: !refundStarsOnRemove ? roseSoft : cardBg,
                      borderColor: !refundStarsOnRemove ? '#e11d48' : borderCol,
                    },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.removeOptionTitle, { color: textMain }]}>
                      Sadece Etiketi Geri Al
                    </Text>
                    <Text style={[styles.removeOptionDesc, { color: textMuted }]}>
                      Yıldız bakiyesi değişmeden {removeStickerCount} etiket düşülür.
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      { borderColor: !refundStarsOnRemove ? '#e11d48' : borderCol },
                    ]}
                  >
                    {!refundStarsOnRemove ? (
                      <View style={[styles.radioDot, { backgroundColor: '#e11d48' }]} />
                    ) : null}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setRefundStarsOnRemove(true)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Etiketi geri al ve yıldızları iade et"
                  style={[
                    styles.removeOption,
                    {
                      backgroundColor: refundStarsOnRemove ? amberSoft : cardBg,
                      borderColor: refundStarsOnRemove ? '#d97706' : borderCol,
                    },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.removeOptionTitle, { color: textMain }]}>
                      Etiketi Geri Al & +{refundPreview} ⭐ İade Et
                    </Text>
                    <Text style={[styles.removeOptionDesc, { color: textMuted }]}>
                      Yıldız harcanarak alınan etiketi iptal edip yıldızları geri
                      yükler.
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      { borderColor: refundStarsOnRemove ? '#d97706' : borderCol },
                    ]}
                  >
                    {refundStarsOnRemove ? (
                      <View style={[styles.radioDot, { backgroundColor: '#d97706' }]} />
                    ) : null}
                  </View>
                </TouchableOpacity>
              </View>

              <TextInput
                placeholder="Not (opsiyonel)"
                placeholderTextColor={textMuted}
                value={removeStickerNote}
                onChangeText={setRemoveStickerNote}
                style={[
                  styles.input,
                  styles.removeNoteInput,
                  {
                    backgroundColor: subtleBg,
                    borderColor: borderCol,
                    color: textMain,
                  },
                ]}
              />

              <GradientAction
                label="Etiketi Geri Al"
                onPress={handleConfirmRemoveSticker}
                colors={ROSE_STOPS}
                height={50}
                radius={16}
                loading={saving}
                icon={<RotateCcw size={16} color="#ffffff" strokeWidth={2.5} />}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── ETİKET DÜKKANI ─── */}
      <Modal
        visible={showStickerShopModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowStickerShopModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.sheetBackdrop, { backgroundColor: 'rgba(2,6,23,0.66)' }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowStickerShopModal(false)}
          />
          <View
            style={[
              styles.shopPanel,
              { backgroundColor: cardBg, paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHeadPad}>
              <SheetHead
                title="Etiket Dükkanı"
                subtitle="Çıkartma seçip koleksiyona hemen ekleyin"
                onClose={() => setShowStickerShopModal(false)}
                icon={<Store size={18} color={amberInk} strokeWidth={2.2} />}
                iconBg={amberSoft}
                iconBorder={amberBorder}
                extra={
                  <TouchableOpacity
                    onPress={() => setShowCustomStickerForm((v) => !v)}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showCustomStickerForm
                        ? 'Özel etiket formunu kapat'
                        : 'Özel etiket oluştur'
                    }
                    style={[
                      styles.shopCustomToggle,
                      { backgroundColor: indigoSoft, borderColor: indigoBorder },
                    ]}
                  >
                    <Text
                      style={[styles.shopCustomToggleText, { color: indigoText }]}
                    >
                      {showCustomStickerForm ? 'Kapat' : '+ Özel'}
                    </Text>
                  </TouchableOpacity>
                }
              />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.shopBody}
            >
              {childMembers.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.shopKidRail}
                >
                  {childMembers.map((m) => {
                    const isSel = selectedShopMember?.id === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => setShopMemberId(m.id)}
                        activeOpacity={0.82}
                        accessibilityRole="button"
                        accessibilityLabel={`${m.name} için etiket seç`}
                        style={[
                          styles.shopKid,
                          {
                            backgroundColor: isSel ? amberSoft : subtleBg,
                            borderColor: isSel ? AMBER : borderCol,
                          },
                        ]}
                      >
                        <View style={[styles.shopKidAvatar, { backgroundColor: cardBg }]}>
                          <Text style={{ fontSize: 17 }}>{m.avatar || '🌟'}</Text>
                        </View>
                        <View style={{ minWidth: 0 }}>
                          <Text
                            numberOfLines={1}
                            style={[styles.shopKidName, { color: textMain }]}
                          >
                            {m.name.split(' ')[0]}
                          </Text>
                          <Text style={[styles.shopKidStars, { color: amberInk }]}>
                            {m.starBalance ?? 0} ⭐
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {selectedShopMember && (
                <LinearGradient
                  colors={shopPalette.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.shopPreview}
                >
                  <View style={styles.shopPreviewHead}>
                    <Text numberOfLines={1} style={styles.shopPreviewTitle}>
                      {selectedShopMember.name.split(' ')[0]} Koleksiyonu (
                      {selectedShopMember.stickerBalance ?? 0}/{shopNeeded})
                    </Text>
                    <Text style={styles.shopPreviewStars}>
                      {selectedShopMember.starBalance ?? 0} ⭐
                    </Text>
                  </View>
                  <StickerDots
                    count={selectedShopMember.stickerBalance ?? 0}
                    max={shopNeeded}
                    collection={selectedShopMember.stickerCollection}
                    fallbackEmoji={settings.stickerEmoji || '🌟'}
                  />
                </LinearGradient>
              )}

              <View style={[styles.segment, { backgroundColor: subtleBg }]}>
                <TouchableOpacity
                  onPress={() => setShopPurchaseMode('stars')}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Yıldızla satın al"
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        shopPurchaseMode === 'stars' ? AMBER : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: shopPurchaseMode === 'stars' ? GOLD_INK : textSub,
                      },
                    ]}
                  >
                    ⭐ Yıldızla Al
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setShopPurchaseMode('gift')}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Etiketi hediye et"
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        shopPurchaseMode === 'gift'
                          ? isDark
                            ? '#059669'
                            : '#047857'
                          : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: shopPurchaseMode === 'gift' ? '#ffffff' : textSub,
                      },
                    ]}
                  >
                    🎁 Hediye Et (Ücretsiz)
                  </Text>
                </TouchableOpacity>
              </View>

              {showCustomStickerForm && (
                <View
                  style={[
                    styles.customStickerCard,
                    { backgroundColor: subtleBg, borderColor: borderCol },
                  ]}
                >
                  <View style={styles.customStickerHead}>
                    <Sparkles size={13} color={indigoText} />
                    <Text style={[styles.customStickerTitle, { color: textMain }]}>
                      Yeni Özel Etiket Oluştur
                    </Text>
                  </View>
                  <View style={styles.customStickerRow}>
                    <TextInput
                      value={customStickerEmoji}
                      onChangeText={setCustomStickerEmoji}
                      placeholder="🦄"
                      placeholderTextColor={textMuted}
                      style={[
                        styles.input,
                        styles.customEmojiInput,
                        {
                          backgroundColor: inputBg,
                          borderColor: inputBorder,
                          color: textMain,
                        },
                      ]}
                    />
                    <TextInput
                      value={customStickerName}
                      onChangeText={setCustomStickerName}
                      placeholder="Etiket adı (ör. Ejderha)"
                      placeholderTextColor={textMuted}
                      style={[
                        styles.input,
                        styles.customNameInput,
                        {
                          backgroundColor: inputBg,
                          borderColor: inputBorder,
                          color: textMain,
                        },
                      ]}
                    />
                    <TextInput
                      value={customStickerCost}
                      onChangeText={setCustomStickerCost}
                      keyboardType="number-pad"
                      placeholder="10"
                      placeholderTextColor={textMuted}
                      style={[
                        styles.input,
                        styles.customCostInput,
                        {
                          backgroundColor: inputBg,
                          borderColor: inputBorder,
                          color: textMain,
                        },
                      ]}
                    />
                  </View>
                  <GradientAction
                    label="Dükkana Ekle"
                    onPress={handleSaveCustomShopSticker}
                    colors={INDIGO_STOPS}
                    height={42}
                    radius={12}
                    icon={<Plus size={15} color="#ffffff" strokeWidth={2.8} />}
                  />
                </View>
              )}

              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: inputBg, borderColor: inputBorder },
                ]}
              >
                <Search size={15} color={textMuted} />
                <TextInput
                  value={shopSearch}
                  onChangeText={setShopSearch}
                  placeholder="Etiket ara (Aslan, Roket...)"
                  placeholderTextColor={textMuted}
                  style={[styles.searchInput, { color: textMain }]}
                />
                {shopSearch.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => setShopSearch('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Aramayı temizle"
                  >
                    <X size={14} color={textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shopCatRail}
              >
                {SHOP_CATEGORIES.map((c) => {
                  const active = shopCategory === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => setShopCategory(c.id)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.label} kategorisi`}
                      style={[
                        styles.shopCatPill,
                        {
                          backgroundColor: active
                            ? isDark
                              ? '#c4b5fd'
                              : INDIGO
                            : subtleBg,
                          borderColor: active ? 'transparent' : borderCol,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.shopCatText,
                          {
                            color: active
                              ? isDark
                                ? '#1e1b4b'
                                : '#ffffff'
                              : textSub,
                          },
                        ]}
                      >
                        {c.emoji} {c.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {filteredShopStickers.length === 0 ? (
                <View style={styles.shopEmpty}>
                  <Text style={[styles.shopEmptyText, { color: textMuted }]}>
                    Aradığınız etiket bulunamadı.
                  </Text>
                </View>
              ) : (
                <View style={styles.shopGrid}>
                  {filteredShopStickers.map((sticker) => {
                    const price = getShopStickerPrice(sticker, settings.starsPerSticker);
                    const memberStars = selectedShopMember?.starBalance ?? 0;
                    const canAfford =
                      shopPurchaseMode === 'gift' || memberStars >= price;
                    const isCustom = sticker.category === 'custom';
                    const ownedCount = (
                      selectedShopMember?.stickerCollection || []
                    ).filter((s) => s.emoji === sticker.emoji).length;
                    const priceToneBg =
                      shopPurchaseMode === 'gift'
                        ? emeraldSoft
                        : canAfford
                          ? amberSoft
                          : subtleBg;
                    const priceToneBorder =
                      shopPurchaseMode === 'gift'
                        ? emeraldBorder
                        : canAfford
                          ? amberBorder
                          : borderCol;
                    const priceToneText =
                      shopPurchaseMode === 'gift'
                        ? positiveText
                        : canAfford
                          ? amberInk
                          : textMuted;

                    return (
                      <TouchableOpacity
                        key={sticker.id}
                        onPress={() => handleBuyShopSticker(sticker)}
                        disabled={saving || !selectedShopMember}
                        activeOpacity={0.78}
                        accessibilityRole="button"
                        accessibilityLabel={`${sticker.name} etiketini ekle`}
                        style={[
                          styles.shopCard,
                          {
                            backgroundColor: subtleBg,
                            borderColor: canAfford
                              ? isDark
                                ? amberBorder
                                : '#FDE68A'
                              : borderCol,
                            opacity: canAfford ? 1 : 0.55,
                          },
                        ]}
                      >
                        <View style={styles.shopCardTop}>
                          {ownedCount > 0 ? (
                            <View
                              style={[styles.ownedPill, { backgroundColor: indigoSoft }]}
                            >
                              <Text
                                style={[styles.ownedPillText, { color: indigoText }]}
                              >
                                ×{ownedCount}
                              </Text>
                            </View>
                          ) : (
                            <View />
                          )}
                          {isCustom && familyId ? (
                            <TouchableOpacity
                              onPress={() => deleteCustomShopSticker(familyId, sticker.id)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              accessibilityRole="button"
                              accessibilityLabel={`${sticker.name} özel etiketini sil`}
                              style={[styles.customDelete, { backgroundColor: roseSoft }]}
                            >
                              <Trash2
                                size={11}
                                color={negativeText}
                                strokeWidth={2.4}
                              />
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        <Text style={styles.shopEmoji}>{sticker.emoji}</Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.shopName, { color: textMain }]}
                        >
                          {sticker.name}
                        </Text>
                        <View
                          style={[
                            styles.pricePill,
                            {
                              backgroundColor: priceToneBg,
                              borderColor: priceToneBorder,
                            },
                          ]}
                        >
                          <Text style={[styles.priceText, { color: priceToneText }]}>
                            {shopPurchaseMode === 'gift' ? '🎁 Ekle' : `${price} ⭐`}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>


    </View>
  );
}

/* ─────────────────────────── Stiller ─────────────────────────── */

const styles = StyleSheet.create({
  /* ── Ortak form ve sayfa öğeleri ── */
  actionInner: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontSize: 13.5,
    fontWeight: '600',
  },
  symbolInput: { flex: 1 },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  sectionLabelSpaced: {
    letterSpacing: 1,
    fontSize: 10.5,
    marginBottom: 8,
  },
  inputSpaced: { marginBottom: 10 },
  titleInput: {
    height: 48,
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 12,
  },
  numInput: {
    height: 48,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  emojiField: {
    width: 46,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiFieldWide: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTray: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
  },

  /* ── StickerDots ── */
  stickerDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  stickerDot: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stickerDotNum: {
    fontSize: 10.5,
    fontWeight: '800',
  },

  /* ── Sayfa başlığı (SheetHead) ── */
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  sheetHeadIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  sheetHeadTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  sheetHeadSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
    lineHeight: 15,
  },
  sheetClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── Simge seçici ── */
  symbolCatRail: {
    gap: 7,
    paddingBottom: 10,
    paddingRight: 4,
  },
  symbolCatPill: {
    paddingHorizontal: 11,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolCatText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  symbolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  symbolCell: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  symbolCheck: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolCustomRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  symbolCustomBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolCustomBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },

  /* ── Kahraman sahnesi ── */
  hero: {
    paddingHorizontal: 18,
    paddingBottom: 56,
    overflow: 'hidden',
  },
  heroDecorA: {
    position: 'absolute',
    top: -100,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(251,191,36,0.10)',
  },
  heroDecorB: {
    position: 'absolute',
    bottom: -100,
    left: -80,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(139,92,246,0.20)',
  },
  heroSparkA: {
    position: 'absolute',
    top: 98,
    right: 76,
    opacity: 0.75,
  },
  heroSparkB: {
    position: 'absolute',
    top: 52,
    right: 152,
    opacity: 0.55,
  },
  heroSparkC: {
    position: 'absolute',
    top: 124,
    left: 26,
    opacity: 0.45,
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  heroGlassBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  heroKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  heroKickerText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#fcd34d',
  },
  heroTitle: {
    fontSize: 29,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: -0.9,
    color: '#ffffff',
    marginTop: 5,
  },
  heroTagline: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.70)',
    marginTop: 4,
  },
  heroRailWrap: { marginTop: 14 },
  heroRail: {
    gap: 8,
    paddingRight: 8,
    paddingBottom: 2,
  },
  heroKid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingLeft: 7,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  heroKidAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  heroKidName: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  heroKidMeta: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  heroDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  heroDot: {
    height: 5,
    borderRadius: 3,
  },

  /* ── Bildirim ── */
  toastWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 99,
  },
  toastBox: {
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 8,
  },
  toastText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13.5,
    textAlign: 'center',
  },

  /* ── Sayfa gövdesi ── */
  pagerSheet: {
    flex: 1,
    marginTop: -30,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 8,
    overflow: 'hidden',
  },
  pagerGrip: {
    alignSelf: 'center',
    width: 42,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(148,163,184,0.45)',
    marginBottom: 6,
  },
  pageContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },

  /* ── Boş durum ── */
  emptyWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  emptyCard: {
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 1,
    paddingVertical: 44,
    paddingHorizontal: 26,
    marginTop: 8,
  },
  emptyOrb: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
  },
  emptyBtnShell: {
    borderRadius: 15,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
    alignSelf: 'stretch',
  },
  emptyBtnInner: {
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 14,
  },

  /* ── Yıldız cüzdanı ── */
  walletCard: {
    borderRadius: 26,
  },
  walletInner: {
    borderRadius: 26,
    overflow: 'hidden',
  },
  walletRibbon: {
    height: 5,
    width: '100%',
  },
  walletBody: {
    padding: 16,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatarBtn: {
    position: 'relative',
  },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  childName: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  levelChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  levelChipText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  levelNextText: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 3,
  },
  iconBtnGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  deckRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  starTile: {
    flex: 1.15,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
  },
  stickerTile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
  },
  tileLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  tileValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 3,
  },
  tileValue: {
    fontSize: 31,
    fontWeight: '900',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  tileUnit: {
    fontSize: 18,
  },
  tileTodayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  tileTodayText: {
    fontSize: 11,
    fontWeight: '800',
  },
  tileSubText: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 3,
  },
  stickerTileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stickerEmojiBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stickerNeed: {
    fontSize: 13,
    fontWeight: '800',
  },
  walletChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  softChip: {
    flex: 1,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  softChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressBlock: { marginTop: 14 },
  progressHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  progressTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '800',
  },
  rewardBlock: {
    marginTop: 14,
    paddingTop: 13,
    borderTopWidth: 1,
  },
  rewardHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rewardTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  rewardTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  rewardCount: {
    fontSize: 11,
    fontWeight: '800',
  },
  rewardStatus: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  dotsWrap: { marginTop: 9 },

  /* ── Hazır ödül çağrısı ── */
  readyCard: {
    marginTop: 10,
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  readyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  readyTitle: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  readyGhostBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  readyGhostText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  /* ── Birincil işlemler ── */
  primaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  primaryPosShell: {
    flex: 1,
    borderRadius: 18,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.26,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryPosInner: {
    height: 58,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  primaryIconBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  primaryTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.2,
    color: '#ffffff',
  },
  primarySub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.82)',
    marginTop: 1,
  },
  primaryNeg: {
    flex: 1,
    height: 58,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  primaryNegBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── Atölye kısayolları ── */
  studioRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  studioCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 18,
    borderWidth: 1,
    padding: 10,
  },
  studioIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  studioSub: {
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 1,
  },

  /* ── Bölüm başlıkları ── */
  section: { marginTop: 20 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 11,
    paddingHorizontal: 2,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  kickerDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  kickerText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  editPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },

  /* ── Hızlı davranış kartları ── */
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  quickCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  quickEmoji: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  quickStars: {
    fontSize: 11,
    fontWeight: '900',
    marginTop: 2,
  },

  /* ── Son hareketler ── */
  historyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  historyLinkText: {
    fontSize: 12,
    fontWeight: '800',
  },
  activityShell: {
    borderRadius: 20,
  },
  activityInner: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  activityEmpty: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 22,
    gap: 9,
  },
  activityEmptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityEmptyText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  recEmoji: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recBody: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  recTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  recMeta: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  recDelta: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  recDeltaText: {
    fontSize: 12,
    fontWeight: '900',
  },

  /* ── Modal iskeleti ── */
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetPanel: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    maxHeight: '88%',
  },
  sheetPanelTall: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    maxHeight: '92%',
  },
  sheetGrip: {
    alignSelf: 'center',
    width: 40,
    height: 4.5,
    borderRadius: 3,
    marginBottom: 10,
  },
  sheetHeadPad: {
    paddingHorizontal: 20,
  },
  sheetBody: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },

  /* ── Segment kontrolü ── */
  segment: {
    flexDirection: 'row',
    borderRadius: 15,
    padding: 4,
    marginBottom: 14,
  },
  segmentCompact: { marginBottom: 10 },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '800',
  },

  /* ── Davranış sayfası ── */
  behaviorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  behaviorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
  },
  behaviorEmoji: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  behaviorTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    lineHeight: 16,
  },
  behaviorStars: {
    fontSize: 11,
    fontWeight: '900',
    marginTop: 2,
  },
  starAmountsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  starAmountBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starAmountText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
  },
  customNoteInput: { flex: 1 },
  addCustomBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCustomText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },

  /* ── Hazır davranış atölyesi ── */
  manageRoot: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  manageCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  manageCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  manageCardLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  presetInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  presetTitleInput: { flex: 1 },
  presetStarsInput: {
    width: 54,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
  },
  pickerHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 11,
  },
  pickerHintText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
  },
  pickerHintAction: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  manageFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  manageTabs: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
  },
  manageTab: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageTabText: {
    fontSize: 12,
    fontWeight: '800',
  },
  resetLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  resetLinkText: {
    fontSize: 12,
    fontWeight: '800',
  },
  manageList: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 8,
  },
  manageEmpty: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 22,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  reorderCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtn: { padding: 3 },
  manageEmoji: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageRowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  manageRowStars: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
  },
  rowIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── Ayar sayfası ── */
  rulePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  rulePreviewText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  manageLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  manageLinkIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageLinkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  /* ── Etiket geri alma sayfası ── */
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    borderWidth: 1,
    padding: 10,
    marginBottom: 14,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontSize: 24,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  stepperUnit: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  removeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  removeOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  removeOptionDesc: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  removeNoteInput: { marginBottom: 16 },

  /* ── Etiket dükkanı ── */
  shopPanel: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    height: '88%',
  },
  shopCustomToggle: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopCustomToggleText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  shopBody: {
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  shopKidRail: {
    gap: 8,
    paddingRight: 6,
    paddingBottom: 12,
  },
  shopKid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  shopKidAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopKidName: {
    fontSize: 12,
    fontWeight: '800',
  },
  shopKidStars: {
    fontSize: 10,
    fontWeight: '800',
    marginTop: 1,
  },
  shopPreview: {
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
  },
  shopPreviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 9,
  },
  shopPreviewTitle: {
    flex: 1,
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  shopPreviewStars: {
    color: '#fde047',
    fontSize: 12,
    fontWeight: '900',
  },
  customStickerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 9,
  },
  customStickerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customStickerTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  customStickerRow: {
    flexDirection: 'row',
    gap: 7,
  },
  customEmojiInput: {
    width: 50,
    paddingHorizontal: 0,
    textAlign: 'center',
    fontSize: 21,
  },
  customNameInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
  },
  customCostInput: {
    width: 56,
    paddingHorizontal: 0,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  shopCatRail: {
    gap: 7,
    paddingRight: 6,
    paddingBottom: 13,
  },
  shopCatPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopCatText: {
    fontSize: 12,
    fontWeight: '800',
  },
  shopEmpty: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  shopEmptyText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  shopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  shopCard: {
    width: '31.5%',
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 8,
    alignItems: 'center',
  },
  shopCardTop: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 20,
  },
  ownedPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 7,
  },
  ownedPillText: {
    fontSize: 10,
    fontWeight: '900',
  },
  customDelete: {
    width: 20,
    height: 20,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopEmoji: {
    fontSize: 31,
    marginVertical: 5,
  },
  shopName: {
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  pricePill: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  priceText: {
    fontSize: 10.5,
    fontWeight: '900',
  },
});
