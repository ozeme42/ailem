import { LinearGradient } from 'expo-linear-gradient';
import {
  Check,
  Globe,
  Grid,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { cardShadow, useAppTheme } from '../constants/theme';
import BookCoverImage, { normalizeBookCoverUri } from './BookCoverImage';

interface CoverSearchModalProps {
  visible: boolean;
  initialQuery: string;
  bookTitle?: string;
  bookAuthor?: string;
  onSelectCover: (imageUri: string) => void;
  onClose: () => void;
}

type SearchTab = 'grid' | 'google';

interface CandidateCover {
  id: string;
  uri: string;
  source: string;
  label?: string;
}

const GOOGLE_IMAGES_INJECTED_JS = `
(function() {
  if (window.__ailemImageHooked) return;
  window.__ailemImageHooked = true;

  function sendCandidate(src, highRes) {
    if (!src) return;
    if (src.indexOf('gstatic.com/images') !== -1 || src.indexOf('http') === 0 || src.indexOf('data:image/') === 0) {
      try {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'IMAGE_PICKED',
          url: highRes || src,
          preview: src
        }));
      } catch (err) {}
    }
  }

  function extractFromTarget(el) {
    var node = el;
    var anchorHref = '';
    var imgSrc = '';
    for (var depth = 0; depth < 6 && node; depth++) {
      if (node.tagName === 'IMG' && !imgSrc) {
        imgSrc = node.currentSrc || node.getAttribute('src') || node.getAttribute('data-src') || '';
      }
      if (node.tagName === 'A' && node.getAttribute('href') && !anchorHref) {
        anchorHref = node.getAttribute('href');
      }
      node = node.parentElement;
    }

    if (!imgSrc && el && el.querySelector) {
      var childImg = el.querySelector('img');
      if (childImg) {
        imgSrc = childImg.currentSrc || childImg.getAttribute('src') || childImg.getAttribute('data-src') || '';
      }
    }

    var highRes = '';
    if (anchorHref && anchorHref.indexOf('imgurl=') !== -1) {
      try {
        var qs = anchorHref.split('?')[1] || '';
        var params = new URLSearchParams(qs);
        var u = params.get('imgurl');
        if (u && u.indexOf('http') === 0) highRes = u;
      } catch (e) {}
    }

    if (imgSrc || highRes) {
      sendCandidate(imgSrc || highRes, highRes || imgSrc);
    }

    // Also inspect any newly opened preview image after Google UI settles
    setTimeout(function() {
      var imgs = document.querySelectorAll('img');
      for (var i = 0; i < imgs.length; i++) {
        var im = imgs[i];
        var rect = im.getBoundingClientRect();
        if (rect.width >= 150 && rect.height >= 150) {
          var s = im.currentSrc || im.getAttribute('src') || '';
          if (s && s.indexOf('google.com/images/branding') === -1 && (s.indexOf('http') === 0 || s.indexOf('data:image/') === 0)) {
            sendCandidate(s, s);
            break;
          }
        }
      }
    }, 450);
  }

  document.addEventListener('click', function(e) {
    extractFromTarget(e.target);
  }, true);
})();
true;
`;

const NativeWebView = WebView as unknown as React.ComponentType<any>;

export default function CoverSearchModal({
  visible,
  initialQuery,
  bookTitle,
  bookAuthor,
  onSelectCover,
  onClose,
}: CoverSearchModalProps) {
  const { theme, isDark } = useAppTheme();
  const webViewRef = useRef<any>(null);

  const emerald = '#10b981';
  const violet = '#6366f1';
  const violetLight = isDark ? '#c7d2fe' : '#4f46e5';
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)';

  const [tab, setTab] = useState<SearchTab>('grid');
  const [queryInput, setQueryInput] = useState('');
  const [queryFocused, setQueryFocused] = useState(false);
  const [activeQuery, setActiveQuery] = useState('');
  const [loadingGrid, setLoadingGrid] = useState(false);
  const [candidates, setCandidates] = useState<CandidateCover[]>([]);
  const [webLoading, setWebLoading] = useState(false);
  const [pickedWebCover, setPickedWebCover] = useState<{
    url: string;
    preview: string;
  } | null>(null);

  useEffect(() => {
    if (!visible) return;
    const baseQ = (initialQuery || `${bookTitle || ''} ${bookAuthor || ''}`).trim();
    setQueryInput(baseQ);
    setActiveQuery(baseQ);
    setPickedWebCover(null);
    setTab('grid');
    if (baseQ) {
      fetchGridCandidates(baseQ);
    } else {
      setCandidates([]);
    }
  }, [visible, initialQuery, bookTitle, bookAuthor]);

  const fetchGridCandidates = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setLoadingGrid(true);
    const results: CandidateCover[] = [];
    const seen = new Set<string>();

    const pushUnique = (item: CandidateCover) => {
      const norm = normalizeBookCoverUri(item.uri);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      results.push({ ...item, uri: norm });
    };

    try {
      const [olRes, gbRes] = await Promise.allSettled([
        fetch(
          `https://openlibrary.org/search.json?q=${encodeURIComponent(
            clean
          )}&limit=12&fields=key,title,author_name,cover_i`
        ),
        fetch(
          `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
            clean
          )}&maxResults=10`
        ),
      ]);

      if (gbRes.status === 'fulfilled' && gbRes.value.ok) {
        const gbData = await gbRes.value.json();
        (gbData?.items || []).forEach((item: any, idx: number) => {
          const info = item?.volumeInfo || {};
          const raw = info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail;
          if (raw) {
            pushUnique({
              id: `gb-${item.id || idx}`,
              uri: raw,
              source: 'Google Books',
              label: info.title,
            });
          }
        });
      }

      if (olRes.status === 'fulfilled' && olRes.value.ok) {
        const olData = await olRes.value.json();
        (olData?.docs || []).forEach((doc: any, idx: number) => {
          if (doc?.cover_i) {
            pushUnique({
              id: `ol-${doc.cover_i}-${idx}`,
              uri: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`,
              source: 'Open Library',
              label: doc.title,
            });
          }
        });
      }
    } catch {}

    setCandidates(results);
    setLoadingGrid(false);
  };

  const handleSubmitSearch = () => {
    const clean = queryInput.trim();
    if (!clean) return;
    setActiveQuery(clean);
    setPickedWebCover(null);
    if (tab === 'grid') {
      fetchGridCandidates(clean);
    }
  };

  const googleImagesUrl = useMemo(() => {
    const q = (activeQuery || bookTitle || '').trim();
    const withHint = q.toLowerCase().includes('kitap') ? q : `${q} kitap kapağı`;
    return `https://www.google.com/search?tbm=isch&udm=2&q=${encodeURIComponent(withHint)}`;
  }, [activeQuery, bookTitle]);

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg?.type === 'IMAGE_PICKED' && msg.url) {
        const normalizedUrl = normalizeBookCoverUri(msg.url) || msg.url;
        const normalizedPreview = normalizeBookCoverUri(msg.preview || msg.url) || normalizedUrl;
        setPickedWebCover({
          url: normalizedUrl,
          preview: normalizedPreview,
        });
      }
    } catch {}
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: theme.headerBg, borderBottomColor: theme.headerBorder },
          ]}
        >
          <LinearGradient
            colors={['#6366f1', '#8b5cf6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerIcon}
          >
            <Sparkles size={18} color="#ffffff" />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
              Kapak Görseli Bul
            </Text>
            <Text style={[styles.headerSub, { color: theme.textMuted }]} numberOfLines={1}>
              {bookTitle || 'Doğru kapağı tek dokunuşla seçin'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.8}
            style={[styles.closeBtn, { backgroundColor: theme.cardSubtle }]}
          >
            <X size={19} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Editable Search Bar */}
        <View style={[styles.searchBarWrap, { backgroundColor: theme.card }]}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: theme.inputBg,
                borderColor: queryFocused ? violet : theme.inputBorder,
                borderWidth: queryFocused ? 1.5 : 1,
              },
            ]}
          >
            <Search size={16} color={queryFocused ? violet : theme.textMuted} />
            <TextInput
              value={queryInput}
              onChangeText={setQueryInput}
              onFocus={() => setQueryFocused(true)}
              onBlur={() => setQueryFocused(false)}
              onSubmitEditing={handleSubmitSearch}
              returnKeyType="search"
              placeholder="Kitap adı veya yazar yazın..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.textPrimary }]}
            />
            {queryInput ? (
              <TouchableOpacity onPress={() => setQueryInput('')} hitSlop={8}>
                <X size={15} color={theme.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
          <TouchableOpacity
            onPress={handleSubmitSearch}
            activeOpacity={0.85}
            style={styles.searchGoWrap}
          >
            <LinearGradient
              colors={['#6366f1', '#7c3aed']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.searchGoBtn}
            >
              <Text style={styles.searchGoText}>Ara</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Source Switcher Tabs */}
        <View
          style={[
            styles.tabRowWrap,
            { backgroundColor: theme.card, borderBottomColor: theme.headerBorder },
          ]}
        >
          <View
            style={[
              styles.segmentWrap,
              { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
            ]}
          >
            <TouchableOpacity
              onPress={() => setTab('grid')}
              activeOpacity={0.85}
              style={[
                styles.segmentBtn,
                tab === 'grid' && { backgroundColor: emerald },
              ]}
            >
              <Grid size={14} color={tab === 'grid' ? '#ffffff' : theme.textSecondary} />
              <Text
                style={[
                  styles.segmentText,
                  { color: tab === 'grid' ? '#ffffff' : theme.textSecondary },
                ]}
                numberOfLines={1}
              >
                Hazır Kapaklar ({candidates.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setTab('google')}
              activeOpacity={0.85}
              style={[
                styles.segmentBtn,
                tab === 'google' && { backgroundColor: violet },
              ]}
            >
              <Globe size={14} color={tab === 'google' ? '#ffffff' : theme.textSecondary} />
              <Text
                style={[
                  styles.segmentText,
                  { color: tab === 'google' ? '#ffffff' : theme.textSecondary },
                ]}
                numberOfLines={1}
              >
                Google Görseller
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* TAB 1: Multi-source Candidate Grid */}
        {tab === 'grid' ? (
          <ScrollView contentContainerStyle={styles.gridScroll} showsVerticalScrollIndicator={false}>
            {loadingGrid ? (
              <View style={styles.centerState}>
                <View style={[styles.loadingOrb, { backgroundColor: emeraldSoft }]}>
                  <ActivityIndicator size="large" color={emerald} />
                </View>
                <Text style={[styles.stateText, { color: theme.textMuted }]}>
                  Kapak seçenekleri aranıyor...
                </Text>
              </View>
            ) : candidates.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.cardBorder,
                    ...cardShadow(isDark),
                  },
                ]}
              >
                <LinearGradient
                  colors={['#6366f1', '#8b5cf6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.emptyIcon}
                >
                  <Sparkles size={24} color="#ffffff" />
                </LinearGradient>
                <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
                  Katalogda kapak bulunamadı
                </Text>
                <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                  Google Görseller sekmesinden anında arayıp beğendiğiniz görsele dokunarak
                  seçebilirsiniz.
                </Text>
                <TouchableOpacity
                  onPress={() => setTab('google')}
                  activeOpacity={0.85}
                  style={[styles.switchGoogleBtn, { backgroundColor: violet }]}
                >
                  <Globe size={16} color="#ffffff" />
                  <Text style={styles.switchGoogleText}>Google Görsellerde Ara</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.gridWrap}>
                  {candidates.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.82}
                      onPress={() => {
                        onSelectCover(item.uri);
                        onClose();
                      }}
                      style={[
                        styles.gridCard,
                        {
                          backgroundColor: theme.card,
                          borderColor: theme.cardBorder,
                          ...cardShadow(isDark),
                        },
                      ]}
                    >
                      <View style={styles.gridCoverWrap}>
                        <BookCoverImage
                          uri={item.uri}
                          title={item.label || bookTitle}
                          style={styles.gridCover}
                          compact
                        />
                        <View style={styles.gridPickBadge}>
                          <Check size={10} color="#ffffff" />
                        </View>
                      </View>
                      <Text style={[styles.gridLabel, { color: theme.textPrimary }]} numberOfLines={1}>
                        {item.label || bookTitle}
                      </Text>
                      <Text style={[styles.gridSource, { color: theme.textMuted }]} numberOfLines={1}>
                        {item.source}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={() => setTab('google')}
                  activeOpacity={0.85}
                  style={[
                    styles.moreInGoogleBtn,
                    { backgroundColor: theme.card, borderColor: theme.cardBorder },
                  ]}
                >
                  <View style={[styles.moreIcon, { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)' }]}>
                    <Globe size={15} color={violetLight} />
                  </View>
                  <Text style={[styles.moreInGoogleText, { color: theme.textPrimary }]}>
                    Doğru kapağı göremedin mi? Google Görsellerden seç
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        ) : (
          /* TAB 2: Live Google Image Search WebView */
          <View style={{ flex: 1 }}>
            <View
              style={[
                styles.webHintBar,
                { backgroundColor: theme.cardSubtle, borderBottomColor: theme.headerBorder },
              ]}
            >
              <Text style={[styles.webHintText, { color: theme.textSecondary }]}>
                Beğendiğiniz görsele dokunun, altta çıkan butonla doğrudan kapak yapın.
              </Text>
              {webLoading ? (
                <ActivityIndicator size="small" color={violet} />
              ) : (
                <TouchableOpacity onPress={() => webViewRef.current?.reload()} hitSlop={8}>
                  <RefreshCw size={15} color={theme.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {Platform.OS === 'web' ? (
              <View style={styles.centerState}>
                <View style={[styles.loadingOrb, { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)' }]}>
                  <Globe size={26} color={violet} />
                </View>
                <Text style={[styles.stateText, { color: theme.textMuted }]}>
                  Google Görsel seçici mobil cihazlarda çalışır.
                </Text>
              </View>
            ) : (
              <NativeWebView
                ref={webViewRef}
                source={{ uri: googleImagesUrl }}
                injectedJavaScript={GOOGLE_IMAGES_INJECTED_JS}
                onMessage={handleWebViewMessage}
                onLoadStart={() => setWebLoading(true)}
                onLoadEnd={() => {
                  setWebLoading(false);
                  webViewRef.current?.injectJavaScript(GOOGLE_IMAGES_INJECTED_JS);
                }}
                javaScriptEnabled
                domStorageEnabled
                style={{ flex: 1 }}
              />
            )}

            {/* Floating Selection Confirmation Bar when user taps an image */}
            {pickedWebCover ? (
              <View
                style={[
                  styles.pickedBar,
                  {
                    backgroundColor: theme.card,
                    borderTopColor: theme.headerBorder,
                    ...cardShadow(isDark),
                  },
                ]}
              >
                <Image
                  source={{ uri: pickedWebCover.preview }}
                  style={[styles.pickedThumb, { backgroundColor: theme.cardSubtle }]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickedTitle, { color: theme.textPrimary }]}>
                    Görsel Seçildi
                  </Text>
                  <Text style={[styles.pickedSub, { color: theme.textMuted }]} numberOfLines={1}>
                    Kitap kapağı olarak kaydedilsin mi?
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setPickedWebCover(null)}
                  activeOpacity={0.8}
                  style={[styles.pickedCancel, { backgroundColor: theme.cardSubtle }]}
                >
                  <X size={16} color={theme.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    onSelectCover(pickedWebCover.url);
                    onClose();
                  }}
                  activeOpacity={0.85}
                  style={[styles.pickedConfirm, { backgroundColor: emerald }]}
                >
                  <Check size={16} color="#ffffff" />
                  <Text style={styles.pickedConfirmText}>Kullan</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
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
  headerTitle: { fontSize: 17.5, fontWeight: '800', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarWrap: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 8,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 15,
    paddingHorizontal: 13,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '600', paddingVertical: 0 },
  searchGoWrap: {
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 7,
    elevation: 3,
  },
  searchGoBtn: {
    paddingHorizontal: 17,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchGoText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  tabRowWrap: {
    paddingHorizontal: 16,
    paddingBottom: 11,
    borderBottomWidth: 1,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    gap: 4,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  segmentText: { fontSize: 12, fontWeight: '800' },
  gridScroll: { padding: 16, paddingBottom: 36, gap: 14 },
  centerState: {
    paddingVertical: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingOrb: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateText: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  emptyBox: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', lineHeight: 18 },
  switchGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 8,
  },
  switchGoogleText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '31.3%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 7,
    gap: 5,
  },
  gridCoverWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 11,
    overflow: 'hidden',
  },
  gridCover: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  gridPickBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 20,
    height: 20,
    borderRadius: 7,
    backgroundColor: 'rgba(16,185,129,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLabel: { fontSize: 11, fontWeight: '800', marginTop: 2 },
  gridSource: { fontSize: 10, fontWeight: '600' },
  moreInGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  moreIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreInGoogleText: { flex: 1, fontSize: 12.5, fontWeight: '700', lineHeight: 17 },
  webHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 10,
  },
  webHintText: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: 16 },
  pickedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
  pickedThumb: {
    width: 46,
    height: 62,
    borderRadius: 10,
    resizeMode: 'cover',
  },
  pickedTitle: { fontSize: 13.5, fontWeight: '800' },
  pickedSub: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  pickedCancel: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickedConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    height: 40,
    borderRadius: 13,
  },
  pickedConfirmText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
});
