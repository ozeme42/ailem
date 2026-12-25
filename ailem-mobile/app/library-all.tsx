import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  BookOpen,
  Check,
  Edit,
  Play,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAuth } from '../context/auth-context';
import { useAppTheme, brandShadow } from '../constants/theme';
import {
  onBooksUpdate,
  onTagsUpdate,
  updateTags,
  addBookToMemberLibrary,
  onUserLibrariesUpdate,
  addBook,
  deleteBook,
} from '../lib/dataService';
import { Book, UserLibrary } from '../lib/data';
import NewBookForm from '../components/NewBookForm';
import BookCoverImage, { normalizeBookCoverUri } from '../components/BookCoverImage';
import EditBookModal from '../components/EditBookModal';
import {
  AppButton,
  Badge,
  Chip,
  EmptyState,
  HeaderAction,
  ScreenHeader,
  TextField,
} from '../components/ui';

export default function LibraryAllScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();
  const { familyId, familyMembers } = useAuth();
  const { memberId } = useLocalSearchParams();
  const activeMember = useMemo(
    () => familyMembers.find((m) => m.id === memberId),
    [familyMembers, memberId]
  );

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  // Data State
  const [books, setBooks] = useState<Book[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [userLibraries, setUserLibraries] = useState<UserLibrary[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [showOnlyChildrenBooks, setShowOnlyChildrenBooks] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Modals
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Selected book for viewing / editing
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  useEffect(() => {
    let unsubscribeBooks = () => {};
    let unsubscribeTags = () => {};
    let unsubscribeLibraries = () => {};

    try {
      unsubscribeBooks = onBooksUpdate((allBooks) => {
        setBooks(allBooks);
        setLoading(false);
      });
      unsubscribeTags = onTagsUpdate('libraryTags', setAllTags);

      if (familyId) {
        unsubscribeLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
      }
    } catch (e) {
      console.log('Error loading catalog data:', e);
      setLoading(false);
    }

    return () => {
      unsubscribeBooks();
      unsubscribeTags();
      unsubscribeLibraries();
    };
  }, [familyId]);

  // Check if book is already in the member's library
  const memberBookIds = useMemo(() => {
    if (!memberId) return new Set<string>();
    const memberLib = userLibraries.find((lib) => lib.memberId === memberId);
    return new Set<string>(memberLib?.books?.map((b) => b.bookId) || []);
  }, [userLibraries, memberId]);

  // Filtering Logic
  const filteredBooks = useMemo(() => {
    return books.filter((book) => {
      const searchLower = searchTerm.toLowerCase();
      const searchMatch =
        searchLower === '' ||
        book.title.toLowerCase().includes(searchLower) ||
        (book.author && book.author.toLowerCase().includes(searchLower));

      // Children's book filter (legacy books without the field count as adult)
      const childrenMatch = Boolean(book.isForChildren) === showOnlyChildrenBooks;

      // Tags/shelves filter
      const tagsMatch =
        selectedTags.length === 0 ||
        selectedTags.every((filterTag) => (book.tags || []).includes(filterTag));

      return searchMatch && childrenMatch && tagsMatch;
    });
  }, [books, searchTerm, showOnlyChildrenBooks, selectedTags]);

  const displayTags = useMemo(() => {
    return Array.from(
      new Set(allTags.map((t) => String(t).trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [allTags]);

  const booksByShelf = useMemo(() => {
    const grouped = new Map<string, Book[]>();

    displayTags.forEach((tag) => grouped.set(tag, []));
    grouped.set('Rafsız Kitaplar', []);

    filteredBooks.forEach((book) => {
      if (!book.tags || book.tags.length === 0) {
        grouped.get('Rafsız Kitaplar')?.push(book);
      } else {
        book.tags.forEach((tag) => {
          if (grouped.has(tag)) {
            grouped.get(tag)?.push(book);
          } else {
            grouped.set(tag, [book]);
          }
        });
      }
    });

    return grouped;
  }, [filteredBooks, displayTags]);

  const hasActiveFilters =
    searchTerm.trim().length > 0 || selectedTags.length > 0 || showOnlyChildrenBooks;

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedTags([]);
    setShowOnlyChildrenBooks(false);
  };

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleDeleteBook = (book: Book) => {
    const runDelete = async () => {
      try {
        await deleteBook(book.id);
        setIsDetailModalOpen(false);
        setIsEditModalOpen(false);
        setSelectedBook(null);
        notify('Başarılı', 'Kitap kütüphaneden silindi.');
      } catch (e) {
        notify('Hata', 'Kitap silinirken bir hata oluştu.');
      }
    };
    const message = `"${book.title}" kitabını kütüphaneden ve tüm üyelerin okuma listelerinden tamamen silmek istediğinize emin misiniz?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Kitabı Sil', message, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const handleAddToLibrary = async (bookId: string) => {
    if (!familyId || !memberId) {
      notify('Hata', 'Üye bilgisi bulunamadı.');
      return;
    }

    try {
      const res = await addBookToMemberLibrary(familyId, memberId as string, bookId);
      if (res === 'added') {
        notify('Başarılı', 'Kitap okuma listenize (Sıradakiler) eklendi!');
      } else {
        notify('Bilgi', 'Bu kitap zaten kütüphanenizde bulunuyor.');
      }
      setIsDetailModalOpen(false);
    } catch (e) {
      notify('Hata', 'Kitap eklenirken bir hata oluştu.');
    }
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

  const handleAddNewBook = async (formData: any) => {
    try {
      const { addToMemberLibrary: assignToMember, ...restFields } = formData;
      const newBook = {
        ...restFields,
        type: 'Kitap',
        rating: 0,
        image: restFields.image || 'https://placehold.co/300x450.png',
      };
      const createdRef = await addBook(newBook);

      if (assignToMember && familyId && memberId && createdRef?.id) {
        await addBookToMemberLibrary(familyId, memberId as string, createdRef.id).catch(() => {});
      }

      if (restFields.tags && restFields.tags.length > 0) {
        const uniqueTags = Array.from(new Set([...allTags, ...restFields.tags]));
        await updateTags('libraryTags', uniqueTags);
      }

      setIsAddModalOpen(false);
      notify(
        'Başarılı',
        assignToMember && activeMember
          ? `"${restFields.title}" eklendi ve ${activeMember.name} kütüphanesine atandı.`
          : `"${restFields.title}" başarıyla veritabanına eklendi.`
      );
    } catch (e) {
      notify('Hata', 'Yeni kitap eklenirken hata oluştu.');
    }
  };

  const openBookDetail = (book: Book) => {
    setSelectedBook(book);
    setIsDetailModalOpen(true);
  };

  const renderBookCard = (book: Book, widthStyle?: StyleProp<ViewStyle>) => {
    const inLibrary = memberBookIds.has(book.id);
    return (
      <TouchableOpacity
        key={book.id}
        activeOpacity={0.75}
        onPress={() => openBookDetail(book)}
        onLongPress={() => handleOpenEdit(book)}
        accessibilityRole="button"
        accessibilityLabel={`${book.title} kitabını aç`}
        style={[styles.bookCard, widthStyle]}
      >
        <View
          style={[
            styles.coverWrap,
            { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
          ]}
        >
          <BookCoverImage
            uri={book.image}
            title={book.title}
            author={book.author}
            style={{ width: '100%', height: '100%' }}
            compact
          />
          {inLibrary ? (
            <View style={styles.inLibraryBadge}>
              <Check size={11} color="#ffffff" strokeWidth={3.2} />
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.bookTitle, { color: theme.textPrimary }]}
          numberOfLines={2}
        >
          {book.title}
        </Text>
        <Text
          style={[styles.bookAuthor, { color: theme.textMuted }]}
          numberOfLines={1}
        >
          {book.author || 'Bilinmeyen Yazar'}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title="Kitap Kataloğu"
        subtitle={
          activeMember
            ? `${activeMember.name} için katalog`
            : 'Tüm kitaplar ve raflar'
        }
        icon={<BookOpen size={18} color="#ffffff" />}
        iconColors={colors.primaryGradient}
        right={
          <HeaderAction
            onPress={() => setIsAddModalOpen(true)}
            label="Yeni kitap ekle"
            variant="solid"
            tint={colors.primary}
          >
            <Plus size={20} color="#ffffff" strokeWidth={2.6} />
          </HeaderAction>
        }
      />

      {/* Filters */}
      <View style={{ paddingHorizontal: 18, paddingBottom: 10, gap: 10 }}>
        <TextField
          value={searchTerm}
          onChangeText={setSearchTerm}
          placeholder="Kitap veya yazar ara..."
          autoCorrect={false}
          returnKeyType="search"
          icon={<Search size={17} color={theme.textMuted} />}
          right={
            searchTerm.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearchTerm('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Aramayı temizle"
              >
                <X size={16} color={theme.textMuted} />
              </TouchableOpacity>
            ) : null
          }
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        >
          <Chip
            label="Sadece çocuk kitapları"
            emoji="🧸"
            active={showOnlyChildrenBooks}
            onPress={() => setShowOnlyChildrenBooks((v) => !v)}
            color={colors.primary}
          />
          {displayTags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              active={selectedTags.includes(tag)}
              onPress={() => handleToggleTag(tag)}
              color="#d97706"
            />
          ))}
          {hasActiveFilters ? (
            <Chip
              label="Filtreleri temizle"
              onPress={clearFilters}
              color="#ef4444"
            />
          ) : null}
        </ScrollView>

        {memberId ? (
          <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>
            {memberBookIds.size > 0
              ? `${activeMember?.name || 'Üye'} kütüphanesinde ${memberBookIds.size} kitap var`
              : 'Kitapları kütüphaneye eklemek için detaydan seçim yapabilirsiniz'}
          </Text>
        ) : null}
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : filteredBooks.length === 0 ? (
        <ScrollView
          contentContainerStyle={{ padding: 18, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <EmptyState
            icon={<BookOpen size={26} color={colors.primary} />}
            title="Kitap bulunamadı"
            description={
              hasActiveFilters
                ? 'Arama ve filtrelerle eşleşen bir kitap yok. Filtreleri temizleyip tekrar deneyin.'
                : 'Kataloğa henüz kitap eklenmemiş. Sağ üstteki + ile ilk kitabı ekleyin.'
            }
            action={
              hasActiveFilters ? (
                <AppButton
                  title="Filtreleri Temizle"
                  variant="soft"
                  size="sm"
                  onPress={clearFilters}
                />
              ) : (
                <AppButton
                  title="Yeni Kitap Ekle"
                  size="sm"
                  icon={<Plus size={16} color="#ffffff" />}
                  onPress={() => setIsAddModalOpen(true)}
                />
              )
            }
          />
        </ScrollView>
      ) : searchTerm.length > 0 || selectedTags.length > 0 ? (
        <FlatList
          key="catalog-grid"
          data={filteredBooks}
          numColumns={3}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 48 }}
          columnWrapperStyle={{ gap: 10 }}
          initialNumToRender={15}
          maxToRenderPerBatch={15}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          renderItem={({ item }) => renderBookCard(item, { width: '31.4%' })}
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 120, gap: 22 }}
          showsVerticalScrollIndicator={false}
        >
          {Array.from(booksByShelf.entries()).map(([shelfName, shelfBooks]) => {
            if (shelfBooks.length === 0) return null;
            return (
              <View key={shelfName}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 12,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '800',
                      letterSpacing: -0.3,
                      color: theme.textPrimary,
                    }}
                  >
                    {shelfName}
                  </Text>
                  <Badge label={`${shelfBooks.length} kitap`} color={theme.textSecondary} />
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14, paddingRight: 6 }}
                >
                  {shelfBooks.map((book) => renderBookCard(book, { width: 110 }))}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* BOOK DETAIL MODAL */}
      <Modal
        visible={isDetailModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsDetailModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsDetailModalOpen(false)}
          />
          <View
            style={[
              styles.detailSheet,
              {
                backgroundColor: theme.card,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>
                Kitap Detayı
              </Text>
              <TouchableOpacity
                onPress={() => setIsDetailModalOpen(false)}
                style={[
                  styles.sheetClose,
                  { backgroundColor: theme.cardSubtle },
                ]}
                accessibilityLabel="Kapat"
              >
                <X size={18} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            {selectedBook ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 }}
              >
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <View
                    style={[
                      styles.detailCover,
                      { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                    ]}
                  >
                    <BookCoverImage
                      uri={selectedBook.image}
                      title={selectedBook.title}
                      author={selectedBook.author}
                      style={{ width: '100%', height: '100%' }}
                    />
                  </View>

                  <View style={{ flex: 1, paddingTop: 2 }}>
                    <Text
                      style={[styles.detailTitle, { color: theme.textPrimary }]}
                      numberOfLines={3}
                    >
                      {selectedBook.title}
                    </Text>
                    <Text
                      style={[styles.detailAuthor, { color: colors.primary }]}
                      numberOfLines={2}
                    >
                      {selectedBook.author || 'Bilinmeyen Yazar'}
                    </Text>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      <Badge
                        label={`★ ${selectedBook.rating ? selectedBook.rating.toFixed(1) : '0.0'}`}
                        color="#f59e0b"
                      />
                      {selectedBook.pageCount ? (
                        <Badge label={`${selectedBook.pageCount} sayfa`} color={theme.textSecondary} />
                      ) : null}
                      {selectedBook.isForChildren ? (
                        <Badge label="Çocuk" color="#14b8a6" />
                      ) : null}
                      {memberBookIds.has(selectedBook.id) ? (
                        <Badge label="Kütüphanede" color="#10b981" />
                      ) : null}
                    </View>

                    {selectedBook.tags && selectedBook.tags.length > 0 ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
                        {selectedBook.tags.slice(0, 4).map((tag) => (
                          <View
                            key={tag}
                            style={[
                              styles.tagPill,
                              { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                            ]}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textSecondary }}>
                              {tag}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>

                <View
                  style={[
                    styles.infoBox,
                    { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                  ]}
                >
                  <Text style={[styles.infoLabel, { color: theme.textMuted }]}>
                    AÇIKLAMA
                  </Text>
                  <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                    {selectedBook.description || 'Bu kitap için bir açıklama bulunmuyor.'}
                  </Text>
                </View>

                {/* Actions */}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                  <TouchableOpacity
                    onPress={() => handleOpenEdit(selectedBook)}
                    style={[
                      styles.squareAction,
                      { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                    ]}
                    accessibilityLabel="Kitabı düzenle"
                  >
                    <Edit size={20} color={colors.primary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleDeleteBook(selectedBook)}
                    style={[
                      styles.squareAction,
                      {
                        backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#fef2f2',
                        borderColor: isDark ? 'rgba(239,68,68,0.3)' : '#fecaca',
                      },
                    ]}
                    accessibilityLabel="Kitabı sil"
                  >
                    <Trash2 size={20} color="#ef4444" />
                  </TouchableOpacity>

                  {memberId ? (
                    memberBookIds.has(selectedBook.id) ? (
                      <AppButton
                        title="Okumaya Başla"
                        size="md"
                        icon={<Play size={18} color="#ffffff" />}
                        onPress={() => {
                          setIsDetailModalOpen(false);
                          router.push({
                            pathname: '/reading-session-play',
                            params: { bookId: selectedBook.id, memberId: memberId as string },
                          });
                        }}
                        style={{ flex: 1, alignSelf: 'stretch' }}
                      />
                    ) : (
                      <AppButton
                        title="Kütüphaneme Ekle"
                        size="md"
                        icon={<Plus size={18} color="#ffffff" />}
                        onPress={() => {
                          void handleAddToLibrary(selectedBook.id);
                        }}
                        style={{ flex: 1, alignSelf: 'stretch' }}
                      />
                    )
                  ) : null}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* BOOK EDIT MODAL */}
      <EditBookModal
        visible={isEditModalOpen}
        book={editingBook}
        allTags={displayTags}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={(updated) => {
          setSelectedBook((prev) =>
            prev && prev.id === editingBook?.id ? { ...prev, ...updated } : prev
          );
          setEditingBook((prev) => (prev ? { ...prev, ...updated } : prev));
        }}
      />

      {/* BOOK ADD MODAL */}
      <Modal
        visible={isAddModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsAddModalOpen(false)}
            />
            <View
              style={[
                styles.addSheet,
                { backgroundColor: theme.card, borderColor: theme.cardBorder },
              ]}
            >
              <View style={[styles.addHeader, { borderBottomColor: theme.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>
                    Yeni Kitap Ekle
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted, marginTop: 2 }}>
                    Kütüphane veritabanına yeni eser kaydedin.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAddModalOpen(false)}
                  style={[styles.sheetClose, { backgroundColor: theme.cardSubtle }]}
                  accessibilityLabel="Kapat"
                >
                  <X size={18} color={theme.textMuted} />
                </TouchableOpacity>
              </View>

              {isAddModalOpen ? (
                <NewBookForm
                  onSubmit={handleAddNewBook}
                  onCancel={() => setIsAddModalOpen(false)}
                  allTags={displayTags}
                  books={books}
                  memberName={activeMember?.name}
                  defaultAddToMember={!!activeMember}
                />
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookCard: {
    marginBottom: 4,
  },
  coverWrap: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 8,
  },
  inLibraryBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  bookTitle: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  bookAuthor: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  detailSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.45)',
    marginTop: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sheetClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCover: {
    width: 116,
    height: 174,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    ...brandShadow('#0f172a'),
  },
  detailTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 24,
  },
  detailAuthor: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  infoBox: {
    marginTop: 18,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  infoText: {
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 21,
  },
  squareAction: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  addSheet: {
    height: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  addHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
});
