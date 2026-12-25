import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { AppButton, Chip, EmptyState, HeaderAction, ProgressBar, ScreenHeader, SegmentedControl, TextField } from '../../components/ui';
import { useAppTheme } from '../../constants/theme';
import {
  Apple,
  ArrowLeft,
  Baby,
  Beef,
  BellRing,
  Cake,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coffee,
  Droplets,
  Edit2,
  Home,
  Layers,
  LayoutGrid,
  ListChecks,
  ListPlus,
  Milk,
  MoreVertical,
  Notebook,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  Wheat,
  X,
} from 'lucide-react-native';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  KeyboardAvoidingView,
  Modal,
  NativeModules,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShoppingItem, ShoppingList } from '../../lib/data';
import {
  addShoppingList,
  addShoppingListItemToList,
  addShoppingListItemsToList,
  clearBoughtItemsFromList,
  deleteMultipleShoppingListItemsFromList,
  deleteShoppingList,
  deleteShoppingListItemFromList,
  moveItemToBought,
  moveItemToPending,
  moveMultipleShoppingListItemsToBought,
  onShoppingListsUpdate,
  updateShoppingList,
} from '../../lib/dataService';
import { getNotificationsEnabled } from '../../lib/notificationService';

// ─── CATEGORY CONFIG ──────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<
  string,
  {
    icon: any;
    color: string;
    bgColor: string;
    lightBg: string;
    cardBg: string;
    cardText: string;
    solidBg: string;
    solidText: string;
    lightBorder: string;
  }
> = {
  'Meyve ve Sebze': {
    icon: Apple,
    color: '#16a34a',
    bgColor: '#dcfce7',
    lightBg: '#dcfce7',
    cardBg: '#f0fdf4',
    cardText: '#14532d',
    solidBg: '#22c55e',
    solidText: '#16a34a',
    lightBorder: '#86efac',
  },
  'Et ve Tavuk Ürünleri': {
    icon: Beef,
    color: '#dc2626',
    bgColor: '#fee2e2',
    lightBg: '#fee2e2',
    cardBg: '#fff1f2',
    cardText: '#7f1d1d',
    solidBg: '#ef4444',
    solidText: '#dc2626',
    lightBorder: '#fca5a5',
  },
  'Süt Ürünleri': {
    icon: Milk,
    color: '#2563eb',
    bgColor: '#dbeafe',
    lightBg: '#dbeafe',
    cardBg: '#eff6ff',
    cardText: '#1e3a8a',
    solidBg: '#3b82f6',
    solidText: '#2563eb',
    lightBorder: '#93c5fd',
  },
  'Unlu Mamüller': {
    icon: Wheat,
    color: '#d97706',
    bgColor: '#fef3c7',
    lightBg: '#fef3c7',
    cardBg: '#fffbeb',
    cardText: '#78350f',
    solidBg: '#f59e0b',
    solidText: '#d97706',
    lightBorder: '#fcd34d',
  },
  'Temel Gıda': {
    icon: Package,
    color: '#ea580c',
    bgColor: '#ffedd5',
    lightBg: '#ffedd5',
    cardBg: '#fff7ed',
    cardText: '#7c2d12',
    solidBg: '#f97316',
    solidText: '#ea580c',
    lightBorder: '#fdba74',
  },
  Atıştırmalık: {
    icon: Coffee,
    color: '#9333ea',
    bgColor: '#f3e8ff',
    lightBg: '#f3e8ff',
    cardBg: '#faf5ff',
    cardText: '#581c87',
    solidBg: '#a855f7',
    solidText: '#9333ea',
    lightBorder: '#d8b4fe',
  },
  İçecekler: {
    icon: Droplets,
    color: '#0891b2',
    bgColor: '#cffafe',
    lightBg: '#cffafe',
    cardBg: '#ecfeff',
    cardText: '#164e63',
    solidBg: '#06b6d4',
    solidText: '#0891b2',
    lightBorder: '#67e8f9',
  },
  'Dondurulmuş Gıdalar': {
    icon: Package,
    color: '#0284c7',
    bgColor: '#e0f2fe',
    lightBg: '#e0f2fe',
    cardBg: '#f0f9ff',
    cardText: '#0c4a6e',
    solidBg: '#0ea5e9',
    solidText: '#0284c7',
    lightBorder: '#7dd3fc',
  },
  'Temizlik Ürünleri': {
    icon: Droplets,
    color: '#0d9488',
    bgColor: '#ccfbf1',
    lightBg: '#ccfbf1',
    cardBg: '#f0fdfa',
    cardText: '#134e4a',
    solidBg: '#14b8a6',
    solidText: '#0d9488',
    lightBorder: '#5eead4',
  },
  'Kişisel Bakım': {
    icon: Star,
    color: '#db2777',
    bgColor: '#fce7f3',
    lightBg: '#fce7f3',
    cardBg: '#fdf2f8',
    cardText: '#831843',
    solidBg: '#ec4899',
    solidText: '#db2777',
    lightBorder: '#f9a8d4',
  },
  'Bebek Ürünleri': {
    icon: Baby,
    color: '#7c3aed',
    bgColor: '#ede9fe',
    lightBg: '#ede9fe',
    cardBg: '#f5f3ff',
    cardText: '#4c1d95',
    solidBg: '#8b5cf6',
    solidText: '#7c3aed',
    lightBorder: '#c4b5fd',
  },
  Diğer: {
    icon: ShoppingBag,
    color: '#64748b',
    bgColor: '#f1f5f9',
    lightBg: '#f1f5f9',
    cardBg: '#f8fafc',
    cardText: '#334155',
    solidBg: '#94a3b8',
    solidText: '#64748b',
    lightBorder: '#cbd5e1',
  },
};

const CATEGORY_ORDER = [
  'Meyve ve Sebze',
  'Et ve Tavuk Ürünleri',
  'Süt Ürünleri',
  'Unlu Mamüller',
  'Temel Gıda',
  'Atıştırmalık',
  'İçecekler',
  'Dondurulmuş Gıdalar',
  'Temizlik Ürünleri',
  'Kişisel Bakım',
  'Bebek Ürünleri',
  'Diğer',
];
const CATEGORY_SHORT: Record<string, string> = {
  'Meyve ve Sebze': 'Meyve/Sebze',
  'Et ve Tavuk Ürünleri': 'Et/Tavuk',
  'Süt Ürünleri': 'Süt',
  'Unlu Mamüller': 'Unlu',
  'Temel Gıda': 'Temel Gıda',
  Atıştırmalık: 'Atıştırmalık',
  İçecekler: 'İçecek',
  'Dondurulmuş Gıdalar': 'Donuk',
  'Temizlik Ürünleri': 'Temizlik',
  'Kişisel Bakım': 'Bakım',
  'Bebek Ürünleri': 'Bebek',
  Diğer: 'Diğer',
};
const CATEGORIES = Object.keys(CATEGORY_CONFIG);

// ─── THEME CONFIG ─────────────────────────────────────────────────────────────
const LIST_THEMES: Record<
  string,
  {
    id: string;
    label: string;
    gradient: [string, string];
    solidBg: string;
    pageBg: string;
    darkPageBg: string;
    divider: string;
    darkDivider: string;
  }
> = {
  indigo: {
    id: 'indigo',
    label: 'Mor',
    gradient: ['#4f46e5', '#8b5cf6'],
    solidBg: '#6366f1',
    pageBg: '#EFF1FF',
    darkPageBg: '#0E1226',
    divider: '#DFE3FC',
    darkDivider: 'rgba(129, 140, 248, 0.16)',
  },
  emerald: {
    id: 'emerald',
    label: 'Yeşil',
    gradient: ['#059669', '#14b8a6'],
    solidBg: '#10b981',
    pageBg: '#EBFDF6',
    darkPageBg: '#081D18',
    divider: '#CCF4E4',
    darkDivider: 'rgba(52, 211, 153, 0.16)',
  },
  rose: {
    id: 'rose',
    label: 'Pembe',
    gradient: ['#f43f5e', '#c026d3'],
    solidBg: '#f43f5e',
    pageBg: '#FFF0F5',
    darkPageBg: '#220E19',
    divider: '#FCDCE8',
    darkDivider: 'rgba(251, 113, 133, 0.16)',
  },
  amber: {
    id: 'amber',
    label: 'Sarı',
    gradient: ['#f59e0b', '#ea580c'],
    solidBg: '#f59e0b',
    pageBg: '#FFF7E8',
    darkPageBg: '#201609',
    divider: '#FBE5C0',
    darkDivider: 'rgba(251, 191, 36, 0.16)',
  },
  cyan: {
    id: 'cyan',
    label: 'Mavi',
    gradient: ['#06b6d4', '#2563eb'],
    solidBg: '#0891b2',
    pageBg: '#ECFAFF',
    darkPageBg: '#081926',
    divider: '#CCEFFE',
    darkDivider: 'rgba(34, 211, 238, 0.16)',
  },
  fuchsia: {
    id: 'fuchsia',
    label: 'Fuşya',
    gradient: ['#d946ef', '#7c3aed'],
    solidBg: '#d946ef',
    pageBg: '#FDF0FF',
    darkPageBg: '#1D0F28',
    divider: '#F4DAFC',
    darkDivider: 'rgba(232, 121, 249, 0.16)',
  },
};

const LIST_ICONS: Record<string, any> = {
  ShoppingCart,
  Home,
  ListChecks,
  Cake,
  Notebook,
  ShoppingBag,
};

// ─── SUGGESTIONS ──────────────────────────────────────────────────────────────
const defaultShoppingItems = [
  'Süt',
  'Ekmek',
  'Yumurta',
  'Peynir',
  'Zeytin',
  'Domates',
  'Salatalık',
  'Biber',
  'Soğan',
  'Sarımsak',
  'Patates',
  'Elma',
  'Muz',
  'Portakal',
  'Limon',
  'Tavuk',
  'Kıyma',
  'Balık',
  'Pirinç',
  'Bulgur',
  'Makarna',
  'Salça',
  'Sıvı Yağ',
  'Tereyağı',
  'Un',
  'Şeker',
  'Tuz',
  'Çay',
  'Kahve',
  'Yoğurt',
  'Su',
  'Meyve Suyu',
  'Deterjan',
  'Çamaşır Suyu',
  'Bulaşık Deterjanı',
  'Şampuan',
  'Sabun',
  'Diş Macunu',
  'Tuvalet Kağıdı',
  'Kağıt Havlu',
];

const QUICK_ADD_STAPLES: { name: string; emoji: string }[] = [
  { name: 'Süt', emoji: '🥛' },
  { name: 'Ekmek', emoji: '🍞' },
  { name: 'Yumurta', emoji: '🥚' },
  { name: 'Peynir', emoji: '🧀' },
  { name: 'Domates', emoji: '🍅' },
  { name: 'Salatalık', emoji: '🥒' },
  { name: 'Yoğurt', emoji: '🥣' },
  { name: 'Su', emoji: '💧' },
  { name: 'Elma', emoji: '🍎' },
  { name: 'Muz', emoji: '🍌' },
  { name: 'Çay', emoji: '🫖' },
  { name: 'Makarna', emoji: '🍝' },
  { name: 'Pirinç', emoji: '🍚' },
  { name: 'Tavuk', emoji: '🍗' },
];

// ─── QUICK BULK PRESETS ───────────────────────────────────────────────────────
const QUICK_PACKS: { id: string; label: string; emoji: string; items: string[] }[] = [
  { id: 'kahvalti', label: 'Kahvaltılık', emoji: '🧀', items: ['Ekmek', 'Süt', 'Yumurta', 'Peynir', 'Zeytin', 'Tereyağı', 'Domates', 'Salatalık'] },
  { id: 'manav', label: 'Manav', emoji: '🥬', items: ['2 kg Domates', '1 kg Salatalık', '1 kg Patates', '1 kg Soğan', '500 g Biber', '1 kg Elma', '1 kg Muz'] },
  { id: 'temel', label: 'Temel Gıda', emoji: '🍝', items: ['Pirinç', 'Bulgur', 'Makarna', 'Salça', 'Sıvı Yağ', 'Un', 'Şeker', 'Çay'] },
  { id: 'temizlik', label: 'Temizlik', emoji: '🧼', items: ['Deterjan', 'Bulaşık Deterjanı', 'Tuvalet Kağıdı', 'Kağıt Havlu', 'Sıvı Sabun', 'Şampuan'] },
];

const QUICK_QTY_CHIPS = ['1 adet', '2 adet', '500 g', '1 kg', '2 kg', '1 lt', '1 paket'];

// ─── PARSER ───────────────────────────────────────────────────────────────────
function parseShoppingItem(rawText: string): { name: string; quantity?: string; category: string }[] {
  const parts = rawText
    .split(/[\n,;]+/)
    .map((p) => p.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
  return parts.map((part) => {
    const qtyRegex = /^(\d+(?:\.\d+)?\s*(?:kg|g|kilo|gram|adet|paket|lt|litre|şişe|bardak|koli|l|ml)?)\s+(.+)$/i;
    const qtyRegexEnd = /^(.+?)\s+(\d+(?:\.\d+)?\s*(?:kg|g|kilo|gram|adet|paket|lt|litre|şişe|bardak|koli|l|ml)?)$/i;
    let name = part;
    let quantity = '';
    let match = part.match(qtyRegex);
    if (match) {
      quantity = match[1].trim();
      name = match[2].trim();
    } else {
      match = part.match(qtyRegexEnd);
      if (match) {
        name = match[1].trim();
        quantity = match[2].trim();
      }
    }
    const lowerName = name.toLowerCase();
    let category = 'Diğer';

    const keywords: Record<string, Array<[string, boolean]>> = {
      'Meyve ve Sebze': [
        ['elma', false],
        ['armut', false],
        ['muz', false],
        ['çilek', false],
        ['karpuz', false],
        ['kavun', false],
        ['portakal', false],
        ['mandalina', false],
        ['limon', false],
        ['domates', false],
        ['salatalık', false],
        ['biber', false],
        ['patates', false],
        ['soğan', false],
        ['sarımsak', false],
        ['havuç', false],
        ['ıspanak', false],
        ['marul', false],
        ['lahana', false],
        ['pırasa', false],
        ['kabak', false],
        ['patlıcan', false],
        ['brokoli', false],
        ['mantar', false],
        ['yeşillik', false],
        ['sebze', false],
        ['meyve', false],
        ['turp', false],
        ['kereviz', false],
        ['enginar', false],
        ['maydanoz', false],
        ['dereotu', false],
        ['roka', false],
      ],
      'Süt Ürünleri': [
        ['süt', false],
        ['peynir', false],
        ['yoğurt', false],
        ['tereyağı', false],
        ['kaymak', false],
        ['krema', false],
        ['kefir', false],
        ['ayran', false],
        ['kaşar', false],
        ['lor', false],
        ['süzme', false],
        ['labne', false],
        ['margarin', false],
      ],
      'Et ve Tavuk Ürünleri': [
        ['et', true],
        ['kıyma', false],
        ['tavuk', false],
        ['pirzola', false],
        ['bonfile', false],
        ['köfte', false],
        ['sosis', false],
        ['salam', false],
        ['sucuk', false],
        ['pastırma', false],
        ['hindi', false],
        ['balık', false],
        ['somon', false],
        ['levrek', false],
        ['karides', false],
        ['dana', false],
        ['kuzu', false],
        ['biftek', false],
        ['yumurta', false],
      ],
      'Unlu Mamüller': [
        ['ekmek', false],
        ['pide', false],
        ['simit', false],
        ['poğaça', false],
        ['açma', false],
        ['börek', false],
        ['çörek', false],
        ['kurabiye', false],
        ['kek', false],
        ['yufka', false],
        ['milföy', false],
        ['tost', false],
        ['galeta', false],
        ['gevrek', false],
      ],
      'Temel Gıda': [
        ['pirinç', false],
        ['bulgur', false],
        ['makarna', false],
        ['salça', false],
        ['zeytinyağı', false],
        ['sıvı yağ', false],
        ['zeytin', false],
        ['un', true],
        ['şeker', false],
        ['tuz', true],
        ['mercimek', false],
        ['nohut', false],
        ['fasulye', false],
        ['baharat', false],
        ['ketçap', false],
        ['mayonez', false],
        ['sirke', false],
        ['sos', false],
        ['konserve', false],
        ['yağ', true],
      ],
      Atıştırmalık: [
        ['çikolata', false],
        ['gofret', false],
        ['bisküvi', false],
        ['kraker', false],
        ['cips', false],
        ['kuruyemiş', false],
        ['fındık', false],
        ['fıstık', false],
        ['ceviz', false],
        ['badem', false],
        ['leblebi', false],
        ['çekirdek', false],
        ['gummy', false],
      ],
      İçecekler: [
        ['meyve suyu', false],
        ['soda', false],
        ['gazoz', false],
        ['kola', false],
        ['kahve', false],
        ['çay', false],
        ['limonata', false],
        ['enerji içeceği', false],
        ['su', true],
      ],
      'Dondurulmuş Gıdalar': [
        ['dondurma', false],
        ['dondurulmuş', false],
        ['frozen', false],
        ['pizza', false],
        ['mantı', false],
        ['kroket', false],
      ],
      'Temizlik Ürünleri': [
        ['deterjan', false],
        ['çamaşır suyu', false],
        ['yumuşatıcı', false],
        ['sıvı sabun', false],
        ['tuvalet kağıdı', false],
        ['kağıt havlu', false],
        ['çöp torbası', false],
        ['çöp poşeti', false],
        ['bulaşık', false],
        ['temizlik', false],
        ['yer bezi', false],
        ['sünger', false],
        ['klozet', false],
        ['tuvalet', false],
        ['çamaşır', false],
        ['ütü suyu', false],
      ],
      'Kişisel Bakım': [
        ['şampuan', false],
        ['duş jeli', false],
        ['saç kremi', false],
        ['deodorant', false],
        ['krem', false],
        ['losyon', false],
        ['diş fırçası', false],
        ['diş macunu', false],
        ['sabun', false],
        ['parfüm', false],
        ['makyaj', false],
        ['ruj', false],
        ['fondöten', false],
        ['maskara', false],
        ['tıraş', false],
      ],
      'Bebek Ürünleri': [
        ['bebek', false],
        ['bez', false],
        ['pişik', false],
        ['mama', false],
        ['biberon', false],
        ['emzik', false],
      ],
    };

    const isWordMatch = (text: string, word: string) => {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-zA-ZğüşıöçĞÜŞİÖÇ])${escaped}([^a-zA-ZğüşıöçĞÜŞİÖÇ]|$)`, 'i').test(text);
    };

    for (const [catName, pairs] of Object.entries(keywords)) {
      if (pairs.some(([word, exact]) => (exact ? isWordMatch(lowerName, word) : lowerName.includes(word)))) {
        category = catName;
        break;
      }
    }
    return { name, ...(quantity ? { quantity } : {}), category };
  });
}

export default function ShoppingScreen() {
  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'pending' | 'done'>('all');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListIcon, setNewListIcon] = useState('ShoppingCart');
  const [newListColor, setNewListColor] = useState('indigo');
  const [editingList, setEditingList] = useState<ShoppingList | null>(null);

  const [detailTab, setDetailTab] = useState<'pending' | 'bought'>('pending');
  const [inlineInput, setInlineInput] = useState('');
  const [inlineFocused, setInlineFocused] = useState(false);
  const [pendingLayout, setPendingLayout] = useState<'list' | 'grid'>('list');
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());
  const [newItemName, setNewItemName] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Diğer');
  const [isCategorySelectorOpen, setIsCategorySelectorOpen] = useState(false);
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('single');
  const [bulkInputText, setBulkInputText] = useState('');
  const [bulkPickedChips, setBulkPickedChips] = useState<string[]>([]);
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isBatchWorking, setIsBatchWorking] = useState(false);

  const [isOptionsModalOpen, setIsOptionsModalOpen] = useState(false);
  const [selectedMenuList, setSelectedMenuList] = useState<ShoppingList | null>(null);
  const [strikedItemIds, setStrikedItemIds] = useState<Set<string>>(new Set());

  // Widget & Pinned Notification state
  const [isWidgetModalOpen, setIsWidgetModalOpen] = useState(false);
  const [widgetListId, setWidgetListId] = useState<string | null>(null);
  const [pinnedNotifListId, setPinnedNotifListId] = useState<string | null>(null);
  const pinnedNotifIdRef = useRef<string | null>(null);
  const lastShoppingWidgetHashRef = useRef('');
  // Optimistic additions not yet confirmed by Firestore onSnapshot (listId -> Map<itemId, ShoppingItem>)
  const pendingOptimisticAddsRef = useRef<Map<string, Map<string, ShoppingItem>>>(new Map());

  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isLandscape = winWidth > winHeight;
  const isTablet = Math.min(winWidth, winHeight) >= 600;
  const isTabletLandscape = isTablet && isLandscape;

  const insets = useSafeAreaInsets();
  const bottomTabOffset = (insets.bottom > 0 ? insets.bottom + 8 : Platform.OS === 'ios' ? 20 : 12) + 60;

  const { theme: appTheme, isDark, colors } = useAppTheme();

  const bg = appTheme.bg;
  const cardBg = appTheme.card;
  const cardBorder = appTheme.cardBorder;
  const textPrimary = appTheme.textPrimary;
  const textSecondary = appTheme.textSecondary;
  const textMuted = appTheme.textMuted;

  useEffect(() => {
    let unsubscribe: any;
    try {
      unsubscribe = onShoppingListsUpdate((data: ShoppingList[]) => {
        const merged = data.map((list) => {
          const pendingMap = pendingOptimisticAddsRef.current.get(list.id);
          if (!pendingMap || pendingMap.size === 0) return list;
          const serverIds = new Set<string>([
            ...(list.items || []).map((i) => i.id),
            ...(list.boughtItems || []).map((i) => i.id),
          ]);
          const unconfirmed: ShoppingItem[] = [];
          pendingMap.forEach((optItem, optId) => {
            if (serverIds.has(optId)) {
              pendingMap.delete(optId);
            } else {
              unconfirmed.push(optItem);
            }
          });
          if (pendingMap.size === 0) {
            pendingOptimisticAddsRef.current.delete(list.id);
          }
          return unconfirmed.length > 0
            ? { ...list, items: [...unconfirmed, ...(list.items || [])] }
            : list;
        });
        setLists(merged);
        setLoading(false);
        try {
          if (Platform.OS === 'android' && typeof NativeModules.WidgetModule?.setShoppingData === 'function') {
            const payload = JSON.stringify(
              data.map((list) => ({
                id: list.id,
                name: list.name,
                items: (list.items || []).map((item) => ({
                  id: item.id,
                  name: item.name,
                  isBought: item.isBought || false,
                  quantity: item.quantity || '',
                })),
              }))
            );
            if (payload !== lastShoppingWidgetHashRef.current) {
              lastShoppingWidgetHashRef.current = payload;
              NativeModules.WidgetModule.setShoppingData(payload);
            }
          }
        } catch (err) {
          console.log('Widget sync error', err);
        }
      });
    } catch (e) {
      console.log('Error fetching shopping lists:', e);
      setLoading(false);
    }

    const syncPendingFromWidget = () => {
      if (Platform.OS === 'android' && typeof NativeModules.WidgetHelper?.getPendingBoughtItems === 'function') {
        NativeModules.WidgetHelper.getPendingBoughtItems()
          .then((jsonStr: string) => {
            if (jsonStr && jsonStr !== '[]') {
              try {
                const pendingItems = JSON.parse(jsonStr);
                if (pendingItems?.length > 0) {
                  pendingItems.forEach((pi: any) => {
                    if (pi.listId && pi.id) moveItemToBought(pi.listId, pi.id);
                  });
                  if (typeof NativeModules.WidgetHelper?.clearPendingBoughtItems === 'function') {
                    NativeModules.WidgetHelper.clearPendingBoughtItems();
                  }
                }
              } catch {}
            }
          })
          .catch(console.error);
      }
    };

    syncPendingFromWidget();

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncPendingFromWidget();
    });

    return () => {
      appStateSub.remove();
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Keep Android Sticky Notification Widget live-synced when enabled
  useEffect(() => {
    const updateStickyNotif = async () => {
      if (pinnedNotifListId && !(await getNotificationsEnabled())) {
        if (pinnedNotifIdRef.current) {
          await Notifications.dismissNotificationAsync(pinnedNotifIdRef.current).catch(() => {});
          pinnedNotifIdRef.current = null;
        }
        setPinnedNotifListId(null);
        return;
      }
      if (!pinnedNotifListId) return;
      const targetList = lists.find((l) => l.id === pinnedNotifListId);
      const pending = (targetList?.items || []).filter((i) => !i.isBought);

      if (pinnedNotifIdRef.current) {
        await Notifications.dismissNotificationAsync(pinnedNotifIdRef.current).catch(() => {});
        pinnedNotifIdRef.current = null;
      }

      if (!targetList || pending.length === 0) {
        setPinnedNotifListId(null);
        return;
      }

      const previewLines = pending
        .slice(0, 8)
        .map((it) => `• ${it.name}${it.quantity ? ` (${it.quantity})` : ''}`)
        .join('\n');
      const extra = pending.length > 8 ? `\n+${pending.length - 8} ürün daha...` : '';

      const id = await Notifications.scheduleNotificationAsync({
        identifier: 'ailem-shopping-widget-notif',
        content: {
          title: `🛒 ${targetList.name} (${pending.length} ürün)`,
          body: `${previewLines}${extra}`,
          sticky: true,
          autoDismiss: false,
          data: { route: '/(tabs)/shopping' },
        },
        trigger: null,
      }).catch(() => null);

      if (id) pinnedNotifIdRef.current = id;
    };

    updateStickyNotif();
  }, [lists, pinnedNotifListId]);

  const sortedLists = useMemo(() => {
    return [...lists].sort((a, b) => {
      const oA = a.order ?? 0;
      const oB = b.order ?? 0;
      if (oA !== oB) return oA - oB;
      return (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    });
  }, [lists]);

  const filteredLists = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return sortedLists.filter((l) => {
      const items = l.items || [];
      const bought = l.boughtItems || [];
      const total = items.length + bought.length;
      if (listFilter === 'pending' && items.length === 0) return false;
      if (listFilter === 'done' && !(total > 0 && items.length === 0)) return false;
      if (!q) return true;
      if (l.name.toLowerCase().includes(q)) return true;
      return (
        items.some((i) => i.name.toLowerCase().includes(q)) ||
        bought.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [sortedLists, listSearch, listFilter]);

  const selectedList = useMemo(() => lists.find((l) => l.id === selectedListId) || null, [lists, selectedListId]);

  const historicalItems = useMemo(() => {
    const items = new Set<string>();
    lists.forEach((l) => {
      (l.items || []).forEach((i) => items.add(i.name));
      (l.boughtItems || []).forEach((i) => items.add(i.name));
    });
    return Array.from(items);
  }, [lists]);

  const suggestions = useMemo(() => {
    if (!newItemName.trim()) return [];
    const q = newItemName.toLowerCase();
    const hist = historicalItems.filter((i) => i.toLowerCase().startsWith(q)).slice(0, 3);
    const def = defaultShoppingItems.filter((i) => i.toLowerCase().startsWith(q) && !hist.includes(i)).slice(0, 3);
    return [...hist, ...def];
  }, [newItemName, historicalItems]);

  const inlineSuggestions = useMemo(() => {
    const q = inlineInput.trim().toLowerCase();
    if (!q) return [];
    const existingNames = new Set((selectedList?.items || []).map((i) => i.name.toLowerCase()));
    const pool = [...historicalItems, ...defaultShoppingItems.filter((d) => !historicalItems.includes(d))];
    return pool.filter((name) => name.toLowerCase().includes(q) && !existingNames.has(name.toLowerCase())).slice(0, 6);
  }, [inlineInput, historicalItems, selectedList]);

  const quickEmojiStaples = useMemo(() => {
    const existingNames = new Set((selectedList?.items || []).map((i) => i.name.toLowerCase()));
    return QUICK_ADD_STAPLES.filter((s) => !existingNames.has(s.name.toLowerCase()));
  }, [selectedList]);

  const widgetTargetList = useMemo(
    () => lists.find((l) => l.id === (widgetListId || selectedListId)) || sortedLists[0] || null,
    [lists, widgetListId, selectedListId, sortedLists]
  );

  const openWidgetModal = (listId?: string) => {
    setWidgetListId(listId || selectedListId || sortedLists[0]?.id || null);
    setIsWidgetModalOpen(true);
  };

  const handleRequestPinAndroidWidget = async () => {
    if (Platform.OS !== 'android') {
      notify('Bilgi', 'Ana ekran widget ekleme Android cihazlarda desteklenir.');
      return;
    }
    if (!NativeModules.WidgetModule?.requestPinWidget) {
      notify(
        'APK / Geliştirme Derlemesi Gerekli',
        'Android ana ekran widget\'ı Expo Go içinde açılamaz. "npx expo run:android" veya EAS APK kurduğunuzda bu buton doğrudan telefonunuzun ana ekranına widget ekler.\n\nExpo Go\'da hemen kullanmak için aşağıdaki "Bildirim Çubuğuna Sabitle" özelliğini açabilirsiniz!'
      );
      return;
    }
    try {
      const ok = await NativeModules.WidgetModule.requestPinWidget();
      if (!ok) {
        notify(
          'Manuel Ekleme',
          'Başlatıcınız otomatik sabitlemeyi desteklemiyorsa ana ekrana basılı tutup "Widget\'lar" → "Ailem Alışveriş Listesi"ni ekleyebilirsiniz.'
        );
      }
    } catch (err: any) {
      notify('Hata', err?.message || 'Widget eklenemedi.');
    }
  };

  const handleToggleStickyNotification = async (targetList: ShoppingList | null) => {
    if (!targetList) return;
    if (!(await getNotificationsEnabled())) {
      notify('Bildirimler Kapalı', 'Bildirim çubuğuna sabitlemek için Ayarlar bölümünden bildirimleri açın.');
      return;
    }
    if (pinnedNotifListId === targetList.id) {
      if (pinnedNotifIdRef.current) {
        await Notifications.dismissNotificationAsync(pinnedNotifIdRef.current).catch(() => {});
        pinnedNotifIdRef.current = null;
      }
      setPinnedNotifListId(null);
      return;
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      notify('Bildirim İzni Gerekli', 'Bildirim çubuğuna listeyi sabitlemek için bildirim izni verin.');
      return;
    }
    setPinnedNotifListId(targetList.id);
  };

  const handleSaveList = async () => {
    if (!newListName.trim()) return;
    try {
      if (editingList) {
        await updateShoppingList(editingList.id, { name: newListName.trim(), icon: newListIcon, colorId: newListColor });
        setEditingList(null);
      } else {
        await addShoppingList(newListName.trim(), newListIcon, newListColor);
      }
      setNewListName('');
      setIsCreateModalOpen(false);
    } catch (e) {
      console.error(e);
    }
  };

  const runDeleteList = async (id: string) => {
    try {
      await deleteShoppingList(id);
      if (selectedListId === id) setSelectedListId(null);
      setIsOptionsModalOpen(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteList = async (id: string) => {
    if (Platform.OS === 'web') {
      if (window.confirm('Bu liste ve tüm ürünleri kalıcı olarak silinecek. Emin misiniz?')) {
        await runDeleteList(id);
      }
      return;
    }
    Alert.alert('Listeyi Sil', 'Bu liste ve tüm ürünleri kalıcı olarak silinecek.', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => { void runDeleteList(id); },
      },
    ]);
  };

  const handleMoveList = async (list: ShoppingList, dir: 'up' | 'down') => {
    const idx = sortedLists.findIndex((l) => l.id === list.id);
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sortedLists.length) return;
    const targetList = sortedLists[targetIdx];
    try {
      await updateShoppingList(list.id, { order: targetList.order ?? targetIdx });
      await updateShoppingList(targetList.id, { order: list.order ?? idx });
      setIsOptionsModalOpen(false);
    } catch (e) {
      console.error(e);
    }
  };

  const buildOptimisticItems = (entries: Array<{ name: string; category: string; quantity?: string }>): ShoppingItem[] => {
    const now = Date.now();
    return entries.map((e, idx) => ({
      id: `${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name: e.name,
      category: e.category,
      quantity: e.quantity || '',
      isBought: false,
      createdAt: new Date(now + idx).toISOString(),
    }));
  };

  const enqueueOptimisticAdd = (listId: string, itemsToAdd: ShoppingItem[]) => {
    if (itemsToAdd.length === 0) return;
    let map = pendingOptimisticAddsRef.current.get(listId);
    if (!map) {
      map = new Map();
      pendingOptimisticAddsRef.current.set(listId, map);
    }
    itemsToAdd.forEach((item) => map!.set(item.id, item));
    setLists((prev) =>
      prev.map((l) => (l.id === listId ? { ...l, items: [...itemsToAdd, ...(l.items || [])] } : l))
    );
  };

  const rollbackOptimisticAdd = (listId: string, itemIds: string[]) => {
    const map = pendingOptimisticAddsRef.current.get(listId);
    if (map) {
      itemIds.forEach((id) => map.delete(id));
      if (map.size === 0) pendingOptimisticAddsRef.current.delete(listId);
    }
    const idSet = new Set(itemIds);
    setLists((prev) =>
      prev.map((l) => (l.id === listId ? { ...l, items: (l.items || []).filter((i) => !idSet.has(i.id)) } : l))
    );
  };

  const handleAddItem = (customName?: string, fromInline = false, keepOpen = false) => {
    const inputName = customName ?? (fromInline ? inlineInput : newItemName);
    const targetListId = selectedListId;
    if (!inputName.trim() || !targetListId) return;

    let itemsToAdd: ShoppingItem[];
    if (inputName.includes(',') || inputName.includes('\n')) {
      const parsedList = parseShoppingItem(inputName);
      if (parsedList.length === 0) return;
      itemsToAdd = buildOptimisticItems(parsedList);
    } else {
      let category = fromInline ? 'Diğer' : selectedCategory;
      let quantity = fromInline ? '' : newItemQuantity.trim();
      let name = inputName.trim();
      const parsed = parseShoppingItem(inputName)[0];
      if (parsed) {
        if (category === 'Diğer') category = parsed.category;
        if (!quantity && parsed.quantity) quantity = parsed.quantity;
        name = parsed.name;
      }
      itemsToAdd = buildOptimisticItems([{ name, category, quantity }]);
    }

    // Clear inputs & close modal immediately without waiting for network
    if (fromInline) {
      setInlineInput('');
    } else {
      setNewItemName('');
      setNewItemQuantity('');
      setSelectedCategory('Diğer');
      if (!keepOpen) setIsAddItemOpen(false);
    }

    enqueueOptimisticAdd(targetListId, itemsToAdd);

    const writePromise =
      itemsToAdd.length === 1
        ? addShoppingListItemToList(targetListId, itemsToAdd[0])
        : addShoppingListItemsToList(targetListId, itemsToAdd);

    writePromise.catch((e) => {
      console.error(e);
      rollbackOptimisticAdd(targetListId, itemsToAdd.map((i) => i.id));
      if (Platform.OS === 'web') window.alert('Ürün kaydedilemedi. İnternet bağlantınızı kontrol edin.');
      else Alert.alert('Hata', 'Ürün kaydedilemedi. İnternet bağlantınızı kontrol edin.');
    });
  };

  const bulkPreviewItems = useMemo(() => {
    const textEntries = bulkInputText.trim() ? parseShoppingItem(bulkInputText) : [];
    const chipEntries = bulkPickedChips.flatMap((c) => parseShoppingItem(c));
    const combined = [...textEntries];
    const seen = new Set(combined.map((i) => i.name.toLowerCase()));
    chipEntries.forEach((c) => {
      if (!seen.has(c.name.toLowerCase())) {
        seen.add(c.name.toLowerCase());
        combined.push(c);
      }
    });
    return combined;
  }, [bulkInputText, bulkPickedChips]);

  const handleBulkSubmit = () => {
    const targetListId = selectedListId;
    if (!targetListId || bulkPreviewItems.length === 0) return;

    const itemsToAdd = buildOptimisticItems(bulkPreviewItems);
    setBulkInputText('');
    setBulkPickedChips([]);
    setIsAddItemOpen(false);
    enqueueOptimisticAdd(targetListId, itemsToAdd);

    addShoppingListItemsToList(targetListId, itemsToAdd).catch((e) => {
      console.error(e);
      rollbackOptimisticAdd(targetListId, itemsToAdd.map((i) => i.id));
      if (Platform.OS === 'web') window.alert('Toplu ekleme sırasında bir sorun oluştu.');
      else Alert.alert('Hata', 'Toplu ekleme sırasında bir sorun oluştu.');
    });
  };

  const toggleBulkChip = (label: string) => {
    setBulkPickedChips((prev) => (prev.includes(label) ? prev.filter((p) => p !== label) : [...prev, label]));
  };

  const applyQuickPack = (packItems: string[]) => {
    setBulkPickedChips((prev) => {
      const next = new Set(prev);
      packItems.forEach((it) => next.add(it));
      return Array.from(next);
    });
  };

  const liveDetectedCategory = useMemo(() => {
    if (selectedCategory !== 'Diğer') return selectedCategory;
    if (!newItemName.trim()) return 'Diğer';
    return parseShoppingItem(newItemName)[0]?.category || 'Diğer';
  }, [newItemName, selectedCategory]);

  const openAddModal = (mode: 'single' | 'bulk' = 'single') => {
    setAddMode(mode);
    setNewItemName('');
    setNewItemQuantity('');
    setSelectedCategory('Diğer');
    setIsCategorySelectorOpen(false);
    setIsAddItemOpen(true);
  };

  const handleToggleItem = async (item: ShoppingItem) => {
    if (!selectedListId) return;
    try {
      item.isBought ? await moveItemToPending(selectedListId, item.id) : await moveItemToBought(selectedListId, item.id);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStrikeItem = (itemId: string) => {
    setStrikedItemIds((prev) => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  };

  const handleDeleteItem = async (item: ShoppingItem) => {
    if (!selectedListId) return;
    try {
      await deleteShoppingListItemFromList(selectedListId, item.id, item.isBought);
      setStrikedItemIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteAllStriked = async (ids: string[]) => {
    if (!selectedListId || ids.length === 0) return;
    setIsBatchWorking(true);
    try {
      await deleteMultipleShoppingListItemsFromList(selectedListId, ids, false);
      setStrikedItemIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsBatchWorking(false);
    }
  };

  const handleMoveAllStrikedToBought = async (ids: string[]) => {
    if (!selectedListId || ids.length === 0) return;
    setIsBatchWorking(true);
    try {
      await moveMultipleShoppingListItemsToBought(selectedListId, ids);
      setStrikedItemIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsBatchWorking(false);
    }
  };

  const clearBought = async () => {
    if (!selectedListId) return;
    try {
      await clearBoughtItemsFromList(selectedListId);
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearBoughtTab = () => {
    if (!selectedListId) return;
    if (Platform.OS === 'web') {
      if (window.confirm('Alınanlar sekmesindeki tüm ürünler kalıcı olarak silinecek. Emin misiniz?')) {
        void clearBought();
      }
      return;
    }
    Alert.alert('Alınanları Temizle', 'Alınanlar sekmesindeki tüm ürünler kalıcı olarak silinecek.', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => { void clearBought(); },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: bg }}>
        <LinearGradient
          colors={colors.primaryGradient}
          style={{ width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
        >
          <ActivityIndicator color="#ffffff" />
        </LinearGradient>
        <Text style={{ color: textMuted, fontWeight: '600', fontSize: 13, marginTop: 14 }}>Listeler yükleniyor...</Text>
      </View>
    );
  }

  // ─── DETAIL VIEW ──────────────────────────────────────────────────────────────
  const renderDetailView = () => {
    if (!selectedList) return null;
    const theme = LIST_THEMES[selectedList.colorId || 'indigo'] || LIST_THEMES.indigo;
    const pendingItems = [...(selectedList.items || [])].sort(
      (a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0)
    );
    const boughtItems = [...(selectedList.boughtItems || [])].sort(
      (a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0)
    );
    const total = pendingItems.length + boughtItems.length;
    const progress = total === 0 ? 0 : Math.round((boughtItems.length / total) * 100);
    const ListIcon = LIST_ICONS[selectedList.icon || 'ShoppingCart'] || ShoppingCart;

    const activeStrikedIds = pendingItems.filter((item) => strikedItemIds.has(item.id)).map((i) => i.id);
    const strikedCount = activeStrikedIds.length;

    // Sort pending items seamlessly by category order
    const categoryRank = (cat?: string) => {
      const idx = CATEGORY_ORDER.indexOf(cat && CATEGORY_CONFIG[cat] ? cat : 'Diğer');
      return idx === -1 ? CATEGORY_ORDER.length : idx;
    };
    const sortedPending = [...pendingItems].sort((a, b) => {
      const diff = categoryRank(a.category) - categoryRank(b.category);
      if (diff !== 0) return diff;
      return (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    });

    // Group pending items by category (keeps category order)
    const pendingGroups: { catName: string; cat: (typeof CATEGORY_CONFIG)[string]; items: ShoppingItem[] }[] = [];
    sortedPending.forEach((item) => {
      const catName = item.category && CATEGORY_CONFIG[item.category] ? item.category : 'Diğer';
      const lastGroup = pendingGroups[pendingGroups.length - 1];
      if (lastGroup && lastGroup.catName === catName) lastGroup.items.push(item);
      else pendingGroups.push({ catName, cat: CATEGORY_CONFIG[catName], items: [item] });
    });

    const visiblePendingItems = sortedPending.filter((item) => {
      const catName = item.category && CATEGORY_CONFIG[item.category] ? item.category : 'Diğer';
      return !collapsedCats.has(catName);
    });
    const visibleAllSelected = sortedPendingAllSelected(visiblePendingItems, strikedItemIds);
    const allCatsCollapsed = pendingGroups.length > 0 && pendingGroups.every((g) => collapsedCats.has(g.catName));

    const toggleCategory = (catName: string) => {
      const currentlyCollapsed = collapsedCats.has(catName);
      setCollapsedCats((prev) => {
        const next = new Set(prev);
        if (currentlyCollapsed) next.delete(catName);
        else next.add(catName);
        return next;
      });
      if (!currentlyCollapsed) {
        const group = pendingGroups.find((g) => g.catName === catName);
        if (group) {
          setStrikedItemIds((prev) => {
            const next = new Set(prev);
            group.items.forEach((it) => next.delete(it.id));
            return next;
          });
        }
      }
    };

    const toggleAllCats = () => {
      if (allCatsCollapsed) {
        setCollapsedCats(new Set());
      } else {
        setCollapsedCats(new Set(pendingGroups.map((g) => g.catName)));
        setStrikedItemIds(new Set());
      }
    };

    const accent = theme.solidBg;
    const pad = isTabletLandscape ? 14 : 16;

    const activeAddCat = selectedCategory !== 'Diğer' ? selectedCategory : liveDetectedCategory;
    const activeAddCatConfig = CATEGORY_CONFIG[activeAddCat] || CATEGORY_CONFIG['Diğer'];
    const ActiveAddCatIcon = activeAddCatConfig.icon;

    const submitInline = () => {
      if (!inlineInput.trim()) return;
      handleAddItem(undefined, true);
    };

    return (
      <View style={{ flex: 1, backgroundColor: bg }}>
        <ScreenHeader
          title={selectedList.name}
          subtitle={`${pendingItems.length} alınacak · ${boughtItems.length} alındı`}
          showBack={!isTabletLandscape}
          onBack={() => {
            setSelectedListId(null);
            setStrikedItemIds(new Set());
            setInlineInput('');
            setCollapsedCats(new Set());
          }}
          icon={<ListIcon size={17} color="#FFFFFF" />}
          iconColors={[theme.gradient[0], theme.gradient[1]]}
          right={
            <>
              <HeaderAction
                onPress={() => openWidgetModal(selectedList.id)}
                label="Alışveriş widget'ı"
                tint={accent}
                variant={pinnedNotifListId === selectedList.id ? 'solid' : 'soft'}
              >
                <LayoutGrid size={16} color={pinnedNotifListId === selectedList.id ? '#FFFFFF' : accent} />
              </HeaderAction>
              <HeaderAction
                onPress={() => {
                  setSelectedMenuList(selectedList);
                  setIsOptionsModalOpen(true);
                }}
                label="Liste seçenekleri"
                tint={accent}
                variant="soft"
              >
                <MoreVertical size={17} color={accent} />
              </HeaderAction>
            </>
          }
        />

        {/* Compact Progress + Tabs + Quick Add */}
        <View style={{ paddingHorizontal: pad, paddingTop: 0, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View style={{ flex: 1 }}>
              <ProgressBar value={progress} color={accent} height={5} />
            </View>
            <Text style={{ fontSize: 11, fontWeight: '900', color: accent, minWidth: 34, textAlign: 'right' }}>
              %{progress}
            </Text>
            <TouchableOpacity
              onPress={() => openAddModal('single')}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Detaylı ürün ekle"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 9,
                backgroundColor: isDark ? `${accent}1f` : `${accent}10`,
              }}
            >
              <ListPlus size={13} color={accent} />
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: accent }}>Detaylı</Text>
            </TouchableOpacity>
          </View>

          <SegmentedControl
            options={[
              { key: 'pending' as const, label: `Alınacaklar (${pendingItems.length})` },
              { key: 'bought' as const, label: `Alınanlar (${boughtItems.length})` },
            ]}
            value={detailTab}
            onChange={setDetailTab}
            accent={accent}
          />

          {detailTab === 'pending' && (
            <View style={{ gap: 7 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: cardBg,
                    borderWidth: inlineFocused ? 1.5 : 1,
                    borderColor: inlineFocused ? accent : cardBorder,
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 11,
                    gap: 7,
                  }}
                >
                  <ShoppingCart size={15} color={accent} />
                  <TextInput
                    value={inlineInput}
                    onChangeText={setInlineInput}
                    onFocus={() => setInlineFocused(true)}
                    onBlur={() => setInlineFocused(false)}
                    placeholder="Ürün ekle..."
                    placeholderTextColor={textMuted}
                    returnKeyType="done"
                    onSubmitEditing={submitInline}
                    blurOnSubmit={false}
                    autoCorrect={false}
                    style={{ flex: 1, fontSize: 14.5, fontWeight: '600', color: textPrimary, paddingVertical: 0 }}
                  />
                  {inlineInput.trim() ? (
                    <TouchableOpacity onPress={() => setInlineInput('')} hitSlop={8} accessibilityLabel="Girdiyi temizle">
                      <X size={15} color={textMuted} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={submitInline}
                  disabled={!inlineInput.trim()}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Ürünü listeye ekle"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    overflow: 'hidden',
                    opacity: inlineInput.trim() ? 1 : 0.45,
                    shadowColor: accent,
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: inlineInput.trim() ? 0.3 : 0,
                    shadowRadius: 6,
                    elevation: inlineInput.trim() ? 3 : 0,
                  }}
                >
                  <LinearGradient
                    colors={theme.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Plus size={21} color="#ffffff" strokeWidth={2.7} />
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {(inlineFocused || inlineInput.trim().length > 0) &&
                (inlineInput.trim() ? (
                  inlineSuggestions.length > 0 ? (
                    <ScrollView
                      horizontal
                      keyboardShouldPersistTaps="always"
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 7, paddingVertical: 1 }}
                    >
                      {inlineSuggestions.map((s) => (
                        <TouchableOpacity
                          key={s}
                          onPress={() => handleAddItem(s, true)}
                          activeOpacity={0.78}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: cardBg,
                            borderWidth: 1,
                            borderColor: cardBorder,
                          }}
                        >
                          <Search size={12} color={accent} />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}>{s}</Text>
                          <Plus size={12} color={accent} strokeWidth={2.8} />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  ) : null
                ) : quickEmojiStaples.length > 0 ? (
                  <ScrollView
                    horizontal
                    keyboardShouldPersistTaps="always"
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 7, paddingVertical: 1 }}
                  >
                    {quickEmojiStaples.map((staple) => (
                      <TouchableOpacity
                        key={staple.name}
                        onPress={() => handleAddItem(staple.name, true)}
                        activeOpacity={0.78}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                          paddingLeft: 9,
                          paddingRight: 8,
                          paddingVertical: 6,
                          borderRadius: 999,
                          backgroundColor: cardBg,
                          borderWidth: 1,
                          borderColor: cardBorder,
                        }}
                      >
                        <Text style={{ fontSize: 13 }}>{staple.emoji}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}>{staple.name}</Text>
                        <Plus size={12} color={accent} strokeWidth={2.8} />
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                ) : null)}
            </View>
          )}
        </View>

        {/* List Content */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: pad,
            paddingTop: 6,
            paddingBottom: bottomTabOffset + (detailTab === 'pending' && strikedCount > 0 ? 80 : 22),
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {detailTab === 'pending' ? (
            sortedPending.length === 0 ? (
              <EmptyState
                icon={<ListChecks size={26} color={accent} />}
                title="Alınacak ürün kalmadı"
                description="Yukarıdaki alandan yeni ürün ekleyebilir veya hızlı ekle çiplerini kullanabilirsin."
                accent={accent}
                action={
                  boughtItems.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => setDetailTab('bought')}
                      activeOpacity={0.8}
                      style={{
                        alignSelf: 'center',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 13,
                        backgroundColor: isDark ? `${accent}24` : `${accent}14`,
                      }}
                    >
                      <CheckCircle2 size={15} color={accent} />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: accent }}>Alınanları Gör ({boughtItems.length})</Text>
                    </TouchableOpacity>
                  ) : undefined
                }
              />
            ) : (
              <View>
                {sortedPending.length > 1 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 7, paddingHorizontal: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? appTheme.cardSubtle : '#eef2f7', borderRadius: 9, padding: 2, gap: 2 }}>
                        <TouchableOpacity
                          onPress={() => setPendingLayout('list')}
                          activeOpacity={0.78}
                          accessibilityRole="button"
                          accessibilityState={{ selected: pendingLayout === 'list' }}
                          accessibilityLabel="Satır görünümü"
                          style={{ width: 28, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: pendingLayout === 'list' ? cardBg : 'transparent' }}
                        >
                          <ListChecks size={14} color={pendingLayout === 'list' ? accent : textMuted} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setPendingLayout('grid')}
                          activeOpacity={0.78}
                          accessibilityRole="button"
                          accessibilityState={{ selected: pendingLayout === 'grid' }}
                          accessibilityLabel="İki sütun görünümü"
                          style={{ width: 28, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: pendingLayout === 'grid' ? cardBg : 'transparent' }}
                        >
                          <LayoutGrid size={14} color={pendingLayout === 'grid' ? accent : textMuted} />
                        </TouchableOpacity>
                      </View>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: textMuted }}>
                        {pendingLayout === 'grid' ? '2 sütun' : 'Liste'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                      {pendingGroups.length > 1 && (
                        <TouchableOpacity
                          onPress={toggleAllCats}
                          activeOpacity={0.75}
                          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                          accessibilityRole="button"
                          accessibilityLabel={allCatsCollapsed ? 'Tüm kategorileri aç' : 'Tüm kategorileri daralt'}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: textSecondary }}>
                            {allCatsCollapsed ? 'Tümünü Aç' : 'Tümünü Daralt'}
                          </Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={() => {
                          if (visibleAllSelected) setStrikedItemIds(new Set());
                          else setStrikedItemIds(new Set(visiblePendingItems.map((i) => i.id)));
                        }}
                        activeOpacity={0.75}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        accessibilityRole="button"
                        accessibilityLabel={visibleAllSelected ? 'Seçimi kaldır' : 'Tümünü seç'}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: accent }}>
                          {visibleAllSelected ? 'Seçimi Kaldır' : 'Tümünü Seç'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <View style={{ borderRadius: 18, backgroundColor: cardBg, borderWidth: 1, borderColor: cardBorder, overflow: 'hidden' }}>
                  {pendingGroups.map((group, groupIdx) => {
                    const CatIcon = group.cat.icon;
                    const collapsed = collapsedCats.has(group.catName);
                    return (
                      <View key={group.catName}>
                        <TouchableOpacity
                          onPress={() => toggleCategory(group.catName)}
                          activeOpacity={0.72}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: !collapsed }}
                          accessibilityLabel={`${group.catName} kategorisini ${collapsed ? 'aç' : 'daralt'}`}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                            borderTopWidth: groupIdx === 0 ? 0 : 1,
                            borderTopColor: cardBorder,
                          }}
                        >
                          <View
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: 6,
                              backgroundColor: isDark ? `${group.cat.color}26` : group.cat.lightBg,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <CatIcon size={11} color={group.cat.color} />
                          </View>
                          <Text style={{ fontSize: 12, fontWeight: '900', color: textPrimary }}>{group.catName}</Text>
                          <View
                            style={{
                              paddingHorizontal: 6,
                              paddingVertical: 1,
                              borderRadius: 7,
                              backgroundColor: isDark ? `${group.cat.color}22` : `${group.cat.color}14`,
                            }}
                          >
                            <Text style={{ fontSize: 9.5, fontWeight: '800', color: group.cat.color }}>{group.items.length}</Text>
                          </View>
                          <View style={{ flex: 1, alignItems: 'flex-end' }}>
                            {collapsed && (
                              <Text style={{ fontSize: 10.5, fontWeight: '600', color: textMuted }} numberOfLines={1}>
                                {group.items.slice(0, 2).map((i) => i.name).join(', ')}
                                {group.items.length > 2 ? '…' : ''}
                              </Text>
                            )}
                          </View>
                          {collapsed ? (
                            <ChevronRight size={14} color={textMuted} />
                          ) : (
                            <ChevronDown size={14} color={accent} />
                          )}
                        </TouchableOpacity>

                        {!collapsed &&
                          (pendingLayout === 'grid' ? (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 5, paddingTop: 5, paddingBottom: 3 }}>
                              {group.items.map((item) => {
                                const isSelected = strikedItemIds.has(item.id);
                                return (
                                  <View key={item.id} style={{ width: '50%', padding: 3 }}>
                                    <TouchableOpacity
                                      onPress={() => handleStrikeItem(item.id)}
                                      activeOpacity={0.72}
                                      accessibilityRole="checkbox"
                                      accessibilityState={{ checked: isSelected }}
                                      accessibilityLabel={`${item.name}${item.quantity ? `, ${item.quantity}` : ''}`}
                                      style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 6,
                                        paddingHorizontal: 8,
                                        paddingVertical: 7,
                                        borderRadius: 11,
                                        backgroundColor: isSelected
                                          ? isDark
                                            ? `${accent}26`
                                            : `${accent}12`
                                          : isDark
                                          ? 'rgba(255,255,255,0.04)'
                                          : '#f8fafc',
                                        borderWidth: 1,
                                        borderColor: isSelected ? `${accent}55` : 'transparent',
                                      }}
                                    >
                                      <View
                                        style={{
                                          width: 18,
                                          height: 18,
                                          borderRadius: 9,
                                          borderWidth: 2,
                                          borderColor: isSelected ? accent : isDark ? 'rgba(255,255,255,0.22)' : '#cbd5e1',
                                          backgroundColor: isSelected ? accent : 'transparent',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                        }}
                                      >
                                        {isSelected && <Check size={10} color="#ffffff" strokeWidth={3} />}
                                      </View>
                                      <Text
                                        style={{ flex: 1, fontSize: 13.5, fontWeight: isSelected ? '800' : '600', color: textPrimary }}
                                        numberOfLines={1}
                                      >
                                        {item.name}
                                        {item.quantity ? (
                                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: isSelected ? accent : textMuted }}>
                                            {'  '}
                                            {item.quantity}
                                          </Text>
                                        ) : null}
                                      </Text>
                                      {isSelected && (
                                        <TouchableOpacity
                                          onPress={() => handleDeleteItem(item)}
                                          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                                          accessibilityLabel={`${item.name} ürününü sil`}
                                          style={{
                                            width: 22,
                                            height: 22,
                                            borderRadius: 7,
                                            backgroundColor: 'rgba(239,68,68,0.12)',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                          }}
                                        >
                                          <Trash2 size={12} color="#ef4444" />
                                        </TouchableOpacity>
                                      )}
                                    </TouchableOpacity>
                                  </View>
                                );
                              })}
                            </View>
                          ) : (
                            group.items.map((item) => {
                              const isSelected = strikedItemIds.has(item.id);
                              return (
                                <TouchableOpacity
                                  key={item.id}
                                  onPress={() => handleStrikeItem(item.id)}
                                  activeOpacity={0.7}
                                  accessibilityRole="checkbox"
                                  accessibilityState={{ checked: isSelected }}
                                  accessibilityLabel={`${item.name}${item.quantity ? `, ${item.quantity}` : ''}`}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 8,
                                    paddingHorizontal: 11,
                                    paddingVertical: 7,
                                    backgroundColor: isSelected ? (isDark ? `${accent}24` : `${accent}0f`) : 'transparent',
                                    borderTopWidth: 1,
                                    borderTopColor: cardBorder,
                                  }}
                                >
                                  <View
                                    style={{
                                      width: 20,
                                      height: 20,
                                      borderRadius: 10,
                                      borderWidth: 2,
                                      borderColor: isSelected ? accent : isDark ? 'rgba(255,255,255,0.22)' : '#cbd5e1',
                                      backgroundColor: isSelected ? accent : 'transparent',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    {isSelected && <Check size={11} color="#ffffff" strokeWidth={3} />}
                                  </View>
                                  <Text
                                    style={{ flex: 1, fontSize: 14, fontWeight: isSelected ? '800' : '600', color: textPrimary }}
                                    numberOfLines={1}
                                  >
                                    {item.name}
                                  </Text>
                                  {item.quantity ? (
                                    <View
                                      style={{
                                        paddingHorizontal: 6,
                                        paddingVertical: 1.5,
                                        borderRadius: 7,
                                        backgroundColor: isSelected
                                          ? isDark
                                            ? `${accent}2e`
                                            : `${accent}18`
                                          : isDark
                                          ? 'rgba(255,255,255,0.07)'
                                          : '#f1f5f9',
                                      }}
                                    >
                                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: isSelected ? accent : textSecondary }}>
                                        {item.quantity}
                                      </Text>
                                    </View>
                                  ) : null}
                                  {isSelected && (
                                    <TouchableOpacity
                                      onPress={() => handleDeleteItem(item)}
                                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                                      accessibilityLabel={`${item.name} ürününü sil`}
                                      style={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: 8,
                                        backgroundColor: 'rgba(239,68,68,0.12)',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                      }}
                                    >
                                      <Trash2 size={13} color="#ef4444" />
                                    </TouchableOpacity>
                                  )}
                                </TouchableOpacity>
                              );
                            })
                          ))}
                      </View>
                    );
                  })}
                </View>
              </View>
            )
          ) : boughtItems.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={26} color={accent} />}
              title="Henüz alınan ürün yok"
              description="Aldığınız ürünleri seçip 'Alındı' dediğinizde burada listelenir."
              accent={accent}
            />
          ) : (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: textSecondary }}>{boughtItems.length} ürün alındı</Text>
                <TouchableOpacity
                  onPress={handleClearBoughtTab}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 11,
                    backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)',
                  }}
                >
                  <Trash2 size={13} color="#ef4444" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#ef4444' }}>Alınanları Temizle</Text>
                </TouchableOpacity>
              </View>

              <View style={{ borderRadius: 20, backgroundColor: cardBg, borderWidth: 1, borderColor: cardBorder, overflow: 'hidden' }}>
                {boughtItems.map((item, idx) => {
                  const cat = CATEGORY_CONFIG[item.category || 'Diğer'] || CATEGORY_CONFIG['Diğer'];
                  const CatIcon = cat.icon;
                  const isLast = idx === boughtItems.length - 1;
                  return (
                    <View
                      key={`${item.id}-${idx}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 11,
                        paddingHorizontal: 12,
                        paddingVertical: 11,
                        borderBottomWidth: isLast ? 0 : 1,
                        borderBottomColor: cardBorder,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => handleToggleItem(item)}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.name} ürününü alınacaklara taşı`}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: accent,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={14} color="#ffffff" strokeWidth={3} />
                      </TouchableOpacity>
                      <View
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 10,
                          backgroundColor: isDark ? `${cat.color}24` : cat.lightBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <CatIcon size={15} color={cat.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{ fontSize: 14.5, fontWeight: '600', color: textSecondary, textDecorationLine: 'line-through' }}
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                        {item.quantity ? (
                          <Text style={{ fontSize: 11.5, color: textMuted, marginTop: 1 }}>{item.quantity}</Text>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDeleteItem(item)}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        accessibilityLabel={`${item.name} ürününü sil`}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 11,
                          backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : 'rgba(239,68,68,0.07)',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Trash2 size={15} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              <Text style={{ fontSize: 11, color: textMuted, textAlign: 'center', paddingHorizontal: 12 }}>
                Bir ürüne tekrar dokunarak onu alınacaklar listesine geri taşıyabilirsiniz.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Floating Batch Action Bar */}
        {detailTab === 'pending' && strikedCount > 0 && (
          <View style={{ position: 'absolute', bottom: bottomTabOffset + 6, left: pad, right: pad, zIndex: 40 }}>
            <View
              style={{
                backgroundColor: isDark ? '#1b2338' : '#0f172a',
                borderRadius: 22,
                paddingHorizontal: 12,
                paddingVertical: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.3,
                shadowRadius: 18,
                elevation: 12,
              }}
            >
              <TouchableOpacity
                onPress={() => setStrikedItemIds(new Set())}
                accessibilityLabel="Seçimi temizle"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={15} color="#ffffff" />
              </TouchableOpacity>
              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={1}>
                {strikedCount} seçili
              </Text>
              <TouchableOpacity
                onPress={() => handleDeleteAllStriked(activeStrikedIds)}
                disabled={isBatchWorking}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Seçilenleri sil"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: 'rgba(239,68,68,0.92)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isBatchWorking ? <ActivityIndicator size="small" color="#ffffff" /> : <Trash2 size={17} color="#ffffff" />}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleMoveAllStrikedToBought(activeStrikedIds)}
                disabled={isBatchWorking}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Seçilenleri alındı olarak işaretle"
                style={{
                  height: 40,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  backgroundColor: accent,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Check size={16} color="#ffffff" strokeWidth={3} />
                <Text style={{ color: '#ffffff', fontWeight: '900', fontSize: 13.5 }}>Alındı</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── ADD ITEM BOTTOM SHEET ── */}
        <Modal visible={isAddItemOpen} onRequestClose={() => setIsAddItemOpen(false)} transparent animationType="slide" statusBarTranslucent>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 6, 23, 0.55)' }}
          >
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsAddItemOpen(false)} />
            <View
              style={{
                backgroundColor: cardBg,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                paddingHorizontal: 18,
                paddingTop: 10,
                paddingBottom: Math.max(insets.bottom, 14) + 8,
                maxHeight: '88%',
              }}
            >
              <View style={{ width: 42, height: 4.5, borderRadius: 3, backgroundColor: cardBorder, alignSelf: 'center', marginBottom: 14 }} />

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 }}>
                <LinearGradient
                  colors={theme.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
                >
                  {addMode === 'single' ? <ShoppingCart size={19} color="#ffffff" /> : <Layers size={19} color="#ffffff" />}
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', letterSpacing: -0.3, color: textPrimary }}>
                    {addMode === 'single' ? 'Ürün Ekle' : 'Toplu Ürün Ekle'}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent }} />
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMuted }} numberOfLines={1}>
                      {selectedList.name}
                    </Text>
                  </View>
                </View>
                {addMode === 'bulk' && (
                  <TouchableOpacity
                    onPress={() => setAddMode('single')}
                    activeOpacity={0.8}
                    style={{
                      paddingHorizontal: 10,
                      height: 34,
                      borderRadius: 12,
                      backgroundColor: isDark ? `${accent}24` : `${accent}14`,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <ArrowLeft size={14} color={accent} />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: accent }}>Tekli</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setIsAddItemOpen(false)}
                  accessibilityLabel="Kapat"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 12,
                    backgroundColor: appTheme.cardSubtle,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X size={17} color={textSecondary} />
                </TouchableOpacity>
              </View>

              {addMode === 'single' ? (
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={{ gap: 10, paddingBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setIsCategorySelectorOpen((v) => !v)}
                      activeOpacity={0.8}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: 12,
                        backgroundColor: isDark ? `${activeAddCatConfig.color}24` : `${activeAddCatConfig.color}12`,
                        borderWidth: 1,
                        borderColor: `${activeAddCatConfig.color}33`,
                      }}
                    >
                      <ActiveAddCatIcon size={15} color={activeAddCatConfig.color} />
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: activeAddCatConfig.color }}>
                        {CATEGORY_SHORT[activeAddCat] || activeAddCat}
                      </Text>
                      <ChevronDown size={13} color={activeAddCatConfig.color} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setAddMode('bulk')}
                      activeOpacity={0.8}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 12,
                        backgroundColor: isDark ? `${accent}1f` : `${accent}10`,
                      }}
                    >
                      <Layers size={14} color={accent} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: accent }}>Toplu Ekle</Text>
                    </TouchableOpacity>
                  </View>

                  {isCategorySelectorOpen && (
                    <View
                      style={{
                        maxHeight: 196,
                        backgroundColor: isDark ? appTheme.cardSubtle : '#f8fafc',
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: cardBorder,
                        padding: 6,
                      }}
                    >
                      <ScrollView keyboardShouldPersistTaps="always" nestedScrollEnabled showsVerticalScrollIndicator={false}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                          {CATEGORIES.map((cat) => {
                            const config = CATEGORY_CONFIG[cat];
                            const CatIcon = config.icon;
                            const isSelected = selectedCategory === cat;
                            return (
                              <TouchableOpacity
                                key={cat}
                                onPress={() => {
                                  setSelectedCategory(cat);
                                  setIsCategorySelectorOpen(false);
                                }}
                                activeOpacity={0.78}
                                style={{
                                  width: '25%',
                                  alignItems: 'center',
                                  paddingVertical: 8,
                                  paddingHorizontal: 2,
                                  borderRadius: 12,
                                  backgroundColor: isSelected ? (isDark ? `${config.color}24` : `${config.color}12`) : 'transparent',
                                }}
                              >
                                <View
                                  style={{
                                    width: 30,
                                    height: 30,
                                    borderRadius: 10,
                                    backgroundColor: isDark ? `${config.color}26` : config.lightBg,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 4,
                                  }}
                                >
                                  <CatIcon size={15} color={config.color} />
                                </View>
                                <Text
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: '700',
                                    color: isSelected ? config.color : textSecondary,
                                    textAlign: 'center',
                                  }}
                                  numberOfLines={1}
                                >
                                  {CATEGORY_SHORT[cat] || cat}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </ScrollView>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TextField
                      value={newItemName}
                      onChangeText={setNewItemName}
                      placeholder="Ürün adı yazın..."
                      returnKeyType="done"
                      onSubmitEditing={() => handleAddItem()}
                      containerStyle={{ flex: 1 }}
                      autoFocus
                    />
                    <TouchableOpacity
                      onPress={() => handleAddItem()}
                      disabled={!newItemName.trim()}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Ürünü ekle"
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 16,
                        overflow: 'hidden',
                        opacity: newItemName.trim() ? 1 : 0.45,
                      }}
                    >
                      <LinearGradient
                        colors={theme.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={23} color="#ffffff" strokeWidth={2.7} />
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>

                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                      Miktar (isteğe bağlı)
                    </Text>
                    <ScrollView
                      horizontal
                      keyboardShouldPersistTaps="always"
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 6, paddingVertical: 1 }}
                    >
                      {QUICK_QTY_CHIPS.map((qty) => {
                        const active = newItemQuantity === qty;
                        return (
                          <TouchableOpacity
                            key={qty}
                            onPress={() => setNewItemQuantity(active ? '' : qty)}
                            activeOpacity={0.78}
                            style={{
                              paddingHorizontal: 11,
                              paddingVertical: 7,
                              borderRadius: 10,
                              backgroundColor: active ? accent : isDark ? appTheme.cardSubtle : '#f8fafc',
                              borderWidth: 1,
                              borderColor: active ? accent : cardBorder,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#ffffff' : textSecondary }}>{qty}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {suggestions.length > 0 && (
                    <View style={{ gap: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                        Öneriler
                      </Text>
                      <ScrollView
                        horizontal
                        keyboardShouldPersistTaps="always"
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 6, paddingVertical: 1 }}
                      >
                        {suggestions.map((s) => (
                          <TouchableOpacity
                            key={s}
                            onPress={() => handleAddItem(s, false, true)}
                            activeOpacity={0.78}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 5,
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 10,
                              backgroundColor: isDark ? `${accent}22` : `${accent}10`,
                              borderWidth: 1,
                              borderColor: `${accent}33`,
                            }}
                          >
                            <Search size={12} color={accent} />
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: accent }}>{s}</Text>
                            <Plus size={12} color={accent} strokeWidth={2.8} />
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {quickEmojiStaples.length > 0 && (
                    <View style={{ gap: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                        Hızlı Ekle
                      </Text>
                      <ScrollView
                        horizontal
                        keyboardShouldPersistTaps="always"
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 7, paddingVertical: 1 }}
                      >
                        {quickEmojiStaples.map((staple) => (
                          <TouchableOpacity
                            key={staple.name}
                            onPress={() => handleAddItem(staple.name, false, true)}
                            activeOpacity={0.78}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 5,
                              paddingLeft: 10,
                              paddingRight: 9,
                              paddingVertical: 7,
                              borderRadius: 999,
                              backgroundColor: isDark ? appTheme.cardSubtle : '#f8fafc',
                              borderWidth: 1,
                              borderColor: cardBorder,
                            }}
                          >
                            <Text style={{ fontSize: 14 }}>{staple.emoji}</Text>
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: textPrimary }}>{staple.name}</Text>
                            <Plus size={12} color={accent} strokeWidth={2.8} />
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </ScrollView>
              ) : (
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
                  <View style={{ gap: 8 }}>
                    <TextInput
                      multiline
                      value={bulkInputText}
                      onChangeText={setBulkInputText}
                      placeholder={'Alt alta veya virgülle yaz:\n2 kg domates, 1 lt süt, ekmek'}
                      placeholderTextColor={textMuted}
                      textAlignVertical="top"
                      style={{
                        minHeight: 86,
                        maxHeight: 120,
                        backgroundColor: appTheme.inputBg,
                        borderRadius: 16,
                        borderWidth: 1.5,
                        borderColor: cardBorder,
                        padding: 12,
                        fontSize: 14,
                        fontWeight: '600',
                        color: textPrimary,
                      }}
                    />
                    <TouchableOpacity
                      onPress={handleBulkSubmit}
                      disabled={bulkPreviewItems.length === 0}
                      activeOpacity={0.85}
                      style={{ opacity: bulkPreviewItems.length > 0 ? 1 : 0.45 }}
                    >
                      <LinearGradient
                        colors={theme.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{
                          height: 50,
                          borderRadius: 16,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 7,
                        }}
                      >
                        <Layers size={17} color="#ffffff" />
                        <Text style={{ fontSize: 14.5, fontWeight: '900', color: '#ffffff' }}>
                          {bulkPreviewItems.length > 0 ? `Toplu Ekle (${bulkPreviewItems.length} Ürün)` : 'Ürünleri Yazın'}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>

                  <View style={{ gap: 7 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                      Hazır Paketler
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 1 }}>
                      {QUICK_PACKS.map((pack) => {
                        const active = pack.items.every((it) => bulkPickedChips.includes(it));
                        return (
                          <TouchableOpacity
                            key={pack.id}
                            onPress={() => applyQuickPack(pack.items)}
                            activeOpacity={0.8}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: 11,
                              paddingVertical: 8,
                              borderRadius: 12,
                              backgroundColor: active ? accent : isDark ? appTheme.cardSubtle : '#f8fafc',
                              borderWidth: 1,
                              borderColor: active ? accent : cardBorder,
                            }}
                          >
                            <Text style={{ fontSize: 14 }}>{pack.emoji}</Text>
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#ffffff' : textPrimary }}>{pack.label}</Text>
                            {active && <Check size={13} color="#ffffff" strokeWidth={3} />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={{ gap: 7 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                        Dokunarak Çoklu Seç
                      </Text>
                      {bulkPickedChips.length > 0 && (
                        <TouchableOpacity onPress={() => setBulkPickedChips([])} hitSlop={8}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#ef4444' }}>Seçimi Temizle</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {defaultShoppingItems.slice(0, 20).map((itemName) => {
                        const picked = bulkPickedChips.includes(itemName);
                        return (
                          <TouchableOpacity
                            key={itemName}
                            onPress={() => toggleBulkChip(itemName)}
                            activeOpacity={0.78}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 10,
                              backgroundColor: picked ? accent : isDark ? appTheme.cardSubtle : '#f8fafc',
                              borderWidth: 1,
                              borderColor: picked ? accent : cardBorder,
                            }}
                          >
                            {picked && <Check size={12} color="#ffffff" strokeWidth={3} />}
                            <Text style={{ fontSize: 12, fontWeight: '700', color: picked ? '#ffffff' : textPrimary }}>{itemName}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </ScrollView>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    );
  };

  // ─── HOME VIEW (LISTS OVERVIEW) ───────────────────────────────────────────────
  const renderListsView = (isSplit: boolean = false) => {
    const totalPending = lists.reduce((s, l) => s + (l.items || []).length, 0);
    const totalBought = lists.reduce((s, l) => s + (l.boughtItems || []).length, 0);
    const grandTotal = totalPending + totalBought;
    const grandPct = grandTotal === 0 ? 0 : Math.round((totalBought / grandTotal) * 100);
    const hasQuery = listSearch.trim().length > 0;
    const listFilters: { key: 'all' | 'pending' | 'done'; label: string; count: number }[] = [
      { key: 'all', label: 'Tümü', count: lists.length },
      { key: 'pending', label: 'Alınacak', count: lists.filter((l) => (l.items || []).length > 0).length },
      {
        key: 'done',
        label: 'Tamamlanan',
        count: lists.filter((l) => {
          const total = (l.items || []).length + (l.boughtItems || []).length;
          return total > 0 && (l.items || []).length === 0;
        }).length,
      },
    ];

    const openNewList = () => {
      setEditingList(null);
      setNewListName('');
      setNewListIcon('ShoppingCart');
      setNewListColor('indigo');
      setIsCreateModalOpen(true);
    };

    const pad = isSplit ? 12 : 16;
    const summaryGradient: [string, string] = isDark ? ['#312e81', '#4c1d95'] : colors.primaryGradient;

    const heroStats = [
      { label: 'Liste', value: lists.length },
      { label: 'Alınacak', value: totalPending },
      { label: 'Alınan', value: totalBought },
    ];

    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader
          title="Alışveriş"
          subtitle="Kategorili listeler, aile senkronu ve widget desteği"
          showBack={false}
          icon={<ShoppingCart size={19} color="#FFFFFF" />}
          iconColors={['#4f46e5', '#7c3aed']}
          right={
            <>
              {lists.length > 0 && (
                <HeaderAction onPress={() => openWidgetModal()} label="Alışveriş widget'ını aç" tint={colors.primary} variant="soft">
                  <LayoutGrid size={18} color={colors.primary} />
                </HeaderAction>
              )}
              <HeaderAction onPress={openNewList} label="Yeni liste oluştur" tint={colors.primary} variant="solid">
                <Plus size={19} color="#FFFFFF" strokeWidth={2.6} />
              </HeaderAction>
            </>
          }
        />

        <ScrollView
          contentContainerStyle={{ paddingBottom: bottomTabOffset + 32, paddingTop: 4 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {lists.length > 0 && (
            <LinearGradient
              colors={summaryGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                marginHorizontal: pad,
                marginTop: 6,
                borderRadius: 24,
                padding: 16,
                overflow: 'hidden',
                shadowColor: colors.primaryDark,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: isDark ? 0.4 : 0.2,
                shadowRadius: 16,
                elevation: 6,
              }}
            >
              <View
                pointerEvents="none"
                style={{ position: 'absolute', top: -44, right: -32, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.09)' }}
              />
              <View pointerEvents="none" style={{ position: 'absolute', bottom: -40, left: -24, width: 104, height: 104, borderRadius: 52, backgroundColor: 'rgba(255,255,255,0.06)' }} />

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: 'rgba(255,255,255,0.15)',
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 99,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.18)',
                  }}
                >
                  <Sparkles size={12} color="#FDE68A" />
                  <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '900', letterSpacing: 0.9 }}>AKILLI ALIŞVERİŞ</Text>
                </View>
                {grandTotal > 0 && (
                  <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 }}>
                    <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '900' }}>%{grandPct} tamam</Text>
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 13 }}>
                {heroStats.map((s) => (
                  <View
                    key={s.label}
                    style={{
                      flex: 1,
                      backgroundColor: 'rgba(255,255,255,0.13)',
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.15)',
                      paddingVertical: 10,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 21, fontWeight: '900', lineHeight: 24 }} numberOfLines={1}>
                      {s.value}
                    </Text>
                    <Text
                      style={{
                        color: 'rgba(255,255,255,0.8)',
                        fontSize: 9.5,
                        fontWeight: '800',
                        textTransform: 'uppercase',
                        letterSpacing: 0.5,
                        marginTop: 1,
                      }}
                      numberOfLines={1}
                    >
                      {s.label}
                    </Text>
                  </View>
                ))}
              </View>

              {grandTotal > 0 && (
                <View style={{ marginTop: 13 }}>
                  <View style={{ height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
                    <View style={{ height: '100%', width: `${grandPct}%` as any, borderRadius: 4, backgroundColor: '#ffffff' }} />
                  </View>
                  <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 10.5, fontWeight: '700', marginTop: 6 }}>
                    {totalBought} / {grandTotal} ürün alındı
                  </Text>
                </View>
              )}
            </LinearGradient>
          )}

          {lists.length > 0 && (
            <View style={{ paddingHorizontal: pad, marginTop: 14, marginBottom: 2 }}>
              <TextField
                value={listSearch}
                onChangeText={setListSearch}
                placeholder="Liste veya ürün ara..."
                icon={<Search size={16} color={textMuted} />}
                containerStyle={{ marginBottom: 10 }}
                right={
                  hasQuery ? (
                    <TouchableOpacity onPress={() => setListSearch('')} hitSlop={8} accessibilityLabel="Aramayı temizle">
                      <X size={16} color={textMuted} />
                    </TouchableOpacity>
                  ) : null
                }
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
                {listFilters.map((f) => (
                  <Chip
                    key={f.key}
                    label={`${f.label} (${f.count})`}
                    active={listFilter === f.key}
                    color={colors.primary}
                    onPress={() => setListFilter(f.key)}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {lists.length === 0 ? (
            <View style={{ paddingHorizontal: pad, marginTop: 18 }}>
              <EmptyState
                icon={<ShoppingCart size={28} color={colors.primary} />}
                title="Henüz liste yok"
                description="Alışveriş listenizi oluşturun, kategorilere ayırın ve ailenizle anlık senkron kalın."
                accent={colors.primary}
                action={
                  <AppButton
                    title="İlk Listemi Oluştur"
                    icon={<Plus size={19} color="#ffffff" strokeWidth={2.6} />}
                    onPress={openNewList}
                    size="lg"
                  />
                }
              />
            </View>
          ) : filteredLists.length === 0 ? (
            <View style={{ paddingHorizontal: pad, marginTop: 16 }}>
              <EmptyState
                compact
                icon={<Search size={24} color={colors.primary} />}
                title="Sonuç bulunamadı"
                description="Arama kriterlerinize uyan bir liste yok. Filtreleri temizleyip tekrar deneyin."
                accent={colors.primary}
                action={
                  <AppButton
                    title="Filtreleri Temizle"
                    variant="soft"
                    size="sm"
                    onPress={() => {
                      setListSearch('');
                      setListFilter('all');
                    }}
                  />
                }
              />
            </View>
          ) : (
            <>
              <View
                style={{
                  paddingHorizontal: pad,
                  marginTop: 14,
                  marginBottom: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                  Listelerim ({filteredLists.length})
                </Text>
                <TouchableOpacity
                  onPress={openNewList}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Yeni liste oluştur"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 11,
                    backgroundColor: isDark ? `${colors.primary}22` : `${colors.primary}12`,
                  }}
                >
                  <Plus size={14} color={colors.primary} strokeWidth={2.7} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>Yeni Liste</Text>
                </TouchableOpacity>
              </View>

              <View style={{ paddingHorizontal: pad, gap: 11 }}>
                {filteredLists.map((list) => {
                  const items = list.items || [];
                  const boughtItems = list.boughtItems || [];
                  const totalCount = items.length + boughtItems.length;
                  const progress = totalCount === 0 ? 0 : Math.round((boughtItems.length / totalCount) * 100);
                  const done = progress === 100 && totalCount > 0;
                  const theme = LIST_THEMES[list.colorId || 'indigo'] || LIST_THEMES.indigo;
                  const ListIcon = LIST_ICONS[list.icon || 'ShoppingCart'] || ShoppingCart;
                  const previewItems = items
                    .slice(0, 3)
                    .map((p) => `${p.name}${p.quantity ? ` (${p.quantity})` : ''}`)
                    .join(' • ');

                  return (
                    <TouchableOpacity
                      key={list.id}
                      onPress={() => {
                        setSelectedListId(list.id);
                        setDetailTab('pending');
                        setStrikedItemIds(new Set());
                        setInlineInput('');
                        setCollapsedCats(new Set());
                        setPendingLayout((list.items || []).length >= 10 ? 'grid' : 'list');
                      }}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`${list.name} listesini aç`}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          borderRadius: 22,
                          backgroundColor: cardBg,
                          borderWidth: 1,
                          borderColor: cardBorder,
                          overflow: 'hidden',
                          shadowColor: theme.solidBg,
                          shadowOffset: { width: 0, height: 4 },
                          shadowOpacity: isDark ? 0.22 : 0.08,
                          shadowRadius: 10,
                          elevation: 2,
                        }}
                      >
                        <View style={{ width: 5, backgroundColor: theme.solidBg }} />
                        <View style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 12 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                            <LinearGradient
                              colors={theme.gradient}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 1 }}
                              style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }}
                            >
                              <ListIcon size={21} color="#ffffff" />
                            </LinearGradient>
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text
                                  style={{ fontSize: 16, fontWeight: '900', color: textPrimary, letterSpacing: -0.25, flexShrink: 1 }}
                                  numberOfLines={1}
                                >
                                  {list.name}
                                </Text>
                                {done && (
                                  <View
                                    style={{
                                      paddingHorizontal: 6,
                                      paddingVertical: 2,
                                      borderRadius: 6,
                                      backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : 'rgba(16,185,129,0.1)',
                                    }}
                                  >
                                    <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#10b981' }}>BİTTİ</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={{ fontSize: 12, fontWeight: '600', color: textSecondary, marginTop: 2 }} numberOfLines={1}>
                                {totalCount === 0
                                  ? 'Henüz ürün eklenmedi'
                                  : `${items.length} alınacak · ${boughtItems.length} alındı`}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={() => {
                                setSelectedMenuList(list);
                                setIsOptionsModalOpen(true);
                              }}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              accessibilityRole="button"
                              accessibilityLabel={`${list.name} seçenekleri`}
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 12,
                                backgroundColor: appTheme.cardSubtle,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <MoreVertical size={17} color={textMuted} />
                            </TouchableOpacity>
                          </View>

                          {items.length > 0 && (
                            <Text style={{ fontSize: 12, fontWeight: '600', color: textMuted, marginTop: 10 }} numberOfLines={1}>
                              {previewItems}
                              {items.length > 3 ? `  +${items.length - 3}` : ''}
                            </Text>
                          )}

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 10 }}>
                            <View style={{ flex: 1 }}>
                              <ProgressBar value={progress} color={theme.solidBg} height={6} />
                            </View>
                            <Text
                              style={{
                                fontSize: 11.5,
                                fontWeight: '900',
                                color: totalCount === 0 ? textMuted : theme.solidBg,
                                minWidth: 32,
                                textAlign: 'right',
                              }}
                            >
                              {totalCount === 0 ? '—' : `%${progress}`}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {listFilter === 'all' && !hasQuery && (
                  <TouchableOpacity
                    onPress={openNewList}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Yeni liste ekle"
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      paddingVertical: 14,
                      borderRadius: 18,
                      borderWidth: 1.5,
                      borderStyle: 'dashed',
                      borderColor: isDark ? 'rgba(129,140,248,0.32)' : 'rgba(99,102,241,0.32)',
                      backgroundColor: isDark ? 'rgba(99,102,241,0.06)' : 'rgba(99,102,241,0.035)',
                    }}
                  >
                    <Plus size={17} color={colors.primary} strokeWidth={2.6} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>Yeni liste ekle</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={{
            position: 'absolute',
            top: -40,
            left: -20,
            width: 220,
            height: 220,
            borderRadius: 110,
            backgroundColor: isDark ? 'rgba(99,102,241,0.1)' : 'rgba(99,102,241,0.12)',
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: '22%',
            right: -40,
            width: 190,
            height: 190,
            borderRadius: 95,
            backgroundColor: isDark ? 'rgba(217,70,239,0.07)' : 'rgba(217,70,239,0.09)',
          }}
        />
      </View>

      <Stack.Screen options={{ headerShown: false }} />

      {isTabletLandscape ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ width: 320, borderRightWidth: 1, borderRightColor: cardBorder }}>{renderListsView(true)}</View>
          <View style={{ flex: 1 }}>
            {selectedList ? (
              renderDetailView()
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
                <View
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 28,
                    backgroundColor: isDark ? appTheme.cardSubtle : '#ffffff',
                    borderWidth: 1,
                    borderColor: cardBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                  }}
                >
                  <ShoppingCart size={34} color={textMuted} />
                </View>
                <Text style={{ color: textPrimary, fontWeight: '800', fontSize: 16 }}>Bir liste seçin</Text>
                <Text style={{ color: textMuted, fontWeight: '500', fontSize: 12.5, marginTop: 4, textAlign: 'center' }}>
                  Soldan bir liste seçerek ürünleri yönetmeye başlayın.
                </Text>
              </View>
            )}
          </View>
        </View>
      ) : selectedList ? (
        renderDetailView()
      ) : (
        renderListsView(false)
      )}

      {/* Create / Edit List Modal */}
      <Modal visible={isCreateModalOpen} onRequestClose={() => setIsCreateModalOpen(false)} transparent animationType="slide" statusBarTranslucent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 6, 23, 0.6)' }}
        >
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsCreateModalOpen(false)} />
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
              maxHeight: '92%',
            }}
          >
            <View style={{ width: 42, height: 4.5, borderRadius: 3, backgroundColor: cardBorder, alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 18 }}>
              <LinearGradient
                colors={colors.primaryGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
              >
                {editingList ? <Edit2 size={19} color="#ffffff" /> : <ListPlus size={20} color="#ffffff" />}
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: textPrimary, letterSpacing: -0.3 }}>
                  {editingList ? 'Listeyi Düzenle' : 'Yeni Liste'}
                </Text>
                <Text style={{ fontSize: 12, color: textMuted, fontWeight: '600', marginTop: 1 }}>
                  {editingList ? 'İsim, ikon ve rengi güncelleyin' : 'Listenize bir isim, ikon ve renk seçin'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsCreateModalOpen(false)}
                accessibilityLabel="Kapat"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: appTheme.cardSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={17} color={textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 4 }}>
              <TextField
                label="Liste Adı"
                value={newListName}
                onChangeText={setNewListName}
                placeholder="Örn: Haftalık Market..."
                containerStyle={{ marginBottom: 18 }}
                autoFocus={!editingList}
              />

              <Text style={{ fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9, color: textMuted, marginBottom: 9 }}>
                İkon
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 20 }}>
                {Object.keys(LIST_ICONS).map((iconName) => {
                  const IconComp = LIST_ICONS[iconName];
                  const isSelected = newListIcon === iconName;
                  return (
                    <TouchableOpacity
                      key={iconName}
                      onPress={() => setNewListIcon(iconName)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`${iconName} ikonu`}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 15,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: isSelected ? 2 : 1,
                        backgroundColor: isSelected
                          ? isDark
                            ? `${colors.primary}26`
                            : `${colors.primary}14`
                          : isDark
                          ? appTheme.cardSubtle
                          : '#f8fafc',
                        borderColor: isSelected ? colors.primary : cardBorder,
                      }}
                    >
                      <IconComp size={19} color={isSelected ? colors.primary : textSecondary} />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9, color: textMuted, marginBottom: 10 }}>
                Tema Rengi
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
                {Object.entries(LIST_THEMES).map(([colorKey, t]) => {
                  const isSelected = newListColor === colorKey;
                  return (
                    <TouchableOpacity
                      key={colorKey}
                      onPress={() => setNewListColor(colorKey)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`${t.label} tema rengi`}
                      style={{ alignItems: 'center', gap: 5, width: 48 }}
                    >
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: t.solidBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 3,
                          borderColor: isSelected ? (isDark ? '#ffffff' : '#0f172a') : 'transparent',
                        }}
                      >
                        {isSelected && <Check size={16} color="#ffffff" strokeWidth={3} />}
                      </View>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: isSelected ? textPrimary : textMuted }}>{t.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <AppButton
                title={editingList ? 'Değişiklikleri Kaydet' : 'Listeyi Oluştur'}
                icon={
                  editingList ? <Check size={19} color="#ffffff" strokeWidth={2.6} /> : <Plus size={19} color="#ffffff" strokeWidth={2.6} />
                }
                onPress={handleSaveList}
                size="lg"
                disabled={!newListName.trim()}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* List Options Bottom Sheet */}
      <Modal animationType="fade" transparent visible={isOptionsModalOpen} onRequestClose={() => setIsOptionsModalOpen(false)} statusBarTranslucent>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 6, 23, 0.55)' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsOptionsModalOpen(false)} />
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingHorizontal: 18,
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom, 18) + 10,
            }}
          >
            <View style={{ width: 42, height: 4.5, borderRadius: 3, backgroundColor: cardBorder, alignSelf: 'center', marginBottom: 14 }} />
            {selectedMenuList &&
              (() => {
                const menuTheme = LIST_THEMES[selectedMenuList.colorId || 'indigo'] || LIST_THEMES.indigo;
                const MenuIcon = LIST_ICONS[selectedMenuList.icon || 'ShoppingCart'] || ShoppingCart;
                const menuIndex = sortedLists.findIndex((l) => l.id === selectedMenuList.id);
                return (
                  <>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 16 }}>
                      <LinearGradient
                        colors={menuTheme.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <MenuIcon size={19} color="#ffffff" />
                      </LinearGradient>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '900', color: textPrimary }} numberOfLines={1}>
                          {selectedMenuList.name}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: textMuted, fontWeight: '600', marginTop: 1 }}>
                          {(selectedMenuList.items || []).length} alınacak · {(selectedMenuList.boughtItems || []).length} alındı
                        </Text>
                      </View>
                    </View>

                    <View style={{ gap: 8 }}>
                      {menuIndex > 0 && (
                        <SheetActionRow
                          icon={<ChevronUp size={18} color={colors.primary} />}
                          label="Yukarı Taşı"
                          onPress={() => handleMoveList(selectedMenuList, 'up')}
                        />
                      )}
                      {menuIndex >= 0 && menuIndex < sortedLists.length - 1 && (
                        <SheetActionRow
                          icon={<ChevronDown size={18} color={colors.primary} />}
                          label="Aşağı Taşı"
                          onPress={() => handleMoveList(selectedMenuList, 'down')}
                        />
                      )}
                      <SheetActionRow
                        icon={<LayoutGrid size={17} color={colors.primary} />}
                        label="Widget ve Bildirim"
                        onPress={() => {
                          setIsOptionsModalOpen(false);
                          openWidgetModal(selectedMenuList.id);
                        }}
                      />
                      <SheetActionRow
                        icon={<Edit2 size={17} color={colors.primary} />}
                        label="Düzenle"
                        onPress={() => {
                          setNewListName(selectedMenuList.name);
                          setNewListIcon(selectedMenuList.icon);
                          setNewListColor(selectedMenuList.colorId || 'indigo');
                          setEditingList(selectedMenuList);
                          setIsOptionsModalOpen(false);
                          setIsCreateModalOpen(true);
                        }}
                      />
                      <SheetActionRow
                        danger
                        icon={<Trash2 size={17} color="#ef4444" />}
                        label="Listeyi Sil"
                        onPress={() => handleDeleteList(selectedMenuList.id)}
                      />
                      <TouchableOpacity
                        onPress={() => setIsOptionsModalOpen(false)}
                        activeOpacity={0.8}
                        style={{ marginTop: 4, paddingVertical: 13, borderRadius: 14, backgroundColor: appTheme.cardSubtle, alignItems: 'center' }}
                      >
                        <Text style={{ color: textSecondary, fontWeight: '800', fontSize: 14 }}>Vazgeç</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                );
              })()}
          </View>
        </View>
      </Modal>

      {/* Widget Preview & Pin Modal */}
      <Modal animationType="slide" transparent visible={isWidgetModalOpen} onRequestClose={() => setIsWidgetModalOpen(false)} statusBarTranslucent>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 6, 23, 0.6)' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsWidgetModalOpen(false)} />
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingHorizontal: 18,
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom, 18) + 10,
              maxHeight: '90%',
            }}
          >
            <View style={{ width: 42, height: 4.5, borderRadius: 3, backgroundColor: cardBorder, alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  backgroundColor: isDark ? `${colors.primary}26` : `${colors.primary}14`,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <LayoutGrid size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: textPrimary }}>Alışveriş Widget'ı</Text>
                <Text style={{ fontSize: 12, color: textMuted, fontWeight: '600', marginTop: 1 }}>
                  Listeyi ana ekranda veya bildirim çubuğunda takip edin
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsWidgetModalOpen(false)}
                accessibilityLabel="Kapat"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: appTheme.cardSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={17} color={textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
              {sortedLists.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingVertical: 1 }}>
                  {sortedLists.map((l) => (
                    <Chip
                      key={l.id}
                      label={l.name}
                      active={widgetTargetList?.id === l.id}
                      color={colors.primary}
                      onPress={() => setWidgetListId(l.id)}
                    />
                  ))}
                </ScrollView>
              )}

              {widgetTargetList && (
                <LinearGradient
                  colors={(LIST_THEMES[widgetTargetList.colorId || 'indigo'] || LIST_THEMES.indigo).gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 22, padding: 12, overflow: 'hidden' }}
                >
                  <View
                    pointerEvents="none"
                    style={{ position: 'absolute', top: -30, right: -24, width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,255,255,0.1)' }}
                  />
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
                    <Text style={{ color: '#ffffff', fontWeight: '900', fontSize: 14.5, flex: 1 }} numberOfLines={1}>
                      {widgetTargetList.name}
                    </Text>
                    <View style={{ backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                      <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '800' }}>
                        {(widgetTargetList.items || []).filter((i) => !i.isBought).length} ürün
                      </Text>
                    </View>
                  </View>

                  <View style={{ backgroundColor: cardBg, borderRadius: 15, padding: 8, maxHeight: 175 }}>
                    {(widgetTargetList.items || []).filter((i) => !i.isBought).length === 0 ? (
                      <Text style={{ textAlign: 'center', paddingVertical: 18, color: textMuted, fontWeight: '700', fontSize: 12.5 }}>
                        Liste boş veya tümü alındı ✓
                      </Text>
                    ) : (
                      <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
                        {(widgetTargetList.items || [])
                          .filter((i) => !i.isBought)
                          .slice(0, 6)
                          .map((item, idx, arr) => (
                            <TouchableOpacity
                              key={item.id}
                              onPress={() => moveItemToBought(widgetTargetList.id, item.id)}
                              activeOpacity={0.75}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 9,
                                paddingVertical: 8,
                                paddingHorizontal: 6,
                                borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                                borderBottomColor: cardBorder,
                              }}
                            >
                              <View
                                style={{
                                  width: 18,
                                  height: 18,
                                  borderRadius: 9,
                                  borderWidth: 1.5,
                                  borderColor: colors.primary,
                                  backgroundColor: isDark ? appTheme.cardSubtle : '#f8fafc',
                                }}
                              />
                              <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: textPrimary }} numberOfLines={1}>
                                {item.name}
                              </Text>
                              {item.quantity ? (
                                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>{item.quantity}</Text>
                              ) : null}
                            </TouchableOpacity>
                          ))}
                      </ScrollView>
                    )}
                  </View>
                </LinearGradient>
              )}

              <AppButton
                title="Ana Ekrana Widget Ekle (Android)"
                icon={<LayoutGrid size={17} color="#ffffff" />}
                onPress={handleRequestPinAndroidWidget}
              />

              <TouchableOpacity
                onPress={() => handleToggleStickyNotification(widgetTargetList)}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Bildirim çubuğuna sabitle"
                style={{
                  minHeight: 48,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  backgroundColor:
                    widgetTargetList && pinnedNotifListId === widgetTargetList.id
                      ? isDark
                        ? 'rgba(16,185,129,0.16)'
                        : 'rgba(16,185,129,0.1)'
                      : appTheme.cardSubtle,
                  borderWidth: 1.5,
                  borderColor: widgetTargetList && pinnedNotifListId === widgetTargetList.id ? '#10b981' : cardBorder,
                }}
              >
                <BellRing
                  size={17}
                  color={widgetTargetList && pinnedNotifListId === widgetTargetList.id ? '#10b981' : textSecondary}
                />
                <Text
                  style={{
                    fontWeight: '800',
                    fontSize: 13.5,
                    color: widgetTargetList && pinnedNotifListId === widgetTargetList.id ? '#10b981' : textPrimary,
                  }}
                >
                  {widgetTargetList && pinnedNotifListId === widgetTargetList.id
                    ? 'Bildirim Çubuğundan Kaldır'
                    : 'Bildirim Çubuğuna Sabitle (Canlı Takip)'}
                </Text>
              </TouchableOpacity>

              <Text style={{ fontSize: 11.5, color: textMuted, textAlign: 'center', lineHeight: 17 }}>
                Ana ekran widget'ı Android APK derlemesinde eklenir. Expo Go'da anlık takip için bildirim çubuğuna sabitlemeyi
                kullanabilirsiniz.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function sortedPendingAllSelected(pendingItems: ShoppingItem[], striked: Set<string>) {
  if (pendingItems.length === 0) return false;
  return pendingItems.every((item) => striked.has(item.id));
}

function SheetActionRow({
  icon,
  label,
  onPress,
  danger = false,
}: {
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { theme, isDark } = useAppTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderRadius: 15,
        backgroundColor: danger ? (isDark ? 'rgba(239,68,68,0.12)' : 'rgba(239,68,68,0.07)') : theme.cardSubtle,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          backgroundColor: danger ? 'rgba(239,68,68,0.14)' : theme.card,
          borderWidth: 1,
          borderColor: danger ? 'rgba(239,68,68,0.2)' : theme.cardBorder,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <Text style={{ fontSize: 14, fontWeight: '800', color: danger ? '#ef4444' : theme.textPrimary, flex: 1 }}>{label}</Text>
      <ChevronRight size={16} color={danger ? '#ef4444' : theme.textMuted} />
    </TouchableOpacity>
  );
}
