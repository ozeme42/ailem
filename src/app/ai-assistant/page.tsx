"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Book, Bot, ChevronLeft, Loader2, Send, ShoppingCart, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { generateShoppingListItems } from "@/ai/flows/generate-shopping-list-flow";
import { searchBooks } from "@/ai/flows/search-books-flow";
import { cn } from "@/lib/utils";

type AssistantMode = "shopping" | "books";

export default function AiAssistantPage() {
  const [mode, setMode] = useState<AssistantMode>("shopping");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([
    {
      role: "assistant",
      text: "Merhaba! Ben Aile Yapay Zeka Asistanı. Alışveriş metinlerini kategorili listeye dönüştürebilir veya kütüphane için kitap arayabilirim.",
    },
  ]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = prompt.trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setPrompt("");
    setLoading(true);

    try {
      if (mode === "books") {
        const res = await searchBooks(q);
        if (res.success && res.books?.length) {
          const summary = res.books
            .slice(0, 5)
            .map((b, i) => `${i + 1}. ${b.title}${b.author ? ` — ${b.author}` : ""}${b.pageCount ? ` (${b.pageCount} sf.)` : ""}`)
            .join("\n");
          setMessages((prev) => [...prev, { role: "assistant", text: `Bulunan kitaplar:\n${summary}` }]);
        } else {
          setMessages((prev) => [...prev, { role: "assistant", text: res.error || "Eşleşen kitap bulunamadı." }]);
        }
      } else {
        const res = await generateShoppingListItems(q);
        if (res.items?.length) {
          const summary = res.items
            .map((it) => `• ${it.name}${it.quantity ? ` (${it.quantity})` : ""} [${it.category}]`)
            .join("\n");
          setMessages((prev) => [...prev, { role: "assistant", text: `Hazırlanan alışveriş kalemleri:\n${summary}` }]);
        } else {
          setMessages((prev) => [...prev, { role: "assistant", text: "Ürün çıkarılamadı, daha açık yazmayı deneyin." }]);
        }
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: `İstek işlenirken hata oluştu: ${err?.message || "Bilinmeyen hata"}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </Link>
            <h1 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-violet-500" /> Yapay Zeka Asistanı
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setMode("shopping")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-colors",
                mode === "shopping" ? "bg-sky-500 text-white border-sky-500" : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              )}
            >
              <ShoppingCart className="w-3.5 h-3.5" /> Alışveriş
            </button>
            <button
              onClick={() => setMode("books")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-colors",
                mode === "books" ? "bg-emerald-500 text-white border-emerald-500" : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              )}
            >
              <Book className="w-3.5 h-3.5" /> Kitap Ara
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="hidden lg:block lg:col-span-4 space-y-4 sticky top-24">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-500" /> Örnek Komutlar
            </h2>
            <p className="text-xs text-slate-500">
              {mode === "shopping"
                ? "Yazdığınız metinden otomatik olarak kategorili alışveriş kalemleri çıkarılır."
                : "Kitap adı veya yazar yazarak hızlıca kitap bilgisi arayabilirsiniz."}
            </p>
            <div className="space-y-2 pt-1">
              {(mode === "shopping"
                ? [
                    "Kahvaltı için 2 ekmek, 1 kg peynir, 10 yumurta ve zeytin",
                    "Akşam yemeği için tavuk göğsü, pirinç ve salatalık",
                    "Banyo için şampuan, diş macunu ve kağıt havlu",
                  ]
                : ["Küçük Prens", "Şeker Portakalı", "Simyacı - Paulo Coelho"]
              ).map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="w-full text-left text-xs font-medium p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-violet-50 dark:hover:bg-violet-950/30 border border-slate-200/70 dark:border-slate-700/60 transition-colors"
                >
                  “{sample}”
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col bg-white/60 dark:bg-slate-900/40 rounded-3xl border border-slate-200/80 dark:border-slate-800 min-h-[calc(100dvh-160px)] overflow-hidden">
          <div className="flex-1 p-4 md:p-6 space-y-4 overflow-y-auto">
            {messages.map((m, idx) => (
              <div key={idx} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                {m.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center mr-2 mt-1 shrink-0">
                    <Bot className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  </div>
                )}
                <div
                  className={cn(
                    "px-4 py-3 rounded-2xl max-w-[82%] whitespace-pre-wrap text-sm",
                    m.role === "user"
                      ? "bg-violet-600 text-white rounded-tr-none"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none shadow-sm"
                  )}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-violet-500" /> Düşünüyor...
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-4">
            <div className="flex gap-2">
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={mode === "shopping" ? "Örn: 2 süt, 1 kg domates, bulaşık deterjanı..." : "Örn: Küçük Prens veya Yaşar Kemal..."}
                className="rounded-full h-11"
              />
              <Button type="submit" disabled={loading || !prompt.trim()} className="rounded-full bg-violet-600 hover:bg-violet-700 text-white px-5">
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
