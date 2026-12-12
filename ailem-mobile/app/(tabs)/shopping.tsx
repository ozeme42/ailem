import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';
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
  Zap,
} from 'lucide-react-native';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListIcon, setNewListIcon] = useState('ShoppingCart');
  const [newListColor, setNewListColor] = useState('indigo');
  const [editingList, setEditingList] = useState<ShoppingList | null>(null);

  const [detailTab, setDetailTab] = useState<'pending' | 'bought'>('pending');
  const [inlineInput, setInlineInput] = useState('');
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
  const inlineInputRef = useRef<ComponentRef<typeof TextInput>>(null);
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

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const bg = isDark ? '#090d16' : '#f4f6fb';
  const cardBg = isDark ? '#131926' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(226,232,240,0.9)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#cbd5e1' : '#475569';
  const textMuted = isDark ? '#64748b' : '#94a3b8';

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
      Alert.alert('Bilgi', 'Ana ekran widget ekleme Android cihazlarda desteklenir.');
      return;
    }
    if (!NativeModules.WidgetModule?.requestPinWidget) {
      Alert.alert(
        'APK / Geliştirme Derlemesi Gerekli',
        'Android ana ekran widget\'ı Expo Go içinde açılamaz. "npx expo run:android" veya EAS APK kurduğunuzda bu buton doğrudan telefonunuzun ana ekranına widget ekler.\n\nExpo Go\'da hemen kullanmak için aşağıdaki "Bildirim Çubuğuna Sabitle" özelliğini açabilirsiniz!'
      );
      return;
    }
    try {
      const ok = await NativeModules.WidgetModule.requestPinWidget();
      if (!ok) {
        Alert.alert(
          'Manuel Ekleme',
          'Başlatıcınız otomatik sabitlemeyi desteklemiyorsa ana ekrana basılı tutup "Widget\'lar" → "Ailem Alışveriş Listesi"ni ekleyebilirsiniz.'
        );
      }
    } catch (err: any) {
      Alert.alert('Hata', err?.message || 'Widget eklenemedi.');
    }
  };

  const handleToggleStickyNotification = async (targetList: ShoppingList | null) => {
    if (!targetList) return;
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
      Alert.alert('Bildirim İzni Gerekli', 'Bildirim çubuğuna listeyi sabitlemek için bildirim izni verin.');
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

  const handleDeleteList = async (id: string) => {
    Alert.alert('Listeyi Sil', 'Bu liste ve tüm ürünleri kalıcı olarak silinecek.', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteShoppingList(id);
            if (selectedListId === id) setSelectedListId(null);
            setIsOptionsModalOpen(false);
          } catch (e) {
            console.error(e);
          }
        },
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
      Alert.alert('Hata', 'Ürün kaydedilemedi. İnternet bağlantınızı kontrol edin.');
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
      Alert.alert('Hata', 'Toplu ekleme sırasında bir sorun oluştu.');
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

  const handleClearBoughtTab = () => {
    if (!selectedListId) return;
    Alert.alert('Alınanları Temizle', 'Alınanlar sekmesindeki tüm ürünler kalıcı olarak silinecek.', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await clearBoughtItemsFromList(selectedListId);
          } catch (e) {
            console.error(e);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#070b14' : '#f5f3ff' }}>
        <LinearGradient colors={['#6366f1', '#7c3aed']} style={{ width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color="white" size="small" />
        </LinearGradient>
        <Text style={{ color: textMuted, fontWeight: '600', fontSize: 13, marginTop: 16 }}>Yükleniyor...</Text>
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

    // Sort pending items seamlessly by category order (no gaps between categories!)
    const categoryRank = (cat?: string) => {
      const idx = CATEGORY_ORDER.indexOf(cat && CATEGORY_CONFIG[cat] ? cat : 'Diğer');
      return idx === -1 ? CATEGORY_ORDER.length : idx;
    };
    const sortedPending = [...pendingItems].sort((a, b) => {
      const diff = categoryRank(a.category) - categoryRank(b.category);
      if (diff !== 0) return diff;
      return (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    });

    const detailBg = isDark ? theme.darkPageBg : theme.pageBg;
    const detailDivider = isDark ? theme.darkDivider : theme.divider;
    const rowLightBg = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.48)';
    const rowDarkBg = isDark ? 'rgba(0,0,0,0.18)' : `${theme.solidBg}14`;

    return (
      <View style={{ flex: 1, backgroundColor: detailBg }}>
        {/* ── Compact Gradient Header ── */}
        <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerGradient}>
          <SafeAreaView edges={['top']} />
          <View style={{ position: 'absolute', top: -28, right: -28, width: 130, height: 130, borderRadius: 65, backgroundColor: 'rgba(255,255,255,0.1)' }} />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            {!isTabletLandscape && (
              <TouchableOpacity
                onPress={() => {
                  setSelectedListId(null);
                  setStrikedItemIds(new Set());
                }}
                style={styles.headerCircleBtn}
              >
                <ArrowLeft size={17} color="white" />
              </TouchableOpacity>
            )}
            <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
              <ListIcon size={17} color="white" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: 'white', fontWeight: '900', fontSize: 17, letterSpacing: -0.3 }} numberOfLines={1}>
                {selectedList.name}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.82)', fontWeight: '600', fontSize: 11 }}>
                {pendingItems.length} alınacak · {boughtItems.length} alındı
              </Text>
            </View>
            {total > 0 && (
              <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 }}>
                <Text style={{ color: 'white', fontWeight: '900', fontSize: 11.5 }}>%{progress}</Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => openAddModal('single')}
              style={styles.headerCircleBtn}
            >
              <Plus size={18} color="white" strokeWidth={2.5} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => openWidgetModal(selectedList.id)}
              style={[styles.headerCircleBtn, pinnedNotifListId === selectedList.id && { backgroundColor: '#ffffff' }]}
            >
              <LayoutGrid size={15} color={pinnedNotifListId === selectedList.id ? theme.solidBg : 'white'} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setSelectedMenuList(selectedList);
                setIsOptionsModalOpen(true);
              }}
              style={styles.headerCircleBtn}
            >
              <MoreVertical size={16} color="white" />
            </TouchableOpacity>
          </View>

          {total > 0 && (
            <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 2, overflow: 'hidden' }}>
              <View style={{ height: '100%', width: `${progress}%`, backgroundColor: '#ffffff', borderRadius: 2 }} />
            </View>
          )}

          {/* Segmented Tabs inside Header */}
          <View style={{ flexDirection: 'row', gap: 6, backgroundColor: 'rgba(0,0,0,0.15)', padding: 3, borderRadius: 12 }}>
            {(['pending', 'bought'] as const).map((tab) => {
              const active = detailTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setDetailTab(tab)}
                  style={{
                    flex: 1,
                    paddingVertical: 7,
                    borderRadius: 9.5,
                    alignItems: 'center',
                    backgroundColor: active ? '#ffffff' : 'transparent',
                  }}
                >
                  <Text style={{ fontWeight: '800', fontSize: 12, color: active ? '#0f172a' : 'rgba(255,255,255,0.92)' }}>
                    {tab === 'pending' ? `🛒 Alınacaklar (${pendingItems.length})` : `✅ Alınanlar (${boughtItems.length})`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </LinearGradient>

        {/* ── Edge-to-Edge Single-Surface List Content ── */}
        <ScrollView
          style={{ flex: 1, backgroundColor: detailBg }}
          contentContainerStyle={{
            paddingHorizontal: 0,
            paddingTop: 0,
            paddingBottom: bottomTabOffset + (strikedCount > 0 ? 115 : 85),
          }}
          showsVerticalScrollIndicator={false}
        >
          {detailTab === 'pending' ? (
            sortedPending.length === 0 ? (
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 64, paddingHorizontal: 24 }}>
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 26,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.82)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                    borderWidth: 1,
                    borderColor: detailDivider,
                  }}
                >
                  <ListChecks size={36} color={theme.solidBg} />
                </View>
                <Text style={{ color: textPrimary, fontWeight: '800', fontSize: 17 }}>Alınacak ürün kalmadı!</Text>
                <Text style={{ color: textMuted, fontSize: 13, marginTop: 6, textAlign: 'center' }}>
                  Yukarıdan hızlıca ekle veya sağ alttaki + butonuna bas.
                </Text>
              </View>
            ) : (
              <View style={{ backgroundColor: detailBg }}>
                {sortedPending.map((item, idx) => {
                  const catName = item.category && CATEGORY_CONFIG[item.category] ? item.category : 'Diğer';
                  const cat = CATEGORY_CONFIG[catName];
                  const CatIcon = cat.icon;
                  const shortCat = CATEGORY_SHORT[catName] || catName;
                  const isStriked = strikedItemIds.has(item.id);
                  const isLast = idx === sortedPending.length - 1;
                  const prevCat = idx > 0 ? (sortedPending[idx - 1].category && CATEGORY_CONFIG[sortedPending[idx - 1].category!] ? sortedPending[idx - 1].category : 'Diğer') : null;
                  const isCategoryTransition = idx > 0 && prevCat !== catName;

                  return (
                    <TouchableOpacity
                      key={`${item.id}-${idx}`}
                      onPress={() => handleStrikeItem(item.id)}
                      activeOpacity={0.72}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingLeft: 0,
                        paddingRight: 16,
                        paddingVertical: 11,
                        backgroundColor: isStriked
                          ? isDark
                            ? 'rgba(16,185,129,0.12)'
                            : '#dcfce7'
                          : idx % 2 === 0
                          ? rowLightBg
                          : rowDarkBg,
                        borderBottomWidth: 1,
                        borderBottomColor: detailDivider,
                      }}
                    >
                      {/* Continuous Left Category Color Rail */}
                      <View
                        style={{
                          width: 4,
                          alignSelf: 'stretch',
                          backgroundColor: isStriked ? '#10b981' : cat.color,
                          opacity: isStriked ? 0.6 : 0.9,
                        }}
                      />

                      {/* Check Circle */}
                      <View
                        style={{
                          width: 21,
                          height: 21,
                          borderRadius: 10.5,
                          borderWidth: 1.8,
                          borderColor: isStriked ? '#10b981' : isDark ? 'rgba(255,255,255,0.24)' : '#cbd5e1',
                          backgroundColor: isStriked ? '#10b981' : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isStriked && <Check size={12} color="#ffffff" strokeWidth={3} />}
                      </View>

                      {/* Tinted Category Icon Badge */}
                      <View
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 8,
                          backgroundColor: isStriked
                            ? isDark
                              ? 'rgba(255,255,255,0.05)'
                              : '#e2e8f0'
                            : isDark
                            ? `${cat.color}24`
                            : cat.lightBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <CatIcon size={13} color={isStriked ? textMuted : cat.color} />
                      </View>

                      {/* Item Name */}
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 14,
                          fontWeight: isStriked ? '500' : '700',
                          color: isStriked ? textMuted : textPrimary,
                          textDecorationLine: isStriked ? 'line-through' : 'none',
                        }}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>

                      {/* Right Badges: Subtle Category Pill + Quantity Pill */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        {item.quantity ? (
                          <View
                            style={{
                              paddingHorizontal: 7.5,
                              paddingVertical: 2.5,
                              borderRadius: 7,
                              backgroundColor: isStriked
                                ? isDark
                                  ? 'rgba(255,255,255,0.06)'
                                  : '#e2e8f0'
                                : isDark
                                ? 'rgba(255,255,255,0.08)'
                                : '#f1f5f9',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: isStriked ? textMuted : textPrimary,
                                textDecorationLine: isStriked ? 'line-through' : 'none',
                              }}
                            >
                              {item.quantity}
                            </Text>
                          </View>
                        ) : null}

                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 7,
                            paddingVertical: 2.5,
                            borderRadius: 7,
                            backgroundColor: isStriked
                              ? isDark
                                ? 'rgba(255,255,255,0.04)'
                                : '#f1f5f9'
                              : isDark
                              ? `${cat.color}22`
                              : `${cat.color}14`,
                          }}
                        >
                          <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: isStriked ? textMuted : cat.color }} />
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '700',
                              color: isStriked ? textMuted : cat.color,
                            }}
                          >
                            {shortCat}
                          </Text>
                        </View>

                        {isStriked && (
                          <TouchableOpacity
                            onPress={() => handleDeleteItem(item)}
                            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 7,
                              backgroundColor: 'rgba(239,68,68,0.12)',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Trash2 size={12.5} color="#ef4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )
          ) : boughtItems.length === 0 ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 64 }}>
              <CheckCircle2 size={48} color={textMuted} style={{ opacity: 0.45 }} />
              <Text style={{ color: textMuted, fontWeight: '700', fontSize: 14, marginTop: 12 }}>Henüz alınan ürün yok.</Text>
            </View>
          ) : (
            <View style={{ backgroundColor: detailBg }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: detailDivider,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: textMuted, textTransform: 'uppercase' }}>
                  Tamamlanan Ürünler
                </Text>
                <TouchableOpacity
                  onPress={handleClearBoughtTab}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 12,
                    backgroundColor: 'rgba(239,68,68,0.12)',
                  }}
                >
                  <Trash2 size={13} color="#ef4444" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#ef4444' }}>Alınanları Sil ({boughtItems.length})</Text>
                </TouchableOpacity>
              </View>

              <View style={{ backgroundColor: detailBg }}>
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
                        gap: 12,
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        backgroundColor: idx % 2 === 0 ? rowLightBg : rowDarkBg,
                        borderBottomWidth: 1,
                        borderBottomColor: detailDivider,
                        opacity: 0.78,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => handleToggleItem(item)}
                        style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#10b981', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Check size={13} color="white" strokeWidth={3} />
                      </TouchableOpacity>
                      <View style={{ padding: 7, borderRadius: 10, backgroundColor: isDark ? `${cat.color}22` : cat.lightBg }}>
                        <CatIcon size={14} color={cat.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '600', textDecorationLine: 'line-through', color: textMuted }}>
                          {item.name}
                        </Text>
                        {item.quantity ? (
                          <Text style={{ fontSize: 11, color: textMuted, textDecorationLine: 'line-through' }}>{item.quantity}</Text>
                        ) : null}
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteItem(item)} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
                        <Trash2 size={15} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* ── FLOATING "ALINANLARI SİL" BAR WHEN ITEMS ARE STRIKED ── */}
        {detailTab === 'pending' && strikedCount > 0 && (
          <View
            style={{
              position: 'absolute',
              bottom: bottomTabOffset + 8,
              left: 14,
              right: 14,
              zIndex: 40,
            }}
          >
            <View
              style={{
                backgroundColor: isDark ? '#1e293b' : '#0f172a',
                borderRadius: 20,
                paddingHorizontal: 14,
                paddingVertical: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
                elevation: 10,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <TouchableOpacity
                onPress={() => setStrikedItemIds(new Set())}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={15} color="#fff" />
              </TouchableOpacity>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5, flex: 1 }} numberOfLines={1}>
                {strikedCount} ürün çizildi
              </Text>

              <TouchableOpacity
                onPress={() => handleMoveAllStrikedToBought(activeStrikedIds)}
                disabled={isBatchWorking}
                activeOpacity={0.85}
                style={{
                  backgroundColor: '#10b981',
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Check size={14} color="#fff" strokeWidth={3} />
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Alındı</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleDeleteAllStriked(activeStrikedIds)}
                disabled={isBatchWorking}
                activeOpacity={0.85}
                style={{
                  backgroundColor: '#ef4444',
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                  borderRadius: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {isBatchWorking ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Trash2 size={14} color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>Alınanları Sil ({strikedCount})</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* FAB */}
        <TouchableOpacity
          onPress={() => openAddModal('single')}
          style={{ position: 'absolute', bottom: bottomTabOffset + (strikedCount > 0 ? 74 : 12), right: 18, zIndex: 35 }}
          activeOpacity={0.85}
        >
          <LinearGradient colors={theme.gradient} style={styles.fabGradient}>
            <Plus size={26} color="white" />
          </LinearGradient>
        </TouchableOpacity>

        {/* ── COMPACT QUICK-ADD BOTTOM SHEET (Matches Live UI) ── */}
        <Modal visible={isAddItemOpen} onRequestClose={() => setIsAddItemOpen(false)} transparent animationType="slide" statusBarTranslucent>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2, 6, 23, 0.52)' }}
          >
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsAddItemOpen(false)} />
            <View
              style={{
                backgroundColor: isDark ? '#0e1526' : '#fbfcff',
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                paddingHorizontal: 18,
                paddingTop: 10,
                paddingBottom: Math.max(insets.bottom, 14) + 6,
                maxHeight: '86%',
                borderTopWidth: 2,
                borderColor: isDark ? `${theme.solidBg}60` : `${theme.solidBg}45`,
                overflow: 'hidden',
              }}
            >
              {/* Soft Premium Ambient Top Wash */}
              <LinearGradient
                colors={
                  isDark
                    ? [`${theme.solidBg}28`, `${theme.gradient[1]}10`, 'transparent']
                    : [`${theme.solidBg}18`, `${theme.gradient[1]}0A`, 'transparent']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 135 }}
                pointerEvents="none"
              />

              {/* Gradient Handle */}
              <LinearGradient
                colors={theme.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ width: 42, height: 4.5, borderRadius: 3, alignSelf: 'center', marginBottom: 14, opacity: 0.78 }}
              />

              {/* Compact Header */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 15 }}>
                <LinearGradient
                  colors={theme.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 13,
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: theme.solidBg,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.35,
                    shadowRadius: 8,
                    elevation: 5,
                  }}
                >
                  {addMode === 'single' ? (
                    <ShoppingCart size={18} color="#ffffff" />
                  ) : (
                    <Layers size={18} color="#ffffff" />
                  )}
                </LinearGradient>

                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontSize: 17.5, fontWeight: '900', letterSpacing: -0.3, color: textPrimary }}>
                    {addMode === 'single' ? 'Ürün Ekle' : 'Toplu Ürün Ekle'}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 8,
                        backgroundColor: isDark ? `${theme.solidBg}28` : `${theme.solidBg}16`,
                      }}
                    >
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.solidBg }} />
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.solidBg }} numberOfLines={1}>
                        {selectedList.name}
                      </Text>
                    </View>
                  </View>
                </View>

                {addMode === 'bulk' && (
                  <TouchableOpacity
                    onPress={() => setAddMode('single')}
                    style={{
                      paddingHorizontal: 10,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: isDark ? `${theme.solidBg}24` : `${theme.solidBg}14`,
                      borderWidth: 1,
                      borderColor: `${theme.solidBg}35`,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <ArrowLeft size={14} color={theme.solidBg} />
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.solidBg }}>Hızlı</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={() => setIsAddItemOpen(false)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X size={16} color={textSecondary} />
                </TouchableOpacity>
              </View>

              {addMode === 'single' ? (
                <View style={{ gap: 12 }}>
                  {/* Quick One-Tap Strip */}
                  {quickEmojiStaples.length > 0 && (
                    <View style={{ gap: 8 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.solidBg, letterSpacing: 0.7 }}>
                        ⚡ HIZLI EKLE (TEK DOKUNUŞ)
                      </Text>
                      <ScrollView
                        horizontal
                        keyboardShouldPersistTaps="always"
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingRight: 4, paddingVertical: 2 }}
                      >
                        {quickEmojiStaples.map((staple) => (
                          <TouchableOpacity
                            key={staple.name}
                            onPress={() => handleAddItem(staple.name, false, true)}
                            activeOpacity={0.75}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingLeft: 10,
                              paddingRight: 8,
                              paddingVertical: 7.5,
                              borderRadius: 14,
                              backgroundColor: isDark ? '#162036' : '#ffffff',
                              borderWidth: 1,
                              borderColor: isDark ? `${theme.solidBg}42` : `${theme.solidBg}2E`,
                              shadowColor: theme.solidBg,
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isDark ? 0.16 : 0.08,
                              shadowRadius: 5,
                              elevation: 2,
                            }}
                          >
                            <Text style={{ fontSize: 14 }}>{staple.emoji}</Text>
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: textPrimary }}>{staple.name}</Text>
                            <View
                              style={{
                                width: 18,
                                height: 18,
                                borderRadius: 9,
                                backgroundColor: isDark ? `${theme.solidBg}28` : `${theme.solidBg}18`,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Plus size={11} color={theme.solidBg} strokeWidth={2.8} />
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {/* Compact Autocomplete Pills while typing */}
                  {suggestions.length > 0 && (
                    <ScrollView
                      horizontal
                      keyboardShouldPersistTaps="always"
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 6 }}
                    >
                      {suggestions.map((s, i) => (
                        <TouchableOpacity
                          key={`${s}-${i}`}
                          onPress={() => handleAddItem(s, false, true)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 11,
                            backgroundColor: isDark ? `${theme.solidBg}22` : '#eef2ff',
                            borderWidth: 1,
                            borderColor: isDark ? `${theme.solidBg}40` : '#c7d2fe',
                          }}
                        >
                          <Search size={11} color={theme.solidBg} />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.solidBg }}>{s}</Text>
                          <Plus size={11} color={theme.solidBg} strokeWidth={2.8} />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}

                  {/* Collapsible Category Selector Grid */}
                  {isCategorySelectorOpen && (
                    <ScrollView
                      style={{
                        maxHeight: 165,
                        backgroundColor: isDark ? '#1a2335' : '#f8fafc',
                        padding: 8,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
                      }}
                      keyboardShouldPersistTaps="always"
                      nestedScrollEnabled
                    >
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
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
                              style={{
                                alignItems: 'center',
                                padding: 8,
                                borderRadius: 12,
                                marginBottom: 4,
                                width: '31%',
                                backgroundColor: isSelected ? `${config.color}20` : 'transparent',
                              }}
                            >
                              <View
                                style={{
                                  width: 28,
                                  height: 28,
                                  borderRadius: 14,
                                  backgroundColor: config.lightBg,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  marginBottom: 3,
                                }}
                              >
                                <CatIcon size={14} color={config.color} />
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
                                {cat}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
                  )}

                  {/* Bottom Control Row: [Category v] [Input] [≡+] [+] */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setIsCategorySelectorOpen((v) => !v)}
                      activeOpacity={0.8}
                      style={{
                        width: 50,
                        height: 46,
                        borderRadius: 14,
                        backgroundColor: isCategorySelectorOpen
                          ? isDark
                            ? `${theme.solidBg}28`
                            : `${theme.solidBg}16`
                          : isDark
                          ? '#162036'
                          : '#ffffff',
                        borderWidth: 1.5,
                        borderColor: isCategorySelectorOpen
                          ? theme.solidBg
                          : isDark
                          ? `${theme.solidBg}35`
                          : `${theme.solidBg}28`,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                      }}
                    >
                      {(() => {
                        if (selectedCategory === 'Diğer' && !newItemName.trim()) {
                          return <ShoppingBag size={18} color={theme.solidBg} />;
                        }
                        const activeCat = selectedCategory !== 'Diğer' ? selectedCategory : liveDetectedCategory;
                        const CatIcon = CATEGORY_CONFIG[activeCat]?.icon || ShoppingBag;
                        const catColor = activeCat === 'Diğer' ? theme.solidBg : CATEGORY_CONFIG[activeCat].color;
                        return <CatIcon size={18} color={catColor} />;
                      })()}
                      <ChevronDown size={12} color={theme.solidBg} />
                    </TouchableOpacity>

                    <TextInput
                      style={{
                        flex: 1,
                        height: 46,
                        borderRadius: 14,
                        backgroundColor: isDark ? '#162036' : '#ffffff',
                        borderWidth: 1.5,
                        borderColor: newItemName.trim()
                          ? theme.solidBg
                          : isDark
                          ? `${theme.solidBg}35`
                          : `${theme.solidBg}28`,
                        paddingHorizontal: 14,
                        fontSize: 14,
                        fontWeight: '600',
                        color: textPrimary,
                      }}
                      placeholder="Örn: 2 ekmek, süt, elma..."
                      placeholderTextColor={textMuted}
                      value={newItemName}
                      onChangeText={setNewItemName}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={() => handleAddItem()}
                    />

                    <TouchableOpacity
                      onPress={() => setAddMode('bulk')}
                      activeOpacity={0.8}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 14,
                        backgroundColor: isDark ? `${theme.solidBg}28` : `${theme.solidBg}16`,
                        borderWidth: 1.5,
                        borderColor: isDark ? `${theme.solidBg}48` : `${theme.solidBg}36`,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <ListPlus size={20} color={theme.solidBg} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => handleAddItem()}
                      disabled={!newItemName.trim()}
                      activeOpacity={0.85}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 14,
                        overflow: 'hidden',
                        opacity: newItemName.trim() ? 1 : 0.48,
                        shadowColor: theme.solidBg,
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: newItemName.trim() ? 0.36 : 0,
                        shadowRadius: 7,
                        elevation: newItemName.trim() ? 4 : 0,
                      }}
                    >
                      <LinearGradient
                        colors={theme.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={22} color="#ffffff" strokeWidth={2.7} />
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
                  {/* Textarea + Immediate Submit CTA directly below so keyboard never hides it */}
                  <View style={{ gap: 8 }}>
                    <TextInput
                      multiline
                      value={bulkInputText}
                      onChangeText={setBulkInputText}
                      placeholder={'Alt alta veya virgülle yaz:\n2 kg domates, 1 lt süt, ekmek'}
                      placeholderTextColor={textMuted}
                      textAlignVertical="top"
                      style={{
                        minHeight: 82,
                        maxHeight: 115,
                        backgroundColor: isDark ? '#1a2335' : '#f8fafc',
                        borderRadius: 15,
                        borderWidth: 1.5,
                        borderColor: isDark ? '#2c3954' : '#e2e8f0',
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
                        style={{ height: 46, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}
                      >
                        <Layers size={16} color="#fff" />
                        <Text style={{ fontSize: 14, fontWeight: '900', color: '#fff' }}>
                          Toplu Ekle ({bulkPreviewItems.length} Ürün)
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>

                  {/* Quick Packs */}
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                      Hazır Sepet Paketleri
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                      {QUICK_PACKS.map((pack) => (
                        <TouchableOpacity
                          key={pack.id}
                          onPress={() => applyQuickPack(pack.items)}
                          activeOpacity={0.8}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 11,
                            paddingVertical: 7,
                            borderRadius: 12,
                            backgroundColor: isDark ? `${theme.solidBg}22` : `${theme.solidBg}12`,
                            borderWidth: 1,
                            borderColor: `${theme.solidBg}40`,
                          }}
                        >
                          <Text style={{ fontSize: 14 }}>{pack.emoji}</Text>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: theme.solidBg }}>{pack.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>

                  {/* Multi-select chips */}
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: textMuted, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                        Dokunarak Çoklu Seç
                      </Text>
                      {bulkPickedChips.length > 0 && (
                        <TouchableOpacity onPress={() => setBulkPickedChips([])}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#ef4444' }}>Sıfırla</Text>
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
                              paddingVertical: 6,
                              borderRadius: 9,
                              backgroundColor: picked ? theme.solidBg : isDark ? '#1a2335' : '#f1f5f9',
                              borderWidth: 1,
                              borderColor: picked ? theme.solidBg : cardBorder,
                            }}
                          >
                            {picked && <Check size={11} color="#fff" strokeWidth={3} />}
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: picked ? '#fff' : textPrimary }}>{itemName}</Text>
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

    return (
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: bottomTabOffset + 32 }} showsVerticalScrollIndicator={false}>
          <SafeAreaView edges={['top']} />
          <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <LinearGradient
                colors={['#6366f1', '#7c3aed']}
                style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: '#6366f1', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6 }}
              >
                <ShoppingCart size={24} color="white" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 24, fontWeight: '900', letterSpacing: -0.5, color: textPrimary }}>
                  Alışveriş <Text style={{ color: '#6366f1' }}>Listeleri</Text>
                </Text>
                <Text style={{ fontSize: 12.5, color: textSecondary, marginTop: 2 }}>
                  Kategorili listelerle market alışverişini kolaylaştır
                </Text>
              </View>
              {lists.length > 0 && (
                <TouchableOpacity
                  onPress={() => openWidgetModal()}
                  activeOpacity={0.82}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 11,
                    paddingVertical: 8,
                    borderRadius: 13,
                    backgroundColor: pinnedNotifListId ? '#10b981' : isDark ? 'rgba(99,102,241,0.18)' : '#eef2ff',
                    borderWidth: 1,
                    borderColor: pinnedNotifListId ? '#10b981' : isDark ? 'rgba(99,102,241,0.35)' : '#c7d2fe',
                  }}
                >
                  <LayoutGrid size={14} color={pinnedNotifListId ? '#fff' : '#6366f1'} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: pinnedNotifListId ? '#fff' : '#6366f1' }}>
                    Widget
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Stats Strip */}
          {lists.length > 0 && (
            <View style={{ paddingHorizontal: 20, marginBottom: 22 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {[
                  { label: 'Liste', val: lists.length, gradient: ['#6366f1', '#7c3aed'] as [string, string], emoji: '📋' },
                  { label: 'Alınacak', val: totalPending, gradient: ['#f59e0b', '#d97706'] as [string, string], emoji: '🛒' },
                  { label: 'Alındı', val: totalBought, gradient: ['#10b981', '#059669'] as [string, string], emoji: '✅' },
                ].map((s) => (
                  <LinearGradient
                    key={s.label}
                    colors={s.gradient}
                    style={{ flex: 1, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', gap: 2, shadowColor: s.gradient[0], shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.28, shadowRadius: 8, elevation: 4 }}
                  >
                    <Text style={{ fontSize: 20 }}>{s.emoji}</Text>
                    <Text style={{ fontSize: 22, fontWeight: '900', color: 'white' }}>{s.val}</Text>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase', letterSpacing: 0.8 }}>{s.label}</Text>
                  </LinearGradient>
                ))}
              </View>
            </View>
          )}

          {lists.length === 0 ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 52, paddingHorizontal: 40 }}>
              <LinearGradient
                colors={['#6366f1', '#7c3aed']}
                style={{ width: 92, height: 92, borderRadius: 28, alignItems: 'center', justifyContent: 'center', shadowColor: '#6366f1', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 8, marginBottom: 22 }}
              >
                <ShoppingCart size={42} color="white" />
              </LinearGradient>
              <Text style={{ fontSize: 22, fontWeight: '900', color: textPrimary, textAlign: 'center', marginBottom: 8 }}>Alışverişe Başla</Text>
              <Text style={{ fontSize: 14, color: textSecondary, textAlign: 'center', lineHeight: 21, marginBottom: 26 }}>
                Haftalık market, pazar veya özel günler için renkli listeler oluşturun.
              </Text>
              <TouchableOpacity onPress={() => setIsCreateModalOpen(true)} activeOpacity={0.85}>
                <LinearGradient
                  colors={['#6366f1', '#7c3aed']}
                  style={{ borderRadius: 20, paddingHorizontal: 28, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  <Plus size={20} color="white" />
                  <Text style={{ color: 'white', fontWeight: '800', fontSize: 16 }}>İlk Listeyi Oluştur</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 20 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.4, color: textMuted }}>Listelerim</Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingList(null);
                    setNewListName('');
                    setNewListIcon('ShoppingCart');
                    setNewListColor('indigo');
                    setIsCreateModalOpen(true);
                  }}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#6366f1', '#7c3aed']}
                    style={{ borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Plus size={14} color="white" />
                    <Text style={{ color: 'white', fontWeight: '800', fontSize: 12 }}>Yeni Liste</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                {sortedLists.map((list) => {
                  const items = list.items || [];
                  const boughtItems = list.boughtItems || [];
                  const totalCount = items.length + boughtItems.length;
                  const progress = totalCount === 0 ? 0 : Math.round((boughtItems.length / totalCount) * 100);
                  const done = progress === 100 && totalCount > 0;
                  const theme = LIST_THEMES[list.colorId || 'indigo'] || LIST_THEMES.indigo;
                  const ListIcon = LIST_ICONS[list.icon || 'ShoppingCart'] || ShoppingCart;
                  const cardWidth = isSplit ? (280 - 12) / 2 : (winWidth - 52) / 2;

                  return (
                    <TouchableOpacity
                      key={list.id}
                      onPress={() => {
                        setSelectedListId(list.id);
                        setDetailTab('pending');
                        setStrikedItemIds(new Set());
                      }}
                      activeOpacity={0.86}
                      style={{ width: cardWidth, borderRadius: 24, overflow: 'hidden', shadowColor: theme.gradient[0], shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 5 }}
                    >
                      <LinearGradient
                        colors={theme.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ minHeight: 192, padding: 15, justifyContent: 'space-between' }}
                      >
                        <View style={{ position: 'absolute', top: -24, right: -24, width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.12)' }} />
                        <View style={{ position: 'absolute', bottom: -18, left: -18, width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.08)' }} />

                        {/* Top Row */}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.24)', alignItems: 'center', justifyContent: 'center' }}>
                            <ListIcon size={19} color="white" />
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              setSelectedMenuList(list);
                              setIsOptionsModalOpen(true);
                            }}
                            style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <MoreVertical size={14} color="white" />
                          </TouchableOpacity>
                        </View>

                        {/* Middle Preview Pills */}
                        {items.length > 0 ? (
                          <View style={{ backgroundColor: 'rgba(0,0,0,0.14)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 7, marginVertical: 8, gap: 2 }}>
                            {items.slice(0, 2).map((p, idx) => (
                              <Text key={`${p.id}-${idx}`} style={{ fontSize: 11, color: 'rgba(255,255,255,0.92)', fontWeight: '600' }} numberOfLines={1}>
                                • {p.name}{p.quantity ? ` (${p.quantity})` : ''}
                              </Text>
                            ))}
                            {items.length > 2 && (
                              <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.72)', fontWeight: '700' }}>
                                +{items.length - 2} ürün daha
                              </Text>
                            )}
                          </View>
                        ) : (
                          <View style={{ marginVertical: 10 }} />
                        )}

                        {/* Bottom Info */}
                        <View>
                          <Text style={{ fontSize: 17, fontWeight: '900', color: 'white', marginBottom: 4 }} numberOfLines={1}>
                            {list.name}
                          </Text>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                            <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.85)', fontWeight: '700' }}>
                              {items.length} bekliyor
                            </Text>
                            <Text style={{ fontSize: 11, color: 'white', fontWeight: '800' }}>
                              {done ? '✅ Tamam!' : `%${progress}`}
                            </Text>
                          </View>
                          <View style={{ height: 6, backgroundColor: 'rgba(255,255,255,0.26)', borderRadius: 3, overflow: 'hidden' }}>
                            <View style={{ height: '100%', borderRadius: 3, backgroundColor: 'white', width: `${progress}%` }} />
                          </View>
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}

                {/* Add New List Card */}
                <TouchableOpacity
                  onPress={() => {
                    setEditingList(null);
                    setNewListName('');
                    setNewListIcon('ShoppingCart');
                    setNewListColor('indigo');
                    setIsCreateModalOpen(true);
                  }}
                  activeOpacity={0.75}
                  style={{
                    width: isSplit ? (280 - 12) / 2 : (winWidth - 52) / 2,
                    minHeight: 192,
                    borderRadius: 24,
                    borderWidth: 2,
                    borderColor: isDark ? 'rgba(99,102,241,0.4)' : '#c7d2fe',
                    borderStyle: 'dashed',
                    backgroundColor: isDark ? 'rgba(99,102,241,0.06)' : 'rgba(238,242,255,0.7)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                  }}
                >
                  <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: isDark ? 'rgba(99,102,241,0.55)' : '#818cf8', alignItems: 'center', justifyContent: 'center' }}>
                    <Plus size={20} color={isDark ? '#818cf8' : '#6366f1'} />
                  </View>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#818cf8' : '#6366f1' }}>Yeni Liste</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    );
  };

  if (selectedList && !isTabletLandscape) {
    return renderDetailView();
  }

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ position: 'absolute', top: -40, left: -20, width: 220, height: 220, borderRadius: 110, backgroundColor: isDark ? 'rgba(99,102,241,0.1)' : 'rgba(99,102,241,0.12)' }} />
        <View style={{ position: 'absolute', top: '22%', right: -40, width: 190, height: 190, borderRadius: 95, backgroundColor: isDark ? 'rgba(217,70,239,0.07)' : 'rgba(217,70,239,0.09)' }} />
      </View>

      <Stack.Screen options={{ headerShown: false }} />

      {isTabletLandscape ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ width: 320, borderRightWidth: 1, borderRightColor: cardBorder }}>{renderListsView(true)}</View>
          <View style={{ flex: 1 }}>
            {selectedList ? (
              renderDetailView()
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <ShoppingCart size={48} color={textMuted} style={{ opacity: 0.4 }} />
                <Text style={{ color: textMuted, fontWeight: '700', fontSize: 14, marginTop: 12 }}>Liste Seçilmedi</Text>
              </View>
            )}
          </View>
        </View>
      ) : (
        renderListsView(false)
      )}

      {/* Create / Edit List Modal */}
      <Modal visible={isCreateModalOpen} onRequestClose={() => setIsCreateModalOpen(false)} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <View style={{ backgroundColor: isDark ? '#0f1523' : 'white', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 }}>
            <View style={{ width: 40, height: 4, backgroundColor: isDark ? '#334155' : '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginBottom: 20 }} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: textPrimary }}>
                {editingList ? '✏️ Listeyi Düzenle' : '🛒 Yeni Liste Oluştur'}
              </Text>
              <TouchableOpacity onPress={() => setIsCreateModalOpen(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: isDark ? '#1e293b' : '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} color={textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, color: textMuted, marginBottom: 8 }}>Liste Adı</Text>
            <TextInput
              style={{ backgroundColor: isDark ? '#1e293b' : '#f8fafc', borderWidth: 1.5, borderColor: isDark ? '#334155' : '#e2e8f0', borderRadius: 14, paddingHorizontal: 16, height: 52, fontSize: 15, fontWeight: '600', color: textPrimary, marginBottom: 20 }}
              placeholder="Örn: Haftalık Market..."
              placeholderTextColor={textMuted}
              value={newListName}
              onChangeText={setNewListName}
            />

            <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, color: textMuted, marginBottom: 10 }}>İkon</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
              {Object.keys(LIST_ICONS).map((iconName) => {
                const IconComp = LIST_ICONS[iconName];
                const isSelected = newListIcon === iconName;
                return (
                  <TouchableOpacity
                    key={iconName}
                    onPress={() => setNewListIcon(iconName)}
                    style={{ padding: 12, borderRadius: 14, borderWidth: 2, backgroundColor: isSelected ? (isDark ? 'rgba(99,102,241,0.2)' : '#eef2ff') : isDark ? '#1e293b' : '#f8fafc', borderColor: isSelected ? '#6366f1' : isDark ? '#334155' : '#e2e8f0' }}
                  >
                    <IconComp size={18} color={isSelected ? '#6366f1' : textSecondary} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, color: textMuted, marginBottom: 10 }}>Tema Rengi</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 }}>
              {Object.entries(LIST_THEMES).map(([colorKey, t]) => {
                const isSelected = newListColor === colorKey;
                return (
                  <TouchableOpacity key={colorKey} onPress={() => setNewListColor(colorKey)} style={{ alignItems: 'center', gap: 4 }}>
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: t.solidBg,
                        borderWidth: isSelected ? 3 : 0,
                        borderColor: isDark ? 'white' : '#0f172a',
                        transform: [{ scale: isSelected ? 1.15 : 1 }],
                      }}
                    />
                    <Text style={{ fontSize: 9, fontWeight: '700', color: textMuted }}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity onPress={handleSaveList} activeOpacity={0.85}>
              <LinearGradient colors={['#6366f1', '#7c3aed']} style={{ borderRadius: 16, paddingVertical: 16, alignItems: 'center', shadowColor: '#6366f1', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 5 }}>
                <Text style={{ color: 'white', fontWeight: '800', fontSize: 16 }}>{editingList ? 'Kaydet' : 'Oluştur'}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* List Options Bottom Sheet */}
      <Modal animationType="slide" transparent visible={isOptionsModalOpen} onRequestClose={() => setIsOptionsModalOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor: isDark ? '#0f1523' : 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 }}>
            <View style={{ width: 40, height: 4, backgroundColor: isDark ? '#334155' : '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
            <Text style={{ fontSize: 15, fontWeight: '800', color: textPrimary, textAlign: 'center', marginBottom: 16 }}>
              {selectedMenuList?.name || 'Liste Seçenekleri'}
            </Text>

            {selectedMenuList && (
              <View style={{ gap: 4 }}>
                {sortedLists.findIndex((l) => l.id === selectedMenuList.id) > 0 && (
                  <TouchableOpacity onPress={() => handleMoveList(selectedMenuList, 'up')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12 }}>
                    <ChevronUp size={18} color="#6366f1" />
                    <Text style={{ color: textPrimary, fontWeight: '700', fontSize: 14 }}>Yukarı Taşı</Text>
                  </TouchableOpacity>
                )}
                {sortedLists.findIndex((l) => l.id === selectedMenuList.id) < sortedLists.length - 1 && (
                  <TouchableOpacity onPress={() => handleMoveList(selectedMenuList, 'down')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12 }}>
                    <ChevronDown size={18} color="#6366f1" />
                    <Text style={{ color: textPrimary, fontWeight: '700', fontSize: 14 }}>Aşağı Taşı</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => {
                    setNewListName(selectedMenuList.name);
                    setNewListIcon(selectedMenuList.icon);
                    setNewListColor(selectedMenuList.colorId || 'indigo');
                    setEditingList(selectedMenuList);
                    setIsOptionsModalOpen(false);
                    setIsCreateModalOpen(true);
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12 }}
                >
                  <Edit2 size={18} color={textSecondary} />
                  <Text style={{ color: textPrimary, fontWeight: '700', fontSize: 14 }}>Düzenle</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDeleteList(selectedMenuList.id)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, backgroundColor: isDark ? 'rgba(239,68,68,0.1)' : '#fff1f2' }}
                >
                  <Trash2 size={18} color="#ef4444" />
                  <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 14 }}>Sil</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setIsOptionsModalOpen(false)} style={{ paddingVertical: 12, marginTop: 4, backgroundColor: isDark ? '#1e293b' : '#f1f5f9', borderRadius: 12, alignItems: 'center' }}>
                  <Text style={{ color: textSecondary, fontWeight: '700', fontSize: 14 }}>İptal</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
      {/* ─── WIDGET PREVIEW & PIN MODAL ─── */}
      <Modal animationType="slide" transparent visible={isWidgetModalOpen} onRequestClose={() => setIsWidgetModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.62)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setIsWidgetModalOpen(false)} />
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 20,
              paddingBottom: Math.max(insets.bottom, 18) + 12,
              maxHeight: '88%',
            }}
          >
            <View style={{ width: 40, height: 4, backgroundColor: isDark ? '#334155' : '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginBottom: 14 }} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '900', color: textPrimary }}>📲 Alışveriş Widget'ı</Text>
                <Text style={{ fontSize: 12, color: textSecondary, marginTop: 1 }}>
                  Telefonunuzdan listeyi anında takip edin & işaretleyin
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsWidgetModalOpen(false)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: isDark ? '#1e293b' : '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} color={textSecondary} />
              </TouchableOpacity>
            </View>

            {/* List Picker Chips if 2+ lists */}
            {sortedLists.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, marginBottom: 12 }}>
                {sortedLists.map((l) => {
                  const active = widgetTargetList?.id === l.id;
                  return (
                    <TouchableOpacity
                      key={l.id}
                      onPress={() => setWidgetListId(l.id)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 10,
                        backgroundColor: active ? '#6366f1' : isDark ? '#1e293b' : '#f1f5f9',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : textSecondary }}>{l.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Live Interactive Android Widget Preview */}
            {widgetTargetList && (
              <LinearGradient
                colors={(LIST_THEMES[widgetTargetList.colorId || 'indigo'] || LIST_THEMES.indigo).gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 22, padding: 12, marginBottom: 16 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14.5 }} numberOfLines={1}>
                    🛒 {widgetTargetList.name}
                  </Text>
                  <View style={{ backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>
                      {(widgetTargetList.items || []).filter((i) => !i.isBought).length} ürün
                    </Text>
                  </View>
                </View>

                <View style={{ backgroundColor: isDark ? '#0f1624' : '#ffffff', borderRadius: 15, padding: 8, maxHeight: 175 }}>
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
                              paddingVertical: 7,
                              paddingHorizontal: 6,
                              borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                              borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                            }}
                          >
                            <View style={{ width: 17, height: 17, borderRadius: 8.5, borderWidth: 1.5, borderColor: '#6366f1', backgroundColor: isDark ? '#1e293b' : '#f8fafc' }} />
                            <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: textPrimary }} numberOfLines={1}>
                              {item.name}
                            </Text>
                            {item.quantity ? (
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#6366f1' }}>{item.quantity}</Text>
                            ) : null}
                          </TouchableOpacity>
                        ))}
                    </ScrollView>
                  )}
                </View>
              </LinearGradient>
            )}

            {/* Action 1: Native Android Home Screen Widget */}
            <TouchableOpacity
              onPress={handleRequestPinAndroidWidget}
              activeOpacity={0.85}
              style={{ marginBottom: 10 }}
            >
              <LinearGradient
                colors={['#4f46e5', '#7c3aed']}
                style={{ height: 48, borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <LayoutGrid size={17} color="#fff" />
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>Ana Ekrana Widget Ekle (Android)</Text>
              </LinearGradient>
            </TouchableOpacity>

            {/* Action 2: Live Pinned Notification Widget (Works right now in Expo Go too!) */}
            <TouchableOpacity
              onPress={() => handleToggleStickyNotification(widgetTargetList)}
              activeOpacity={0.85}
              style={{
                height: 48,
                borderRadius: 15,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor:
                  widgetTargetList && pinnedNotifListId === widgetTargetList.id
                    ? 'rgba(16, 185, 129, 0.14)'
                    : isDark
                    ? '#1e293b'
                    : '#f1f5f9',
                borderWidth: 1.5,
                borderColor:
                  widgetTargetList && pinnedNotifListId === widgetTargetList.id ? '#10b981' : cardBorder,
              }}
            >
              <BellRing
                size={17}
                color={widgetTargetList && pinnedNotifListId === widgetTargetList.id ? '#10b981' : textPrimary}
              />
              <Text
                style={{
                  fontWeight: '800',
                  fontSize: 13.5,
                  color: widgetTargetList && pinnedNotifListId === widgetTargetList.id ? '#10b981' : textPrimary,
                }}
              >
                {widgetTargetList && pinnedNotifListId === widgetTargetList.id
                  ? '✓ Bildirim Çubuğunda Sabit (Kaldır)'
                  : 'Bildirim Çubuğuna Sabitle (Canlı Takip)'}
              </Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 11, color: textMuted, textAlign: 'center', marginTop: 10, lineHeight: 16 }}>
              Not: Ana ekran widget'ı Android APK derlemesinde doğrudan eklenir; Expo Go'da anlık takip için Bildirim Çubuğuna Sabitle özelliğini kullanabilirsiniz.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  headerGradient: {
    paddingTop: 6,
    paddingBottom: 10,
    paddingHorizontal: 14,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    gap: 8,
    overflow: 'hidden',
  },
  headerCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabGradient: {
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 8,
  },
});
