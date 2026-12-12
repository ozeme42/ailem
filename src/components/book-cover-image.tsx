"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

const COVER_PALETTES: Array<[string, string]> = [
  ["#047857", "#0D9488"],
  ["#4F46E5", "#7C3AED"],
  ["#0369A1", "#0891B2"],
  ["#BE185D", "#DB2777"],
  ["#B45309", "#D97706"],
  ["#334155", "#475569"],
];

export const normalizeBookCoverUri = (raw?: string | null): string | null => {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") return null;
  if (trimmed.includes("placehold.co")) return null;

  if (trimmed.startsWith("http://")) {
    return "https://" + trimmed.slice("http://".length);
  }
  if (trimmed.startsWith("//")) {
    return "https:" + trimmed;
  }
  return trimmed;
};

export function getBookCoverPalette(title?: string): [string, string] {
  const seed = (title || "Kitap")
    .split("")
    .reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return COVER_PALETTES[seed % COVER_PALETTES.length];
}

interface BookCoverImageProps {
  uri?: string | null;
  title?: string;
  author?: string;
  className?: string;
  compact?: boolean;
  hideFallbackText?: boolean;
}

export function BookCoverImage({
  uri,
  title,
  author,
  className,
  compact = false,
  hideFallbackText = false,
}: BookCoverImageProps) {
  const normalized = useMemo(() => normalizeBookCoverUri(uri), [uri]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [normalized]);

  const colors = useMemo(() => getBookCoverPalette(title), [title]);

  if (!normalized || failed) {
    return (
      <div
        className={cn(
          "relative w-full h-full overflow-hidden flex items-center justify-center select-none",
          className
        )}
        style={{
          background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
        }}
      >
        {/* Hardcover Spine Stripe */}
        <div
          className={cn(
            "absolute left-0 top-0 bottom-0 bg-black/20",
            compact ? "w-1" : "w-1.5"
          )}
        />
        {/* Subtle inner sheen */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/15 pointer-events-none" />

        <div
          className={cn(
            "relative z-10 flex flex-col items-center justify-center text-center w-full",
            compact ? "px-1 py-1 pl-1.5 gap-0.5" : "px-2.5 py-3 pl-3.5 gap-1.5"
          )}
        >
          <div
            className={cn(
              "rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center shadow-inner",
              compact ? "w-5 h-5" : "w-8 h-8"
            )}
          >
            <BookOpen className={cn("text-white", compact ? "w-3 h-3" : "w-4 h-4")} />
          </div>

          {!hideFallbackText && title && (
            <p
              className={cn(
                "text-white font-extrabold leading-tight break-words w-full",
                compact ? "text-[8px] line-clamp-2" : "text-[11px] line-clamp-3"
              )}
            >
              {title}
            </p>
          )}

          {!compact && !hideFallbackText && author && (
            <p className="text-white/80 text-[9px] font-semibold line-clamp-1 w-full">
              {author}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative w-full h-full overflow-hidden bg-slate-200 dark:bg-slate-800", className)}>
      <img
        src={normalized}
        alt={title || "Kitap kapağı"}
        className="w-full h-full object-cover"
        onError={() => setFailed(true)}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth > 0 && img.naturalWidth <= 2 && img.naturalHeight <= 2) {
            setFailed(true);
          }
        }}
      />
    </div>
  );
}
