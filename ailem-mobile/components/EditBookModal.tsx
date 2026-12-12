import * as ImagePicker from 'expo-image-picker';
import {
  BookOpen,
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
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { Book } from '../lib/data';
import {
  updateBook,
  updateTags,
} from '../lib/dataService';
import BookCoverImage, { normalizeBookCoverUri } from './BookCoverImage';
import CategoryPickerSection from './CategoryPickerSection';
import CoverSearchModal from './CoverSearchModal';

interface EditBookModalProps {
  visible: boolean;
  book: Book | null;
  allTags?: string[];
  onClose: () => void;
  onSaved?: (updatedFields: Partial<Book>) => void;
}

export default function EditBookModal({
  visible,
  book,
  allTags = [],
  onClose,
  onSaved,
}: EditBookModalProps) {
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
      violetLight: isDark ? 'rgba(109, 40, 217, 0.24)' : '#EDE9FE',
      violetText: isDark ? '#C4B5FD' : '#6D28D9',
    }),
    [isDark]
  );

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [isForChildren, setIsForChildren] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [showUrlField, setShowUrlField] = useState(false);

  const [saving, setSaving] = useState(false);
  const [autoFilling, setAutoFilling] = useState(false);
  const [isCoverSearchOpen, setIsCoverSearchOpen] = useState(false);

  useEffect(() => {
    if (!visible || !book) return;
    setTitle(book.title || '');
    setAuthor(book.author || '');
    setPageCount(book.pageCount ? String(book.pageCount) : '');
    setImage(normalizeBookCoverUri(book.image) || '');
    setDescription(book.description || '');
    setIsForChildren(!!book.isForChildren);
    setTags(Array.isArray(book.tags) ? book.tags : []);
    setShowUrlField(false);
  }, [visible, book?.id]);

  const handlePickFromGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Galeri İzni', 'Kapak seçmek için galeri izni gerekiyor.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [2, 3],
        quality: 0.5,
        base64: true,
      });
      if (!res.canceled && res.assets?.length) {
        const asset = res.assets[0];
        const uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        setImage(uri);
      }
    } catch {
      Alert.alert('Hata', 'Görsel seçilemedi.');
    }
  };

  const handleAutoFetchMetadata = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      Alert.alert('Eksik Bilgi', 'Önce kitap adını girin.');
      return;
    }
    setAutoFilling(true);
    try {
      const q = encodeURIComponent(`${cleanTitle} ${author}`.trim());
      let filled = false;

      // Try Google Books first for rich Turkish descriptions & page count
      try {
        const gbRes = await fetch(
          `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=3`
        );
        if (gbRes.ok) {
          const gbData = await gbRes.json();
          const info = gbData?.items?.[0]?.volumeInfo;
          if (info) {
            if (!author.trim() && Array.isArray(info.authors) && info.authors.length > 0) {
              setAuthor(info.authors.join(', '));
              filled = true;
            }
            if (!pageCount.trim() && info.pageCount) {
              setPageCount(String(info.pageCount));
              filled = true;
            }
            if (!description.trim() && info.description) {
              setDescription(info.description);
              filled = true;
            }
            if (!normalizeBookCoverUri(image)) {
              const rawImg = info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail;
              const norm = normalizeBookCoverUri(rawImg);
              if (norm) {
                setImage(norm);
                filled = true;
              }
            }
          }
        }
      } catch {}

      // Open Library supplement
      if (!filled) {
        try {
          const olRes = await fetch(
            `https://openlibrary.org/search.json?q=${encodeURIComponent(
              cleanTitle
            )}&limit=3&fields=title,author_name,number_of_pages_median,cover_i`
          );
          if (olRes.ok) {
            const olData = await olRes.json();
            const doc = olData?.docs?.[0];
            if (doc) {
              if (!author.trim() && doc.author_name?.length) {
                setAuthor(doc.author_name.join(', '));
                filled = true;
              }
              if (!pageCount.trim() && doc.number_of_pages_median) {
                setPageCount(String(doc.number_of_pages_median));
                filled = true;
              }
              if (!normalizeBookCoverUri(image) && doc.cover_i) {
                setImage(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`);
                filled = true;
              }
            }
          }
        } catch {}
      }

      if (!filled) {
        Alert.alert('Bilgi', 'Eksik alanlar için yeni bilgi bulunamadı.');
      }
    } finally {
      setAutoFilling(false);
    }
  };

  const adjustPages = (delta: number) => {
    const cur = parseInt(pageCount, 10) || 0;
    setPageCount(String(Math.max(0, cur + delta)));
  };

  const handleSave = async () => {
    if (!book?.id) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      Alert.alert('Eksik Bilgi', 'Lütfen kitap adını girin.');
      return;
    }

    setSaving(true);
    try {
      const updatedFields: Partial<Book> = {
        title: cleanTitle,
        author: author.trim(),
        pageCount: parseInt(pageCount, 10) || 0,
        image: normalizeBookCoverUri(image) || image.trim() || 'https://placehold.co/300x450.png',
        description: description.trim(),
        isForChildren,
        tags,
      };

      await updateBook(book.id, updatedFields);

      if (tags.length > 0) {
        const merged = Array.from(new Set([...allTags, ...tags]));
        await updateTags('libraryTags', merged).catch(() => {});
      }

      onSaved?.(updatedFields);
      onClose();
    } catch {
      Alert.alert('Hata', 'Kitap kaydedilirken bir sorun oluştu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: palette.surface }]}>
          <View style={[styles.header, { borderBottomColor: palette.border }]}>
            <View>
              <Text style={[styles.headerTitle, { color: palette.text }]}>Kitabı Düzenle</Text>
              <Text style={[styles.headerSub, { color: palette.muted }]} numberOfLines={1}>
                {book?.title || ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
            >
              <X size={18} color={palette.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {/* Cover Row */}
            <View style={[styles.coverCard, { backgroundColor: palette.surfaceSubtle, borderColor: palette.border }]}>
              <BookCoverImage
                uri={image}
                title={title || 'Kitap'}
                author={author}
                style={styles.coverPreview}
              />

              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[styles.blockLabel, { color: palette.muted }]}>KİTAP KAPAĞI</Text>

                <TouchableOpacity
                  onPress={() => setIsCoverSearchOpen(true)}
                  style={[styles.coverActionBtn, { backgroundColor: palette.violet }]}
                >
                  <Globe size={14} color="#FFFFFF" />
                  <Text style={styles.coverActionWhiteText}>Google / Katalogdan Bul</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePickFromGallery}
                  style={[
                    styles.coverActionBtn,
                    { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
                  ]}
                >
                  <ImagePlus size={14} color={palette.emeraldText} />
                  <Text style={[styles.coverActionText, { color: palette.text }]}>
                    Galeriden Seç
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setShowUrlField((v) => !v)}
                  style={styles.urlToggleLink}
                >
                  <LinkIcon size={12} color={palette.muted} />
                  <Text style={[styles.urlToggleText, { color: palette.muted }]}>
                    {showUrlField ? 'Link alanını gizle' : 'Link ile yapıştır'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {showUrlField ? (
              <View style={styles.fieldBlock}>
                <Text style={[styles.blockLabel, { color: palette.muted }]}>KAPAK GÖRSEL LİNKİ</Text>
                <TextInput
                  value={image}
                  onChangeText={setImage}
                  placeholder="https://..."
                  placeholderTextColor={palette.subtle}
                  autoCapitalize="none"
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
              </View>
            ) : null}

            {/* Title + Auto-fill metadata */}
            <View style={styles.fieldBlock}>
              <View style={styles.labelRow}>
                <Text style={[styles.blockLabel, { color: palette.muted }]}>KİTAP ADI</Text>
                <TouchableOpacity
                  onPress={handleAutoFetchMetadata}
                  disabled={autoFilling}
                  style={[styles.autoFillChip, { backgroundColor: palette.emeraldLight }]}
                >
                  {autoFilling ? (
                    <ActivityIndicator size="small" color={palette.emeraldText} />
                  ) : (
                    <Sparkles size={12} color={palette.emeraldText} />
                  )}
                  <Text style={[styles.autoFillText, { color: palette.emeraldText }]}>
                    Eksikleri İnternetten Doldur
                  </Text>
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.inputWithIcon,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <BookOpen size={16} color={palette.emerald} />
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Kitap adını girin..."
                  placeholderTextColor={palette.subtle}
                  style={[styles.inputInner, { color: palette.text }]}
                />
              </View>
            </View>

            {/* Author */}
            <View style={styles.fieldBlock}>
              <Text style={[styles.blockLabel, { color: palette.muted }]}>YAZAR</Text>
              <View
                style={[
                  styles.inputWithIcon,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <User size={16} color={palette.muted} />
                <TextInput
                  value={author}
                  onChangeText={setAuthor}
                  placeholder="Yazar adı..."
                  placeholderTextColor={palette.subtle}
                  style={[styles.inputInner, { color: palette.text }]}
                />
              </View>
            </View>

            {/* Page Count */}
            <View style={styles.fieldBlock}>
              <Text style={[styles.blockLabel, { color: palette.muted }]}>SAYFA SAYISI</Text>
              <View style={styles.pageStepperRow}>
                <TouchableOpacity
                  onPress={() => adjustPages(-10)}
                  style={[
                    styles.stepBtn,
                    { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                  ]}
                >
                  <Minus size={16} color={palette.text} />
                </TouchableOpacity>

                <TextInput
                  value={pageCount}
                  onChangeText={(t) => setPageCount(t.replace(/[^0-9]/g, ''))}
                  placeholder="Örn: 240"
                  placeholderTextColor={palette.subtle}
                  keyboardType="number-pad"
                  style={[
                    styles.stepInput,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />

                <TouchableOpacity
                  onPress={() => adjustPages(10)}
                  style={[
                    styles.stepBtn,
                    { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                  ]}
                >
                  <Plus size={16} color={palette.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Tags / Shelves (Strictly User Categories) */}
            <View style={styles.fieldBlock}>
              <CategoryPickerSection
                allTags={allTags}
                selectedTags={tags}
                onChangeSelectedTags={setTags}
              />
            </View>

            {/* Child Book Toggle */}
            <View
              style={[
                styles.switchRow,
                { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>Çocuk Kitabı</Text>
                <Text style={[styles.switchSub, { color: palette.muted }]}>
                  Bitirince özet fotoğrafı eklenebilir
                </Text>
              </View>
              <Switch
                value={isForChildren}
                onValueChange={setIsForChildren}
                trackColor={{ false: '#94A3B8', true: palette.emerald }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Description */}
            <View style={styles.fieldBlock}>
              <Text style={[styles.blockLabel, { color: palette.muted }]}>AÇIKLAMA / ÖZET</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Kitap hakkında kısa açıklama..."
                placeholderTextColor={palette.subtle}
                multiline
                textAlignVertical="top"
                style={[
                  styles.descBox,
                  {
                    backgroundColor: palette.surfaceSubtle,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />
            </View>

            {/* Save Button */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
              style={[styles.saveBtn, { backgroundColor: palette.emerald, opacity: saving ? 0.6 : 1 }]}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Check size={18} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Değişiklikleri Kaydet</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <CoverSearchModal
        visible={isCoverSearchOpen}
        initialQuery={`${title} ${author}`.trim()}
        bookTitle={title || book?.title}
        bookAuthor={author || book?.author}
        onSelectCover={(uri) => setImage(uri)}
        onClose={() => setIsCoverSearchOpen(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 20, paddingBottom: 36, gap: 15 },
  coverCard: {
    flexDirection: 'row',
    gap: 14,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
  },
  coverPreview: { width: 82, height: 118, borderRadius: 12 },
  coverActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 11,
    paddingHorizontal: 10,
  },
  coverActionWhiteText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  coverActionText: { fontSize: 12, fontWeight: '700' },
  urlToggleLink: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 2 },
  urlToggleText: { fontSize: 11.5, fontWeight: '600' },
  fieldBlock: { gap: 7 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  blockLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  autoFillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  autoFillText: { fontSize: 11, fontWeight: '800' },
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
  inputInner: { flex: 1, fontSize: 14, fontWeight: '600' },
  pageStepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 46,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepInput: {
    flex: 1,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  tagChip: {
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: 99,
    borderWidth: 1,
  },
  tagChipText: { fontSize: 12, fontWeight: '700' },
  customTagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  addTagBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  switchTitle: { fontSize: 14, fontWeight: '800' },
  switchSub: { fontSize: 11.5, fontWeight: '500', marginTop: 1 },
  descBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    height: 96,
    fontSize: 13.5,
    fontWeight: '500',
  },
  saveBtn: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
