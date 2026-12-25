import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Activity,
  BarChart3,
  BookMarked,
  Bot,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronRight,
  Flame,
  Gift,
  Headphones,
  Heart,
  History,
  Library,
  ListChecks,
  LogOut,
  Notebook,
  PackagePlus,
  PlaySquare,
  Receipt,
  Search,
  Settings,
  Sparkles,
  Star,
  Target,
  Timer,
  UserCircle,
  Wallet,
  X,
} from 'lucide-react-native';
import { useAuth } from '../../context/auth-context';
import { useAppTheme } from '../../constants/theme';
import {
  Badge,
  Card,
  EmptyState,
  HeaderAction,
  IconTile,
  ScreenHeader,
  SectionHeader,
  TextField,
} from '../../components/ui';

type Feature = {
  name: string;
  desc: string;
  icon: React.ElementType;
  gradient: [string, string];
  route: string;
};

const SECTIONS: { title: string; items: Feature[] }[] = [
  {
    title: 'Planlama & Görevler',
    items: [
      {
        name: 'Takvim',
        desc: 'Etkinlikler & Hatırlatıcılar',
        icon: CalendarIcon,
        gradient: ['#f59e0b', '#f97316'],
        route: '/calendar',
      },
      {
        name: 'Görevler',
        desc: 'Ev İşleri & Aile Görevleri',
        icon: CheckSquare,
        gradient: ['#6366f1', '#4f46e5'],
        route: '/tasks',
      },
      {
        name: 'Alışkanlıklar & Hedefler',
        desc: 'Günlük Zincirler & Hedefler',
        icon: Flame,
        gradient: ['#ea580c', '#f97316'],
        route: '/habits',
      },
      {
        name: 'Yol Haritası Hedefleri',
        desc: 'Bölümlü Hedefler & İlerleme',
        icon: Target,
        gradient: ['#e11d48', '#f43f5e'],
        route: '/goals',
      },
      {
        name: 'Takip Tablosu',
        desc: 'Rutinler & Günlük İlerleme',
        icon: ListChecks,
        gradient: ['#0284c7', '#0369a1'],
        route: '/tracking',
      },
    ],
  },
  {
    title: 'Finans & Yaşam',
    items: [
      {
        name: 'Bütçe & Faturalar',
        desc: 'Gelir, Gider & Fatura Yönetimi',
        icon: Wallet,
        gradient: ['#9333ea', '#a855f7'],
        route: '/budget-main',
      },
      {
        name: 'Yemek & Menü',
        desc: 'Haftalık Aile Menüsü & Tarifler',
        icon: Heart,
        gradient: ['#0f766e', '#14b8a6'],
        route: '/meal-plan',
      },
      {
        name: 'Kalori & Sağlık',
        desc: 'Günlük Besin & Kalori Takibi',
        icon: Activity,
        gradient: ['#e11d48', '#f43f5e'],
        route: '/calories',
      },
      {
        name: 'İhtiyaç Listesi',
        desc: 'Acil & Gelecek İhtiyaçlar',
        icon: PackagePlus,
        gradient: ['#059669', '#047857'],
        route: '/needs',
      },
    ],
  },
  {
    title: 'Notlar & Odaklanma',
    items: [
      {
        name: 'Notlar & Defterler',
        desc: 'Kişisel & Ortak Defterler',
        icon: Notebook,
        gradient: ['#d97706', '#f59e0b'],
        route: '/notes',
      },
      {
        name: 'Pomodoro Zamanlayıcı',
        desc: 'Odaklanma & Mola Sayaçları',
        icon: Timer,
        gradient: ['#ef4444', '#f97316'],
        route: '/pomodoro',
      },
      {
        name: 'Yapay Zeka Asistanı',
        desc: 'Akıllı Aile Danışmanı & Fikirler',
        icon: Bot,
        gradient: ['#7c3aed', '#6d28d9'],
        route: '/ai-assistant',
      },
      {
        name: 'Odak Sesleri',
        desc: 'Çalışma Ortamı & Doğa Sesleri',
        icon: Headphones,
        gradient: ['#0891b2', '#06b6d4'],
        route: '/ambient-sounds',
      },
    ],
  },
  {
    title: 'Çocuk & Maneviyat',
    items: [
      {
        name: 'Davranış & Ödül Marketi',
        desc: 'Yıldız Tablosu & Harcama Marketi',
        icon: Star,
        gradient: ['#f59e0b', '#f97316'],
        route: '/rewards',
      },
      {
        name: 'Namaz Takibi',
        desc: 'Günlük Vakitler & Namaz Takibi',
        icon: Heart,
        gradient: ['#0d9488', '#14b8a6'],
        route: '/prayers',
      },
      {
        name: 'Sure & Ezberler',
        desc: 'Kuran, Sure & Dua Ezberleri',
        icon: BookMarked,
        gradient: ['#0ea5e9', '#0284c7'],
        route: '/memorization',
      },
    ],
  },
  {
    title: 'Aile Medyası',
    items: [
      {
        name: 'Aile Videoları',
        desc: 'Özel Video Arşivi & Anılar',
        icon: PlaySquare,
        gradient: ['#e11d48', '#be185d'],
        route: '/videos',
      },
      {
        name: 'Kütüphane İstatistikleri',
        desc: 'Okuma Özeti & Lider Tablosu',
        icon: BookMarked,
        gradient: ['#0d9488', '#0f766e'],
        route: '/library-stats',
      },
      {
        name: 'Kitaplık Arşivi',
        desc: 'Kapak Onarımı & Görselsiz Kitaplar',
        icon: Library,
        gradient: ['#b45309', '#d97706'],
        route: '/library-archive',
      },
    ],
  },
];

const QUICK_ACTIONS: { name: string; icon: React.ElementType; gradient: [string, string]; route: string }[] = [
  {
    name: 'Faturalar',
    icon: Receipt,
    gradient: ['#0ea5e9', '#0284c7'],
    route: '/bills',
  },
  {
    name: 'Bütçe Raporları',
    icon: BarChart3,
    gradient: ['#8b5cf6', '#7c3aed'],
    route: '/budget-reports',
  },
  {
    name: 'Ödül Marketi',
    icon: Gift,
    gradient: ['#f59e0b', '#ea580c'],
    route: '/reward-market',
  },
  {
    name: 'Davranış Geçmişi',
    icon: History,
    gradient: ['#10b981', '#059669'],
    route: '/behavior-history',
  },
];

export default function MoreScreen() {
  const router = useRouter();
  const { logout, user, userName, familyName } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isWide = Math.min(winWidth, winHeight) >= 600;

  const [query, setQuery] = useState('');

  const displayName =
    userName || user?.displayName || user?.email?.split('@')[0] || 'Kullanıcı';
  const initial = displayName.charAt(0).toLocaleUpperCase('tr-TR');

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const normalizedQuery = query.trim().toLocaleLowerCase('tr-TR');

  const visibleSections = useMemo(() => {
    if (!normalizedQuery) return SECTIONS;
    return SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((feat) =>
        `${feat.name} ${feat.desc}`.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
      ),
    })).filter((section) => section.items.length > 0);
  }, [normalizedQuery]);

  const visibleQuickActions = useMemo(() => {
    if (!normalizedQuery) return QUICK_ACTIONS;
    return QUICK_ACTIONS.filter((q) =>
      q.name.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const renderFeatureRow = (feat: Feature, isLast: boolean) => {
    const Icon = feat.icon;
    return (
      <View key={feat.route}>
        <TouchableOpacity
          onPress={() => router.push(feat.route as any)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={feat.name}
          style={styles.itemRow}
        >
          <IconTile colors={feat.gradient} size={38} radius={12}>
            <Icon size={18} color="#ffffff" />
          </IconTile>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.itemTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {feat.name}
            </Text>
            <Text style={[styles.itemDesc, { color: theme.textMuted }]} numberOfLines={1}>
              {feat.desc}
            </Text>
          </View>
          <ChevronRight size={17} color={theme.textMuted} />
        </TouchableOpacity>
        {!isLast ? (
          <View style={[styles.divider, { backgroundColor: theme.divider }]} />
        ) : null}
      </View>
    );
  };

  const renderAccountRow = (
    title: string,
    desc: string,
    icon: React.ReactNode,
    colorsTuple: [string, string],
    onPress: () => void,
    danger = false
  ) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={styles.itemRow}
    >
      <IconTile colors={colorsTuple} size={38} radius={12}>
        {icon}
      </IconTile>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          style={[
            styles.itemTitle,
            { color: danger ? '#ef4444' : theme.textPrimary },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text style={[styles.itemDesc, { color: theme.textMuted }]} numberOfLines={1}>
          {desc}
        </Text>
      </View>
      <ChevronRight size={17} color={danger ? '#ef4444' : theme.textMuted} />
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Menü"
        subtitle="Tüm aile araçları"
        showBack={false}
        icon={<Sparkles size={18} color="#ffffff" />}
        iconColors={['#6366f1', '#7c3aed']}
        right={
          <HeaderAction
            onPress={() => router.push('/settings')}
            label="Ayarlar"
            variant="soft"
          >
            <Settings size={18} color={colors.primary} />
          </HeaderAction>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profile */}
        <Card padded={false}>
          <TouchableOpacity
            onPress={() => router.push('/profile')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Profil"
            style={styles.profileRow}
          >
            <LinearGradient
              colors={['#4f46e5', '#7c3aed']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>{initial}</Text>
            </LinearGradient>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text
                style={[styles.profileName, { color: theme.textPrimary }]}
                numberOfLines={1}
              >
                {displayName}
              </Text>
              <Text
                style={[styles.profileEmail, { color: theme.textMuted }]}
                numberOfLines={1}
              >
                {user?.email || 'Aile hesabı'}
              </Text>
              {familyName ? (
                <View style={{ marginTop: 6 }}>
                  <Badge label={familyName} color={colors.primary} />
                </View>
              ) : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <ChevronRight size={18} color={theme.textMuted} />
            </View>
          </TouchableOpacity>
        </Card>

        {/* Search */}
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder="Özellik, araç veya ayar ara..."
          returnKeyType="search"
          autoCorrect={false}
          icon={<Search size={18} color={theme.textMuted} />}
          right={
            query.length > 0 ? (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Aramayı temizle"
              >
                <X size={17} color={theme.textMuted} />
              </TouchableOpacity>
            ) : null
          }
        />

        {/* Quick access */}
        {visibleQuickActions.length > 0 ? (
          <View style={{ gap: 10 }}>
            <SectionHeader title="Hızlı Erişim" subtitle="Sık kullanılan araçlar" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingRight: 4 }}
            >
              {visibleQuickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <TouchableOpacity
                    key={action.route}
                    onPress={() => router.push(action.route as any)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={action.name}
                    style={[
                      styles.quickTile,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.cardBorder,
                      },
                    ]}
                  >
                    <IconTile colors={action.gradient} size={36} radius={12}>
                      <Icon size={17} color="#ffffff" />
                    </IconTile>
                    <Text
                      style={[styles.quickLabel, { color: theme.textPrimary }]}
                      numberOfLines={2}
                    >
                      {action.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Feature sections */}
        {visibleSections.length === 0 && visibleQuickActions.length === 0 ? (
          <EmptyState
            icon={<Search size={26} color={colors.primary} />}
            title="Sonuç bulunamadı"
            description={`"${query.trim()}" ile eşleşen bir araç yok. Farklı bir kelime deneyin.`}
            compact
          />
        ) : (
          <View
            style={[
              styles.sectionsWrap,
              isWide && styles.sectionsWrapWide,
            ]}
          >
            {visibleSections.map((section) => (
              <View
                key={section.title}
                style={[styles.sectionBlock, isWide && styles.sectionBlockWide]}
              >
                <SectionHeader title={section.title} style={{ marginBottom: 10 }} />
                <Card padded={false}>
                  {section.items.map((feat, idx) =>
                    renderFeatureRow(feat, idx === section.items.length - 1)
                  )}
                </Card>
              </View>
            ))}
          </View>
        )}

        {/* Account & settings */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Hesap & Ayarlar" style={{ marginBottom: 10 }} />
          <Card padded={false}>
            {renderAccountRow(
              'Profil',
              user?.email || 'Hesap bilgileri',
              <UserCircle size={18} color="#ffffff" />,
              ['#6366f1', '#8b5cf6'],
              () => router.push('/profile')
            )}
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            {renderAccountRow(
              'Ayarlar',
              'Bildirimler, tema, dil',
              <Settings size={18} color="#ffffff" />,
              ['#64748b', '#475569'],
              () => router.push('/settings')
            )}
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            {renderAccountRow(
              'Çıkış Yap',
              'Oturumu sonlandır',
              <LogOut size={18} color="#ffffff" />,
              ['#ef4444', '#dc2626'],
              () => {
                void handleLogout();
              },
              true
            )}
          </Card>
        </View>

        <Text style={[styles.footer, { color: isDark ? '#5b6780' : theme.textMuted }]}>
          Ailem • Aile Yönetim Paneli
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 128,
    gap: 18,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
  },
  profileName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  profileEmail: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  quickTile: {
    width: 104,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 8,
    lineHeight: 15,
  },
  sectionsWrap: {
    gap: 18,
  },
  sectionsWrapWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  sectionBlock: {
    gap: 0,
  },
  sectionBlockWide: {
    width: '48.5%',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  itemDesc: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 64,
  },
  footer: {
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
});
