import { View, Text, ScrollView, FlatList, TouchableOpacity, ActivityIndicator, Image, TextInput, Modal, Alert, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useColorScheme } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Search, Plus, X, Trash2, Edit, Check, Settings, BookOpen, Layers, Star, LayoutGrid, LayoutList, Columns, Sparkles, RefreshCw } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAuth } from '../context/auth-context';
import { 
  onBooksUpdate, 
  onTagsUpdate, 
  updateBook, 
  deleteBook, 
  updateTags, 
  deleteLibraryCategory,
  addBook,
  addBookToMemberLibrary, 
  onUserLibrariesUpdate 
} from '../lib/dataService';
import { Book, UserLibrary } from '../lib/data';
import NewBookForm from '../components/NewBookForm';
import BookCoverImage, { normalizeBookCoverUri } from '../components/BookCoverImage';
import CoverSearchModal from '../components/CoverSearchModal';
import EditBookModal from '../components/EditBookModal';
import LibraryCategoryManagerModal from '../components/LibraryCategoryManagerModal';
import { runBatchCoverRepair } from '../lib/bookCoverTools';

const themeColors = {
  PAGE_BG: 'bg-[#e8f8f5] dark:bg-[#0b1b18]',
  CARD_BG: 'bg-white/60 dark:bg-white/5',
  BORDER: 'border-white/80 dark:border-white/10',
  TEXT_MAIN: 'text-slate-800 dark:text-slate-100',
  TEXT_MUTED: 'text-slate-500 dark:text-slate-400',
};

export default function LibraryArchiveScreen() {
  const router = useRouter();
  const { missingOnly } = useLocalSearchParams<{ missingOnly?: string }>();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { familyId, familyMembers } = useAuth();

  // State
  const [books, setBooks] = useState<Book[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [userLibraries, setUserLibraries] = useState<UserLibrary[]>([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState<'books' | 'shelves'>('books');
  const [layoutMode, setLayoutMode] = useState<'shelves' | 'grid' | 'list' | 'bookshelf'>('shelves');
  const [activeTab, setActiveTab] = useState<'adults' | 'children'>('adults');
  const [onlyMissingCovers, setOnlyMissingCovers] = useState(missingOnly === '1');
  const [searchQuery, setSearchQuery] = useState('');

  // Batch auto-cover recovery state
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ scanned: 0, total: 0, updated: 0, failed: 0 });
  const batchCancelRef = useRef(false);
  const [isCoverSearchOpen, setIsCoverSearchOpen] = useState(false);
  
  // Tag Creation
  const [newTagName, setNewTagName] = useState("");

  // Modals
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  
  // Selected / Editing Book
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  useEffect(() => {
    let unsubscribeBooks = () => {};
    let unsubscribeTags = () => {};
    let unsubscribeLibraries = () => {};

    try {
      unsubscribeBooks = onBooksUpdate(setBooks);
      unsubscribeTags = onTagsUpdate("libraryTags", setAllTags);
      if (familyId) {
        unsubscribeLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
      }
      setLoading(false);
    } catch (e) {
      console.log('Error loading archive data:', e);
      setLoading(false);
    }

    return () => {
      unsubscribeBooks();
      unsubscribeTags();
      unsubscribeLibraries();
    };
  }, [familyId]);

  const missingCoverBooks = useMemo(
    () => books.filter((b) => !normalizeBookCoverUri(b.image)),
    [books]
  );

  // Calculations
  const filteredBooks = useMemo(() => {
    return books.filter(book => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = q === "" || 
        book.title.toLowerCase().includes(q) || 
        (book.author && book.author.toLowerCase().includes(q));
      
      const matchesTab = activeTab === 'children' ? book.isForChildren : !book.isForChildren;
      const matchesMissing = !onlyMissingCovers || !normalizeBookCoverUri(book.image);
      
      return matchesSearch && matchesTab && matchesMissing;
    });
  }, [books, searchQuery, activeTab, onlyMissingCovers]);

  // Group books by shelf
  const booksByShelf = useMemo(() => {
     const grouped = new Map<string, Book[]>();
     
     allTags.forEach(tag => grouped.set(tag, []));
     grouped.set("Rafsız Kitaplar", []);

     filteredBooks.forEach(book => {
         if (!book.tags || book.tags.length === 0) {
             grouped.get("Rafsız Kitaplar")?.push(book);
         } else {
             book.tags.forEach(tag => {
                 if (grouped.has(tag)) {
                     grouped.get(tag)?.push(book);
                 } else {
                     grouped.set(tag, [book]);
                 }
             });
         }
     });

     return grouped;
  }, [filteredBooks, allTags]);

  // Get assignments map for selectedBook: memberId -> boolean (is in library)
  const bookAssignments = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!selectedBook) return map;
    
    familyMembers.forEach(member => {
      const memberLib = userLibraries.find(lib => lib.memberId === member.id);
      const isAssigned = memberLib?.books?.some(b => b.bookId === selectedBook.id) || false;
      map.set(member.id, isAssigned);
    });
    
    return map;
  }, [selectedBook, familyMembers, userLibraries]);

  const handleAssignToMember = async (memberId: string) => {
    if (!familyId || !selectedBook) return;
    try {
      const res = await addBookToMemberLibrary(familyId, memberId, selectedBook.id);
      const member = familyMembers.find(m => m.id === memberId);
      if (res === 'added') {
        Alert.alert("Başarılı", `Kitap ${member?.name} kütüphanesine (Sıradakiler) eklendi.`);
      } else {
        Alert.alert("Bilgi", `Bu kitap zaten ${member?.name} kütüphanesinde bulunuyor.`);
      }
    } catch (e) {
      Alert.alert("Hata", "Kitap atama sırasında hata oluştu.");
    }
  };

  const handleAddNewBook = async (formData: any) => {
    try {
      const newBook = {
        ...formData,
        type: "Kitap",
        rating: 0,
        image: formData.image || 'https://placehold.co/300x450.png',
      };
      await addBook(newBook);

      if (formData.tags && formData.tags.length > 0) {
        const uniqueTags = Array.from(new Set([...allTags, ...formData.tags]));
        await updateTags("libraryTags", uniqueTags);
      }

      setIsAddModalOpen(false);
      Alert.alert("Başarılı", `"${formData.title}" başarıyla veritabanına eklendi.`);
    } catch (e) {
      Alert.alert("Hata", "Yeni kitap eklenirken hata oluştu.");
    }
  };

  const handleBatchFillMissingCovers = async () => {
    if (batchRunning) {
      batchCancelRef.current = true;
      return;
    }

    batchCancelRef.current = false;
    setBatchRunning(true);
    const result = await runBatchCoverRepair(
      books,
      (p) => setBatchProgress(p),
      () => batchCancelRef.current
    );
    setBatchRunning(false);

    if (result.total === 0) {
      Alert.alert('Tamam', 'Arşivdeki tüm kitapların kapak görseli mevcut.');
      return;
    }

    Alert.alert(
      result.cancelled ? 'Durduruldu' : 'Tamamlandı ✨',
      `${result.scanned} kitap tarandı.\n• ${result.updated} kapak otomatik eklendi / onarıldı.\n• ${result.failed} kitap bulunamadı ("Görselsiz Kitaplar" filtresinden elle seçebilirsiniz).`
    );
  };

  const handleDeleteBookConfirm = async (bookId: string, title: string) => {
    Alert.alert(
      "Kitabı Sil",
      `"${title}" eserini veritabanından tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
      [
        { text: "Vazgeç", style: "cancel" },
        { 
          text: "Sil", 
          style: "destructive",
          onPress: async () => {
            try {
              await deleteBook(bookId);
              setIsDetailModalOpen(false);
              setSelectedBook(null);
              Alert.alert("Başarılı", "Kitap veritabanından silindi.");
            } catch(e) {
              Alert.alert("Hata", "Kitap silinirken bir sorun oluştu.");
            }
          }
        }
      ]
    );
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) {
      Alert.alert("Hata", "Lütfen bir raf adı girin.");
      return;
    }

    if (allTags.includes(newTagName.trim())) {
      Alert.alert("Bilgi", "Bu raf zaten bulunuyor.");
      return;
    }

    try {
      const updated = [...allTags, newTagName.trim()];
      await updateTags("libraryTags", updated);
      setNewTagName("");
      Alert.alert("Başarılı", "Yeni raf başarıyla oluşturuldu.");
    } catch(e) {
      Alert.alert("Hata", "Raf oluşturulurken hata oluştu.");
    }
  };

  const handleDeleteTag = async (tag: string) => {
    Alert.alert(
      "Rafı Sil",
      `"${tag}" kategorisini silmek istediğinize emin misiniz? Bu kategoriye bağlı kitaplardan da kaldırılacaktır.`,
      [
        { text: "İptal", style: "cancel" },
        { 
          text: "Sil", 
          style: "destructive",
          onPress: async () => {
            try {
              await deleteLibraryCategory(tag, true);
            } catch (e) {
              Alert.alert("Hata", "Raf silinirken sorun oluştu.");
            }
          }
        }
      ]
    );
  };

  const handleOpenEdit = (book: Book) => {
    setEditingBook(book);
    if (isDetailModalOpen) {
      setIsDetailModalOpen(false);
      setTimeout(() => {
        setIsEditModalOpen(true);
      }, 220);
    } else {
      setIsEditModalOpen(true);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-[#F2F2F7] dark:bg-black">
        <ActivityIndicator size="large" color="#16a085" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#e8f8f5] dark:bg-[#0b1b18]">
      <Stack.Screen options={{ headerShown: false }} />
      
      {/* Background Glowing Orbs (Premium Colorful Theme) */}
      <View className="absolute inset-0 pointer-events-none overflow-hidden" style={StyleSheet.absoluteFill}>
        <View style={{
          position: 'absolute',
          top: -160,
          right: -160,
          width: 384,
          height: 384,
          borderRadius: 192,
          backgroundColor: isDark ? 'rgba(22, 160, 133, 0.06)' : 'rgba(22, 160, 133, 0.15)',
          transform: [{ scale: 2.0 }],
          opacity: 0.8,
        }} />
        <View style={{
          position: 'absolute',
          bottom: -160,
          left: -160,
          width: 384,
          height: 384,
          borderRadius: 192,
          backgroundColor: isDark ? 'rgba(46, 204, 113, 0.06)' : 'rgba(46, 204, 113, 0.15)',
          transform: [{ scale: 2.0 }],
          opacity: 0.8,
        }} />
        <View style={{
          position: 'absolute',
          top: '33%',
          left: '25%',
          width: 192,
          height: 192,
          borderRadius: 96,
          backgroundColor: isDark ? 'rgba(52, 152, 219, 0.04)' : 'rgba(52, 152, 219, 0.12)',
          transform: [{ scale: 2.5 }],
          opacity: 0.6,
        }} />
      </View>

      {/* Header */}
      <View className="z-40 pb-2" style={{
        backgroundColor: isDark ? 'rgba(28, 28, 30, 0.4)' : 'rgba(255, 255, 255, 0.4)',
        borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.6)',
        borderBottomWidth: 1 
      }}>
        <SafeAreaView edges={['top']} className="m-0 p-0" />
        <View className="flex-row items-center justify-between px-4 h-12">
            <TouchableOpacity onPress={() => router.back()} className="w-10 h-10 items-center justify-center -ml-3 active:opacity-50">
                <ChevronLeft size={28} color="#16a085" />
            </TouchableOpacity>
            
            <View className="absolute left-0 right-0 text-center pointer-events-none">
                <Text className="text-[17px] font-semibold tracking-tight text-slate-800 dark:text-slate-100">Arşiv & Veritabanı</Text>
                <Text className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">Aile Kütüphanesi</Text>
            </View>

            <TouchableOpacity 
              onPress={() => setView(view === 'books' ? 'shelves' : 'books')}
              className="w-9 h-9 items-center justify-center rounded-full shadow-sm border"
              style={{
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.65)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)',
              }}
            >
                {view === 'books' ? <Settings size={18} color="#16a085" /> : <BookOpen size={18} color="#16a085" />}
            </TouchableOpacity>
        </View>
      </View>

      {/* BOOKS VIEW */}
      {view === 'books' ? (
        <View className="flex-1">
            {/* Search and Tabs */}
            <View className="px-4 py-3 gap-3" style={{
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.65)',
              borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)',
              borderBottomWidth: 1
            }}>
                <View className="flex-row items-center rounded-xl px-3 py-1 border" style={{
                  backgroundColor: isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(226, 232, 240, 0.5)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(203, 213, 225, 0.3)',
                }}>
                   <Search size={18} color={isDark ? '#94a3b8' : '#64748b'} />
                   <TextInput 
                     placeholder="Kitap veya yazar ara..."
                     placeholderTextColor={isDark ? '#475569' : '#94a3b8'}
                     value={searchQuery}
                     onChangeText={setSearchQuery}
                     className="flex-1 ml-2 text-[#1C1C1E] dark:text-white h-10 font-medium text-sm"
                   />
                </View>

                {/* Yetişkin / Çocuk Tabs */}
                <View className="flex-row p-1 rounded-xl border" style={{
                  backgroundColor: isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(226, 232, 240, 0.5)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(203, 213, 225, 0.3)',
                }}>
                    <TouchableOpacity 
                      onPress={() => setActiveTab('adults')}
                      className="flex-1 py-2 rounded-lg items-center"
                      style={activeTab === 'adults' ? { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'white' } : {}}
                    >
                      <Text className={activeTab === 'adults' ? "text-xs font-bold text-[#16a085]" : "text-xs font-bold text-slate-500 dark:text-slate-400"}>Yetişkin Kitapları</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      onPress={() => setActiveTab('children')}
                      className="flex-1 py-2 rounded-lg items-center"
                      style={activeTab === 'children' ? { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'white' } : {}}
                    >
                      <Text className={activeTab === 'children' ? "text-xs font-bold text-[#16a085]" : "text-xs font-bold text-slate-500 dark:text-slate-400"}>Çocuk Kitapları</Text>
                    </TouchableOpacity>
                </View>

                {onlyMissingCovers ? (
                  <TouchableOpacity
                    onPress={() => setOnlyMissingCovers(false)}
                    className="self-start flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-600"
                  >
                    <Text className="text-white text-xs font-bold">
                      Sadece Görselsizler ({missingCoverBooks.length})
                    </Text>
                    <X size={13} color="white" />
                  </TouchableOpacity>
                ) : null}
                {/* Görünüm Seçenekleri Switcher Bar */}
                <View className="flex-row items-center justify-between px-1 pt-1">
                    <Text className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Görünüm Seçenekleri</Text>
                    <View className="flex-row items-center p-1 rounded-xl" style={{
                      backgroundColor: isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(226, 232, 240, 0.5)',
                    }}>
                        <TouchableOpacity 
                          onPress={() => setLayoutMode('shelves')}
                          className="px-2.5 py-1 rounded-lg flex-row items-center gap-1"
                          style={layoutMode === 'shelves' ? { backgroundColor: '#16a085' } : {}}
                        >
                          <Layers size={13} color={layoutMode === 'shelves' ? 'white' : (isDark ? '#94a3b8' : '#64748b')} />
                          <Text className={`text-[10px] font-bold ${layoutMode === 'shelves' ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>Raflar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                          onPress={() => setLayoutMode('grid')}
                          className="px-2.5 py-1 rounded-lg flex-row items-center gap-1"
                          style={layoutMode === 'grid' ? { backgroundColor: '#16a085' } : {}}
                        >
                          <LayoutGrid size={13} color={layoutMode === 'grid' ? 'white' : (isDark ? '#94a3b8' : '#64748b')} />
                          <Text className={`text-[10px] font-bold ${layoutMode === 'grid' ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>Izgara</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                          onPress={() => setLayoutMode('list')}
                          className="px-2.5 py-1 rounded-lg flex-row items-center gap-1"
                          style={layoutMode === 'list' ? { backgroundColor: '#16a085' } : {}}
                        >
                          <LayoutList size={13} color={layoutMode === 'list' ? 'white' : (isDark ? '#94a3b8' : '#64748b')} />
                          <Text className={`text-[10px] font-bold ${layoutMode === 'list' ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>Liste</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                          onPress={() => setLayoutMode('bookshelf')}
                          className="px-2.5 py-1 rounded-lg flex-row items-center gap-1"
                          style={layoutMode === 'bookshelf' ? { backgroundColor: '#16a085' } : {}}
                        >
                          <Columns size={13} color={layoutMode === 'bookshelf' ? 'white' : (isDark ? '#94a3b8' : '#64748b')} />
                          <Text className={`text-[10px] font-bold ${layoutMode === 'bookshelf' ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>Kitaplık</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* Books List / Virtualized Grid */}
            {filteredBooks.length === 0 ? (
              <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
                <View className="items-center justify-center py-20">
                    <View className="w-20 h-20 rounded-full items-center justify-center mb-4 shadow-sm border"
                          style={{
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.65)',
                            borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)',
                            borderWidth: 1
                          }}
                    >
                       <BookOpen size={36} color={isDark ? '#94a3b8' : '#64748b'} style={{ opacity: 0.5 }} />
                    </View>
                    <Text className="text-slate-500 dark:text-slate-400 font-bold text-sm">Filtrelere uygun kitap bulunamadı.</Text>
                </View>
              </ScrollView>
            ) : layoutMode === 'grid' || searchQuery.length > 0 ? (
              <FlatList
                key="archive-grid"
                data={filteredBooks}
                numColumns={3}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingTop: 18, paddingBottom: 100 }}
                columnWrapperStyle={{ justifyContent: 'space-between' }}
                initialNumToRender={12}
                maxToRenderPerBatch={12}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
                renderItem={({ item: book }) => (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setSelectedBook(book);
                      setIsDetailModalOpen(true);
                    }}
                    onLongPress={() => handleOpenEdit(book)}
                    className="w-[31%] mb-4"
                  >
                    <View className="aspect-[2/3] w-full bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm relative">
                      <BookCoverImage
                        uri={book.image}
                        title={book.title}
                        author={book.author}
                        style={{ width: '100%', height: '100%' }}
                        compact
                      />
                      <View
                        className="absolute inset-0 rounded-xl pointer-events-none border"
                        style={{ borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)', borderWidth: 1 }}
                      />
                    </View>
                    <Text className="text-xs font-bold leading-tight mt-2 text-slate-800 dark:text-slate-100" numberOfLines={2}>
                      {book.title}
                    </Text>
                    <Text className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5" numberOfLines={1}>
                      {book.author || 'Bilinmeyen Yazar'}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            ) : layoutMode === 'list' ? (
              <FlatList
                key="archive-list"
                data={filteredBooks}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 12 }}
                initialNumToRender={10}
                maxToRenderPerBatch={10}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
                renderItem={({ item: book }) => (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setSelectedBook(book);
                      setIsDetailModalOpen(true);
                    }}
                    onLongPress={() => handleOpenEdit(book)}
                    className="flex-row items-center p-3 rounded-2xl border"
                    style={{
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.7)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)',
                    }}
                  >
                    <View className="w-14 h-20 rounded-xl bg-slate-200 dark:bg-slate-800 overflow-hidden mr-3 border border-black/5 dark:border-white/10">
                      <BookCoverImage uri={book.image} title={book.title} style={{ width: '100%', height: '100%' }} compact />
                    </View>
                    <View className="flex-1 justify-center">
                      <Text className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-0.5" numberOfLines={1}>
                        {book.title}
                      </Text>
                      <Text className="text-xs font-semibold text-[#16a085] mb-2" numberOfLines={1}>
                        {book.author || 'Bilinmeyen Yazar'}
                      </Text>
                      <View className="flex-row items-center gap-3">
                        {book.pageCount ? (
                          <Text className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {book.pageCount} Sayfa
                          </Text>
                        ) : null}
                        {book.rating ? (
                          <View className="flex-row items-center gap-1">
                            <Star size={12} color="#FF9500" fill="#FF9500" />
                            <Text className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                              {book.rating.toFixed(1)}
                            </Text>
                          </View>
                        ) : null}
                        {book.tags && book.tags.length > 0 && (
                          <View className="bg-emerald-500/10 px-2 py-0.5 rounded-md">
                            <Text className="text-[10px] font-bold text-[#16a085]">{book.tags[0]}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                )}
              />
            ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
                {layoutMode === 'bookshelf' ? (
                    /* AHŞAP KİTAPLIK GÖRÜNÜMÜ (Wooden Bookshelf Rows) */
                    <View className="gap-8">
                       {Array.from(booksByShelf.entries()).map(([shelfName, booksInShelf]) => {
                           if (booksInShelf.length === 0) return null;
                           
                           return (
                               <View key={shelfName}>
                                   <View className="flex-row items-center justify-between mb-2 px-1">
                                       <Text className="text-base font-bold text-amber-900 dark:text-amber-200">🪵 {shelfName}</Text>
                                       <View className="bg-amber-900/10 dark:bg-amber-100/10 px-2.5 py-0.5 rounded-full">
                                         <Text className="text-[10px] font-bold text-amber-800 dark:text-amber-300">{booksInShelf.length} Kitap</Text>
                                       </View>
                                   </View>

                                   <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 px-4 pt-1">
                                       {booksInShelf.map((book, index) => (
                                           <TouchableOpacity 
                                             key={`${book.id}-${index}`}
                                             activeOpacity={0.8}
                                             onPress={() => {
                                               setSelectedBook(book);
                                               setIsDetailModalOpen(true);
                                             }}
                                             onLongPress={() => handleOpenEdit(book)}
                                             className="w-[100px] mr-4 items-center"
                                           >
                                               <View className="w-full aspect-[2/3] bg-slate-200 dark:bg-slate-800 rounded-lg overflow-hidden shadow-lg border border-black/10 dark:border-white/20 mb-1">
                                                 <BookCoverImage uri={book.image} title={book.title} style={{ width: '100%', height: '100%' }} compact />
                                               </View>
                                               <Text className="text-[11px] font-bold text-slate-800 dark:text-slate-100 text-center leading-tight" numberOfLines={1}>
                                                 {book.title}
                                               </Text>
                                           </TouchableOpacity>
                                       ))}
                                   </ScrollView>
                                   {/* Realistic Wooden Shelf Bar */}
                                   <LinearGradient 
                                     colors={['#78350F', '#451A03', '#290E02']} 
                                     start={{ x: 0, y: 0 }} 
                                     end={{ x: 1, y: 0 }} 
                                     className="h-3.5 w-full rounded-full shadow-lg border-t border-amber-400/40 mt-1" 
                                   />
                               </View>
                           );
                       })}
                    </View>
                ) : (
                    /* RAFLAR GÖRÜNÜMÜ (Default Shelves Rows) */
                    <View className="gap-8">
                       {Array.from(booksByShelf.entries()).map(([shelfName, booksInShelf]) => {
                           if (booksInShelf.length === 0) return null;
                           
                           return (
                               <View key={shelfName}>
                                   <View className="flex-row items-center justify-between mb-3 px-1">
                                       <Text className="text-lg font-bold text-slate-800 dark:text-slate-100">{shelfName}</Text>
                                       <View className="bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                                         <Text className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{booksInShelf.length} Kitap</Text>
                                       </View>
                                   </View>
                                   
                                   <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 px-4 pb-2">
                                       {booksInShelf.map((book, index) => (
                                           <TouchableOpacity 
                                             key={`${book.id}-${index}`}
                                             activeOpacity={0.7}
                                             onPress={() => {
                                               setSelectedBook(book);
                                               setIsDetailModalOpen(true);
                                             }}
                                             onLongPress={() => handleOpenEdit(book)}
                                             className="w-[110px] mr-4"
                                           >
                                               <View className="aspect-[2/3] w-full bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm relative mb-2">
                                                 <BookCoverImage
                                                   uri={book.image}
                                                   title={book.title}
                                                   author={book.author}
                                                   style={{ width: '100%', height: '100%' }}
                                                   compact
                                                 />
                                                 <View className="absolute inset-0 rounded-xl pointer-events-none border"
                                                       style={{ borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)', borderWidth: 1 }}
                                                 />
                                               </View>
                                               <Text className="text-xs font-bold leading-tight text-slate-800 dark:text-slate-100" numberOfLines={2}>
                                                 {book.title}
                                               </Text>
                                               <Text className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5" numberOfLines={1}>
                                                 {book.author || 'Bilinmeyen Yazar'}
                                               </Text>
                                           </TouchableOpacity>
                                       ))}
                                   </ScrollView>
                               </View>
                           )
                       })}
                    </View>
                )}
            </ScrollView>
            )}
        </View>
      ) : (
        /* SHELVES & ARCHIVE SETTINGS VIEW */
        <View className="flex-1 p-4">
            {/* Cover Maintenance Tools inside Archive Settings */}
            <View className="p-4 rounded-3xl border mb-5 gap-3" style={{
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.72)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.9)',
            }}>
              <Text className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Kapak Görseli Bakımı
              </Text>
              <Text className="text-xs text-slate-600 dark:text-slate-300 leading-5">
                Arşivde kapağı eksik veya kırık linkli {missingCoverBooks.length} kitap görünüyor. Tek seferde otomatik tamamlamayı başlatabilirsiniz.
              </Text>
              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={handleBatchFillMissingCovers}
                  activeOpacity={0.85}
                  className="flex-1 flex-row items-center justify-center gap-1.5 py-3 px-3 rounded-2xl"
                  style={{ backgroundColor: batchRunning ? '#e11d48' : '#16a085' }}
                >
                  {batchRunning ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Sparkles size={15} color="white" />
                  )}
                  <Text className="text-white text-xs font-bold" numberOfLines={1}>
                    {batchRunning
                      ? `Durdur (${batchProgress.scanned}/${batchProgress.total} • +${batchProgress.updated})`
                      : 'Eksik Kapakları Otomatik Bul'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setOnlyMissingCovers(true);
                    setView('books');
                  }}
                  className="py-3 px-3 rounded-2xl border justify-center"
                  style={{
                    backgroundColor: isDark ? 'rgba(109,40,217,0.22)' : '#EDE9FE',
                    borderColor: isDark ? '#7C3AED' : '#C4B5FD',
                  }}
                >
                  <Text className="text-xs font-bold text-violet-700 dark:text-violet-300">
                    Görselsizler ({missingCoverBooks.length})
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* New shelf input */}
            <View className="p-4 rounded-3xl border mb-6 flex-row items-center gap-3" style={{
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.65)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)',
              borderWidth: 1
            }}>
                <TextInput 
                  placeholder="Yeni raf adı..."
                  placeholderTextColor={isDark ? '#475569' : '#94a3b8'}
                  value={newTagName}
                  onChangeText={setNewTagName}
                  className="flex-1 h-11 rounded-xl px-3 text-[#1C1C1E] dark:text-white font-medium border"
                  style={{
                    backgroundColor: isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(226, 232, 240, 0.5)',
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(203, 213, 225, 0.3)',
                  }}
                />
                <TouchableOpacity 
                  onPress={handleCreateTag}
                  className="h-11 px-4 bg-[#16a085] rounded-xl justify-center active:opacity-85"
                >
                  <Text className="text-white font-bold text-sm">Oluştur</Text>
                </TouchableOpacity>
            </View>

            <View className="flex-row items-center justify-between mb-3 px-2">
              <Text className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Aktif Kütüphane Rafları ({allTags.length})</Text>
              <TouchableOpacity
                onPress={() => setIsCategoryManagerOpen(true)}
                className="flex-row items-center gap-1.5 bg-emerald-500/15 px-3 py-1.5 rounded-full"
              >
                <Edit size={12} color="#16a085" />
                <Text className="text-[11px] font-bold text-[#16a085]">Kategorileri Düzenle</Text>
              </TouchableOpacity>
            </View>

            {/* Shelves List */}
            <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
                {allTags.length === 0 ? (
                  <View className="items-center py-10">
                      <Layers size={24} color={isDark ? '#94a3b8' : '#64748b'} style={{ opacity: 0.5 }} />
                      <Text className="text-xs text-slate-500 dark:text-slate-400 mt-2">Kayıtlı raf bulunmuyor.</Text>
                  </View>
                ) : (
                  [...allTags].sort((a, b) => a.localeCompare(b, 'tr')).map(tag => {
                    const count = books.filter(b => (b.tags || []).includes(tag)).length;
                    return (
                    <View key={tag} className="p-4 rounded-2xl mb-2 border flex-row justify-between items-center shadow-sm" style={{
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.65)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.8)',
                      borderWidth: 1
                    }}>
                      <View>
                        <Text className="font-bold text-sm text-slate-800 dark:text-slate-100">{tag}</Text>
                        <Text className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{count} kitap</Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <TouchableOpacity onPress={() => setIsCategoryManagerOpen(true)} className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/40 items-center justify-center">
                          <Edit size={14} color="#16a085" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDeleteTag(tag)} className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/30 items-center justify-center">
                          <Trash2 size={14} color="#f43f5e" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );})
                )}
            </ScrollView>
        </View>
      )}

      {/* MODAL: BOOK ARCHIVE DETAILS */}
      <Modal visible={isDetailModalOpen} transparent={true} animationType="slide">
          <View className="flex-1 bg-black/50 justify-end">
              <TouchableOpacity className="absolute inset-0" activeOpacity={1} onPress={() => setIsDetailModalOpen(false)} />
              <View className="bg-white dark:bg-[#1C1C1E] w-full h-[85%] rounded-t-[32px] overflow-hidden">
                  {selectedBook && (
                      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                          {/* Blurred Cover Header */}
                          <View className="w-full h-[240px] relative items-center justify-end pb-6 bg-slate-100 dark:bg-slate-800">
                              {normalizeBookCoverUri(selectedBook.image) ? (
                                <Image 
                                    source={{ uri: normalizeBookCoverUri(selectedBook.image) || 'https://placehold.co/300x450.png' }} 
                                    className="absolute inset-0 w-full h-full opacity-50"
                                    blurRadius={8}
                                />
                              ) : null}
                              <View className="absolute inset-0 bg-black/20" />
                              
                              <View className="relative z-10 w-28 h-40 rounded shadow-2xl overflow-hidden border border-white/20">
                                  <BookCoverImage uri={selectedBook.image} title={selectedBook.title} author={selectedBook.author} style={{ width: '100%', height: '100%' }} />
                              </View>

                              {/* Close Button */}
                              <TouchableOpacity 
                                  onPress={() => setIsDetailModalOpen(false)}
                                  className="absolute top-6 right-6 w-8 h-8 rounded-full bg-black/40 items-center justify-center z-20"
                              >
                                  <X size={18} color="white" />
                              </TouchableOpacity>
                          </View>

                          <View className="p-6 pt-4 flex-col gap-4">
                              <View className="items-center">
                                  <Text className="text-xl font-bold text-center leading-tight text-slate-800 dark:text-slate-100" numberOfLines={2}>
                                      {selectedBook.title}
                                  </Text>
                                  <Text className="text-md font-medium text-[#16a085] text-center mt-1">
                                      {selectedBook.author || 'Bilinmeyen Yazar'}
                                  </Text>
                              </View>

                              {/* Info Badges */}
                              <View className="flex-row justify-center items-center py-3 border-y border-black/5 dark:border-white/5 my-1">
                                  <View className="items-center px-4 border-r border-black/5 dark:border-white/5">
                                      <Text className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Puan</Text>
                                      <View className="flex-row items-center gap-1">
                                          <Text className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedBook.rating || '0'}</Text>
                                          <Star size={12} color="#FF9500" fill="#FF9500" />
                                      </View>
                                  </View>
                                  
                                  <View className="items-center px-4 border-r border-black/5 dark:border-white/5">
                                      <Text className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Sayfa</Text>
                                      <Text className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedBook.pageCount || '-'}</Text>
                                  </View>

                                  <View className="items-center px-4">
                                      <Text className="text-[9px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Çocuk</Text>
                                      <Text className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedBook.isForChildren ? 'Evet' : 'Hayır'}</Text>
                                  </View>
                              </View>

                              {/* ASSIGN TO FAMILY MEMBERS */}
                              <View className="bg-slate-50 dark:bg-black/40 p-4 rounded-2xl border border-black/5 dark:border-white/5">
                                  <Text className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3 uppercase tracking-wider">Okuma Listesine Ata</Text>
                                  
                                  {familyMembers.map(member => {
                                      const isAssigned = bookAssignments.get(member.id);
                                      return (
                                          <View key={member.id} className="flex-row justify-between items-center py-2 border-b border-black/5 dark:border-white/5 last:border-0">
                                              <View className="flex-row items-center">
                                                  <View className="w-5 h-5 rounded-full items-center justify-center mr-2 shadow-sm" style={{ backgroundColor: member.color }}>
                                                      <Text className="text-white text-[8px] font-bold">{member.name.charAt(0).toUpperCase()}</Text>
                                                  </View>
                                                  <Text className="font-bold text-xs text-slate-800 dark:text-slate-100">{member.name}</Text>
                                              </View>

                                              {isAssigned ? (
                                                  <View className="flex-row items-center gap-1 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 rounded-full">
                                                      <Check size={10} color="#10b981" />
                                                      <Text className="text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">Ekli</Text>
                                                  </View>
                                              ) : (
                                                  <TouchableOpacity 
                                                    onPress={() => handleAssignToMember(member.id)}
                                                    className="bg-[#16a085] px-3 py-1 rounded-full active:opacity-75"
                                                  >
                                                      <Text className="text-white text-[10px] font-bold">+ Ekle</Text>
                                                  </TouchableOpacity>
                                              )}
                                          </View>
                                      );
                                  })}
                              </View>

                              {/* ACTIONS */}
                              <View className="flex-row gap-2.5 mt-4">
                                  <TouchableOpacity
                                    onPress={() => setIsCoverSearchOpen(true)}
                                    className="flex-1 h-12 bg-indigo-600 rounded-xl items-center justify-center flex-row gap-1.5 active:opacity-85"
                                  >
                                      <RefreshCw size={15} color="white" />
                                      <Text className="text-white font-semibold text-xs">Kapağı Bul</Text>
                                  </TouchableOpacity>

                                  <TouchableOpacity 
                                    onPress={() => handleOpenEdit(selectedBook)}
                                    className="flex-1 h-12 border border-[#16a085] rounded-xl items-center justify-center flex-row gap-1.5 active:opacity-75"
                                  >
                                      <Edit size={15} color="#16a085" />
                                      <Text className="text-[#16a085] font-semibold text-xs">Düzenle</Text>
                                  </TouchableOpacity>

                                  <TouchableOpacity 
                                    onPress={() => handleDeleteBookConfirm(selectedBook.id, selectedBook.title)}
                                    className="w-12 h-12 bg-rose-500 rounded-xl items-center justify-center active:opacity-85"
                                  >
                                      <Trash2 size={16} color="white" />
                                  </TouchableOpacity>
                              </View>
                          </View>
                      </ScrollView>
                  )}
              </View>
          </View>
      </Modal>

      {/* BOOK EDIT MODAL */}
      <EditBookModal
        visible={isEditModalOpen}
        book={editingBook}
        allTags={allTags}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={(updated) => {
          setSelectedBook((prev) =>
            prev && prev.id === editingBook?.id ? { ...prev, ...updated } : prev
          );
          setEditingBook((prev) => (prev ? { ...prev, ...updated } : prev));
        }}
      />

      {/* FAB - ADD NEW BOOK */}
      <TouchableOpacity 
          onPress={() => setIsAddModalOpen(true)}
          className="absolute bottom-6 right-6 w-14 h-14 bg-[#16a085] rounded-2xl items-center justify-center shadow-lg shadow-[#16a085]/30 active:scale-95 z-50"
          style={{ transform: [{ rotate: '45deg' }] }}
      >
          <View style={{ transform: [{ rotate: '-45deg' }] }}>
              <Plus size={28} color="white" />
          </View>
      </TouchableOpacity>

      {/* BOOK ADD MODAL */}
      <Modal visible={isAddModalOpen} transparent={true} animationType="slide" onRequestClose={() => setIsAddModalOpen(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View className="flex-1 bg-black/50 justify-end">
              <TouchableOpacity className="absolute inset-0" activeOpacity={1} onPress={() => setIsAddModalOpen(false)} />
              <View
                className="bg-white dark:bg-[#131624] rounded-t-[28px] border-t border-black/5 dark:border-white/5 overflow-hidden"
                style={{ height: '90%' }}
              >
                  <View className="flex-row justify-between items-center px-5 py-4 border-b border-black/5 dark:border-white/10">
                      <View>
                        <Text className="text-lg font-bold text-slate-800 dark:text-slate-100">Yeni Kitap Ekle</Text>
                        <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Kütüphane veritabanına yeni eser kaydedin.</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setIsAddModalOpen(false)}
                        className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                      >
                          <X size={18} color={isDark ? '#94a3b8' : '#64748b'} />
                      </TouchableOpacity>
                  </View>

                  <NewBookForm 
                      onSubmit={handleAddNewBook} 
                      onCancel={() => setIsAddModalOpen(false)} 
                      allTags={allTags}
                      books={books}
                  />
              </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <LibraryCategoryManagerModal
        visible={isCategoryManagerOpen}
        categories={allTags}
        books={books}
        onClose={() => setIsCategoryManagerOpen(false)}
      />

      <CoverSearchModal
        visible={isCoverSearchOpen}
        initialQuery={`${selectedBook?.title || ''} ${selectedBook?.author || ''}`.trim()}
        bookTitle={selectedBook?.title}
        bookAuthor={selectedBook?.author}
        onSelectCover={async (uri) => {
          if (!selectedBook?.id) return;
          try {
            await updateBook(selectedBook.id, { image: uri });
            setSelectedBook((prev) => (prev ? { ...prev, image: uri } : prev));
          } catch {
            Alert.alert('Hata', 'Kapak kaydedilemedi.');
          }
        }}
        onClose={() => setIsCoverSearchOpen(false)}
      />

    </View>
  );
}
