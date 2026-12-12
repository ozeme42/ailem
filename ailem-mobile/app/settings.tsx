import { Stack, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import {
  Bell,
  BookPlus,
  ChevronLeft,
  ChevronRight,
  Globe,
  Layers,
  Library,
  Moon,
  Plus,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeBookCoverUri } from '../components/BookCoverImage';
import LibraryCategoryManagerModal from '../components/LibraryCategoryManagerModal';
import NewBookForm, { NewBookData } from '../components/NewBookForm';
import { BatchCoverProgress, runBatchCoverRepair } from '../lib/bookCoverTools';
import { Book } from '../lib/data';
import { addBook, onBooksUpdate, onTagsUpdate, updateTags } from '../lib/dataService';

export default function SettingsScreen() {
  const router = useRouter();
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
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
      Alert.alert('Başarılı', `"${formData.title}" kütüphaneye eklendi.`);
    } catch {
      Alert.alert('Hata', 'Kitap eklenirken bir sorun oluştu.');
    }
  };

  const missingCoverCount = useMemo(
    () => books.filter((b) => !normalizeBookCoverUri(b.image)).length,
    [books]
  );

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
      Alert.alert('Tamam', 'Arşivdeki tüm kitapların kapak görseli mevcut.');
      return;
    }

    Alert.alert(
      res.cancelled ? 'Durduruldu' : 'Tamamlandı ✨',
      `${res.scanned} kitap tarandı.\n• ${res.updated} kapak eklendi / onarıldı.\n• ${res.failed} kitap bulunamadı ("Görselsiz Kitapları Gör" üzerinden elle seçebilirsiniz).`
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
      <Stack.Screen options={{ headerShown: false }} />
      <View className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-row justify-between items-center shadow-sm z-10">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-full"
        >
          <ChevronLeft size={24} color="#64748b" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-slate-900 dark:text-white">Ayarlar</Text>
        <View className="w-10 h-10" />
      </View>

      <ScrollView contentContainerClassName="p-4" showsVerticalScrollIndicator={false}>
        <Text className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3 ml-2 mt-2">
          Tercihler
        </Text>
        <View className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden mb-6">
          <View className="flex-row items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
            <View className="flex-row items-center">
              <View
                className={`w-10 h-10 ${
                  isDarkMode ? 'bg-indigo-900/30' : 'bg-indigo-50'
                } rounded-xl items-center justify-center mr-4`}
              >
                {isDarkMode ? (
                  <Moon size={20} color="#6366f1" />
                ) : (
                  <Sun size={20} color="#6366f1" />
                )}
              </View>
              <Text className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                Karanlık Mod
              </Text>
            </View>
            <Switch
              value={isDarkMode}
              onValueChange={(val) => setColorScheme(val ? 'dark' : 'light')}
              trackColor={{ false: '#cbd5e1', true: '#818cf8' }}
              thumbColor={isDarkMode ? '#4f46e5' : '#f8fafc'}
            />
          </View>
          <View className="flex-row items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
            <View className="flex-row items-center">
              <View className="w-10 h-10 bg-amber-50 dark:bg-amber-900/30 rounded-xl items-center justify-center mr-4">
                <Bell size={20} color="#f59e0b" />
              </View>
              <Text className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                Bildirimler
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              trackColor={{ false: '#cbd5e1', true: '#fcd34d' }}
              thumbColor={notificationsEnabled ? '#f59e0b' : '#f8fafc'}
            />
          </View>
          <TouchableOpacity className="flex-row items-center p-4">
            <View className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl items-center justify-center mr-4">
              <Globe size={20} color="#10b981" />
            </View>
            <Text className="flex-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
              Dil Seçenekleri
            </Text>
            <Text className="text-slate-400 mr-2">Türkçe</Text>
            <ChevronRight size={20} color="#cbd5e1" />
          </TouchableOpacity>
        </View>

        <Text className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3 ml-2">
          Kitaplık & Arşiv Bakımı
        </Text>
        <View className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden mb-6">
          <TouchableOpacity
            onPress={handleBatchAutoFill}
            activeOpacity={0.8}
            className="flex-row items-center p-4 border-b border-slate-100 dark:border-slate-800"
          >
            <View
              className={`w-10 h-10 ${
                batchRunning ? 'bg-rose-50 dark:bg-rose-900/30' : 'bg-emerald-50 dark:bg-emerald-900/30'
              } rounded-xl items-center justify-center mr-4`}
            >
              {batchRunning ? (
                <ActivityIndicator size="small" color="#e11d48" />
              ) : (
                <Sparkles size={20} color="#10b981" />
              )}
            </View>
            <View className="flex-1 mr-2">
              <Text className="text-base font-semibold text-slate-800 dark:text-slate-100">
                {batchRunning ? 'Taramayı Durdur' : 'Eksik Kitap Kapaklarını Otomatik Bul'}
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {batchRunning
                  ? `${batchProgress.scanned}/${batchProgress.total} tarandı • +${batchProgress.updated} güncellendi`
                  : `${books.length} kitaplık arşivde ${missingCoverCount} görselsiz kayıt`}
              </Text>
            </View>
            <ChevronRight size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              router.push({ pathname: '/library-archive', params: { missingOnly: '1' } })
            }
            activeOpacity={0.8}
            className="flex-row items-center p-4 border-b border-slate-100 dark:border-slate-800"
          >
            <View className="w-10 h-10 bg-violet-50 dark:bg-violet-900/30 rounded-xl items-center justify-center mr-4">
              <Library size={20} color="#7c3aed" />
            </View>
            <View className="flex-1 mr-2">
              <Text className="text-base font-semibold text-slate-800 dark:text-slate-100">
                Görselsiz Kitapları Gör ({missingCoverCount})
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kapağı bulunamayanları Google Görseller ile elle seçin
              </Text>
            </View>
            <ChevronRight size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsAddBookModalOpen(true)}
            activeOpacity={0.8}
            className="flex-row items-center p-4 border-b border-slate-100 dark:border-slate-800"
          >
            <View className="w-10 h-10 bg-teal-50 dark:bg-teal-900/30 rounded-xl items-center justify-center mr-4">
              <BookPlus size={20} color="#0d9488" />
            </View>
            <View className="flex-1 mr-2">
              <Text className="text-base font-semibold text-slate-800 dark:text-slate-100">
                Hızlı Kitap Ekle
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Arama ile otomatik bilgi doldurup arşive kaydedin
              </Text>
            </View>
            <ChevronRight size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsCategoryModalOpen(true)}
            activeOpacity={0.8}
            className="p-4"
          >
            <View className="flex-row items-center">
              <View className="w-10 h-10 bg-amber-50 dark:bg-amber-900/30 rounded-xl items-center justify-center mr-4">
                <Layers size={20} color="#d97706" />
              </View>
              <View className="flex-1 mr-2">
                <Text className="text-base font-semibold text-slate-800 dark:text-slate-100">
                  Kategorileri Yönet & Düzenle ({allTags.length})
                </Text>
                <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Kategori ekleyin, adını değiştirin veya kaldırın
                </Text>
              </View>
              <ChevronRight size={20} color="#cbd5e1" />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
              contentContainerStyle={{ gap: 7 }}
            >
              <TouchableOpacity
                onPress={() => setIsCategoryModalOpen(true)}
                className="flex-row items-center px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800"
              >
                <Plus size={12} color="#059669" />
                <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300 ml-1">
                  Yeni Ekle / Düzenle
                </Text>
              </TouchableOpacity>

              {allTags.slice(0, 12).map((tag) => (
                <TouchableOpacity
                  key={tag}
                  onPress={() => setIsCategoryModalOpen(true)}
                  className="flex-row items-center px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {tag}
                  </Text>
                  <Text className="text-[10px] font-bold text-slate-400 ml-1.5">
                    {categoryCounts.get(tag) || 0}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </TouchableOpacity>
        </View>

        <Text className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3 ml-2">
          Hesap ve Güvenlik
        </Text>
        <View className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden mb-6">
          <TouchableOpacity className="flex-row items-center p-4 border-b border-slate-100 dark:border-slate-800">
            <View className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl items-center justify-center mr-4">
              <Shield size={20} color="#3b82f6" />
            </View>
            <Text className="flex-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
              Güvenlik ve Gizlilik
            </Text>
            <ChevronRight size={20} color="#cbd5e1" />
          </TouchableOpacity>
          <TouchableOpacity className="flex-row items-center p-4">
            <View className="w-10 h-10 bg-pink-50 dark:bg-pink-900/30 rounded-xl items-center justify-center mr-4">
              <Smartphone size={20} color="#ec4899" />
            </View>
            <Text className="flex-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
              Bağlı Cihazlar
            </Text>
            <ChevronRight size={20} color="#cbd5e1" />
          </TouchableOpacity>
        </View>

        <View className="items-center mt-4">
          <Text className="text-slate-400 font-medium">Ailem Uygulaması v1.0.0</Text>
        </View>
        <View className="h-10" />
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
          <View className="flex-1 bg-black/50 justify-end">
            <TouchableOpacity
              className="absolute inset-0"
              activeOpacity={1}
              onPress={() => setIsAddBookModalOpen(false)}
            />
            <View
              className="bg-white dark:bg-[#131624] rounded-t-[28px] overflow-hidden"
              style={{ height: '90%' }}
            >
              <View className="flex-row justify-between items-center px-5 py-4 border-b border-slate-100 dark:border-white/10">
                <View>
                  <Text className="text-lg font-bold text-slate-900 dark:text-white">
                    Yeni Kitap Ekle
                  </Text>
                  <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Arşiv ve aile kütüphanesine yeni kitap ekleyin
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAddBookModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                >
                  <X size={18} color="#64748b" />
                </TouchableOpacity>
              </View>
              <NewBookForm
                onSubmit={handleAddNewBook}
                onCancel={() => setIsAddBookModalOpen(false)}
                allTags={allTags}
                books={books}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
