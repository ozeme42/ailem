import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudMoon,
  Heart,
  MapPin,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react-native';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { format, isSameDay, startOfDay, subDays, addDays, isAfter } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useAuth } from '../context/auth-context';
import { db } from '../lib/firebase';
import { useAppTheme } from '../constants/theme';
import {
  Chip,
  ProgressBar,
  ScreenHeader,
  SegmentedControl,
  SectionHeader,
} from '../components/ui';

type PrayerTab = 'daily' | 'nafile' | 'dhikr' | 'kaza';

interface PrayerData {
  completions: Record<string, string[]>;
  congregations: Record<string, any>;
  nafileCompletions: Record<string, string[]>;
  kazaCounters: Record<string, number>;
  dhikrStats: { totalCount: number };
}

const EMPTY_PRAYER_DATA: PrayerData = {
  completions: {},
  congregations: {},
  nafileCompletions: {},
  kazaCounters: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 },
  dhikrStats: { totalCount: 0 },
};

const PRAYERS = [
  { id: 'fajr', name: 'Sabah', subtitle: '2 Sünnet + 2 Farz', rakats: '4 Rekat', icon: Sunrise, color: '#f59e0b' },
  { id: 'dhuhr', name: 'Öğle', subtitle: '4 İlk Sünnet + 4 Farz + 2 Son Sünnet', rakats: '10 Rekat', icon: Sun, color: '#0ea5e9' },
  { id: 'asr', name: 'İkindi', subtitle: '4 Sünnet + 4 Farz', rakats: '8 Rekat', icon: CloudMoon, color: '#8b5cf6' },
  { id: 'maghrib', name: 'Akşam', subtitle: '3 Farz + 2 Sünnet', rakats: '5 Rekat', icon: Sunset, color: '#f97316' },
  { id: 'isha', name: 'Yatsı', subtitle: '4 İlk Sünnet + 4 Farz + 2 Son Sünnet + 3 Vitir', rakats: '13 Rekat', icon: Moon, color: '#6366f1' },
];

const NAFILE_PRAYERS = [
  { id: 'teheccud', name: 'Teheccüd', time: 'Gece', desc: 'Gecenin üçte birinde kılınan mübarek namaz', rakats: '2-8 Rekat', icon: Moon, color: '#6366f1' },
  { id: 'israk', name: 'İşrak', time: 'Sabah / Kuşluk Başı', desc: 'Güneş doğup 45 dk geçtikten sonra', rakats: '2 Rekat', icon: Sunrise, color: '#f59e0b' },
  { id: 'duha', name: 'Kuşluk (Duha)', time: 'Öğle Öncesi', desc: 'Güneşin yükseldiği kuşluk vaktinde', rakats: '4-8 Rekat', icon: Sun, color: '#10b981' },
  { id: 'evvabin', name: 'Evvabin', time: 'Akşam Sonrası', desc: 'Akşam namazından hemen sonra', rakats: '6 Rekat', icon: Sunset, color: '#f97316' },
  { id: 'sukur', name: 'Şükür / Hacet', time: 'Her Zaman', desc: 'Şükretmek veya bir murat için', rakats: '2 Rekat', icon: Sparkles, color: '#06b6d4' },
];

const CITIES = [
  { id: 'istanbul', name: 'İstanbul', baseOffset: 0 },
  { id: 'ankara', name: 'Ankara', baseOffset: -14 },
  { id: 'izmir', name: 'İzmir', baseOffset: 8 },
  { id: 'bursa', name: 'Bursa', baseOffset: 1 },
  { id: 'antalya', name: 'Antalya', baseOffset: -3 },
  { id: 'konya', name: 'Konya', baseOffset: -7 },
  { id: 'adana', name: 'Adana', baseOffset: -16 },
  { id: 'gaziantep', name: 'Gaziantep', baseOffset: -22 },
  { id: 'kayseri', name: 'Kayseri', baseOffset: -14 },
  { id: 'trabzon', name: 'Trabzon', baseOffset: -26 },
  { id: 'diyarbakir', name: 'Diyarbakır', baseOffset: -30 },
  { id: 'samsun', name: 'Samsun', baseOffset: -16 },
];

const DHIKR_PRESETS = [
  { id: 'subhanallah', tr: 'Sübhanallâh', desc: 'Allah her türlü noksanlıktan uzaktır', target: 33 },
  { id: 'alhamdulillah', tr: 'Elhamdülillâh', desc: 'Hamd ve övgü yalnızca Allah’adır', target: 33 },
  { id: 'allahuakbar', tr: 'Allâhuekber', desc: 'Allah her şeyden büyüktür', target: 33 },
  { id: 'tevhid', tr: 'Lâ ilâhe illallâh', desc: 'Allah’tan başka ilah yoktur', target: 100 },
  { id: 'istigfar', tr: 'Estağfirullâh', desc: 'Allah’tan bağışlanma dilerim', target: 100 },
  { id: 'salavat', tr: 'Allâhümme Salli Alâ Muhammed', desc: 'Peygamberimize salat ve selam olsun', target: 100 },
  { id: 'lahavle', tr: 'Lâ havle velâ kuvvete illâ billâh', desc: 'Güç ve kuvvet ancak Allah’ındır', target: 100 },
];

const KAZA_ITEMS = [
  { key: 'fajr', label: 'Sabah Namazı' },
  { key: 'dhuhr', label: 'Öğle Namazı' },
  { key: 'asr', label: 'İkindi Namazı' },
  { key: 'maghrib', label: 'Akşam Namazı' },
  { key: 'isha', label: 'Yatsı Namazı' },
  { key: 'witr', label: 'Vitir Namazı' },
];

function calculatePrayerTimes(cityId: string, targetDate: Date) {
  const city = CITIES.find((c) => c.id === cityId) || CITIES[0];
  const startOfYearDate = new Date(targetDate.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((targetDate.getTime() - startOfYearDate.getTime()) / (1000 * 60 * 60 * 24));
  const declination = 23.45 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const seasonalMinutes = Math.round(declination * 2.2);

  const toTimeString = (minutes: number) => {
    const norm = (minutes + 1440) % 1440;
    const h = Math.floor(norm / 60).toString().padStart(2, '0');
    const m = (norm % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  return {
    fajr: toTimeString(5 * 60 + 15 - seasonalMinutes + city.baseOffset),
    dhuhr: toTimeString(13 * 60 + 10 + city.baseOffset),
    asr: toTimeString(16 * 60 + 45 + seasonalMinutes + city.baseOffset),
    maghrib: toTimeString(19 * 60 + 35 + seasonalMinutes + city.baseOffset),
    isha: toTimeString(21 * 60 + 0 + seasonalMinutes + city.baseOffset),
  };
}

function getEstimatedHijriDate(date: Date): string {
  const gregorianYear = date.getFullYear();
  const gregorianMonth = date.getMonth() + 1;
  const gregorianDay = date.getDate();
  const jd =
    Math.floor((1461 * (gregorianYear + 4800 + Math.floor((gregorianMonth - 14) / 12))) / 4) +
    Math.floor((367 * (gregorianMonth - 2 - 12 * Math.floor((gregorianMonth - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((gregorianYear + 4900 + Math.floor((gregorianMonth - 14) / 12)) / 100)) / 4) +
    gregorianDay -
    32075;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hijriMonth = Math.floor((24 * l) / 709);
  const hijriDay = l - Math.floor((709 * hijriMonth) / 24);
  const hijriYear = 30 * n + j - 30;
  const hijriMonths = [
    'Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir',
    'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce',
  ];
  const monthName = hijriMonths[(hijriMonth - 1) % 12] || 'Ramazan';
  return `${hijriDay} ${monthName} ${hijriYear}`;
}

export default function PrayersScreen() {
  const { user, familyId, familyMembers } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState('istanbul');
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PrayerTab>('daily');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PrayerData>(EMPTY_PRAYER_DATA);

  const [dhikrIndex, setDhikrIndex] = useState(0);
  const [dhikrCount, setDhikrCount] = useState(0);
  const [dhikrLaps, setDhikrLaps] = useState(0);

  const today = startOfDay(new Date());
  const dateKey = format(selectedDate, 'yyyy-MM-dd');
  const targetMemberId = selectedMemberId || user?.uid || '';
  const activeDhikr = DHIKR_PRESETS[dhikrIndex];

  const members = useMemo(() => {
    if (familyMembers.length > 0) return familyMembers;
    if (user) {
      return [
        {
          id: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'Ben',
          color: colors.primary,
        } as any,
      ];
    }
    return [];
  }, [familyMembers, user, colors.primary]);

  useEffect(() => {
    if (!selectedMemberId && members.length > 0) setSelectedMemberId(members[0].id);
  }, [members, selectedMemberId]);

  useEffect(() => {
    if (!targetMemberId) {
      setData(EMPTY_PRAYER_DATA);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsubscribe = onSnapshot(
      doc(db, 'prayerProgress', targetMemberId),
      (snapshot) => {
        if (snapshot.exists()) {
          const raw = snapshot.data();
          setData({
            completions: raw.completions || {},
            congregations: raw.congregations || {},
            nafileCompletions: raw.nafileCompletions || {},
            kazaCounters: { ...EMPTY_PRAYER_DATA.kazaCounters, ...(raw.kazaCounters || {}) },
            dhikrStats: raw.dhikrStats || { totalCount: 0 },
          });
        } else {
          setData(EMPTY_PRAYER_DATA);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching prayer progress:', error);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [targetMemberId]);

  const persist = async (field: string, value: any) => {
    if (!targetMemberId) return;
    try {
      await setDoc(
        doc(db, 'prayerProgress', targetMemberId),
        {
          memberId: targetMemberId,
          ...(familyId ? { familyId } : {}),
          [field]: value,
        },
        { merge: true }
      );
    } catch (e: any) {
      notify('Hata', e?.message || 'Kayıt güncellenemedi.');
    }
  };

  const todayCompletions = data.completions[dateKey] || [];
  const nafileToday = data.nafileCompletions[dateKey] || [];
  const completedCount = PRAYERS.filter((p) => todayCompletions.includes(p.name)).length;
  const prayerTimes = useMemo(() => calculatePrayerTimes(selectedCity, selectedDate), [selectedCity, selectedDate]);
  const cityName = (CITIES.find((c) => c.id === selectedCity) || CITIES[0]).name;
  const isToday = isSameDay(selectedDate, today);

  const changeDate = (delta: number) => {
    const next = delta > 0 ? addDays(selectedDate, 1) : subDays(selectedDate, 1);
    if (isAfter(startOfDay(next), today)) return;
    setSelectedDate(next);
  };

  const togglePrayer = async (prayerName: string) => {
    const current = data.completions[dateKey] || [];
    const isDone = current.includes(prayerName);
    const updated = isDone ? current.filter((p) => p !== prayerName) : [...current, prayerName];
    const updatedCompletions = { ...data.completions, [dateKey]: updated };
    setData((prev) => ({ ...prev, completions: updatedCompletions }));
    await persist('completions', updatedCompletions);
  };

  const toggleNafile = async (nafileId: string) => {
    const current = data.nafileCompletions[dateKey] || [];
    const isDone = current.includes(nafileId);
    const updated = isDone ? current.filter((id) => id !== nafileId) : [...current, nafileId];
    const updatedNafile = { ...data.nafileCompletions, [dateKey]: updated };
    setData((prev) => ({ ...prev, nafileCompletions: updatedNafile }));
    await persist('nafileCompletions', updatedNafile);
  };

  const changeKaza = async (key: string, delta: number) => {
    const next = Math.max(0, (data.kazaCounters[key] || 0) + delta);
    const updatedKaza = { ...data.kazaCounters, [key]: next };
    setData((prev) => ({ ...prev, kazaCounters: updatedKaza }));
    await persist('kazaCounters', updatedKaza);
  };

  const incrementDhikr = () => {
    const next = dhikrCount + 1;
    if (next >= activeDhikr.target) {
      setDhikrCount(0);
      setDhikrLaps((v) => v + 1);
    } else {
      setDhikrCount(next);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Namaz & Zikir Vakti"
        subtitle={`${format(selectedDate, 'd MMMM yyyy, EEEE', { locale: tr })} • ${getEstimatedHijriDate(selectedDate)}`}
        icon={<Moon size={19} color="#fff" />}
        iconColors={['#10b981', '#0d9488']}
        right={
          <TouchableOpacity
            onPress={() => setCityModalOpen(true)}
            activeOpacity={0.8}
            style={styles.cityBtn}
          >
            <MapPin size={14} color="#10b981" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0d9488' }}>{cityName}</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 18) + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Tarih navigasyonu */}
        <View style={[styles.dateRow, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateArrow} accessibilityLabel="Önceki gün">
            <ChevronLeft size={19} color={theme.textSecondary} />
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={14} color="#10b981" />
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary }}>
              {isToday ? 'Bugün' : format(selectedDate, 'd MMMM yyyy', { locale: tr })}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => changeDate(1)}
            disabled={isToday}
            style={[styles.dateArrow, { opacity: isToday ? 0.3 : 1 }]}
            accessibilityLabel="Sonraki gün"
          >
            <ChevronRight size={19} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Aile üyesi seçimi */}
        {members.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {members.map((m: any) => (
              <Chip
                key={m.id}
                label={m.name}
                emoji={m.avatar || '👤'}
                active={selectedMemberId === m.id}
                color="#10b981"
                onPress={() => setSelectedMemberId(m.id)}
              />
            ))}
          </ScrollView>
        ) : null}

        <SegmentedControl<PrayerTab>
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { key: 'daily', label: '5 Vakit' },
            { key: 'nafile', label: 'Nafile' },
            { key: 'dhikr', label: 'Zikir' },
            { key: 'kaza', label: 'Kaza' },
          ]}
          style={{ marginBottom: 14 }}
        />

        {activeTab === 'daily' ? (
          <>
            <LinearGradient
              colors={['#10b981', '#0d9488']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={{ position: 'absolute', right: -18, bottom: -22, opacity: 0.16 }}>
                <Heart size={120} color="#fff" />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroLabel}>Günlük Vakit İbadeti</Text>
                  <Text style={styles.heroValue}>{completedCount} / 5 vakit kılındı</Text>
                  <Text style={styles.heroSub}>
                    {completedCount === 5
                      ? 'Maşallah, bugünün tüm vakitleri tamam! 🤲'
                      : completedCount === 0
                        ? 'Bugünün ilk vaktini işaretleyerek başla.'
                        : `${5 - completedCount} vakit daha tamamlanacak.`}
                  </Text>
                </View>
                <View style={styles.heroRing}>
                  <Text style={styles.heroRingText}>{Math.round((completedCount / 5) * 100)}%</Text>
                </View>
              </View>
              <View style={{ marginTop: 14 }}>
                <ProgressBar
                  value={(completedCount / 5) * 100}
                  height={7}
                  color="#ffffff"
                  trackColor="rgba(255,255,255,0.24)"
                />
              </View>
            </LinearGradient>

            <SectionHeader
              title="Bugünün Vakitleri"
              subtitle={`${cityName} için tahmini vakitler`}
              icon={<Clock size={17} color="#0d9488" />}
              iconColors={['#0d9488', '#10b981']}
            />

            <View style={{ gap: 10 }}>
              {PRAYERS.map((prayer) => {
                const Icon = prayer.icon;
                const done = todayCompletions.includes(prayer.name);
                return (
                  <TouchableOpacity
                    key={prayer.id}
                    activeOpacity={0.82}
                    onPress={() => togglePrayer(prayer.name)}
                    style={[
                      styles.prayerCard,
                      {
                        backgroundColor: done
                          ? isDark
                            ? 'rgba(16, 185, 129, 0.12)'
                            : '#ecfdf5'
                          : theme.card,
                        borderColor: done ? 'rgba(16, 185, 129, 0.35)' : theme.cardBorder,
                      },
                    ]}
                  >
                    <View style={[styles.prayerIcon, { backgroundColor: `${prayer.color}1f` }]}>
                      <Icon size={22} color={prayer.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: '800',
                            color: done ? (isDark ? '#6ee7b7' : '#047857') : theme.textPrimary,
                            letterSpacing: -0.2,
                          }}
                        >
                          {prayer.name}
                        </Text>
                        <View style={[styles.timePill, { backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : '#f1f5f9' }]}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textSecondary }}>
                            {prayerTimes[prayer.id as keyof typeof prayerTimes]}
                          </Text>
                        </View>
                      </View>
                      <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 3 }}>
                        {prayer.subtitle} • {prayer.rakats}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: done ? '#10b981' : 'transparent',
                          borderColor: done ? '#10b981' : theme.cardBorder,
                        },
                      ]}
                    >
                      {done ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, textAlign: 'center', marginTop: 14, lineHeight: 17 }}>
              Vakit saatleri yaklaşık olarak hesaplanır; namaz için bulunduğunuz şehrin resmi takvimini esas alın.
            </Text>
          </>
        ) : null}

        {activeTab === 'nafile' ? (
          <>
            <LinearGradient colors={['#8b5cf6', '#6366f1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <Text style={styles.heroLabel}>Nafile İbadetler</Text>
              <Text style={styles.heroValue}>{nafileToday.length} / {NAFILE_PRAYERS.length} tamamlandı</Text>
              <Text style={styles.heroSub}>Farz vakitlerin dışında sevap kazandıran namazlar</Text>
              <View style={{ marginTop: 14 }}>
                <ProgressBar
                  value={(nafileToday.length / NAFILE_PRAYERS.length) * 100}
                  height={7}
                  color="#ffffff"
                  trackColor="rgba(255,255,255,0.24)"
                />
              </View>
            </LinearGradient>
            <View style={{ gap: 10 }}>
              {NAFILE_PRAYERS.map((prayer) => {
                const Icon = prayer.icon;
                const done = nafileToday.includes(prayer.id);
                return (
                  <TouchableOpacity
                    key={prayer.id}
                    activeOpacity={0.82}
                    onPress={() => toggleNafile(prayer.id)}
                    style={[
                      styles.prayerCard,
                      {
                        backgroundColor: done
                          ? isDark
                            ? 'rgba(139, 92, 246, 0.14)'
                            : '#f5f3ff'
                          : theme.card,
                        borderColor: done ? 'rgba(139, 92, 246, 0.35)' : theme.cardBorder,
                      },
                    ]}
                  >
                    <View style={[styles.prayerIcon, { backgroundColor: `${prayer.color}1f` }]}>
                      <Icon size={22} color={prayer.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.textPrimary, letterSpacing: -0.2 }}>
                          {prayer.name}
                        </Text>
                        <View style={[styles.timePill, { backgroundColor: `${prayer.color}1f` }]}>
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: prayer.color }}>{prayer.rakats}</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textSecondary, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                        {prayer.time}
                      </Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '500', color: theme.textMuted, marginTop: 2 }}>{prayer.desc}</Text>
                    </View>
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: done ? '#8b5cf6' : 'transparent',
                          borderColor: done ? '#8b5cf6' : theme.cardBorder,
                        },
                      ]}
                    >
                      {done ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        ) : null}

        {activeTab === 'dhikr' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
              {DHIKR_PRESETS.map((d, idx) => (
                <Chip
                  key={d.id}
                  label={d.tr}
                  active={idx === dhikrIndex}
                  color="#0d9488"
                  onPress={() => {
                    setDhikrIndex(idx);
                    setDhikrCount(0);
                    setDhikrLaps(0);
                  }}
                />
              ))}
            </ScrollView>

            <View style={[styles.dhikrCard, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: theme.textPrimary, textAlign: 'center' }}>
                {activeDhikr.tr}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted, textAlign: 'center', marginTop: 4 }}>
                {activeDhikr.desc}
              </Text>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={incrementDhikr}
                style={{ alignSelf: 'center', marginVertical: 20 }}
                accessibilityLabel="Zikri bir artır"
              >
                <LinearGradient colors={['#10b981', '#0d9488']} style={styles.dhikrCircle}>
                  <Text style={{ fontSize: 48, fontWeight: '900', color: '#fff', letterSpacing: -1 }}>{dhikrCount}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.8)' }}>/ {activeDhikr.target}</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={{ marginBottom: 12 }}>
                <ProgressBar value={(dhikrCount / activeDhikr.target) * 100} color="#10b981" height={8} />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => {
                    setDhikrCount(0);
                    setDhikrLaps(0);
                  }}
                  activeOpacity={0.8}
                  style={[styles.dhikrBtn, { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder }]}
                >
                  <RotateCcw size={16} color={theme.textSecondary} />
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.textSecondary }}>Sıfırla</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setDhikrLaps((v) => v + 1);
                    setDhikrCount(0);
                  }}
                  activeOpacity={0.8}
                  style={[styles.dhikrBtn, { backgroundColor: '#0d9488', borderColor: '#0d9488' }]}
                >
                  <Award size={16} color="#fff" />
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#fff' }}>Tur ({dhikrLaps})</Text>
                </TouchableOpacity>
              </View>
            </View>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, textAlign: 'center', marginTop: 12, lineHeight: 17 }}>
              Zikir sayacı ekranı kapatınca sıfırlanır. Hedef tamamlandığında yeni tur otomatik başlar.
            </Text>
          </>
        ) : null}

        {activeTab === 'kaza' ? (
          <>
            <View style={[styles.kazaInfo, { backgroundColor: isDark ? 'rgba(245,158,11,0.12)' : '#fffbeb', borderColor: 'rgba(245,158,11,0.25)' }]}>
              <Sparkles size={17} color="#f59e0b" />
              <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: isDark ? '#fcd34d' : '#92400e', lineHeight: 18 }}>
                Kılamadığınız vakitleri buradan sayabilirsiniz. Kaza namazı kıldıkça eksi (-) ile azaltın.
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              {KAZA_ITEMS.map((item) => {
                const count = data.kazaCounters[item.key] || 0;
                return (
                  <View
                    key={item.key}
                    style={[styles.kazaRow, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.textPrimary }}>{item.label}</Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '600', color: count > 0 ? '#f59e0b' : theme.textMuted, marginTop: 2 }}>
                        {count > 0 ? `${count} vakit kaza borcu` : 'Kaza borcu yok'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => changeKaza(item.key, -1)}
                        disabled={count === 0}
                        activeOpacity={0.75}
                        style={[styles.kazaBtn, { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder, opacity: count === 0 ? 0.4 : 1 }]}
                        accessibilityLabel={`${item.label} kazasını azalt`}
                      >
                        <Minus size={16} color={theme.textSecondary} />
                      </TouchableOpacity>
                      <Text style={{ minWidth: 28, textAlign: 'center', fontSize: 17, fontWeight: '900', color: theme.textPrimary }}>
                        {count}
                      </Text>
                      <TouchableOpacity
                        onPress={() => changeKaza(item.key, 1)}
                        activeOpacity={0.75}
                        style={[styles.kazaBtn, { backgroundColor: '#f59e0b', borderColor: '#f59e0b' }]}
                        accessibilityLabel={`${item.label} kazasını artır`}
                      >
                        <Plus size={16} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>

      {/* Şehir seçim modalı */}
      <Modal visible={cityModalOpen} transparent animationType="slide" onRequestClose={() => setCityModalOpen(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setCityModalOpen(false)} />
          <View style={[styles.citySheet, { backgroundColor: theme.card, paddingBottom: Math.max(insets.bottom, 16) + 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: theme.textPrimary }}>Şehir Seçin</Text>
              <TouchableOpacity onPress={() => setCityModalOpen(false)} style={[styles.closeBtn, { backgroundColor: theme.cardSubtle }]}>
                <X size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CITIES.map((city) => (
                  <Chip
                    key={city.id}
                    label={city.name}
                    active={selectedCity === city.id}
                    color="#10b981"
                    onPress={() => {
                      setSelectedCity(city.id);
                      setCityModalOpen(false);
                    }}
                  />
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  cityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.25)',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 7,
    marginBottom: 12,
  },
  dateArrow: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 18,
    overflow: 'hidden',
    shadowColor: '#0d9488',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  heroLabel: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.78)' },
  heroValue: { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.4, marginTop: 2 },
  heroSub: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.82)', marginTop: 3 },
  heroRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRingText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  prayerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
  prayerIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  dhikrCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
    marginTop: 4,
  },
  dhikrCircle: {
    width: 190,
    height: 190,
    borderRadius: 95,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0d9488',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 8,
  },
  dhikrBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  kazaInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    marginBottom: 14,
  },
  kazaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  kazaBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  citySheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
