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
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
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
  const isDark = useColorScheme() === 'dark';
  const webViewRef = useRef<any>(null);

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
    }),
    [isDark]
  );

  const [tab, setTab] = useState<SearchTab>('grid');
  const [queryInput, setQueryInput] = useState('');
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
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: palette.text }]}>Kapak Görseli Bul</Text>
            <Text style={[styles.headerSub, { color: palette.muted }]} numberOfLines={1}>
              {bookTitle || 'Doğru kapağı tek dokunuşla seçin'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: palette.surfaceSubtle }]}
          >
            <X size={19} color={palette.text} />
          </TouchableOpacity>
        </View>

        {/* Editable Search Bar */}
        <View style={[styles.searchBarWrap, { backgroundColor: palette.surface }]}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <Search size={16} color={palette.muted} />
            <TextInput
              value={queryInput}
              onChangeText={setQueryInput}
              onSubmitEditing={handleSubmitSearch}
              returnKeyType="search"
              placeholder="Kitap adı veya yazar yazın..."
              placeholderTextColor={palette.subtle}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {queryInput ? (
              <TouchableOpacity onPress={() => setQueryInput('')}>
                <X size={15} color={palette.muted} />
              </TouchableOpacity>
            ) : null}
          </View>
          <TouchableOpacity
            onPress={handleSubmitSearch}
            style={[styles.searchGoBtn, { backgroundColor: palette.emerald }]}
          >
            <Text style={styles.searchGoText}>Ara</Text>
          </TouchableOpacity>
        </View>

        {/* Source Switcher Tabs */}
        <View style={[styles.tabRowWrap, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
          <View style={[styles.segmentWrap, { backgroundColor: palette.surfaceSubtle }]}>
            <TouchableOpacity
              onPress={() => setTab('grid')}
              style={[
                styles.segmentBtn,
                tab === 'grid' && { backgroundColor: palette.emerald },
              ]}
            >
              <Grid size={14} color={tab === 'grid' ? '#FFFFFF' : palette.muted} />
              <Text
                style={[
                  styles.segmentText,
                  { color: tab === 'grid' ? '#FFFFFF' : palette.muted },
                ]}
              >
                Hazır Kapaklar ({candidates.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setTab('google')}
              style={[
                styles.segmentBtn,
                tab === 'google' && { backgroundColor: palette.violet },
              ]}
            >
              <Globe size={14} color={tab === 'google' ? '#FFFFFF' : palette.muted} />
              <Text
                style={[
                  styles.segmentText,
                  { color: tab === 'google' ? '#FFFFFF' : palette.muted },
                ]}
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
                <ActivityIndicator size="large" color={palette.emerald} />
                <Text style={[styles.stateText, { color: palette.muted }]}>
                  Kapak seçenekleri aranıyor...
                </Text>
              </View>
            ) : candidates.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Sparkles size={26} color={palette.violet} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  Katalogda kapak bulunamadı
                </Text>
                <Text style={[styles.emptySub, { color: palette.muted }]}>
                  Google Görseller sekmesinden anında arayıp beğendiğiniz görsele dokunarak
                  seçebilirsiniz.
                </Text>
                <TouchableOpacity
                  onPress={() => setTab('google')}
                  style={[styles.switchGoogleBtn, { backgroundColor: palette.violet }]}
                >
                  <Globe size={16} color="#FFFFFF" />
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
                        { backgroundColor: palette.surface, borderColor: palette.border },
                      ]}
                    >
                      <BookCoverImage
                        uri={item.uri}
                        title={item.label || bookTitle}
                        style={styles.gridCover}
                        compact
                      />
                      <Text style={[styles.gridLabel, { color: palette.text }]} numberOfLines={1}>
                        {item.label || bookTitle}
                      </Text>
                      <Text style={[styles.gridSource, { color: palette.muted }]} numberOfLines={1}>
                        {item.source}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={() => setTab('google')}
                  style={[
                    styles.moreInGoogleBtn,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Globe size={16} color={palette.violet} />
                  <Text style={[styles.moreInGoogleText, { color: palette.text }]}>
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
                { backgroundColor: palette.surfaceSubtle, borderBottomColor: palette.border },
              ]}
            >
              <Text style={[styles.webHintText, { color: palette.muted }]}>
                Beğendiğiniz görsele dokunun, altta çıkan butonla doğrudan kapak yapın.
              </Text>
              {webLoading ? (
                <ActivityIndicator size="small" color={palette.violet} />
              ) : (
                <TouchableOpacity onPress={() => webViewRef.current?.reload()}>
                  <RefreshCw size={15} color={palette.muted} />
                </TouchableOpacity>
              )}
            </View>

            {Platform.OS === 'web' ? (
              <View style={styles.centerState}>
                <Text style={[styles.stateText, { color: palette.muted }]}>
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
                  { backgroundColor: palette.surface, borderTopColor: palette.border },
                ]}
              >
                <Image
                  source={{ uri: pickedWebCover.preview }}
                  style={[styles.pickedThumb, { backgroundColor: palette.surfaceSubtle }]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickedTitle, { color: palette.text }]}>Görsel Seçildi</Text>
                  <Text style={[styles.pickedSub, { color: palette.muted }]} numberOfLines={1}>
                    Kitap kapağı olarak kaydedilsin mi?
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setPickedWebCover(null)}
                  style={[styles.pickedCancel, { backgroundColor: palette.surfaceSubtle }]}
                >
                  <X size={16} color={palette.muted} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    onSelectCover(pickedWebCover.url);
                    onClose();
                  }}
                  style={[styles.pickedConfirm, { backgroundColor: palette.emerald }]}
                >
                  <Check size={16} color="#FFFFFF" />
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
    gap: 10,
  },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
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
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '600' },
  searchGoBtn: {
    paddingHorizontal: 15,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchGoText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  tabRowWrap: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  segmentText: { fontSize: 12, fontWeight: '700' },
  gridScroll: { padding: 16, paddingBottom: 32, gap: 14 },
  centerState: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateText: { fontSize: 13, fontWeight: '600' },
  emptyBox: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', lineHeight: 18 },
  switchGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 13,
    marginTop: 6,
  },
  switchGoogleText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '31.3%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 6,
    gap: 5,
  },
  gridCover: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 10,
  },
  gridLabel: { fontSize: 11, fontWeight: '700' },
  gridSource: { fontSize: 9.5, fontWeight: '600' },
  moreInGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  moreInGoogleText: { fontSize: 12.5, fontWeight: '700' },
  webHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 10,
  },
  webHintText: { flex: 1, fontSize: 11.5, fontWeight: '600' },
  pickedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  pickedThumb: {
    width: 44,
    height: 60,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  pickedTitle: { fontSize: 13.5, fontWeight: '800' },
  pickedSub: { fontSize: 11.5, fontWeight: '500' },
  pickedCancel: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickedConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 12,
  },
  pickedConfirmText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
