import { View, Text, ScrollView, FlatList, TouchableOpacity, ActivityIndicator, Image, TextInput, Modal, Alert, KeyboardAvoidingView, Platform, StyleSheet, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { format } from 'date-fns';
import { ChevronLeft, Search, Plus, X, Trash2, Edit, Check, Settings, BookOpen, Layers, Star, LayoutGrid, LayoutList, Columns, Sparkles, RefreshCw, Upload, Download } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAuth } from '../context/auth-context';
import { 
  onBooksUpdate, 
  onTagsUpdate, 
  updateBook, 
  deleteBook, 
  updateTags, 
  deleteLibraryCategory,
  addLibraryCategory,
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
import { useAppTheme } from '../constants/theme';
import { Chip, HeaderAction, ScreenHeader, SegmentedControl, TextField } from '../components/ui';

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
  const { theme, isDark, colors } = useAppTheme();
  const { familyId, familyMembers } = useAuth();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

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
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkJsonText, setBulkJsonText] = useState('');
  const [importingBulk, setImportingBulk] = useState(false);
  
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

  const handleBulkJsonImport = async () => {
    if (importingBulk) return;
    let parsed: any;
    try {
      parsed = JSON.parse(bulkJsonText);
    } catch {
      notify('Geçersiz JSON', 'JSON formatını kontrol edin.');
      return;
    }
    if (!Array.isArray(parsed)) {
      notify('Geçersiz JSON', 'JSON bir dizi (array) olmalıdır.');
      return;
    }
    setImportingBulk(true);
    try {
      let added = 0;
      const importedTags = new Set<string>();
      for (const item of parsed) {
        if (!item?.title) continue;
        const tags = Array.isArray(item.tags) ? item.tags.map((t: any) => String(t)).filter(Boolean) : [];
        tags.forEach((t: string) => importedTags.add(t));
        await addBook({
          type: 'Kitap',
          title: String(item.title),
          author: item.author ? String(item.author) : '',
          pageCount: item.pageCount ? Number(item.pageCount) : undefined,
          description: item.description ? String(item.description) : '',
          image: normalizeBookCoverUri(item.image) || 'https://placehold.co/300x450.png',
          tags,
          isForChildren: !!item.isForChildren,
          rating: 0,
          readers: [],
        });
        added += 1;
      }
      const mergedTags = Array.from(new Set([...allTags, ...importedTags]));
      if (mergedTags.length > allTags.length) {
        await updateTags('libraryTags', mergedTags);
      }
      notify('Toplu İçe Aktarma Başarılı', `${added} kitap eklendi.`);
      setBulkJsonText('');
      setIsBulkModalOpen(false);
    } catch (e: any) {
      notify('Hata', e?.message || 'Kitaplar içe aktarılamadı.');
    } finally {
      setImportingBulk(false);
    }
  };

  const handleDownloadList = async () => {
    if (books.length === 0) {
      notify('Hata', 'İndirilecek kitap yok.');
      return;
    }
    const headers = ['Kitap Adı', 'Yazar', 'Sayfa', 'Raflar', 'Çocuk'];
    const rows = books.map((book) => [
      `"${book.title.replace(/"/g, '""')}"`,
      `"${(book.author || '').replace(/"/g, '""')}"`,
      book.pageCount || 0,
      `"${(book.tags || []).join(', ').replace(/"/g, '""')}"`,
      book.isForChildren ? 'Evet' : 'Hayır',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const fileName = `kitap-listesi-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        notify('Başarılı', 'CSV dosyası indirildi.');
      }
      return;
    }
    try {
      await Share.share({ title: fileName, message: csvContent });
    } catch (e: any) {
      notify('Hata', e?.message || 'Liste paylaşılamadı.');
    }
  };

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
        notify("Başarılı", `Kitap ${member?.name} kütüphanesine (Sıradakiler) eklendi.`);
      } else {
        notify("Bilgi", `Bu kitap zaten ${member?.name} kütüphanesinde bulunuyor.`);
      }
    } catch (e) {
      notify("Hata", "Kitap atama sırasında hata oluştu.");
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
      notify("Başarılı", `"${formData.title}" başarıyla veritabanına eklendi.`);
    } catch (e) {
      notify("Hata", "Yeni kitap eklenirken hata oluştu.");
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
      notify('Tamam', 'Arşivdeki tüm kitapların kapak görseli mevcut.');
      return;
    }

    notify(
      result.cancelled ? 'Durduruldu' : 'Tamamlandı ✨',
      `${result.scanned} kitap tarandı.\n• ${result.updated} kapak otomatik eklendi / onarıldı.\n• ${result.failed} kitap bulunamadı ("Görselsiz Kitaplar" filtresinden elle seçebilirsiniz).`
    );
  };

  const handleDeleteBookConfirm = async (bookId: string, title: string) => {
    const runDelete = async () => {
      try {
        await deleteBook(bookId);
        setIsDetailModalOpen(false);
        setSelectedBook(null);
        notify("Başarılı", "Kitap veritabanından silindi.");
      } catch (e) {
        notify("Hata", "Kitap silinirken bir sorun oluştu.");
      }
    };
    const message = `"${title}" eserini veritabanından tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert("Kitabı Sil", message, [
      { text: "Vazgeç", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => { void runDelete(); } },
    ]);
  };

  const handleCreateTag = async () => {
    const clean = newTagName.trim();
    if (!clean) {
      notify("Hata", "Lütfen bir raf adı girin.");
      return;
    }

    if (allTags.some((t) => t.toLocaleLowerCase('tr-TR') === clean.toLocaleLowerCase('tr-TR'))) {
      notify("Bilgi", "Bu raf zaten bulunuyor.");
      return;
    }

    try {
      await addLibraryCategory(clean);
      setNewTagName("");
      notify("Başarılı", "Yeni raf başarıyla oluşturuldu.");
    } catch(e) {
      notify("Hata", "Raf oluşturulurken hata oluştu.");
    }
  };

  const handleDeleteTag = async (tag: string) => {
    const runDelete = async () => {
      try {
        await deleteLibraryCategory(tag, true);
      } catch (e) {
        notify("Hata", "Raf silinirken sorun oluştu.");
      }
    };
    const message = `"${tag}" kategorisini silmek istediğinize emin misiniz? Bu kategoriye bağlı kitaplardan da kaldırılacaktır.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert("Rafı Sil", message, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => { void runDelete(); } },
    ]);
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
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.bg }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title="Arşiv & Veritabanı"
        subtitle={`${books.length} kitap • ${allTags.length} raf`}
        showBack
        onBack={() => router.back()}
        icon={<BookOpen size={18} color="#ffffff" />}
        iconColors={colors.primaryGradient}
        right={
          <HeaderAction
            onPress={() => setView(view === 'books' ? 'shelves' : 'books')}
            label={view === 'books' ? 'Raf yönetimi' : 'Kitaplara dön'}
            variant="soft"
            tint={colors.primary}
          >
            {view === 'books' ? (
              <Settings size={18} color={colors.primary} />
            ) : (
              <BookOpen size={18} color={colors.primary} />
            )}
          </HeaderAction>
        }
      />

      {/* BOOKS VIEW */}
      {view === 'books' ? (
        <View className="flex-1">
            {/* Search and Tabs */}
            <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
              <TextField
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Kitap veya yazar ara..."
                icon={<Search size={16} color={theme.textMuted} />}
                right={
                  searchQuery ? (
                    <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8} accessibilityLabel="Aramayı temizle">
                      <X size={16} color={theme.textMuted} />
                    </TouchableOpacity>
                  ) : null
                }
                containerStyle={{ marginBottom: 0 }}
              />

              <SegmentedControl
                options={[
                  { key: 'adults' as const, label: 'Yetişkin Kitapları' },
                  { key: 'children' as const, label: 'Çocuk Kitapları' },
                ]}
                value={activeTab}
                onChange={setActiveTab}
              />

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setIsBulkModalOpen(true)}
                  activeOpacity={0.82}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    borderRadius: 14,
                    backgroundColor: isDark ? 'rgba(99,102,241,0.16)' : 'rgba(99,102,241,0.1)',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(99,102,241,0.3)' : 'rgba(99,102,241,0.22)',
                  }}
                >
                  <Upload size={14} color={colors.primary} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>Toplu İçe Aktar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDownloadList}
                  activeOpacity={0.82}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    borderRadius: 14,
                    backgroundColor: theme.card,
                    borderWidth: 1,
                    borderColor: theme.cardBorder,
                  }}
                >
                  <Download size={14} color={theme.textSecondary} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textSecondary }}>CSV İndir</Text>
                </TouchableOpacity>
              </View>

              {onlyMissingCovers ? (
                <View style={{ flexDirection: 'row' }}>
                  <Chip
                    label={`Sadece Görselsizler (${missingCoverBooks.length})`}
                    active
                    color={colors.primary}
                    onPress={() => setOnlyMissingCovers(false)}
                  />
                </View>
              ) : null}

              <SegmentedControl
                options={[
                  { key: 'shelves' as const, label: 'Raflar', icon: <Layers size={13} color={layoutMode === 'shelves' ? colors.primary : theme.textMuted} /> },
                  { key: 'grid' as const, label: 'Izgara', icon: <LayoutGrid size={13} color={layoutMode === 'grid' ? colors.primary : theme.textMuted} /> },
                  { key: 'list' as const, label: 'Liste', icon: <LayoutList size={13} color={layoutMode === 'list' ? colors.primary : theme.textMuted} /> },
                  { key: 'bookshelf' as const, label: 'Kitaplık', icon: <Columns size={13} color={layoutMode === 'bookshelf' ? colors.primary : theme.textMuted} /> },
                ]}
                value={layoutMode}
                onChange={setLayoutMode}
              />
            </View>

            {/* Books List / Virtualized Grid */}
            {filteredBooks.length === 0 ? (
              <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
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
                contentContainerStyle={{ padding: 16, paddingTop: 18, paddingBottom: 40 }}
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
                contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}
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
                      <Text className="text-xs font-semibold text-[#4f46e5] mb-2" numberOfLines={1}>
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
                            <Text className="text-[10px] font-bold text-[#4f46e5]">{book.tags[0]}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                )}
              />
            ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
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
                  style={{ backgroundColor: batchRunning ? '#e11d48' : '#4f46e5' }}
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
                  className="h-11 px-4 bg-[#4f46e5] rounded-xl justify-center active:opacity-85"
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
                <Edit size={12} color="#4f46e5" />
                <Text className="text-[11px] font-bold text-[#4f46e5]">Kategorileri Düzenle</Text>
              </TouchableOpacity>
            </View>

            {/* Shelves List */}
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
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
                          <Edit size={14} color="#4f46e5" />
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
                                  <Text className="text-md font-medium text-[#4f46e5] text-center mt-1">
                                      {selectedBook.author || 'Bilinmeyen Yazar'}
                                  </Text>
                              </View>

                              {/* Info Badges */}
                              <View className="flex-row justify-center items-center py-3 border-y border-black/5 dark:border-white/5 my-1">
                                  <View className="items-center px-4 border-r border-black/5 dark:border-white/5">
                                      <Text className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Puan</Text>
                                      <View className="flex-row items-center gap-1">
                                          <Text className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedBook.rating || '0'}</Text>
                                          <Star size={12} color="#FF9500" fill="#FF9500" />
                                      </View>
                                  </View>
                                  
                                  <View className="items-center px-4 border-r border-black/5 dark:border-white/5">
                                      <Text className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Sayfa</Text>
                                      <Text className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedBook.pageCount || '-'}</Text>
                                  </View>

                                  <View className="items-center px-4">
                                      <Text className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider mb-1">Çocuk</Text>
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
                                                      <Text className="text-white text-[10px] font-bold">{member.name.charAt(0).toUpperCase()}</Text>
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
                                                    className="bg-[#4f46e5] px-3 py-1 rounded-full active:opacity-75"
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
                                    className="flex-1 h-12 border border-[#4f46e5] rounded-xl items-center justify-center flex-row gap-1.5 active:opacity-75"
                                  >
                                      <Edit size={15} color="#4f46e5" />
                                      <Text className="text-[#4f46e5] font-semibold text-xs">Düzenle</Text>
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

      {/* BULK JSON IMPORT MODAL */}
      <Modal visible={isBulkModalOpen} transparent animationType="slide" onRequestClose={() => setIsBulkModalOpen(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View className="flex-1 bg-black/50 justify-end">
            <TouchableOpacity className="absolute inset-0" activeOpacity={1} onPress={() => setIsBulkModalOpen(false)} />
            <View
              className="bg-white dark:bg-[#131624] rounded-t-[28px] border-t border-black/5 dark:border-white/5 p-5 pb-10"
              style={{ maxHeight: '86%' }}
            >
              <View className="flex-row justify-between items-center mb-3">
                <View className="flex-1 pr-3">
                  <Text className="text-lg font-bold text-slate-800 dark:text-slate-100">Toplu Kitap İçe Aktar</Text>
                  <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Kitap dizisini JSON olarak yapıştırın. Her öğede en az "title" bulunmalıdır.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsBulkModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                >
                  <X size={18} color={isDark ? '#94a3b8' : '#64748b'} />
                </TouchableOpacity>
              </View>
              <TextInput
                multiline
                value={bulkJsonText}
                onChangeText={setBulkJsonText}
                placeholder='[{"title":"Örnek Kitap","author":"Yazar","tags":["Roman"],"isForChildren":false}]'
                placeholderTextColor={isDark ? '#475569' : '#94a3b8'}
                textAlignVertical="top"
                className="h-56 rounded-2xl border px-3 py-3 text-slate-800 dark:text-slate-100 font-medium text-xs"
                style={{
                  backgroundColor: isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(226, 232, 240, 0.5)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(203, 213, 225, 0.4)',
                }}
              />
              <View className="flex-row gap-2 mt-4">
                <TouchableOpacity
                  onPress={() => setIsBulkModalOpen(false)}
                  className="flex-1 h-12 rounded-xl items-center justify-center border border-slate-200 dark:border-white/10"
                >
                  <Text className="font-bold text-sm text-slate-600 dark:text-slate-300">İptal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleBulkJsonImport}
                  disabled={importingBulk}
                  className="flex-1 h-12 rounded-xl items-center justify-center bg-[#4f46e5]"
                  style={{ opacity: importingBulk ? 0.7 : 1 }}
                >
                  <Text className="text-white font-bold text-sm">
                    {importingBulk ? 'İçe Aktarılıyor...' : 'İçe Aktar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* FAB - ADD NEW BOOK */}
      <TouchableOpacity 
          onPress={() => setIsAddModalOpen(true)}
          className="absolute bottom-6 right-6 w-14 h-14 bg-[#4f46e5] rounded-2xl items-center justify-center shadow-lg shadow-[#4f46e5]/30 active:scale-95 z-50"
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

                  {isAddModalOpen && (
                  <NewBookForm
                      onSubmit={handleAddNewBook}
                      onCancel={() => setIsAddModalOpen(false)}
                      allTags={allTags}
                      books={books}
                      defaultIsForChildren={activeTab === 'children'}
                  />
                  )}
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
            notify('Hata', 'Kapak kaydedilemedi.');
          }
        }}
        onClose={() => setIsCoverSearchOpen(false)}
      />

    </View>
  );
}
