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
  LayoutList,
  Link as LinkIcon,
  List,
  Lock,
  Mail,
  Maximize2,
  Minus,
  MoreHorizontal,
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
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line as SvgLine, Pattern, Rect } from 'react-native-svg';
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
  const isDark = useColorScheme() === 'dark';
  const { familyId, familyMembers, loading: authLoading } = useAuth();

  const palette = useMemo(
    () => ({
      bg: isDark ? '#090B12' : '#F4F5F9',
      surface: isDark ? '#131624' : '#FFFFFF',
      surfaceSubtle: isDark ? '#1B1F33' : '#F1F5F9',
      border: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
      text: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#64748B',
      subtle: isDark ? '#64748B' : '#94A3B8',
      accent: '#6D28D9',
      accentLight: isDark ? 'rgba(109, 40, 217, 0.24)' : '#EDE9FE',
      accentText: isDark ? '#C4B5FD' : '#6D28D9',
      indigo: '#4F46E5',
      pink: '#EC4899',
      emerald: '#10B981',
      emeraldBg: isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
      amber: '#F59E0B',
      amberBg: isDark ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7',
      danger: '#E11D48',
      dangerBg: isDark ? 'rgba(225, 29, 72, 0.18)' : '#FFE4E6',
    }),
    [isDark]
  );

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
      Alert.alert('Hata', 'Not oluşturulamadı.');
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
      Alert.alert('Hata', 'Not kişisi güncellenemedi.');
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
      Alert.alert('Hata', 'Not kopyalanamadı.');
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
      Alert.alert('Hata', 'Sabitleme güncellenemedi.');
    }
  };

  const handleDeleteNote = (noteId: string) => {
    Alert.alert('Notu Sil', 'Bu not kalıcı olarak silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteNoteFromSection(noteId);
            setNoteOptionsTarget(null);
            if (activeNoteId === noteId) {
              setActiveNoteId(null);
              setScreen(returnScreen);
            }
          } catch {
            Alert.alert('Hata', 'Not silinemedi.');
          }
        },
      },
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
        Alert.alert('İzin Gerekli', 'Fotoğraf eklemek için galeri izni gerekiyor.');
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
      Alert.alert('Hata', 'Fotoğraf seçilemedi.');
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
      Alert.alert('Eksik Bilgi', 'Lütfen klasör adı girin.');
      return;
    }
    const targetScope = folderForm.ownerScope || selectedMemberId;
    const isSharedScope = targetScope === 'shared';
    try {
      if (editingFolderId) {
        await updateNotebook(editingFolderId, {
          title: folderForm.title.trim(),
          icon: folderForm.icon.trim() || '📁',
          color: folderForm.color,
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
          memberId: isSharedScope ? undefined : targetScope,
          isShared: isSharedScope,
          sections: [{ id: 'default', title: 'Genel', color: folderForm.color, order: 0 }],
        });
      }
      setIsFolderModalOpen(false);
      setEditingFolderId(null);
      setFolderForm({ title: '', icon: '📁', color: FOLDER_COLORS[0], ownerScope: selectedMemberId });
    } catch {
      Alert.alert('Hata', 'Klasör kaydedilemedi.');
    }
  };

  const handleDeleteFolder = (nb: Notebook) => {
    Alert.alert('Klasörü Sil', `"${nb.title}" klasörü ve içindeki tüm notlar silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteNotebook(nb.id);
            setFolderOptionsTarget(null);
            if (activeFolderId === nb.id) {
              setActiveFolderId(null);
              setScreen('home');
            }
          } catch {
            Alert.alert('Hata', 'Klasör silinemedi.');
          }
        },
      },
    ]);
  };

  const handleSaveSection = async () => {
    if (!activeFolder || !sectionForm.title.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen bölüm adı girin.');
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
      Alert.alert('Hata', 'Bölüm kaydedilemedi.');
    }
  };

  const handleDeleteSection = (sec: NotebookSection) => {
    if (!activeFolder) return;
    const realSections = activeFolder.sections || [];
    if (realSections.length <= 1) {
      Alert.alert('Uyarı', 'Klasördeki tek kalan bölümü silemezsiniz.');
      return;
    }
    Alert.alert('Bölümü Sil', `"${sec.title}" bölümü silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            const updated = realSections.filter((s) => s.id !== sec.id);
            await updateNotebook(activeFolder.id, { ...activeFolder, sections: updated });
            if (activeSectionId === sec.id) {
              setActiveSectionId(updated[0]?.id || 'default');
              setActiveSubSectionId(null);
            }
            setSectionOptionsTarget(null);
          } catch {
            Alert.alert('Hata', 'Bölüm silinemedi.');
          }
        },
      },
    ]);
  };

  const handleSaveSubSection = async () => {
    if (!activeFolder || !activeSection || !subSectionForm.title.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen alt bölüm adı girin.');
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
      Alert.alert('Hata', 'Alt bölüm kaydedilemedi.');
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
      Alert.alert('Eksik Bilgi', 'Lütfen hesap adı ve şifreyi girin.');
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
      Alert.alert('Hata', 'Şifre kaydedilemedi.');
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
      Alert.alert('Hata', 'Kopyalanamadı.');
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
      Alert.alert('Hata', 'Taşıma işlemi başarısız oldu.');
    }
  };

  const handleAssignToMemberScope = async (targetScope: string) => {
    if (!moveTargetNote || !familyId) return;
    try {
      const targetNbId = await ensureScopedNotebook(targetScope);
      if (!targetNbId) return;
      await handleMoveNote(targetNbId, moveTargetNote.sectionId || 'default', targetScope);
    } catch {
      Alert.alert('Hata', 'Kişiye aktarılamadı.');
    }
  };

  // Renderers
  const renderNoteCard = (note: Note, origin: 'home' | 'folder') => {
    const nc = getNoteColor(note.color);
    const preview = getPreview(note);
    const checks = countCheckboxes(note.content?.[0]?.data || '');
    const folderLabel = origin === 'home' ? getFolderTitle(note.notebookId) : null;
    const isGrid = viewDensity === 'grid';

    return (
      <TouchableOpacity
        key={note.id}
        activeOpacity={0.84}
        onPress={() => handleOpenNote(note, origin)}
        onLongPress={() => setNoteOptionsTarget(note)}
        style={[
          styles.noteCard,
          isGrid ? styles.noteCardGrid : styles.noteCardFull,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={[styles.noteStripe, { backgroundColor: nc.bg }]} />

        <View style={styles.noteCardTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <View style={[styles.noteColorDot, { backgroundColor: nc.bg }]} />
            <Text style={[styles.noteTitle, { color: palette.text }]} numberOfLines={isGrid ? 2 : 1}>
              {note.title || 'İsimsiz Not'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {note.pinned ? <Pin size={13} color={nc.bg} /> : null}
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                setNoteOptionsTarget(note);
              }}
              hitSlop={8}
            >
              <MoreHorizontal size={16} color={palette.subtle} />
            </TouchableOpacity>
          </View>
        </View>

        {note.imageUrl && viewDensity !== 'compact' ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setFullScreenImageUri(note.imageUrl || null)}
            style={[
              styles.noteThumbWrap,
              { height: isGrid ? 105 : 165, borderColor: palette.border },
            ]}
          >
            <Image source={{ uri: note.imageUrl }} style={styles.noteThumb} />
          </TouchableOpacity>
        ) : null}

        {preview && viewDensity !== 'compact' ? (
          <Text
            style={[styles.notePreview, { color: palette.muted }]}
            numberOfLines={isGrid ? 3 : 2}
          >
            {preview}
          </Text>
        ) : null}

        <View style={styles.noteFooter}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            {folderLabel ? (
              <View style={[styles.miniPill, { backgroundColor: palette.surfaceSubtle }]}>
                <Text style={[styles.miniPillText, { color: palette.muted }]} numberOfLines={1}>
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
          </View>

          <Text style={[styles.noteDate, { color: palette.subtle }]}>
            {formatShortDate(note.updatedAt || note.createdAt)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderPasswordCard = (note: Note) => {
    const theme = getPasswordCategoryTheme(note.passwordCategory, isDark);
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
            borderColor: expanded ? theme.primary : palette.border,
          },
        ]}
      >
        <View style={[styles.vaultAccentStripe, { backgroundColor: theme.primary }]} />

        {/* Sleek Collapsed Front Row with 1-Tap Instant Copy */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setExpandedPasswordId(expanded ? null : note.id)}
          onLongPress={() => setNoteOptionsTarget(note)}
          style={styles.vaultCardHeader}
        >
          <View style={[styles.vaultIconBox, { backgroundColor: theme.soft }]}>
            {renderVaultCategoryIcon(theme.icon, theme.primary, 19)}
          </View>

          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.vaultTitle, { color: palette.text }]} numberOfLines={1}>
                {note.accountName || note.title}
              </Text>
              {note.passwordCategory ? (
                <View style={[styles.miniPill, { backgroundColor: theme.soft }]}>
                  <Text style={[styles.miniPillText, { color: theme.primary }]}>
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
            style={[
              styles.vaultQuickCopyBtn,
              {
                backgroundColor: copiedPwd ? palette.emerald : theme.soft,
              },
            ]}
          >
            {copiedPwd ? (
              <CheckCheck size={14} color="#FFFFFF" />
            ) : (
              <Copy size={14} color={theme.primary} />
            )}
            <Text
              style={[
                styles.vaultQuickCopyText,
                { color: copiedPwd ? '#FFFFFF' : theme.primary },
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
                <View style={{ flex: 1 }}>
                  <Text style={[styles.vaultFieldLabel, { color: palette.subtle }]}>
                    Kullanıcı Adı / E-posta
                  </Text>
                  <Text style={[styles.vaultFieldValue, { color: palette.text }]} numberOfLines={1}>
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
                  <Text style={styles.copyBtnText}>{copiedUsr ? 'Kopyalandı' : 'Kopyala'}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={[styles.vaultFieldRow, { backgroundColor: palette.surfaceSubtle }]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.vaultFieldLabel, { color: palette.subtle }]}>Şifre</Text>
                  {strength.label ? (
                    <View
                      style={[
                        styles.strengthBadge,
                        { backgroundColor: `${strength.color}20` },
                      ]}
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
                  { backgroundColor: copiedPwd ? palette.emerald : theme.primary },
                ]}
              >
                {copiedPwd ? (
                  <CheckCheck size={14} color="#FFFFFF" />
                ) : (
                  <Copy size={14} color="#FFFFFF" />
                )}
                <Text style={styles.copyBtnText}>{copiedPwd ? 'Kopyalandı' : 'Kopyala'}</Text>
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
        <ActivityIndicator size="large" color={palette.accent} />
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
            style={[styles.iconBtn, { backgroundColor: palette.surfaceSubtle, borderColor: palette.border }]}
          >
            <ArrowLeft size={19} color={palette.text} />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <View
              style={[
                styles.saveBadge,
                {
                  backgroundColor:
                    saveStatus === 'saving'
                      ? palette.amberBg
                      : saveStatus === 'saved'
                      ? palette.emeraldBg
                      : palette.surfaceSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.saveBadgeText,
                  {
                    color:
                      saveStatus === 'saving'
                        ? palette.amber
                        : saveStatus === 'saved'
                        ? palette.emerald
                        : palette.muted,
                  },
                ]}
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
            style={[styles.iconBtn, { backgroundColor: palette.surfaceSubtle, borderColor: palette.border }]}
          >
            <View style={[styles.colorPreviewDot, { backgroundColor: nc.bg }]} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePickImage}
            style={[styles.iconBtn, { backgroundColor: palette.surfaceSubtle, borderColor: palette.border }]}
          >
            <ImageIcon size={18} color={palette.text} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleTogglePin(activeNote)}
            style={[
              styles.iconBtn,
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
            style={[styles.iconBtn, { backgroundColor: palette.dangerBg, borderColor: 'transparent' }]}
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
                paddingVertical: 7,
              }}
            >
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 6, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: palette.muted, marginRight: 2 }}>
                  Kişi:
                </Text>
                {familyMembers.map((m) => {
                  const active = noteOwnerScope === m.id;
                  const chipColor = m.color || palette.accent;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => handleAssignEditorNoteScope(m.id)}
                      activeOpacity={0.8}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 99,
                        backgroundColor: active ? chipColor : palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? chipColor : palette.border,
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#FFFFFF' : palette.text }}>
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
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 99,
                    backgroundColor: noteOwnerScope === 'shared' ? palette.accent : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: noteOwnerScope === 'shared' ? palette.accent : palette.border,
                  }}
                >
                  <Users size={11} color={noteOwnerScope === 'shared' ? '#FFFFFF' : palette.muted} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: noteOwnerScope === 'shared' ? '#FFFFFF' : palette.text }}>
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
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.fmtStrip}
          >
            {[
              { id: 'plain' as PaperStyle, label: 'Düz' },
              { id: 'lined' as PaperStyle, label: 'Çizgili' },
              { id: 'grid' as PaperStyle, label: 'Kareli' },
              { id: 'dots' as PaperStyle, label: 'Noktalı' },
            ].map((p) => {
              const active = paperStyle === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => setPaperStyle(p.id)}
                  style={[
                    styles.fmtChip,
                    {
                      backgroundColor: active ? palette.accent : palette.surfaceSubtle,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.fmtChipText, { color: active ? '#FFFFFF' : palette.muted }]}
                  >
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <View style={[styles.fmtDivider, { backgroundColor: palette.border }]} />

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
                    backgroundColor: checklistDrawerOpen
                      ? palette.emerald
                      : palette.emeraldBg,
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
            contentContainerStyle={styles.editorScroll}
          >
            <View style={{ minHeight: 620, position: 'relative' }}>
              <PaperBackgroundOverlay type={paperStyle} isDark={isDark} />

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

                  <TouchableOpacity onPress={handleRemoveImage} style={styles.removeImageBtn}>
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
                        { backgroundColor: palette.accentLight, borderColor: palette.accent },
                      ]}
                    >
                      <LinkIcon size={12} color={palette.accentText} />
                      <Text
                        style={[styles.linkChipText, { color: palette.accentText }]}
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
    return (
      <Modal
        visible={!!colorPickerTargetId}
        transparent
        animationType="fade"
        onRequestClose={() => setColorPickerTargetId(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setColorPickerTargetId(null)}>
          <View
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Not Rengi Seçin</Text>
            <View style={styles.colorGrid}>
              {NOTE_COLORS.map((c) => {
                const targetNote = notes.find((n) => n.id === colorPickerTargetId);
                const selected = (targetNote?.color || noteForm.color) === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => handleChangeNoteColor(c.id)}
                    style={[
                      styles.colorSwatch,
                      {
                        backgroundColor: c.bg,
                        borderWidth: selected ? 3 : 0,
                        borderColor: palette.text,
                      },
                    ]}
                  >
                    {selected ? <Check size={16} color="#FFFFFF" /> : null}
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
            style={styles.imageModalClose}
          >
            <X size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {fullScreenImageUri ? (
            <Image
              source={{ uri: fullScreenImageUri }}
              style={styles.fullImage}
              resizeMode="contain"
            />
          ) : null}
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (isFolderView) {
              setScreen('home');
              setActiveFolderId(null);
              setActiveSubSectionId(null);
            } else {
              router.back();
            }
          }}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <ArrowLeft size={20} color={palette.text} />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {isFolderView
              ? `${activeFolder.icon || '📁'} ${activeFolder.title}`
              : 'Notlar & Kasa'}
          </Text>
          <Text style={[styles.headerSub, { color: palette.muted }]} numberOfLines={1}>
            {isFolderView
              ? `${activeScopeLabel} • ${folderSectionNotes.length} kayıt • ${activeSection?.title || 'Genel'}`
              : `${activeScopeLabel} • ${regularNotes.length} not • ${scopedNotebooks.length} klasör • ${passwordNotes.length} şifre`}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => {
            setViewDensity((prev) =>
              prev === 'grid' ? 'list' : prev === 'list' ? 'compact' : 'grid'
            );
          }}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {viewDensity === 'grid' ? (
            <LayoutList size={18} color={palette.text} />
          ) : viewDensity === 'list' ? (
            <List size={18} color={palette.text} />
          ) : (
            <Grid size={18} color={palette.text} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setSearchTerm('');
          }}
          style={[
            styles.iconBtn,
            {
              backgroundColor: searchOpen ? palette.accentLight : palette.surface,
              borderColor: searchOpen ? palette.accent : palette.border,
            },
          ]}
        >
          {searchOpen ? (
            <X size={18} color={palette.accentText} />
          ) : (
            <Search size={18} color={palette.text} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            if (isFolderView && activeSectionId === 'passwords-tab') {
              openAddPasswordModal();
            } else if (!isFolderView && homeTab === 'vault') {
              openAddPasswordModal();
            } else if (!isFolderView && homeTab === 'folders') {
              setEditingFolderId(null);
              setFolderForm({
                title: '',
                icon: '📁',
                color: FOLDER_COLORS[0],
                ownerScope: selectedMemberId,
              });
              setIsFolderModalOpen(true);
            } else {
              handleQuickCreateNote(isFolderView ? 'folder' : 'home');
            }
          }}
          activeOpacity={0.85}
          style={[
            styles.addBtn,
            {
              backgroundColor:
                (isFolderView && activeSectionId === 'passwords-tab') ||
                (!isFolderView && homeTab === 'vault')
                  ? palette.indigo
                  : palette.accent,
            },
          ]}
        >
          <Plus size={17} color="#FFFFFF" />
          <Text style={styles.addBtnText}>
            {(isFolderView && activeSectionId === 'passwords-tab') ||
            (!isFolderView && homeTab === 'vault')
              ? 'Şifre'
              : !isFolderView && homeTab === 'folders'
              ? 'Klasör'
              : 'Not'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Expandable Search Bar */}
      {searchOpen ? (
        <View style={styles.searchWrap}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Search size={16} color={palette.muted} />
            <TextInput
              value={searchTerm}
              onChangeText={setSearchTerm}
              placeholder="Başlık, içerik, kullanıcı adı ara..."
              placeholderTextColor={palette.subtle}
              autoFocus
              style={[styles.searchInput, { color: palette.text }]}
            />
            {searchTerm ? (
              <TouchableOpacity onPress={() => setSearchTerm('')}>
                <X size={16} color={palette.muted} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Person Switcher Strip (Strict Per-Member Isolation) */}
      {!isFolderView ? (
        <View style={{ marginBottom: 10 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.memberStrip}
          >
            {familyMembers.map((m) => {
              const selected = selectedMemberId === m.id;
              const pillAccent = m.color || palette.accent;
              return (
                <TouchableOpacity
                  key={m.id}
                  activeOpacity={0.85}
                  onPress={() => handleSelectMember(m.id)}
                  style={[
                    styles.memberPill,
                    {
                      backgroundColor: selected ? pillAccent : palette.surface,
                      borderColor: selected ? pillAccent : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.memberAvatar,
                      {
                        backgroundColor: selected
                          ? 'rgba(255,255,255,0.22)'
                          : `${pillAccent}22`,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '800',
                        color: selected ? '#FFFFFF' : pillAccent,
                      }}
                    >
                      {m.avatar && m.avatar.length <= 4
                        ? m.avatar
                        : m.name?.charAt(0)?.toUpperCase() || '👤'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.memberPillText,
                      { color: selected ? '#FFFFFF' : palette.text },
                    ]}
                    numberOfLines={1}
                  >
                    {m.name} ({scopeCounts[m.id] || 0})
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => handleSelectMember('shared')}
              style={[
                styles.memberPill,
                {
                  backgroundColor:
                    selectedMemberId === 'shared' ? palette.accent : palette.surface,
                  borderColor:
                    selectedMemberId === 'shared' ? palette.accent : palette.border,
                },
              ]}
            >
              <View
                style={[
                  styles.memberAvatar,
                  {
                    backgroundColor:
                      selectedMemberId === 'shared'
                        ? 'rgba(255,255,255,0.22)'
                        : palette.surfaceSubtle,
                  },
                ]}
              >
                <Users
                  size={13}
                  color={selectedMemberId === 'shared' ? '#FFFFFF' : palette.muted}
                />
              </View>
              <Text
                style={[
                  styles.memberPillText,
                  { color: selectedMemberId === 'shared' ? '#FFFFFF' : palette.text },
                ]}
              >
                Ortak ({scopeCounts.shared || 0})
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      ) : null}

      {/* Home Segmented Tabs OR Folder Section Tabs */}
      {!isFolderView ? (
        <View style={{ paddingHorizontal: 18, marginBottom: 10 }}>
          <View
            style={[
              styles.segmentWrap,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            {[
              { id: 'all' as HomeTab, label: 'Notlar', icon: FileText },
              { id: 'folders' as HomeTab, label: 'Klasörler', icon: Folder },
              { id: 'vault' as HomeTab, label: 'Şifre Kasası', icon: Key },
            ].map((tab) => {
              const active = homeTab === tab.id;
              const IconComp = tab.icon;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setHomeTab(tab.id)}
                  style={[styles.segmentBtn, active && { backgroundColor: palette.accent }]}
                >
                  <IconComp size={15} color={active ? '#FFFFFF' : palette.muted} />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? '#FFFFFF' : palette.muted },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={{ marginBottom: 10 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sectionStrip}
          >
            {sections.map((sec) => {
              const active = sec.id === activeSectionId;
              return (
                <TouchableOpacity
                  key={sec.id}
                  onPress={() => {
                    setActiveSectionId(sec.id);
                    setActiveSubSectionId(null);
                  }}
                  onLongPress={() => {
                    if (sec.id !== 'passwords-tab') setSectionOptionsTarget(sec);
                  }}
                  style={[
                    styles.sectionTab,
                    {
                      backgroundColor: active ? palette.accent : palette.surface,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sectionTabText,
                      { color: active ? '#FFFFFF' : palette.text },
                    ]}
                  >
                    {sec.title}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={() => {
                setEditingSection(null);
                setSectionForm({ title: '', color: FOLDER_COLORS[0] });
                setIsSectionModalOpen(true);
              }}
              style={[
                styles.sectionAddBtn,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Plus size={15} color={palette.accentText} />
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
                onPress={() => {
                  setEditingSubSectionId(null);
                  setSubSectionForm({ title: '', icon: '📁', color: FOLDER_COLORS[0] });
                  setIsSubSectionModalOpen(true);
                }}
                style={[
                  styles.subSecChip,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <FolderPlus size={13} color={palette.accentText} />
              </TouchableOpacity>
            </ScrollView>
          ) : activeSectionId !== 'passwords-tab' ? (
            <View style={{ paddingHorizontal: 18, marginTop: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  setEditingSubSectionId(null);
                  setSubSectionForm({ title: '', icon: '📁', color: FOLDER_COLORS[0] });
                  setIsSubSectionModalOpen(true);
                }}
                style={styles.subAddHint}
              >
                <FolderPlus size={12} color={palette.muted} />
                <Text style={[styles.subAddHintText, { color: palette.muted }]}>
                  Alt bölüm ekle
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      )}

      {/* Main Scroll Body */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.mainScroll}>
        {/* HOME TAB: ALL NOTES */}
        {!isFolderView && homeTab === 'all' ? (
          <>
            {/* Pinned Rail */}
            {pinnedNotes.length > 0 && !searchTerm ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.blockLabel, { color: palette.muted }]}>
                  SABİTLENMİŞ ({pinnedNotes.length})
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {pinnedNotes.map((pn) => {
                    const nc = getNoteColor(pn.color);
                    return (
                      <TouchableOpacity
                        key={pn.id}
                        activeOpacity={0.85}
                        onPress={() => handleOpenNote(pn, 'home')}
                        style={[
                          styles.pinnedCard,
                          { backgroundColor: palette.surface, borderColor: palette.border },
                        ]}
                      >
                        <View style={[styles.pinnedStripe, { backgroundColor: nc.bg }]} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Pin size={12} color={nc.bg} />
                          <Text
                            style={[styles.pinnedTitle, { color: palette.text }]}
                            numberOfLines={1}
                          >
                            {pn.title || 'İsimsiz Not'}
                          </Text>
                        </View>
                        <Text
                          style={[styles.pinnedPreview, { color: palette.muted }]}
                          numberOfLines={2}
                        >
                          {getPreview(pn) || 'Boş not'}
                        </Text>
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
                <Text
                  style={[
                    styles.colorFilterText,
                    { color: colorFilter === 'all' ? '#FFFFFF' : palette.muted },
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
                    style={[
                      styles.colorFilterDotBtn,
                      {
                        backgroundColor: palette.surface,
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
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => handleQuickCreateNote('home')}
                style={[
                  styles.emptyCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <FileText size={28} color={palette.subtle} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  Henüz not yok
                </Text>
                <Text style={[styles.emptySub, { color: palette.muted }]}>
                  Hızlıca ilk notunuzu oluşturmak için dokunun
                </Text>
              </TouchableOpacity>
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
            <View style={styles.notesGrid}>
              {scopedNotebooks.map((nb) => {
                const nbColor = nb.color || '#7C3AED';
                const count = regularNotes.filter((n) => n.notebookId === nb.id).length;
                const pwdCount = passwordNotes.filter((n) => n.notebookId === nb.id).length;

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
                    style={[
                      styles.folderCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.folderCardTop}>
                      <View
                        style={[
                          styles.folderIconCircle,
                          { backgroundColor: `${nbColor}20` },
                        ]}
                      >
                        <Text style={{ fontSize: 22 }}>{nb.icon || '📁'}</Text>
                      </View>
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation();
                          setFolderOptionsTarget(nb);
                        }}
                        hitSlop={8}
                      >
                        <MoreHorizontal size={17} color={palette.subtle} />
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.folderTitle, { color: palette.text }]} numberOfLines={1}>
                      {nb.title}
                    </Text>

                    <View style={styles.folderBadges}>
                      <View style={[styles.miniPill, { backgroundColor: `${nbColor}1E` }]}>
                        <Text style={[styles.miniPillText, { color: nbColor }]}>
                          {count} Not
                        </Text>
                      </View>
                      {pwdCount > 0 ? (
                        <View style={[styles.miniPill, { backgroundColor: palette.accentLight }]}>
                          <Text style={[styles.miniPillText, { color: palette.accentText }]}>
                            {pwdCount} 🔐
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}

              {/* Add Folder Card */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setEditingFolderId(null);
                  setFolderForm({
                    title: '',
                    icon: '📁',
                    color: FOLDER_COLORS[0],
                    ownerScope: selectedMemberId,
                  });
                  setIsFolderModalOpen(true);
                }}
                style={[
                  styles.addFolderCard,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <FolderPlus size={24} color={palette.accentText} />
                <Text style={[styles.addFolderLabel, { color: palette.accentText }]}>
                  Yeni Klasör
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
              colors={['#1E1B4B', '#4338CA', '#6D28D9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.vaultHero}
            >
              <View style={styles.vaultHeroTop}>
                <View style={styles.vaultHeroBadge}>
                  <ShieldCheck size={14} color="#A5B4FC" />
                  <Text style={styles.vaultHeroBadgeText}>
                    {activeScopeLabel.toUpperCase()} • GÜVENLİ KASA
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={openAddPasswordModal}
                  activeOpacity={0.85}
                  style={styles.vaultHeroAddBtn}
                >
                  <Plus size={14} color="#4338CA" />
                  <Text style={styles.vaultHeroAddText}>Yeni Şifre</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.vaultHeroBottom}>
                <View>
                  <Text style={styles.vaultHeroCount}>
                    {passwordNotes.length} Kayıtlı Hesap
                  </Text>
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
                  <TouchableOpacity onPress={() => setVaultQuery('')}>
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
              <TouchableOpacity
                onPress={() => setPasswordFilter('all')}
                style={[
                  styles.colorFilterChip,
                  {
                    backgroundColor: passwordFilter === 'all' ? palette.indigo : palette.surface,
                    borderColor: passwordFilter === 'all' ? palette.indigo : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.colorFilterText,
                    { color: passwordFilter === 'all' ? '#FFFFFF' : palette.muted },
                  ]}
                >
                  Tümü ({passwordNotes.length})
                </Text>
              </TouchableOpacity>

              {passwordTemplates.map((tpl) => {
                const active = passwordFilter.toLowerCase() === tpl.name.toLowerCase();
                return (
                  <TouchableOpacity
                    key={tpl.id}
                    onPress={() => setPasswordFilter(active ? 'all' : tpl.name)}
                    style={[
                      styles.colorFilterChip,
                      {
                        backgroundColor: active ? palette.indigo : palette.surface,
                        borderColor: active ? palette.indigo : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.colorFilterText,
                        { color: active ? '#FFFFFF' : palette.text },
                      ]}
                    >
                      {tpl.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                onPress={() => setIsEditTemplatesOpen(true)}
                style={[
                  styles.colorFilterChip,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <Edit3 size={12} color={palette.muted} />
                <Text style={[styles.colorFilterText, { color: palette.muted }]}>Şablonlar</Text>
              </TouchableOpacity>
            </ScrollView>

            {filteredVaultNotes.length === 0 ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={openAddPasswordModal}
                style={[
                  styles.emptyCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View
                  style={[styles.vaultIconBox, { backgroundColor: `${palette.indigo}18`, width: 52, height: 52, borderRadius: 18 }]}
                >
                  <ShieldCheck size={28} color={palette.indigo} />
                </View>
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  {vaultQuery || passwordFilter !== 'all'
                    ? 'Eşleşen şifre bulunamadı'
                    : 'Şifre kasanız henüz boş'}
                </Text>
                <Text style={[styles.emptySub, { color: palette.muted }]}>
                  Wi-Fi, banka, e-Devlet veya platform şifresi eklemek için dokunun
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.notesColumn}>{filteredVaultNotes.map(renderPasswordCard)}</View>
            )}
          </>
        ) : null}

        {/* FOLDER NOTES VIEW */}
        {isFolderView && activeSectionId !== 'passwords-tab' ? (
          folderSectionNotes.length === 0 ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => handleQuickCreateNote('folder')}
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <FolderOpen size={28} color={palette.subtle} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                Bu bölüm henüz boş
              </Text>
              <Text style={[styles.emptySub, { color: palette.muted }]}>
                Yeni bir not eklemek için dokunun
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={viewDensity === 'grid' ? styles.notesGrid : styles.notesColumn}>
              {folderSectionNotes.map((n) => renderNoteCard(n, 'folder'))}
            </View>
          )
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
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
              {noteOptionsTarget?.isPassword
                ? noteOptionsTarget.accountName || noteOptionsTarget.title
                : noteOptionsTarget?.title || 'İsimsiz Not'}
            </Text>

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
                  {noteOptionsTarget.pinned ? (
                    <PinOff size={18} color={palette.amber} />
                  ) : (
                    <Pin size={18} color={palette.amber} />
                  )}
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
                  <Palette size={18} color={palette.accentText} />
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
                  <Folder size={18} color="#3B82F6" />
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
                  <Copy size={18} color={palette.emerald} />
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
                  <Edit3 size={18} color={palette.indigo} />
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
                  <Users size={18} color={palette.accentText} />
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
              <Trash2 size={18} color={palette.danger} />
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
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]}>
              {folderOptionsTarget?.icon} {folderOptionsTarget?.title}
            </Text>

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
                  });
                  setIsFolderModalOpen(true);
                }
              }}
            >
              <Edit3 size={18} color={palette.accentText} />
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
              <Trash2 size={18} color={palette.danger} />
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
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]}>
              {sectionOptionsTarget?.title}
            </Text>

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
              <Edit3 size={18} color={palette.accentText} />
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
              <Trash2 size={18} color={palette.danger} />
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
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Kişiye / Klasöre Taşı</Text>
              <TouchableOpacity
                onPress={() => setMoveTargetNote(null)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={[styles.blockLabel, { color: palette.muted }]}>KİŞİYE AKTAR</Text>
              <View style={styles.emojiRow}>
                {familyMembers.map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => handleAssignToMemberScope(m.id)}
                    style={[
                      styles.colorFilterChip,
                      { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.colorFilterText, { color: palette.text }]}>
                      {m.name}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() => handleAssignToMemberScope('shared')}
                  style={[
                    styles.colorFilterChip,
                    { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.colorFilterText, { color: palette.accentText }]}>
                    🏠 Ortak
                  </Text>
                </TouchableOpacity>
              </View>

              {scopedNotebooks.map((nb) => (
                <View key={nb.id} style={{ gap: 6, marginTop: 6 }}>
                  <Text style={[styles.blockLabel, { color: palette.muted }]}>
                    {nb.icon || '📁'} {nb.title}
                  </Text>
                  {(nb.sections?.length
                    ? nb.sections
                    : [{ id: 'default', title: 'Genel', color: '#7C3AED', order: 0 }]
                  ).map((sec) => (
                    <TouchableOpacity
                      key={sec.id}
                      onPress={() => handleMoveNote(nb.id, sec.id, resolveNotebookScope(nb))}
                      style={[
                        styles.sheetItem,
                        { backgroundColor: palette.surfaceSubtle, justifyContent: 'space-between' },
                      ]}
                    >
                      <Text style={[styles.sheetItemText, { color: palette.text }]}>
                        {sec.title}
                      </Text>
                      <ChevronRight size={16} color={palette.muted} />
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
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
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {editingFolderId ? 'Klasörü Düzenle' : 'Yeni Klasör'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsFolderModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              <Text style={[styles.blockLabel, { color: palette.muted }]}>KLASÖR ADI</Text>
              <TextInput
                value={folderForm.title}
                onChangeText={(t) => setFolderForm((p) => ({ ...p, title: t }))}
                placeholder="Örn: Ev İşleri, Fikirler, Seyahat..."
                placeholderTextColor={palette.subtle}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />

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
                          backgroundColor: selected
                            ? palette.accentLight
                            : palette.surfaceSubtle,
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
                        color:
                          folderForm.ownerScope === 'shared' ? '#FFFFFF' : palette.text,
                      },
                    ]}
                  >
                    🏠 Ortak
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={handleSaveFolder}
                style={[styles.primaryModalBtn, { backgroundColor: palette.accent }]}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.primaryModalBtnText}>
                  {editingFolderId ? 'Kaydet' : 'Klasör Oluştur'}
                </Text>
              </TouchableOpacity>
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
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {editingSection ? 'Bölümü Düzenle' : 'Yeni Bölüm'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsSectionModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              <Text style={[styles.blockLabel, { color: palette.muted }]}>BÖLÜM ADI</Text>
              <TextInput
                value={sectionForm.title}
                onChangeText={(t) => setSectionForm((p) => ({ ...p, title: t }))}
                placeholder="Örn: Yapılacaklar, Tarifler, Belgeler..."
                placeholderTextColor={palette.subtle}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={handleSaveSection}
                style={[styles.primaryModalBtn, { backgroundColor: palette.accent }]}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.primaryModalBtnText}>Kaydet</Text>
              </TouchableOpacity>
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
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Yeni Alt Bölüm</Text>
              <TouchableOpacity
                onPress={() => setIsSubSectionModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              <Text style={[styles.blockLabel, { color: palette.muted }]}>ALT BÖLÜM ADI</Text>
              <TextInput
                value={subSectionForm.title}
                onChangeText={(t) => setSubSectionForm((p) => ({ ...p, title: t }))}
                placeholder="Örn: Yazlık Planı, Garanti Belgeleri..."
                placeholderTextColor={palette.subtle}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={handleSaveSubSection}
                style={[styles.primaryModalBtn, { backgroundColor: palette.accent }]}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.primaryModalBtnText}>Oluştur</Text>
              </TouchableOpacity>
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
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {editingPasswordId ? 'Şifreyi Düzenle' : 'Yeni Şifre Kaydı'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsPasswordModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              {!editingPasswordId ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {passwordTemplates.map((tpl) => (
                    <TouchableOpacity
                      key={tpl.id}
                      onPress={() =>
                        setPasswordForm((p) => ({
                          ...p,
                          accountName: tpl.name,
                          category: tpl.cat,
                        }))
                      }
                      style={[
                        styles.colorFilterChip,
                        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                      ]}
                    >
                      <Text style={[styles.colorFilterText, { color: palette.text }]}>
                        {tpl.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : null}

              <Text style={[styles.blockLabel, { color: palette.muted }]}>HESAP / PLATFORM</Text>
              <View
                style={[
                  styles.vaultInputWrap,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <Globe size={16} color={palette.indigo} />
                <TextInput
                  value={passwordForm.accountName}
                  onChangeText={(t) => setPasswordForm((p) => ({ ...p, accountName: t }))}
                  placeholder="Örn: Ev Wi-Fi, Netflix, Ziraat Bankası..."
                  placeholderTextColor={palette.subtle}
                  style={[styles.vaultInputInner, { color: palette.text }]}
                />
              </View>

              <Text style={[styles.blockLabel, { color: palette.muted }]}>
                KULLANICI ADI / E-POSTA
              </Text>
              <View
                style={[
                  styles.vaultInputWrap,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <Users size={16} color={palette.muted} />
                <TextInput
                  value={passwordForm.username}
                  onChangeText={(t) => setPasswordForm((p) => ({ ...p, username: t }))}
                  placeholder="ornek@email.com veya kullanıcı adı"
                  placeholderTextColor={palette.subtle}
                  autoCapitalize="none"
                  style={[styles.vaultInputInner, { color: palette.text }]}
                />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.blockLabel, { color: palette.muted }]}>ŞİFRE</Text>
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

              <View
                style={[
                  styles.vaultInputWrap,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <Lock size={16} color={palette.indigo} />
                <TextInput
                  value={passwordForm.password}
                  onChangeText={(t) => setPasswordForm((p) => ({ ...p, password: t }))}
                  placeholder="Şifrenizi yazın veya üretin"
                  placeholderTextColor={palette.subtle}
                  autoCapitalize="none"
                  secureTextEntry={!showModalPassword}
                  style={[styles.vaultInputInner, { color: palette.text }]}
                />
                <TouchableOpacity
                  onPress={() => setShowModalPassword((v) => !v)}
                  hitSlop={8}
                >
                  {showModalPassword ? (
                    <EyeOff size={17} color={palette.muted} />
                  ) : (
                    <Eye size={17} color={palette.muted} />
                  )}
                </TouchableOpacity>
              </View>

              {passwordForm.password.length > 0 ? (() => {
                const st = getPasswordStrength(passwordForm.password);
                return (
                  <View style={styles.strengthRow}>
                    <View
                      style={[
                        styles.strengthTrack,
                        { backgroundColor: palette.surfaceSubtle },
                      ]}
                    >
                      <View
                        style={[
                          styles.strengthFill,
                          {
                            backgroundColor: st.color,
                            width: `${Math.round(st.ratio * 100)}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.strengthLabel, { color: st.color }]}>
                      {st.label}
                    </Text>
                  </View>
                );
              })() : null}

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

              <Text style={[styles.blockLabel, { color: palette.muted }]}>NOT (İSTEĞE BAĞLI)</Text>
              <TextInput
                value={passwordForm.notes}
                onChangeText={(t) => setPasswordForm((p) => ({ ...p, notes: t }))}
                placeholder="Ek bilgi veya kurtarma kodu..."
                placeholderTextColor={palette.subtle}
                multiline
                style={[
                  styles.inputBox,
                  {
                    height: 80,
                    paddingTop: 12,
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />

              <TouchableOpacity
                onPress={handleSavePassword}
                style={[styles.primaryModalBtn, { backgroundColor: palette.indigo }]}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.primaryModalBtnText}>
                  {editingPasswordId ? 'Şifreyi Güncelle' : 'Kasaya Kaydet'}
                </Text>
              </TouchableOpacity>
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
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Hızlı Şablonlar</Text>
              <TouchableOpacity
                onPress={() => setIsEditTemplatesOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  value={newTplEmoji}
                  onChangeText={setNewTplEmoji}
                  style={[
                    styles.inputBox,
                    {
                      width: 54,
                      textAlign: 'center',
                      backgroundColor: palette.surfaceSubtle,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
                <TextInput
                  value={newTplName}
                  onChangeText={setNewTplName}
                  placeholder="Yeni şablon adı..."
                  placeholderTextColor={palette.subtle}
                  style={[
                    styles.inputBox,
                    {
                      flex: 1,
                      backgroundColor: palette.surfaceSubtle,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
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
                  style={[styles.addBtn, { backgroundColor: palette.indigo, height: 46 }]}
                >
                  <Plus size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {passwordTemplates.map((t) => (
                <View
                  key={t.id}
                  style={[
                    styles.sheetItem,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      justifyContent: 'space-between',
                    },
                  ]}
                >
                  <Text style={[styles.sheetItemText, { color: palette.text }]}>{t.label}</Text>
                  <TouchableOpacity
                    onPress={() =>
                      savePasswordTemplates(passwordTemplates.filter((x) => x.id !== t.id))
                    }
                  >
                    <Trash2 size={16} color={palette.danger} />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                onPress={() => savePasswordTemplates(DEFAULT_PASSWORD_TEMPLATES)}
                style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
              >
                <RotateCcw size={16} color={palette.muted} />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loaderText: { fontSize: 13, fontWeight: '600' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 8,
  },
  iconBtn: {
    width: 39,
    height: 39,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 39,
    borderRadius: 13,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  searchWrap: { paddingHorizontal: 18, paddingBottom: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '500' },
  memberStrip: { paddingHorizontal: 18, gap: 8, alignItems: 'center' },
  memberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 5,
    paddingRight: 12,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  memberAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberPillText: { fontSize: 12.5, fontWeight: '700', maxWidth: 165 },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 12,
  },
  segmentText: { fontSize: 12, fontWeight: '700' },
  sectionStrip: { paddingHorizontal: 18, gap: 8 },
  sectionTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  sectionTabText: { fontSize: 12, fontWeight: '700' },
  sectionAddBtn: {
    width: 34,
    height: 34,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subSecChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  subSecText: { fontSize: 11, fontWeight: '700' },
  subAddHint: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subAddHintText: { fontSize: 11, fontWeight: '600' },
  mainScroll: { paddingHorizontal: 18, paddingBottom: 42, gap: 14 },
  blockLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  pinnedCard: {
    width: 175,
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 6,
    overflow: 'hidden',
  },
  pinnedStripe: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  pinnedTitle: { fontSize: 14, fontWeight: '800', flex: 1 },
  pinnedPreview: { fontSize: 12, lineHeight: 17 },
  filterDotStrip: { gap: 8, paddingVertical: 2, alignItems: 'center' },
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
  notesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  notesColumn: { gap: 10 },
  noteCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 8,
    overflow: 'hidden',
  },
  noteCardGrid: { width: '48.4%' },
  noteCardFull: { width: '100%' },
  noteStripe: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  noteCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
    paddingLeft: 4,
  },
  noteColorDot: { width: 8, height: 8, borderRadius: 4, marginTop: 1 },
  noteTitle: { flex: 1, fontSize: 14, fontWeight: '800' },
  noteThumbWrap: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
  },
  noteThumb: { width: '100%', height: '100%', resizeMode: 'cover' },
  notePreview: { fontSize: 12, lineHeight: 17, paddingLeft: 4 },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingLeft: 4,
    marginTop: 2,
  },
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
  folderCard: {
    width: '48.4%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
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
  folderTitle: { fontSize: 15, fontWeight: '800' },
  folderBadges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  addFolderCard: {
    width: '48.4%',
    minHeight: 132,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addFolderLabel: { fontSize: 13, fontWeight: '700' },
  vaultHero: {
    borderRadius: 22,
    padding: 16,
    gap: 12,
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
  vaultHeroAddText: {
    color: '#4338CA',
    fontSize: 12,
    fontWeight: '800',
  },
  vaultHeroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vaultHeroCount: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  vaultHeroSub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  vaultHeroShieldCircle: {
    width: 44,
    height: 44,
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
    borderRadius: 13,
    paddingHorizontal: 12,
    height: 40,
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
  strengthBadgeText: { fontSize: 9.5, fontWeight: '800' },
  vaultNoteBox: { borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9 },
  vaultInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
  },
  vaultInputInner: { flex: 1, fontSize: 14, fontWeight: '600' },
  generateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  strengthTrack: { flex: 1, height: 6, borderRadius: 99, overflow: 'hidden' },
  strengthFill: { height: '100%', borderRadius: 99 },
  strengthLabel: { fontSize: 11, fontWeight: '800', width: 42, textAlign: 'right' },
  eyeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 10,
  },
  copyBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  vaultNoteText: { fontSize: 12, lineHeight: 17 },
  vaultActionsRow: { flexDirection: 'row', gap: 8 },
  vaultActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
  },
  vaultActionText: { fontSize: 12, fontWeight: '700' },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 34,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 12, fontWeight: '500', textAlign: 'center' },

  // Editor
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  saveBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  saveBadgeText: { fontSize: 11, fontWeight: '700' },
  colorPreviewDot: { width: 18, height: 18, borderRadius: 9 },
  fmtStripWrap: { borderBottomWidth: 1, paddingVertical: 8 },
  fmtStrip: { paddingHorizontal: 16, gap: 7, alignItems: 'center' },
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
  fmtDivider: { width: 1, height: 20, marginHorizontal: 2 },
  checkDrawer: { borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  checkDrawerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  checkDrawerText: { fontSize: 13, fontWeight: '600', flex: 1 },
  editorScroll: { paddingBottom: 110 },
  editorTitleInput: {
    fontSize: 23,
    fontWeight: '800',
    paddingHorizontal: 18,
    paddingTop: 18,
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

  // Bottom Sheets & Modals
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 30,
    gap: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(148,163,184,0.4)',
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center', marginBottom: 4 },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 14,
  },
  sheetItemText: { fontSize: 14, fontWeight: '700' },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  colorSwatch: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { padding: 20, paddingBottom: 34, gap: 12 },
  inputBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    fontWeight: '600',
  },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryModalBtn: {
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  primaryModalBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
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
});
