import DateTimePicker from '@react-native-community/datetimepicker';
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  compareAsc,
  differenceInDays,
  endOfMonth,
  endOfWeek,
  format,
  getDate,
  getMonth,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  isValid,
  isWithinInterval,
  parseISO,
  setDate,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { tr } from 'date-fns/locale';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import {
  Bell,
  Briefcase,
  Calendar as CalendarIcon,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  Gift,
  Heart,
  List,
  MapPin,
  Plane,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Chip, HeaderAction, ScreenHeader, SegmentedControl, TextField } from '../components/ui';
import { useAppTheme } from '../constants/theme';
import { Bill, CalendarEvent } from '../lib/data';
import {
  addCalendarEvent,
  deleteCalendarEvent,
  onBillsUpdate,
  onCalendarEventsUpdate,
  updateCalendarEvent,
} from '../lib/dataService';

type ViewMode = 'month' | 'week' | 'agenda';
type CategoryFilter =
  | 'all'
  | 'Aile'
  | 'Doğum Günü'
  | 'Tatil'
  | 'Sağlık'
  | 'İş'
  | 'recurring'
  | 'bills';

type CategoryDef = {
  name: string;
  colorClass: string;
  hex: string;
  softBgLight: string;
  softBgDark: string;
  icon: 'heart' | 'gift' | 'plane' | 'health' | 'work' | 'sparkles';
};

const CATEGORIES: CategoryDef[] = [
  {
    name: 'Aile',
    colorClass: 'bg-purple-500',
    hex: '#7C3AED',
    softBgLight: '#F3E8FF',
    softBgDark: 'rgba(124, 58, 237, 0.22)',
    icon: 'heart',
  },
  {
    name: 'Doğum Günü',
    colorClass: 'bg-rose-500',
    hex: '#EC4899',
    softBgLight: '#FCE7F3',
    softBgDark: 'rgba(236, 72, 153, 0.22)',
    icon: 'gift',
  },
  {
    name: 'Tatil',
    colorClass: 'bg-emerald-500',
    hex: '#10B981',
    softBgLight: '#D1FAE5',
    softBgDark: 'rgba(16, 185, 129, 0.22)',
    icon: 'plane',
  },
  {
    name: 'Sağlık',
    colorClass: 'bg-amber-500',
    hex: '#F59E0B',
    softBgLight: '#FEF3C7',
    softBgDark: 'rgba(245, 158, 11, 0.22)',
    icon: 'health',
  },
  {
    name: 'İş',
    colorClass: 'bg-blue-500',
    hex: '#3B82F6',
    softBgLight: '#DBEAFE',
    softBgDark: 'rgba(59, 130, 246, 0.22)',
    icon: 'work',
  },
  {
    name: 'Genel',
    colorClass: 'bg-slate-500',
    hex: '#64748B',
    softBgLight: '#F1F5F9',
    softBgDark: 'rgba(100, 116, 139, 0.24)',
    icon: 'sparkles',
  },
];

const QUICK_TEMPLATES: Array<{
  label: string;
  emoji: string;
  title: string;
  category: string;
  recurrence: 'one-time' | 'monthly' | 'yearly';
  reminderMinutes: number;
  startTime?: string;
}> = [
  {
    label: 'Doğum Günü',
    emoji: '🎂',
    title: 'Doğum Günü Kutlaması',
    category: 'Doğum Günü',
    recurrence: 'yearly',
    reminderMinutes: 1440,
    startTime: '19:00',
  },
  {
    label: 'Doktor Kontrolü',
    emoji: '🩺',
    title: 'Doktor Randevusu',
    category: 'Sağlık',
    recurrence: 'one-time',
    reminderMinutes: 60,
    startTime: '10:00',
  },
  {
    label: 'Aile Pikniği',
    emoji: '🧺',
    title: 'Aile Buluşması',
    category: 'Aile',
    recurrence: 'one-time',
    reminderMinutes: 60,
    startTime: '13:00',
  },
  {
    label: 'Tatile Gidiş',
    emoji: '✈️',
    title: 'Aile Tatili',
    category: 'Tatil',
    recurrence: 'one-time',
    reminderMinutes: 1440,
    startTime: '09:00',
  },
  {
    label: 'Toplantı',
    emoji: '💼',
    title: 'Önemli Toplantı',
    category: 'İş',
    recurrence: 'one-time',
    reminderMinutes: 15,
    startTime: '14:00',
  },
];

const REMINDER_OPTIONS = [
  { label: 'Kapalı', short: 'Kapalı', value: 0 },
  { label: '5 Dk Önce', short: '5 dk', value: 5 },
  { label: '15 Dk Önce', short: '15 dk', value: 15 },
  { label: '30 Dk Önce', short: '30 dk', value: 30 },
  { label: '1 Saat Önce', short: '1 sa', value: 60 },
  { label: '1 Gün Önce', short: '1 gün', value: 1440 },
];

type ProcessedEvent = CalendarEvent & {
  displayDate: Date;
  daysLeft: number;
  isVirtual: boolean;
  originalBill?: Bill;
};

const safeParseISO = (dateStr?: string): Date | null => {
  if (!dateStr) return null;
  try {
    const parsed = parseISO(dateStr);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const safeParseTime = (timeStr?: string): Date => {
  const base = new Date();
  if (!timeStr || !timeStr.includes(':')) return base;
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isNaN(h) && !Number.isNaN(m)) {
    base.setHours(h, m, 0, 0);
  }
  return base;
};

export default function CalendarScreen() {
  const router = useRouter();
  const { theme, isDark, colors } = useAppTheme();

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
    pink: '#EC4899',
    danger: theme.semantic.danger,
    dangerBg: isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)',
    emerald: theme.semantic.success,
    emeraldBg: isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)',
    amber: theme.semantic.warning,
    amberBg: isDark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.1)',
  };

  // Core data state
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  // View & navigation state
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('all');

  // Add/Edit bottom-sheet modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [saving, setSaving] = useState(false);

  // Quick action sheet for tap / long-press
  const [actionTarget, setActionTarget] = useState<ProcessedEvent | null>(null);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formRecurrence, setFormRecurrence] = useState<'one-time' | 'monthly' | 'yearly'>('one-time');
  const [formStartDate, setFormStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [formStartTime, setFormStartTime] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formEndTime, setFormEndTime] = useState('');
  const [formCategory, setFormCategory] = useState('Aile');
  const [formColor, setFormColor] = useState('bg-purple-500 text-white');
  const [formReminder, setFormReminder] = useState<number>(60);
  const [formLocation, setFormLocation] = useState('');

  // Native picker toggles
  const [activePicker, setActivePicker] = useState<
    null | 'startDate' | 'startTime' | 'endDate' | 'endTime'
  >(null);

  useEffect(() => {
    let unsubEvents: (() => void) | undefined;
    let unsubBills: (() => void) | undefined;

    try {
      unsubEvents = onCalendarEventsUpdate((data) => {
        setCalendarEvents(data);
        setLoading(false);
      });
      unsubBills = onBillsUpdate((data) => {
        setBills(data);
      });
    } catch (err) {
      console.warn('Calendar subscription error:', err);
      setLoading(false);
    }

    return () => {
      if (typeof unsubEvents === 'function') unsubEvents();
      if (typeof unsubBills === 'function') unsubBills();
    };
  }, []);

  // Resolve colors & category icon seamlessly across legacy and new events
  const resolveCategoryVisual = (event: {
    color?: string;
    category?: string;
    isVirtual?: boolean;
  }) => {
    if (event.isVirtual) {
      return {
        hex: '#E11D48',
        softBg: palette.dangerBg,
        label: 'Fatura',
        icon: 'bill' as const,
      };
    }

    const catLower = (event.category || '').toLowerCase();
    const colorLower = (event.color || '').toLowerCase();

    if (catLower.includes('doğum') || colorLower.includes('rose-500') || colorLower.includes('pink')) {
      const c = CATEGORIES[1];
      return {
        hex: c.hex,
        softBg: isDark ? c.softBgDark : c.softBgLight,
        label: event.category || c.name,
        icon: c.icon,
      };
    }
    if (catLower.includes('aile') || colorLower.includes('purple-500') || colorLower.includes('violet')) {
      const c = CATEGORIES[0];
      return {
        hex: c.hex,
        softBg: isDark ? c.softBgDark : c.softBgLight,
        label: event.category || c.name,
        icon: c.icon,
      };
    }
    if (catLower.includes('tatil') || colorLower.includes('emerald-500')) {
      const c = CATEGORIES[2];
      return {
        hex: c.hex,
        softBg: isDark ? c.softBgDark : c.softBgLight,
        label: event.category || c.name,
        icon: c.icon,
      };
    }
    if (catLower.includes('sağlık') || colorLower.includes('amber-500')) {
      const c = CATEGORIES[3];
      return {
        hex: c.hex,
        softBg: isDark ? c.softBgDark : c.softBgLight,
        label: event.category || c.name,
        icon: c.icon,
      };
    }
    if (catLower.includes('iş') || catLower.includes('okul') || colorLower.includes('blue-500')) {
      const c = CATEGORIES[4];
      return {
        hex: c.hex,
        softBg: isDark ? c.softBgDark : c.softBgLight,
        label: catLower.includes('okul') ? 'İş' : event.category || c.name,
        icon: c.icon,
      };
    }

    const fallback = CATEGORIES[5];
    return {
      hex: fallback.hex,
      softBg: isDark ? fallback.softBgDark : fallback.softBgLight,
      label: event.category || 'Genel',
      icon: fallback.icon,
    };
  };

  const renderCategoryIcon = (
    iconType: 'heart' | 'gift' | 'plane' | 'health' | 'work' | 'sparkles' | 'bill',
    color: string,
    size = 18
  ) => {
    switch (iconType) {
      case 'heart':
        return <Heart size={size} color={color} />;
      case 'gift':
        return <Gift size={size} color={color} />;
      case 'plane':
        return <Plane size={size} color={color} />;
      case 'health':
        return <Stethoscope size={size} color={color} />;
      case 'work':
        return <Briefcase size={size} color={color} />;
      case 'bill':
        return <CreditCard size={size} color={color} />;
      default:
        return <Sparkles size={size} color={color} />;
    }
  };

  const matchesCategoryFilter = (event: ProcessedEvent) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'recurring') {
      return event.recurrence === 'monthly' || event.recurrence === 'yearly';
    }
    if (activeFilter === 'bills') {
      return event.isVirtual;
    }
    const vis = resolveCategoryVisual(event);
    if (activeFilter === 'İş') {
      return vis.icon === 'work';
    }
    return (event.category || '').toLowerCase() === activeFilter.toLowerCase();
  };

  // Normalize all events + unpaid bills into ProcessedEvent[]
  const { processedEvents, upcomingEvents, nextSpotlight, stats } = useMemo(() => {
    const today = startOfDay(new Date());

    const normEvents: ProcessedEvent[] = [];
    for (const e of calendarEvents) {
      const originalDate = safeParseISO(e.startDate);
      if (!originalDate) continue;

      let nextOccurrence = startOfDay(originalDate);

      if (isBefore(nextOccurrence, today)) {
        if (e.recurrence === 'monthly') {
          const daysInCurrentMonth = endOfMonth(today).getDate();
          const targetDay = Math.min(getDate(originalDate), daysInCurrentMonth);
          const candidate = setDate(new Date(today.getFullYear(), today.getMonth(), 1), targetDay);
          if (isBefore(candidate, today)) {
            const nextMon = addMonths(new Date(today.getFullYear(), today.getMonth(), 1), 1);
            const nextMonDays = endOfMonth(nextMon).getDate();
            nextOccurrence = setDate(nextMon, Math.min(getDate(originalDate), nextMonDays));
          } else {
            nextOccurrence = candidate;
          }
        } else if (e.recurrence === 'yearly') {
          const candidate = new Date(today.getFullYear(), getMonth(originalDate), getDate(originalDate));
          nextOccurrence = isBefore(candidate, today) ? addYears(candidate, 1) : candidate;
        }
      }

      normEvents.push({
        ...e,
        displayDate: nextOccurrence,
        daysLeft: differenceInDays(nextOccurrence, today),
        isVirtual: false,
      });
    }

    const virtualBills: ProcessedEvent[] = [];
    for (const b of bills) {
      if (b.isPaid) continue;
      const due = safeParseISO(b.dueDate);
      if (!due) continue;
      const dueDay = startOfDay(due);

      virtualBills.push({
        id: `bill-${b.id}`,
        familyId: b.familyId,
        title: `${b.title} Faturası`,
        startDate: b.dueDate,
        category: 'Fatura',
        recurrence: 'one-time',
        color: 'bg-rose-500 text-white',
        displayDate: dueDay,
        daysLeft: differenceInDays(dueDay, today),
        isVirtual: true,
        originalBill: b,
      });
    }

    const allEvents = [...normEvents, ...virtualBills];
    const query = searchQuery.trim().toLowerCase();

    const filteredUpcoming = allEvents
      .filter((e) => {
        const matchesSearch =
          !query ||
          e.title.toLowerCase().includes(query) ||
          (e.location || '').toLowerCase().includes(query) ||
          (e.category || '').toLowerCase().includes(query);

        const isUpcoming =
          e.recurrence !== 'one-time' ||
          isAfter(e.displayDate, today) ||
          isSameDay(e.displayDate, today) ||
          (e.endDate
            ? (() => {
                const ed = safeParseISO(e.endDate);
                return ed ? isAfter(ed, today) || isSameDay(ed, today) : false;
              })()
            : false);

        return matchesSearch && isUpcoming && matchesCategoryFilter(e);
      })
      .sort((a, b) => {
        const dateCmp = compareAsc(a.displayDate, b.displayDate);
        if (dateCmp !== 0) return dateCmp;
        return (a.startTime || '23:59').localeCompare(b.startTime || '23:59');
      });

    // Global next spotlight event (unfiltered by category chip so hero stays helpful)
    const spotlightPool = allEvents
      .filter((e) => e.daysLeft >= 0)
      .sort((a, b) => compareAsc(a.displayDate, b.displayDate));

    const todayCount = allEvents.filter((e) => e.daysLeft === 0).length;
    const monthCount = allEvents.filter(
      (e) => e.daysLeft >= 0 && isSameMonth(e.displayDate, new Date())
    ).length;

    return {
      processedEvents: allEvents,
      upcomingEvents: filteredUpcoming,
      nextSpotlight: spotlightPool[0] || null,
      stats: {
        today: todayCount,
        thisMonth: monthCount,
        upcoming: spotlightPool.length,
      },
    };
  }, [calendarEvents, bills, searchQuery, activeFilter, isDark]);

  // Dynamic month grid covering exact weeks of currentDate's month
  const displayedDaysMonth = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    const days: Date[] = [];
    let cursor = start;
    while (!isAfter(cursor, end)) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [currentDate]);

  const displayedDaysWeek = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [currentDate]);

  const getEventsForDay = (day: Date, applyFilter = false): ProcessedEvent[] => {
    const targetDay = startOfDay(day);
    const query = searchQuery.trim().toLowerCase();

    return processedEvents
      .filter((event) => {
        if (applyFilter && !matchesCategoryFilter(event)) return false;
        if (
          applyFilter &&
          query &&
          !event.title.toLowerCase().includes(query) &&
          !(event.location || '').toLowerCase().includes(query)
        ) {
          return false;
        }

        const eventStart = safeParseISO(event.startDate);
        if (!eventStart) return false;
        const startDay = startOfDay(eventStart);
        if (isBefore(targetDay, startDay)) return false;

        switch (event.recurrence) {
          case 'one-time': {
            if (event.endDate) {
              const eventEnd = safeParseISO(event.endDate);
              if (eventEnd && !isBefore(startOfDay(eventEnd), startDay)) {
                return isWithinInterval(targetDay, {
                  start: startDay,
                  end: startOfDay(eventEnd),
                });
              }
            }
            return isSameDay(startDay, targetDay);
          }
          case 'monthly':
            return getDate(startDay) === getDate(targetDay);
          case 'yearly':
            return (
              getDate(startDay) === getDate(targetDay) &&
              getMonth(startDay) === getMonth(targetDay)
            );
          default:
            return false;
        }
      })
      .sort((a, b) => (a.startTime || '23:59').localeCompare(b.startTime || '23:59'));
  };

  const selectedDayEvents = useMemo(
    () => getEventsForDay(selectedDate, true),
    [selectedDate, processedEvents, activeFilter, searchQuery]
  );

  // Navigation handlers
  const handlePrevPeriod = () => {
    if (viewMode === 'month') setCurrentDate((d) => addMonths(d, -1));
    else if (viewMode === 'week') setCurrentDate((d) => addWeeks(d, -1));
  };

  const handleNextPeriod = () => {
    if (viewMode === 'month') setCurrentDate((d) => addMonths(d, 1));
    else if (viewMode === 'week') setCurrentDate((d) => addWeeks(d, 1));
  };

  const handleJumpToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  // Modal helpers
  const openAddModal = (prefillDate?: Date) => {
    const baseDate = prefillDate || selectedDate || new Date();
    setEditingEvent(null);
    setFormTitle('');
    setFormRecurrence('one-time');
    setFormStartDate(format(baseDate, 'yyyy-MM-dd'));
    setFormStartTime('');
    setFormEndDate('');
    setFormEndTime('');
    setFormCategory('Aile');
    setFormColor('bg-purple-500 text-white');
    setFormReminder(60);
    setFormLocation('');
    setActivePicker(null);
    setIsModalOpen(true);
  };

  const openEditModal = (event: CalendarEvent) => {
    setEditingEvent(event);
    setFormTitle(event.title);
    setFormRecurrence(event.recurrence);
    setFormStartDate(event.startDate);
    setFormStartTime(event.startTime || '');
    setFormEndDate(event.endDate || '');
    setFormEndTime(event.endTime || '');
    const cat = event.category === 'İş/Okul' ? 'İş' : event.category || 'Aile';
    setFormCategory(cat);
    setFormColor(event.color || 'bg-purple-500 text-white');
    setFormReminder(event.reminderMinutes ?? 0);
    setFormLocation(event.location || '');
    setActivePicker(null);
    setIsModalOpen(true);
  };

  const openDuplicateModal = (event: CalendarEvent) => {
    setEditingEvent(null);
    setFormTitle(event.title);
    setFormRecurrence(event.recurrence);
    setFormStartDate(format(selectedDate, 'yyyy-MM-dd'));
    setFormStartTime(event.startTime || '');
    setFormEndDate('');
    setFormEndTime(event.endTime || '');
    const cat = event.category === 'İş/Okul' ? 'İş' : event.category || 'Aile';
    setFormCategory(cat);
    setFormColor(event.color || 'bg-purple-500 text-white');
    setFormReminder(event.reminderMinutes ?? 0);
    setFormLocation(event.location || '');
    setActivePicker(null);
    setIsModalOpen(true);
  };

  const applyTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    const catDef = CATEGORIES.find((c) => c.name === tpl.category) || CATEGORIES[0];
    setFormTitle(tpl.title);
    setFormCategory(catDef.name);
    setFormColor(`${catDef.colorClass} text-white`);
    setFormRecurrence(tpl.recurrence);
    setFormReminder(tpl.reminderMinutes);
    if (tpl.startTime) setFormStartTime(tpl.startTime);
  };

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleSaveEvent = async () => {
    const cleanTitle = formTitle.trim();
    if (!cleanTitle) {
      notify('Eksik Bilgi', 'Lütfen etkinlik başlığı girin.');
      return;
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(formStartDate)) {
      notify('Geçersiz Tarih', 'Lütfen geçerli bir başlangıç tarihi seçin.');
      return;
    }

    if (formEndDate && formRecurrence === 'one-time') {
      const sd = safeParseISO(formStartDate);
      const ed = safeParseISO(formEndDate);
      if (sd && ed && isBefore(ed, sd)) {
        notify('Tarih Hatası', 'Bitiş tarihi başlangıç tarihinden önce olamaz.');
        return;
      }
    }

    setSaving(true);
    try {
      if (editingEvent) {
        await updateCalendarEvent(editingEvent.id, {
          title: cleanTitle,
          recurrence: formRecurrence,
          startDate: formStartDate,
          startTime: formStartTime || '',
          endDate: formRecurrence === 'one-time' ? formEndDate || '' : '',
          endTime: formRecurrence === 'one-time' ? formEndTime || '' : '',
          category: formCategory,
          color: formColor,
          reminderMinutes: formReminder,
          location: formLocation.trim() || '',
        });
      } else {
        await addCalendarEvent({
          title: cleanTitle,
          recurrence: formRecurrence,
          startDate: formStartDate,
          startTime: formStartTime || undefined,
          endDate: formRecurrence === 'one-time' && formEndDate ? formEndDate : undefined,
          endTime: formRecurrence === 'one-time' && formEndTime ? formEndTime : undefined,
          category: formCategory,
          color: formColor,
          reminderMinutes: formReminder,
          location: formLocation.trim() || undefined,
        });
      }
      setIsModalOpen(false);
    } catch (e) {
      console.warn('Error saving event:', e);
      notify('Hata', 'Etkinlik kaydedilirken bir sorun oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteEvent = (event: CalendarEvent) => {
    const runDelete = async () => {
      try {
        await deleteCalendarEvent(event.id);
        setIsModalOpen(false);
        setActionTarget(null);
      } catch (e) {
        console.warn('Delete error:', e);
        notify('Hata', 'Etkinlik silinemedi.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`"${event.title}" takvimden silinsin mi?`)) void runDelete();
      return;
    }
    Alert.alert(
      'Etkinliği Sil',
      `"${event.title}" takvimden silinsin mi?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => { void runDelete(); },
        },
      ]
    );
  };

  const getCountdownMeta = (days: number) => {
    if (days < 0) return { label: 'Geçti', bg: palette.dangerBg, text: palette.danger };
    if (days === 0) return { label: 'Bugün!', bg: palette.emerald, text: '#FFFFFF' };
    if (days === 1) return { label: 'Yarın', bg: palette.amber, text: '#FFFFFF' };
    return {
      label: `${days} gün kaldı`,
      bg: palette.surfaceSubtle,
      text: palette.muted,
    };
  };

  const formatReminderShort = (minutes?: number) => {
    if (!minutes || minutes <= 0) return null;
    const found = REMINDER_OPTIONS.find((r) => r.value === minutes);
    if (found) return found.short;
    if (minutes >= 1440) return `${Math.round(minutes / 1440)} gün`;
    if (minutes >= 60) return `${Math.round(minutes / 60)} sa`;
    return `${minutes} dk`;
  };

  const renderEventCard = (event: ProcessedEvent) => {
    const vis = resolveCategoryVisual(event);
    const countdown = getCountdownMeta(event.daysLeft);
    const reminderShort = formatReminderShort(event.reminderMinutes);

    return (
      <TouchableOpacity
        key={event.id}
        activeOpacity={0.85}
        onPress={() => {
          if (event.isVirtual) {
            router.push('/bills');
          } else {
            openEditModal(event);
          }
        }}
        onLongPress={() => {
          if (!event.isVirtual) setActionTarget(event);
        }}
        style={[
          styles.eventCard,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={[styles.eventAccentBar, { backgroundColor: vis.hex }]} />

        <View style={[styles.eventIconBox, { backgroundColor: vis.softBg }]}>
          {renderCategoryIcon(vis.icon, vis.hex, 19)}
        </View>

        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.eventTitle, { color: palette.text }]} numberOfLines={1}>
              {event.title}
            </Text>
            <View style={[styles.countdownPill, { backgroundColor: countdown.bg }]}>
              <Text style={[styles.countdownText, { color: countdown.text }]}>
                {countdown.label}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={[styles.metaChip, { backgroundColor: palette.surfaceSubtle }]}>
              <CalendarIcon size={11} color={palette.muted} />
              <Text style={[styles.metaChipText, { color: palette.muted }]}>
                {format(event.displayDate, 'd MMM EEE', { locale: tr })}
                {event.endDate && event.endDate !== event.startDate
                  ? ` → ${format(safeParseISO(event.endDate) || event.displayDate, 'd MMM', {
                      locale: tr,
                    })}`
                  : ''}
              </Text>
            </View>

            {event.startTime ? (
              <View style={[styles.metaChip, { backgroundColor: palette.surfaceSubtle }]}>
                <Clock size={11} color={palette.muted} />
                <Text style={[styles.metaChipText, { color: palette.muted }]}>
                  {event.startTime}
                  {event.endTime ? ` - ${event.endTime}` : ''}
                </Text>
              </View>
            ) : null}

            {event.recurrence !== 'one-time' ? (
              <View style={[styles.metaChip, { backgroundColor: palette.accentLight }]}>
                <Repeat size={11} color={palette.accentText} />
                <Text style={[styles.metaChipText, { color: palette.accentText }]}>
                  {event.recurrence === 'monthly' ? 'Her Ay' : 'Her Yıl'}
                </Text>
              </View>
            ) : null}

            {reminderShort ? (
              <View style={[styles.metaChip, { backgroundColor: palette.amberBg }]}>
                <Bell size={11} color={palette.amber} />
                <Text style={[styles.metaChipText, { color: palette.amber }]}>{reminderShort}</Text>
              </View>
            ) : null}

            {event.location ? (
              <View style={[styles.metaChip, { backgroundColor: palette.surfaceSubtle }]}>
                <MapPin size={11} color={palette.muted} />
                <Text style={[styles.metaChipText, { color: palette.muted }]} numberOfLines={1}>
                  {event.location}
                </Text>
              </View>
            ) : null}

            {event.isVirtual && event.originalBill ? (
              <View style={[styles.metaChip, { backgroundColor: palette.dangerBg }]}>
                <Text style={[styles.metaChipText, { color: palette.danger }]}>
                  ₺{event.originalBill.amount} • Faturaya Git
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCalendarSurface = () => {
    const weekHeaders = Array.from({ length: 7 }, (_, i) =>
      format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i), 'EEEEEE', { locale: tr })
    );

    const daysToRender = viewMode === 'month' ? displayedDaysMonth : displayedDaysWeek;
    const weeksCount = Math.ceil(daysToRender.length / 7);

    return (
      <View
        style={[
          styles.calendarCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        {/* Month / Week Navigator */}
        <View style={styles.calendarNav}>
          <TouchableOpacity
            onPress={handlePrevPeriod}
            style={[styles.navArrowBtn, { backgroundColor: palette.surfaceSubtle }]}
          >
            <ChevronLeft size={18} color={palette.text} />
          </TouchableOpacity>

          <TouchableOpacity onPress={handleJumpToday} activeOpacity={0.7} style={styles.navTitleWrap}>
            <Text style={[styles.navTitle, { color: palette.text }]}>
              {format(currentDate, 'MMMM yyyy', { locale: tr })}
            </Text>
            {!isSameMonth(currentDate, new Date()) || !isToday(selectedDate) ? (
              <View style={[styles.todayPill, { backgroundColor: palette.accentLight }]}>
                <Text style={[styles.todayPillText, { color: palette.accentText }]}>Bugüne Dön</Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleNextPeriod}
            style={[styles.navArrowBtn, { backgroundColor: palette.surfaceSubtle }]}
          >
            <ChevronRight size={18} color={palette.text} />
          </TouchableOpacity>
        </View>

        {/* Weekday Headers */}
        <View style={styles.weekHeaderRow}>
          {weekHeaders.map((label, idx) => (
            <View key={idx} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={[styles.weekHeaderText, { color: palette.subtle }]}>{label}</Text>
            </View>
          ))}
        </View>

        {/* Days Grid */}
        {Array.from({ length: weeksCount }).map((_, rowIdx) => (
          <View key={rowIdx} style={styles.weekRow}>
            {daysToRender.slice(rowIdx * 7, rowIdx * 7 + 7).map((day) => {
              const isSelected = isSameDay(day, selectedDate);
              const isDayToday = isToday(day);
              const inCurrentMonth = viewMode === 'week' || isSameMonth(day, currentDate);
              const dayEvents = getEventsForDay(day, false);

              return (
                <TouchableOpacity
                  key={day.toISOString()}
                  onPress={() => {
                    setSelectedDate(day);
                    if (!isSameMonth(day, currentDate)) {
                      setCurrentDate(day);
                    }
                  }}
                  activeOpacity={0.75}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: palette.accent },
                    !isSelected &&
                      isDayToday && {
                        borderWidth: 1.5,
                        borderColor: palette.accent,
                        backgroundColor: palette.accentLight,
                      },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      {
                        color: isSelected
                          ? '#FFFFFF'
                          : !inCurrentMonth
                          ? palette.subtle
                          : isDayToday
                          ? palette.accentText
                          : palette.text,
                        opacity: !inCurrentMonth && !isSelected ? 0.45 : 1,
                      },
                    ]}
                  >
                    {format(day, 'd')}
                  </Text>

                  <View style={styles.dotRow}>
                    {dayEvents.slice(0, 3).map((ev, i) => {
                      const vis = resolveCategoryVisual(ev);
                      return (
                        <View
                          key={ev.id + i}
                          style={[
                            styles.eventDot,
                            { backgroundColor: isSelected ? '#FFFFFF' : vis.hex },
                          ]}
                        />
                      );
                    })}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    );
  };

  const filterChips: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: 'Tümü' },
    { id: 'Aile', label: 'Aile' },
    { id: 'Doğum Günü', label: 'Doğum Günü' },
    { id: 'Tatil', label: 'Tatil' },
    { id: 'Sağlık', label: 'Sağlık' },
    { id: 'İş', label: 'İş' },
    { id: 'recurring', label: 'Tekrarlı' },
    { id: 'bills', label: 'Faturalar' },
  ];

  return (
    <View style={[styles.safe, { backgroundColor: palette.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title="Etkinlikler"
        subtitle="Aile takvimi & hatırlatıcılar"
        icon={<CalendarDays size={19} color="#FFFFFF" />}
        iconColors={['#6366f1', '#7c3aed']}
        onBack={() => router.back()}
        right={
          <>
            <HeaderAction
              onPress={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              label={searchOpen ? 'Aramayı kapat' : 'Etkinliklerde ara'}
              tint={colors.primary}
              variant={searchOpen ? 'solid' : 'soft'}
            >
              {searchOpen ? (
                <X size={18} color="#FFFFFF" />
              ) : (
                <Search size={18} color={colors.primary} />
              )}
            </HeaderAction>
            <HeaderAction onPress={() => openAddModal()} label="Yeni etkinlik ekle" tint={colors.primary} variant="solid">
              <Plus size={19} color="#FFFFFF" />
            </HeaderAction>
          </>
        }
      />

      {/* Expandable Search Bar */}
      {searchOpen ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <TextField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Etkinlik veya konum ara..."
            icon={<Search size={16} color={theme.textMuted} />}
            right={
              searchQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8} accessibilityLabel="Aramayı temizle">
                  <X size={16} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null
            }
            autoFocus
            containerStyle={{ marginBottom: 0 }}
          />
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={palette.accent} />
          <Text style={[styles.loaderText, { color: palette.muted }]}>Takvim yükleniyor...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Sıradaki Etkinlik Özeti */}
          <LinearGradient
            colors={isDark ? ['#312e81', '#4c1d95'] : ['#6366f1', '#7c3aed']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 24,
              padding: 16,
              gap: 12,
              shadowColor: '#4f46e5',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: isDark ? 0.4 : 0.24,
              shadowRadius: 16,
              elevation: 6,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 99,
                }}
              >
                <Sparkles size={12} color="#FDE68A" />
                <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.5 }}>
                  SIRADAKİ ETKİNLİK
                </Text>
              </View>

              {nextSpotlight ? (
                <View style={{ backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 }}>
                  <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '900' }}>
                    {nextSpotlight.daysLeft === 0
                      ? 'Bugün!'
                      : nextSpotlight.daysLeft === 1
                      ? 'Yarın'
                      : `${nextSpotlight.daysLeft} gün kaldı`}
                  </Text>
                </View>
              ) : null}
            </View>

            {nextSpotlight ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => {
                  if (nextSpotlight.isVirtual) router.push('/bills');
                  else openEditModal(nextSpotlight);
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: -0.3 }} numberOfLines={1}>
                  {nextSpotlight.title}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.84)', fontSize: 12, fontWeight: '600', marginTop: 2 }} numberOfLines={1}>
                  {format(nextSpotlight.displayDate, 'd MMMM EEEE', { locale: tr })}
                  {nextSpotlight.startTime ? ` • ${nextSpotlight.startTime}` : ''}
                  {nextSpotlight.location ? ` • ${nextSpotlight.location}` : ''}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity activeOpacity={0.9} onPress={() => openAddModal()}>
                <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: -0.3 }}>
                  Takvim şu an boş ✨
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.84)', fontSize: 12, fontWeight: '600', marginTop: 2 }}>
                  Aile planı veya doğum günü eklemek için dokunun
                </Text>
              </TouchableOpacity>
            )}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { value: stats.today, label: 'Bugün' },
                { value: stats.thisMonth, label: 'Bu Ay' },
                { value: stats.upcoming, label: 'Yaklaşan' },
              ].map((s) => (
                <View
                  key={s.label}
                  style={{
                    flex: 1,
                    backgroundColor: 'rgba(255,255,255,0.13)',
                    borderRadius: 14,
                    paddingVertical: 8,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.12)',
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '900' }}>{s.value}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800' }}>{s.label}</Text>
                </View>
              ))}
            </View>
          </LinearGradient>

          {/* Görünüm Seçici */}
          <SegmentedControl
            options={[
              { key: 'month' as ViewMode, label: 'Ay', icon: <CalendarIcon size={14} color={viewMode === 'month' ? colors.primary : theme.textMuted} /> },
              { key: 'week' as ViewMode, label: 'Hafta', icon: <CalendarDays size={14} color={viewMode === 'week' ? colors.primary : theme.textMuted} /> },
              { key: 'agenda' as ViewMode, label: 'Ajanda', icon: <List size={14} color={viewMode === 'agenda' ? colors.primary : theme.textMuted} /> },
            ]}
            value={viewMode}
            onChange={setViewMode}
          />

          {/* Kategori Filtreleri */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
          >
            {filterChips.map((chip) => (
              <Chip
                key={chip.id}
                label={chip.label}
                active={activeFilter === chip.id}
                color={colors.primary}
                onPress={() => setActiveFilter(chip.id)}
              />
            ))}
          </ScrollView>

          {/* Main View Body */}
          {viewMode !== 'agenda' ? (
            <>
              {renderCalendarSurface()}

              {/* Selected Day Agenda */}
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: palette.text }]}>
                    {isToday(selectedDate)
                      ? 'Bugünün Planı'
                      : format(selectedDate, 'd MMMM EEEE', { locale: tr })}
                  </Text>
                  <Text style={[styles.sectionSub, { color: palette.muted }]}>
                    {selectedDayEvents.length === 0
                      ? 'Bu gün için etkinlik yok'
                      : `${selectedDayEvents.length} etkinlik planlandı`}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => openAddModal(selectedDate)}
                  activeOpacity={0.85}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 13,
                    overflow: 'hidden',
                  }}
                >
                  <LinearGradient
                    colors={['#4f46e5', '#9333ea']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: 0,
                      bottom: 0,
                    }}
                  />
                  <Plus size={14} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' }}>
                    Bu Güne Ekle
                  </Text>
                </TouchableOpacity>
              </View>

              {selectedDayEvents.length === 0 ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => openAddModal(selectedDate)}
                  style={[
                    styles.emptyCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      shadowColor: '#7c3aed',
                      shadowOffset: { width: 0, height: 5 },
                      shadowOpacity: isDark ? 0.25 : 0.07,
                      shadowRadius: 12,
                      elevation: 3,
                    },
                  ]}
                >
                  <LinearGradient
                    colors={['#818cf8', '#a855f7', '#ec4899']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyIconTile}
                  >
                    <CalendarIcon size={26} color="#FFFFFF" />
                  </LinearGradient>
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    Seçili gün serbest
                  </Text>
                  <Text style={[styles.emptySub, { color: palette.muted }]}>
                    Yeni bir plan eklemek için dokunun
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.eventsList}>
                  {selectedDayEvents.map(renderEventCard)}
                </View>
              )}
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: palette.text }]}>
                    Yaklaşan Tüm Planlar
                  </Text>
                  <Text style={[styles.sectionSub, { color: palette.muted }]}>
                    {upcomingEvents.length} etkinlik listeleniyor
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => openAddModal()}
                  activeOpacity={0.85}
                  style={{ borderRadius: 13, overflow: 'hidden' }}
                >
                  <LinearGradient
                    colors={['#4f46e5', '#9333ea']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                    }}
                  >
                    <Plus size={14} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' }}>
                      Yeni Etkinlik
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {upcomingEvents.length === 0 ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => openAddModal()}
                  style={[
                    styles.emptyCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      shadowColor: '#7c3aed',
                      shadowOffset: { width: 0, height: 5 },
                      shadowOpacity: isDark ? 0.25 : 0.07,
                      shadowRadius: 12,
                      elevation: 3,
                    },
                  ]}
                >
                  <LinearGradient
                    colors={['#818cf8', '#a855f7', '#ec4899']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyIconTile}
                  >
                    <Sparkles size={26} color="#FFFFFF" />
                  </LinearGradient>
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>
                    Etkinlik bulunamadı
                  </Text>
                  <Text style={[styles.emptySub, { color: palette.muted }]}>
                    Filtreyi değiştirin veya yeni bir etkinlik oluşturun
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.eventsList}>{upcomingEvents.map(renderEventCard)}</View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Long-press Quick Action Sheet */}
      <Modal
        visible={!!actionTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setActionTarget(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setActionTarget(null)}
          style={styles.sheetOverlay}
        >
          <View
            style={[
              styles.actionSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.actionSheetTitle, { color: palette.text }]} numberOfLines={1}>
              {actionTarget?.title}
            </Text>

            <TouchableOpacity
              style={[styles.actionItem, { backgroundColor: palette.surfaceSubtle }]}
              onPress={() => {
                const target = actionTarget;
                setActionTarget(null);
                if (target) openEditModal(target);
              }}
            >
              <Edit3 size={18} color={palette.accentText} />
              <Text style={[styles.actionItemText, { color: palette.text }]}>Düzenle</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionItem, { backgroundColor: palette.surfaceSubtle }]}
              onPress={() => {
                const target = actionTarget;
                setActionTarget(null);
                if (target) openDuplicateModal(target);
              }}
            >
              <Copy size={18} color={palette.emerald} />
              <Text style={[styles.actionItemText, { color: palette.text }]}>
                Benzerini Oluştur
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionItem, { backgroundColor: palette.dangerBg }]}
              onPress={() => {
                const target = actionTarget;
                setActionTarget(null);
                if (target) confirmDeleteEvent(target);
              }}
            >
              <Trash2 size={18} color={palette.danger} />
              <Text style={[styles.actionItemText, { color: palette.danger }]}>Etkinliği Sil</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Add / Edit Event Bottom Sheet Modal */}
      <Modal
        visible={isModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {editingEvent ? 'Etkinliği Düzenle' : 'Yeni Etkinlik'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsModalOpen(false)}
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
              {/* Quick 1-tap Templates for New Event */}
              {!editingEvent ? (
                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: palette.muted }]}>Hızlı Şablonlar</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {QUICK_TEMPLATES.map((tpl) => (
                      <TouchableOpacity
                        key={tpl.label}
                        onPress={() => applyTemplate(tpl)}
                        style={[
                          styles.templateChip,
                          {
                            backgroundColor: palette.surfaceSubtle,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 14 }}>{tpl.emoji}</Text>
                        <Text style={[styles.templateText, { color: palette.text }]}>
                          {tpl.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {/* Title */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: palette.muted }]}>Etkinlik Başlığı</Text>
                <TextInput
                  value={formTitle}
                  onChangeText={setFormTitle}
                  placeholder="Örn: Aile Yemeği, Doğum Günü..."
                  placeholderTextColor={palette.subtle}
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      color: palette.text,
                      borderColor: palette.border,
                    },
                  ]}
                />
              </View>

              {/* Recurrence */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: palette.muted }]}>Tekrar Sıklığı</Text>
                <View style={styles.recurrenceRow}>
                  {[
                    { id: 'one-time' as const, label: 'Tek Seferlik' },
                    { id: 'monthly' as const, label: 'Her Ay' },
                    { id: 'yearly' as const, label: 'Her Yıl' },
                  ].map((opt) => {
                    const active = formRecurrence === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setFormRecurrence(opt.id)}
                        style={[
                          styles.recurrenceBtn,
                          {
                            backgroundColor: active ? palette.accent : palette.surfaceSubtle,
                            borderColor: active ? palette.accent : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.recurrenceText,
                            { color: active ? '#FFFFFF' : palette.muted },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Start Date & Time */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: palette.muted }]}>
                  Başlangıç Tarihi ve Saati
                </Text>
                <View style={styles.pickerRow}>
                  <TouchableOpacity
                    onPress={() => setActivePicker('startDate')}
                    style={[
                      styles.pickerBtn,
                      {
                        flex: 1.4,
                        backgroundColor: palette.surfaceSubtle,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <CalendarIcon size={16} color={palette.accentText} />
                    <Text style={[styles.pickerBtnText, { color: palette.text }]}>
                      {(() => {
                        const d = safeParseISO(formStartDate);
                        return d ? format(d, 'd MMM yyyy', { locale: tr }) : formStartDate;
                      })()}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setActivePicker('startTime')}
                    style={[
                      styles.pickerBtn,
                      {
                        flex: 1,
                        backgroundColor: palette.surfaceSubtle,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Clock size={16} color={formStartTime ? palette.accentText : palette.muted} />
                    <Text
                      style={[
                        styles.pickerBtnText,
                        { color: formStartTime ? palette.text : palette.muted },
                      ]}
                    >
                      {formStartTime || 'Saat Ekle'}
                    </Text>
                  </TouchableOpacity>

                  {formStartTime ? (
                    <TouchableOpacity
                      onPress={() => setFormStartTime('')}
                      style={[styles.clearChip, { backgroundColor: palette.dangerBg }]}
                    >
                      <X size={14} color={palette.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Optional End Date & Time (one-time) */}
              {formRecurrence === 'one-time' ? (
                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: palette.muted }]}>
                    Bitiş (İsteğe Bağlı)
                  </Text>
                  <View style={styles.pickerRow}>
                    <TouchableOpacity
                      onPress={() => setActivePicker('endDate')}
                      style={[
                        styles.pickerBtn,
                        {
                          flex: 1.4,
                          backgroundColor: palette.surfaceSubtle,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <CalendarIcon size={16} color={formEndDate ? palette.accentText : palette.muted} />
                      <Text
                        style={[
                          styles.pickerBtnText,
                          { color: formEndDate ? palette.text : palette.muted },
                        ]}
                      >
                        {formEndDate
                          ? format(safeParseISO(formEndDate) || new Date(), 'd MMM yyyy', {
                              locale: tr,
                            })
                          : 'Bitiş Günü'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setActivePicker('endTime')}
                      style={[
                        styles.pickerBtn,
                        {
                          flex: 1,
                          backgroundColor: palette.surfaceSubtle,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Clock size={16} color={formEndTime ? palette.accentText : palette.muted} />
                      <Text
                        style={[
                          styles.pickerBtnText,
                          { color: formEndTime ? palette.text : palette.muted },
                        ]}
                      >
                        {formEndTime || 'Bitiş Saati'}
                      </Text>
                    </TouchableOpacity>

                    {formEndDate || formEndTime ? (
                      <TouchableOpacity
                        onPress={() => {
                          setFormEndDate('');
                          setFormEndTime('');
                        }}
                        style={[styles.clearChip, { backgroundColor: palette.dangerBg }]}
                      >
                        <X size={14} color={palette.danger} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {/* Location */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: palette.muted }]}>
                  Konum (İsteğe Bağlı)
                </Text>
                <View
                  style={[
                    styles.inputWithIcon,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <MapPin size={16} color={palette.muted} />
                  <TextInput
                    value={formLocation}
                    onChangeText={setFormLocation}
                    placeholder="Örn: Ev, Sahil Parkı, Hastane..."
                    placeholderTextColor={palette.subtle}
                    style={[styles.inputInner, { color: palette.text }]}
                  />
                </View>
              </View>

              {/* Category Picker */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: palette.muted }]}>Kategori & Renk</Text>
                <View style={styles.catGrid}>
                  {CATEGORIES.map((cat) => {
                    const selected = formCategory === cat.name;
                    return (
                      <TouchableOpacity
                        key={cat.name}
                        onPress={() => {
                          setFormCategory(cat.name);
                          setFormColor(`${cat.colorClass} text-white`);
                        }}
                        style={[
                          styles.catPill,
                          {
                            backgroundColor: selected
                              ? cat.hex
                              : isDark
                              ? cat.softBgDark
                              : cat.softBgLight,
                            borderColor: selected ? cat.hex : 'transparent',
                          },
                        ]}
                      >
                        {renderCategoryIcon(cat.icon, selected ? '#FFFFFF' : cat.hex, 14)}
                        <Text
                          style={[
                            styles.catPillText,
                            { color: selected ? '#FFFFFF' : cat.hex },
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Reminder Picker */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: palette.muted }]}>
                  Bildirim Hatırlatıcısı
                </Text>
                <View style={styles.catGrid}>
                  {REMINDER_OPTIONS.map((rem) => {
                    const selected = formReminder === rem.value;
                    return (
                      <TouchableOpacity
                        key={rem.value}
                        onPress={() => setFormReminder(rem.value)}
                        style={[
                          styles.reminderChip,
                          {
                            backgroundColor: selected ? palette.accent : palette.surfaceSubtle,
                            borderColor: selected ? palette.accent : palette.border,
                          },
                        ]}
                      >
                        <Bell size={12} color={selected ? '#FFFFFF' : palette.muted} />
                        <Text
                          style={[
                            styles.reminderText,
                            { color: selected ? '#FFFFFF' : palette.text },
                          ]}
                        >
                          {rem.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Native DateTimePicker */}
              {activePicker === 'startDate' ? (
                <DateTimePicker
                  value={safeParseISO(formStartDate) || new Date()}
                  mode="date"
                  display="default"
                  onChange={(_, date) => {
                    setActivePicker(null);
                    if (date) setFormStartDate(format(date, 'yyyy-MM-dd'));
                  }}
                />
              ) : null}

              {activePicker === 'startTime' ? (
                <DateTimePicker
                  value={safeParseTime(formStartTime)}
                  mode="time"
                  display="default"
                  onChange={(_, date) => {
                    setActivePicker(null);
                    if (date) setFormStartTime(format(date, 'HH:mm'));
                  }}
                />
              ) : null}

              {activePicker === 'endDate' ? (
                <DateTimePicker
                  value={safeParseISO(formEndDate) || safeParseISO(formStartDate) || new Date()}
                  mode="date"
                  display="default"
                  onChange={(_, date) => {
                    setActivePicker(null);
                    if (date) setFormEndDate(format(date, 'yyyy-MM-dd'));
                  }}
                />
              ) : null}

              {activePicker === 'endTime' ? (
                <DateTimePicker
                  value={safeParseTime(formEndTime || formStartTime)}
                  mode="time"
                  display="default"
                  onChange={(_, date) => {
                    setActivePicker(null);
                    if (date) setFormEndTime(format(date, 'HH:mm'));
                  }}
                />
              ) : null}

              {/* Modal Footer Buttons */}
              <View style={styles.modalActions}>
                {editingEvent ? (
                  <TouchableOpacity
                    onPress={() => confirmDeleteEvent(editingEvent)}
                    style={[styles.deleteModalBtn, { backgroundColor: palette.dangerBg }]}
                  >
                    <Trash2 size={18} color={palette.danger} />
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={handleSaveEvent}
                  disabled={saving}
                  activeOpacity={0.85}
                  style={[
                    styles.saveModalBtn,
                    { backgroundColor: palette.accent, opacity: saving ? 0.65 : 1 },
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Check size={18} color="#FFFFFF" />
                      <Text style={styles.saveModalText}>
                        {editingEvent ? 'Değişiklikleri Kaydet' : 'Takvime Ekle'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 14,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  searchWrap: {
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 130,
    gap: 14,
  },
  heroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 12,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  heroCountdown: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroCountdownText: {
    color: '#5B21B6',
    fontSize: 11,
    fontWeight: '800',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroMeta: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  heroStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  heroStatPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  heroStatValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  heroStatLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '600',
  },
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
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  calendarCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  todayPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  todayPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  weekHeaderRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dayCell: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 1.5,
  },
  dayNumber: {
    fontSize: 13,
    fontWeight: '700',
  },
  dotRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 3,
    height: 5,
    alignItems: 'center',
  },
  eventDot: {
    width: 5,
    height: 5,
    borderRadius: 99,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  sectionSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  inlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
  },
  inlineAddText: {
    fontSize: 12,
    fontWeight: '700',
  },
  eventsList: {
    gap: 10,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
    gap: 12,
    overflow: 'hidden',
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 2,
  },
  eventAccentBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 4,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  eventIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eventTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  countdownPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  countdownText: {
    fontSize: 10,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: '100%',
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconTile: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: '#9333ea',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  actionSheet: {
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
    marginBottom: 6,
  },
  actionSheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
    textAlign: 'center',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 15,
  },
  actionItemText: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 20,
    paddingBottom: 34,
    gap: 16,
  },
  fieldBlock: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  templateText: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    fontWeight: '600',
  },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
  },
  inputInner: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  recurrenceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  recurrenceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  recurrenceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
  },
  pickerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  clearChip: {
    width: 36,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  reminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  reminderText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  deleteModalBtn: {
    width: 50,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveModalBtn: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveModalText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
