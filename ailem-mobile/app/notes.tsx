import AsyncStorage from '@react-native-async-storage/async-storage';
import { format, isValid, parseISO } from 'date-fns';
import { tr } from 'date-fns/locale';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Briefcase,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Dices,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Globe,
  Grid,
  Image as ImageIcon,
  Key,
  Landmark,
  Layers,
  LayoutList,
  Link as LinkIcon,
  List,
  Lock,
  Mail,
  Maximize2,
  Minus,
  MoreHorizontal,
  NotebookPen,
  Palette,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  Trash2,
  Users,
  Wifi,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line as SvgLine, Pattern, Rect } from 'react-native-svg';
import {
  AppButton,
  Chip,
  EmptyState,
  HeaderAction,
  IconTile,
  ProgressBar,
  ScreenHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';
import { useAppTheme } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import { Note, Notebook, NotebookSection } from '../lib/data';
import {
  addNotebook,
  addNoteToSection,
  deleteNotebook,
  deleteNoteFromSection,
  onNotebooksUpdate,
  onNotesUpdate,
  updateNotebook,
  updateNoteInSection,
} from '../lib/dataService';

type ScreenMode = 'home' | 'folder' | 'editor';
type HomeTab = 'all' | 'folders' | 'vault';
type ViewDensity = 'grid' | 'list' | 'compact';
type PaperStyle = 'plain' | 'lined' | 'grid' | 'dots';

interface PasswordTemplate {
  id: string;
  label: string;
  name: string;
  cat: string;
}

const DEFAULT_PASSWORD_TEMPLATES: PasswordTemplate[] = [
  { id: '1', label: '🎬 Netflix', name: 'Netflix', cat: 'Sosyal Medya' },
  { id: '2', label: '📱 Instagram', name: 'Instagram', cat: 'Sosyal Medya' },
  { id: '3', label: '📶 Ev Wi-Fi', name: 'Ev Wi-Fi', cat: 'Wi-Fi' },
  { id: '4', label: '🏛️ e-Devlet', name: 'e-Devlet', cat: 'Diğer' },
  { id: '5', label: '🏦 Banka', name: 'Banka Hesabı', cat: 'Banka' },
  { id: '6', label: '📧 Gmail', name: 'Gmail', cat: 'E-posta' },
];

const NOTE_COLORS = [
  { id: 'purple', bg: '#7C3AED', light: '#F5F3FF', darkBg: 'rgba(124, 58, 237, 0.18)', label: 'Mor' },
  { id: 'pink', bg: '#EC4899', light: '#FDF2F8', darkBg: 'rgba(236, 72, 153, 0.18)', label: 'Pembe' },
  { id: 'blue', bg: '#3B82F6', light: '#EFF6FF', darkBg: 'rgba(59, 130, 246, 0.18)', label: 'Mavi' },
  { id: 'teal', bg: '#0891B2', light: '#ECFEFF', darkBg: 'rgba(8, 145, 178, 0.18)', label: 'Turkuaz' },
  { id: 'green', bg: '#10B981', light: '#ECFDF5', darkBg: 'rgba(16, 185, 129, 0.18)', label: 'Yeşil' },
  { id: 'amber', bg: '#F59E0B', light: '#FFFBEB', darkBg: 'rgba(245, 158, 11, 0.18)', label: 'Kehribar' },
  { id: 'orange', bg: '#F97316', light: '#FFF7ED', darkBg: 'rgba(249, 115, 22, 0.18)', label: 'Turuncu' },
  { id: 'red', bg: '#EF4444', light: '#FEF2F2', darkBg: 'rgba(239, 68, 68, 0.18)', label: 'Kırmızı' },
  { id: 'indigo', bg: '#4F46E5', light: '#EEF2FF', darkBg: 'rgba(79, 70, 229, 0.18)', label: 'Çivit' },
  { id: 'slate', bg: '#64748B', light: '#F8FAFC', darkBg: 'rgba(100, 116, 139, 0.2)', label: 'Gri' },
  { id: 'white', bg: '#CBD5E1', light: '#FFFFFF', darkBg: '#181C2E', label: 'Sade' },
  { id: 'black', bg: '#334155', light: '#F1F5F9', darkBg: '#0F172A', label: 'Koyu' },
];

const FOLDER_COLORS = [
  '#7C3AED',
  '#EC4899',
  '#3B82F6',
  '#0891B2',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#4F46E5',
];

const FOLDER_ICONS = ['📝', '📁', '🏠', '💡', '🛒', '📌', '✈️', '🩺', '🍳', '💼', '❤️', '🔐'];

const getNoteColor = (id?: string) =>
  NOTE_COLORS.find((c) => c.id === id) || NOTE_COLORS[0];

const getPasswordCategoryTheme = (category?: string, isDark?: boolean) => {
  const cat = (category || '').toLowerCase();
  if (cat.includes('sosyal')) {
    return {
      primary: '#6366F1',
      soft: isDark ? 'rgba(99,102,241,0.22)' : '#EEF2FF',
      icon: 'globe' as const,
    };
  }
  if (cat.includes('banka') || cat.includes('finans')) {
    return {
      primary: '#10B981',
      soft: isDark ? 'rgba(16,185,129,0.22)' : '#ECFDF5',
      icon: 'bank' as const,
    };
  }
  if (cat.includes('posta') || cat.includes('mail')) {
    return {
      primary: '#F59E0B',
      soft: isDark ? 'rgba(245,158,11,0.22)' : '#FFFBEB',
      icon: 'mail' as const,
    };
  }
  if (cat.includes('wi-fi') || cat.includes('wifi') || cat.includes('internet')) {
    return {
      primary: '#0EA5E9',
      soft: isDark ? 'rgba(14,165,233,0.22)' : '#F0F9FF',
      icon: 'wifi' as const,
    };
  }
  if (cat.includes('iş') || cat.includes('is')) {
    return {
      primary: '#E11D48',
      soft: isDark ? 'rgba(225,29,72,0.22)' : '#FFF1F2',
      icon: 'work' as const,
    };
  }
  if (cat.includes('alışveriş') || cat.includes('ticaret')) {
    return {
      primary: '#9333EA',
      soft: isDark ? 'rgba(147,51,234,0.22)' : '#FAF5FF',
      icon: 'shop' as const,
    };
  }
  return {
    primary: '#7C3AED',
    soft: isDark ? 'rgba(124,58,237,0.22)' : '#F5F3FF',
    icon: 'shield' as const,
  };
};

const renderVaultCategoryIcon = (
  iconType: 'globe' | 'bank' | 'mail' | 'wifi' | 'work' | 'shop' | 'shield',
  color: string,
  size = 18
) => {
  switch (iconType) {
    case 'globe':
      return <Globe size={size} color={color} />;
    case 'bank':
      return <Landmark size={size} color={color} />;
    case 'mail':
      return <Mail size={size} color={color} />;
    case 'wifi':
      return <Wifi size={size} color={color} />;
    case 'work':
      return <Briefcase size={size} color={color} />;
    case 'shop':
      return <ShoppingBag size={size} color={color} />;
    default:
      return <ShieldCheck size={size} color={color} />;
  }
};

const getPasswordStrength = (pwd: string) => {
  if (!pwd) return { label: '', color: '#94A3B8', ratio: 0 };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { label: 'Zayıf', color: '#E11D48', ratio: 0.34 };
  if (score <= 2) return { label: 'Orta', color: '#F59E0B', ratio: 0.68 };
  return { label: 'Güçlü', color: '#10B981', ratio: 1 };
};

function PaperBackgroundOverlay({ type, isDark }: { type: PaperStyle; isDark: boolean }) {
  if (type === 'plain') return null;
  const strokeColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(99,102,241,0.16)';
  const dotColor = isDark ? 'rgba(255,255,255,0.24)' : 'rgba(99,102,241,0.32)';

  if (type === 'lined') {
    return (
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Pattern id="lined-pattern" width="100%" height="36" patternUnits="userSpaceOnUse">
            <SvgLine x1="0" y1="35" x2="100%" y2="35" stroke={strokeColor} strokeWidth="1" />
          </Pattern>
          <Rect width="100%" height="100%" fill="url(#lined-pattern)" />
        </Svg>
      </View>
    );
  }

  if (type === 'grid') {
    return (
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Pattern id="grid-pattern" width="36" height="36" patternUnits="userSpaceOnUse">
            <SvgLine x1="0" y1="36" x2="36" y2="36" stroke={strokeColor} strokeWidth="1" />
            <SvgLine x1="36" y1="0" x2="36" y2="36" stroke={strokeColor} strokeWidth="1" />
          </Pattern>
          <Rect width="100%" height="100%" fill="url(#grid-pattern)" />
        </Svg>
      </View>
    );
  }

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Pattern id="dots-pattern" width="24" height="24" patternUnits="userSpaceOnUse">
          <Circle cx="12" cy="12" r="1.4" fill={dotColor} />
        </Pattern>
        <Rect width="100%" height="100%" fill="url(#dots-pattern)" />
      </Svg>
    </View>
  );
}

const extractLinks = (text: string): string[] => {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s]+/gi);
  return matches ? Array.from(new Set(matches)) : [];
};

const countCheckboxes = (text: string) => {
  if (!text) return { total: 0, done: 0 };
  const lines = text.split('\n');
  let total = 0;
  let done = 0;
  for (const line of lines) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('☑')) {
      total += 1;
      done += 1;
    } else if (trimmed.startsWith('☐')) {
      total += 1;
    }
  }
  return { total, done };
};

export default function NotesScreen() {
  const router = useRouter();
  const { theme, isDark, colors } = useAppTheme();
  const { familyId, familyMembers, loading: authLoading } = useAuth();
  const insets = useSafeAreaInsets();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const palette = {
    bg: theme.bg,
    surface: theme.card,
    surfaceSubtle: theme.cardSubtle,
    border: theme.cardBorder,
    text: theme.textPrimary,
    muted: theme.textSecondary,
    subtle: theme.textMuted,
    accent: colors.primary,
    accentLight: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)',
    accentText: isDark ? '#a5b4fc' : colors.primaryDark,
    indigo: colors.primary,
    pink: '#EC4899',
    emerald: theme.semantic.success,
    emeraldBg: isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)',
    amber: theme.semantic.warning,
    amberBg: isDark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.1)',
    danger: theme.semantic.danger,
    dangerBg: isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)',
    inputBg: theme.inputBg,
    inputBorder: theme.inputBorder,
  };

  // Core state
  const [notes, setNotes] = useState<Note[]>([]);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [notesLoaded, setNotesLoaded] = useState(false);
  const [notebooksLoaded, setNotebooksLoaded] = useState(false);
  const loading = !(notesLoaded && notebooksLoaded);

  // Navigation & view state
  const [selectedMemberId, setSelectedMemberId] = useState<string>('shared');
  const [memberReady, setMemberReady] = useState(false);
  const didInitScopeRef = useRef(false);
  const userTouchedScopeRef = useRef(false);
  const creatingNoteRef = useRef(false);
  const notesRef = useRef<Note[]>([]);
  notesRef.current = notes;
  const [screen, setScreen] = useState<ScreenMode>('home');
  const [homeTab, setHomeTab] = useState<HomeTab>('all');
  const [viewDensity, setViewDensity] = useState<ViewDensity>('grid');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string>('default');
  const [activeSubSectionId, setActiveSubSectionId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [returnScreen, setReturnScreen] = useState<'home' | 'folder'>('home');

  // Search & filters
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [passwordFilter, setPasswordFilter] = useState<string>('all');

  // Editor state
  const [noteForm, setNoteForm] = useState<{
    title: string;
    content: string;
    color: string;
    imageUrl?: string | null;
  }>({ title: '', content: '', color: 'purple', imageUrl: null });
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('plain');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [checklistDrawerOpen, setChecklistDrawerOpen] = useState(false);
  const [fullScreenImageUri, setFullScreenImageUri] = useState<string | null>(null);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Action menus & modals
  const [noteOptionsTarget, setNoteOptionsTarget] = useState<Note | null>(null);
  const [folderOptionsTarget, setFolderOptionsTarget] = useState<Notebook | null>(null);
  const [sectionOptionsTarget, setSectionOptionsTarget] = useState<NotebookSection | null>(null);
  const [colorPickerTargetId, setColorPickerTargetId] = useState<string | null>(null);
  const [moveTargetNote, setMoveTargetNote] = useState<Note | null>(null);

  // Folder / Section / SubSection forms
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderForm, setFolderForm] = useState({
    title: '',
    icon: '📁',
    color: FOLDER_COLORS[0],
    ownerScope: 'shared',
    parentId: 'root',
  });

  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<NotebookSection | null>(null);
  const [sectionForm, setSectionForm] = useState({
    title: '',
    color: FOLDER_COLORS[0],
  });

  const [isSubSectionModalOpen, setIsSubSectionModalOpen] = useState(false);
  const [editingSubSectionId, setEditingSubSectionId] = useState<string | null>(null);
  const [subSectionForm, setSubSectionForm] = useState({
    title: '',
    icon: '📁',
    color: FOLDER_COLORS[0],
  });

  // Password Vault state
  const [expandedPasswordId, setExpandedPasswordId] = useState<string | null>(null);
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [copiedUserNoteId, setCopiedUserNoteId] = useState<string | null>(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [editingPasswordId, setEditingPasswordId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [vaultQuery, setVaultQuery] = useState('');
  const [passwordForm, setPasswordForm] = useState({
    accountName: '',
    username: '',
    password: '',
    category: 'Diğer',
    notes: '',
  });
  const [passwordTemplates, setPasswordTemplates] = useState<PasswordTemplate[]>(
    DEFAULT_PASSWORD_TEMPLATES
  );
  const [isEditTemplatesOpen, setIsEditTemplatesOpen] = useState(false);
  const [newTplEmoji, setNewTplEmoji] = useState('🔑');
  const [newTplName, setNewTplName] = useState('');

  // Subscriptions
  useEffect(() => {
    let unsubNotes = () => {};
    let unsubNotebooks = () => {};
    try {
      unsubNotes = onNotesUpdate((data) => {
        setNotes(data);
        setNotesLoaded(true);
      });
      unsubNotebooks = onNotebooksUpdate((data) => {
        setNotebooks(data);
        setNotebooksLoaded(true);
      });
    } catch {
      setNotesLoaded(true);
      setNotebooksLoaded(true);
    }
    return () => {
      unsubNotes();
      unsubNotebooks();
    };
  }, []);

  const canonicalMemberId = useCallback(
    (rawId?: string | null): string | null => {
      if (!rawId) return null;
      const target = String(rawId).trim();
      if (!target) return null;
      // 1. Always match exact member id first across all members before checking uid
      const byId = familyMembers.find(
        (m) => m.id != null && String(m.id).trim() === target
      );
      if (byId) return byId.id;
      // 2. Legacy fallback: match uid only if exactly one member owns that uid
      const uidMatches = familyMembers.filter(
        (m) => (m as any).uid != null && String((m as any).uid).trim() === target
      );
      return uidMatches.length === 1 ? uidMatches[0].id : null;
    },
    [familyMembers]
  );

  const inferMemberIdFromTitle = useCallback(
    (title?: string | null): string | null => {
      const cleanTitle = (title || '').trim().toLowerCase();
      if (!cleanTitle) return null;
      const matched = familyMembers.filter((m) => {
        const name = (m.name || '').trim().toLowerCase();
        if (!name || name.length < 2) return false;
        return (
          cleanTitle === name ||
          cleanTitle === `${name} notları` ||
          cleanTitle.startsWith(`${name} `) ||
          cleanTitle.startsWith(`${name}'`) ||
          cleanTitle.startsWith(`${name}’`)
        );
      });
      return matched.length === 1 ? matched[0].id : null;
    },
    [familyMembers]
  );

  // Strict ownership resolvers — never mix different members' notes or passwords
  const resolveNotebookScope = useCallback(
    (nb: Notebook): string => {
      if (nb.isShared) return 'shared';
      const byMember = canonicalMemberId(nb.memberId);
      if (byMember) return byMember;
      const byTitle = inferMemberIdFromTitle(nb.title);
      if (byTitle) return byTitle;
      const byOwner = canonicalMemberId(nb.ownerId);
      if (byOwner) return byOwner;
      return 'shared';
    },
    [canonicalMemberId, inferMemberIdFromTitle]
  );

  const resolveNoteScope = useCallback(
    (note: Note): string => {
      if (note.isShared) return 'shared';
      const byMember = canonicalMemberId(note.memberId);
      if (byMember) return byMember;
      if (note.notebookId) {
        const parentNb = notebooks.find((nb) => nb.id === note.notebookId);
        if (parentNb && !parentNb.isShared) {
          const parentScope = resolveNotebookScope(parentNb);
          if (parentScope !== 'shared') return parentScope;
        }
      }
      const byOwner = canonicalMemberId((note as any).ownerId);
      if (byOwner) return byOwner;
      return 'shared';
    },
    [canonicalMemberId, notebooks, resolveNotebookScope]
  );

  // Smart initial scope: wait until both notes/notebooks and auth/familyMembers are ready
  useEffect(() => {
    if (loading || authLoading || didInitScopeRef.current) return;
    if (familyId && familyMembers.length === 0) return;
    didInitScopeRef.current = true;

    AsyncStorage.getItem('@notes_selected_member_v2')
      .then((saved) => {
        if (userTouchedScopeRef.current) {
          setMemberReady(true);
          return;
        }
        if (
          saved &&
          (saved === 'shared' || familyMembers.some((m) => m.id === saved))
        ) {
          setSelectedMemberId(saved);
          setMemberReady(true);
          return;
        }

        const firstWithData = familyMembers.find((m) =>
          notes.some((n) => resolveNoteScope(n) === m.id) ||
          notebooks.some((nb) => resolveNotebookScope(nb) === m.id)
        );
        const hasSharedData =
          notes.some((n) => resolveNoteScope(n) === 'shared') ||
          notebooks.some((nb) => resolveNotebookScope(nb) === 'shared');

        if (firstWithData) {
          setSelectedMemberId(firstWithData.id);
        } else if (hasSharedData) {
          setSelectedMemberId('shared');
        } else if (familyMembers.length > 0) {
          setSelectedMemberId(familyMembers[0].id);
        } else {
          setSelectedMemberId('shared');
        }
        setMemberReady(true);
      })
      .catch(() => {
        if (!userTouchedScopeRef.current) {
          setSelectedMemberId('shared');
        }
        setMemberReady(true);
      });
  }, [loading, authLoading, familyId, familyMembers, notes, notebooks, resolveNoteScope, resolveNotebookScope]);

  const handleSelectMember = (memberScopeId: string) => {
    userTouchedScopeRef.current = true;
    setSelectedMemberId(memberScopeId);
    AsyncStorage.setItem('@notes_selected_member_v2', memberScopeId).catch(() => {});
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    setScreen('home');
    setActiveFolderId(null);
    setActiveSectionId('default');
    setActiveSubSectionId(null);
    setActiveNoteId(null);
    setExpandedPasswordId(null);
    setSearchTerm('');
    setVaultQuery('');
    setColorFilter('all');
    setPasswordFilter('all');
    setNoteOptionsTarget(null);
    setFolderOptionsTarget(null);
  };

  useEffect(() => {
    AsyncStorage.getItem('@password_templates').then((val) => {
      if (val) {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setPasswordTemplates(parsed);
          }
        } catch {}
      }
    });
  }, []);

  const savePasswordTemplates = async (newTpls: PasswordTemplate[]) => {
    setPasswordTemplates(newTpls);
    try {
      await AsyncStorage.setItem('@password_templates', JSON.stringify(newTpls));
    } catch {}
  };

  // Scoped notebooks & notes strictly isolated to the active person (or 'shared')
  const scopeCounts = useMemo(() => {
    const map: Record<string, number> = { shared: 0 };
    for (const m of familyMembers) map[m.id] = 0;
    for (const n of notes) {
      const sc = resolveNoteScope(n);
      map[sc] = (map[sc] || 0) + 1;
    }
    return map;
  }, [notes, familyMembers, resolveNoteScope]);

  const scopedNotebooks = useMemo(
    () => notebooks.filter((nb) => resolveNotebookScope(nb) === selectedMemberId),
    [notebooks, resolveNotebookScope, selectedMemberId]
  );

  // Derived collections
  const activeFolder = useMemo(
    () => scopedNotebooks.find((n) => n.id === activeFolderId) || null,
    [scopedNotebooks, activeFolderId]
  );

  // Kök seviyedeki klasörler (web ile aynı parentId sözleşmesi)
  const topLevelNotebooks = useMemo(
    () => scopedNotebooks.filter((n) => !n.parentId || n.parentId === 'root'),
    [scopedNotebooks]
  );

  const childFolders = useMemo(
    () => (activeFolder ? scopedNotebooks.filter((n) => n.parentId === activeFolder.id) : []),
    [scopedNotebooks, activeFolder]
  );

  // Üst klasör seçenekleri: kendisi ve alt klasörleri hariç
  const parentFolderOptions = useMemo(() => {
    const isDescendant = (candidate: Notebook): boolean => {
      let cursor: Notebook | undefined = candidate;
      const seen = new Set<string>();
      while (cursor?.parentId && cursor.parentId !== 'root' && !seen.has(cursor.parentId)) {
        if (editingFolderId && cursor.parentId === editingFolderId) return true;
        seen.add(cursor.parentId);
        const parentId: string = cursor.parentId;
        cursor = scopedNotebooks.find((n) => n.id === parentId);
      }
      return false;
    };
    return scopedNotebooks.filter((n) => n.id !== editingFolderId && !isDescendant(n));
  }, [editingFolderId, scopedNotebooks]);

  const sections = useMemo((): NotebookSection[] => {
    const base = activeFolder?.sections?.length
      ? activeFolder.sections
      : [{ id: 'default', title: 'Genel', color: '#7C3AED', order: 0 }];
    return [
      ...base,
      { id: 'passwords-tab', title: '🔐 Şifreler', color: '#4F46E5', order: 99 },
    ];
  }, [activeFolder]);

  const activeSection = useMemo(
    () => sections.find((s) => s.id === activeSectionId) || sections[0],
    [sections, activeSectionId]
  );

  const regularNotes = useMemo(
    () =>
      notes.filter(
        (n) => !n.isPassword && resolveNoteScope(n) === selectedMemberId
      ),
    [notes, resolveNoteScope, selectedMemberId]
  );
  const passwordNotes = useMemo(
    () =>
      notes.filter(
        (n) => n.isPassword && resolveNoteScope(n) === selectedMemberId
      ),
    [notes, resolveNoteScope, selectedMemberId]
  );
  const pinnedNotes = useMemo(
    () =>
      regularNotes
        .filter((n) => n.pinned)
        .sort(
          (a, b) =>
            new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
        ),
    [regularNotes]
  );

  const filteredHomeNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return regularNotes
      .filter((n) => {
        if (colorFilter !== 'all' && (n.color || 'purple') !== colorFilter) return false;
        if (!q) return true;
        return (
          (n.title || '').toLowerCase().includes(q) ||
          (n.content?.[0]?.data || '').toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
  }, [regularNotes, colorFilter, searchTerm]);

  const filteredVaultNotes = useMemo(() => {
    const q = (vaultQuery || searchTerm).trim().toLowerCase();
    const base =
      screen === 'folder' && activeFolderId
        ? passwordNotes.filter((n) => (n.notebookId || 'root') === activeFolderId)
        : passwordNotes;

    return base
      .filter((n) => {
        if (passwordFilter !== 'all') {
          const pf = passwordFilter.toLowerCase();
          const matchCat =
            (n.accountName || n.title || '').toLowerCase().includes(pf) ||
            (n.passwordCategory || '').toLowerCase().includes(pf);
          if (!matchCat) return false;
        }
        if (!q) return true;
        return (
          (n.accountName || n.title || '').toLowerCase().includes(q) ||
          (n.username || '').toLowerCase().includes(q) ||
          (n.passwordCategory || '').toLowerCase().includes(q) ||
          (n.content?.[0]?.data || '').toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
  }, [passwordNotes, passwordFilter, searchTerm, screen, activeFolderId]);

  const folderSectionNotes = useMemo(() => {
    if (!activeFolderId) return [];
    if (activeSectionId === 'passwords-tab') return filteredVaultNotes;

    const q = searchTerm.trim().toLowerCase();
    return regularNotes
      .filter((n) => {
        if ((n.notebookId || 'root') !== activeFolderId) return false;
        if ((n.sectionId || 'default') !== (activeSectionId || 'default')) return false;
        if (activeSubSectionId) {
          if (n.subSectionId !== activeSubSectionId) return false;
        } else if (n.subSectionId) {
          return false;
        }
        if (colorFilter !== 'all' && (n.color || 'purple') !== colorFilter) return false;
        if (!q) return true;
        return (
          (n.title || '').toLowerCase().includes(q) ||
          (n.content?.[0]?.data || '').toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
  }, [
    regularNotes,
    filteredVaultNotes,
    activeFolderId,
    activeSectionId,
    activeSubSectionId,
    colorFilter,
    searchTerm,
  ]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  // Keep editor form synced when opening a note
  useEffect(() => {
    if (activeNote && screen === 'editor') {
      setNoteForm({
        title: activeNote.title || '',
        content: activeNote.content?.[0]?.data || '',
        color: activeNote.color || 'purple',
        imageUrl: activeNote.imageUrl || null,
      });
      setSaveStatus('idle');
    }
  }, [activeNoteId, screen]);

  // Formatting helpers
  const formatShortDate = (d?: string) => {
    if (!d) return '';
    try {
      const dt = parseISO(d);
      if (!isValid(dt)) return '';
      const diff = Math.floor((Date.now() - dt.getTime()) / 86400000);
      if (diff === 0) return format(dt, 'HH:mm');
      if (diff < 7) return format(dt, 'EEE', { locale: tr });
      return format(dt, 'd MMM', { locale: tr });
    } catch {
      return '';
    }
  };

  const getFolderTitle = (nbId?: string) => {
    if (!nbId) return null;
    const found = notebooks.find((nb) => nb.id === nbId);
    return found ? `${found.icon || '📁'} ${found.title}` : null;
  };

  const getPreview = (note: Note) =>
    (note.content?.[0]?.data || '').replace(/\n+/g, ' ').trim();

  // Auto-save scheduler
  const flushSaveNote = useCallback(
    async (
      targetId: string | null,
      title: string,
      content: string,
      color: string,
      imageUrl?: string | null
    ) => {
      if (!targetId) return;
      const note = notesRef.current.find((n) => n.id === targetId);
      if (!note) return;
      const targetNbId = note.notebookId || activeFolderId || notebooks[0]?.id || 'root';
      try {
        await updateNoteInSection(targetNbId, targetId, {
          ...note,
          title: title.trim() || 'İsimsiz Not',
          content: [{ id: '1', type: 'text' as const, data: content }],
          color,
          imageUrl: imageUrl !== undefined ? imageUrl : note.imageUrl || null,
          updatedAt: new Date().toISOString(),
        });
        setSaveStatus('saved');
      } catch {
        setSaveStatus('idle');
      }
    },
    [activeFolderId, notebooks]
  );

  const scheduleSave = useCallback(
    (title: string, content: string, color: string, imageUrl?: string | null) => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      setSaveStatus('saving');
      const targetId = activeNoteId;
      saveTimeoutRef.current = setTimeout(() => {
        flushSaveNote(targetId, title, content, color, imageUrl);
      }, 550);
    },
    [activeNoteId, flushSaveNote]
  );

  const findPreferredNotebookForScope = useCallback(
    (scopeId: string): Notebook | undefined => {
      if (scopeId === 'shared') {
        return (
          notebooks.find((nb) => nb.isShared === true) ||
          notebooks.find((nb) => resolveNotebookScope(nb) === 'shared')
        );
      }
      return (
        notebooks.find((nb) => canonicalMemberId(nb.memberId) === scopeId) ||
        notebooks.find((nb) => inferMemberIdFromTitle(nb.title) === scopeId) ||
        notebooks.find(
          (nb) =>
            resolveNotebookScope(nb) === scopeId &&
            !inferMemberIdFromTitle(nb.title)
        )
      );
    },
    [notebooks, canonicalMemberId, inferMemberIdFromTitle, resolveNotebookScope]
  );

  const ensureScopedNotebook = async (scopeId: string): Promise<string | null> => {
    const existing = findPreferredNotebookForScope(scopeId);
    if (existing) return existing.id;

    const member = familyMembers.find((m) => m.id === scopeId);
    const title = member ? `${member.name} Notları` : 'Ortak Notlar';
    const color = member?.color || '#7C3AED';
    const isSharedScope = scopeId === 'shared';
    const created = await addNotebook({
      title,
      icon: isSharedScope ? '🏠' : '📝',
      description: '',
      color,
      memberId: isSharedScope ? '' : scopeId,
      isShared: isSharedScope,
      sections: [{ id: 'default', title: 'Genel', color, order: 0 }],
    });
    if (created?.id) {
      const optimisticNb: Notebook = {
        id: created.id,
        familyId: familyId || '',
        ownerId: '',
        title,
        icon: isSharedScope ? '🏠' : '📝',
        description: '',
        color,
        memberId: isSharedScope ? '' : scopeId,
        isShared: isSharedScope,
        sections: [{ id: 'default', title: 'Genel', color, order: 0 }],
        createdAt: new Date().toISOString(),
      };
      setNotebooks((prev) => (prev.some((nb) => nb.id === created.id) ? prev : [...prev, optimisticNb]));
    }
    return created?.id || null;
  };

  const handleQuickCreateNote = async (origin: 'home' | 'folder') => {
    if (!familyId || creatingNoteRef.current) return;
    creatingNoteRef.current = true;
    const targetScope =
      origin === 'folder' && activeFolder
        ? resolveNotebookScope(activeFolder)
        : selectedMemberId;
    const isSharedScope = targetScope === 'shared';
    let targetNbId =
      origin === 'folder' && activeFolderId
        ? activeFolderId
        : findPreferredNotebookForScope(targetScope)?.id || null;
    const targetSecId =
      origin === 'folder' && activeSectionId && activeSectionId !== 'passwords-tab'
        ? activeSectionId
        : 'default';
    const targetSubSecId = origin === 'folder' ? activeSubSectionId : null;

    try {
      if (!targetNbId) {
        targetNbId = await ensureScopedNotebook(targetScope);
      }
      if (!targetNbId) return;

      const nowIso = new Date().toISOString();
      const color = NOTE_COLORS[Math.floor(Math.random() * 6)].id;
      const payload = {
        title: 'Yeni Not',
        content: [{ id: '1', type: 'text' as const, data: '' }],
        color,
        imageUrl: null,
        notebookId: targetNbId,
        sectionId: targetSecId,
        subSectionId: targetSubSecId || null,
        memberId: isSharedScope ? '' : targetScope,
        isShared: isSharedScope,
        updatedAt: nowIso,
        pinned: false,
      };
      const ref = await addNoteToSection(familyId, targetNbId, targetSecId, payload);
      if (ref?.id) {
        const optimisticNote: Note = {
          id: ref.id,
          familyId,
          createdAt: nowIso,
          ...payload,
        } as Note;
        const nextNotes = notesRef.current.some((n) => n.id === ref.id)
          ? notesRef.current
          : [optimisticNote, ...notesRef.current];
        notesRef.current = nextNotes;
        setNotes(nextNotes);
        setReturnScreen(origin);
        setActiveNoteId(ref.id);
        setNoteForm({ title: 'Yeni Not', content: '', color, imageUrl: null });
        setSaveStatus('idle');
        setScreen('editor');
        setTimeout(() => contentRef.current?.focus(), 350);
      }
    } catch {
      notify('Hata', 'Not oluşturulamadı.');
    } finally {
      creatingNoteRef.current = false;
    }
  };

  const handleAssignEditorNoteScope = async (targetScope: string) => {
    if (!activeNote || !familyId) return;
    const currentScope = resolveNoteScope(activeNote);
    if (currentScope === targetScope) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    const isSharedScope = targetScope === 'shared';
    try {
      const targetNbId = await ensureScopedNotebook(targetScope);
      if (!targetNbId) return;

      const nowIso = new Date().toISOString();
      const updatedFields = {
        ...activeNote,
        title: noteForm.title.trim() || 'İsimsiz Not',
        content: [{ id: '1', type: 'text' as const, data: noteForm.content }],
        color: noteForm.color,
        imageUrl: noteForm.imageUrl !== undefined ? noteForm.imageUrl : activeNote.imageUrl || null,
        notebookId: targetNbId,
        sectionId: activeNote.isPassword ? 'passwords-tab' : 'default',
        subSectionId: undefined,
        memberId: isSharedScope ? '' : targetScope,
        isShared: isSharedScope,
        updatedAt: nowIso,
      };

      const nextNotes = notesRef.current.map((n) =>
        n.id === activeNote.id ? ({ ...n, ...updatedFields } as Note) : n
      );
      notesRef.current = nextNotes;
      setNotes(nextNotes);
      userTouchedScopeRef.current = true;
      setSelectedMemberId(targetScope);
      AsyncStorage.setItem('@notes_selected_member_v2', targetScope).catch(() => {});
      if (returnScreen === 'folder') {
        setActiveFolderId(targetNbId);
        setActiveSectionId('default');
        setActiveSubSectionId(null);
      }

      setSaveStatus('saving');
      await updateNoteInSection(activeNote.notebookId || targetNbId, activeNote.id, updatedFields);
      setSaveStatus('saved');
    } catch {
      notify('Hata', 'Not kişisi güncellenemedi.');
    }
  };

  const handleOpenNote = (note: Note, from: 'home' | 'folder') => {
    if (note.isPassword) {
      openEditPasswordModal(note);
      return;
    }
    setReturnScreen(from);
    setActiveNoteId(note.id);
    setNoteForm({
      title: note.title || '',
      content: note.content?.[0]?.data || '',
      color: note.color || 'purple',
      imageUrl: note.imageUrl || null,
    });
    setChecklistDrawerOpen(false);
    setSaveStatus('idle');
    setScreen('editor');
  };

  const handleDuplicateNote = async (note: Note) => {
    if (!familyId) return;
    const ownerScope = resolveNoteScope(note);
    const isSharedScope = ownerScope === 'shared';
    const targetNbId =
      note.notebookId || scopedNotebooks[0]?.id || (await ensureScopedNotebook(ownerScope));
    if (!targetNbId) return;
    try {
      await addNoteToSection(familyId, targetNbId, note.sectionId || 'default', {
        title: `${note.title || 'Not'} (Kopya)`,
        content: note.content || [{ id: '1', type: 'text' as const, data: '' }],
        color: note.color || 'purple',
        imageUrl: note.imageUrl || null,
        notebookId: targetNbId,
        sectionId: note.sectionId || 'default',
        subSectionId: note.subSectionId || null,
        memberId: isSharedScope ? undefined : ownerScope,
        isShared: isSharedScope,
        pinned: false,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      notify('Hata', 'Not kopyalanamadı.');
    }
  };

  const handleTogglePin = async (note: Note) => {
    const nbId = note.notebookId || activeFolderId || notebooks[0]?.id || 'root';
    try {
      await updateNoteInSection(nbId, note.id, {
        ...note,
        pinned: !note.pinned,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      notify('Hata', 'Sabitleme güncellenemedi.');
    }
  };

  const handleDeleteNote = (noteId: string) => {
    const runDelete = async () => {
      try {
        await deleteNoteFromSection(noteId);
        setNoteOptionsTarget(null);
        if (activeNoteId === noteId) {
          setActiveNoteId(null);
          setScreen(returnScreen);
        }
      } catch {
        notify('Hata', 'Not silinemedi.');
      }
    };
    const message = 'Bu not kalıcı olarak silinsin mi?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Notu Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const handleChangeNoteColor = async (colorId: string) => {
    if (!colorPickerTargetId) return;
    const note = notes.find((n) => n.id === colorPickerTargetId);
    if (!note) return;
    const nbId = note.notebookId || activeFolderId || notebooks[0]?.id || 'root';
    try {
      await updateNoteInSection(nbId, colorPickerTargetId, {
        ...note,
        color: colorId,
        updatedAt: new Date().toISOString(),
      });
      if (colorPickerTargetId === activeNoteId) {
        setNoteForm((p) => ({ ...p, color: colorId }));
      }
    } catch {}
    setColorPickerTargetId(null);
  };

  const handlePickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        notify('İzin Gerekli', 'Fotoğraf eklemek için galeri izni gerekiyor.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.5,
        base64: true,
      });
      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        const uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        setNoteForm((prev) => ({ ...prev, imageUrl: uri }));
        if (activeNoteId) {
          flushSaveNote(activeNoteId, noteForm.title, noteForm.content, noteForm.color, uri);
        }
      }
    } catch {
      notify('Hata', 'Fotoğraf seçilemedi.');
    }
  };

  const handleRemoveImage = async () => {
    setNoteForm((prev) => ({ ...prev, imageUrl: null }));
    if (activeNoteId) {
      flushSaveNote(activeNoteId, noteForm.title, noteForm.content, noteForm.color, null);
    }
  };

  // Interactive checkbox line toggle directly from editor drawer
  const toggleCheckboxLine = (lineIdx: number) => {
    const lines = (noteForm.content || '').split('\n');
    const line = lines[lineIdx];
    if (line === undefined) return;

    if (line.trimStart().startsWith('☐')) {
      lines[lineIdx] = line.replace('☐', '☑');
    } else if (line.trimStart().startsWith('☑')) {
      lines[lineIdx] = line.replace('☑', '☐');
    }
    const updated = lines.join('\n');
    setNoteForm((p) => ({ ...p, content: updated }));
    scheduleSave(noteForm.title, updated, noteForm.color);
  };

  // Editor formatting insertion + Enter smart-continuation
  const insertText = (text: string) => {
    setNoteForm((prev) => {
      const updatedContent = (prev.content || '') + text;
      scheduleSave(prev.title, updatedContent, prev.color);
      return { ...prev, content: updatedContent };
    });
  };

  const insertFormatting = (prefix: string) => {
    setNoteForm((prev) => {
      const cur = prev.content || '';
      const needsNewline = cur.length > 0 && !cur.endsWith('\n');
      const updatedContent = cur + (needsNewline ? '\n' : '') + prefix;
      scheduleSave(prev.title, updatedContent, prev.color);
      return { ...prev, content: updatedContent };
    });
  };

  const handleContentChange = (newText: string) => {
    const oldText = noteForm.content || '';
    if (newText.length === oldText.length + 1 && newText.endsWith('\n') && !oldText.endsWith('\n')) {
      const lines = oldText.split('\n');
      const lastLine = lines[lines.length - 1] || '';

      if (lastLine === '☐ ' || lastLine === '• ' || lastLine === '> ') {
        const cleaned = [...lines.slice(0, -1), ''].join('\n');
        setNoteForm((p) => ({ ...p, content: cleaned }));
        scheduleSave(noteForm.title, cleaned, noteForm.color);
        return;
      }
      if (lastLine.startsWith('☐ ')) {
        const auto = newText + '☐ ';
        setNoteForm((p) => ({ ...p, content: auto }));
        scheduleSave(noteForm.title, auto, noteForm.color);
        return;
      }
      if (lastLine.startsWith('• ')) {
        const auto = newText + '• ';
        setNoteForm((p) => ({ ...p, content: auto }));
        scheduleSave(noteForm.title, auto, noteForm.color);
        return;
      }
      const numMatch = lastLine.match(/^(\d+)\.\s(.*)/);
      if (numMatch) {
        const num = parseInt(numMatch[1], 10);
        if (!numMatch[2].trim()) {
          const cleaned = [...lines.slice(0, -1), ''].join('\n');
          setNoteForm((p) => ({ ...p, content: cleaned }));
          scheduleSave(noteForm.title, cleaned, noteForm.color);
          return;
        }
        const auto = newText + `${num + 1}. `;
        setNoteForm((p) => ({ ...p, content: auto }));
        scheduleSave(noteForm.title, auto, noteForm.color);
        return;
      }
      if (lastLine.startsWith('> ')) {
        const auto = newText + '> ';
        setNoteForm((p) => ({ ...p, content: auto }));
        scheduleSave(noteForm.title, auto, noteForm.color);
        return;
      }
    }

    setNoteForm((p) => ({ ...p, content: newText }));
    scheduleSave(noteForm.title, newText, noteForm.color);
  };

  // Folder / Section / SubSection CRUD
  const handleSaveFolder = async () => {
    if (!folderForm.title.trim()) {
      notify('Eksik Bilgi', 'Lütfen klasör adı girin.');
      return;
    }
    const targetScope = folderForm.ownerScope || selectedMemberId;
    const isSharedScope = targetScope === 'shared';
    const parentId =
      folderForm.parentId && parentFolderOptions.some((o) => o.id === folderForm.parentId)
        ? folderForm.parentId
        : 'root';
    try {
      if (editingFolderId) {
        await updateNotebook(editingFolderId, {
          title: folderForm.title.trim(),
          icon: folderForm.icon.trim() || '📁',
          color: folderForm.color,
          parentId,
          memberId: isSharedScope ? '' : targetScope,
          isShared: isSharedScope,
        });
        // Keep notes & passwords inside this folder consistent with folder ownership
        const childNotes = notes.filter((n) => n.notebookId === editingFolderId);
        for (const child of childNotes) {
          await updateNoteInSection(editingFolderId, child.id, {
            ...child,
            memberId: isSharedScope ? '' : targetScope,
            isShared: isSharedScope,
          }).catch(() => {});
        }
      } else {
        await addNotebook({
          title: folderForm.title.trim(),
          icon: folderForm.icon.trim() || '📁',
          description: '',
          color: folderForm.color,
          parentId,
          memberId: isSharedScope ? undefined : targetScope,
          isShared: isSharedScope,
          sections: [{ id: 'default', title: 'Genel', color: folderForm.color, order: 0 }],
        });
      }
      setIsFolderModalOpen(false);
      setEditingFolderId(null);
      setFolderForm({ title: '', icon: '📁', color: FOLDER_COLORS[0], ownerScope: selectedMemberId, parentId: 'root' });
    } catch {
      notify('Hata', 'Klasör kaydedilemedi.');
    }
  };

  const handleDeleteFolder = (nb: Notebook) => {
    const runDelete = async () => {
      try {
        // Alt klasörleri kaybetmemek için kök seviyeye taşı
        const children = notebooks.filter((n) => n.parentId === nb.id);
        for (const child of children) {
          await updateNotebook(child.id, { parentId: 'root' }).catch(() => {});
        }
        await deleteNotebook(nb.id);
        setFolderOptionsTarget(null);
        if (activeFolderId === nb.id) {
          setActiveFolderId(null);
          setScreen('home');
        }
      } catch {
        notify('Hata', 'Klasör silinemedi.');
      }
    };
    const message = `"${nb.title}" klasörü ve içindeki tüm notlar silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Klasörü Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const handleSaveSection = async () => {
    if (!activeFolder || !sectionForm.title.trim()) {
      notify('Eksik Bilgi', 'Lütfen bölüm adı girin.');
      return;
    }
    try {
      const current = activeFolder.sections || [];
      if (editingSection) {
        const updated = current.map((s) =>
          s.id === editingSection.id
            ? { ...s, title: sectionForm.title.trim(), color: sectionForm.color }
            : s
        );
        await updateNotebook(activeFolder.id, { ...activeFolder, sections: updated });
      } else {
        const newSec: NotebookSection = {
          id: 'sec-' + Math.random().toString(36).slice(2, 9),
          title: sectionForm.title.trim(),
          color: sectionForm.color,
          order: current.length,
        };
        await updateNotebook(activeFolder.id, { ...activeFolder, sections: [...current, newSec] });
        setActiveSectionId(newSec.id);
        setActiveSubSectionId(null);
      }
      setIsSectionModalOpen(false);
      setEditingSection(null);
      setSectionForm({ title: '', color: FOLDER_COLORS[0] });
    } catch {
      notify('Hata', 'Bölüm kaydedilemedi.');
    }
  };

  const handleDeleteSection = (sec: NotebookSection) => {
    if (!activeFolder) return;
    const realSections = activeFolder.sections || [];
    if (realSections.length <= 1) {
      notify('Uyarı', 'Klasördeki tek kalan bölümü silemezsiniz.');
      return;
    }
    const runDelete = async () => {
      try {
        const updated = realSections.filter((s) => s.id !== sec.id);
        await updateNotebook(activeFolder.id, { ...activeFolder, sections: updated });
        if (activeSectionId === sec.id) {
          setActiveSectionId(updated[0]?.id || 'default');
          setActiveSubSectionId(null);
        }
        setSectionOptionsTarget(null);
      } catch {
        notify('Hata', 'Bölüm silinemedi.');
      }
    };
    const message = `"${sec.title}" bölümü silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Bölümü Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const handleSaveSubSection = async () => {
    if (!activeFolder || !activeSection || !subSectionForm.title.trim()) {
      notify('Eksik Bilgi', 'Lütfen alt bölüm adı girin.');
      return;
    }
    try {
      const updatedSections = [...(activeFolder.sections || [])];
      const idx = updatedSections.findIndex((s) => s.id === activeSection.id);
      if (idx === -1) return;
      const subs = updatedSections[idx].subSections || [];
      if (editingSubSectionId) {
        updatedSections[idx].subSections = subs.map((ss) =>
          ss.id === editingSubSectionId
            ? {
                ...ss,
                title: subSectionForm.title.trim(),
                icon: subSectionForm.icon.trim() || '📁',
                color: subSectionForm.color,
              }
            : ss
        );
      } else {
        updatedSections[idx].subSections = [
          ...subs,
          {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            title: subSectionForm.title.trim(),
            icon: subSectionForm.icon.trim() || '📁',
            color: subSectionForm.color,
          },
        ];
      }
      await updateNotebook(activeFolder.id, { sections: updatedSections });
      setIsSubSectionModalOpen(false);
      setEditingSubSectionId(null);
      setSubSectionForm({ title: '', icon: '📁', color: FOLDER_COLORS[0] });
    } catch {
      notify('Hata', 'Alt bölüm kaydedilemedi.');
    }
  };

  // Password Vault CRUD
  const openAddPasswordModal = () => {
    setEditingPasswordId(null);
    setShowModalPassword(false);
    setPasswordForm({
      accountName: passwordFilter !== 'all' ? passwordFilter : '',
      username: '',
      password: '',
      category: passwordFilter !== 'all' ? passwordFilter : 'Diğer',
      notes: '',
    });
    setIsPasswordModalOpen(true);
  };

  const openEditPasswordModal = (note: Note) => {
    setEditingPasswordId(note.id);
    setShowModalPassword(false);
    setPasswordForm({
      accountName: note.accountName || note.title || '',
      username: note.username || '',
      password: note.password || '',
      category: note.passwordCategory || 'Diğer',
      notes: note.content?.[0]?.data || '',
    });
    setIsPasswordModalOpen(true);
  };

  const generateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    let out = '';
    for (let i = 0; i < 14; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPasswordForm((p) => ({ ...p, password: out }));
  };

  const handleSavePassword = async () => {
    if (!familyId) return;
    if (!passwordForm.accountName.trim() || !passwordForm.password.trim()) {
      notify('Eksik Bilgi', 'Lütfen hesap adı ve şifreyi girin.');
      return;
    }
    const isSharedScope = selectedMemberId === 'shared';

    try {
      if (editingPasswordId) {
        const existing = notes.find((n) => n.id === editingPasswordId);
        if (existing) {
          const fallbackNb = existing.notebookId || scopedNotebooks[0]?.id || 'root';
          await updateNoteInSection(fallbackNb, editingPasswordId, {
            ...existing,
            title: passwordForm.accountName.trim(),
            content: [{ id: '1', type: 'text' as const, data: passwordForm.notes || '' }],
            isPassword: true,
            accountName: passwordForm.accountName.trim(),
            username: passwordForm.username.trim(),
            password: passwordForm.password.trim(),
            passwordCategory: passwordForm.category,
            updatedAt: new Date().toISOString(),
          });
        }
      } else {
        const targetNbId = activeFolderId || (await ensureScopedNotebook(selectedMemberId));
        if (!targetNbId) return;
        await addNoteToSection(familyId, targetNbId, 'passwords-tab', {
          title: passwordForm.accountName.trim(),
          content: [{ id: '1', type: 'text' as const, data: passwordForm.notes || '' }],
          color: 'indigo',
          notebookId: targetNbId,
          sectionId: 'passwords-tab',
          memberId: isSharedScope ? undefined : selectedMemberId,
          isShared: isSharedScope,
          pinned: false,
          isPassword: true,
          accountName: passwordForm.accountName.trim(),
          username: passwordForm.username.trim(),
          password: passwordForm.password.trim(),
          passwordCategory: passwordForm.category,
          updatedAt: new Date().toISOString(),
        });
      }
      setIsPasswordModalOpen(false);
      setEditingPasswordId(null);
    } catch {
      notify('Hata', 'Şifre kaydedilemedi.');
    }
  };

  const copyTextWithFeedback = async (
    value: string,
    noteId: string,
    kind: 'password' | 'user'
  ) => {
    try {
      await Clipboard.setStringAsync(value);
      if (kind === 'password') {
        setCopiedNoteId(noteId);
        setTimeout(() => setCopiedNoteId(null), 2000);
      } else {
        setCopiedUserNoteId(noteId);
        setTimeout(() => setCopiedUserNoteId(null), 2000);
      }
    } catch {
      notify('Hata', 'Kopyalanamadı.');
    }
  };

  const handleMoveNote = async (
    targetFolderId: string,
    targetSectionId: string,
    targetScope?: string
  ) => {
    if (!moveTargetNote) return;
    const destNb = notebooks.find((nb) => nb.id === targetFolderId);
    const resolvedScope = targetScope || (destNb ? resolveNotebookScope(destNb) : selectedMemberId);
    const isSharedScope = resolvedScope === 'shared';
    try {
      await updateNoteInSection(
        moveTargetNote.notebookId || activeFolderId || 'root',
        moveTargetNote.id,
        {
          ...moveTargetNote,
          notebookId: targetFolderId,
          sectionId: moveTargetNote.isPassword ? 'passwords-tab' : targetSectionId,
          subSectionId: null,
          memberId: isSharedScope ? '' : resolvedScope,
          isShared: isSharedScope,
          updatedAt: new Date().toISOString(),
        }
      );
      setMoveTargetNote(null);
      setNoteOptionsTarget(null);
    } catch {
      notify('Hata', 'Taşıma işlemi başarısız oldu.');
    }
  };

  const handleAssignToMemberScope = async (targetScope: string) => {
    if (!moveTargetNote || !familyId) return;
    try {
      const targetNbId = await ensureScopedNotebook(targetScope);
      if (!targetNbId) return;
      await handleMoveNote(targetNbId, moveTargetNote.sectionId || 'default', targetScope);
    } catch {
      notify('Hata', 'Kişiye aktarılamadı.');
    }
  };

  // Renderers
  const renderNoteCard = (note: Note, origin: 'home' | 'folder') => {
    const nc = getNoteColor(note.color);
    const preview = getPreview(note);
    const checks = countCheckboxes(note.content?.[0]?.data || '');
    const folderLabel = origin === 'home' ? getFolderTitle(note.notebookId) : null;
    const isGrid = viewDensity === 'grid';
    const accentSoft = isDark ? nc.darkBg : nc.light;
    const dateLabel = formatShortDate(note.updatedAt || note.createdAt);
    const titleLabel = note.title || 'İsimsiz Not';

    const openOptions = (e: any) => {
      e.stopPropagation?.();
      setNoteOptionsTarget(note);
    };

    if (viewDensity === 'compact') {
      return (
        <TouchableOpacity
          key={note.id}
          activeOpacity={0.84}
          onPress={() => handleOpenNote(note, origin)}
          onLongPress={() => setNoteOptionsTarget(note)}
          accessibilityRole="button"
          accessibilityLabel={`${titleLabel} notunu aç`}
          style={[
            styles.noteRow,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={[styles.noteRowIcon, { backgroundColor: accentSoft }]}>
            {note.imageUrl ? (
              <Image source={{ uri: note.imageUrl }} style={styles.noteRowThumb} />
            ) : (
              <FileText size={17} color={nc.bg} />
            )}
          </View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {note.pinned ? <Pin size={11} color={nc.bg} /> : null}
              <Text style={[styles.noteRowTitle, { color: palette.text }]} numberOfLines={1}>
                {titleLabel}
              </Text>
            </View>
            <Text
              style={[
                styles.noteRowPreview,
                { color: preview ? palette.muted : palette.subtle },
              ]}
              numberOfLines={1}
            >
              {preview || 'Boş not'}
            </Text>
            <View style={styles.noteRowMeta}>
              {folderLabel ? (
                <View
                  style={[
                    styles.miniPill,
                    { backgroundColor: palette.surfaceSubtle, maxWidth: 108 },
                  ]}
                >
                  <Text
                    style={[styles.miniPillText, { color: palette.muted }]}
                    numberOfLines={1}
                  >
                    {folderLabel}
                  </Text>
                </View>
              ) : null}
              {checks.total > 0 ? (
                <View style={[styles.miniPill, { backgroundColor: palette.accentLight }]}>
                  <CheckSquare size={10} color={palette.accentText} />
                  <Text style={[styles.miniPillText, { color: palette.accentText }]}>
                    {checks.done}/{checks.total}
                  </Text>
                </View>
              ) : null}
              {dateLabel ? (
                <Text style={[styles.noteDate, { color: palette.subtle, marginLeft: 'auto' }]}>
                  {dateLabel}
                </Text>
              ) : null}
            </View>
          </View>

          <TouchableOpacity
            onPress={openOptions}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Not seçenekleri"
            style={[styles.noteMoreBtn, { backgroundColor: palette.surfaceSubtle }]}
          >
            <MoreHorizontal size={16} color={palette.muted} />
          </TouchableOpacity>
        </TouchableOpacity>
      );
    }

    if (isGrid) {
      return (
        <TouchableOpacity
          key={note.id}
          activeOpacity={0.84}
          onPress={() => handleOpenNote(note, origin)}
          onLongPress={() => setNoteOptionsTarget(note)}
          accessibilityRole="button"
          accessibilityLabel={`${titleLabel} notunu aç`}
          style={[
            styles.noteCardGrid,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <LinearGradient
            colors={[nc.bg, `${nc.bg}55`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.noteTopBar}
          />

          <View style={styles.noteGridBody}>
            <View style={styles.noteGridHead}>
              <View style={[styles.noteIconBadge, { backgroundColor: accentSoft }]}>
                <FileText size={15} color={nc.bg} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                {note.pinned ? (
                  <View style={[styles.pinBadge, { backgroundColor: accentSoft }]}>
                    <Pin size={11} color={nc.bg} />
                  </View>
                ) : null}
                <TouchableOpacity
                  onPress={openOptions}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Not seçenekleri"
                  style={styles.noteMoreBtn}
                >
                  <MoreHorizontal size={16} color={palette.subtle} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.noteTitle, { color: palette.text }]} numberOfLines={2}>
              {titleLabel}
            </Text>

            {note.imageUrl ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setFullScreenImageUri(note.imageUrl || null)}
                style={[
                  styles.noteThumbWrap,
                  styles.noteGridThumb,
                  { borderColor: palette.border },
                ]}
              >
                <Image source={{ uri: note.imageUrl }} style={styles.noteThumb} />
                <View style={styles.noteThumbZoom}>
                  <Maximize2 size={10} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            ) : null}

            <Text
              style={[
                styles.notePreview,
                { color: preview ? palette.muted : palette.subtle },
              ]}
              numberOfLines={3}
            >
              {preview || 'Boş not'}
            </Text>

            <View style={{ flex: 1 }} />

            <View style={styles.noteGridFooter}>
              {folderLabel ? (
                <View
                  style={[
                    styles.miniPill,
                    { backgroundColor: palette.surfaceSubtle, maxWidth: 94 },
                  ]}
                >
                  <Text
                    style={[styles.miniPillText, { color: palette.muted }]}
                    numberOfLines={1}
                  >
                    {folderLabel}
                  </Text>
                </View>
              ) : null}
              {checks.total > 0 ? (
                <View style={[styles.miniPill, { backgroundColor: palette.accentLight }]}>
                  <CheckSquare size={10} color={palette.accentText} />
                  <Text style={[styles.miniPillText, { color: palette.accentText }]}>
                    {checks.done}/{checks.total}
                  </Text>
                </View>
              ) : null}
              {dateLabel ? (
                <Text style={[styles.noteDate, { color: palette.subtle, marginLeft: 'auto' }]}>
                  {dateLabel}
                </Text>
              ) : null}
            </View>
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        key={note.id}
        activeOpacity={0.84}
        onPress={() => handleOpenNote(note, origin)}
        onLongPress={() => setNoteOptionsTarget(note)}
        accessibilityRole="button"
        accessibilityLabel={`${titleLabel} notunu aç`}
        style={[
          styles.noteCardList,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={[styles.noteStripe, { backgroundColor: nc.bg }]} />

        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={[styles.noteColorDot, { backgroundColor: nc.bg }]} />
            <Text
              style={[styles.noteTitle, { color: palette.text, fontSize: 15, flex: 1 }]}
              numberOfLines={1}
            >
              {titleLabel}
            </Text>
            {note.pinned ? (
              <View style={[styles.pinBadge, { backgroundColor: accentSoft }]}>
                <Pin size={11} color={nc.bg} />
              </View>
            ) : null}
            <TouchableOpacity
              onPress={openOptions}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Not seçenekleri"
              style={styles.noteMoreBtn}
            >
              <MoreHorizontal size={16} color={palette.subtle} />
            </TouchableOpacity>
          </View>

          <Text
            style={[
              styles.notePreview,
              { color: preview ? palette.muted : palette.subtle },
            ]}
            numberOfLines={2}
          >
            {preview || 'Boş not'}
          </Text>

          <View style={[styles.noteGridFooter, { marginTop: 2 }]}>
            {folderLabel ? (
              <View
                style={[
                  styles.miniPill,
                  { backgroundColor: palette.surfaceSubtle, maxWidth: 120 },
                ]}
              >
                <Text
                  style={[styles.miniPillText, { color: palette.muted }]}
                  numberOfLines={1}
                >
                  {folderLabel}
                </Text>
              </View>
            ) : null}
            {checks.total > 0 ? (
              <View style={[styles.miniPill, { backgroundColor: palette.accentLight }]}>
                <CheckSquare size={10} color={palette.accentText} />
                <Text style={[styles.miniPillText, { color: palette.accentText }]}>
                  {checks.done}/{checks.total}
                </Text>
              </View>
            ) : null}
            {dateLabel ? (
              <Text style={[styles.noteDate, { color: palette.subtle, marginLeft: 'auto' }]}>
                {dateLabel}
              </Text>
            ) : null}
          </View>
        </View>

        {note.imageUrl ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setFullScreenImageUri(note.imageUrl || null)}
            style={[styles.noteListThumbWrap, { borderColor: palette.border }]}
          >
            <Image source={{ uri: note.imageUrl }} style={styles.noteThumb} />
            <View style={styles.noteThumbZoom}>
              <Maximize2 size={10} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    );
  };

  const renderFolderCard = (nb: Notebook, mode: 'home' | 'child') => {
    const nbColor = nb.color || '#7C3AED';
    const count = regularNotes.filter((n) => n.notebookId === nb.id).length;
    const pwdCount = passwordNotes.filter((n) => n.notebookId === nb.id).length;
    const childCount = scopedNotebooks.filter((n) => n.parentId === nb.id).length;
    const soft = isDark ? `${nbColor}26` : `${nbColor}16`;

    return (
      <TouchableOpacity
        key={nb.id}
        activeOpacity={0.85}
        onPress={() => {
          setActiveFolderId(nb.id);
          setActiveSectionId(nb.sections?.[0]?.id || 'default');
          setActiveSubSectionId(null);
          setScreen('folder');
        }}
        onLongPress={() => setFolderOptionsTarget(nb)}
        accessibilityRole="button"
        accessibilityLabel={`${nb.title} klasörünü aç`}
        style={[styles.folderCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
      >
        <LinearGradient
          colors={[nbColor, `${nbColor}55`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.folderTopBar}
        />

        <View style={styles.folderCardTop}>
          <View style={[styles.folderIconCircle, { backgroundColor: soft }]}>
            <Text style={{ fontSize: 22 }}>{nb.icon || '📁'}</Text>
          </View>
          {mode === 'home' ? (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                setFolderOptionsTarget(nb);
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Klasör seçenekleri"
              style={[styles.folderMoreBtn, { backgroundColor: palette.surfaceSubtle }]}
            >
              <MoreHorizontal size={16} color={palette.muted} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.folderMoreBtn, { backgroundColor: palette.surfaceSubtle }]}>
              <ChevronRight size={16} color={palette.muted} />
            </View>
          )}
        </View>

        <Text style={[styles.folderTitle, { color: palette.text }]} numberOfLines={1}>
          {nb.title}
        </Text>

        <View style={styles.folderBadges}>
          <View style={[styles.folderBadge, { backgroundColor: soft }]}>
            <FileText size={10} color={nbColor} />
            <Text style={[styles.folderBadgeText, { color: nbColor }]}>{count} Not</Text>
          </View>
          {mode === 'home' && pwdCount > 0 ? (
            <View style={[styles.folderBadge, { backgroundColor: palette.accentLight }]}>
              <Lock size={10} color={palette.accentText} />
              <Text style={[styles.folderBadgeText, { color: palette.accentText }]}>
                {pwdCount}
              </Text>
            </View>
          ) : null}
          {mode === 'home' && childCount > 0 ? (
            <View style={[styles.folderBadge, { backgroundColor: palette.surfaceSubtle }]}>
              <Folder size={10} color={palette.muted} />
              <Text style={[styles.folderBadgeText, { color: palette.muted }]}>
                {childCount}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const renderPasswordCard = (note: Note) => {
    const catTheme = getPasswordCategoryTheme(note.passwordCategory, isDark);
    const expanded = expandedPasswordId === note.id;
    const revealed = !!showPasswordMap[note.id];
    const copiedPwd = copiedNoteId === note.id;
    const copiedUsr = copiedUserNoteId === note.id;
    const strength = getPasswordStrength(note.password || '');

    return (
      <View
        key={note.id}
        style={[
          styles.vaultCard,
          {
            backgroundColor: palette.surface,
            borderColor: expanded ? catTheme.primary : palette.border,
          },
        ]}
      >
        <View style={[styles.vaultAccentStripe, { backgroundColor: catTheme.primary }]} />

        {/* Sleek Collapsed Front Row with 1-Tap Instant Copy */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setExpandedPasswordId(expanded ? null : note.id)}
          onLongPress={() => setNoteOptionsTarget(note)}
          accessibilityRole="button"
          accessibilityLabel={`${note.accountName || note.title} şifre kaydı`}
          style={styles.vaultCardHeader}
        >
          <View style={[styles.vaultIconBox, { backgroundColor: catTheme.soft }]}>
            {renderVaultCategoryIcon(catTheme.icon, catTheme.primary, 19)}
          </View>

          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.vaultTitle, { color: palette.text }]} numberOfLines={1}>
                {note.accountName || note.title}
              </Text>
              {note.passwordCategory ? (
                <View style={[styles.miniPill, { backgroundColor: catTheme.soft }]}>
                  <Text style={[styles.miniPillText, { color: catTheme.primary }]}>
                    {note.passwordCategory}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.vaultSub, { color: palette.muted }]} numberOfLines={1}>
              {note.username || 'Kullanıcı adı belirtilmemiş'}
            </Text>
          </View>

          {/* Direct 1-Tap Password Copy Button right on front row */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={(e) => {
              e.stopPropagation();
              copyTextWithFeedback(note.password || '', note.id, 'password');
            }}
            accessibilityRole="button"
            accessibilityLabel="Şifreyi kopyala"
            style={[
              styles.vaultQuickCopyBtn,
              {
                backgroundColor: copiedPwd ? palette.emerald : catTheme.soft,
              },
            ]}
          >
            {copiedPwd ? (
              <CheckCheck size={14} color="#FFFFFF" />
            ) : (
              <Copy size={14} color={catTheme.primary} />
            )}
            <Text
              style={[
                styles.vaultQuickCopyText,
                { color: copiedPwd ? '#FFFFFF' : catTheme.primary },
              ]}
            >
              {copiedPwd ? 'Kopyalandı' : 'Şifre'}
            </Text>
          </TouchableOpacity>

          <View style={[styles.vaultChevron, { backgroundColor: palette.surfaceSubtle }]}>
            {expanded ? (
              <ChevronUp size={15} color={palette.muted} />
            ) : (
              <ChevronDown size={15} color={palette.muted} />
            )}
          </View>
        </TouchableOpacity>

        {expanded ? (
          <View style={[styles.vaultDrawer, { borderTopColor: palette.border }]}>
            {note.username ? (
              <View style={[styles.vaultFieldRow, { backgroundColor: palette.surfaceSubtle }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.vaultFieldLabel, { color: palette.subtle }]}>
                    Kullanıcı Adı / E-posta
                  </Text>
                  <Text
                    style={[styles.vaultFieldValue, { color: palette.text }]}
                    numberOfLines={1}
                  >
                    {note.username}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => copyTextWithFeedback(note.username || '', note.id, 'user')}
                  style={[
                    styles.copyBtn,
                    { backgroundColor: copiedUsr ? palette.emerald : palette.indigo },
                  ]}
                >
                  {copiedUsr ? (
                    <CheckCheck size={14} color="#FFFFFF" />
                  ) : (
                    <Copy size={14} color="#FFFFFF" />
                  )}
                  <Text style={styles.copyBtnText}>
                    {copiedUsr ? 'Kopyalandı' : 'Kopyala'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={[styles.vaultFieldRow, { backgroundColor: palette.surfaceSubtle }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.vaultFieldLabel, { color: palette.subtle }]}>Şifre</Text>
                  {strength.label ? (
                    <View
                      style={[styles.strengthBadge, { backgroundColor: `${strength.color}20` }]}
                    >
                      <Text style={[styles.strengthBadgeText, { color: strength.color }]}>
                        {strength.label}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  selectable={revealed}
                  style={[
                    styles.vaultFieldValue,
                    { color: palette.text, letterSpacing: revealed ? 0.5 : 2 },
                  ]}
                >
                  {revealed ? note.password || '' : '••••••••••••'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() =>
                  setShowPasswordMap((prev) => ({ ...prev, [note.id]: !prev[note.id] }))
                }
                accessibilityRole="button"
                accessibilityLabel={revealed ? 'Şifreyi gizle' : 'Şifreyi göster'}
                style={[styles.eyeBtn, { backgroundColor: palette.surface }]}
              >
                {revealed ? (
                  <EyeOff size={16} color={palette.muted} />
                ) : (
                  <Eye size={16} color={palette.muted} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => copyTextWithFeedback(note.password || '', note.id, 'password')}
                style={[
                  styles.copyBtn,
                  { backgroundColor: copiedPwd ? palette.emerald : catTheme.primary },
                ]}
              >
                {copiedPwd ? (
                  <CheckCheck size={14} color="#FFFFFF" />
                ) : (
                  <Copy size={14} color="#FFFFFF" />
                )}
                <Text style={styles.copyBtnText}>
                  {copiedPwd ? 'Kopyalandı' : 'Kopyala'}
                </Text>
              </TouchableOpacity>
            </View>

            {note.content?.[0]?.data ? (
              <View style={[styles.vaultNoteBox, { backgroundColor: palette.surfaceSubtle }]}>
                <Text style={[styles.vaultNoteText, { color: palette.muted }]}>
                  {note.content[0].data}
                </Text>
              </View>
            ) : null}

            <View style={styles.vaultActionsRow}>
              <TouchableOpacity
                onPress={() => openEditPasswordModal(note)}
                style={[styles.vaultActionBtn, { backgroundColor: palette.surfaceSubtle }]}
              >
                <Edit3 size={14} color={palette.accentText} />
                <Text style={[styles.vaultActionText, { color: palette.accentText }]}>Düzenle</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMoveTargetNote(note)}
                style={[styles.vaultActionBtn, { backgroundColor: palette.surfaceSubtle }]}
              >
                <Users size={14} color={palette.indigo} />
                <Text style={[styles.vaultActionText, { color: palette.indigo }]}>Taşı</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleDeleteNote(note.id)}
                style={[styles.vaultActionBtn, { backgroundColor: palette.dangerBg }]}
              >
                <Trash2 size={14} color={palette.danger} />
                <Text style={[styles.vaultActionText, { color: palette.danger }]}>Sil</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  if (loading || !memberReady) {
    return (
      <SafeAreaView style={[styles.centerWrap, { backgroundColor: palette.bg }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.loaderTile}>
          <LinearGradient
            colors={['#4f46e5', '#7c3aed']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <NotebookPen size={30} color="#FFFFFF" />
        </View>
        <ActivityIndicator size="small" color={palette.accent} />
        <Text style={[styles.loaderText, { color: palette.muted }]}>Notlar yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  // ── EDITOR SCREEN ──────────────────────────────────────────────
  if (screen === 'editor' && activeNote) {
    const nc = getNoteColor(noteForm.color);
    const paperBg = isDark ? nc.darkBg : nc.light;
    const links = extractLinks(noteForm.content);
    const checkSummary = countCheckboxes(noteForm.content);
    const linesWithChecks = (noteForm.content || '')
      .split('\n')
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => {
        const t = line.trimStart();
        return t.startsWith('☐') || t.startsWith('☑');
      });

    const saveTone =
      saveStatus === 'saving'
        ? { text: palette.amber, bg: palette.amberBg }
        : saveStatus === 'saved'
        ? { text: palette.emerald, bg: palette.emeraldBg }
        : { text: palette.muted, bg: palette.surfaceSubtle };

    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* Editor Header */}
        <View
          style={[
            styles.editorHeader,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}
        >
          <TouchableOpacity
            onPress={async () => {
              if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
              await flushSaveNote(
                activeNoteId,
                noteForm.title,
                noteForm.content,
                noteForm.color
              );
              setActiveNoteId(null);
              setScreen(returnScreen);
            }}
            accessibilityRole="button"
            accessibilityLabel="Notu kaydet ve geri dön"
            style={[
              styles.editorHeaderBtn,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <ArrowLeft size={19} color={palette.text} />
          </TouchableOpacity>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={[styles.editorHeaderTitle, { color: palette.text }]}
              numberOfLines={1}
            >
              Not Düzenle
            </Text>
            <View style={[styles.saveBadge, { backgroundColor: saveTone.bg }]}>
              <View style={[styles.saveDot, { backgroundColor: saveTone.text }]} />
              <Text
                style={[styles.saveBadgeText, { color: saveTone.text }]}
                numberOfLines={1}
              >
                {saveStatus === 'saving'
                  ? 'Kaydediliyor...'
                  : saveStatus === 'saved'
                  ? 'Kaydedildi ✓'
                  : formatShortDate(activeNote.updatedAt) || 'Hazır'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => setColorPickerTargetId(activeNote.id)}
            accessibilityRole="button"
            accessibilityLabel="Not rengini değiştir"
            style={[
              styles.editorHeaderBtn,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <View style={[styles.colorPreviewDot, { backgroundColor: nc.bg }]} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePickImage}
            accessibilityRole="button"
            accessibilityLabel="Nota fotoğraf ekle"
            style={[
              styles.editorHeaderBtn,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <ImageIcon size={18} color={palette.text} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleTogglePin(activeNote)}
            accessibilityRole="button"
            accessibilityLabel={activeNote.pinned ? 'Sabitlemeyi kaldır' : 'Notu sabitle'}
            style={[
              styles.editorHeaderBtn,
              {
                backgroundColor: activeNote.pinned ? palette.accentLight : palette.surfaceSubtle,
                borderColor: activeNote.pinned ? palette.accent : palette.border,
              },
            ]}
          >
            {activeNote.pinned ? (
              <PinOff size={18} color={palette.accentText} />
            ) : (
              <Pin size={18} color={palette.text} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleDeleteNote(activeNote.id)}
            accessibilityRole="button"
            accessibilityLabel="Notu sil"
            style={[
              styles.editorHeaderBtn,
              { backgroundColor: palette.dangerBg, borderColor: 'transparent' },
            ]}
          >
            <Trash2 size={18} color={palette.danger} />
          </TouchableOpacity>
        </View>

        {/* Note Owner Selector Strip inside Editor */}
        {(() => {
          const noteOwnerScope = resolveNoteScope(activeNote);
          return (
            <View
              style={{
                backgroundColor: palette.surface,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
                paddingVertical: 8,
              }}
            >
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 6, alignItems: 'center' }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 2 }}>
                  <Users size={12} color={palette.muted} />
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '800',
                      color: palette.muted,
                      letterSpacing: 0.5,
                    }}
                  >
                    KİŞİ
                  </Text>
                </View>
                {familyMembers.map((m) => {
                  const active = noteOwnerScope === m.id;
                  const chipColor = m.color || palette.accent;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => handleAssignEditorNoteScope(m.id)}
                      activeOpacity={0.8}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 99,
                        backgroundColor: active ? chipColor : palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? chipColor : palette.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          color: active ? '#FFFFFF' : palette.text,
                        }}
                      >
                        {active ? `✓ ${m.name}` : m.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => handleAssignEditorNoteScope('shared')}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 99,
                    backgroundColor:
                      noteOwnerScope === 'shared' ? palette.accent : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: noteOwnerScope === 'shared' ? palette.accent : palette.border,
                  }}
                >
                  <Users
                    size={11}
                    color={noteOwnerScope === 'shared' ? '#FFFFFF' : palette.muted}
                  />
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '800',
                      color: noteOwnerScope === 'shared' ? '#FFFFFF' : palette.text,
                    }}
                  >
                    {noteOwnerScope === 'shared' ? '✓ Ortak' : 'Ortak'}
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          );
        })()}

        {/* Formatting & Paper Toolbar */}
        <View
          style={[
            styles.fmtStripWrap,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}
        >
          <SegmentedControl
            options={[
              { key: 'plain' as PaperStyle, label: 'Düz' },
              { key: 'lined' as PaperStyle, label: 'Çizgili' },
              { key: 'grid' as PaperStyle, label: 'Kareli' },
              { key: 'dots' as PaperStyle, label: 'Noktalı' },
            ]}
            value={paperStyle}
            onChange={(v) => setPaperStyle(v)}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.fmtStrip}
          >
            {[
              {
                label: 'Görev',
                icon: <CheckSquare size={13} color={palette.accentText} />,
                onPress: () => insertFormatting('☐ '),
              },
              {
                label: 'Madde',
                icon: <List size={13} color="#3B82F6" />,
                onPress: () => insertFormatting('• '),
              },
              {
                label: 'Numaralı',
                icon: <FileText size={13} color={palette.emerald} />,
                onPress: () => insertFormatting('1. '),
              },
              {
                label: 'Alıntı',
                icon: <Copy size={13} color="#06B6D4" />,
                onPress: () => insertFormatting('> '),
              },
              {
                label: 'Ayraç',
                icon: <Minus size={13} color={palette.muted} />,
                onPress: () => insertFormatting('────────────────────\n'),
              },
              {
                label: 'Tarih',
                icon: <Clock size={13} color={palette.amber} />,
                onPress: () =>
                  insertText(` [${format(new Date(), 'd MMMM HH:mm', { locale: tr })}] `),
              },
            ].map((tool) => (
              <TouchableOpacity
                key={tool.label}
                onPress={tool.onPress}
                style={[
                  styles.fmtChip,
                  {
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                  },
                ]}
              >
                {tool.icon}
                <Text style={[styles.fmtChipText, { color: palette.text }]}>{tool.label}</Text>
              </TouchableOpacity>
            ))}

            {checkSummary.total > 0 ? (
              <TouchableOpacity
                onPress={() => setChecklistDrawerOpen((v) => !v)}
                style={[
                  styles.fmtChip,
                  {
                    backgroundColor: checklistDrawerOpen ? palette.emerald : palette.emeraldBg,
                    borderColor: palette.emerald,
                  },
                ]}
              >
                <CheckCheck
                  size={13}
                  color={checklistDrawerOpen ? '#FFFFFF' : palette.emerald}
                />
                <Text
                  style={[
                    styles.fmtChipText,
                    { color: checklistDrawerOpen ? '#FFFFFF' : palette.emerald },
                  ]}
                >
                  Kutucuklar ({checkSummary.done}/{checkSummary.total})
                </Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </View>

        {/* Interactive Checklist Drawer when toggled */}
        {checklistDrawerOpen && linesWithChecks.length > 0 ? (
          <View
            style={[
              styles.checkDrawer,
              { backgroundColor: palette.surface, borderBottomColor: palette.border },
            ]}
          >
            <ScrollView style={{ maxHeight: 150 }} showsVerticalScrollIndicator={false}>
              {linesWithChecks.map(({ line, index }) => {
                const isChecked = line.trimStart().startsWith('☑');
                const label = line.replace(/^[\s☐☑]+/, '').trim() || '(Boş madde)';
                return (
                  <TouchableOpacity
                    key={index}
                    onPress={() => toggleCheckboxLine(index)}
                    style={styles.checkDrawerRow}
                  >
                    {isChecked ? (
                      <CheckSquare size={18} color={palette.emerald} />
                    ) : (
                      <Square size={18} color={palette.muted} />
                    )}
                    <Text
                      style={[
                        styles.checkDrawerText,
                        {
                          color: isChecked ? palette.subtle : palette.text,
                          textDecorationLine: isChecked ? 'line-through' : 'none',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Paper Canvas */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: paperBg }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.editorScroll,
              { paddingBottom: Math.max(insets.bottom, 16) + 32 },
            ]}
          >
            <View
              style={[
                styles.paperSheet,
                {
                  backgroundColor: paperBg,
                  borderColor: isDark ? 'rgba(255,255,255,0.1)' : `${nc.bg}33`,
                },
              ]}
            >
              <PaperBackgroundOverlay type={paperStyle} isDark={isDark} />
              <LinearGradient
                colors={[nc.bg, `${nc.bg}55`]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.paperTopBar}
              />

              <View style={styles.paperMeta}>
                <View style={[styles.paperMetaDot, { backgroundColor: nc.bg }]} />
                <Text style={[styles.paperMetaText, { color: palette.subtle }]}>
                  {`${nc.label.toUpperCase()} • ${
                    formatShortDate(activeNote.updatedAt) || 'YENİ NOT'
                  }`}
                </Text>
              </View>

              <TextInput
                value={noteForm.title}
                onChangeText={(txt) => {
                  setNoteForm((p) => ({ ...p, title: txt }));
                  scheduleSave(txt, noteForm.content, noteForm.color);
                }}
                placeholder="Not Başlığı..."
                placeholderTextColor={palette.subtle}
                style={[styles.editorTitleInput, { color: palette.text }]}
              />

              {noteForm.imageUrl ? (
                <View style={styles.editorImageBox}>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setFullScreenImageUri(noteForm.imageUrl || null)}
                  >
                    <Image source={{ uri: noteForm.imageUrl }} style={styles.editorImage} />
                    <View style={styles.zoomBadge}>
                      <Maximize2 size={12} color="#FFFFFF" />
                      <Text style={styles.zoomBadgeText}>Büyüt</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleRemoveImage}
                    accessibilityRole="button"
                    accessibilityLabel="Fotoğrafı kaldır"
                    style={styles.removeImageBtn}
                  >
                    <Trash2 size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ) : null}

              {links.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.linksRow}
                >
                  {links.map((url) => (
                    <TouchableOpacity
                      key={url}
                      onPress={() => Linking.openURL(url).catch(() => {})}
                      style={[
                        styles.linkChip,
                        {
                          backgroundColor: isDark ? `${nc.bg}26` : 'rgba(255,255,255,0.78)',
                          borderColor: `${nc.bg}55`,
                        },
                      ]}
                    >
                      <LinkIcon size={12} color={nc.bg} />
                      <Text
                        style={[styles.linkChipText, { color: nc.bg }]}
                        numberOfLines={1}
                      >
                        {url.replace(/^https?:\/\//, '')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : null}

              <TextInput
                ref={contentRef}
                value={noteForm.content}
                onChangeText={handleContentChange}
                placeholder="Notunuzu buraya yazın..."
                placeholderTextColor={palette.subtle}
                multiline
                scrollEnabled={false}
                textAlignVertical="top"
                style={[
                  styles.editorContentInput,
                  {
                    color: palette.text,
                    lineHeight: paperStyle === 'lined' || paperStyle === 'grid' ? 36 : 26,
                    paddingTop: paperStyle === 'lined' || paperStyle === 'grid' ? 9 : 12,
                  },
                ]}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Modals inside Editor */}
        {renderColorPickerModal()}
        {renderImageViewerModal()}
      </SafeAreaView>
    );
  }

  // ── SHARED MODALS ──────────────────────────────────────────────
  function renderColorPickerModal() {
    const targetNote = notes.find((n) => n.id === colorPickerTargetId);
    const selectedId = targetNote?.color || noteForm.color;
    return (
      <Modal
        visible={!!colorPickerTargetId}
        transparent
        animationType="fade"
        onRequestClose={() => setColorPickerTargetId(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setColorPickerTargetId(null)}>
          <View
            onStartShouldSetResponder={() => true}
            style={[
              styles.bottomSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 14,
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: palette.text }]}>Not Rengi Seçin</Text>
                <Text style={[styles.sheetSub, { color: palette.muted }]} numberOfLines={1}>
                  {targetNote ? targetNote.title || 'İsimsiz Not' : 'Notunuz için bir renk seçin'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setColorPickerTargetId(null)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
              >
                <X size={17} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.colorPickerGrid}>
              {NOTE_COLORS.map((c) => {
                const selected = selectedId === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => handleChangeNoteColor(c.id)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.label} rengi`}
                    style={styles.colorPickerItem}
                  >
                    <View
                      style={[
                        styles.colorSwatch,
                        {
                          backgroundColor: c.bg,
                          borderWidth: selected ? 3 : 0,
                          borderColor: '#FFFFFF',
                          shadowColor: c.bg,
                          shadowOpacity: selected ? 0.45 : 0,
                          shadowRadius: 6,
                          shadowOffset: { width: 0, height: 3 },
                          elevation: selected ? 4 : 0,
                        },
                      ]}
                    >
                      {selected ? <Check size={15} color="#FFFFFF" /> : null}
                    </View>
                    <Text
                      style={[
                        styles.colorPickerLabel,
                        { color: selected ? palette.text : palette.muted },
                      ]}
                      numberOfLines={1}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Pressable>
      </Modal>
    );
  }

  function renderImageViewerModal() {
    return (
      <Modal
        visible={!!fullScreenImageUri}
        transparent
        animationType="fade"
        onRequestClose={() => setFullScreenImageUri(null)}
      >
        <View style={styles.imageModalBackdrop}>
          <TouchableOpacity
            onPress={() => setFullScreenImageUri(null)}
            accessibilityRole="button"
            accessibilityLabel="Görseli kapat"
            style={styles.imageModalClose}
          >
            <X size={22} color="#FFFFFF" />
          </TouchableOpacity>
          {fullScreenImageUri ? (
            <Image
              source={{ uri: fullScreenImageUri }}
              style={styles.fullImage}
              resizeMode="contain"
            />
          ) : null}
          <View style={styles.imageModalHint}>
            <Maximize2 size={12} color="rgba(255,255,255,0.8)" />
            <Text style={styles.imageModalHintText}>
              Kapatmak için X simgesine dokunun
            </Text>
          </View>
        </View>
      </Modal>
    );
  }
  // ── HOME & FOLDER LIST SCREENS ─────────────────────────────────
  const isFolderView = screen === 'folder' && !!activeFolder;
  const activeMemberObj = familyMembers.find((m) => m.id === selectedMemberId);
  const activeScopeLabel =
    selectedMemberId === 'shared'
      ? 'Ortak'
      : activeMemberObj?.name || 'Kişisel';
  const hasActiveFilters = !!searchTerm.trim() || colorFilter !== 'all';
  const clearFilters = () => {
    setSearchTerm('');
    setColorFilter('all');
  };

  const openNewFolder = (
    ownerScope: string = selectedMemberId,
    parentId: string = 'root',
    color: string = FOLDER_COLORS[0]
  ) => {
    setEditingFolderId(null);
    setFolderForm({
      title: '',
      icon: '📁',
      color,
      ownerScope,
      parentId,
    });
    setIsFolderModalOpen(true);
  };

  const openNewSectionModal = () => {
    setEditingSection(null);
    setSectionForm({ title: '', color: FOLDER_COLORS[0] });
    setIsSectionModalOpen(true);
  };

  const openNewSubSectionModal = () => {
    setEditingSubSectionId(null);
    setSubSectionForm({ title: '', icon: '📁', color: FOLDER_COLORS[0] });
    setIsSubSectionModalOpen(true);
  };

  return (
    <View style={[styles.safe, { backgroundColor: palette.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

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
              top: '42%',
              left: -80,
              backgroundColor: isDark ? 'rgba(124,58,237,0.10)' : 'rgba(124,58,237,0.07)',
            },
          ]}
        />
      </View>

      <ScreenHeader
        title={
          isFolderView
            ? `${activeFolder.icon || '📁'} ${activeFolder.title}`
            : 'Notlar & Kasa'
        }
        subtitle={
          isFolderView
            ? `${activeScopeLabel} • ${folderSectionNotes.length} kayıt • ${
                activeSection?.title || 'Genel'
              }`
            : `${activeScopeLabel} • ${regularNotes.length} not • ${scopedNotebooks.length} klasör • ${passwordNotes.length} şifre`
        }
        icon={
          isFolderView ? (
            <FolderOpen size={19} color="#FFFFFF" />
          ) : (
            <FileText size={19} color="#FFFFFF" />
          )
        }
        iconColors={isFolderView ? ['#f59e0b', '#ea580c'] : ['#6366f1', '#7c3aed']}
        onBack={() => {
          if (isFolderView) {
            const parentFolder =
              activeFolder?.parentId && activeFolder.parentId !== 'root'
                ? scopedNotebooks.find((n) => n.id === activeFolder.parentId)
                : null;
            if (parentFolder) {
              setActiveFolderId(parentFolder.id);
              setActiveSectionId(parentFolder.sections?.[0]?.id || 'default');
              setActiveSubSectionId(null);
            } else {
              setScreen('home');
              setActiveFolderId(null);
              setActiveSubSectionId(null);
            }
          } else {
            router.back();
          }
        }}
        right={
          <>
            <HeaderAction
              onPress={() => {
                setViewDensity((prev) =>
                  prev === 'grid' ? 'list' : prev === 'list' ? 'compact' : 'grid'
                );
              }}
              label="Görünüm yoğunluğu"
              tint={colors.primary}
              variant="soft"
            >
              {viewDensity === 'grid' ? (
                <LayoutList size={17} color={colors.primary} />
              ) : viewDensity === 'list' ? (
                <List size={17} color={colors.primary} />
              ) : (
                <Grid size={17} color={colors.primary} />
              )}
            </HeaderAction>
            <HeaderAction
              onPress={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchTerm('');
              }}
              label={searchOpen ? 'Aramayı kapat' : 'Notlarda ara'}
              tint={colors.primary}
              variant={searchOpen ? 'solid' : 'soft'}
            >
              {searchOpen ? (
                <X size={17} color="#FFFFFF" />
              ) : (
                <Search size={17} color={colors.primary} />
              )}
            </HeaderAction>
            <HeaderAction
              onPress={() => {
                if (isFolderView && activeSectionId === 'passwords-tab') {
                  openAddPasswordModal();
                } else if (!isFolderView && homeTab === 'vault') {
                  openAddPasswordModal();
                } else if (!isFolderView && homeTab === 'folders') {
                  openNewFolder();
                } else {
                  handleQuickCreateNote(isFolderView ? 'folder' : 'home');
                }
              }}
              label={
                (isFolderView && activeSectionId === 'passwords-tab') ||
                (!isFolderView && homeTab === 'vault')
                  ? 'Yeni şifre ekle'
                  : !isFolderView && homeTab === 'folders'
                  ? 'Yeni klasör ekle'
                  : 'Yeni not ekle'
              }
              tint={colors.primary}
              variant="solid"
            >
              <Plus size={19} color="#FFFFFF" strokeWidth={2.6} />
            </HeaderAction>
          </>
        }
      />

      {!isFolderView ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 0, gap: 10 }}>
          {/* Özet Kahraman Kartı */}
          <LinearGradient
            colors={
              isDark
                ? ['#312e81', '#4338ca', '#6d28d9']
                : ['#4f46e5', '#6366f1', '#7c3aed']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroDecorA} pointerEvents="none" />
            <View style={styles.heroDecorB} pointerEvents="none" />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <View style={styles.heroIconWrap}>
                {selectedMemberId === 'shared' ? (
                  <Users size={21} color="#FFFFFF" />
                ) : (
                  <NotebookPen size={21} color="#FFFFFF" />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.heroKicker} numberOfLines={1}>
                  {`${activeScopeLabel.toUpperCase()} • NOT ARŞİVİ`}
                </Text>
                <Text style={styles.heroTitle} numberOfLines={1}>
                  {`${activeScopeLabel} Notları`}
                </Text>
              </View>
              <View style={styles.heroPill}>
                <Sparkles size={12} color="#FFFFFF" />
                <Text style={styles.heroPillText}>{`${pinnedNotes.length} sabit`}</Text>
              </View>
            </View>

            <View style={styles.heroStatsRow}>
              {[
                { label: 'Not', value: regularNotes.length },
                { label: 'Klasör', value: scopedNotebooks.length },
                { label: 'Şifre', value: passwordNotes.length },
              ].map((s, idx) => (
                <React.Fragment key={s.label}>
                  {idx > 0 ? <View style={styles.heroStatDivider} /> : null}
                  <View style={styles.heroStat}>
                    <Text style={styles.heroStatValue}>{s.value}</Text>
                    <Text style={styles.heroStatLabel}>{s.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </LinearGradient>

          {/* Üye Kapsamı */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2, paddingRight: 4 }}
          >
            {familyMembers.map((m) => (
              <Chip
                key={m.id}
                label={`${m.avatar && m.avatar.length <= 4 ? `${m.avatar} ` : ''}${m.name} (${scopeCounts[m.id] || 0})`}
                active={selectedMemberId === m.id}
                color={m.color || colors.primary}
                onPress={() => handleSelectMember(m.id)}
              />
            ))}
            <Chip
              label={`👥 Ortak (${scopeCounts.shared || 0})`}
              active={selectedMemberId === 'shared'}
              color={colors.primary}
              onPress={() => handleSelectMember('shared')}
            />
          </ScrollView>

          {/* Ana Sekmeler */}
          <SegmentedControl
            options={[
              {
                key: 'all' as HomeTab,
                label: 'Notlar',
                icon: (
                  <FileText
                    size={14}
                    color={homeTab === 'all' ? colors.primary : theme.textMuted}
                  />
                ),
              },
              {
                key: 'folders' as HomeTab,
                label: 'Klasörler',
                icon: (
                  <Folder
                    size={14}
                    color={homeTab === 'folders' ? colors.primary : theme.textMuted}
                  />
                ),
              },
              {
                key: 'vault' as HomeTab,
                label: 'Şifre Kasası',
                icon: (
                  <Key
                    size={14}
                    color={homeTab === 'vault' ? colors.primary : theme.textMuted}
                  />
                ),
              },
            ]}
            value={homeTab}
            onChange={setHomeTab}
          />
        </View>
      ) : null}

      {/* Expandable Search Bar */}
      {searchOpen ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          <TextField
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholder="Başlık, içerik, kullanıcı adı ara..."
            icon={<Search size={16} color={theme.textMuted} />}
            right={
              searchTerm ? (
                <TouchableOpacity
                  onPress={() => setSearchTerm('')}
                  hitSlop={8}
                  accessibilityLabel="Aramayı temizle"
                >
                  <X size={16} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null
            }
            autoFocus
            containerStyle={{ marginBottom: 0 }}
          />
        </View>
      ) : null}

      {/* Folder Section Tabs */}
      {isFolderView ? (
        <View style={{ marginTop: 2, marginBottom: 6 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sectionStrip}
          >
            {sections.map((sec) => {
              const active = sec.id === activeSectionId;
              const isVaultTab = sec.id === 'passwords-tab';
              const secColor = sec.color || palette.accent;
              const secCount = isVaultTab
                ? passwordNotes.filter((n) => (n.notebookId || 'root') === activeFolder?.id)
                    .length
                : regularNotes.filter(
                    (n) =>
                      (n.notebookId || 'root') === activeFolder?.id &&
                      (n.sectionId || 'default') === (sec.id || 'default')
                  ).length;
              return (
                <TouchableOpacity
                  key={sec.id}
                  onPress={() => {
                    setActiveSectionId(sec.id);
                    setActiveSubSectionId(null);
                  }}
                  onLongPress={() => {
                    if (!isVaultTab) setSectionOptionsTarget(sec);
                  }}
                  activeOpacity={0.85}
                  style={[
                    styles.sectionTab,
                    {
                      backgroundColor: active ? palette.accent : palette.surface,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  {!active ? (
                    <View
                      style={[
                        styles.sectionTabDot,
                        { backgroundColor: isVaultTab ? palette.indigo : secColor },
                      ]}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.sectionTabText,
                      { color: active ? '#FFFFFF' : palette.text },
                    ]}
                  >
                    {sec.title}
                  </Text>
                  <View
                    style={[
                      styles.sectionTabCount,
                      {
                        backgroundColor: active
                          ? 'rgba(255,255,255,0.22)'
                          : palette.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: active ? '#FFFFFF' : palette.muted,
                      }}
                    >
                      {secCount}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={openNewSectionModal}
              accessibilityRole="button"
              accessibilityLabel="Yeni bölüm ekle"
              style={[
                styles.sectionAddBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Plus size={16} color={palette.accentText} />
            </TouchableOpacity>
          </ScrollView>

          {/* Subsections Row if any */}
          {activeSectionId !== 'passwords-tab' &&
          (activeSection?.subSections?.length || 0) > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.sectionStrip, { marginTop: 8 }]}
            >
              <TouchableOpacity
                onPress={() => setActiveSubSectionId(null)}
                style={[
                  styles.subSecChip,
                  {
                    backgroundColor: !activeSubSectionId
                      ? palette.accentLight
                      : palette.surface,
                    borderColor: !activeSubSectionId ? palette.accent : palette.border,
                  },
                ]}
              >
                <Layers
                  size={12}
                  color={!activeSubSectionId ? palette.accentText : palette.muted}
                />
                <Text
                  style={[
                    styles.subSecText,
                    { color: !activeSubSectionId ? palette.accentText : palette.muted },
                  ]}
                >
                  Ana Bölüm
                </Text>
              </TouchableOpacity>

              {activeSection?.subSections?.map((ss) => {
                const active = activeSubSectionId === ss.id;
                return (
                  <TouchableOpacity
                    key={ss.id}
                    onPress={() => setActiveSubSectionId(ss.id)}
                    style={[
                      styles.subSecChip,
                      {
                        backgroundColor: active ? palette.accentLight : palette.surface,
                        borderColor: active ? palette.accent : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subSecText,
                        { color: active ? palette.accentText : palette.muted },
                      ]}
                    >
                      {ss.icon || '📁'} {ss.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                onPress={openNewSubSectionModal}
                accessibilityRole="button"
                accessibilityLabel="Yeni alt bölüm ekle"
                style={[
                  styles.subSecChip,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <FolderPlus size={13} color={palette.accentText} />
              </TouchableOpacity>
            </ScrollView>
          ) : activeSectionId !== 'passwords-tab' ? (
            <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
              <TouchableOpacity onPress={openNewSubSectionModal} style={styles.subAddHint}>
                <FolderPlus size={12} color={palette.muted} />
                <Text style={[styles.subAddHintText, { color: palette.muted }]}>
                  Alt bölüm ekle
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Main Scroll Body */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.mainScroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 36 },
        ]}
      >
        {/* HOME TAB: ALL NOTES */}
        {!isFolderView && homeTab === 'all' ? (
          <>
            {/* Pinned Rail */}
            {pinnedNotes.length > 0 && !searchTerm ? (
              <View style={{ gap: 8 }}>
                <View style={styles.blockHead}>
                  <View style={[styles.blockHeadIcon, { backgroundColor: palette.amberBg }]}>
                    <Pin size={12} color={palette.amber} />
                  </View>
                  <Text style={[styles.blockLabel, { color: palette.muted }]}>
                    SABİTLENMİŞ
                  </Text>
                  <View style={[styles.blockCount, { backgroundColor: palette.surfaceSubtle }]}>
                    <Text style={[styles.blockCountText, { color: palette.muted }]}>
                      {pinnedNotes.length}
                    </Text>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingRight: 4, paddingVertical: 1 }}
                >
                  {pinnedNotes.map((pn) => {
                    const pnc = getNoteColor(pn.color);
                    const pv = getPreview(pn);
                    return (
                      <TouchableOpacity
                        key={pn.id}
                        activeOpacity={0.85}
                        onPress={() => handleOpenNote(pn, 'home')}
                        onLongPress={() => setNoteOptionsTarget(pn)}
                        style={[
                          styles.pinnedCard,
                          {
                            backgroundColor: isDark ? pnc.darkBg : pnc.light,
                            borderColor: isDark ? `${pnc.bg}55` : `${pnc.bg}3d`,
                          },
                        ]}
                      >
                        <View style={styles.pinnedHead}>
                          <View
                            style={[
                              styles.pinnedIcon,
                              { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF' },
                            ]}
                          >
                            <FileText size={13} color={pnc.bg} />
                          </View>
                          <View
                            style={[
                              styles.pinnedTag,
                              { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#FFFFFF' },
                            ]}
                          >
                            <Pin size={10} color={pnc.bg} />
                            <Text style={[styles.pinnedTagText, { color: pnc.bg }]}>SABİT</Text>
                          </View>
                        </View>

                        <Text
                          style={[styles.pinnedTitle, { color: palette.text }]}
                          numberOfLines={1}
                        >
                          {pn.title || 'İsimsiz Not'}
                        </Text>
                        <Text
                          style={[styles.pinnedPreview, { color: palette.muted }]}
                          numberOfLines={2}
                        >
                          {pv || 'Boş not'}
                        </Text>

                        <View style={styles.pinnedFoot}>
                          <Text style={[styles.pinnedDate, { color: palette.subtle }]}>
                            {formatShortDate(pn.updatedAt || pn.createdAt)}
                          </Text>
                          <ChevronRight size={14} color={pnc.bg} />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* Color Filter Strip */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterDotStrip}
            >
              <TouchableOpacity
                onPress={() => setColorFilter('all')}
                style={[
                  styles.colorFilterChip,
                  {
                    backgroundColor: colorFilter === 'all' ? palette.accent : palette.surface,
                    borderColor: colorFilter === 'all' ? palette.accent : palette.border,
                  },
                ]}
              >
                <Palette size={12} color={colorFilter === 'all' ? '#FFFFFF' : palette.muted} />
                <Text
                  style={[
                    styles.colorFilterText,
                    { color: colorFilter === 'all' ? '#FFFFFF' : palette.text },
                  ]}
                >
                  Tüm Renkler
                </Text>
              </TouchableOpacity>

              {NOTE_COLORS.slice(0, 8).map((c) => {
                const active = colorFilter === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setColorFilter(active ? 'all' : c.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.label} renkli notları filtrele`}
                    style={[
                      styles.colorFilterDotBtn,
                      {
                        backgroundColor: active
                          ? isDark
                            ? c.darkBg
                            : c.light
                          : palette.surface,
                        borderColor: active ? c.bg : palette.border,
                        borderWidth: active ? 2 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.filterDotCircle, { backgroundColor: c.bg }]} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Notes Grid / List */}
            {filteredHomeNotes.length === 0 ? (
              hasActiveFilters ? (
                <EmptyState
                  icon={<Search size={24} color={palette.accent} />}
                  title="Eşleşen not bulunamadı"
                  description="Arama terimini veya renk filtresini değiştirerek tekrar deneyin."
                  accent={palette.accent}
                  action={
                    <AppButton
                      title="Filtreleri Temizle"
                      variant="soft"
                      size="sm"
                      onPress={clearFilters}
                      icon={<RotateCcw size={15} color={colors.primary} />}
                    />
                  }
                />
              ) : (
                <EmptyState
                  icon={<NotebookPen size={26} color={palette.accent} />}
                  title="Henüz not yok"
                  description="Hızlıca ilk notunuzu oluşturmak için dokunun"
                  accent={palette.accent}
                  action={
                    <AppButton
                      title="İlk Notunu Oluştur"
                      size="sm"
                      onPress={() => handleQuickCreateNote('home')}
                      icon={<Plus size={16} color="#FFFFFF" />}
                    />
                  }
                />
              )
            ) : (
              <View style={viewDensity === 'grid' ? styles.notesGrid : styles.notesColumn}>
                {filteredHomeNotes.map((n) => renderNoteCard(n, 'home'))}
              </View>
            )}
          </>
        ) : null}

        {/* HOME TAB: FOLDERS */}
        {!isFolderView && homeTab === 'folders' ? (
          <>
            <View style={styles.blockHead}>
              <View style={[styles.blockHeadIcon, { backgroundColor: palette.amberBg }]}>
                <Folder size={12} color={palette.amber} />
              </View>
              <Text style={[styles.blockLabel, { color: palette.muted }]}>KLASÖRLER</Text>
              <View style={[styles.blockCount, { backgroundColor: palette.surfaceSubtle }]}>
                <Text style={[styles.blockCountText, { color: palette.muted }]}>
                  {topLevelNotebooks.length}
                </Text>
              </View>
              <Text style={[styles.blockHint, { color: palette.subtle }]} numberOfLines={1}>
                Uzun basarak düzenleyin
              </Text>
            </View>

            <View style={styles.notesGrid}>
              {topLevelNotebooks.map((nb) => renderFolderCard(nb, 'home'))}

              {/* Add Folder Card */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => openNewFolder()}
                accessibilityRole="button"
                accessibilityLabel="Yeni klasör oluştur"
                style={[
                  styles.addFolderCard,
                  {
                    backgroundColor: isDark ? 'rgba(99,102,241,0.10)' : palette.accentLight,
                    borderColor: isDark ? 'rgba(129,140,248,0.4)' : `${palette.accent}55`,
                  },
                ]}
              >
                <View style={[styles.addFolderIcon, { backgroundColor: palette.accent }]}>
                  <FolderPlus size={21} color="#FFFFFF" />
                </View>
                <Text style={[styles.addFolderLabel, { color: palette.accentText }]}>
                  Yeni Klasör
                </Text>
                <Text style={[styles.addFolderSub, { color: palette.muted }]}>
                  Notlarını grupla
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}

        {/* VAULT VIEW (Home Vault Tab OR Folder Passwords Tab) */}
        {(!isFolderView && homeTab === 'vault') ||
        (isFolderView && activeSectionId === 'passwords-tab') ? (
          <>
            {/* Premium Security Vault Hero Banner */}
            <LinearGradient
              colors={['#1E1B4B', '#4338CA', '#7C3AED']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.vaultHero}
            >
              <View style={styles.vaultHeroGlowA} pointerEvents="none" />
              <View style={styles.vaultHeroGlowB} pointerEvents="none" />

              <View style={styles.vaultHeroTop}>
                <View style={styles.vaultHeroBadge}>
                  <ShieldCheck size={14} color="#C7D2FE" />
                  <Text style={styles.vaultHeroBadgeText} numberOfLines={1}>
                    {`${activeScopeLabel.toUpperCase()} • GÜVENLİ KASA`}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={openAddPasswordModal}
                  activeOpacity={0.85}
                  style={styles.vaultHeroAddBtn}
                >
                  <Plus size={14} color="#4338CA" strokeWidth={2.6} />
                  <Text style={styles.vaultHeroAddText}>Yeni Şifre</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.vaultHeroBottom}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                    <Text style={styles.vaultHeroNumber}>{passwordNotes.length}</Text>
                    <Text style={styles.vaultHeroCount}>Kayıtlı Hesap</Text>
                  </View>
                  <Text style={styles.vaultHeroSub}>
                    Karttan tek dokunuşla şifre kopyalayın
                  </Text>
                </View>
                <View style={styles.vaultHeroShieldCircle}>
                  <Lock size={22} color="#FFFFFF" />
                </View>
              </View>

              {/* Built-in Fast Vault Search */}
              <View style={styles.vaultInlineSearch}>
                <Search size={15} color="rgba(255,255,255,0.75)" />
                <TextInput
                  value={vaultQuery}
                  onChangeText={setVaultQuery}
                  placeholder="Hesap, e-posta veya Wi-Fi ara..."
                  placeholderTextColor="rgba(255,255,255,0.6)"
                  style={styles.vaultInlineSearchInput}
                />
                {vaultQuery ? (
                  <TouchableOpacity
                    onPress={() => setVaultQuery('')}
                    hitSlop={8}
                    accessibilityLabel="Kasa aramasını temizle"
                  >
                    <X size={15} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </LinearGradient>

            {/* Quick Category & Template Filter Strip */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterDotStrip}
            >
              <Chip
                label={`Tümü (${passwordNotes.length})`}
                active={passwordFilter === 'all'}
                color={palette.indigo}
                onPress={() => setPasswordFilter('all')}
              />

              {passwordTemplates.map((tpl) => {
                const active = passwordFilter.toLowerCase() === tpl.name.toLowerCase();
                return (
                  <Chip
                    key={tpl.id}
                    label={tpl.label}
                    active={active}
                    color={palette.indigo}
                    onPress={() => setPasswordFilter(active ? 'all' : tpl.name)}
                  />
                );
              })}

              <TouchableOpacity
                onPress={() => setIsEditTemplatesOpen(true)}
                style={[
                  styles.colorFilterChip,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Edit3 size={12} color={palette.muted} />
                <Text style={[styles.colorFilterText, { color: palette.text }]}>Şablonlar</Text>
              </TouchableOpacity>
            </ScrollView>

            {filteredVaultNotes.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck size={26} color={palette.indigo} />}
                title={
                  vaultQuery || passwordFilter !== 'all'
                    ? 'Eşleşen şifre bulunamadı'
                    : 'Şifre kasanız henüz boş'
                }
                description="Wi-Fi, banka, e-Devlet veya platform şifresi eklemek için dokunun"
                accent={palette.indigo}
                action={
                  <AppButton
                    title="Yeni Şifre Ekle"
                    size="sm"
                    onPress={openAddPasswordModal}
                    icon={<Plus size={16} color="#FFFFFF" />}
                  />
                }
              />
            ) : (
              <View style={styles.notesColumn}>
                {filteredVaultNotes.map(renderPasswordCard)}
              </View>
            )}
          </>
        ) : null}

        {/* FOLDER NOTES VIEW */}
        {isFolderView && activeSectionId !== 'passwords-tab' ? (
          <>
            {childFolders.length > 0 ? (
              <View style={{ gap: 8 }}>
                <View style={styles.blockHead}>
                  <View style={[styles.blockHeadIcon, { backgroundColor: palette.amberBg }]}>
                    <Folder size={12} color={palette.amber} />
                  </View>
                  <Text style={[styles.blockLabel, { color: palette.muted }]}>
                    ALT KLASÖRLER
                  </Text>
                  <View style={[styles.blockCount, { backgroundColor: palette.surfaceSubtle }]}>
                    <Text style={[styles.blockCountText, { color: palette.muted }]}>
                      {childFolders.length}
                    </Text>
                  </View>
                </View>
                <View style={styles.notesGrid}>
                  {childFolders.map((nb) => renderFolderCard(nb, 'child'))}
                </View>
              </View>
            ) : null}

            {folderSectionNotes.length === 0 ? (
              hasActiveFilters ? (
                <EmptyState
                  icon={<Search size={24} color={palette.accent} />}
                  title="Eşleşen not bulunamadı"
                  description="Bu bölümde arama veya renk filtresine uyan not yok."
                  accent={palette.accent}
                  action={
                    <AppButton
                      title="Filtreleri Temizle"
                      variant="soft"
                      size="sm"
                      onPress={clearFilters}
                      icon={<RotateCcw size={15} color={colors.primary} />}
                    />
                  }
                />
              ) : (
                <EmptyState
                  icon={<FolderOpen size={26} color={palette.accent} />}
                  title="Bu bölüm henüz boş"
                  description="Yeni bir not eklemek için dokunun"
                  accent={palette.accent}
                  action={
                    <AppButton
                      title="Bu Bölüme Not Ekle"
                      size="sm"
                      onPress={() => handleQuickCreateNote('folder')}
                      icon={<Plus size={16} color="#FFFFFF" />}
                    />
                  }
                />
              )
            ) : (
              <View style={viewDensity === 'grid' ? styles.notesGrid : styles.notesColumn}>
                {folderSectionNotes.map((n) => renderNoteCard(n, 'folder'))}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
      {/* Note Long-Press Action Sheet */}
      <Modal
        visible={!!noteOptionsTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setNoteOptionsTarget(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setNoteOptionsTarget(null)}>
          <View
            onStartShouldSetResponder={() => true}
            style={[
              styles.bottomSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHead}>
              <IconTile
                colors={
                  noteOptionsTarget?.isPassword
                    ? ['#4338ca', '#7c3aed']
                    : [
                        getNoteColor(noteOptionsTarget?.color).bg,
                        `${getNoteColor(noteOptionsTarget?.color).bg}b3`,
                      ]
                }
                size={40}
                radius={13}
              >
                {noteOptionsTarget?.isPassword ? (
                  <Lock size={18} color="#FFFFFF" />
                ) : (
                  <FileText size={18} color="#FFFFFF" />
                )}
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
                  {noteOptionsTarget?.isPassword
                    ? noteOptionsTarget.accountName || noteOptionsTarget.title
                    : noteOptionsTarget?.title || 'İsimsiz Not'}
                </Text>
                <Text style={[styles.sheetSub, { color: palette.muted }]} numberOfLines={1}>
                  {noteOptionsTarget?.isPassword
                    ? `Şifre kaydı${
                        noteOptionsTarget.passwordCategory
                          ? ` • ${noteOptionsTarget.passwordCategory}`
                          : ''
                      }`
                    : `Not${noteOptionsTarget?.pinned ? ' • Sabitlenmiş' : ''}${
                        noteOptionsTarget?.updatedAt
                          ? ` • ${formatShortDate(noteOptionsTarget.updatedAt)}`
                          : ''
                      }`}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setNoteOptionsTarget(null)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={17} color={palette.muted} />
              </TouchableOpacity>
            </View>

            {noteOptionsTarget && !noteOptionsTarget.isPassword ? (
              <>
                <TouchableOpacity
                  style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
                  onPress={() => {
                    const target = noteOptionsTarget;
                    setNoteOptionsTarget(null);
                    handleTogglePin(target);
                  }}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7' },
                    ]}
                  >
                    {noteOptionsTarget.pinned ? (
                      <PinOff size={17} color={palette.amber} />
                    ) : (
                      <Pin size={17} color={palette.amber} />
                    )}
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>
                    {noteOptionsTarget.pinned ? 'Sabitlemeyi Kaldır' : 'Başa Sabitle'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
                  onPress={() => {
                    const id = noteOptionsTarget.id;
                    setNoteOptionsTarget(null);
                    setColorPickerTargetId(id);
                  }}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                    ]}
                  >
                    <Palette size={17} color={palette.accentText} />
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>
                    Renk Değiştir
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
                  onPress={() => {
                    const target = noteOptionsTarget;
                    setNoteOptionsTarget(null);
                    setMoveTargetNote(target);
                  }}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#EFF6FF' },
                    ]}
                  >
                    <Folder size={17} color="#3B82F6" />
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>
                    Klasöre Taşı
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
                  onPress={() => {
                    const target = noteOptionsTarget;
                    setNoteOptionsTarget(null);
                    handleDuplicateNote(target);
                  }}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5' },
                    ]}
                  >
                    <Copy size={17} color={palette.emerald} />
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>Kopyala</Text>
                </TouchableOpacity>
              </>
            ) : noteOptionsTarget ? (
              <>
                <TouchableOpacity
                  style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
                  onPress={() => {
                    const target = noteOptionsTarget;
                    setNoteOptionsTarget(null);
                    openEditPasswordModal(target);
                  }}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                    ]}
                  >
                    <Edit3 size={17} color={palette.indigo} />
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>Düzenle</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
                  onPress={() => {
                    const target = noteOptionsTarget;
                    setNoteOptionsTarget(null);
                    setMoveTargetNote(target);
                  }}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                    ]}
                  >
                    <Users size={17} color={palette.accentText} />
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>
                    Kişiye / Klasöre Taşı
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.dangerBg }]}
              onPress={() => {
                const id = noteOptionsTarget?.id;
                setNoteOptionsTarget(null);
                if (id) handleDeleteNote(id);
              }}
            >
              <View
                style={[
                  styles.sheetItemIcon,
                  { backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEE2E2' },
                ]}
              >
                <Trash2 size={17} color={palette.danger} />
              </View>
              <Text style={[styles.sheetItemText, { color: palette.danger }]}>Sil</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Folder Options Sheet */}
      <Modal
        visible={!!folderOptionsTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setFolderOptionsTarget(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setFolderOptionsTarget(null)}>
          <View
            onStartShouldSetResponder={() => true}
            style={[
              styles.bottomSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHead}>
              <IconTile
                colors={[
                  folderOptionsTarget?.color || FOLDER_COLORS[0],
                  `${folderOptionsTarget?.color || FOLDER_COLORS[0]}b3`,
                ]}
                size={40}
                radius={13}
              >
                <Text style={{ fontSize: 19 }}>{folderOptionsTarget?.icon || '📁'}</Text>
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
                  {folderOptionsTarget?.title}
                </Text>
                <Text style={[styles.sheetSub, { color: palette.muted }]}>
                  Klasör seçenekleri
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setFolderOptionsTarget(null)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={17} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
              onPress={() => {
                const nb = folderOptionsTarget;
                setFolderOptionsTarget(null);
                if (nb) {
                  openNewFolder(
                    resolveNotebookScope(nb),
                    nb.id,
                    nb.color || FOLDER_COLORS[0]
                  );
                }
              }}
            >
              <View
                style={[
                  styles.sheetItemIcon,
                  { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                ]}
              >
                <FolderPlus size={17} color={palette.accentText} />
              </View>
              <Text style={[styles.sheetItemText, { color: palette.text }]}>
                Alt Klasör Ekle
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
              onPress={() => {
                const nb = folderOptionsTarget;
                setFolderOptionsTarget(null);
                if (nb) {
                  setEditingFolderId(nb.id);
                  setFolderForm({
                    title: nb.title,
                    icon: nb.icon || '📁',
                    color: nb.color || FOLDER_COLORS[0],
                    ownerScope: resolveNotebookScope(nb),
                    parentId: nb.parentId || 'root',
                  });
                  setIsFolderModalOpen(true);
                }
              }}
            >
              <View
                style={[
                  styles.sheetItemIcon,
                  { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                ]}
              >
                <Edit3 size={17} color={palette.accentText} />
              </View>
              <Text style={[styles.sheetItemText, { color: palette.text }]}>
                Klasörü Düzenle
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.dangerBg }]}
              onPress={() => {
                const nb = folderOptionsTarget;
                setFolderOptionsTarget(null);
                if (nb) handleDeleteFolder(nb);
              }}
            >
              <View
                style={[
                  styles.sheetItemIcon,
                  { backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEE2E2' },
                ]}
              >
                <Trash2 size={17} color={palette.danger} />
              </View>
              <Text style={[styles.sheetItemText, { color: palette.danger }]}>Klasörü Sil</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Section Options Sheet */}
      <Modal
        visible={!!sectionOptionsTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setSectionOptionsTarget(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setSectionOptionsTarget(null)}>
          <View
            onStartShouldSetResponder={() => true}
            style={[
              styles.bottomSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHead}>
              <IconTile
                colors={[
                  sectionOptionsTarget?.color || FOLDER_COLORS[0],
                  `${sectionOptionsTarget?.color || FOLDER_COLORS[0]}b3`,
                ]}
                size={40}
                radius={13}
              >
                <Layers size={18} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
                  {sectionOptionsTarget?.title}
                </Text>
                <Text style={[styles.sheetSub, { color: palette.muted }]}>
                  Bölüm seçenekleri
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSectionOptionsTarget(null)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={17} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
              onPress={() => {
                const sec = sectionOptionsTarget;
                setSectionOptionsTarget(null);
                if (sec) {
                  setEditingSection(sec);
                  setSectionForm({ title: sec.title, color: sec.color || FOLDER_COLORS[0] });
                  setIsSectionModalOpen(true);
                }
              }}
            >
              <View
                style={[
                  styles.sheetItemIcon,
                  { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                ]}
              >
                <Edit3 size={17} color={palette.accentText} />
              </View>
              <Text style={[styles.sheetItemText, { color: palette.text }]}>Bölümü Düzenle</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.dangerBg }]}
              onPress={() => {
                const sec = sectionOptionsTarget;
                setSectionOptionsTarget(null);
                if (sec) handleDeleteSection(sec);
              }}
            >
              <View
                style={[
                  styles.sheetItemIcon,
                  { backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEE2E2' },
                ]}
              >
                <Trash2 size={17} color={palette.danger} />
              </View>
              <Text style={[styles.sheetItemText, { color: palette.danger }]}>Bölümü Sil</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Move Note Modal */}
      <Modal
        visible={!!moveTargetNote}
        transparent
        animationType="slide"
        onRequestClose={() => setMoveTargetNote(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalGrip, { backgroundColor: palette.border }]} />
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <IconTile colors={['#3b82f6', '#4f46e5']} size={40} radius={13}>
                <Folder size={19} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>Kişiye / Klasöre Taşı</Text>
                <Text style={[styles.modalSub, { color: palette.muted }]} numberOfLines={1}>
                  {moveTargetNote?.isPassword
                    ? moveTargetNote.accountName || moveTargetNote.title
                    : moveTargetNote?.title || 'İsimsiz Not'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setMoveTargetNote(null)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 20) + 20 },
              ]}
            >
              <Text style={[styles.blockLabel, { color: palette.muted }]}>KİŞİYE AKTAR</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 1, paddingRight: 4 }}
              >
                {familyMembers.map((m) => (
                  <Chip
                    key={m.id}
                    label={m.name}
                    color={m.color || colors.primary}
                    onPress={() => handleAssignToMemberScope(m.id)}
                  />
                ))}
                <Chip
                  label="🏠 Ortak"
                  color={colors.primary}
                  onPress={() => handleAssignToMemberScope('shared')}
                />
              </ScrollView>

              {scopedNotebooks.length === 0 ? (
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: palette.muted }}>
                  Henüz klasör yok
                </Text>
              ) : null}

              {scopedNotebooks.map((nb) => {
                const nbColor = nb.color || '#7C3AED';
                return (
                  <View key={nb.id} style={{ gap: 6, marginTop: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View
                        style={[
                          styles.moveFolderIcon,
                          {
                            backgroundColor: isDark ? `${nbColor}26` : `${nbColor}16`,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12 }}>{nb.icon || '📁'}</Text>
                      </View>
                      <Text style={[styles.blockLabel, { color: palette.muted }]} numberOfLines={1}>
                        {nb.title}
                      </Text>
                    </View>
                    {(nb.sections?.length
                      ? nb.sections
                      : [{ id: 'default', title: 'Genel', color: '#7C3AED', order: 0 }]
                    ).map((sec) => (
                      <TouchableOpacity
                        key={sec.id}
                        activeOpacity={0.8}
                        onPress={() => handleMoveNote(nb.id, sec.id, resolveNotebookScope(nb))}
                        style={[
                          styles.sheetItem,
                          { backgroundColor: palette.surfaceSubtle },
                        ]}
                      >
                        <View
                          style={[
                            styles.sheetItemIcon,
                            {
                              backgroundColor: isDark
                                ? `${sec.color || nbColor}26`
                                : `${sec.color || nbColor}16`,
                            },
                          ]}
                        >
                          <Layers size={15} color={sec.color || nbColor} />
                        </View>
                        <Text style={[styles.sheetItemText, { color: palette.text, flex: 1 }]}>
                          {sec.title}
                        </Text>
                        <ChevronRight size={16} color={palette.muted} />
                      </TouchableOpacity>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Folder Create / Edit Modal */}
      <Modal
        visible={isFolderModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsFolderModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalGrip, { backgroundColor: palette.border }]} />
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <IconTile colors={['#f59e0b', '#ea580c']} size={40} radius={13}>
                <FolderPlus size={19} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {editingFolderId ? 'Klasörü Düzenle' : 'Yeni Klasör'}
                </Text>
                <Text style={[styles.modalSub, { color: palette.muted }]} numberOfLines={1}>
                  {editingFolderId
                    ? 'Klasör bilgilerini güncelle'
                    : 'Notlarını düzenlemek için yeni bir grup'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsFolderModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 20) + 20 },
              ]}
            >
              <TextField
                label="KLASÖR ADI"
                value={folderForm.title}
                onChangeText={(t) => setFolderForm((p) => ({ ...p, title: t }))}
                placeholder="Örn: Ev İşleri, Fikirler, Seyahat..."
                icon={<Folder size={16} color={palette.muted} />}
              />

              <Text style={[styles.blockLabel, { color: palette.muted }]}>ÜST KLASÖR</Text>
              <View style={styles.emojiRow}>
                <TouchableOpacity
                  onPress={() => setFolderForm((p) => ({ ...p, parentId: 'root' }))}
                  style={[
                    styles.colorFilterChip,
                    {
                      backgroundColor:
                        folderForm.parentId === 'root' ? palette.accent : palette.surfaceSubtle,
                      borderColor:
                        folderForm.parentId === 'root' ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.colorFilterText,
                      { color: folderForm.parentId === 'root' ? '#FFFFFF' : palette.text },
                    ]}
                  >
                    🏠 Kök
                  </Text>
                </TouchableOpacity>
                {parentFolderOptions.map((nb) => {
                  const selected = folderForm.parentId === nb.id;
                  return (
                    <TouchableOpacity
                      key={nb.id}
                      onPress={() => setFolderForm((p) => ({ ...p, parentId: nb.id }))}
                      style={[
                        styles.colorFilterChip,
                        {
                          backgroundColor: selected ? palette.accent : palette.surfaceSubtle,
                          borderColor: selected ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.colorFilterText,
                          { color: selected ? '#FFFFFF' : palette.text },
                        ]}
                        numberOfLines={1}
                      >
                        {nb.icon || '📁'} {nb.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.blockLabel, { color: palette.muted }]}>SİMGE</Text>
              <View style={styles.emojiRow}>
                {FOLDER_ICONS.map((ic) => {
                  const selected = folderForm.icon === ic;
                  return (
                    <TouchableOpacity
                      key={ic}
                      onPress={() => setFolderForm((p) => ({ ...p, icon: ic }))}
                      style={[
                        styles.emojiBtn,
                        {
                          backgroundColor: selected ? palette.accentLight : palette.surfaceSubtle,
                          borderColor: selected ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 18 }}>{ic}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.blockLabel, { color: palette.muted }]}>RENK</Text>
              <View style={styles.colorGrid}>
                {FOLDER_COLORS.map((col) => (
                  <TouchableOpacity
                    key={col}
                    onPress={() => setFolderForm((p) => ({ ...p, color: col }))}
                    style={[
                      styles.colorSwatch,
                      {
                        backgroundColor: col,
                        borderWidth: folderForm.color === col ? 3 : 0,
                        borderColor: palette.text,
                      },
                    ]}
                  >
                    {folderForm.color === col ? <Check size={15} color="#FFFFFF" /> : null}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.blockLabel, { color: palette.muted }]}>KLASÖR SAHİBİ</Text>
              <View style={styles.emojiRow}>
                {familyMembers.map((m) => {
                  const selected = folderForm.ownerScope === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => setFolderForm((p) => ({ ...p, ownerScope: m.id }))}
                      style={[
                        styles.colorFilterChip,
                        {
                          backgroundColor: selected ? palette.accent : palette.surfaceSubtle,
                          borderColor: selected ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.colorFilterText,
                          { color: selected ? '#FFFFFF' : palette.text },
                        ]}
                      >
                        {m.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => setFolderForm((p) => ({ ...p, ownerScope: 'shared' }))}
                  style={[
                    styles.colorFilterChip,
                    {
                      backgroundColor:
                        folderForm.ownerScope === 'shared'
                          ? palette.accent
                          : palette.surfaceSubtle,
                      borderColor:
                        folderForm.ownerScope === 'shared' ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.colorFilterText,
                      {
                        color: folderForm.ownerScope === 'shared' ? '#FFFFFF' : palette.text,
                      },
                    ]}
                  >
                    🏠 Ortak
                  </Text>
                </TouchableOpacity>
              </View>

              <AppButton
                title={editingFolderId ? 'Kaydet' : 'Klasör Oluştur'}
                onPress={handleSaveFolder}
                icon={<Check size={18} color="#FFFFFF" />}
                style={{ marginTop: 6 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Section Create / Edit Modal */}
      <Modal
        visible={isSectionModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsSectionModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalGrip, { backgroundColor: palette.border }]} />
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <IconTile colors={['#6366f1', '#4f46e5']} size={40} radius={13}>
                <Layers size={19} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {editingSection ? 'Bölümü Düzenle' : 'Yeni Bölüm'}
                </Text>
                <Text style={[styles.modalSub, { color: palette.muted }]} numberOfLines={1}>
                  {activeFolder ? `${activeFolder.icon || '📁'} ${activeFolder.title}` : 'Klasör bölümü'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsSectionModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 20) + 20 },
              ]}
            >
              <TextField
                label="BÖLÜM ADI"
                value={sectionForm.title}
                onChangeText={(t) => setSectionForm((p) => ({ ...p, title: t }))}
                placeholder="Örn: Yapılacaklar, Tarifler, Belgeler..."
                icon={<Layers size={16} color={palette.muted} />}
              />

              <Text style={[styles.blockLabel, { color: palette.muted }]}>RENK</Text>
              <View style={styles.colorGrid}>
                {FOLDER_COLORS.map((col) => {
                  const selected = sectionForm.color === col;
                  return (
                    <TouchableOpacity
                      key={col}
                      onPress={() => setSectionForm((p) => ({ ...p, color: col }))}
                      style={[
                        styles.colorSwatch,
                        {
                          backgroundColor: col,
                          borderWidth: selected ? 3 : 0,
                          borderColor: palette.text,
                        },
                      ]}
                    >
                      {selected ? <Check size={15} color="#FFFFFF" /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <AppButton
                title="Kaydet"
                onPress={handleSaveSection}
                icon={<Check size={18} color="#FFFFFF" />}
                style={{ marginTop: 6 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* SubSection Create Modal */}
      <Modal
        visible={isSubSectionModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsSubSectionModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalGrip, { backgroundColor: palette.border }]} />
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <IconTile colors={['#8b5cf6', '#6d28d9']} size={40} radius={13}>
                <FolderOpen size={19} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>Yeni Alt Bölüm</Text>
                <Text style={[styles.modalSub, { color: palette.muted }]} numberOfLines={1}>
                  {activeSection?.title
                    ? `${activeSection.title} bölümüne eklenir`
                    : 'Bölüm altında yeni bir grup'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsSubSectionModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 20) + 20 },
              ]}
            >
              <TextField
                label="ALT BÖLÜM ADI"
                value={subSectionForm.title}
                onChangeText={(t) => setSubSectionForm((p) => ({ ...p, title: t }))}
                placeholder="Örn: Yazlık Planı, Garanti Belgeleri..."
                icon={<FolderOpen size={16} color={palette.muted} />}
              />

              <Text style={[styles.blockLabel, { color: palette.muted }]}>SİMGE</Text>
              <View style={styles.emojiRow}>
                {FOLDER_ICONS.map((ic) => {
                  const selected = subSectionForm.icon === ic;
                  return (
                    <TouchableOpacity
                      key={ic}
                      onPress={() => setSubSectionForm((p) => ({ ...p, icon: ic }))}
                      style={[
                        styles.emojiBtn,
                        {
                          backgroundColor: selected ? palette.accentLight : palette.surfaceSubtle,
                          borderColor: selected ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 18 }}>{ic}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.blockLabel, { color: palette.muted }]}>RENK</Text>
              <View style={styles.colorGrid}>
                {FOLDER_COLORS.map((col) => {
                  const selected = subSectionForm.color === col;
                  return (
                    <TouchableOpacity
                      key={col}
                      onPress={() => setSubSectionForm((p) => ({ ...p, color: col }))}
                      style={[
                        styles.colorSwatch,
                        {
                          backgroundColor: col,
                          borderWidth: selected ? 3 : 0,
                          borderColor: palette.text,
                        },
                      ]}
                    >
                      {selected ? <Check size={15} color="#FFFFFF" /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <AppButton
                title="Oluştur"
                onPress={handleSaveSubSection}
                icon={<Check size={18} color="#FFFFFF" />}
                style={{ marginTop: 6 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Password Add / Edit Modal */}
      <Modal
        visible={isPasswordModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsPasswordModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalGrip, { backgroundColor: palette.border }]} />
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <IconTile colors={['#4338ca', '#7c3aed']} size={40} radius={13}>
                <ShieldCheck size={19} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {editingPasswordId ? 'Şifreyi Düzenle' : 'Yeni Şifre Kaydı'}
                </Text>
                <Text style={[styles.modalSub, { color: palette.muted }]} numberOfLines={1}>
                  {editingPasswordId
                    ? 'Hesap bilgilerini güncelle'
                    : 'Güvenli kasanıza yeni bir hesap ekleyin'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsPasswordModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 20) + 20 },
              ]}
            >
              {!editingPasswordId ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 1, paddingRight: 4 }}
                >
                  {passwordTemplates.map((tpl) => (
                    <Chip
                      key={tpl.id}
                      label={tpl.label}
                      color={palette.indigo}
                      onPress={() =>
                        setPasswordForm((p) => ({
                          ...p,
                          accountName: tpl.name,
                          category: tpl.cat,
                        }))
                      }
                    />
                  ))}
                </ScrollView>
              ) : null}

              <TextField
                label="HESAP / PLATFORM"
                value={passwordForm.accountName}
                onChangeText={(t) => setPasswordForm((p) => ({ ...p, accountName: t }))}
                placeholder="Örn: Ev Wi-Fi, Netflix, Ziraat Bankası..."
                icon={<Globe size={16} color={palette.indigo} />}
              />

              <TextField
                label="KULLANICI ADI / E-POSTA"
                value={passwordForm.username}
                onChangeText={(t) => setPasswordForm((p) => ({ ...p, username: t }))}
                placeholder="ornek@email.com veya kullanıcı adı"
                autoCapitalize="none"
                icon={<Users size={16} color={palette.muted} />}
              />

              <View style={{ gap: 7 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Text style={[styles.blockLabel, { color: palette.muted, marginLeft: 2 }]}>
                    ŞİFRE
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      generateStrongPassword();
                      setShowModalPassword(true);
                    }}
                    style={[styles.generateChip, { backgroundColor: `${palette.indigo}18` }]}
                  >
                    <Dices size={13} color={palette.indigo} />
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: palette.indigo }}>
                      Güçlü Şifre Üret
                    </Text>
                  </TouchableOpacity>
                </View>

                <TextField
                  value={passwordForm.password}
                  onChangeText={(t) => setPasswordForm((p) => ({ ...p, password: t }))}
                  placeholder="Şifrenizi yazın veya üretin"
                  autoCapitalize="none"
                  secureTextEntry={!showModalPassword}
                  icon={<Lock size={16} color={palette.indigo} />}
                  right={
                    <TouchableOpacity
                      onPress={() => setShowModalPassword((v) => !v)}
                      hitSlop={8}
                      accessibilityLabel={showModalPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    >
                      {showModalPassword ? (
                        <EyeOff size={17} color={palette.muted} />
                      ) : (
                        <Eye size={17} color={palette.muted} />
                      )}
                    </TouchableOpacity>
                  }
                />
              </View>

              {passwordForm.password.length > 0
                ? (() => {
                    const st = getPasswordStrength(passwordForm.password);
                    return (
                      <View style={styles.strengthRow}>
                        <View style={{ flex: 1 }}>
                          <ProgressBar
                            value={Math.round(st.ratio * 100)}
                            color={st.color}
                            height={7}
                          />
                        </View>
                        <Text style={[styles.strengthLabel, { color: st.color }]}>
                          {st.label}
                        </Text>
                      </View>
                    );
                  })()
                : null}

              <Text style={[styles.blockLabel, { color: palette.muted }]}>KATEGORİ</Text>
              <View style={styles.emojiRow}>
                {['Sosyal Medya', 'Banka', 'E-posta', 'Wi-Fi', 'Alışveriş', 'İş', 'Diğer'].map(
                  (cat) => {
                    const active = passwordForm.category === cat;
                    const catTheme = getPasswordCategoryTheme(cat, isDark);
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setPasswordForm((p) => ({ ...p, category: cat }))}
                        style={[
                          styles.colorFilterChip,
                          {
                            backgroundColor: active ? catTheme.primary : palette.surfaceSubtle,
                            borderColor: active ? catTheme.primary : palette.border,
                          },
                        ]}
                      >
                        {renderVaultCategoryIcon(
                          catTheme.icon,
                          active ? '#FFFFFF' : catTheme.primary,
                          13
                        )}
                        <Text
                          style={[
                            styles.colorFilterText,
                            { color: active ? '#FFFFFF' : palette.text },
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                )}
              </View>

              <Text style={[styles.blockLabel, { color: palette.muted }]}>
                NOT (İSTEĞE BAĞLI)
              </Text>
              <TextInput
                value={passwordForm.notes}
                onChangeText={(t) => setPasswordForm((p) => ({ ...p, notes: t }))}
                placeholder="Ek bilgi veya kurtarma kodu..."
                placeholderTextColor={palette.subtle}
                multiline
                textAlignVertical="top"
                style={[
                  styles.textArea,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                    color: palette.text,
                  },
                ]}
              />

              <AppButton
                title={editingPasswordId ? 'Şifreyi Güncelle' : 'Kasaya Kaydet'}
                onPress={handleSavePassword}
                icon={<Check size={18} color="#FFFFFF" />}
                style={{ marginTop: 6 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Password Templates Modal */}
      <Modal
        visible={isEditTemplatesOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsEditTemplatesOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalGrip, { backgroundColor: palette.border }]} />
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <IconTile colors={['#0ea5e9', '#4f46e5']} size={40} radius={13}>
                <Edit3 size={19} color="#FFFFFF" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>Hızlı Şablonlar</Text>
                <Text style={[styles.modalSub, { color: palette.muted }]} numberOfLines={1}>
                  Şifre eklerken kullanılan kısayollar
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsEditTemplatesOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 20) + 20 },
              ]}
            >
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={newTplEmoji}
                  onChangeText={setNewTplEmoji}
                  style={[
                    styles.emojiInput,
                    {
                      backgroundColor: palette.inputBg,
                      borderColor: palette.inputBorder,
                      color: palette.text,
                    },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <TextField
                    value={newTplName}
                    onChangeText={setNewTplName}
                    placeholder="Yeni şablon adı..."
                    containerStyle={{ marginBottom: 0 }}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => {
                    if (!newTplName.trim()) return;
                    const updated = [
                      ...passwordTemplates,
                      {
                        id: Date.now().toString(),
                        label: `${newTplEmoji.trim() || '🔑'} ${newTplName.trim()}`,
                        name: newTplName.trim(),
                        cat: 'Diğer',
                      },
                    ];
                    savePasswordTemplates(updated);
                    setNewTplName('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Şablon ekle"
                  style={[
                    styles.tplAddBtn,
                    {
                      backgroundColor: palette.indigo,
                      shadowColor: palette.indigo,
                    },
                  ]}
                >
                  <Plus size={20} color="#FFFFFF" strokeWidth={2.6} />
                </TouchableOpacity>
              </View>

              {passwordTemplates.map((t) => (
                <View
                  key={t.id}
                  style={[
                    styles.sheetItem,
                    { backgroundColor: palette.surfaceSubtle },
                  ]}
                >
                  <View
                    style={[
                      styles.sheetItemIcon,
                      { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                    ]}
                  >
                    <Key size={15} color={palette.indigo} />
                  </View>
                  <Text style={[styles.sheetItemText, { color: palette.text, flex: 1 }]}>
                    {t.label}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      savePasswordTemplates(passwordTemplates.filter((x) => x.id !== t.id))
                    }
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.label} şablonunu sil`}
                    style={[
                      styles.tplDeleteBtn,
                      { backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEE2E2' },
                    ]}
                  >
                    <Trash2 size={15} color={palette.danger} />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                onPress={() => savePasswordTemplates(DEFAULT_PASSWORD_TEMPLATES)}
                style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
              >
                <View
                  style={[
                    styles.sheetItemIcon,
                    { backgroundColor: isDark ? 'rgba(148,163,184,0.18)' : '#F1F5F9' },
                  ]}
                >
                  <RotateCcw size={15} color={palette.muted} />
                </View>
                <Text style={[styles.sheetItemText, { color: palette.muted }]}>
                  Varsayılana Sıfırla
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {renderColorPickerModal()}
      {renderImageViewerModal()}
    </View>
  );
}


const styles = StyleSheet.create({
  safe: { flex: 1 },
  bgBlob: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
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
  loaderText: { fontSize: 13, fontWeight: '600' },

  // ── Hero Summary ───────────────────────────────────────────────
  heroCard: {
    borderRadius: 24,
    padding: 16,
    overflow: 'hidden',
  },
  heroDecorA: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.10)',
    top: -58,
    right: -34,
  },
  heroDecorB: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.07)',
    bottom: -46,
    left: -24,
  },
  heroIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroKicker: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
  },
  heroPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 6,
    marginTop: 14,
  },
  heroStat: { flex: 1, alignItems: 'center', gap: 1 },
  heroStatValue: { color: '#FFFFFF', fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  heroStatLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 10.5, fontWeight: '600' },
  heroStatDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.2)' },

  // ── Section headers ────────────────────────────────────────────
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  blockHeadIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  blockCount: {
    minWidth: 22,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 7,
    alignItems: 'center',
  },
  blockCountText: { fontSize: 10.5, fontWeight: '800' },
  blockHint: { flex: 1, fontSize: 10.5, fontWeight: '600', textAlign: 'right' },

  // ── Section / Subsection chips in folder view ──────────────────
  sectionStrip: { paddingHorizontal: 16, gap: 8, paddingVertical: 2 },
  sectionTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  sectionTabDot: { width: 7, height: 7, borderRadius: 3.5 },
  sectionTabText: { fontSize: 12, fontWeight: '700' },
  sectionTabCount: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 7,
    alignItems: 'center',
  },
  sectionAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subSecChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  subSecText: { fontSize: 11, fontWeight: '700' },
  subAddHint: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subAddHintText: { fontSize: 11, fontWeight: '600' },

  // ── Main scroll ────────────────────────────────────────────────
  mainScroll: { paddingHorizontal: 16, paddingTop: 4, gap: 14 },

  // ── Pinned rail ────────────────────────────────────────────────
  pinnedCard: {
    width: 175,
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 6,
    overflow: 'hidden',
  },
  pinnedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pinnedIcon: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pinnedTagText: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.4 },
  pinnedTitle: { fontSize: 14, fontWeight: '800' },
  pinnedPreview: { fontSize: 12, lineHeight: 17 },
  pinnedFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  pinnedDate: { fontSize: 10, fontWeight: '600' },

  // ── Color filter strip ─────────────────────────────────────────
  filterDotStrip: { gap: 8, paddingVertical: 2, alignItems: 'center', paddingRight: 4 },
  colorFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  colorFilterText: { fontSize: 12, fontWeight: '700' },
  colorFilterDotBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterDotCircle: { width: 16, height: 16, borderRadius: 8 },

  // ── Notes grid / list / compact ────────────────────────────────
  notesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  notesColumn: { gap: 10 },

  noteCardGrid: {
    width: '48.46%',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteTopBar: { height: 4, width: '100%' },
  noteGridBody: { padding: 12, gap: 8, flex: 1 },
  noteGridHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  noteIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBadge: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteMoreBtn: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteTitle: { fontSize: 14, fontWeight: '800' },
  noteThumbWrap: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
  },
  noteGridThumb: { height: 86 },
  noteThumb: { width: '100%', height: '100%', resizeMode: 'cover' },
  noteThumbZoom: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notePreview: { fontSize: 12, lineHeight: 17 },
  noteGridFooter: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 7,
    maxWidth: 110,
  },
  miniPillText: { fontSize: 10, fontWeight: '700' },
  noteDate: { fontSize: 10, fontWeight: '600' },

  noteCardList: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingLeft: 15,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteStripe: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  noteColorDot: { width: 8, height: 8, borderRadius: 4 },
  noteListThumbWrap: {
    width: 62,
    height: 62,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
  },

  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  noteRowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  noteRowThumb: { width: '100%', height: '100%' },
  noteRowTitle: { fontSize: 13.5, fontWeight: '800' },
  noteRowPreview: { fontSize: 11.5, fontWeight: '500', marginTop: 1 },
  noteRowMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },

  // ── Folders grid ───────────────────────────────────────────────
  folderCard: {
    width: '48.46%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    overflow: 'hidden',
  },
  folderTopBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  folderCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  folderIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderMoreBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderTitle: { fontSize: 15, fontWeight: '800' },
  folderBadges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  folderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  folderBadgeText: { fontSize: 10, fontWeight: '800' },
  addFolderCard: {
    width: '48.46%',
    minHeight: 142,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addFolderIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  addFolderLabel: { fontSize: 13, fontWeight: '800' },
  addFolderSub: { fontSize: 11, fontWeight: '500' },

  // ── Password vault ─────────────────────────────────────────────
  vaultHero: {
    borderRadius: 24,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
  },
  vaultHeroGlowA: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255,255,255,0.10)',
    top: -62,
    right: -42,
  },
  vaultHeroGlowB: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255,255,255,0.06)',
    bottom: -52,
    left: -32,
  },
  vaultHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vaultHeroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  vaultHeroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  vaultHeroAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  vaultHeroAddText: { color: '#4338CA', fontSize: 12, fontWeight: '800' },
  vaultHeroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vaultHeroNumber: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 34,
  },
  vaultHeroCount: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  vaultHeroSub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  vaultHeroShieldCircle: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultInlineSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 42,
  },
  vaultInlineSearchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  vaultCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden', position: 'relative' },
  vaultAccentStripe: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  vaultCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingRight: 12,
    paddingLeft: 14,
    gap: 10,
  },
  vaultIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultTitle: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  vaultSub: { fontSize: 12, fontWeight: '500' },
  vaultQuickCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  vaultQuickCopyText: { fontSize: 11.5, fontWeight: '800' },
  vaultChevron: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultDrawer: { borderTopWidth: 1, padding: 13, gap: 10 },
  vaultFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  vaultFieldLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  vaultFieldValue: { fontSize: 13.5, fontWeight: '700', marginTop: 2 },
  strengthBadge: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 6 },
  strengthBadgeText: { fontSize: 10, fontWeight: '800' },
  vaultNoteBox: { borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9 },
  vaultNoteText: { fontSize: 12, lineHeight: 17 },
  vaultActionsRow: { flexDirection: 'row', gap: 8 },
  vaultActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  vaultActionText: { fontSize: 12, fontWeight: '700' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 10,
  },
  copyBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  eyeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  strengthLabel: { fontSize: 11, fontWeight: '800', width: 48, textAlign: 'right' },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 86,
    fontSize: 14,
    fontWeight: '600',
  },

  // ── Editor ─────────────────────────────────────────────────────
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 7,
  },
  editorHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorHeaderTitle: { fontSize: 15.5, fontWeight: '800', letterSpacing: -0.2 },
  saveBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    marginTop: 3,
  },
  saveDot: { width: 5.5, height: 5.5, borderRadius: 3 },
  saveBadgeText: { fontSize: 10.5, fontWeight: '700' },
  colorPreviewDot: { width: 18, height: 18, borderRadius: 9 },
  fmtStripWrap: { borderBottomWidth: 1, paddingVertical: 8, gap: 8, paddingHorizontal: 16 },
  fmtStrip: { gap: 7, alignItems: 'center', paddingRight: 4 },
  fmtChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
  },
  fmtChipText: { fontSize: 12, fontWeight: '700' },
  checkDrawer: { borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  checkDrawerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  checkDrawerText: { fontSize: 13, fontWeight: '600', flex: 1 },
  editorScroll: { paddingHorizontal: 14, paddingTop: 10, flexGrow: 1 },
  paperSheet: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 560,
  },
  paperTopBar: { height: 4, width: '100%' },
  paperMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  paperMetaDot: { width: 7, height: 7, borderRadius: 3.5 },
  paperMetaText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  editorTitleInput: {
    fontSize: 23,
    fontWeight: '800',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 8,
    letterSpacing: -0.4,
  },
  editorImageBox: {
    marginHorizontal: 18,
    marginBottom: 10,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  editorImage: { width: '100%', height: 210, resizeMode: 'cover' },
  zoomBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  zoomBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  removeImageBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(225,29,72,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linksRow: { paddingHorizontal: 18, gap: 8, marginBottom: 8 },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: 220,
  },
  linkChipText: { fontSize: 11, fontWeight: '700' },
  editorContentInput: {
    minHeight: 500,
    paddingHorizontal: 18,
    paddingBottom: 24,
    fontSize: 15.5,
    fontWeight: '500',
    includeFontPadding: false,
  },

  // ── Bottom sheets ──────────────────────────────────────────────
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
    gap: 9,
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
    marginBottom: 2,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800' },
  sheetSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 15,
  },
  sheetItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetItemText: { fontSize: 14, fontWeight: '700' },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Color picker ───────────────────────────────────────────────
  colorPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  colorPickerItem: { width: 62, alignItems: 'center', gap: 6 },
  colorPickerLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  colorSwatch: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    paddingVertical: 6,
  },

  // ── Full size modals ───────────────────────────────────────────
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  modalGrip: {
    width: 42,
    height: 4.5,
    borderRadius: 99,
    alignSelf: 'center',
    marginTop: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  modalSub: { fontSize: 12.5, fontWeight: '500', marginTop: 2 },
  modalBody: { padding: 20, gap: 12 },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  emojiBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiInput: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 20,
  },
  moveFolderIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tplAddBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  tplDeleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Image viewer ───────────────────────────────────────────────
  imageModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageModalClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: { width: '94%', height: '80%' },
  imageModalHint: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  imageModalHintText: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, fontWeight: '600' },
});
