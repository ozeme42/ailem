import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpen,
  BookPlus,
  Check,
  FileText,
  Globe,
  ImagePlus,
  Link as LinkIcon,
  Minus,
  Plus,
  Search,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { cardShadow, useAppTheme } from '../constants/theme';
import { Book } from '../lib/data';
import BookCoverImage, { normalizeBookCoverUri } from './BookCoverImage';
import CategoryPickerSection from './CategoryPickerSection';
import CoverSearchModal from './CoverSearchModal';
import TextField from './ui/TextField';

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
  defaultIsForChildren?: boolean;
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
  defaultIsForChildren = false,
}: NewBookFormProps) {
  const { theme, isDark, colors } = useAppTheme();

  const emerald = '#10b981';
  const emeraldDark = '#059669';
  const emeraldText = isDark ? '#6ee7b7' : '#047857';
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)';
  const violet = '#6366f1';
  const violetSoft = isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)';

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [quickQuery, setQuickQuery] = useState('');
  const [queryFocused, setQueryFocused] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [description, setDescription] = useState('');
  const [isForChildren, setIsForChildren] = useState(defaultIsForChildren);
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
      notify('Bilgi', 'Aramak için kitap adı, yazar veya ISBN yazın.');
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
        notify(
          'Bulunamadı',
          'Otomatik eşleşme bulunamadı. Bilgileri elle girebilir veya kapak için Google Görselleri kullanabilirsiniz.'
        );
        setSearchResults([]);
      }
    } catch {
      notify('Hata', 'Kitap araması yapılamadı.');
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
        notify('Galeri İzni', 'Kapak seçmek için galeri izni gerekiyor.');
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
      notify('Hata', 'Resim seçilirken bir hata oluştu.');
    }
  };

  const stepPage = (delta: number) => {
    const cur = Math.max(0, (parseInt(pageCount, 10) || 0) + delta);
    setPageCount(cur > 0 ? String(cur) : '');
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      notify('Eksik Bilgi', 'Lütfen kitap adını girin.');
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
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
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
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              ...cardShadow(isDark),
            },
          ]}
        >
          <View style={styles.searchHeroRow}>
            <LinearGradient
              colors={['#10b981', '#0d9488']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroIconTile}
            >
              <Sparkles size={18} color="#ffffff" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
                Hızlı Kitap Bul
              </Text>
              <Text style={[styles.heroSub, { color: theme.textMuted }]}>
                Kitap adı, yazar veya ISBN ile bilgileri otomatik doldurun
              </Text>
            </View>
          </View>

          <View style={styles.searchInputRow}>
            <View
              style={[
                styles.searchFieldBox,
                {
                  backgroundColor: theme.inputBg,
                  borderColor: queryFocused ? emerald : theme.inputBorder,
                  borderWidth: queryFocused ? 1.5 : 1,
                },
              ]}
            >
              <Search size={16} color={queryFocused ? emerald : theme.textMuted} />
              <TextInput
                value={quickQuery}
                onChangeText={setQuickQuery}
                onFocus={() => setQueryFocused(true)}
                onBlur={() => setQueryFocused(false)}
                onSubmitEditing={() => searchBooks()}
                returnKeyType="search"
                placeholder="Kitap adı, yazar veya ISBN yazın..."
                placeholderTextColor={theme.textMuted}
                style={[styles.searchFieldInput, { color: theme.textPrimary }]}
              />
              {quickQuery ? (
                <TouchableOpacity onPress={() => setQuickQuery('')} hitSlop={8}>
                  <X size={15} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => searchBooks()}
              disabled={isSearching}
              activeOpacity={0.85}
              style={[styles.searchActionWrap, { opacity: isSearching ? 0.75 : 1 }]}
            >
              <LinearGradient
                colors={['#10b981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.searchActionBtn}
              >
                {isSearching ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.searchActionText}>Ara</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {searchResults.length > 0 ? (
            <View
              style={[
                styles.resultsBox,
                { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
              ]}
            >
              <View style={[styles.resultsTopBar, { borderBottomColor: theme.cardBorder }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Sparkles size={12} color={emeraldText} />
                  <Text style={[styles.resultsHint, { color: theme.textSecondary }]}>
                    Dokunarak tüm bilgileri otomatik doldurun ({searchResults.length} sonuç)
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSearchResults([])} hitSlop={8}>
                  <X size={15} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
              {searchResults.map((book, idx) => (
                <TouchableOpacity
                  key={`${book.id}-${idx}`}
                  activeOpacity={0.82}
                  onPress={() => selectSearchResult(book)}
                  style={[
                    styles.resultItem,
                    idx < searchResults.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.cardBorder,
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
                    <Text style={[styles.resultTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                      {book.title}
                    </Text>
                    <Text style={[styles.resultAuthor, { color: theme.textMuted }]} numberOfLines={1}>
                      {book.author || 'Yazar bilinmiyor'}
                      {book.pageCount ? ` • ${book.pageCount} sf` : ''}
                    </Text>
                  </View>
                  <View style={[styles.fillPill, { backgroundColor: emeraldSoft }]}>
                    <Check size={11} color={emeraldText} />
                    <Text style={[styles.fillPillText, { color: emeraldText }]}>Seç</Text>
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
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              ...cardShadow(isDark),
            },
          ]}
        >
          <View style={styles.coverRow}>
            <TouchableOpacity
              onPress={pickImage}
              activeOpacity={0.85}
              style={[
                styles.coverFrame,
                {
                  backgroundColor: theme.cardSubtle,
                  borderColor: theme.cardBorder,
                  ...cardShadow(isDark),
                },
              ]}
            >
              <BookCoverImage
                uri={image}
                title={title || 'Yeni Kitap'}
                author={author}
                style={{ width: '100%', height: '100%' }}
              />
              <View style={styles.coverEditBadge}>
                <ImagePlus size={12} color="#ffffff" />
              </View>
            </TouchableOpacity>

            <View style={{ flex: 1, gap: 8 }}>
              <View>
                <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                  Kitap Kapağı
                </Text>
                <Text style={[styles.helperSub, { color: theme.textMuted }]}>
                  İnternetten veya galeriden kolayca kapak seçin
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setIsCoverSearchOpen(true)}
                activeOpacity={0.85}
                style={styles.coverActionWrap}
              >
                <LinearGradient
                  colors={['#6366f1', '#7c3aed']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.coverActionBtn}
                >
                  <Globe size={14} color="#ffffff" />
                  <Text style={styles.coverActionText}>İnternetten Bul (Google)</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 7 }}>
                <TouchableOpacity
                  onPress={pickImage}
                  activeOpacity={0.82}
                  style={[styles.coverSubBtn, { backgroundColor: violetSoft, flex: 1 }]}
                >
                  <ImagePlus size={13} color={violet} />
                  <Text style={[styles.coverSubBtnText, { color: violet }]}>Galeri</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setShowUrlField((v) => !v)}
                  activeOpacity={0.82}
                  style={[
                    styles.coverSubBtn,
                    {
                      backgroundColor: showUrlField ? violetSoft : theme.cardSubtle,
                      borderColor: theme.cardBorder,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <LinkIcon size={13} color={theme.textSecondary} />
                  <Text style={[styles.coverSubBtnText, { color: theme.textSecondary }]}>
                    URL
                  </Text>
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
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
                style={[
                  styles.urlInput,
                  {
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    borderColor: theme.inputBorder,
                  },
                ]}
              />
              {image ? (
                <TouchableOpacity
                  onPress={() => setImage('')}
                  style={[styles.clearBtn, { backgroundColor: theme.cardSubtle }]}
                >
                  <X size={15} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* 3. Book Metadata Inputs */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              ...cardShadow(isDark),
            },
          ]}
        >
          <View style={styles.metaHeader}>
            <View style={[styles.metaIconTile, { backgroundColor: emeraldSoft }]}>
              <BookOpen size={15} color={emeraldText} />
            </View>
            <Text style={[styles.metaTitle, { color: theme.textPrimary }]}>Kitap Bilgileri</Text>
          </View>

          <TextField
            label="KİTAP ADI *"
            value={title}
            onChangeText={setTitle}
            placeholder="Örn: Küçük Prens"
            icon={<BookOpen size={16} color={emerald} />}
          />

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextField
              containerStyle={{ flex: 1.25 }}
              label="YAZAR"
              value={author}
              onChangeText={setAuthor}
              placeholder="Yazar adı"
              icon={<User size={16} color={theme.textMuted} />}
            />

            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>SAYFA</Text>
              <View
                style={[
                  styles.stepperRow,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
                ]}
              >
                <TouchableOpacity
                  onPress={() => stepPage(-10)}
                  style={[styles.stepBtn, { backgroundColor: theme.cardSubtle }]}
                >
                  <Minus size={14} color={theme.textSecondary} />
                </TouchableOpacity>
                <TextInput
                  value={pageCount}
                  onChangeText={setPageCount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.pageInput, { color: theme.textPrimary }]}
                />
                <TouchableOpacity
                  onPress={() => stepPage(10)}
                  style={[styles.stepBtn, { backgroundColor: theme.cardSubtle }]}
                >
                  <Plus size={14} color={theme.textSecondary} />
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
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              ...cardShadow(isDark),
            },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={[styles.switchIconTile, { backgroundColor: emeraldSoft }]}>
              <BookPlus size={17} color={emeraldText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>Çocuk Kitabı</Text>
              <Text style={[styles.switchSub, { color: theme.textMuted }]}>
                Çocuk kitapları sekmesinde ve rafında öne çıkar
              </Text>
            </View>
            <Switch
              value={isForChildren}
              onValueChange={setIsForChildren}
              trackColor={{ false: isDark ? '#334155' : '#cbd5e1', true: emerald }}
              thumbColor="#ffffff"
            />
          </View>

          {memberName ? (
            <>
              <View style={[styles.switchDivider, { backgroundColor: theme.divider }]} />
              <View style={styles.switchRow}>
                <View style={[styles.switchIconTile, { backgroundColor: violetSoft }]}>
                  <Users size={17} color={violet} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                    {memberName} kütüphanesine ekle
                  </Text>
                  <Text style={[styles.switchSub, { color: theme.textMuted }]}>
                    Kaydedildikten sonra hemen okuma listesine (Sıradakiler) eklensin
                  </Text>
                </View>
                <Switch
                  value={addToMember}
                  onValueChange={setAddToMember}
                  trackColor={{ false: isDark ? '#334155' : '#cbd5e1', true: colors.primary }}
                  thumbColor="#ffffff"
                />
              </View>
            </>
          ) : null}
        </View>

        {/* 6. Description */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              ...cardShadow(isDark),
            },
          ]}
        >
          <View style={styles.metaHeader}>
            <View style={[styles.metaIconTile, { backgroundColor: violetSoft }]}>
              <FileText size={15} color={violet} />
            </View>
            <Text style={[styles.metaTitle, { color: theme.textPrimary }]}>
              Açıklama / Özet
            </Text>
            <Text style={[styles.optionalLabel, { color: theme.textMuted }]}>İsteğe bağlı</Text>
          </View>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Kitap hakkında kısa özet veya not..."
            placeholderTextColor={theme.textMuted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={[
              styles.descInput,
              {
                backgroundColor: theme.inputBg,
                color: theme.textPrimary,
                borderColor: theme.inputBorder,
              },
            ]}
          />
        </View>
      </ScrollView>

      {/* Sticky Bottom Actions */}
      <View
        style={[
          styles.footerBar,
          { backgroundColor: theme.card, borderTopColor: theme.headerBorder },
        ]}
      >
        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.82}
          style={[
            styles.cancelBtn,
            { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
          ]}
        >
          <Text style={[styles.cancelBtnText, { color: theme.textSecondary }]}>İptal</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={submitting || !title.trim()}
          activeOpacity={0.85}
          style={[styles.submitBtnWrap, { opacity: submitting || !title.trim() ? 0.55 : 1 }]}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.submitBtn}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <BookPlus size={18} color="#ffffff" />
                <Text style={styles.submitBtnText}>Kitabı Ekle</Text>
              </>
            )}
          </LinearGradient>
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
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 15,
  },
  searchHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 12,
  },
  heroIconTile: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  heroSub: { fontSize: 11, fontWeight: '600', marginTop: 2, lineHeight: 15 },
  searchInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  searchFieldBox: {
    flex: 1,
    height: 48,
    borderRadius: 15,
    paddingHorizontal: 13,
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
  searchActionWrap: {
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  searchActionBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchActionText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  resultsBox: {
    marginTop: 10,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  resultsTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 8,
  },
  resultsHint: { flex: 1, fontSize: 11, fontWeight: '700' },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  resultThumb: { width: 40, height: 58, borderRadius: 8 },
  resultTitle: { fontSize: 13.5, fontWeight: '800' },
  resultAuthor: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  fillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  fillPillText: { fontSize: 11.5, fontWeight: '800' },
  coverRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  coverFrame: {
    width: 88,
    height: 132,
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
  },
  coverEditBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(15,23,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeading: { fontSize: 14.5, fontWeight: '800', letterSpacing: -0.2 },
  helperSub: { fontSize: 11.5, fontWeight: '500', lineHeight: 16, marginTop: 2 },
  coverActionWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 7,
    elevation: 3,
  },
  coverActionBtn: {
    height: 38,
    borderRadius: 12,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  coverActionText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  coverSubBtn: {
    height: 36,
    borderRadius: 11,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  coverSubBtnText: { fontSize: 12, fontWeight: '700' },
  urlRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
  },
  urlInput: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 12.5,
    fontWeight: '600',
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  metaIconTile: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaTitle: { fontSize: 14, fontWeight: '800', letterSpacing: -0.2, flex: 1 },
  optionalLabel: { fontSize: 10.5, fontWeight: '700' },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 7,
    marginLeft: 2,
  },
  stepperRow: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    width: 30,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 10,
  },
  switchIconTile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchDivider: {
    height: 1,
    marginVertical: 10,
  },
  switchTitle: { fontSize: 13.5, fontWeight: '800' },
  switchSub: { fontSize: 11, fontWeight: '500', marginTop: 2, lineHeight: 15 },
  descInput: {
    minHeight: 104,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 13.5,
    fontWeight: '500',
  },
  footerBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 0.42,
    height: 50,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700' },
  submitBtnWrap: {
    flex: 1,
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 9,
    elevation: 5,
  },
  submitBtn: {
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
});
