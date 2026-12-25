import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpen,
  Check,
  FileText,
  Globe,
  ImagePlus,
  Link as LinkIcon,
  Minus,
  Plus,
  Sparkles,
  User,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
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
  View,
} from 'react-native';
import { cardShadow, useAppTheme } from '../constants/theme';
import { Book } from '../lib/data';
import {
  updateBook,
  updateTags,
} from '../lib/dataService';
import BookCoverImage, { normalizeBookCoverUri } from './BookCoverImage';
import CategoryPickerSection from './CategoryPickerSection';
import CoverSearchModal from './CoverSearchModal';
import TextField from './ui/TextField';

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
  const { theme, isDark } = useAppTheme();

  const emerald = '#10b981';
  const violet = '#6366f1';
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)';

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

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
        notify('Galeri İzni', 'Kapak seçmek için galeri izni gerekiyor.');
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
      notify('Hata', 'Görsel seçilemedi.');
    }
  };

  const handleAutoFetchMetadata = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      notify('Eksik Bilgi', 'Önce kitap adını girin.');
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
        notify('Bilgi', 'Eksik alanlar için yeni bilgi bulunamadı.');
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
      notify('Eksik Bilgi', 'Lütfen kitap adını girin.');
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
      notify('Hata', 'Kitap kaydedilirken bir sorun oluştu.');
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
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.bg, borderColor: theme.cardBorder },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)' }]} />

          <View style={[styles.header, { borderBottomColor: theme.headerBorder }]}>
            <LinearGradient
              colors={['#6366f1', '#8b5cf6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.headerIcon}
            >
              <BookOpen size={19} color="#ffffff" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                Kitabı Düzenle
              </Text>
              <Text style={[styles.headerSub, { color: theme.textMuted }]} numberOfLines={1}>
                {book?.title || ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.8}
              style={[styles.closeCircle, { backgroundColor: theme.cardSubtle }]}
            >
              <X size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {/* Cover Row */}
            <View
              style={[
                styles.coverCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.cardBorder,
                  ...cardShadow(isDark),
                },
              ]}
            >
              <TouchableOpacity
                onPress={handlePickFromGallery}
                activeOpacity={0.85}
                style={[styles.coverPreviewWrap, { ...cardShadow(isDark) }]}
              >
                <BookCoverImage
                  uri={image}
                  title={title || 'Kitap'}
                  author={author}
                  style={styles.coverPreview}
                />
                <View style={styles.coverEditBadge}>
                  <ImagePlus size={11} color="#ffffff" />
                </View>
              </TouchableOpacity>

              <View style={{ flex: 1, gap: 7 }}>
                <Text style={[styles.blockLabel, { color: theme.textMuted }]}>
                  KİTAP KAPAĞI
                </Text>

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
                    <Text style={styles.coverActionWhiteText}>Google / Katalogdan Bul</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePickFromGallery}
                  activeOpacity={0.82}
                  style={[
                    styles.coverActionBtn,
                    {
                      backgroundColor: theme.cardSubtle,
                      borderWidth: 1,
                      borderColor: theme.cardBorder,
                    },
                  ]}
                >
                  <ImagePlus size={14} color={emerald} />
                  <Text style={[styles.coverActionText, { color: theme.textPrimary }]}>
                    Galeriden Seç
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setShowUrlField((v) => !v)}
                  activeOpacity={0.75}
                  style={styles.urlToggleLink}
                >
                  <LinkIcon size={12} color={theme.textMuted} />
                  <Text style={[styles.urlToggleText, { color: theme.textMuted }]}>
                    {showUrlField ? 'Link alanını gizle' : 'Link ile yapıştır'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {showUrlField ? (
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.card, borderColor: theme.cardBorder },
                ]}
              >
                <TextField
                  label="KAPAK GÖRSEL LİNKİ"
                  value={image}
                  onChangeText={setImage}
                  placeholder="https://..."
                  autoCapitalize="none"
                  icon={<LinkIcon size={16} color={violet} />}
                />
              </View>
            ) : null}

            {/* Title + Auto-fill metadata */}
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.cardBorder,
                  ...cardShadow(isDark),
                },
              ]}
            >
              <View style={styles.labelRow}>
                <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                  KİTAP ADI
                </Text>
                <TouchableOpacity
                  onPress={handleAutoFetchMetadata}
                  disabled={autoFilling}
                  activeOpacity={0.82}
                  style={[styles.autoFillChip, { backgroundColor: emeraldSoft }]}
                >
                  {autoFilling ? (
                    <ActivityIndicator size="small" color={emerald} />
                  ) : (
                    <Sparkles size={12} color={emerald} />
                  )}
                  <Text style={[styles.autoFillText, { color: isDark ? '#6ee7b7' : '#047857' }]}>
                    Eksikleri İnternetten Doldur
                  </Text>
                </TouchableOpacity>
              </View>
              <TextField
                value={title}
                onChangeText={setTitle}
                placeholder="Kitap adını girin..."
                icon={<BookOpen size={16} color={emerald} />}
              />

              <TextField
                label="YAZAR"
                value={author}
                onChangeText={setAuthor}
                placeholder="Yazar adı..."
                icon={<User size={16} color={theme.textMuted} />}
              />

              <View style={{ gap: 7 }}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  SAYFA SAYISI
                </Text>
                <View style={styles.pageStepperRow}>
                  <TouchableOpacity
                    onPress={() => adjustPages(-10)}
                    activeOpacity={0.8}
                    style={[
                      styles.stepBtn,
                      { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                    ]}
                  >
                    <Minus size={16} color={theme.textSecondary} />
                  </TouchableOpacity>

                  <View
                    style={[
                      styles.stepInputWrap,
                      { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
                    ]}
                  >
                    <FileText size={15} color={theme.textMuted} />
                    <TextInput
                      value={pageCount}
                      onChangeText={(t) => setPageCount(t.replace(/[^0-9]/g, ''))}
                      placeholder="Örn: 240"
                      placeholderTextColor={theme.textMuted}
                      keyboardType="number-pad"
                      style={[styles.stepInput, { color: theme.textPrimary }]}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={() => adjustPages(10)}
                    activeOpacity={0.8}
                    style={[
                      styles.stepBtn,
                      { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                    ]}
                  >
                    <Plus size={16} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Tags / Shelves (Strictly User Categories) */}
            <CategoryPickerSection
              allTags={allTags}
              selectedTags={tags}
              onChangeSelectedTags={setTags}
            />

            {/* Child Book Toggle */}
            <View
              style={[
                styles.switchRow,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.cardBorder,
                  ...cardShadow(isDark),
                },
              ]}
            >
              <View style={[styles.switchIconTile, { backgroundColor: emeraldSoft }]}>
                <BookOpen size={16} color={emerald} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                  Çocuk Kitabı
                </Text>
                <Text style={[styles.switchSub, { color: theme.textMuted }]}>
                  Bitirince özet fotoğrafı eklenebilir
                </Text>
              </View>
              <Switch
                value={isForChildren}
                onValueChange={setIsForChildren}
                trackColor={{ false: isDark ? '#334155' : '#cbd5e1', true: emerald }}
                thumbColor="#ffffff"
              />
            </View>

            {/* Description */}
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.cardBorder,
                  ...cardShadow(isDark),
                },
              ]}
            >
              <TextField
                label="AÇIKLAMA / ÖZET"
                value={description}
                onChangeText={setDescription}
                placeholder="Kitap hakkında kısa açıklama..."
                multiline
                textAlignVertical="top"
                inputStyle={styles.descInput}
              />
            </View>

            {/* Save Button */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
              style={[styles.saveBtnWrap, { opacity: saving ? 0.6 : 1 }]}
            >
              <LinearGradient
                colors={['#10b981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.saveBtn}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Check size={18} color="#ffffff" />
                    <Text style={styles.saveBtnText}>Değişiklikleri Kaydet</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={{ height: Platform.OS === 'ios' ? 10 : 4 }} />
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
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    maxHeight: '94%',
    paddingTop: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 11,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 18, paddingBottom: 30, gap: 14 },
  coverCard: {
    flexDirection: 'row',
    gap: 14,
    padding: 13,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
  },
  coverPreviewWrap: {
    width: 92,
    height: 132,
    borderRadius: 15,
    overflow: 'hidden',
  },
  coverPreview: { width: '100%', height: '100%', borderRadius: 15 },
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
  blockLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  coverActionWrap: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  coverActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  coverActionWhiteText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  coverActionText: { fontSize: 12, fontWeight: '700' },
  urlToggleLink: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 2 },
  urlToggleText: { fontSize: 11.5, fontWeight: '600' },
  sectionCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: { fontSize: 13, fontWeight: '700' },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginLeft: 2 },
  autoFillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  autoFillText: { fontSize: 11, fontWeight: '800' },
  pageStepperRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  stepBtn: {
    width: 46,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepInputWrap: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  stepInput: {
    flex: 1,
    height: 46,
    textAlign: 'center',
    fontSize: 15.5,
    fontWeight: '800',
    paddingVertical: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  switchIconTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTitle: { fontSize: 14, fontWeight: '800' },
  switchSub: { fontSize: 11, fontWeight: '500', marginTop: 1, lineHeight: 15 },
  descInput: {
    minHeight: 86,
    height: 98,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
    fontWeight: '500',
    lineHeight: 20,
  },
  saveBtnWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
    marginTop: 4,
  },
  saveBtn: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { color: '#ffffff', fontSize: 15.5, fontWeight: '800' },
});
