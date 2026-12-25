"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ShoppingCart,
  BookOpen,
  ArrowLeft,
  Check,
  Plus,
  Search,
  Wand2,
  Trash2,
} from "lucide-react";

import {
  onShoppingListsUpdate,
  addShoppingList,
  addShoppingListItemsToList,
  addBook,
} from "@/lib/dataService";
import type { ShoppingList } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const CATEGORY_KEYWORDS: { category: string; keywords: string[] }[] = [
  { category: "Meyve & Sebze", keywords: ["elma", "muz", "domates", "salatalık", "biber", "patates", "soğan", "limon", "marul", "maydanoz", "çilek", "portakal"] },
  { category: "Süt & Kahvaltılık", keywords: ["süt", "yoğurt", "peynir", "tereyağı", "yumurta", "zeytin", "bal", "reçel", "kaymak", "kefir"] },
  { category: "Et & Tavuk", keywords: ["tavuk", "kıyma", "et", "balık", "sucuk", "köfte", "pastırma"] },
  { category: "Fırın & Ekmek", keywords: ["ekmek", "simit", "poğaça", "börek", "lavaş", "un", "maya"] },
  { category: "Temel Gıda", keywords: ["pirinç", "makarna", "bulgur", "mercimek", "nohut", "yağ", "zeytinyağı", "şeker", "tuz", "salça"] },
  { category: "İçecek", keywords: ["su", "çay", "kahve", "meyve suyu", "ayran", "soda", "maden suyu"] },
  { category: "Temizlik & Kişisel Bakım", keywords: ["deterjan", "sabun", "şampuan", "diş macunu", "kağıt havlu", "tuvalet kağıdı", "çamaşır", "bulaşık", "peçete"] },
];

interface ParsedShoppingItem {
  id: string;
  name: string;
  quantity?: string;
  category: string;
}

interface BookSearchResult {
  key: string;
  title: string;
  author: string;
  coverUrl: string;
  pageCount: number;
  firstPublishYear?: number;
}

function detectCategory(name: string): string {
  const lower = name.toLowerCase();
  for (const group of CATEGORY_KEYWORDS) {
    if (group.keywords.some((kw) => lower.includes(kw))) {
      return group.category;
    }
  }
  return "Genel";
}

function parseTurkishShoppingText(raw: string): ParsedShoppingItem[] {
  const parts = raw
    .split(/[\n,;]+|\s+ve\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  return parts.map((chunk, idx) => {
    const qtyMatch = chunk.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|gr|g|lt|l|adet|paket|kutu|şişe|tane|demet)?)\s+(.+)$/i);
    const quantity = qtyMatch ? qtyMatch[1].trim() : undefined;
    const rawName = qtyMatch ? qtyMatch[2].trim() : chunk;
    const capitalized = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    return {
      id: `${Date.now()}_${idx}`,
      name: capitalized,
      quantity,
      category: detectCategory(rawName),
    };
  });
}

export default function AiAssistantPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = React.useState<"shopping" | "books">("shopping");
  const [lists, setLists] = React.useState<ShoppingList[]>([]);
  const [selectedListId, setSelectedListId] = React.useState<string>("");

  // Shopping AI state
  const [promptText, setPromptText] = React.useState("");
  const [parsedItems, setParsedItems] = React.useState<ParsedShoppingItem[]>([]);
  const [addingItems, setAddingItems] = React.useState(false);

  // Book search state
  const [bookQuery, setBookQuery] = React.useState("");
  const [bookResults, setBookResults] = React.useState<BookSearchResult[]>([]);
  const [searchingBooks, setSearchingBooks] = React.useState(false);
  const [addedKeys, setAddedKeys] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    const unsub = onShoppingListsUpdate((next) => {
      setLists(next);
      setSelectedListId((prev) => prev || next[0]?.id || "");
    });
    return () => unsub();
  }, []);

  const handleAnalyzeShopping = () => {
    if (!promptText.trim()) return;
    const items = parseTurkishShoppingText(promptText);
    setParsedItems(items);
  };

  const handleAddAllToShopping = async () => {
    if (parsedItems.length === 0 || addingItems) return;
    setAddingItems(true);
    try {
      let targetId = selectedListId;
      if (!targetId) {
        const ref = await addShoppingList("Market Listesi", "🛒", "ocean");
        targetId = ref.id;
        setSelectedListId(targetId);
      }
      await addShoppingListItemsToList(
        targetId,
        parsedItems.map((i) => ({
          name: i.name,
          category: i.category,
          ...(i.quantity ? { quantity: i.quantity } : {}),
        }))
      );
      toast({
        title: `${parsedItems.length} ürün listeye eklendi!`,
        description: "Alışveriş sayfasında görüntüleyebilirsin.",
      });
      setParsedItems([]);
      setPromptText("");
    } catch {
      toast({ title: "Eklenemedi", variant: "destructive" });
    } finally {
      setAddingItems(false);
    }
  };

  const handleSearchBooks = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!bookQuery.trim() || searchingBooks) return;
    setSearchingBooks(true);
    try {
      const res = await fetch(
        `https://openlibrary.org/search.json?q=${encodeURIComponent(bookQuery.trim())}&limit=12`
      );
      const json = await res.json();
      const mapped: BookSearchResult[] = (json.docs || []).map((doc: any) => ({
        key: doc.key || `${doc.title}_${Math.random()}`,
        title: doc.title || "İsimsiz Kitap",
        author: Array.isArray(doc.author_name) ? doc.author_name[0] : "Bilinmeyen Yazar",
        coverUrl: doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : "",
        pageCount: doc.number_of_pages_median || 200,
        firstPublishYear: doc.first_publish_year,
      }));
      setBookResults(mapped);
    } catch {
      toast({ title: "Arama başarısız", description: "Open Library bağlantısı kurulamadı.", variant: "destructive" });
    } finally {
      setSearchingBooks(false);
    }
  };

  const handleAddBookToLibrary = async (b: BookSearchResult) => {
    try {
      await addBook({
        title: b.title,
        author: b.author,
        image:
          b.coverUrl ||
          "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&q=80",
        type: "Kitap",
        tags: ["Önerilen"],
        rating: 4,
        description: b.firstPublishYear
          ? `${b.firstPublishYear} yılında yayımlandı.`
          : "Akıllı asistan ile kütüphaneye eklendi.",
        pageCount: b.pageCount,
      });
      setAddedKeys((prev) => ({ ...prev, [b.key]: true }));
      toast({ title: `"${b.title}" kütüphaneye eklendi!` });
    } catch {
      toast({ title: "Kitap eklenemedi", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* AURORA AI HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#26124d] to-[#4c1d95] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-fuchsia-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative space-y-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            <SidebarTrigger className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 h-8 px-3 text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Geri
            </Button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-300/30 bg-fuchsia-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-fuchsia-200">
              <Sparkles className="w-3.5 h-3.5" /> Akıllı Aile Asistanı
            </span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Akıllı Asistan</h1>
            <p className="text-sm text-fuchsia-100/80 font-medium mt-1">
              Doğal dille alışveriş listesi ayrıştır veya milyonlarca kitap arasından tek tıkla kütüphanene ekle
            </p>
          </div>

          {/* MODE SWITCHER */}
          <div className="inline-flex p-1 rounded-2xl bg-white/10 border border-white/15 backdrop-blur">
            <button
              onClick={() => setMode("shopping")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all",
                mode === "shopping" ? "bg-white text-slate-950 shadow-md" : "text-white/80 hover:text-white"
              )}
            >
              <ShoppingCart className="w-4 h-4" /> Alışveriş Ayrıştırıcı
            </button>
            <button
              onClick={() => setMode("books")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all",
                mode === "books" ? "bg-white text-slate-950 shadow-md" : "text-white/80 hover:text-white"
              )}
            >
              <BookOpen className="w-4 h-4" /> Kitap Bul & Ekle
            </button>
          </div>
        </div>
      </section>

      {mode === "shopping" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black">Mesaj veya Liste Metni Yaz</h2>
              <button
                type="button"
                onClick={() =>
                  setPromptText("2 litre süt, 1 kg domates, 3 adet ekmek, peynir, bulaşık deterjanı ve çay")
                }
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Örnek Doldur
              </button>
            </div>

            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={5}
              placeholder="Örn: 2 lt süt, 1 kg domates, tam buğday ekmeği, yumurta ve kahve..."
              className="w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 p-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            {lists.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase text-slate-500">Hedef Liste</label>
                <div className="flex flex-wrap gap-2">
                  {lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedListId(l.id)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold border",
                        selectedListId === l.id
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10"
                      )}
                    >
                      {l.icon} {l.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button
              onClick={handleAnalyzeShopping}
              disabled={!promptText.trim()}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white font-black"
            >
              <Wand2 className="w-4 h-4 mr-1.5" /> Ürünleri Akıllıca Ayır
            </Button>
          </div>

          <div className="lg:col-span-6 rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black">Tespit Edilen Ürünler ({parsedItems.length})</h2>
              {parsedItems.length > 0 && (
                <Button
                  size="sm"
                  onClick={handleAddAllToShopping}
                  disabled={addingItems}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black"
                >
                  <Plus className="w-4 h-4 mr-1" /> {addingItems ? "Ekleniyor..." : "Tümünü Listeye Ekle"}
                </Button>
              )}
            </div>

            {parsedItems.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Soldaki alana almak istediklerini yazıp "Ürünleri Akıllıca Ayır" butonuna tıkla.
              </div>
            ) : (
              <div className="space-y-2">
                {parsedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/80 dark:bg-white/5"
                  >
                    <div>
                      <p className="font-black text-sm text-slate-900 dark:text-white">
                        {item.quantity ? `${item.quantity} ` : ""}
                        {item.name}
                      </p>
                      <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        {item.category}
                      </span>
                    </div>
                    <button
                      onClick={() => setParsedItems((prev) => prev.filter((x) => x.id !== item.id))}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={handleSearchBooks}
            className="flex flex-col sm:flex-row gap-2.5 rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 shadow-sm"
          >
            <Input
              value={bookQuery}
              onChange={(e) => setBookQuery(e.target.value)}
              placeholder="Kitap adı veya yazar ara (Örn: Küçük Prens, Sabahattin Ali)..."
              className="rounded-xl h-11 font-semibold flex-1"
            />
            <Button
              type="submit"
              disabled={searchingBooks || !bookQuery.trim()}
              className="h-11 px-6 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-black"
            >
              <Search className="w-4 h-4 mr-1.5" /> {searchingBooks ? "Aranıyor..." : "Kitap Ara"}
            </Button>
          </form>

          {bookResults.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {bookResults.map((b) => {
                const isAdded = addedKeys[b.key];
                return (
                  <div
                    key={b.key}
                    className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 flex gap-3.5 shadow-sm"
                  >
                    <div className="w-16 h-24 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                      {b.coverUrl ? (
                        <img src={b.coverUrl} alt={b.title} className="w-full h-full object-cover" />
                      ) : (
                        <BookOpen className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <h3 className="font-black text-sm text-slate-900 dark:text-white line-clamp-2">{b.title}</h3>
                        <p className="text-xs font-semibold text-slate-500 truncate mt-0.5">{b.author}</p>
                        <p className="text-[11px] text-slate-400 mt-1">~{b.pageCount} sayfa</p>
                      </div>
                      <Button
                        size="sm"
                        disabled={isAdded}
                        onClick={() => handleAddBookToLibrary(b)}
                        className={cn(
                          "w-full rounded-xl font-black mt-2 h-8 text-xs",
                          isAdded
                            ? "bg-emerald-500 text-white"
                            : "bg-indigo-600 hover:bg-indigo-700 text-white"
                        )}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5 mr-1" /> Eklendi
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 mr-1" /> Kütüphaneye Ekle
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
