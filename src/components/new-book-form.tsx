"use client";

import * as React from "react";
import { useMemo, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import {
  BookOpen, Check, Edit3, ExternalLink, Globe, ImagePlus, Link as LinkIcon,
  Loader2, Minus, Plus, Search, Sparkles, Trash2, UploadCloud, User, X, Layers
} from "lucide-react";

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { addLibraryCategory, renameLibraryCategory, deleteLibraryCategory } from "@/lib/dataService";
import { BookCoverImage, normalizeBookCoverUri } from "@/components/book-cover-image";
import { cn } from "@/lib/utils";
export { normalizeBookCoverUri };

export const bookFormSchema = z.object({
  title: z.string().min(2, "Kitap adı en az 2 karakter olmalıdır."),
  author: z.string().optional(),
  pageCount: z.preprocess(
    (val) => (val === "" || val === null ? undefined : val),
    z.coerce.number().min(1, "Sayfa sayısı pozitif bir sayı olmalı.").optional()
  ),
  isForChildren: z.boolean().default(false),
  image: z.string().optional(),
  tags: z.array(z.string()).optional(),
  description: z.string().optional(),
  rating: z.number().optional(),
  addToMemberLibrary: z.boolean().optional(),
});
export type BookFormData = z.infer<typeof bookFormSchema>;

interface BookSearchResult {
  id: string;
  title: string;
  author: string;
  pageCount?: number;
  description: string;
  image: string;
  rawCategories: string[];
}

function mapRawCategoriesToShelves(rawCats: string[], available: string[]) {
  const matched: string[] = [];
  const joined = rawCats.join(" ").toLowerCase();
  const suggestsChildren = /juvenile|children|kids|çocuk/.test(joined);
  available.forEach((cat) => {
    if (joined.includes(cat.toLowerCase()) && !matched.includes(cat)) {
      matched.push(cat);
    }
  });
  return { matched, suggestsChildren };
}

export function CoverSearchModal({
  open,
  onOpenChange,
  initialQuery,
  onSelectCover,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialQuery: string;
  onSelectCover: (url: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<{ id: string; uri: string; source: string; label: string }[]>([]);
  const [manualUrl, setManualUrl] = useState("");

  React.useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setManualUrl("");
      if (initialQuery.trim()) {
        runCoverSearch(initialQuery.trim());
      } else {
        setCandidates([]);
      }
    }
  }, [open, initialQuery]);

  const runCoverSearch = async (term: string) => {
    if (!term.trim()) return;
    setSearching(true);
    const list: { id: string; uri: string; source: string; label: string }[] = [];
    const seen = new Set<string>();
    try {
      try {
        const gbRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(term)}&maxResults=8`);
        if (gbRes.ok) {
          const gbData = await gbRes.json();
          (gbData?.items || []).forEach((item: any, i: number) => {
            const info = item?.volumeInfo || {};
            const norm = normalizeBookCoverUri(info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail) || "";
            if (norm && !seen.has(norm)) {
              seen.add(norm);
              list.push({ id: `gb_${i}`, uri: norm, source: "Google Books", label: info.title || "" });
            }
          });
        }
      } catch {}
      try {
        const olRes = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(term)}&limit=8&fields=title,cover_i`);
        if (olRes.ok) {
          const olData = await olRes.json();
          (olData?.docs || []).forEach((doc: any, i: number) => {
            if (doc?.cover_i) {
              const uri = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
              if (!seen.has(uri)) {
                seen.add(uri);
                list.push({ id: `ol_${i}`, uri, source: "Open Library", label: doc.title || "" });
              }
            }
          });
        }
      } catch {}
      setCandidates(list);
    } finally {
      setSearching(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl p-6 max-h-[88dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xl font-black flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-600" /> İnternetten Kapak Bul
          </DialogTitle>
          <DialogDescription className="text-xs">
            Google Books ve Open Library kapaklarından seçin veya Google Görsellerden bağlantı yapıştırın.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 mt-1">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), runCoverSearch(query))}
            placeholder="Kitap adı veya yazar..."
            className="h-11 rounded-xl"
          />
          <Button type="button" onClick={() => runCoverSearch(query)} disabled={searching} className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4 mr-1" />} Ara
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent((query || "kitap") + " kitap kapağı")}`, "_blank")}
            className="h-11 px-3 rounded-xl text-xs font-bold shrink-0"
            title="Google Görsellerde Ara"
          >
            <ExternalLink className="w-4 h-4 mr-1" /> Google Görsel
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 min-h-[180px]">
          {searching ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-500 mb-2" />
              <p className="text-xs font-semibold">Kapaklar aranıyor...</p>
            </div>
          ) : candidates.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              Sonuç yok. Farklı bir arama deneyin veya Google Görsellerden resim bağlantısını aşağıya yapıştırın.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { onSelectCover(c.uri); onOpenChange(false); }}
                  className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 p-2 hover:border-emerald-500 hover:shadow-md transition-all bg-slate-50 dark:bg-slate-900"
                >
                  <div className="aspect-[2/3] rounded-xl overflow-hidden bg-slate-200 mb-1.5">
                    <img src={c.uri} alt={c.label} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <p className="text-[10px] font-bold text-slate-700 dark:text-slate-200 line-clamp-1">{c.label}</p>
                  <p className="text-[9px] text-emerald-600 font-semibold">{c.source}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
          <Input
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="Veya görsel URL yapıştır (https://...)"
            className="h-10 rounded-xl text-xs"
          />
          <Button
            type="button"
            disabled={!manualUrl.trim()}
            onClick={() => { onSelectCover(manualUrl.trim()); onOpenChange(false); }}
            className="h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shrink-0"
          >
            Kullan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export const BookForm = ({
  existingTags,
  isEditing = false,
  memberName,
}: {
  existingTags: string[];
  isEditing?: boolean;
  memberName?: string;
}) => {
  const { control, getValues, setValue, watch } = useFormContext<BookFormData>();
  const { toast } = useToast();

  const [quickQuery, setQuickQuery] = useState("");
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineResults, setOnlineResults] = useState<BookSearchResult[]>([]);
  const [autoFilling, setAutoFilling] = useState(false);

  const [isCoverSearchOpen, setIsCoverSearchOpen] = useState(false);
  const [showUrlField, setShowUrlField] = useState(false);

  const [newShelfInput, setNewShelfInput] = useState("");
  const [addingShelf, setAddingShelf] = useState(false);
  const [manageShelves, setManageShelves] = useState(false);
  const [renamingShelf, setRenamingShelf] = useState<string | null>(null);
  const [renameShelfDraft, setRenameShelfDraft] = useState("");
  const [shelfBusyKey, setShelfBusyKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const imageValue = watch("image") || "";
  const titleValue = watch("title") || "";
  const authorValue = watch("author") || "";
  const selectedTags = watch("tags") || [];

  const availableCategories = useMemo(
    () => Array.from(new Set([...existingTags, ...selectedTags].map((c) => c.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "tr")),
    [existingTags, selectedTags]
  );

  const searchOnlineBooks = async () => {
    const term = (quickQuery.trim() || titleValue.trim()).trim();
    if (!term) {
      toast({ title: "Bilgi", description: "Aramak için kitap adı, yazar veya ISBN yazın." });
      return;
    }
    setIsSearchingOnline(true);
    try {
      const encoded = encodeURIComponent(term);
      const combined: BookSearchResult[] = [];
      try {
        const gbRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encoded}&maxResults=5`);
        if (gbRes.ok) {
          const gbData = await gbRes.json();
          (gbData?.items || []).forEach((item: any, i: number) => {
            const info = item?.volumeInfo || {};
            const norm = normalizeBookCoverUri(info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail) || "";
            combined.push({
              id: item.id || `gb_${i}`,
              title: info.title || "",
              author: Array.isArray(info.authors) ? info.authors.join(", ") : "",
              pageCount: info.pageCount ? Number(info.pageCount) : undefined,
              description: info.description || "",
              image: norm,
              rawCategories: Array.isArray(info.categories) ? info.categories : [],
            });
          });
        }
      } catch {}
      if (combined.length < 3) {
        try {
          const olRes = await fetch(`https://openlibrary.org/search.json?q=${encoded}&limit=5&fields=key,title,author_name,number_of_pages_median,cover_i,subject`);
          if (olRes.ok) {
            const olData = await olRes.json();
            (olData?.docs || []).forEach((doc: any, i: number) => {
              combined.push({
                id: doc.key || `ol_${i}`,
                title: doc.title || "",
                author: Array.isArray(doc.author_name) ? doc.author_name.join(", ") : "",
                pageCount: doc.number_of_pages_median ? Number(doc.number_of_pages_median) : undefined,
                description: "",
                image: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : "",
                rawCategories: Array.isArray(doc.subject) ? doc.subject.slice(0, 5) : [],
              });
            });
          }
        } catch {}
      }
      if (combined.length > 0) {
        setOnlineResults(combined.slice(0, 6));
      } else {
        setOnlineResults([]);
        toast({ title: "Sonuç Bulunamadı", description: "Bilgileri elle girebilir veya Kapak Ara ile görsel seçebilirsiniz." });
      }
    } finally {
      setIsSearchingOnline(false);
    }
  };

  const applyOnlineResult = (res: BookSearchResult) => {
    setValue("title", res.title, { shouldValidate: true });
    if (res.author) setValue("author", res.author);
    if (res.pageCount) setValue("pageCount", res.pageCount);
    if (res.description) setValue("description", res.description);
    if (res.image) setValue("image", res.image, { shouldValidate: true });
    const { matched, suggestsChildren } = mapRawCategoriesToShelves(res.rawCategories, availableCategories);
    if (matched.length > 0) {
      setValue("tags", Array.from(new Set([...(getValues("tags") || []), ...matched])));
    }
    if (suggestsChildren) {
      setValue("isForChildren", true);
    }
    setOnlineResults([]);
    toast({ title: "Kitap bilgileri dolduruldu ✨" });
  };

  const handleAutoFillMissing = async () => {
    const cleanTitle = titleValue.trim();
    if (!cleanTitle) {
      toast({ title: "Eksik Bilgi", description: "Önce kitap adını girin." });
      return;
    }
    setAutoFilling(true);
    try {
      const q = encodeURIComponent(`${cleanTitle} ${authorValue}`.trim());
      let filled = false;
      try {
        const gbRes = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=3`);
        if (gbRes.ok) {
          const gbData = await gbRes.json();
          const info = gbData?.items?.[0]?.volumeInfo;
          if (info) {
            if (!getValues("author") && Array.isArray(info.authors) && info.authors.length) {
              setValue("author", info.authors.join(", "));
              filled = true;
            }
            if (!getValues("pageCount") && info.pageCount) {
              setValue("pageCount", Number(info.pageCount));
              filled = true;
            }
            if (!getValues("description") && info.description) {
              setValue("description", info.description);
              filled = true;
            }
            if (!normalizeBookCoverUri(getValues("image"))) {
              const norm = normalizeBookCoverUri(info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail);
              if (norm) {
                setValue("image", norm);
                filled = true;
              }
            }
          }
        }
      } catch {}
      if (!filled) {
        try {
          const olRes = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(cleanTitle)}&limit=3&fields=title,author_name,number_of_pages_median,cover_i`);
          if (olRes.ok) {
            const olData = await olRes.json();
            const doc = olData?.docs?.[0];
            if (doc) {
              if (!getValues("author") && doc.author_name?.length) {
                setValue("author", doc.author_name.join(", "));
                filled = true;
              }
              if (!getValues("pageCount") && doc.number_of_pages_median) {
                setValue("pageCount", Number(doc.number_of_pages_median));
                filled = true;
              }
              if (!normalizeBookCoverUri(getValues("image")) && doc.cover_i) {
                setValue("image", `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`);
                filled = true;
              }
            }
          }
        } catch {}
      }
      toast({
        title: filled ? "Eksik alanlar dolduruldu ✨" : "Bilgi",
        description: filled ? "Yazar, sayfa sayısı, açıklama veya kapak tamamlandı." : "Yeni eksik bilgi bulunamadı.",
      });
    } finally {
      setAutoFilling(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setValue("image", reader.result as string, { shouldValidate: true });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleToggleTag = (tag: string) => {
    const curr = getValues("tags") || [];
    setValue("tags", curr.includes(tag) ? curr.filter((t) => t !== tag) : [...curr, tag], { shouldValidate: true });
  };

  const handleCreateShelfTag = async () => {
    const clean = newShelfInput.trim();
    if (!clean) return;
    setAddingShelf(true);
    try {
      await addLibraryCategory(clean);
      const curr = getValues("tags") || [];
      if (!curr.includes(clean)) {
        setValue("tags", [...curr, clean], { shouldValidate: true });
      }
      setNewShelfInput("");
    } finally {
      setAddingShelf(false);
    }
  };

  const handleRenameShelf = async (oldName: string) => {
    const cleanNew = renameShelfDraft.trim();
    if (!cleanNew || cleanNew === oldName) {
      setRenamingShelf(null);
      return;
    }
    setShelfBusyKey(oldName);
    try {
      await renameLibraryCategory(oldName, cleanNew);
      const curr = getValues("tags") || [];
      if (curr.includes(oldName)) {
        setValue(
          "tags",
          Array.from(new Set(curr.map((t) => (t === oldName ? cleanNew : t)))),
          { shouldValidate: true }
        );
      }
      setRenamingShelf(null);
      toast({ title: "Raf adı güncellendi ✅" });
    } catch {
      toast({ title: "Hata", description: "Raf adı değiştirilemedi.", variant: "destructive" });
    } finally {
      setShelfBusyKey(null);
    }
  };

  const handleDeleteShelf = async (tag: string) => {
    setShelfBusyKey(tag);
    try {
      await deleteLibraryCategory(tag, true);
      const curr = getValues("tags") || [];
      if (curr.includes(tag)) {
        setValue("tags", curr.filter((t) => t !== tag), { shouldValidate: true });
      }
      toast({ title: `"${tag}" rafı silindi` });
    } catch {
      toast({ title: "Hata", description: "Raf silinemedi.", variant: "destructive" });
    } finally {
      setShelfBusyKey(null);
    }
  };

  const stepPage = (delta: number) => {
    const cur = Number(getValues("pageCount")) || 0;
    const next = Math.max(0, cur + delta);
    setValue("pageCount", next > 0 ? next : undefined, { shouldValidate: true });
  };

  const normalizedPreview = normalizeBookCoverUri(imageValue) || (imageValue.startsWith("data:image/") ? imageValue : "");

  return (
    <div className="space-y-5 pb-2">
      {/* 1. Smart Online Search Card */}
      <div className="rounded-3xl p-4 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-500/20 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black tracking-wider uppercase text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> HIZLI KİTAP BUL & OTOMATİK DOLDUR
          </span>
          {(isEditing || titleValue.trim().length > 1) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleAutoFillMissing}
              disabled={autoFilling}
              className="h-7 rounded-xl text-[11px] font-bold border-emerald-300 text-emerald-700 hover:bg-emerald-100"
            >
              {autoFilling ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
              Eksikleri Doldur
            </Button>
          )}
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), searchOnlineBooks())}
              placeholder="Kitap adı, yazar veya ISBN yazıp Ara'ya basın..."
              className="pl-10 h-11 rounded-2xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <Button type="button" onClick={searchOnlineBooks} disabled={isSearchingOnline} className="h-11 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0">
            {isSearchingOnline ? <Loader2 className="w-4 h-4 animate-spin" /> : "Ara"}
          </Button>
        </div>

        {onlineResults.length > 0 && (
          <div className="space-y-2 max-h-60 overflow-y-auto pt-1">
            {onlineResults.map((res) => (
              <button
                key={res.id}
                type="button"
                onClick={() => applyOnlineResult(res)}
                className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500 text-left transition-all"
              >
                <div className="w-10 h-14 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  <BookCoverImage uri={res.image} title={res.title} compact hideFallbackText />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{res.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{res.author || "Yazar bilinmiyor"}{res.pageCount ? ` · ${res.pageCount} sf` : ""}</p>
                </div>
                <Badge className="bg-emerald-100 text-emerald-700 border-0 text-[10px] font-bold">Seç</Badge>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Web Desktop 2-Column Cover Studio + Core Fields */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Left: Cover Studio */}
        <div className="md:col-span-4 rounded-3xl p-4 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-col items-center gap-3">
          <div className="w-32 aspect-[2/3] rounded-2xl overflow-hidden shadow-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center relative">
            <BookCoverImage uri={imageValue} title={titleValue || "Yeni Kitap"} author={authorValue} />
          </div>

          <Input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
          <div className="grid grid-cols-2 gap-1.5 w-full">
            <Button type="button" size="sm" variant="outline" onClick={() => setIsCoverSearchOpen(true)} className="h-9 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-900">
              <Globe className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Kapak Ara
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} className="h-9 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-900">
              <ImagePlus className="w-3.5 h-3.5 mr-1 text-indigo-600" /> Dosya Seç
            </Button>
          </div>
          <div className="flex gap-1.5 w-full">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowUrlField((v) => !v)} className="flex-1 h-8 rounded-xl text-[11px] font-bold text-slate-600">
              <LinkIcon className="w-3 h-3 mr-1" /> Link Yapıştır
            </Button>
            {imageValue && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setValue("image", "")} className="h-8 rounded-xl text-[11px] font-bold text-rose-500">
                Kaldır
              </Button>
            )}
          </div>

          {showUrlField && (
            <FormField
              control={control}
              name="image"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormControl>
                    <Input placeholder="https://..." {...field} value={field.value ?? ""} className="h-9 rounded-xl text-xs bg-white dark:bg-slate-900" />
                  </FormControl>
                </FormItem>
              )}
            />
          )}
        </div>

        {/* Right: Title, Author, Page Count, Description */}
        <div className="md:col-span-8 space-y-4">
          <FormField
            control={control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-black uppercase tracking-wider text-slate-500">Kitap Adı *</FormLabel>
                <FormControl>
                  <Input placeholder="Kitabın adını girin..." className="h-12 rounded-2xl bg-slate-100/80 dark:bg-slate-800 border-transparent text-sm font-bold" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              control={control}
              name="author"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <User className="w-3 h-3" /> Yazar
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="İsteğe bağlı" className="h-12 rounded-2xl bg-slate-100/80 dark:bg-slate-800 border-transparent text-sm font-semibold" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={control}
              name="pageCount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-black uppercase tracking-wider text-slate-500">Sayfa Sayısı</FormLabel>
                  <div className="flex items-center gap-1.5">
                    <Button type="button" variant="outline" size="icon" onClick={() => stepPage(-10)} className="h-12 w-10 rounded-xl shrink-0" title="-10 sayfa">
                      <Minus className="w-4 h-4" />
                    </Button>
                    <FormControl>
                      <Input type="number" placeholder="Örn: 250" className="h-12 rounded-2xl bg-slate-100/80 dark:bg-slate-800 border-transparent text-center font-bold" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <Button type="button" variant="outline" size="icon" onClick={() => stepPage(10)} className="h-12 w-10 rounded-xl shrink-0" title="+10 sayfa">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-black uppercase tracking-wider text-slate-500">Açıklama / Konu</FormLabel>
                <FormControl>
                  <Textarea placeholder="Kitap hakkında kısa özet veya notlar..." className="min-h-[84px] rounded-2xl bg-slate-100/80 dark:bg-slate-800 border-transparent text-sm resize-none" {...field} value={field.value ?? ""} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
      </div>

      {/* 3. Categories / Shelves Picker + Add / Rename / Delete */}
      <div className="rounded-3xl p-4 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-500" /> Kategoriler / Raflar
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400">{selectedTags.length} seçili</span>
            {availableCategories.length > 0 && (
              <button
                type="button"
                onClick={() => { setManageShelves((v) => !v); setRenamingShelf(null); }}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all border",
                  manageShelves
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400"
                )}
              >
                <Edit3 className="w-3 h-3" />
                {manageShelves ? "Bitti" : "Rafları Düzenle / Sil"}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {availableCategories.length === 0 ? (
            <span className="text-xs text-slate-400 italic">Henüz raf oluşturulmamış. Aşağıdan yeni raf ekleyebilirsiniz.</span>
          ) : (
            availableCategories.map((tag) => {
              const active = selectedTags.includes(tag);
              const isBusy = shelfBusyKey === tag;

              if (manageShelves && renamingShelf === tag) {
                return (
                  <div key={tag} className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-indigo-400 rounded-xl px-2 py-1">
                    <input
                      value={renameShelfDraft}
                      onChange={(e) => setRenameShelfDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); handleRenameShelf(tag); }
                        if (e.key === "Escape") setRenamingShelf(null);
                      }}
                      className="w-28 text-xs font-bold bg-transparent outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRenameShelf(tag)}
                      className="p-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                      title="Kaydet"
                    >
                      {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingShelf(null)}
                      className="p-1 rounded-md text-slate-400 hover:text-slate-600"
                      title="İptal"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              }

              if (manageShelves) {
                return (
                  <div
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => { setRenamingShelf(tag); setRenameShelfDraft(tag); }}
                      className="p-1 rounded-md hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-indigo-600"
                      title="Rafı yeniden adlandır"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteShelf(tag)}
                      className="p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-500"
                      title="Rafı sil"
                    >
                      {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                  </div>
                );
              }

              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleToggleTag(tag)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5",
                    active
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400"
                  )}
                >
                  {active && <Check className="w-3 h-3" />}
                  <span>{tag}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex gap-2 pt-1">
          <Input
            value={newShelfInput}
            onChange={(e) => setNewShelfInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleCreateShelfTag())}
            placeholder="Yeni raf ekle (Örn: Tarih, Bilim, Roman)..."
            className="h-10 rounded-xl bg-white dark:bg-slate-900 text-xs"
          />
          <Button type="button" onClick={handleCreateShelfTag} disabled={addingShelf || !newShelfInput.trim()} className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs shrink-0">
            {addingShelf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Raf Ekle"}
          </Button>
        </div>
      </div>

      {/* 4. Switches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField
          control={control}
          name="isForChildren"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 p-4 border border-slate-200/70 dark:border-slate-700/60">
              <div className="space-y-0.5 pr-2">
                <FormLabel className="text-sm font-bold">Çocuk Kitabı</FormLabel>
                <p className="text-[11px] text-slate-500">Çocuklar sekmesinde gösterilir.</p>
              </div>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-indigo-600" />
              </FormControl>
            </FormItem>
          )}
        />

        {memberName && !isEditing && (
          <FormField
            control={control}
            name="addToMemberLibrary"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 p-4 border border-emerald-200/70 dark:border-emerald-500/20">
                <div className="space-y-0.5 pr-2">
                  <FormLabel className="text-sm font-bold text-emerald-800 dark:text-emerald-200">{memberName} Kitaplığına Ekle</FormLabel>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Otomatik "Sıradakiler" listesine alınır.</p>
                </div>
                <FormControl>
                  <Switch checked={!!field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-emerald-600" />
                </FormControl>
              </FormItem>
            )}
          />
        )}
      </div>

      <CoverSearchModal
        open={isCoverSearchOpen}
        onOpenChange={setIsCoverSearchOpen}
        initialQuery={`${titleValue} ${authorValue}`.trim()}
        onSelectCover={(url) => setValue("image", url, { shouldValidate: true })}
      />
    </div>
  );
};
