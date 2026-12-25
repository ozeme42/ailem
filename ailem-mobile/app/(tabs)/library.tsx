import {
  addDays,
  eachMonthOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getYear,
  isSameDay,
  isValid,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import { tr } from 'date-fns/locale';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  BookOpen,
  BookPlus,
  BookUp,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  History,
  ImagePlus,
  Library,
  MoreHorizontal,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  NativeModules,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BookCoverImage, { normalizeBookCoverUri } from '../../components/BookCoverImage';
import CoverSearchModal from '../../components/CoverSearchModal';
import EditBookModal from '../../components/EditBookModal';
import NewBookForm, { NewBookData } from '../../components/NewBookForm';
import { AppButton, Chip, HeaderAction, ScreenHeader } from '../../components/ui';
import { useAppTheme } from '../../constants/theme';
import { useAuth } from '../../context/auth-context';
import { Book, FamilyMember, ReadingGoals, ReadingSession, UserLibrary } from '../../lib/data';
import {
  addBook,
  addBookToMemberLibrary,
  addReadingSession,
  deleteReadingSession,
  getReadingSessions,
  onBooksUpdate,
  onReadingSessionsUpdate,
  onTagsUpdate,
  onUserLibrariesUpdate,
  removeBookFromMemberLibrary,
  updateBook,
  updateFamilyMemberInFamily,
  updateTags,
  updateUserBookStatus,
  uploadImageToStorage,
} from '../../lib/dataService';

const FALLBACK_COVER = 'https://placehold.co/300x450/e2e8f0/64748b.png?text=Kitap';

const safeParseSessionDate = (raw: any): Date | null => {
  if (!raw) return null;
  try {
    if (typeof raw === 'string') {
      const d = parseISO(raw);
      return isValid(d) ? d : null;
    }
    if (typeof raw === 'object' && typeof raw.seconds === 'number') {
      return new Date(raw.seconds * 1000);
    }
    if (raw instanceof Date && isValid(raw)) return raw;
  } catch {
    return null;
  }
  return null;
};

export default function LibraryScreen() {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isTablet = Math.min(winWidth, winHeight) >= 600;
  const isLandscape = winWidth > winHeight;
  const isTabletLandscape = isTablet && isLandscape;

  const router = useRouter();
  const { theme, isDark, colors } = useAppTheme();
  const { familyId, familyMembers } = useAuth();

  const palette = {
    bg: theme.bg,
    surface: theme.card,
    surfaceSubtle: theme.cardSubtle,
    border: theme.cardBorder,
    text: theme.textPrimary,
    muted: theme.textSecondary,
    subtle: theme.textMuted,
    emerald: theme.semantic.success,
    emeraldLight: isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)',
    emeraldText: isDark ? '#6EE7B7' : '#047857',
    violet: colors.primary,
    violetLight: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)',
    violetText: isDark ? '#a5b4fc' : colors.primaryDark,
    amber: theme.semantic.warning,
    amberLight: isDark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.1)',
    danger: theme.semantic.danger,
    dangerBg: isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)',
  };

  // Data state
  const [allBooks, setAllBooks] = useState<Book[]>([]);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };
  const [userLibraries, setUserLibraries] = useState<UserLibrary[]>([]);
  const [readingSessions, setReadingSessions] = useState<ReadingSession[]>([]);
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Modals & sheets
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isProgressModalOpen, setIsProgressModalOpen] = useState(false);
  const [isFinishChildModalOpen, setIsFinishChildModalOpen] = useState(false);
  const [isBookDetailModalOpen, setIsBookDetailModalOpen] = useState(false);
  const [isOptionsSheetOpen, setIsOptionsSheetOpen] = useState(false);

  const [viewingBook, setViewingBook] = useState<any | null>(null);
  const [actionBook, setActionBook] = useState<any | null>(null);
  const [editingProgressForBook, setEditingProgressForBook] = useState<any | null>(null);
  const [childBookToFinish, setChildBookToFinish] = useState<any | null>(null);

  // Charts & Period
  const [readingStatsPeriod, setReadingStatsPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [chartReferenceDate, setChartReferenceDate] = useState(new Date());

  // Progress input
  const [progressInput, setProgressInput] = useState('');
  const [isUploadingSummary, setIsUploadingSummary] = useState(false);
  const [isUpdatingCover, setIsUpdatingCover] = useState(false);
  const [isCoverSearchOpen, setIsCoverSearchOpen] = useState(false);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddBookModalOpen, setIsAddBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [pendingSummaryImages, setPendingSummaryImages] = useState<string[]>([]);
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);

  // Goal inputs
  const [dailyGoalPage, setDailyGoalPage] = useState('');
  const [weeklyGoalPage, setWeeklyGoalPage] = useState('');
  const [weeklyGoalBook, setWeeklyGoalBook] = useState('');
  const [monthlyGoalPage, setMonthlyGoalPage] = useState('');
  const [monthlyGoalBook, setMonthlyGoalBook] = useState('');

  // Keep selectedMember synced cleanly with fresh familyMembers updates (e.g. goals changes)
  useEffect(() => {
    if (familyMembers.length === 0) return;
    if (!selectedMember) {
      setSelectedMember(familyMembers[0]);
    } else {
      const updated = familyMembers.find((m) => m.id === selectedMember.id);
      if (updated && updated !== selectedMember) setSelectedMember(updated);
    }
  }, [familyMembers]);

  useEffect(() => {
    let unsubBooks = () => {};
    let unsubTags = () => {};
    let unsubSessions = () => {};
    let unsubLibraries = () => {};

    try {
      unsubBooks = onBooksUpdate(setAllBooks);
      unsubTags = onTagsUpdate('libraryTags', setAllTags);
      if (familyId) {
        getReadingSessions(familyId).then(setReadingSessions).catch(() => {});
        unsubSessions = onReadingSessionsUpdate(familyId, setReadingSessions);
        unsubLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
      }
      setLoading(false);
      setRefreshing(false);
    } catch {
      setLoading(false);
      setRefreshing(false);
    }

    return () => {
      unsubBooks();
      unsubTags();
      unsubSessions();
      unsubLibraries();
    };
  }, [familyId, refreshNonce]);

  const openEditBookModal = (rawBook: any) => {
    if (!rawBook?.id) return;
    const canonical = allBooks.find((b) => b.id === rawBook.id) || (rawBook as Book);
    setEditingBook(canonical);
    if (isBookDetailModalOpen || isOptionsSheetOpen) {
      setIsBookDetailModalOpen(false);
      setIsOptionsSheetOpen(false);
      setTimeout(() => {
        setIsEditModalOpen(true);
      }, 220);
    } else {
      setIsEditModalOpen(true);
    }
  };

  const handleAddBookFromTab = async (formData: NewBookData) => {
    try {
      const { addToMemberLibrary: assignToMember, ...bookFields } = formData;
      const createdRef = await addBook({
        ...bookFields,
        type: 'Kitap',
        rating: 0,
        image: bookFields.image || 'https://placehold.co/300x450.png',
      });
      if (bookFields.tags?.length) {
        const merged = Array.from(new Set([...allTags, ...bookFields.tags]));
        await updateTags('libraryTags', merged).catch(() => {});
      }
      if (assignToMember && familyId && selectedMember?.id && createdRef?.id) {
        await addBookToMemberLibrary(familyId, selectedMember.id, createdRef.id).catch(() => {});
      }
      setIsAddBookModalOpen(false);
      notify(
        'Başarılı',
        assignToMember && selectedMember
          ? `"${bookFields.title}" eklendi ve ${selectedMember.name} listesine alındı.`
          : `"${bookFields.title}" kütüphaneye eklendi.`
      );
    } catch {
      notify('Hata', 'Kitap eklenirken bir sorun oluştu.');
    }
  };

  const lastWidgetBookHashRef = useRef('');

  // Sync reading progress to Android home screen widget
  useEffect(() => {
    if (Platform.OS !== 'android' || typeof NativeModules.WidgetModule?.setBookData !== 'function') return;
    if (!familyMembers || allBooks.length === 0 || userLibraries.length === 0) return;
    try {
      const widgetData = familyMembers
        .map((member) => {
          const lib = userLibraries.find((l) => l.memberId === member.id);
          const reading = (lib?.books || [])
            .filter((b) => b.status === 'reading')
            .slice(0, 3)
            .map((b) => {
              const info = allBooks.find((bk) => bk.id === b.bookId);
              const totalPages = info?.pageCount || 0;
              const progress = b.progress || 0;
              const currentPage = totalPages > 0 ? Math.round((progress / 100) * totalPages) : 0;
              return {
                title: info?.title || 'Kitap',
                author: info?.author || '',
                imageUrl: normalizeBookCoverUri(info?.image) || '',
                progress,
                currentPage,
                totalPages,
              };
            });
          return { memberName: member.name, books: reading };
        })
        .filter((m) => m.books.length > 0);
      const serialized = JSON.stringify(widgetData);
      if (serialized !== lastWidgetBookHashRef.current) {
        lastWidgetBookHashRef.current = serialized;
        NativeModules.WidgetModule.setBookData(serialized);
      }
    } catch {}
  }, [allBooks, userLibraries, familyMembers]);

  // Member book counts for pill badges
  const memberBookCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    userLibraries.forEach((lib) => {
      if (lib.memberId && lib.books) {
        counts[lib.memberId] = lib.books.length;
      }
    });
    return counts;
  }, [userLibraries]);

  const { readingBooks, toReadBooks, finishedBooks, stats } = useMemo(() => {
    if (!selectedMember) {
      return {
        readingBooks: [],
        toReadBooks: [],
        finishedBooks: [],
        stats: { finished: 0, total: 0, reading: 0, toRead: 0 },
      };
    }

    let rawList: any[] = [];
    userLibraries.forEach((lib) => {
      if (lib.memberId === selectedMember.id && lib.books) {
        rawList = rawList.concat(lib.books);
      }
    });

    const unique = new Map();
    rawList.forEach((libBook) => {
      const detail = allBooks.find((b) => b.id === libBook.bookId);
      if (detail && !unique.has(libBook.bookId)) {
        unique.set(libBook.bookId, { ...detail, ...libBook });
      }
    });

    const items = Array.from(unique.values());
    const reading = items
      .filter((b: any) => b.status === 'reading')
      .sort((a: any, b: any) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime());
    const toRead = items
      .filter((b: any) => b.status === 'to-read')
      .sort((a: any, b: any) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime());
    const finished = items
      .filter((b: any) => b.status === 'finished')
      .sort(
        (a: any, b: any) =>
          new Date(b.finishedAt || b.addedAt || 0).getTime() -
          new Date(a.finishedAt || a.addedAt || 0).getTime()
      );

    return {
      readingBooks: reading,
      toReadBooks: toRead,
      finishedBooks: finished,
      stats: {
        finished: finished.length,
        reading: reading.length,
        toRead: toRead.length,
        total: items.length,
      },
    };
  }, [selectedMember, userLibraries, allBooks]);

  const readingGoals = selectedMember?.readingGoals;

  const readingStatsByPeriod = useMemo(() => {
    if (!selectedMember) return { weeklyChartData: [], monthlyPageData: [], weekLabel: '' };
    const memberSessions = readingSessions.filter((s) => s.memberId === selectedMember.id);
    const weekStart = startOfWeek(chartReferenceDate, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(chartReferenceDate, { weekStartsOn: 1 });

    const dailyPages = new Map<string, number>();
    const weekKeys = Array.from({ length: 7 }, (_, i) => {
      const key = format(addDays(weekStart, i), 'yyyy-MM-dd');
      dailyPages.set(key, 0);
      return key;
    });

    memberSessions.forEach((session) => {
      const sd = safeParseSessionDate(session.startTime);
      if (sd && isWithinInterval(sd, { start: weekStart, end: weekEnd })) {
        const key = format(sd, 'yyyy-MM-dd');
        dailyPages.set(key, (dailyPages.get(key) || 0) + (session.pagesRead || 0));
      }
    });

    const weeklyChartData = weekKeys.map((key) => ({
      day: format(parseISO(key), 'EEE', { locale: tr }),
      pagesRead: dailyPages.get(key) || 0,
      dailyGoal: readingGoals?.daily?.pages || 0,
    }));

    const currentYear = getYear(chartReferenceDate);
    const months = eachMonthOfInterval({
      start: new Date(currentYear, 0, 1),
      end: new Date(currentYear, 11, 31),
    });

    const monthlyPageData = months.map((m) => {
      const mStart = startOfMonth(m);
      const mEnd = endOfMonth(m);
      const pagesRead = memberSessions
        .filter((s) => {
          const sd = safeParseSessionDate(s.startTime);
          return sd ? isWithinInterval(sd, { start: mStart, end: mEnd }) : false;
        })
        .reduce((sum, s) => sum + (s.pagesRead || 0), 0);
      return { month: format(m, 'MMM', { locale: tr }), pagesRead };
    });

    const weekLabel = `${format(weekStart, 'd MMM', { locale: tr })} - ${format(
      weekEnd,
      'd MMM',
      { locale: tr }
    )}`;

    return { weeklyChartData, monthlyPageData, weekLabel };
  }, [readingSessions, selectedMember, chartReferenceDate, readingGoals]);

  const weeklyGoalProgress = useMemo(() => {
    if (!readingGoals?.weekly || !selectedMember) {
      return { pages: 0, books: 0, pagesRead: 0, booksRead: 0 };
    }
    const startW = startOfWeek(new Date(), { weekStartsOn: 1 });
    const pagesRead = readingSessions
      .filter((s) => {
        if (s.memberId !== selectedMember.id) return false;
        const sd = safeParseSessionDate(s.startTime);
        return sd ? sd >= startW : false;
      })
      .reduce((sum, s) => sum + (s.pagesRead || 0), 0);

    const finishedIds = new Set(
      (userLibraries.find((l) => l.memberId === selectedMember.id)?.books || [])
        .filter((b) => {
          if (b.status !== 'finished' || !b.finishedAt) return false;
          const fd = safeParseSessionDate(b.finishedAt);
          return fd ? fd >= startW : false;
        })
        .map((b) => b.bookId)
    );

    return {
      pages: Math.min(100, (pagesRead / Math.max(1, readingGoals.weekly.pages || 1)) * 100),
      books: Math.min(100, (finishedIds.size / Math.max(1, readingGoals.weekly.books || 1)) * 100),
      pagesRead,
      booksRead: finishedIds.size,
    };
  }, [readingGoals, readingSessions, userLibraries, selectedMember]);

  const monthlyGoalProgress = useMemo(() => {
    if (!readingGoals?.monthly || !selectedMember) {
      return { pages: 0, books: 0, pagesRead: 0, booksRead: 0 };
    }
    const startM = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const pagesRead = readingSessions
      .filter((s) => {
        if (s.memberId !== selectedMember.id) return false;
        const sd = safeParseSessionDate(s.startTime);
        return sd ? sd >= startM : false;
      })
      .reduce((sum, s) => sum + (s.pagesRead || 0), 0);

    const finishedIds = new Set(
      (userLibraries.find((l) => l.memberId === selectedMember.id)?.books || [])
        .filter((b) => {
          if (b.status !== 'finished' || !b.finishedAt) return false;
          const fd = safeParseSessionDate(b.finishedAt);
          return fd ? fd >= startM : false;
        })
        .map((b) => b.bookId)
    );

    return {
      pages: Math.min(100, (pagesRead / Math.max(1, readingGoals.monthly.pages || 1)) * 100),
      books: Math.min(100, (finishedIds.size / Math.max(1, readingGoals.monthly.books || 1)) * 100),
      pagesRead,
      booksRead: finishedIds.size,
    };
  }, [readingGoals, readingSessions, userLibraries, selectedMember]);

  const recordFinishBookSession = async (bookId: string) => {
    if (!selectedMember) return;
    const bookDetail = allBooks.find((b) => b.id === bookId);
    if (!bookDetail || !bookDetail.pageCount) return;

    const recorded = readingSessions
      .filter((s) => s.memberId === selectedMember.id && s.bookId === bookId)
      .reduce((sum, s) => sum + (s.pagesRead || 0), 0);
    const unread = Math.max(0, bookDetail.pageCount - recorded);
    if (unread > 0) {
      await addReadingSession({
        memberId: selectedMember.id,
        bookId,
        startTime: new Date().toISOString(),
        endTime: new Date().toISOString(),
        durationSeconds: 0,
        pagesRead: unread,
      }).catch(() => {});
    }
  };

  const handleUpdateStatus = async (
    bookId: string,
    newStatus: 'reading' | 'finished',
    progress?: number
  ) => {
    if (!familyId || !selectedMember) return;
    if (newStatus === 'finished') {
      const detail = allBooks.find((b) => b.id === bookId);
      if (detail?.isForChildren) {
        setChildBookToFinish({ ...detail, pendingProgress: progress });
        setIsFinishChildModalOpen(true);
        return;
      }
      await recordFinishBookSession(bookId);
    }
    try {
      await updateUserBookStatus(familyId, selectedMember.id, bookId, newStatus, progress ?? 100);
    } catch {
      notify('Hata', 'Kitap durumu güncellenemedi.');
    }
  };

  const handleRemoveFromLibrary = (bookId: string) => {
    if (!familyId || !selectedMember) return;
    const runRemove = async () => {
      try {
        await removeBookFromMemberLibrary(familyId, selectedMember.id, bookId);
        setIsBookDetailModalOpen(false);
      } catch {
        notify('Hata', 'Kitap kaldırılamadı.');
      }
    };
    const message = 'Bu kitap kütüphanenizden kaldırılsın mı?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runRemove();
      return;
    }
    Alert.alert('Kitabı Kaldır', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kaldır', style: 'destructive', onPress: () => { void runRemove(); } },
    ]);
  };

  const handleSaveGoals = async () => {
    if (!familyId || !selectedMember) return;
    try {
      const newGoals: ReadingGoals = {
        daily: { pages: Number(dailyGoalPage) || 0 },
        weekly: { pages: Number(weeklyGoalPage) || 0, books: Number(weeklyGoalBook) || 0 },
        monthly: { pages: Number(monthlyGoalPage) || 0, books: Number(monthlyGoalBook) || 0 },
      };
      await updateFamilyMemberInFamily(familyId, selectedMember.id, { readingGoals: newGoals });
      setIsGoalModalOpen(false);
    } catch {
      notify('Hata', 'Hedefler kaydedilemedi.');
    }
  };

  const handleSaveProgressSession = async () => {
    if (!familyId || !selectedMember || !editingProgressForBook) return;
    const targetPage = Number(progressInput);
    const total = editingProgressForBook.pageCount || 0;
    if (Number.isNaN(targetPage) || targetPage < 0 || !total) {
      notify('Geçersiz Sayfa', 'Lütfen geçerli bir sayfa numarası girin.');
      return;
    }

    const clampedTarget = Math.min(total, targetPage);
    const prevPages = editingProgressForBook.progress
      ? Math.round((editingProgressForBook.progress / 100) * total)
      : 0;
    const delta = Math.max(0, clampedTarget - prevPages);
    const newPct = Math.min(100, Math.round((clampedTarget / total) * 100));

    try {
      if (delta > 0) {
        await addReadingSession({
          memberId: selectedMember.id,
          bookId: editingProgressForBook.id,
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          durationSeconds: 0,
          pagesRead: delta,
        });
      }
      const nextStatus =
        newPct >= 100 && !editingProgressForBook.isForChildren ? 'finished' : 'reading';
      await handleUpdateStatus(editingProgressForBook.id, nextStatus, newPct);
      setIsProgressModalOpen(false);
      setProgressInput('');
      setEditingProgressForBook(null);
    } catch {
      notify('Hata', 'İlerleme kaydedilemedi.');
    }
  };

  const handleDeleteSession = (session: any) => {
    const runDelete = async () => {
      try {
        await deleteReadingSession(session.id);
        if (familyId && selectedMember && session.bookId && session.pagesRead) {
          const detail = allBooks.find((b) => b.id === session.bookId);
          const libBooks =
            userLibraries.find((l) => l.memberId === selectedMember.id)?.books || [];
          const libBook = libBooks.find((b) => b.bookId === session.bookId);
          if (detail && libBook && detail.pageCount) {
            const curPages = Math.round(((libBook.progress || 0) / 100) * detail.pageCount);
            const nextPages = Math.max(0, curPages - session.pagesRead);
            const nextPct = Math.round((nextPages / detail.pageCount) * 100);
            const nextStatus =
              nextPct >= 100 && !detail.isForChildren ? 'finished' : 'reading';
            await updateUserBookStatus(
              familyId,
              selectedMember.id,
              session.bookId,
              nextStatus,
              nextPct
            );
          }
        }
      } catch {
        notify('Hata', 'Kayıt silinemedi.');
      }
    };
    const message = 'Bu okuma kaydı silinsin mi?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Kaydı Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const handleAddPhoto = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          notify('Kamera İzni', 'Özet fotoğrafı çekmek için kamera izni gerekiyor.');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
        if (!res.canceled && res.assets?.length) {
          setPendingSummaryImages((p) => [...p, res.assets[0].uri]);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          notify('Galeri İzni', 'Fotoğraf seçmek için galeri izni gerekiyor.');
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          quality: 0.7,
          allowsMultipleSelection: true,
        });
        if (!res.canceled && res.assets?.length) {
          setPendingSummaryImages((p) => [...p, ...res.assets.map((a) => a.uri)]);
        }
      }
    } catch {}
  };

  const handleUploadAndFinish = async () => {
    if (!familyId || !selectedMember || !childBookToFinish) return;
    try {
      setIsUploadingSummary(true);
      const newUrls: string[] = [];

      const uriToBlob = (uri: string): Promise<Blob> =>
        new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.onload = () => resolve(xhr.response);
          xhr.onerror = () => reject(new Error('URI okuma hatası'));
          xhr.responseType = 'blob';
          xhr.open('GET', uri, true);
          xhr.send(null);
        });

      for (const uri of pendingSummaryImages) {
        const blob = await uriToBlob(uri);
        const path = `summaries/${familyId}/${selectedMember.id}/${childBookToFinish.id}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 7)}`;
        const url = await uploadImageToStorage(blob as any, path);
        newUrls.push(url);
      }

      const existing =
        childBookToFinish.summaryImageUrls ||
        (childBookToFinish.summaryImageUrl ? [childBookToFinish.summaryImageUrl] : []);
      const finalUrls = [...existing, ...newUrls];

      await recordFinishBookSession(childBookToFinish.id);
      await updateUserBookStatus(
        familyId,
        selectedMember.id,
        childBookToFinish.id,
        'finished',
        childBookToFinish.pendingProgress || 100,
        finalUrls.length > 0 ? finalUrls : undefined
      );

      setIsFinishChildModalOpen(false);
      setChildBookToFinish(null);
      setPendingSummaryImages([]);
    } catch {
      notify('Hata', 'Özet yüklenirken bir hata oluştu.');
    } finally {
      setIsUploadingSummary(false);
    }
  };

  const handleDeleteSummaryImage = async (urlToDelete: string) => {
    if (!familyId || !selectedMember || !viewingBook) return;
    try {
      const existing =
        viewingBook.summaryImageUrls ||
        (viewingBook.summaryImageUrl ? [viewingBook.summaryImageUrl] : []);
      const updated = existing.filter((u: string) => u !== urlToDelete);
      await updateUserBookStatus(
        familyId,
        selectedMember.id,
        viewingBook.id,
        viewingBook.status,
        viewingBook.progress,
        updated
      );
      setViewingBook((prev: any) => ({
        ...prev,
        summaryImageUrls: updated,
        summaryImageUrl: updated[0] || null,
      }));
      setFullScreenImage(null);
    } catch {
      notify('Hata', 'Özet fotoğrafı silinemedi.');
    }
  };

  const handleApplySelectedCover = async (newUri: string) => {
    if (!viewingBook?.id || !newUri) return;
    setIsUpdatingCover(true);
    try {
      await updateBook(viewingBook.id, { image: newUri });
      setViewingBook((prev: any) =>
        prev && prev.id === viewingBook.id ? { ...prev, image: newUri } : prev
      );
    } catch {
      notify('Hata', 'Kapak görseli güncellenemedi.');
    } finally {
      setIsUpdatingCover(false);
    }
  };

  const handlePickBookCover = async (book: any) => {
    if (!book?.id) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        notify('Galeri İzni', 'Kapak seçmek için galeri izni gerekiyor.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [2, 3],
        quality: 0.5,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      setIsUpdatingCover(true);
      const asset = res.assets[0];
      const finalUri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      await updateBook(book.id, { image: finalUri });
      setViewingBook((prev: any) => (prev && prev.id === book.id ? { ...prev, image: finalUri } : prev));
    } catch {
      notify('Hata', 'Kapak fotoğrafı güncellenemedi.');
    } finally {
      setIsUpdatingCover(false);
    }
  };

  const openGoalModal = () => {
    setDailyGoalPage(String(readingGoals?.daily?.pages || ''));
    setWeeklyGoalPage(String(readingGoals?.weekly?.pages || ''));
    setWeeklyGoalBook(String(readingGoals?.weekly?.books || ''));
    setMonthlyGoalPage(String(readingGoals?.monthly?.pages || ''));
    setMonthlyGoalBook(String(readingGoals?.monthly?.books || ''));
    setIsGoalModalOpen(true);
  };

  const openProgressModal = (book: any) => {
    setEditingProgressForBook(book);
    const cur =
      book.pageCount && book.progress
        ? Math.round((book.progress / 100) * book.pageCount)
        : 0;
    setProgressInput(String(cur));
    setIsProgressModalOpen(true);
  };

  const maxWeeklyPages = Math.max(
    ...readingStatsByPeriod.weeklyChartData.map((d) => d.pagesRead),
    readingGoals?.daily?.pages || 0,
    1
  );

  const memberSessionsSorted = useMemo(() => {
    return readingSessions
      .filter((s) => s.memberId === selectedMember?.id)
      .sort((a, b) => {
        const da = safeParseSessionDate(a.startTime)?.getTime() || 0;
        const db = safeParseSessionDate(b.startTime)?.getTime() || 0;
        return db - da;
      });
  }, [readingSessions, selectedMember]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.centerWrap, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={palette.emerald} />
        <Text style={[styles.loaderText, { color: palette.muted }]}>Kitaplık yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  const renderMemberStrip = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
    >
      {familyMembers.map((member) => {
        const selected = selectedMember?.id === member.id;
        const accent = member.color || colors.primary;
        const count = memberBookCounts[member.id] || 0;
        return (
          <Chip
            key={member.id}
            label={`${member.avatar && member.avatar.length <= 4 ? `${member.avatar} ` : ''}${member.name} (${count})`}
            active={selected}
            color={accent}
            onPress={() => {
              setSelectedMember(member);
              setChartReferenceDate(new Date());
            }}
          />
        );
      })}
    </ScrollView>
  );

  const renderHeroSummary = () => {
    const completion = stats.total > 0 ? Math.round((stats.finished / stats.total) * 100) : 0;
    const statTiles = [
      { label: 'Okunuyor', value: stats.reading, colors: ['#34d399', '#059669'] as [string, string], icon: BookOpen },
      { label: 'Bitti', value: stats.finished, colors: ['#a78bfa', '#7c3aed'] as [string, string], icon: CheckCircle2 },
      { label: 'Sırada', value: stats.toRead, colors: ['#fbbf24', '#f59e0b'] as [string, string], icon: Clock },
      { label: 'Toplam', value: stats.total, colors: ['#38bdf8', '#0284c7'] as [string, string], icon: Library },
    ];

    return (
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 26,
          padding: 16,
          borderWidth: 1,
          borderColor: palette.border,
          gap: 14,
          shadowColor: '#0f172a',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDark ? 0.28 : 0.06,
          shadowRadius: 14,
          elevation: 4,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <LinearGradient
              colors={['#fbbf24', '#f97316']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#f97316',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.3,
                shadowRadius: 6,
                elevation: 3,
              }}
            >
              <Sparkles size={16} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '900', letterSpacing: -0.2 }} numberOfLines={1}>
                {selectedMember ? `${selectedMember.name.split(' ')[0]}'ın Kütüphanesi` : 'Kütüphane Özeti'}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 10.5, fontWeight: '700', marginTop: 1 }} numberOfLines={1}>
                {stats.total > 0 ? `%${completion} tamamlandı` : 'İlk kitabını eklemeye hazır'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() =>
              router.push({ pathname: '/library-all', params: { memberId: selectedMember?.id } })
            }
            activeOpacity={0.82}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 10,
              height: 34,
              borderRadius: 12,
              backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#fff7ed',
              borderWidth: 1,
              borderColor: isDark ? 'rgba(245,158,11,0.3)' : '#fed7aa',
            }}
          >
            <Plus size={13} color={isDark ? '#fbbf24' : '#ea580c'} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#fbbf24' : '#c2410c' }}>
              Kitap Ekle
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {statTiles.map((s) => {
            const TileIcon = s.icon;
            return (
              <View
                key={s.label}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  gap: 4,
                  paddingVertical: 10,
                  paddingHorizontal: 4,
                  borderRadius: 16,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.035)' : '#f8fafc',
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <LinearGradient
                  colors={s.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }}
                >
                  <TileIcon size={13} color="#FFFFFF" />
                </LinearGradient>
                <Text style={{ color: palette.text, fontSize: 18, fontWeight: '900', lineHeight: 21 }} numberOfLines={1}>
                  {s.value}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 9.5, fontWeight: '800' }} numberOfLines={1}>
                  {s.label}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={{ height: 7, borderRadius: 4, backgroundColor: palette.surfaceSubtle, overflow: 'hidden' }}>
          <LinearGradient
            colors={['#fbbf24', '#f97316', '#ea580c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              height: '100%',
              borderRadius: 4,
              width: `${stats.total > 0 ? Math.max(completion, 4) : 0}%` as any,
            }}
          />
        </View>
      </View>
    );
  };

  const renderReadingBooks = () => (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              backgroundColor: palette.emeraldLight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookOpen size={17} color={palette.emeraldText} />
          </View>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Şu An Okunanlar</Text>
        </View>
        {readingBooks.length > 0 ? (
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 99,
              backgroundColor: palette.emeraldLight,
            }}
          >
            <Text style={[styles.sectionCount, { color: palette.emeraldText }]}>
              {readingBooks.length} kitap
            </Text>
          </View>
        ) : null}
      </View>

      {readingBooks.length === 0 ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            router.push({ pathname: '/library-all', params: { memberId: selectedMember?.id } })
          }
          style={[
            styles.emptyCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: '#059669',
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: isDark ? 0.25 : 0.07,
              shadowRadius: 12,
              elevation: 3,
            },
          ]}
        >
          <LinearGradient
            colors={['#34d399', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.libEmptyIcon}
          >
            <BookOpen size={26} color="#FFFFFF" />
          </LinearGradient>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>
            Okunan kitap yok
          </Text>
          <Text style={[styles.emptySub, { color: palette.muted }]}>
            Katalogdan bir kitap seçip okumaya başlayın
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.cardsColumn}>
          {readingBooks.map((book: any) => {
            const pagesRead = book.pageCount
              ? Math.round(((book.progress || 0) / 100) * book.pageCount)
              : 0;
            return (
              <View
                key={book.id}
                style={[
                  styles.readingCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    shadowColor: '#059669',
                    shadowOffset: { width: 0, height: 5 },
                    shadowOpacity: isDark ? 0.22 : 0.07,
                    shadowRadius: 12,
                    elevation: 3,
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => {
                    setViewingBook(book);
                    setIsBookDetailModalOpen(true);
                  }}
                  style={{ borderRadius: 14, overflow: 'hidden' }}
                >
                  <BookCoverImage
                    uri={book.image}
                    title={book.title}
                    author={book.author}
                    style={styles.readingCover}
                    compact
                  />
                </TouchableOpacity>

                <View style={styles.readingInfo}>
                  <TouchableOpacity
                    onPress={() => {
                      setViewingBook(book);
                      setIsBookDetailModalOpen(true);
                    }}
                  >
                    <Text style={[styles.bookTitle, { color: palette.text }]} numberOfLines={2}>
                      {book.title}
                    </Text>
                    <Text style={[styles.bookAuthor, { color: palette.muted }]} numberOfLines={1}>
                      {book.author || 'Yazar belirtilmemiş'}
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.progressWrap}>
                    <View style={styles.progressMetaRow}>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 99,
                          backgroundColor: palette.emeraldLight,
                        }}
                      >
                        <Text style={[styles.progressPct, { color: palette.emeraldText }]}>
                          %{book.progress || 0}
                        </Text>
                      </View>
                      <Text style={[styles.progressPages, { color: palette.muted }]}>
                        {pagesRead} / {book.pageCount || '?'} sf
                      </Text>
                    </View>
                    <View
                      style={[styles.progressTrack, { backgroundColor: palette.surfaceSubtle }]}
                    >
                      <LinearGradient
                        colors={['#34d399', '#10b981', '#0d9488']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[
                          styles.progressFill,
                          { width: `${Math.min(100, book.progress || 0)}%` },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.readingActions}>
                    <TouchableOpacity
                      onPress={() =>
                        router.push({
                          pathname: '/reading-session-play',
                          params: { bookId: book.id, memberId: selectedMember?.id },
                        })
                      }
                      activeOpacity={0.85}
                      style={{ flex: 1, borderRadius: 12, overflow: 'hidden' }}
                    >
                      <LinearGradient
                        colors={['#10b981', '#059669', '#0d9488']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{
                          height: 38,
                          borderRadius: 12,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                        }}
                      >
                        <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
                        <Text style={styles.playBtnText}>Oku</Text>
                      </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => openProgressModal(book)}
                      style={[
                        styles.smallIconBtn,
                        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                      ]}
                    >
                      <Edit3 size={15} color={palette.emeraldText} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        setActionBook(book);
                        setIsOptionsSheetOpen(true);
                      }}
                      style={[
                        styles.smallIconBtn,
                        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                      ]}
                    >
                      <MoreHorizontal size={16} color={palette.muted} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  const renderToReadShelf = () => (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              backgroundColor: palette.violetLight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookUp size={17} color={palette.violetText} />
          </View>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Sıradakiler</Text>
        </View>
        <TouchableOpacity
          onPress={() =>
            router.push({ pathname: '/library-all', params: { memberId: selectedMember?.id } })
          }
          style={[styles.pillLink, { backgroundColor: palette.emeraldLight }]}
        >
          <Plus size={13} color={palette.emeraldText} />
          <Text style={[styles.pillLinkText, { color: palette.emeraldText }]}>Katalog</Text>
        </TouchableOpacity>
      </View>

      {toReadBooks.length === 0 ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            router.push({ pathname: '/library-all', params: { memberId: selectedMember?.id } })
          }
          style={[
            styles.emptyCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              shadowColor: '#6d28d9',
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: isDark ? 0.25 : 0.07,
              shadowRadius: 12,
              elevation: 3,
            },
          ]}
        >
          <LinearGradient
            colors={['#a78bfa', '#7c3aed']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.libEmptyIcon}
          >
            <BookUp size={25} color="#FFFFFF" />
          </LinearGradient>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>Sırada kitap yok</Text>
          <Text style={[styles.emptySub, { color: palette.muted }]}>
            Aile kataloğundan sıraya kitap ekleyin
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.toReadGrid}>
          {toReadBooks.map((book: any) => (
            <View key={book.id} style={styles.toReadItem}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setViewingBook(book);
                  setIsBookDetailModalOpen(true);
                }}
                style={[
                  styles.toReadCoverWrap,
                  {
                    borderColor: palette.border,
                    shadowColor: '#6d28d9',
                    shadowOffset: { width: 0, height: 5 },
                    shadowOpacity: isDark ? 0.3 : 0.12,
                    shadowRadius: 10,
                    elevation: 4,
                  },
                ]}
              >
                <BookCoverImage
                  uri={book.image}
                  title={book.title}
                  author={book.author}
                  style={styles.toReadCover}
                  compact
                />
                <TouchableOpacity
                  onPress={() => handleUpdateStatus(book.id, 'reading', 0)}
                  style={styles.startBadgeWrap}
                >
                  <LinearGradient
                    colors={['#10b981', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.startBadge}
                  >
                    <BookOpen size={10} color="#FFFFFF" />
                    <Text style={styles.startBadgeText}>Başla</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </TouchableOpacity>
              <Text style={[styles.toReadTitle, { color: palette.text }]} numberOfLines={1}>
                {book.title}
              </Text>
              <Text style={[styles.toReadAuthor, { color: palette.muted }]} numberOfLines={1}>
                {book.author || ''}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const renderFinishedShelf = () => {
    if (finishedBooks.length === 0) return null;
    return (
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                backgroundColor: palette.emeraldLight,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckCircle2 size={17} color={palette.emeraldText} />
            </View>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Bitirdiklerim</Text>
          </View>
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 99,
              backgroundColor: palette.surfaceSubtle,
            }}
          >
            <Text style={[styles.sectionCount, { color: palette.muted }]}>
              {finishedBooks.length} kitap
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingVertical: 2 }}
        >
          {finishedBooks.map((book: any) => {
            const fd = safeParseSessionDate(book.finishedAt);
            const dateLabel = fd ? format(fd, 'd MMM yyyy', { locale: tr }) : '';
            return (
              <TouchableOpacity
                key={book.id}
                onPress={() => {
                  setViewingBook(book);
                  setIsBookDetailModalOpen(true);
                }}
                style={styles.finishedItem}
              >
                <View
                  style={[
                    styles.finishedCoverWrap,
                    {
                      borderColor: palette.border,
                      shadowColor: '#059669',
                      shadowOffset: { width: 0, height: 5 },
                      shadowOpacity: isDark ? 0.3 : 0.12,
                      shadowRadius: 10,
                      elevation: 4,
                    },
                  ]}
                >
                  <BookCoverImage
                    uri={book.image}
                    title={book.title}
                    author={book.author}
                    style={styles.toReadCover}
                    compact
                  />
                  <LinearGradient
                    colors={['#34d399', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.doneCheckCircle}
                  >
                    <CheckCircle2 size={12} color="#FFFFFF" />
                  </LinearGradient>
                </View>
                <Text style={[styles.toReadTitle, { color: palette.text }]} numberOfLines={1}>
                  {book.title}
                </Text>
                {dateLabel ? (
                  <Text style={[styles.toReadAuthor, { color: palette.muted }]} numberOfLines={1}>
                    {dateLabel}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderPerformanceCard = () => (
    <View
      style={[
        styles.perfCard,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          shadowColor: '#059669',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDark ? 0.25 : 0.08,
          shadowRadius: 14,
          elevation: 4,
        },
      ]}
    >
      <View style={styles.perfHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              backgroundColor: palette.emeraldLight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BarChart3 size={17} color={palette.emeraldText} />
          </View>
          <Text style={[styles.perfTitle, { color: palette.text }]}>Okuma Performansı</Text>
        </View>
        <View style={[styles.periodSwitch, { backgroundColor: palette.surfaceSubtle }]}>
          {(['weekly', 'monthly'] as const).map((period) => {
            const active = readingStatsPeriod === period;
            return (
              <TouchableOpacity
                key={period}
                onPress={() => setReadingStatsPeriod(period)}
                style={{ borderRadius: 9, overflow: 'hidden' }}
              >
                {active ? (
                  <LinearGradient
                    colors={['#10b981', '#059669']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.periodBtn}
                  >
                    <Text style={[styles.periodBtnText, { color: '#FFFFFF' }]}>
                      {period === 'weekly' ? 'Haftalık' : 'Aylık'}
                    </Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.periodBtn}>
                    <Text style={[styles.periodBtnText, { color: palette.muted }]}>
                      {period === 'weekly' ? 'Haftalık' : 'Aylık'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Active Goal Progress Bars */}
      {readingStatsPeriod === 'weekly' &&
      (readingGoals?.weekly?.pages || readingGoals?.weekly?.books) ? (
        <View style={styles.goalBarsWrap}>
          {readingGoals?.weekly?.pages ? (
            <View style={{ gap: 4 }}>
              <View style={styles.progressMetaRow}>
                <Text style={[styles.goalLabel, { color: palette.muted }]}>
                  Haftalık Sayfa Hedefi
                </Text>
                <Text style={[styles.goalVal, { color: palette.emeraldText }]}>
                  {weeklyGoalProgress.pagesRead} / {readingGoals.weekly.pages}
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceSubtle }]}>
                <LinearGradient
                  colors={['#34d399', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${weeklyGoalProgress.pages}%` }]}
                />
              </View>
            </View>
          ) : null}

          {readingGoals?.weekly?.books ? (
            <View style={{ gap: 4 }}>
              <View style={styles.progressMetaRow}>
                <Text style={[styles.goalLabel, { color: palette.muted }]}>
                  Haftalık Kitap Hedefi
                </Text>
                <Text style={[styles.goalVal, { color: palette.violetText }]}>
                  {weeklyGoalProgress.booksRead} / {readingGoals.weekly.books}
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceSubtle }]}>
                <LinearGradient
                  colors={['#a78bfa', '#7c3aed']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${weeklyGoalProgress.books}%` }]}
                />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {readingStatsPeriod === 'monthly' &&
      (readingGoals?.monthly?.pages || readingGoals?.monthly?.books) ? (
        <View style={styles.goalBarsWrap}>
          {readingGoals?.monthly?.pages ? (
            <View style={{ gap: 4 }}>
              <View style={styles.progressMetaRow}>
                <Text style={[styles.goalLabel, { color: palette.muted }]}>
                  Aylık Sayfa Hedefi
                </Text>
                <Text style={[styles.goalVal, { color: palette.emeraldText }]}>
                  {monthlyGoalProgress.pagesRead} / {readingGoals.monthly.pages}
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceSubtle }]}>
                <LinearGradient
                  colors={['#34d399', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${monthlyGoalProgress.pages}%` }]}
                />
              </View>
            </View>
          ) : null}
          {readingGoals?.monthly?.books ? (
            <View style={{ gap: 4 }}>
              <View style={styles.progressMetaRow}>
                <Text style={[styles.goalLabel, { color: palette.muted }]}>
                  Aylık Kitap Hedefi
                </Text>
                <Text style={[styles.goalVal, { color: palette.violetText }]}>
                  {monthlyGoalProgress.booksRead} / {readingGoals.monthly.books}
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceSubtle }]}>
                <LinearGradient
                  colors={['#a78bfa', '#7c3aed']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${monthlyGoalProgress.books}%` }]}
                />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Week Selector */}
      {readingStatsPeriod === 'weekly' ? (
        <View style={[styles.weekNav, { backgroundColor: palette.surfaceSubtle }]}>
          <TouchableOpacity
            onPress={() => setChartReferenceDate((d) => subDays(d, 7))}
            style={[
              styles.weekNavBtn,
              {
                backgroundColor: palette.surface,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 3,
                elevation: 1,
              },
            ]}
          >
            <ChevronLeft size={15} color={palette.text} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setChartReferenceDate(new Date())}
            style={styles.weekNavCenter}
          >
            <Text style={[styles.weekNavLabel, { color: palette.text }]}>
              {readingStatsByPeriod.weekLabel}
            </Text>
            {!isSameDay(new Date(), chartReferenceDate) ? (
              <View style={[styles.todayMiniPill, { backgroundColor: palette.emeraldLight }]}>
                <Text style={[styles.todayMiniText, { color: palette.emeraldText }]}>
                  Bu Hafta
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setChartReferenceDate((d) => addDays(d, 7))}
            style={[
              styles.weekNavBtn,
              {
                backgroundColor: palette.surface,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 3,
                elevation: 1,
              },
            ]}
          >
            <ChevronRight size={15} color={palette.text} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Bar Chart */}
      <View style={styles.chartArea}>
        {readingStatsPeriod === 'weekly' &&
        readingGoals?.daily?.pages &&
        readingGoals.daily.pages > 0 ? (
          <View
            style={[
              styles.targetDashedLine,
              {
                bottom: `${Math.min(100, (readingGoals.daily.pages / maxWeeklyPages) * 100)}%`,
                borderColor: palette.emerald,
              },
            ]}
          >
            <Text
              style={[
                styles.targetLineLabel,
                { backgroundColor: palette.surface, color: palette.emeraldText },
              ]}
            >
              Hedef {readingGoals.daily.pages}
            </Text>
          </View>
        ) : null}

        {readingStatsPeriod === 'weekly'
          ? readingStatsByPeriod.weeklyChartData.map((d, idx) => {
              const pct = Math.max(5, Math.round((d.pagesRead / maxWeeklyPages) * 100));
              const met = d.dailyGoal > 0 && d.pagesRead >= d.dailyGoal;
              return (
                <View key={idx} style={styles.chartCol}>
                  {d.pagesRead > 0 ? (
                    <Text style={[styles.barValText, { color: palette.muted }]}>
                      {d.pagesRead}
                    </Text>
                  ) : null}
                  {d.pagesRead > 0 ? (
                    <LinearGradient
                      colors={
                        met ? ['#34d399', '#059669'] : ['#6ee7b7', '#10b981', '#0d9488']
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 0, y: 1 }}
                      style={[styles.barWeekly, { height: `${pct}%` }]}
                    />
                  ) : (
                    <View
                      style={[
                        styles.barWeekly,
                        { height: `${pct}%`, backgroundColor: palette.surfaceSubtle },
                      ]}
                    />
                  )}
                  <Text style={[styles.barDayText, { color: palette.muted }]}>{d.day}</Text>
                </View>
              );
            })
          : (() => {
              const maxM = Math.max(
                ...readingStatsByPeriod.monthlyPageData.map((x) => x.pagesRead),
                1
              );
              return readingStatsByPeriod.monthlyPageData.map((d, idx) => {
                const pct = Math.max(5, Math.round((d.pagesRead / maxM) * 100));
                return (
                  <View key={idx} style={styles.chartCol}>
                    {d.pagesRead > 0 ? (
                      <Text style={[styles.barValText, { color: palette.muted }]}>
                        {d.pagesRead}
                      </Text>
                    ) : null}
                    {d.pagesRead > 0 ? (
                      <LinearGradient
                        colors={['#6ee7b7', '#10b981', '#0d9488']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={[styles.barMonthly, { height: `${pct}%` }]}
                      />
                    ) : (
                      <View
                        style={[
                          styles.barMonthly,
                          { height: `${pct}%`, backgroundColor: palette.surfaceSubtle },
                        ]}
                      />
                    )}
                    <Text
                      style={[styles.barMonthText, { color: palette.muted }]}
                      numberOfLines={1}
                    >
                      {d.month}
                    </Text>
                  </View>
                );
              });
            })()}
      </View>
    </View>
  );

  return (
    <View style={[styles.safe, { backgroundColor: palette.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <ScreenHeader
        title="Kitaplık"
        subtitle={selectedMember ? `${selectedMember.name} • Kişisel kütüphane` : 'Aile kütüphanesi'}
        showBack={false}
        icon={<BookOpen size={19} color="#FFFFFF" />}
        iconColors={['#6366f1', '#7c3aed']}
        right={
          <>
            <HeaderAction
              onPress={() => setIsHistoryModalOpen(true)}
              label="Okuma geçmişi"
              tint={colors.primary}
              variant="soft"
            >
              <History size={18} color={colors.primary} />
            </HeaderAction>
            <HeaderAction
              onPress={() => setIsAddBookModalOpen(true)}
              label="Yeni kitap ekle"
              tint={colors.primary}
              variant="solid"
            >
              <BookPlus size={19} color="#FFFFFF" />
            </HeaderAction>
          </>
        }
      />

      {/* Hızlı İşlemler */}
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingTop: 4 }}>
        {[
          { label: 'Hedefler', icon: Target, onPress: openGoalModal },
          { label: 'Arşiv', icon: Library, onPress: () => router.push('/library-archive') },
          { label: 'İstatistik', icon: BarChart3, onPress: () => router.push('/library-stats') },
        ].map((a) => {
          const ActionIcon = a.icon;
          return (
            <AppButton
              key={a.label}
              title={a.label}
              icon={<ActionIcon size={14} color={colors.primary} />}
              variant="secondary"
              size="sm"
              onPress={a.onPress}
              style={{ flex: 1 }}
            />
          );
        })}
      </View>

      {/* Üye Seçici */}
      <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 6 }}>{renderMemberStrip()}</View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setRefreshNonce((n) => n + 1);
            }}
            tintColor={palette.emerald}
          />
        }
      >
        {isTabletLandscape ? (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ width: '42%', gap: 14 }}>
              {renderHeroSummary()}
              {renderPerformanceCard()}
            </View>
            <View style={{ flex: 1, gap: 16 }}>
              {renderReadingBooks()}
              {renderToReadShelf()}
              {renderFinishedShelf()}
            </View>
          </View>
        ) : (
          <>
            {renderHeroSummary()}
            {renderReadingBooks()}
            {renderToReadShelf()}
            {renderFinishedShelf()}
            {renderPerformanceCard()}
          </>
        )}
      </ScrollView>

      {/* Progress Update Modal */}
      <Modal
        visible={isProgressModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsProgressModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Okuma İlerlemesi</Text>
              <TouchableOpacity
                onPress={() => setIsProgressModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              {editingProgressForBook ? (
                <Text style={[styles.modalBookSub, { color: palette.muted }]} numberOfLines={2}>
                  {editingProgressForBook.title} • Toplam {editingProgressForBook.pageCount || '?'}{' '}
                  sayfa
                </Text>
              ) : null}

              <Text style={[styles.blockLabel, { color: palette.muted }]}>KAÇINCI SAYFADASIN?</Text>
              <TextInput
                keyboardType="number-pad"
                value={progressInput}
                onChangeText={(t) => setProgressInput(t.replace(/[^0-9]/g, ''))}
                placeholder="Sayfa numarası..."
                placeholderTextColor={palette.subtle}
                autoFocus
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                    color: palette.text,
                    fontSize: 18,
                    textAlign: 'center',
                  },
                ]}
              />

              {/* Quick +10 / +25 / +50 page increment pills */}
              <View style={styles.quickIncrementRow}>
                {[10, 25, 50].map((inc) => (
                  <TouchableOpacity
                    key={inc}
                    onPress={() => {
                      const cur = parseInt(progressInput, 10) || 0;
                      const max = editingProgressForBook?.pageCount || cur + inc;
                      setProgressInput(String(Math.min(max, cur + inc)));
                    }}
                    style={[styles.quickIncBtn, { backgroundColor: palette.emeraldLight }]}
                  >
                    <Text style={[styles.quickIncText, { color: palette.emeraldText }]}>
                      +{inc} sf
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                onPress={handleSaveProgressSession}
                style={[styles.primaryBtn, { backgroundColor: palette.emerald }]}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Kaydet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Reading Goals Modal */}
      <Modal
        visible={isGoalModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsGoalModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: palette.text }]}>Okuma Hedefleri</Text>
                <Text style={[styles.modalSubSmall, { color: palette.muted }]}>
                  {selectedMember?.name} için hedefler
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsGoalModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBody}
            >
              {[
                { label: 'GÜNLÜK SAYFA HEDEFİ', val: dailyGoalPage, set: setDailyGoalPage, ph: '20' },
                { label: 'HAFTALIK SAYFA HEDEFİ', val: weeklyGoalPage, set: setWeeklyGoalPage, ph: '150' },
                { label: 'HAFTALIK KİTAP HEDEFİ', val: weeklyGoalBook, set: setWeeklyGoalBook, ph: '1' },
                { label: 'AYLIK SAYFA HEDEFİ', val: monthlyGoalPage, set: setMonthlyGoalPage, ph: '500' },
                { label: 'AYLIK KİTAP HEDEFİ', val: monthlyGoalBook, set: setMonthlyGoalBook, ph: '3' },
              ].map((item) => (
                <View key={item.label} style={{ gap: 6 }}>
                  <Text style={[styles.blockLabel, { color: palette.muted }]}>{item.label}</Text>
                  <TextInput
                    keyboardType="number-pad"
                    value={item.val}
                    onChangeText={item.set}
                    placeholder={`Örn: ${item.ph}`}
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
                </View>
              ))}

              <TouchableOpacity
                onPress={handleSaveGoals}
                style={[styles.primaryBtn, { backgroundColor: palette.emerald }]}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Hedefleri Kaydet</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Reading History Modal */}
      <Modal
        visible={isHistoryModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsHistoryModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: palette.surface, height: '78%' }]}>
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: palette.text }]}>Okuma Geçmişi</Text>
                <Text style={[styles.modalSubSmall, { color: palette.muted }]}>
                  {selectedMember?.name} • {memberSessionsSorted.length} oturum
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsHistoryModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalBody}>
              {memberSessionsSorted.length === 0 ? (
                <View style={styles.emptyHistory}>
                  <Clock size={34} color={palette.subtle} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    Henüz okuma kaydı yok
                  </Text>
                  <Text style={[styles.emptySub, { color: palette.muted }]}>
                    Okuma seansı başlattığınızda kayıtlar burada görünür
                  </Text>
                </View>
              ) : (
                memberSessionsSorted.map((session) => {
                  const book = allBooks.find((b) => b.id === session.bookId);
                  const sd = safeParseSessionDate(session.startTime);
                  return (
                    <View
                      key={session.id}
                      style={[
                        styles.historyRow,
                        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.historyTitle, { color: palette.text }]} numberOfLines={1}>
                          {book?.title || 'Kitap'}
                        </Text>
                        <Text style={[styles.historyMeta, { color: palette.muted }]}>
                          {sd ? format(sd, 'd MMM HH:mm', { locale: tr }) : '-'}
                        </Text>
                      </View>
                      <View style={[styles.pagesPill, { backgroundColor: palette.emeraldLight }]}>
                        <Text style={[styles.pagesPillText, { color: palette.emeraldText }]}>
                          +{session.pagesRead || 0} sf
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDeleteSession(session)}
                        style={[styles.delHistoryBtn, { backgroundColor: palette.dangerBg }]}
                      >
                        <Trash2 size={14} color={palette.danger} />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Child Book Summary Photo Modal */}
      <Modal
        visible={isFinishChildModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsFinishChildModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.violetText }]}>
                Tebrikler! Özet Ekle
              </Text>
              <TouchableOpacity
                onPress={() => setIsFinishChildModalOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={[styles.modalBookSub, { color: palette.muted }]}>
                Kitabı tamamlamak için el yazısı kitap özetinin fotoğrafını ekleyebilirsiniz.
              </Text>

              {isUploadingSummary ? (
                <View style={{ paddingVertical: 28, alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="large" color={palette.violet} />
                  <Text style={[styles.modalSubSmall, { color: palette.muted }]}>
                    Fotoğraflar yükleniyor...
                  </Text>
                </View>
              ) : (
                <>
                  {pendingSummaryImages.length > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10 }}
                    >
                      {pendingSummaryImages.map((uri, idx) => (
                        <View key={idx} style={styles.pendingPhotoBox}>
                          <Image source={{ uri }} style={styles.toReadCover} />
                          <TouchableOpacity
                            onPress={() =>
                              setPendingSummaryImages((p) => p.filter((_, i) => i !== idx))
                            }
                            style={styles.removePendingBtn}
                          >
                            <X size={13} color="#FFFFFF" />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>
                  ) : null}

                  <View style={styles.photoBtnRow}>
                    <TouchableOpacity
                      onPress={() => handleAddPhoto(true)}
                      style={[styles.photoPickBtn, { borderColor: palette.violet, backgroundColor: palette.violetLight }]}
                    >
                      <Camera size={18} color={palette.violetText} />
                      <Text style={[styles.photoPickText, { color: palette.violetText }]}>
                        Kamera
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleAddPhoto(false)}
                      style={[styles.photoPickBtn, { borderColor: palette.violet, backgroundColor: palette.violetLight }]}
                    >
                      <Plus size={18} color={palette.violetText} />
                      <Text style={[styles.photoPickText, { color: palette.violetText }]}>
                        Galeri
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={handleUploadAndFinish}
                    style={[styles.primaryBtn, { backgroundColor: palette.violet }]}
                  >
                    <Check size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Kaydet ve Bitir</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Book Options Bottom Sheet */}
      <Modal
        visible={isOptionsSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOptionsSheetOpen(false)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setIsOptionsSheetOpen(false)}>
          <View
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
              {actionBook?.title}
            </Text>

            <TouchableOpacity
              onPress={() => {
                if (actionBook) openEditBookModal(actionBook);
              }}
              style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
            >
              <Edit3 size={18} color={palette.text} />
              <Text style={[styles.sheetItemText, { color: palette.text }]}>
                Kitabı Düzenle
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setIsOptionsSheetOpen(false);
                if (actionBook) handleUpdateStatus(actionBook.id, 'finished', 100);
              }}
              style={[styles.sheetItem, { backgroundColor: palette.emeraldLight }]}
            >
              <CheckCircle2 size={18} color={palette.emeraldText} />
              <Text style={[styles.sheetItemText, { color: palette.emeraldText }]}>
                Kitabı Bitir
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setIsOptionsSheetOpen(false);
                if (actionBook) handleRemoveFromLibrary(actionBook.id);
              }}
              style={[styles.sheetItem, { backgroundColor: palette.dangerBg }]}
            >
              <Trash2 size={18} color={palette.danger} />
              <Text style={[styles.sheetItemText, { color: palette.danger }]}>
                Kütüphaneden Kaldır
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Book Detail Modal */}
      <Modal
        visible={isBookDetailModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsBookDetailModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: palette.surface, height: '86%' }]}>
            {viewingBook ? (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
                <View style={[styles.detailBanner, { backgroundColor: palette.surfaceSubtle }]}>
                  {normalizeBookCoverUri(viewingBook.image) ? (
                    <Image
                      source={{ uri: normalizeBookCoverUri(viewingBook.image) || FALLBACK_COVER }}
                      style={styles.detailBgBlur}
                      blurRadius={8}
                    />
                  ) : null}
                  <View style={styles.detailDarkOverlay} />
                  <BookCoverImage
                    uri={viewingBook.image}
                    title={viewingBook.title}
                    author={viewingBook.author}
                    style={styles.detailCover}
                  />
                  <TouchableOpacity
                    onPress={() => setIsBookDetailModalOpen(false)}
                    style={styles.detailCloseBtn}
                  >
                    <X size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                <View style={styles.detailCoverActions}>
                  <TouchableOpacity
                    onPress={() => setIsCoverSearchOpen(true)}
                    disabled={isUpdatingCover}
                    style={[
                      styles.coverActionPill,
                      { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                    ]}
                  >
                    {isUpdatingCover ? (
                      <ActivityIndicator size="small" color={palette.emerald} />
                    ) : (
                      <RefreshCw size={13} color={palette.emeraldText} />
                    )}
                    <Text style={[styles.coverActionText, { color: palette.emeraldText }]}>
                      Kapağı Bul / Seç
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handlePickBookCover(viewingBook)}
                    disabled={isUpdatingCover}
                    style={[
                      styles.coverActionPill,
                      { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                    ]}
                  >
                    <ImagePlus size={13} color={palette.violetText} />
                    <Text style={[styles.coverActionText, { color: palette.violetText }]}>
                      Galeriden Seç
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => openEditBookModal(viewingBook)}
                    style={[
                      styles.coverActionPill,
                      { backgroundColor: palette.emeraldLight, borderColor: palette.emerald + '44' },
                    ]}
                  >
                    <Edit3 size={13} color={palette.emeraldText} />
                    <Text style={[styles.coverActionText, { color: palette.emeraldText }]}>
                      Kitabı Düzenle
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.detailBody}>
                  <Text style={[styles.detailTitle, { color: palette.text }]}>
                    {viewingBook.title}
                  </Text>
                  <Text style={[styles.detailAuthor, { color: palette.emeraldText }]}>
                    {viewingBook.author || 'Yazar belirtilmemiş'}
                  </Text>

                  <View
                    style={[
                      styles.detailMetaBar,
                      { borderColor: palette.border, backgroundColor: palette.surfaceSubtle },
                    ]}
                  >
                    <View style={styles.detailMetaCell}>
                      <Text style={[styles.detailMetaLabel, { color: palette.muted }]}>PUAN</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={[styles.detailMetaValue, { color: palette.text }]}>
                          {viewingBook.rating?.toFixed(1) || '0.0'}
                        </Text>
                        <Star size={13} color={palette.amber} fill={palette.amber} />
                      </View>
                    </View>
                    <View style={[styles.detailDivider, { backgroundColor: palette.border }]} />
                    <View style={styles.detailMetaCell}>
                      <Text style={[styles.detailMetaLabel, { color: palette.muted }]}>SAYFA</Text>
                      <Text style={[styles.detailMetaValue, { color: palette.text }]}>
                        {viewingBook.pageCount || '-'}
                      </Text>
                    </View>
                    <View style={[styles.detailDivider, { backgroundColor: palette.border }]} />
                    <View style={styles.detailMetaCell}>
                      <Text style={[styles.detailMetaLabel, { color: palette.muted }]}>TÜR</Text>
                      <Text
                        style={[styles.detailMetaValue, { color: palette.text }]}
                        numberOfLines={1}
                      >
                        {viewingBook.tags?.[0] || '-'}
                      </Text>
                    </View>
                  </View>

                  {viewingBook.summaryImageUrls?.length > 0 || viewingBook.summaryImageUrl ? (
                    <View style={{ gap: 8 }}>
                      <Text style={[styles.blockLabel, { color: palette.violetText }]}>
                        KİTAP ÖZETİ
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 10 }}
                      >
                        {(
                          viewingBook.summaryImageUrls || [viewingBook.summaryImageUrl]
                        ).map((uri: string, idx: number) =>
                          uri ? (
                            <TouchableOpacity
                              key={idx}
                              onPress={() => setFullScreenImage(uri)}
                              style={[styles.summaryThumb, { borderColor: palette.border }]}
                            >
                              <Image source={{ uri }} style={styles.toReadCover} />
                            </TouchableOpacity>
                          ) : null
                        )}
                      </ScrollView>
                    </View>
                  ) : null}

                  <Text style={[styles.detailDesc, { color: palette.muted }]}>
                    {viewingBook.description || 'Bu kitap için açıklama bulunmuyor.'}
                  </Text>

                  <View style={styles.detailActions}>
                    {viewingBook.status === 'finished' ? (
                      <>
                        <TouchableOpacity
                          onPress={() => {
                            setIsBookDetailModalOpen(false);
                            handleUpdateStatus(viewingBook.id, 'reading', 0);
                          }}
                          style={[styles.detailBtn, { backgroundColor: palette.emerald }]}
                        >
                          <RotateCcw size={16} color="#FFFFFF" />
                          <Text style={styles.detailBtnText}>Tekrar Oku</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            setIsBookDetailModalOpen(false);
                            setChildBookToFinish(viewingBook);
                            setIsFinishChildModalOpen(true);
                          }}
                          style={[styles.detailBtn, { backgroundColor: palette.violet }]}
                        >
                          <Camera size={16} color="#FFFFFF" />
                          <Text style={styles.detailBtnText}>
                            {viewingBook.summaryImageUrls?.length || viewingBook.summaryImageUrl
                              ? 'Özet Güncelle'
                              : 'Özet Ekle'}
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <>
                        <TouchableOpacity
                          onPress={() => handleRemoveFromLibrary(viewingBook.id)}
                          style={[
                            styles.detailTrashBtn,
                            { backgroundColor: palette.dangerBg },
                          ]}
                        >
                          <Trash2 size={20} color={palette.danger} />
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            setIsBookDetailModalOpen(false);
                            router.push({
                              pathname: '/reading-session-play',
                              params: {
                                bookId: viewingBook.id,
                                memberId: selectedMember?.id as string,
                              },
                            });
                          }}
                          style={[styles.detailBtn, { backgroundColor: palette.violet }]}
                        >
                          <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
                          <Text style={styles.detailBtnText}>Oku</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            setIsBookDetailModalOpen(false);
                            handleUpdateStatus(viewingBook.id, 'finished', 100);
                          }}
                          style={[styles.detailBtn, { backgroundColor: palette.emerald }]}
                        >
                          <Check size={16} color="#FFFFFF" />
                          <Text style={styles.detailBtnText}>Okundu</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Book Cover Search Picker (Grid + Live Google Images) */}
      <CoverSearchModal
        visible={isCoverSearchOpen}
        initialQuery={`${viewingBook?.title || ''} ${viewingBook?.author || ''}`.trim()}
        bookTitle={viewingBook?.title}
        bookAuthor={viewingBook?.author}
        onSelectCover={handleApplySelectedCover}
        onClose={() => setIsCoverSearchOpen(false)}
      />

      {/* Smart Reusable Book Edit Modal */}
      <EditBookModal
        visible={isEditModalOpen}
        book={editingBook}
        allTags={allTags}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={(updated) => {
          setViewingBook((prev: any) =>
            prev && prev.id === editingBook?.id ? { ...prev, ...updated } : prev
          );
          setEditingBook((prev) => (prev ? { ...prev, ...updated } : prev));
        }}
      />

      {/* Quick Add Book Modal */}
      <Modal
        visible={isAddBookModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddBookModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsAddBookModalOpen(false)}
            />
            <View style={[styles.modalSheet, { backgroundColor: palette.surface, height: '90%' }]}>
              <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
                <View>
                  <Text style={[styles.modalTitle, { color: palette.text }]}>Yeni Kitap Ekle</Text>
                  <Text style={[styles.modalSubSmall, { color: palette.muted }]}>
                    {selectedMember
                      ? `${selectedMember.name} & aile kütüphanesi`
                      : 'Aile kütüphanesi arşivi'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAddBookModalOpen(false)}
                  style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
                >
                  <X size={18} color={palette.muted} />
                </TouchableOpacity>
              </View>
              {isAddBookModalOpen && (
              <NewBookForm
                onSubmit={handleAddBookFromTab}
                onCancel={() => setIsAddBookModalOpen(false)}
                allTags={allTags}
                books={allBooks}
                memberName={selectedMember?.name}
                defaultAddToMember={!!selectedMember}
              />
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Fullscreen Summary Image Modal */}
      <Modal
        visible={!!fullScreenImage}
        transparent
        animationType="fade"
        onRequestClose={() => setFullScreenImage(null)}
      >
        <View style={styles.fullImgModal}>
          <View style={styles.fullImgTop}>
            <TouchableOpacity
              onPress={() => {
                if (fullScreenImage) handleDeleteSummaryImage(fullScreenImage);
              }}
              style={[styles.fullImgBtn, { backgroundColor: 'rgba(225,29,72,0.85)' }]}
            >
              <Trash2 size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setFullScreenImage(null)}
              style={[styles.fullImgBtn, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
            >
              <X size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          {fullScreenImage ? (
            <Image
              source={{ uri: fullScreenImage }}
              style={styles.fullImgView}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </View>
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
  headerPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 39,
    paddingHorizontal: 12,
    borderRadius: 13,
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  quickChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 35,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickChipText: { fontSize: 11.5, fontWeight: '800' },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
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
  scrollContent: { paddingHorizontal: 18, paddingBottom: 140, gap: 18 },
  heroCard: { borderRadius: 24, padding: 18, gap: 14 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  heroAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  heroAddText: { color: '#047857', fontSize: 12, fontWeight: '800' },
  heroStatsRow: { flexDirection: 'row', gap: 8 },
  heroStatPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14,
    paddingVertical: 9,
    alignItems: 'center',
  },
  heroStatValue: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  heroStatLabel: { color: 'rgba(255,255,255,0.82)', fontSize: 10.5, fontWeight: '600' },
  sectionBlock: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 16.5, fontWeight: '800' },
  sectionCount: { fontSize: 12.5, fontWeight: '700' },
  pillLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  pillLinkText: { fontSize: 11.5, fontWeight: '800' },
  cardsColumn: { gap: 10 },
  readingCard: {
    flexDirection: 'row',
    gap: 13,
    padding: 13,
    borderRadius: 20,
    borderWidth: 1,
  },
  readingCover: { width: 78, height: 112, borderRadius: 12, resizeMode: 'cover' },
  readingInfo: { flex: 1, justifyContent: 'space-between', gap: 6 },
  bookTitle: { fontSize: 15, fontWeight: '800', lineHeight: 20 },
  bookAuthor: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  progressWrap: { gap: 4 },
  progressMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressPct: { fontSize: 13, fontWeight: '800' },
  progressPages: { fontSize: 11, fontWeight: '600' },
  progressTrack: { height: 7, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  readingActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  playBtn: {
    flex: 1,
    height: 36,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  playBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  smallIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toReadGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  toReadItem: { width: '31.2%', gap: 5 },
  toReadCoverWrap: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  toReadCover: { width: '100%', height: '100%', resizeMode: 'cover' },
  startBadgeWrap: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    right: 6,
    borderRadius: 9,
    overflow: 'hidden',
  },
  startBadge: {
    paddingVertical: 5,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  libEmptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.26,
    shadowRadius: 10,
    elevation: 5,
  },
  startBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  toReadTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  toReadAuthor: { fontSize: 10.5, fontWeight: '500', textAlign: 'center' },
  finishedItem: { width: 96, gap: 5 },
  finishedCoverWrap: {
    width: 96,
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  doneCheckCircle: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  perfCard: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 12 },
  perfHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  perfTitle: { fontSize: 15.5, fontWeight: '800' },
  periodSwitch: { flexDirection: 'row', padding: 3, borderRadius: 12, gap: 2 },
  periodBtn: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9 },
  periodBtnText: { fontSize: 11.5, fontWeight: '700' },
  goalBarsWrap: { gap: 10 },
  goalLabel: { fontSize: 11.5, fontWeight: '600' },
  goalVal: { fontSize: 11.5, fontWeight: '800' },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 5,
    borderRadius: 13,
  },
  weekNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekNavCenter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weekNavLabel: { fontSize: 12.5, fontWeight: '700' },
  todayMiniPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99 },
  todayMiniText: { fontSize: 10, fontWeight: '800' },
  chartArea: {
    height: 145,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 18,
    position: 'relative',
  },
  targetDashedLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    zIndex: 5,
  },
  targetLineLabel: {
    position: 'absolute',
    right: 0,
    top: -12,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 4,
  },
  chartCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  barValText: { fontSize: 10, fontWeight: '700', marginBottom: 3 },
  barWeekly: { width: 22, borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  barMonthly: { width: 13, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  barDayText: { fontSize: 10, fontWeight: '700', marginTop: 6 },
  barMonthText: { fontSize: 10, fontWeight: '700', marginTop: 6 },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 12, fontWeight: '500', textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  modalSubSmall: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { padding: 20, paddingBottom: 34, gap: 14 },
  modalBookSub: { fontSize: 13.5, fontWeight: '600', textAlign: 'center' },
  blockLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  inputBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14.5,
    fontWeight: '700',
  },
  quickIncrementRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  quickIncBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  quickIncText: { fontSize: 13, fontWeight: '800' },
  primaryBtn: {
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  emptyHistory: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 15,
    padding: 12,
  },
  historyTitle: { fontSize: 14, fontWeight: '700' },
  historyMeta: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  pagesPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  pagesPillText: { fontSize: 11.5, fontWeight: '800' },
  delHistoryBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingPhotoBox: { width: 88, height: 118, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  removePendingBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(225,29,72,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBtnRow: { flexDirection: 'row', gap: 10 },
  photoPickBtn: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  photoPickText: { fontSize: 14, fontWeight: '700' },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'flex-end' },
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
  sheetItemText: { fontSize: 14.5, fontWeight: '700' },
  detailBanner: {
    height: 240,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  detailBgBlur: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.45 },
  detailDarkOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.22)' },
  detailCover: { width: 120, height: 176, borderRadius: 12, zIndex: 2 },
  detailCoverActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  coverActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  coverActionText: { fontSize: 12, fontWeight: '700' },
  detailCloseBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 5,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBody: { padding: 20, gap: 14 },
  detailTitle: { fontSize: 21, fontWeight: '800', textAlign: 'center' },
  detailAuthor: { fontSize: 15, fontWeight: '700', textAlign: 'center', marginTop: -8 },
  detailMetaBar: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
  },
  detailMetaCell: { flex: 1, alignItems: 'center', gap: 3 },
  detailMetaLabel: { fontSize: 10, fontWeight: '800' },
  detailMetaValue: { fontSize: 15, fontWeight: '800' },
  detailDivider: { width: 1, height: '75%', alignSelf: 'center' },
  summaryThumb: { width: 180, height: 220, borderRadius: 14, overflow: 'hidden', borderWidth: 1 },
  detailDesc: { fontSize: 14, lineHeight: 21 },
  detailActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  detailTrashBtn: {
    width: 50,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBtn: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  detailBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  fullImgModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImgTop: {
    position: 'absolute',
    top: 48,
    right: 20,
    flexDirection: 'row',
    gap: 10,
    zIndex: 10,
  },
  fullImgBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImgView: { width: '94%', height: '80%' },
});
