import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BookOpen,
  Bot,
  Check,
  ChevronRight,
  Library,
  Plus,
  Send,
  ShoppingCart,
  Sparkles,
} from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import {
  addBook,
  addShoppingList,
  addShoppingListItemsToList,
  onShoppingListsUpdate,
} from '../lib/dataService';
import type { ShoppingList } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Badge,
  Card,
  Chip,
  IconTile,
  ScreenHeader,
  SegmentedControl,
} from '../components/ui';

type AssistantMode = 'shopping' | 'books';

interface ParsedShoppingItem {
  name: string;
  quantity?: string;
  category: string;
}

interface BookResult {
  title: string;
  author?: string;
  pageCount?: number;
  image?: string;
  isForChildren?: boolean;
  saved?: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  items?: ParsedShoppingItem[];
  books?: BookResult[];
  saved?: boolean;
}

const CATEGORY_KEYWORDS: { category: string; words: string[] }[] = [
  { category: 'Meyve ve Sebze', words: ['domates', 'salatalık', 'salatalik', 'patates', 'soğan', 'sogan', 'sarımsak', 'elma', 'muz', 'portakal', 'mandalina', 'limon', 'biber', 'patlıcan', 'kabak', 'marul', 'ıspanak', 'ıspanak', 'üzüm', 'çilek', 'avokado', 'mantar', 'havuç', 'brokoli', 'karnabahar', 'kabak', 'maydanoz', 'dereotu', 'nane', 'roka', 'kivi', 'armut', 'şeftali', 'kayısı', 'nar', 'incir', 'karpuz', 'kavun'] },
  { category: 'Süt Ürünleri', words: ['süt', 'sut', 'peynir', 'yoğurt', 'yogurt', 'ayran', 'tereyağı', 'tereyagi', 'krem peynir', 'labne', 'kaymak', 'yumurta', 'krema'] },
  { category: 'Et ve Tavuk Ürünleri', words: ['tavuk', 'et', 'kıyma', 'kiyma', 'biftek', 'antrikot', 'hindi', 'balık', 'balik', 'somon', 'levrek', 'ton balığı', 'sucuk', 'salam', 'sosis', 'pastırma', 'köfte'] },
  { category: 'Unlu Mamüller', words: ['ekmek', 'simit', 'poğaça', 'pogaca', 'börek', 'borek', 'un', 'kek', 'kurabiye', 'bisküvi', 'biskuvi', 'galeta', 'lavaş', 'pide', 'hamur', 'milföy'] },
  { category: 'Temel Gıda', words: ['pirinç', 'pirinc', 'bulgur', 'makarna', 'spagetti', 'şehriye', 'şeker', 'seker', 'tuz', 'yağ', 'yag', 'zeytinyağı', 'zeytinyagi', 'salça', 'salca', 'mercimek', 'nohut', 'fasulye', 'bakla', 'konserve', 'zeytin', 'bal', 'reçel', 'recet', 'baharat', 'karabiber', 'kimyon', 'noodle'] },
  { category: 'Atıştırmalık', words: ['cips', 'çikolata', 'cikolata', 'goefer', 'gofret', 'kraker', 'kuruyemiş', 'fındık', 'fıstık', 'badem', 'ceviz', 'leblebi', 'jelibon', 'şekerleme', 'dondurma'] },
  { category: 'İçecekler', words: ['su', 'meyve suyu', 'kola', 'gazoz', 'soda', 'maden suyu', 'çay', 'cay', 'kahve', 'nescafe', 'limonata', 'ice tea', 'enerji içeceği', 'şalgam'] },
  { category: 'Temizlik Ürünleri', words: ['deterjan', 'çamaşır suyu', 'camasir suyu', 'yumuşatıcı', 'bulaşık', 'bulasik', 'temizleyici', 'toz bezi', 'sünger', 'sunger', 'çöp poşeti', 'cop poseti', 'kireç çözücü', 'cam sil', 'paspas', 'mop', 'eldiven'] },
  { category: 'Kişisel Bakım', words: ['şampuan', 'sampuan', 'saç kremi', 'sac kremi', 'diş macunu', 'dis macunu', 'diş fırçası', 'sabun', 'duş jeli', 'dus jeli', 'krem', 'parfüm', 'deodorant', 'tıraş', 'tiras', 'jilet', 'ıslak mendil', 'ıslak havlu', 'peçete', 'pecete', 'tuvalet kağıdı', 'tuvalet kagidi', 'kağıt havlu', 'kagit havlu', 'kolonya', 'maske'] },
  { category: 'Bebek Ürünleri', words: ['bebek bezi', 'bez', 'biberon', 'emzik', 'bebek maması', 'bebek mamasi', 'bebek şampuanı', 'pişik kremi', 'mama'] },
  { category: 'Dondurulmuş Gıdalar', words: ['dondurma', 'donmuş', 'donmus', 'milföy hamuru', 'donuk', 'pizza'] },
];

const SHOPPING_EXAMPLES = [
  '2 ekmek, 1 kg peynir, 10 yumurta, zeytin',
  'Akşam yemeği için 1 kg tavuk, 2 su, salata malzemesi',
  'Banyo için şampuan, diş macunu, tuvalet kağıdı',
];

const BOOK_EXAMPLES = ['Küçük Prens', 'Şeker Portakalı', 'Simyacı', 'Suç ve Ceza'];

function detectCategory(name: string): string {
  const lower = name.toLocaleLowerCase('tr-TR');
  for (const group of CATEGORY_KEYWORDS) {
    if (group.words.some((w) => lower.includes(w))) return group.category;
  }
  return 'Diğer';
}

function parseShoppingText(input: string): ParsedShoppingItem[] {
  const chunks = input
    .split(/[,;\n]+|\s+ve\s+/i)
    .map((s) => s.trim().replace(/^[-•*\d.)\s]+/, '').trim())
    .filter(Boolean);

  const items: ParsedShoppingItem[] = [];
  const quantityRegex =
    /^(\d+(?:[.,]\d+)?|\d+\s*\/\s*\d+|yarım|yarim|çeyrek|ceyrek)\s*((?:kg|kilo|gr|g|lt|l|litre|ml|adet|paket|kutu|şişe|sise|kavanoz|demet|bağ|bag|düzine|duzine)\b)?\s*(.*)$/i;

  for (const chunk of chunks) {
    let quantity: string | undefined;
    let name = chunk;
    const match = chunk.match(quantityRegex);
    if (match) {
      const q = match[1];
      const unit = match[2] || '';
      const rest = (match[3] || '').trim();
      if (rest.length >= 2) {
        quantity = `${q}${unit ? ' ' + unit : ''}`.trim();
        name = rest;
      }
    }
    // "bir kilo ..." / "iki ekmek" gibi yaygın ifadeler
    const wordNumbers: Record<string, string> = { bir: '1', iki: '2', üç: '3', uc: '3', dört: '4', dort: '4', beş: '5', bes: '5', altı: '6', alti: '6', yedi: '7', sekiz: '8', dokuz: '9', on: '10' };
    const firstWord = name.split(/\s+/)[0]?.toLocaleLowerCase('tr-TR');
    if (!quantity && firstWord && wordNumbers[firstWord]) {
      const parts = name.split(/\s+/);
      const unitLike = ['kilo', 'kg', 'litre', 'lt', 'adet', 'paket', 'şişe', 'kutu', 'demet'].includes(
        (parts[1] || '').toLocaleLowerCase('tr-TR')
      );
      quantity = wordNumbers[firstWord] + (unitLike ? ` ${parts[1]}` : '');
      name = parts.slice(unitLike ? 2 : 1).join(' ').trim();
    }

    name = name.replace(/\s+/g, ' ').trim();
    if (name.length < 2) continue;
    const cleanName = name.charAt(0).toLocaleUpperCase('tr-TR') + name.slice(1);
    items.push({
      name: cleanName,
      quantity,
      category: detectCategory(name),
    });
  }
  return items;
}

export default function AiAssistantScreen() {
  const { familyId, user } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [mode, setMode] = useState<AssistantMode>('shopping');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Merhaba! Ben Aile Asistanı. Alışveriş isteklerinizi kategorili listeye çevirebilir, kitap arayabilir ve bulduklarımı kütüphanenize ekleyebilirim.',
    },
  ]);
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    if (!familyId) return;
    let unsub: any = () => {};
    try {
      unsub = onShoppingListsUpdate((data) => setLists(data || []), familyId);
    } catch {}
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [familyId]);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [messages, loading]);

  const switchMode = (next: AssistantMode) => {
    setMode(next);
    setMessages([
      {
        role: 'assistant',
        text:
          next === 'shopping'
            ? 'Alışveriş listenizi doğal dille yazın; ürün adı, miktar ve kategorileri otomatik ayırayım.'
            : 'Kitap adı, yazar veya ISBN yazın; Open Library üzerinden arayıp kütüphanenize eklemenize yardımcı olayım.',
      },
    ]);
  };

  const handleSend = async (override?: string) => {
    const q = (override ?? prompt).trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setPrompt('');
    setLoading(true);

    try {
      if (mode === 'shopping') {
        const items = parseShoppingText(q);
        if (items.length === 0) {
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: 'Ürün ayırt edemedim. Örnek: "2 ekmek, 1 kg peynir, 10 yumurta" şeklinde yazabilirsiniz.',
            },
          ]);
        } else {
          const categories = Array.from(new Set(items.map((i) => i.category)));
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: `${items.length} ürün buldum (${categories.join(', ')}). Uygun görünüyorsa doğrudan alışveriş listesine ekleyebilirsiniz.`,
              items,
            },
          ]);
        }
      } else {
        const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=6&fields=title,author_name,number_of_pages_median,cover_i,subject`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Open Library hatası (${res.status})`);
        const json = await res.json();
        const docs: any[] = Array.isArray(json?.docs) ? json.docs : [];
        if (docs.length === 0) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: `"${q}" için kitap bulamadım. Farklı bir kitap adı veya yazar deneyin.` },
          ]);
        } else {
          const books: BookResult[] = docs.slice(0, 5).map((d) => ({
            title: String(d.title || 'Bilinmeyen Kitap'),
            author: Array.isArray(d.author_name) ? d.author_name[0] : undefined,
            pageCount: typeof d.number_of_pages_median === 'number' ? d.number_of_pages_median : undefined,
            image: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : undefined,
            isForChildren: Array.isArray(d.subject)
              ? d.subject.some((s: string) => /children|juvenile|çocuk/i.test(s))
              : false,
          }));
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: `${books.length} kitap buldum. Beğendiğinizi tek dokunuşla kütüphaneye ekleyebilirsiniz.`,
              books,
            },
          ]);
        }
      }
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `İstek işlenirken bir sorun oluştu: ${e?.message || 'İnternet bağlantınızı kontrol edin.'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveShopping = async (msgIndex: number, items: ParsedShoppingItem[]) => {
    if (!familyId || savingIndex !== null) return;
    try {
      setSavingIndex(msgIndex);
      let listId = lists[0]?.id;
      let listName = lists[0]?.name;
      if (!listId) {
        const ref = await addShoppingList('Alışveriş Listem', '🛒');
        listId = ref.id;
        listName = 'Alışveriş Listem';
      }
      await addShoppingListItemsToList(
        listId,
        items.map((it) => ({
          name: it.name,
          quantity: it.quantity,
          category: it.category,
        }))
      );
      setMessages((prev) => prev.map((m, i) => (i === msgIndex ? { ...m, saved: true } : m)));
      notify('Listeye eklendi', `${items.length} ürün "${listName}" listesine eklendi.`);
    } catch (e: any) {
      notify('Hata', e?.message || 'Ürünler listeye eklenemedi.');
    } finally {
      setSavingIndex(null);
    }
  };

  const handleAddBook = async (msgIndex: number, book: BookResult) => {
    if (book.saved) return;
    try {
      await addBook({
        title: book.title,
        author: book.author,
        pageCount: book.pageCount,
        description: '',
        image: book.image || 'https://placehold.co/300x450.png',
        tags: [],
        type: 'Kitap',
        rating: 0,
        isForChildren: book.isForChildren ?? false,
      });
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIndex
            ? { ...m, books: m.books?.map((b) => (b.title === book.title ? { ...b, saved: true } : b)) }
            : m
        )
      );
      notify('Kütüphaneye eklendi', `"${book.title}" kitaplığınıza kaydedildi.`);
    } catch (e: any) {
      notify('Hata', e?.message || 'Kitap kütüphaneye eklenemedi.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader
        title="Yapay Zeka Asistanı"
        subtitle={mode === 'shopping' ? 'Akıllı alışveriş listesi ayrıştırıcı' : 'Open Library kitap arama'}
        icon={<Bot size={19} color="#fff" />}
        iconColors={['#8b5cf6', '#6d28d9']}
      />

      <View style={{ paddingHorizontal: 18, paddingBottom: 10 }}>
        <SegmentedControl<AssistantMode>
          value={mode}
          onChange={switchMode}
          options={[
            { key: 'shopping', label: 'Alışveriş Listesi' },
            { key: 'books', label: 'Kitap Ara' },
          ]}
        />
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Örnek komutlar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
          {(mode === 'shopping' ? SHOPPING_EXAMPLES : BOOK_EXAMPLES).map((ex) => (
            <Chip
              key={ex}
              label={ex.length > 34 ? `${ex.slice(0, 32)}…` : ex}
              color="#8b5cf6"
              onPress={() => setPrompt(ex)}
            />
          ))}
        </ScrollView>

        {messages.map((m, i) => (
          <View key={i} style={{ marginBottom: 14 }}>
            {m.role === 'user' ? (
              <View style={{ alignSelf: 'flex-end', maxWidth: '86%' }}>
                <LinearBubble>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff', lineHeight: 20 }}>{m.text}</Text>
                </LinearBubble>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <IconTile colors={['#8b5cf6', '#6d28d9']} size={30} radius={10} style={{ marginTop: 2 }}>
                  <Sparkles size={14} color="#fff" />
                </IconTile>
                <View style={{ flex: 1, marginLeft: 9 }}>
                  <Card padded={false} style={{ padding: 13 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: theme.textSecondary, lineHeight: 20 }}>
                      {m.text}
                    </Text>

                    {m.items && m.items.length > 0 ? (
                      <View style={{ marginTop: 12, gap: 8 }}>
                        {m.items.map((item, idx) => (
                          <View
                            key={`${item.name}-${idx}`}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              backgroundColor: theme.cardSubtle,
                              borderRadius: 13,
                              paddingHorizontal: 10,
                              paddingVertical: 8,
                            }}
                          >
                            <ShoppingCart size={15} color={colors.primary} />
                            <View style={{ flex: 1, marginLeft: 8 }}>
                              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.textPrimary }}>
                                {item.quantity ? `${item.quantity} ` : ''}
                                {item.name}
                              </Text>
                              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>
                                {item.category}
                              </Text>
                            </View>
                          </View>
                        ))}
                        {m.saved ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                            <Check size={15} color="#10b981" />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#10b981' }}>
                              Alışveriş listesine eklendi
                            </Text>
                          </View>
                        ) : (
                          <AppButton
                            title="Alışveriş Listesine Ekle"
                            icon={<Plus size={17} color="#fff" />}
                            size="sm"
                            loading={savingIndex === i}
                            loadingTitle="Ekleniyor..."
                            onPress={() => handleSaveShopping(i, m.items!)}
                            style={{ marginTop: 4 }}
                          />
                        )}
                      </View>
                    ) : null}

                    {m.books && m.books.length > 0 ? (
                      <View style={{ marginTop: 12, gap: 9 }}>
                        {m.books.map((book, idx) => (
                          <View
                            key={`${book.title}-${idx}`}
                            style={{
                              backgroundColor: theme.cardSubtle,
                              borderRadius: 14,
                              padding: 11,
                            }}
                          >
                            <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary }}>
                              {book.title}
                            </Text>
                            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textSecondary, marginTop: 2 }}>
                              {book.author || 'Yazar bilgisi yok'}
                              {book.pageCount ? ` • ${book.pageCount} sayfa` : ''}
                            </Text>
                            <TouchableOpacity
                              onPress={() => handleAddBook(i, book)}
                              disabled={!!book.saved}
                              activeOpacity={0.75}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                alignSelf: 'flex-start',
                                gap: 5,
                                marginTop: 8,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 10,
                                backgroundColor: book.saved
                                  ? 'rgba(16,185,129,0.12)'
                                  : isDark
                                    ? 'rgba(139,92,246,0.2)'
                                    : 'rgba(139,92,246,0.1)',
                              }}
                            >
                              {book.saved ? (
                                <Check size={13} color="#10b981" />
                              ) : (
                                <Library size={13} color="#8b5cf6" />
                              )}
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '800',
                                  color: book.saved ? '#10b981' : '#8b5cf6',
                                }}
                              >
                                {book.saved ? 'Kütüphanede' : 'Kütüphaneye Ekle'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </Card>
                </View>
              </View>
            )}
          </View>
        ))}

        {loading ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 39 }}>
            <Card padded={false} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9 }}>
              <ActivityIndicator size="small" color="#8b5cf6" />
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                {mode === 'books' ? 'Kitaplar aranıyor...' : 'Liste hazırlanıyor...'}
              </Text>
            </Card>
          </View>
        ) : null}
      </ScrollView>

      {/* Giriş alanı */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: Math.max(insets.bottom, 10) + 6,
          backgroundColor: theme.card,
          borderTopWidth: 1,
          borderTopColor: theme.cardBorder,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            backgroundColor: theme.inputBg,
            borderWidth: 1,
            borderColor: theme.inputBorder,
            borderRadius: 22,
            paddingLeft: 14,
            paddingRight: 5,
            paddingVertical: 5,
          }}
        >
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder={mode === 'shopping' ? 'Ürünleri yazın: 2 ekmek, 1 kg peynir...' : 'Kitap adı veya yazar yazın...'}
            placeholderTextColor={theme.textMuted}
            multiline
            style={{
              flex: 1,
              maxHeight: 110,
              fontSize: 14.5,
              fontWeight: '600',
              color: theme.textPrimary,
              paddingVertical: 9,
              paddingRight: 8,
            }}
            onSubmitEditing={() => handleSend()}
          />
          <TouchableOpacity
            onPress={() => handleSend()}
            disabled={!prompt.trim() || loading}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Mesaj gönder"
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: prompt.trim() && !loading ? '#8b5cf6' : theme.cardSubtle,
            }}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Send size={17} color={prompt.trim() ? '#fff' : theme.textMuted} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function LinearBubble({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: '#8b5cf6',
        borderRadius: 18,
        borderBottomRightRadius: 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
      }}
    >
      {children}
    </View>
  );
}
