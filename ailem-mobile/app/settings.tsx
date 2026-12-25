import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { useRouter } from 'expo-router';
import {
  Bell,
  BookPlus,
  ChevronRight,
  Globe,
  Layers,
  Library,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { normalizeBookCoverUri } from '../components/BookCoverImage';
import LibraryCategoryManagerModal from '../components/LibraryCategoryManagerModal';
import NewBookForm, { NewBookData } from '../components/NewBookForm';
import { BatchCoverProgress, runBatchCoverRepair } from '../lib/bookCoverTools';
import { Book } from '../lib/data';
import { addBook, onBooksUpdate, onTagsUpdate, updateTags } from '../lib/dataService';
import { getNotificationsEnabled, setNotificationsEnabled } from '../lib/notificationService';
import { getThemePreference, setThemePreference, ThemePreference } from '../lib/themePreference';
import { useAuth } from '../context/auth-context';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Badge,
  Card,
  Chip,
  IconTile,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
} from '../components/ui';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const { user, userName, userRole, familyName, logout } = useAuth();
  const { theme, isDark, colors } = useAppTheme();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [notificationsSaving, setNotificationsSaving] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isAddBookModalOpen, setIsAddBookModalOpen] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<BatchCoverProgress>({
    scanned: 0,
    total: 0,
    updated: 0,
    failed: 0,
  });
  const cancelRef = useRef(false);

  useEffect(() => {
    let active = true;
    getThemePreference().then((preference) => {
      if (active) setThemePreferenceState(preference);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getNotificationsEnabled()
      .then((enabled) => {
        if (active) {
          setNotificationsEnabledState(enabled);
          setNotificationsLoaded(true);
        }
      })
      .catch(() => setNotificationsLoaded(true));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubBooks = onBooksUpdate(setBooks);
    const unsubTags = onTagsUpdate('libraryTags', setAllTags);
    return () => {
      if (typeof unsubBooks === 'function') unsubBooks();
      if (typeof unsubTags === 'function') unsubTags();
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    books.forEach((b) => {
      (b.tags || []).forEach((t) => {
        map.set(t, (map.get(t) || 0) + 1);
      });
    });
    return map;
  }, [books]);

  const handleAddNewBook = async (formData: NewBookData) => {
    try {
      await addBook({
        title: formData.title,
        author: formData.author,
        pageCount: formData.pageCount,
        description: formData.description,
        isForChildren: formData.isForChildren,
        image: formData.image || 'https://placehold.co/300x450.png',
        tags: formData.tags,
        type: 'Kitap',
        rating: 0,
      });
      if (formData.tags?.length) {
        const merged = Array.from(new Set([...allTags, ...formData.tags]));
        await updateTags('libraryTags', merged);
      }
      setIsAddBookModalOpen(false);
      notify('Başarılı', `"${formData.title}" kütüphaneye eklendi.`);
    } catch {
      notify('Hata', 'Kitap eklenirken bir sorun oluştu.');
    }
  };

  const missingCoverCount = useMemo(
    () => books.filter((b) => !normalizeBookCoverUri(b.image)).length,
    [books]
  );

  const handleThemeChange = async (next: ThemePreference) => {
    setThemePreferenceState(next);
    try {
      setColorScheme(next);
      await setThemePreference(next);
    } catch {
      notify('Hata', 'Tema tercihi kaydedilemedi.');
    }
  };

  const themeDescription =
    themePreference === 'system'
      ? `Sistem teması (şu an ${isDarkMode ? 'koyu' : 'açık'})`
      : themePreference === 'dark'
        ? 'Koyu tema etkin'
        : 'Açık tema etkin';

  const handleToggleNotifications = async (value: boolean) => {
    if (notificationsSaving) return;
    const previous = notificationsEnabled;
    setNotificationsEnabledState(value);
    setNotificationsSaving(true);
    try {
      await setNotificationsEnabled(value);
    } catch {
      setNotificationsEnabledState(previous);
      notify('Hata', 'Bildirim tercihi kaydedilemedi.');
    } finally {
      setNotificationsSaving(false);
    }
  };

  const handleBatchAutoFill = async () => {
    if (batchRunning) {
      cancelRef.current = true;
      return;
    }

    cancelRef.current = false;
    setBatchRunning(true);
    const res = await runBatchCoverRepair(
      books,
      (p) => setBatchProgress(p),
      () => cancelRef.current
    );
    setBatchRunning(false);

    if (res.total === 0) {
      notify('Tamam', 'Arşivdeki tüm kitapların kapak görseli mevcut.');
      return;
    }

    notify(
      res.cancelled ? 'Durduruldu' : 'Tamamlandı ✨',
      `${res.scanned} kitap tarandı.\n• ${res.updated} kapak eklendi / onarıldı.\n• ${res.failed} kitap bulunamadı ("Görselsiz Kitapları Gör" üzerinden elle seçebilirsiniz).`
    );
  };

  const handleSignOut = () => {
    const doLogout = async () => {
      try {
        await logout();
        router.replace('/login');
      } catch {
        notify('Hata', 'Çıkış yapılamadı. Lütfen tekrar deneyin.');
      }
    };
    const message = 'Hesabınızdan çıkmak istediğinize emin misiniz?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void doLogout();
      return;
    }
    Alert.alert('Çıkış Yap', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış Yap', style: 'destructive', onPress: () => { void doLogout(); } },
    ]);
  };

  const displayName = userName || user?.displayName || user?.email?.split('@')[0] || 'Aile Üyesi';
  const displayEmail = user?.email || '';

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Ayarlar"
        subtitle="Tercihler, hesap ve kitaplık bakımı"
        icon={<Settings size={19} color="#fff" />}
        iconColors={['#6366f1', '#4f46e5']}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 18) + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Tercihler ─── */}
        <SectionHeader
          title="Tercihler"
          icon={<Sun size={17} color="#6366f1" />}
          iconColors={['#6366f1', '#4f46e5']}
          style={{ marginTop: 4 }}
        />
        <Card padded={false} style={{ marginBottom: 20 }}>
          <View style={{ borderBottomWidth: 1, borderBottomColor: theme.divider }}>
            <View style={styles.row}>
              <IconTile colors={isDarkMode ? ['#4f46e5', '#4338ca'] : ['#fbbf24', '#f59e0b']} size={40} radius={13}>
                {isDarkMode ? <Moon size={19} color="#fff" /> : <Sun size={19} color="#fff" />}
              </IconTile>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Görünüm</Text>
                <Text style={[styles.rowDesc, { color: theme.textMuted }]}>{themeDescription}</Text>
              </View>
            </View>
            <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
              <SegmentedControl
                value={themePreference}
                onChange={(value) => { void handleThemeChange(value); }}
                options={[
                  {
                    key: 'light',
                    label: 'Açık',
                    icon: <Sun size={14} color={themePreference === 'light' ? colors.primary : theme.textMuted} />,
                  },
                  {
                    key: 'dark',
                    label: 'Koyu',
                    icon: <Moon size={14} color={themePreference === 'dark' ? colors.primary : theme.textMuted} />,
                  },
                  {
                    key: 'system',
                    label: 'Sistem',
                    icon: <Monitor size={14} color={themePreference === 'system' ? colors.primary : theme.textMuted} />,
                  },
                ]}
              />
            </View>
          </View>

          <View style={[styles.row, { borderBottomWidth: 1, borderBottomColor: theme.divider }]}>
            <IconTile colors={['#f59e0b', '#d97706']} size={40} radius={13}>
              <Bell size={19} color="#fff" />
            </IconTile>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Bildirimler</Text>
              <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                Etkinlik ve fatura son gün hatırlatıcıları
              </Text>
            </View>
            {!notificationsLoaded || notificationsSaving ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Switch
                value={notificationsEnabled}
                onValueChange={handleToggleNotifications}
                trackColor={{ false: isDark ? '#334155' : '#cbd5e1', true: '#fcd34d' }}
                thumbColor={notificationsEnabled ? '#f59e0b' : '#f8fafc'}
                accessibilityLabel="Bildirimler"
              />
            )}
          </View>

          <View style={styles.row}>
            <IconTile colors={['#10b981', '#059669']} size={40} radius={13}>
              <Globe size={19} color="#fff" />
            </IconTile>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Dil</Text>
              <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                Uygulama arayüzü varsayılan dili
              </Text>
            </View>
            <Badge label="Türkçe" color={colors.primary} />
          </View>
        </Card>

        {/* ─── Hesap ─── */}
        <SectionHeader
          title="Hesap"
          icon={<UserIcon size={17} color="#0ea5e9" />}
          iconColors={['#0ea5e9', '#0284c7']}
        />
        <Card style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconTile colors={['#0ea5e9', '#6366f1']} size={46} radius={15}>
              <UserIcon size={22} color="#fff" />
            </IconTile>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text numberOfLines={1} style={{ fontSize: 15.5, fontWeight: '800', color: theme.textPrimary }}>
                {displayName}
              </Text>
              {displayEmail ? (
                <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted, marginTop: 2 }}>
                  {displayEmail}
                </Text>
              ) : null}
              {userRole || familyName ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
                  {userRole ? <Badge label={userRole} color="#6366f1" /> : null}
                  {familyName ? <Badge label={familyName} color="#0d9488" /> : null}
                </View>
              ) : null}
            </View>
          </View>
          <AppButton
            title="Çıkış Yap"
            variant="danger"
            size="sm"
            icon={<LogOut size={15} color="#fff" />}
            onPress={handleSignOut}
            style={{ marginTop: 14 }}
          />
        </Card>

        {/* ─── Kitaplık & Arşiv Bakımı ─── */}
        <SectionHeader
          title="Kitaplık & Arşiv Bakımı"
          subtitle={`${books.length} kitap • ${missingCoverCount} görselsiz kayıt`}
          icon={<Library size={17} color="#10b981" />}
          iconColors={['#10b981', '#059669']}
        />
        <Card padded={false} style={{ marginBottom: 20 }}>
          <TouchableOpacity
            onPress={handleBatchAutoFill}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={batchRunning ? 'Taramayı durdur' : 'Eksik kitap kapaklarını otomatik bul'}
            style={[styles.row, { borderBottomWidth: 1, borderBottomColor: theme.divider }]}
          >
            <IconTile
              colors={batchRunning ? ['#f43f5e', '#e11d48'] : ['#10b981', '#059669']}
              size={40}
              radius={13}
            >
              {batchRunning ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Sparkles size={19} color="#fff" />
              )}
            </IconTile>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                {batchRunning ? 'Taramayı Durdur' : 'Eksik Kitap Kapaklarını Otomatik Bul'}
              </Text>
              <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                {batchRunning
                  ? `${batchProgress.scanned}/${batchProgress.total} tarandı • +${batchProgress.updated} güncellendi`
                  : `${books.length} kitaplık arşivde ${missingCoverCount} görselsiz kayıt`}
              </Text>
            </View>
            <ChevronRight size={19} color={theme.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push({ pathname: '/library-archive', params: { missingOnly: '1' } })}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Görselsiz kitapları gör, ${missingCoverCount} kayıt`}
            style={[styles.row, { borderBottomWidth: 1, borderBottomColor: theme.divider }]}
          >
            <IconTile colors={['#8b5cf6', '#7c3aed']} size={40} radius={13}>
              <Library size={19} color="#fff" />
            </IconTile>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                Görselsiz Kitapları Gör
              </Text>
              <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                Kapağı bulunamayanları Google Görseller ile elle seçin
              </Text>
            </View>
            <Badge label={missingCoverCount} color="#8b5cf6" />
            <ChevronRight size={19} color={theme.textMuted} style={{ marginLeft: 4 }} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsAddBookModalOpen(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Hızlı kitap ekle"
            style={[styles.row, { borderBottomWidth: 1, borderBottomColor: theme.divider }]}
          >
            <IconTile colors={['#14b8a6', '#0d9488']} size={40} radius={13}>
              <BookPlus size={19} color="#fff" />
            </IconTile>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Hızlı Kitap Ekle</Text>
              <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                Arama ile otomatik bilgi doldurup arşive kaydedin
              </Text>
            </View>
            <ChevronRight size={19} color={theme.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsCategoryModalOpen(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Kategorileri yönet, ${allTags.length} kategori`}
            style={{ padding: 14 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconTile colors={['#f59e0b', '#d97706']} size={40} radius={13}>
                <Layers size={19} color="#fff" />
              </IconTile>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Kategorileri Yönet & Düzenle
                </Text>
                <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                  Kategori ekleyin, adını değiştirin veya kaldırın
                </Text>
              </View>
              <Badge label={allTags.length} color="#f59e0b" />
              <ChevronRight size={19} color={theme.textMuted} style={{ marginLeft: 4 }} />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 12 }}
              contentContainerStyle={{ gap: 7 }}
            >
              <TouchableOpacity
                onPress={() => setIsCategoryModalOpen(true)}
                activeOpacity={0.8}
                style={[
                  styles.tagAdd,
                  {
                    backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ecfdf5',
                    borderColor: isDark ? 'rgba(16,185,129,0.32)' : '#a7f3d0',
                  },
                ]}
              >
                <Plus size={13} color={isDark ? '#6ee7b7' : '#059669'} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: isDark ? '#6ee7b7' : '#047857', marginLeft: 4 }}>
                  Yeni Ekle / Düzenle
                </Text>
              </TouchableOpacity>

              {allTags.slice(0, 12).map((tag) => (
                <Chip
                  key={tag}
                  label={`${tag} · ${categoryCounts.get(tag) || 0}`}
                  color="#f59e0b"
                  onPress={() => setIsCategoryModalOpen(true)}
                  style={{ paddingVertical: 7, paddingHorizontal: 11 }}
                />
              ))}
            </ScrollView>
          </TouchableOpacity>
        </Card>

        <Card style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <IconTile colors={['#64748b', '#475569']} size={34} radius={11}>
              <Trash2 size={16} color="#fff" />
            </IconTile>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.textPrimary }}>Ailem</Text>
              <Text style={{ fontSize: 11.5, fontWeight: '500', color: theme.textMuted, marginTop: 1 }}>
                Aile yaşam ve öğrenme uygulaması • v1.0.0
              </Text>
            </View>
          </View>
        </Card>
      </ScrollView>

      <LibraryCategoryManagerModal
        visible={isCategoryModalOpen}
        categories={allTags}
        books={books}
        onClose={() => setIsCategoryModalOpen(false)}
      />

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
          <View style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsAddBookModalOpen(false)}
            />
            <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: theme.textPrimary }}>
                    Yeni Kitap Ekle
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '500', color: theme.textMuted, marginTop: 2 }}>
                    Arşiv ve aile kütüphanesine yeni kitap ekleyin
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAddBookModalOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={[styles.closeBtn, { backgroundColor: theme.cardSubtle }]}
                >
                  <X size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>
              {isAddBookModalOpen && (
              <NewBookForm
                onSubmit={handleAddNewBook}
                onCancel={() => setIsAddBookModalOpen(false)}
                allTags={allTags}
                books={books}
              />
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  rowDesc: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 16,
  },
  tagAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    height: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
