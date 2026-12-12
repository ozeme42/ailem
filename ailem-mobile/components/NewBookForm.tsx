import * as ImagePicker from 'expo-image-picker';
import {
  BookOpen,
  BookPlus,
  FileText,
  Globe,
  ImagePlus,
  Link as LinkIcon,
  Minus,
  Plus,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { Book } from '../lib/data';
import BookCoverImage, { normalizeBookCoverUri } from './BookCoverImage';
import CategoryPickerSection from './CategoryPickerSection';
import CoverSearchModal from './CoverSearchModal';

export interface NewBookData {
  title: string;
  author: string;
  pageCount: number;
  isForChildren: boolean;
  description: string;
  image: string;
  tags: string[];
  addToMemberLibrary?: boolean;
}

interface BookSearchResult {
  id: string;
  title: string;
  author: string;
  pageCount: string;
  description: string;
  image: string;
  rawCategories: string[];
}

interface NewBookFormProps {
  onSubmit: (data: NewBookData) => Promise<void> | void;
  onCancel: () => void;
  allTags?: string[];
  books?: Book[];
  memberName?: string;
  defaultAddToMember?: boolean;
}

const mapRawCategoriesToShelves = (rawCats: string[], available: string[]) => {
  const matched: string[] = [];
  let suggestsChildren = false;
  const joined = rawCats.join(' ').toLowerCase();

  if (/juvenile|children|kids|çocuk/.test(joined)) {
    suggestsChildren = true;
  }

  // Only match against categories the user has already added
  available.forEach((userCat) => {
    const lower = userCat.toLowerCase();
    if (joined.includes(lower) && !matched.includes(userCat)) {
      matched.push(userCat);
    }
  });

  return { matched, suggestsChildren };
};

export default function NewBookForm({
  onSubmit,
  onCancel,
  allTags = [],
  books = [],
  memberName,
  defaultAddToMember = true,
}: NewBookFormProps) {
  const isDark = useColorScheme() === 'dark';

  const palette = useMemo(
    () => ({
      bg: isDark ? '#090B12' : '#F4F5F9',
      surface: isDark ? '#131624' : '#FFFFFF',
      surfaceSubtle: isDark ? '#1B1F33' : '#F1F5F9',
      border: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
      text: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#64748B',
      subtle: isDark ? '#64748B' : '#94A3B8',
      emerald: '#059669',
      emeraldLight: isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
      emeraldText: isDark ? '#6EE7B7' : '#047857',
      violet: '#6D28D9',
      violetLight: isDark ? 'rgba(109, 40, 217, 0.22)' : '#EDE9FE',
      violetText: isDark ? '#C4B5FD' : '#6D28D9',
    }),
    [isDark]
  );

  const [quickQuery, setQuickQuery] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [description, setDescription] = useState('');
  const [isForChildren, setIsForChildren] = useState(false);
  const [image, setImage] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [addToMember, setAddToMember] = useState(defaultAddToMember);

  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<BookSearchResult[]>([]);
  const [isCoverSearchOpen, setIsCoverSearchOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const availableCategories = useMemo(() => {
    return Array.from(
      new Set([...allTags, ...tags].map((c) => c.trim()).filter(Boolean))
    );
  }, [allTags, tags]);

  const searchBooks = async (overrideQuery?: string) => {
    const term = (overrideQuery ?? (quickQuery.trim() || title.trim())).trim();
    if (!term) {
      Alert.alert('Bilgi', 'Aramak için kitap adı, yazar veya ISBN yazın.');
      return;
    }
    setIsSearching(true);
    try {
      const encoded = encodeURIComponent(term);
      const combinedResults: BookSearchResult[] = [];

      // 1. Google Books search (HTTPS normalized covers + categories)
      try {
        const gbRes = await fetch(
          `https://www.googleapis.com/books/v1/volumes?q=${encoded}&maxResults=5`
        );
        if (gbRes.ok) {
          const gbData = await gbRes.json();
          (gbData?.items || []).forEach((item: any, idx: number) => {
            const info = item?.volumeInfo || {};
            const rawImg = info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail || '';
            const normImg = normalizeBookCoverUri(rawImg) || '';
            combinedResults.push({
              id: item.id || `gb_${idx}`,
              title: info.title || '',
              author: Array.isArray(info.authors) ? info.authors.join(', ') : '',
              pageCount: info.pageCount ? String(info.pageCount) : '',
              description: info.description || '',
              image: normImg,
              rawCategories: Array.isArray(info.categories) ? info.categories : [],
            });
          });
        }
      } catch {}

      // 2. Supplement with Open Library if Google Books returned few/no hits
      if (combinedResults.length < 3) {
        try {
          const response = await fetch(
            `https://openlibrary.org/search.json?q=${encoded}&limit=5&fields=key,title,author_name,number_of_pages_median,cover_i,subject`
          );
          if (response.ok) {
            const data = await response.json();
            (data.docs || []).forEach((item: any, idx: number) => {
              combinedResults.push({
                id: item.key || `ol_${idx}`,
                title: item.title || '',
                author: Array.isArray(item.author_name) ? item.author_name.join(', ') : '',
                pageCount: item.number_of_pages_median
                  ? String(item.number_of_pages_median)
                  : '',
                description: '',
                image: item.cover_i
                  ? `https://covers.openlibrary.org/b/id/${item.cover_i}-L.jpg`
                  : '',
                rawCategories: Array.isArray(item.subject) ? item.subject.slice(0, 5) : [],
              });
            });
          }
        } catch {}
      }

      if (combinedResults.length > 0) {
        setSearchResults(combinedResults.slice(0, 6));
      } else {
        Alert.alert(
          'Bulunamadı',
          'Otomatik eşleşme bulunamadı. Bilgileri elle girebilir veya kapak için Google Görselleri kullanabilirsiniz.'
        );
        setSearchResults([]);
      }
    } catch {
      Alert.alert('Hata', 'Kitap araması yapılamadı.');
    } finally {
      setIsSearching(false);
    }
  };

  const selectSearchResult = (book: BookSearchResult) => {
    setTitle(book.title);
    setAuthor(book.author);
    if (book.pageCount) setPageCount(book.pageCount);
    if (book.description) setDescription(book.description);
    if (book.image) setImage(book.image);

    const { matched, suggestsChildren } = mapRawCategoriesToShelves(
      book.rawCategories,
      availableCategories
    );
    if (matched.length > 0) {
      setTags((prev) => Array.from(new Set([...prev, ...matched])));
    }
    if (suggestsChildren) {
      setIsForChildren(true);
    }
    setSearchResults([]);
  };

  const pickImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Galeri İzni', 'Kapak seçmek için galeri izni gerekiyor.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [2, 3],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const finalUri = asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
        setImage(finalUri);
      }
    } catch {
      Alert.alert('Hata', 'Resim seçilirken bir hata oluştu.');
    }
  };

  const stepPage = (delta: number) => {
    const cur = Math.max(0, (parseInt(pageCount, 10) || 0) + delta);
    setPageCount(cur > 0 ? String(cur) : '');
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen kitap adını girin.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        author: author.trim(),
        pageCount: parseInt(pageCount, 10) || 0,
        description: description.trim(),
        isForChildren,
        image: normalizeBookCoverUri(image) || 'https://placehold.co/300x450.png',
        tags,
        ...(memberName ? { addToMemberLibrary: addToMember } : {}),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Smart Online Auto-Fill Search Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surfaceSubtle,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.searchHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} color={palette.emeraldText} />
              <Text style={[styles.sectionEyebrow, { color: palette.emeraldText }]}>
                HIZLI KİTAP BUL & OTOMATİK DOLDUR
              </Text>
            </View>
          </View>

          <View style={styles.searchInputRow}>
            <View
              style={[
                styles.searchFieldBox,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Search size={15} color={palette.subtle} />
              <TextInput
                value={quickQuery}
                onChangeText={setQuickQuery}
                onSubmitEditing={() => searchBooks()}
                returnKeyType="search"
                placeholder="Kitap adı, yazar veya ISBN yazın..."
                placeholderTextColor={palette.subtle}
                style={[styles.searchFieldInput, { color: palette.text }]}
              />
              {quickQuery ? (
                <TouchableOpacity onPress={() => setQuickQuery('')}>
                  <X size={15} color={palette.subtle} />
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => searchBooks()}
              disabled={isSearching}
              style={[styles.searchActionBtn, { backgroundColor: palette.emerald }]}
            >
              {isSearching ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.searchActionText}>Ara</Text>
              )}
            </TouchableOpacity>
          </View>

          {searchResults.length > 0 ? (
            <View
              style={[
                styles.resultsBox,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={[styles.resultsTopBar, { borderBottomColor: palette.border }]}>
                <Text style={[styles.resultsHint, { color: palette.muted }]}>
                  Dokunarak tüm bilgileri otomatik doldurun ({searchResults.length} sonuç)
                </Text>
                <TouchableOpacity onPress={() => setSearchResults([])}>
                  <X size={15} color={palette.muted} />
                </TouchableOpacity>
              </View>
              {searchResults.map((book, idx) => (
                <TouchableOpacity
                  key={`${book.id}-${idx}`}
                  onPress={() => selectSearchResult(book)}
                  style={[
                    styles.resultItem,
                    idx < searchResults.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: palette.border,
                    },
                  ]}
                >
                  <BookCoverImage
                    uri={book.image}
                    title={book.title}
                    author={book.author}
                    style={styles.resultThumb}
                    compact
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.resultTitle, { color: palette.text }]} numberOfLines={1}>
                      {book.title}
                    </Text>
                    <Text style={[styles.resultAuthor, { color: palette.muted }]} numberOfLines={1}>
                      {book.author || 'Yazar bilinmiyor'}
                      {book.pageCount ? ` • ${book.pageCount} sf` : ''}
                    </Text>
                  </View>
                  <View style={[styles.fillPill, { backgroundColor: palette.emeraldLight }]}>
                    <Text style={[styles.fillPillText, { color: palette.emeraldText }]}>Seç</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>

        {/* 2. Cover Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
          ]}
        >
          <View style={styles.coverRow}>
            <TouchableOpacity
              onPress={pickImage}
              activeOpacity={0.85}
              style={[
                styles.coverFrame,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <BookCoverImage
                uri={image}
                title={title || 'Yeni Kitap'}
                author={author}
                style={{ width: '100%', height: '100%' }}
              />
            </TouchableOpacity>

            <View style={{ flex: 1, gap: 8 }}>
              <Text style={[styles.cardHeading, { color: palette.text }]}>Kitap Kapağı</Text>
              <Text style={[styles.helperSub, { color: palette.muted }]}>
                İnternetten veya galeriden kolayca kapak seçin
              </Text>

              <TouchableOpacity
                onPress={() => setIsCoverSearchOpen(true)}
                style={[styles.coverActionBtn, { backgroundColor: palette.emeraldLight }]}
              >
                <Globe size={14} color={palette.emeraldText} />
                <Text style={[styles.coverActionText, { color: palette.emeraldText }]}>
                  İnternetten Bul (Google)
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 7 }}>
                <TouchableOpacity
                  onPress={pickImage}
                  style={[
                    styles.coverSubBtn,
                    { backgroundColor: palette.violetLight, flex: 1 },
                  ]}
                >
                  <ImagePlus size={13} color={palette.violetText} />
                  <Text style={[styles.coverSubBtnText, { color: palette.violetText }]}>
                    Galeri
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setShowUrlField((v) => !v)}
                  style={[
                    styles.coverSubBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <LinkIcon size={13} color={palette.muted} />
                  <Text style={[styles.coverSubBtnText, { color: palette.muted }]}>URL</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {showUrlField ? (
            <View style={styles.urlRow}>
              <TextInput
                value={image}
                onChangeText={setImage}
                placeholder="https://... kapak görseli adresi"
                placeholderTextColor={palette.subtle}
                autoCapitalize="none"
                style={[
                  styles.urlInput,
                  {
                    backgroundColor: palette.surface,
                    color: palette.text,
                    borderColor: palette.border,
                  },
                ]}
              />
              {image ? (
                <TouchableOpacity
                  onPress={() => setImage('')}
                  style={[styles.clearBtn, { backgroundColor: palette.surface }]}
                >
                  <X size={15} color={palette.muted} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* 3. Book Metadata Inputs */}
        <View style={{ gap: 12 }}>
          <View>
            <Text style={[styles.label, { color: palette.muted }]}>KİTAP ADI *</Text>
            <View
              style={[
                styles.inputBox,
                { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
              ]}
            >
              <BookOpen size={16} color={palette.subtle} />
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Örn: Küçük Prens"
                placeholderTextColor={palette.subtle}
                style={[styles.textInput, { color: palette.text }]}
              />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1.3 }}>
              <Text style={[styles.label, { color: palette.muted }]}>YAZAR</Text>
              <View
                style={[
                  styles.inputBox,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <User size={16} color={palette.subtle} />
                <TextInput
                  value={author}
                  onChangeText={setAuthor}
                  placeholder="Yazar adı"
                  placeholderTextColor={palette.subtle}
                  style={[styles.textInput, { color: palette.text }]}
                />
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: palette.muted }]}>SAYFA</Text>
              <View
                style={[
                  styles.stepperRow,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <TouchableOpacity onPress={() => stepPage(-10)} style={styles.stepBtn}>
                  <Minus size={14} color={palette.text} />
                </TouchableOpacity>
                <FileText size={14} color={palette.subtle} />
                <TextInput
                  value={pageCount}
                  onChangeText={setPageCount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={palette.subtle}
                  style={[styles.pageInput, { color: palette.text }]}
                />
                <TouchableOpacity onPress={() => stepPage(10)} style={styles.stepBtn}>
                  <Plus size={14} color={palette.text} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* 4. Rich Categories / Shelves Section (Strictly User Categories) */}
        <CategoryPickerSection
          allTags={allTags}
          selectedTags={tags}
          onChangeSelectedTags={setTags}
        />

        {/* 5. Child Book + Optional Member Shortcut */}
        <View style={{ gap: 10 }}>
          <View
            style={[
              styles.switchCard,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>Çocuk Kitabı</Text>
              <Text style={[styles.switchSub, { color: palette.muted }]}>
                Çocuk kitapları sekmesinde ve rafında öne çıkar
              </Text>
            </View>
            <Switch
              value={isForChildren}
              onValueChange={setIsForChildren}
              trackColor={{ false: '#64748B', true: palette.emerald }}
              thumbColor="#FFFFFF"
            />
          </View>

          {memberName ? (
            <View
              style={[
                styles.switchCard,
                { backgroundColor: palette.emeraldLight, borderColor: `${palette.emerald}44` },
              ]}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.switchTitle, { color: palette.emeraldText }]}>
                  {memberName} kütüphanesine ekle
                </Text>
                <Text style={[styles.switchSub, { color: palette.emeraldText, opacity: 0.85 }]}>
                  Kaydedildikten sonra hemen okuma listesine (Sıradakiler) eklensin
                </Text>
              </View>
              <Switch
                value={addToMember}
                onValueChange={setAddToMember}
                trackColor={{ false: '#94A3B8', true: palette.emerald }}
                thumbColor="#FFFFFF"
              />
            </View>
          ) : null}
        </View>

        {/* 6. Description */}
        <View>
          <Text style={[styles.label, { color: palette.muted }]}>AÇIKLAMA / ÖZET (İSTEĞE BAĞLI)</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Kitap hakkında kısa özet veya not..."
            placeholderTextColor={palette.subtle}
            multiline
            numberOfLines={4}
            style={[
              styles.descInput,
              {
                backgroundColor: palette.surfaceSubtle,
                color: palette.text,
                borderColor: palette.border,
              },
            ]}
          />
        </View>
      </ScrollView>

      {/* Sticky Bottom Actions */}
      <View
        style={[
          styles.footerBar,
          { backgroundColor: palette.surface, borderTopColor: palette.border },
        ]}
      >
        <TouchableOpacity
          onPress={onCancel}
          style={[styles.cancelBtn, { backgroundColor: palette.surfaceSubtle }]}
        >
          <Text style={[styles.cancelBtnText, { color: palette.text }]}>İptal</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={submitting || !title.trim()}
          style={[
            styles.submitBtn,
            {
              backgroundColor: title.trim() ? palette.emerald : palette.surfaceSubtle,
            },
          ]}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <BookPlus size={18} color={title.trim() ? '#FFFFFF' : palette.subtle} />
              <Text
                style={[
                  styles.submitBtnText,
                  { color: title.trim() ? '#FFFFFF' : palette.subtle },
                ]}
              >
                Kitabı Ekle
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <CoverSearchModal
        visible={isCoverSearchOpen}
        initialQuery={`${title || quickQuery} ${author}`.trim()}
        bookTitle={title || 'Yeni Kitap'}
        bookAuthor={author}
        onSelectCover={(uri) => setImage(uri)}
        onClose={() => setIsCoverSearchOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 14,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
  },
  searchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  searchInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  searchFieldBox: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchFieldInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 0,
  },
  searchActionBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchActionText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  resultsBox: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  resultsTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  resultsHint: { fontSize: 11.5, fontWeight: '700' },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  resultThumb: { width: 38, height: 54, borderRadius: 6 },
  resultTitle: { fontSize: 13.5, fontWeight: '700' },
  resultAuthor: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  fillPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  fillPillText: { fontSize: 11.5, fontWeight: '800' },
  coverRow: {
    flexDirection: 'row',
    gap: 13,
    alignItems: 'center',
  },
  coverFrame: {
    width: 82,
    height: 122,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardHeading: { fontSize: 14.5, fontWeight: '800' },
  helperSub: { fontSize: 11.5, lineHeight: 16 },
  coverActionBtn: {
    height: 36,
    borderRadius: 11,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  coverActionText: { fontSize: 12.5, fontWeight: '800' },
  coverSubBtn: {
    height: 34,
    borderRadius: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  coverSubBtnText: { fontSize: 12, fontWeight: '700' },
  urlRow: {
    marginTop: 11,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
  },
  urlInput: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    fontSize: 12.5,
  },
  clearBtn: {
    width: 38,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 5,
    marginLeft: 2,
  },
  inputBox: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  stepperRow: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    width: 28,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  pageInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 0,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 6,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  countBadgeText: { fontSize: 11, fontWeight: '800' },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  manageBtnText: { fontSize: 11.5, fontWeight: '800' },
  inlineAddRow: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    marginBottom: 11,
  },
  inlineAddInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  inlineAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCloud: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  catChipText: { fontSize: 12.5, fontWeight: '700' },
  switchCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchTitle: { fontSize: 14, fontWeight: '800' },
  switchSub: { fontSize: 11.5, marginTop: 2 },
  descInput: {
    minHeight: 92,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 13.5,
    fontWeight: '500',
    textAlignVertical: 'top',
  },
  footerBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 0.42,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 14.5, fontWeight: '700' },
  submitBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  submitBtnText: { fontSize: 15, fontWeight: '800' },
});
