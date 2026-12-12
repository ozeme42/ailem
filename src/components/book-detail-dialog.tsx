"use client";

import * as React from 'react';
import Link from 'next/link';
import {
  BookOpen, Star, Edit, UserPlus, User, Layers,
  Check, Sparkles, Play, Trash2, Users
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import type { Book as BookType, FamilyMember } from '@/lib/data';
import { Button } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from './ui/dropdown-menu';
import { ScrollArea } from './ui/scroll-area';
import { BookCoverImage, getBookCoverPalette, normalizeBookCoverUri } from './book-cover-image';
import { cn } from '@/lib/utils';

interface BookDetailDialogProps {
  book: BookType | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onEdit?: (book: BookType) => void;
  onDelete?: (bookId: string) => void;
  onAddToLibrary?: (bookId: string, memberId: string) => void;
  familyMembers?: FamilyMember[];
}

export function BookDetailDialog({
  book,
  isOpen,
  onOpenChange,
  onEdit,
  onDelete,
  onAddToLibrary,
  familyMembers = []
}: BookDetailDialogProps) {
  if (!book) return null;

  const coverUrl = normalizeBookCoverUri(book.image);
  const coverPalette = getBookCoverPalette(book.title);

  const readerMembers = familyMembers.filter((m) => (book.readers || []).includes(m.id));

  const handleEditClick = () => {
    onOpenChange(false);
    if (onEdit) {
      setTimeout(() => onEdit(book), 140);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-[720px] max-h-[90dvh] rounded-[2rem] overflow-hidden flex flex-col p-0 border border-slate-200/80 dark:border-white/10 shadow-2xl bg-white dark:bg-slate-950">
        {/* Top Atmospheric Hero with Blurred Cover or Palette Backdrop */}
        <div
          className="relative overflow-hidden bg-slate-900 px-6 pt-8 pb-6 sm:px-8 shrink-0"
          style={
            !coverUrl
              ? { background: `linear-gradient(135deg, ${coverPalette[0]}, ${coverPalette[1]})` }
              : undefined
          }
        >
          {coverUrl && (
            <img
              src={coverUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-45 pointer-events-none select-none"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/65 to-slate-900/35" />

          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-6">
            {/* Crisp Framed Book Cover */}
            <div className="w-28 sm:w-36 aspect-[2/3] rounded-2xl overflow-hidden shadow-[0_20px_40px_rgba(0,0,0,0.45)] ring-2 ring-white/25 bg-slate-800 shrink-0 transform hover:scale-[1.02] transition-transform">
              <BookCoverImage uri={book.image} title={book.title} author={book.author} />
            </div>

            {/* Hero Info */}
            <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                <Badge className={cn(
                  "border-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full",
                  book.isForChildren
                    ? "bg-amber-400/20 text-amber-200"
                    : "bg-emerald-400/20 text-emerald-200"
                )}>
                  {book.isForChildren ? "🧒 Çocuk Kitabı" : "📚 Kütüphane"}
                </Badge>
                {book.pageCount && book.pageCount > 0 && (
                  <Badge className="bg-white/15 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> {book.pageCount} sayfa
                  </Badge>
                )}
              </div>

              <DialogHeader className="text-center sm:text-left space-y-1">
                <DialogTitle className="text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight">
                  {book.title}
                </DialogTitle>
                <DialogDescription className="text-sm sm:text-base font-semibold text-slate-300 flex items-center justify-center sm:justify-start gap-1.5">
                  <User className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{book.author || "Yazar belirtilmemiş"}</span>
                </DialogDescription>
              </DialogHeader>

              {/* Star Rating & Tags row */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1">
                <div className="inline-flex items-center gap-1 bg-black/30 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        "h-3.5 w-3.5",
                        i < Math.floor(book.rating || 0)
                          ? "text-amber-400 fill-amber-400"
                          : "text-white/25"
                      )}
                    />
                  ))}
                  <span className="text-[11px] font-bold text-white/90 ml-1">
                    {(book.rating || 0).toFixed(1)}
                  </span>
                </div>

                {readerMembers.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 bg-black/30 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
                    <Users className="w-3 h-3 text-emerald-300" />
                    <div className="flex -space-x-1.5">
                      {readerMembers.slice(0, 4).map((m) => (
                        <span
                          key={m.id}
                          title={m.name}
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white ring-1 ring-slate-900"
                          style={{ backgroundColor: m.color || '#10b981' }}
                        >
                          {m.name[0]}
                        </span>
                      ))}
                    </div>
                    <span className="text-[10px] font-bold text-white/80">okuyor</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-6 sm:px-8 space-y-5">
            {/* Shelves / Categories */}
            {book.tags && book.tags.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-emerald-600" /> Bulunduğu Raflar
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {book.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/20"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Description / About */}
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Kitap Hakkında
              </p>
              {book.description ? (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  {book.description}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 italic">
                  Bu kitap için henüz açıklama eklenmemiş. "Düzenle → Eksikleri Doldur" ile internetten otomatik getirebilirsiniz.
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        {/* Bottom Glass Action Footer */}
        <div className="px-6 py-4 bg-slate-50/90 dark:bg-slate-900/90 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => { onOpenChange(false); onDelete(book.id); }}
                className="rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-bold text-xs"
              >
                <Trash2 className="w-4 h-4 mr-1" /> Sil
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {onEdit && (
              <Button
                type="button"
                variant="outline"
                className="rounded-xl h-10 px-4 font-bold text-xs border-slate-200 dark:border-slate-700"
                onClick={handleEditClick}
              >
                <Edit className="mr-1.5 h-4 w-4 text-indigo-600" /> Düzenle
              </Button>
            )}

            <Link href={`/library/session/${book.id}`} onClick={() => onOpenChange(false)}>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl h-10 px-4 font-bold text-xs border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
              >
                <Play className="mr-1.5 h-3.5 w-3.5 fill-current" /> Okumaya Başla
              </Button>
            </Link>

            {onAddToLibrary && familyMembers.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="rounded-xl h-10 px-5 font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20">
                    <UserPlus className="mr-1.5 h-4 w-4" /> Kitaplığıma Ekle
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-2xl shadow-xl p-1.5 min-w-[200px]">
                  <DropdownMenuLabel className="text-xs font-black text-slate-400 uppercase tracking-wider px-2.5 py-1.5">
                    Kimin Kitaplığına Eklensin?
                  </DropdownMenuLabel>
                  {familyMembers.map((member) => {
                    const alreadyAdded = (book.readers || []).includes(member.id);
                    return (
                      <DropdownMenuItem
                        key={member.id}
                        onClick={() => onAddToLibrary(book.id, member.id)}
                        className="rounded-xl py-2 px-2.5 cursor-pointer font-semibold flex items-center gap-2"
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0"
                          style={{ backgroundColor: member.color || '#10b981' }}
                        >
                          {member.name[0]}
                        </span>
                        <span className="flex-1">{member.name}</span>
                        {alreadyAdded && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                            <Check className="w-3 h-3" /> Ekli
                          </span>
                        )}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
