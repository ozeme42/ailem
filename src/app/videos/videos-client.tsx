"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Video } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  PlusCircle,
  Search,
  Trash2,
  Edit,
  Youtube,
  Plus,
  Minus,
  ArrowLeft,
  PlayCircle,
  FolderOpen,
  ExternalLink,
  CheckCircle2,
  Trophy,
  MoreVertical,
  FileText,
  CalendarDays,
  Target,
  CalendarClock,
  ListTodo,
  ChevronDown,
  LayoutGrid,
  List,
  Layers,
  Clock,
} from "lucide-react";
import {
  onVideosUpdate,
  onTagsUpdate,
  addVideo,
  updateVideo,
  deleteVideo,
  updateTags,
  deleteTag,
} from "@/lib/dataService";
import { useAuth } from "@/components/auth-provider";
import { NewVideoForm, VideoFormData } from "@/components/new-video-form";
import { Progress } from "@/components/ui/progress";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { tr } from "date-fns/locale";

interface StudyPlan {
  videoId: string;
  targetDate: string;
  targetCount: number;
  completedToday: number;
}

const SHELF_ACCENTS = [
  { dot: "bg-indigo-500", text: "text-indigo-600 dark:text-indigo-400", bar: "bg-indigo-500", soft: "bg-indigo-500/12" },
  { dot: "bg-rose-500", text: "text-rose-600 dark:text-rose-400", bar: "bg-rose-500", soft: "bg-rose-500/12" },
  { dot: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500", soft: "bg-emerald-500/12" },
  { dot: "bg-amber-500", text: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500", soft: "bg-amber-500/12" },
  { dot: "bg-sky-500", text: "text-sky-600 dark:text-sky-400", bar: "bg-sky-500", soft: "bg-sky-500/12" },
  { dot: "bg-violet-500", text: "text-violet-600 dark:text-violet-400", bar: "bg-violet-500", soft: "bg-violet-500/12" },
];

function extractYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (u.hostname.includes("youtube.com")) return u.searchParams.get("v") || null;
  } catch {}
  return null;
}

function getThumbUrl(video: Video): string | null {
  const ytId = extractYouTubeId(video.url);
  return video.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);
}

const shelfFormSchema = z.object({
  name: z.string().min(1, "Kategori adı boş olamaz."),
});
type ShelfFormData = z.infer<typeof shelfFormSchema>;

const QuickSelectGrid = ({
  total,
  current,
  onSelect,
}: {
  total: number;
  current: number;
  onSelect: (val: number) => void;
}) => {
  const numbers = useMemo(() => Array.from({ length: total + 1 }, (_, i) => i), [total]);
  return (
    <div className="grid grid-cols-5 gap-1.5 p-1 max-h-[210px] overflow-y-auto">
      {numbers.map((num) => (
        <button
          key={num}
          type="button"
          onClick={() => onSelect(num)}
          className={cn(
            "text-xs font-mono font-bold py-2 rounded-lg transition-all border",
            current === num
              ? "bg-rose-600 text-white border-rose-600 shadow-sm"
              : current > num
              ? "bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/25"
              : "bg-background text-foreground border-border hover:bg-secondary"
          )}
        >
          {num}
        </button>
      ))}
    </div>
  );
};

function VideoCard({
  video,
  onEdit,
  onDelete,
  assigneeName,
  assigneeColor,
}: {
  video: Video;
  onEdit: (video: Video) => void;
  onDelete: (id: string) => void;
  assigneeName?: string;
  assigneeColor?: string;
}) {
  const [completed, setCompleted] = useState(video.completedVideos || 0);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  useEffect(() => {
    setCompleted(video.completedVideos || 0);
  }, [video.completedVideos]);

  const progress = video.totalVideos > 0 ? Math.round((completed / video.totalVideos) * 100) : 0;
  const isCompleted = video.totalVideos > 0 && completed >= video.totalVideos;
  const thumb = getThumbUrl(video);

  const updateDB = async (val: number) => {
    if (val !== video.completedVideos) {
      await updateVideo(video.id, { completedVideos: val });
    }
  };

  return (
    <div
      className={cn(
        "group rounded-[1.75rem] border bg-card shadow-sm hover:shadow-lg transition-all overflow-hidden flex flex-col",
        isCompleted
          ? "border-emerald-300/70 dark:border-emerald-500/35"
          : "border-border hover:border-rose-300/70 dark:hover:border-rose-500/35"
      )}
    >
      {/* 16:9 Thumbnail Area */}
      <div className="relative aspect-video bg-slate-900 overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={video.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#090d16] via-[#2b102f] to-[#9f1239] flex items-center justify-center">
            <Youtube className="w-12 h-12 text-white/40" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />

        {/* Top badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black backdrop-blur-md border",
              isCompleted
                ? "bg-emerald-500/90 text-white border-emerald-400/50"
                : "bg-black/55 text-white border-white/20"
            )}
          >
            {isCompleted ? <><CheckCircle2 className="w-3 h-3" /> Tamamlandı</> : `%${progress}`}
          </span>

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="w-7 h-7 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-colors"
                title="İşlemler"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-40 p-1 bg-card border-border shadow-xl rounded-xl">
              <button
                type="button"
                onClick={() => onEdit(video)}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary rounded-lg text-left"
              >
                <Edit className="w-3.5 h-3.5 text-primary" /> Düzenle
              </button>
              <div className="h-px bg-border my-1" />
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-lg text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Listeyi Sil
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-3xl">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Listeyi Sil</AlertDialogTitle>
                    <AlertDialogDescription>&ldquo;{video.title}&rdquo; kalıcı olarak silinsin mi?</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="rounded-xl">İptal</AlertDialogCancel>
                    <AlertDialogAction onClick={() => onDelete(video.id)} className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl">
                      Sil
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </PopoverContent>
          </Popover>
        </div>

        {/* Center Play Link on hover */}
        {video.url && (
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            title="YouTube'da Aç"
          >
            <span className="w-12 h-12 rounded-full bg-rose-600/95 text-white flex items-center justify-center shadow-xl hover:scale-110 transition-transform">
              <PlayCircle className="w-6 h-6" />
            </span>
          </a>
        )}

        {/* Bottom progress bar on thumbnail */}
        <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/25">
          <div
            className={cn("h-full transition-all duration-500", isCompleted ? "bg-emerald-400" : "bg-rose-500")}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1 gap-3">
        <div className="flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className={cn("font-black text-sm leading-snug line-clamp-2", isCompleted ? "text-emerald-700 dark:text-emerald-300" : "text-foreground")}>
              {video.title}
            </h3>
            {video.url && (
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-rose-500 shrink-0 p-0.5"
                title="YouTube'da Aç"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {assigneeName && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-secondary text-foreground border border-border">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: assigneeColor || "#e11d48" }} />
                {assigneeName.split(" ")[0]}
              </span>
            )}
            {(video.tags || ["Genel"]).slice(0, 2).map((tag) => (
              <span key={tag} className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-300">
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Tactile Stepper Footer */}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={completed <= 0}
            onClick={async () => {
              if (completed > 0) {
                const v = completed - 1;
                setCompleted(v);
                await updateDB(v);
              }
            }}
            className="h-9 w-9 rounded-xl shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </Button>

          <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex-1 h-9 rounded-xl bg-secondary/70 hover:bg-secondary border border-border font-mono text-xs font-black transition-colors"
              >
                <span className={isCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}>{completed}</span>
                <span className="text-muted-foreground font-semibold"> / {video.totalVideos} video</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-72 bg-card border-border p-3 shadow-xl rounded-2xl">
              <div className="flex justify-between items-center mb-2.5 px-1 pb-2 border-b border-border">
                <span className="text-xs font-bold text-muted-foreground uppercase">Hızlı Bölüm Seçimi</span>
                <span className="text-xs font-mono font-black text-foreground">%{progress}</span>
              </div>
              <QuickSelectGrid
                total={video.totalVideos}
                current={completed}
                onSelect={async (val) => {
                  setCompleted(val);
                  setIsPopoverOpen(false);
                  await updateDB(val);
                }}
              />
            </PopoverContent>
          </Popover>

          <Button
            type="button"
            size="icon"
            disabled={isCompleted}
            onClick={async () => {
              if (completed < video.totalVideos) {
                const v = completed + 1;
                setCompleted(v);
                await updateDB(v);
              }
            }}
            className={cn(
              "h-9 w-9 rounded-xl shrink-0 text-white",
              isCompleted ? "bg-emerald-500" : "bg-rose-600 hover:bg-rose-700"
            )}
          >
            {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function VideoRow({
  video,
  onEdit,
  onDelete,
  accent,
}: {
  video: Video;
  onEdit: (video: Video) => void;
  onDelete: (id: string) => void;
  accent: (typeof SHELF_ACCENTS)[0];
}) {
  const [completed, setCompleted] = useState(video.completedVideos || 0);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  useEffect(() => {
    setCompleted(video.completedVideos || 0);
  }, [video.completedVideos]);

  const progress = video.totalVideos > 0 ? Math.round((completed / video.totalVideos) * 100) : 0;
  const isCompleted = completed >= video.totalVideos && video.totalVideos > 0;
  const thumb = getThumbUrl(video);

  const updateDB = async (val: number) => {
    if (val !== video.completedVideos) {
      await updateVideo(video.id, { completedVideos: val });
    }
  };

  return (
    <div
      className={cn(
        "group flex flex-col sm:flex-row items-start sm:items-center gap-3.5 p-3 rounded-2xl border bg-background/60 transition-all",
        isCompleted ? "border-emerald-300/60 dark:border-emerald-500/30" : "border-border hover:border-rose-300/60 dark:hover:border-rose-500/30"
      )}
    >
      <div className="flex items-center gap-3.5 flex-1 min-w-0 w-full">
        {thumb ? (
          <img src={thumb} alt={video.title} className="w-24 h-14 rounded-xl object-cover shrink-0 border border-border" />
        ) : (
          <div className={cn("w-24 h-14 rounded-xl flex items-center justify-center shrink-0 border border-border", accent.soft, accent.text)}>
            {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : <PlayCircle className="w-6 h-6" />}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <h4 className={cn("text-sm font-black truncate", isCompleted ? "text-emerald-700 dark:text-emerald-300 line-through" : "text-foreground")}>
              {video.title}
            </h4>
            {video.url && (
              <a href={video.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-rose-500 shrink-0" title="YouTube'da Aç">
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex-1 max-w-[200px] h-1.5 rounded-full bg-secondary overflow-hidden">
              <div className={cn("h-full rounded-full transition-all", isCompleted ? "bg-emerald-500" : accent.bar)} style={{ width: `${progress}%` }} />
            </div>
            <span className="text-[11px] font-bold text-muted-foreground">%{progress}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between w-full sm:w-auto gap-2 shrink-0">
        <div className="flex items-center gap-0.5 bg-card rounded-xl p-0.5 border border-border">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={completed <= 0}
            onClick={async () => {
              if (completed > 0) {
                const v = completed - 1;
                setCompleted(v);
                await updateDB(v);
              }
            }}
            className="h-8 w-8 rounded-lg"
          >
            <Minus className="w-3.5 h-3.5" />
          </Button>
          <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
            <PopoverTrigger asChild>
              <button type="button" className="h-8 min-w-[64px] px-2 font-mono text-xs font-black hover:bg-secondary rounded-lg transition-colors">
                {completed}<span className="text-muted-foreground font-semibold">/{video.totalVideos}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-72 bg-card border-border p-3 shadow-xl rounded-2xl">
              <div className="flex justify-between items-center mb-2.5 px-1 pb-2 border-b border-border">
                <span className="text-xs font-bold text-muted-foreground uppercase">Hızlı Seçim</span>
                <span className="text-xs font-mono font-black">%{progress}</span>
              </div>
              <QuickSelectGrid
                total={video.totalVideos}
                current={completed}
                onSelect={async (val) => {
                  setCompleted(val);
                  setIsPopoverOpen(false);
                  await updateDB(val);
                }}
              />
            </PopoverContent>
          </Popover>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isCompleted}
            onClick={async () => {
              if (completed < video.totalVideos) {
                const v = completed + 1;
                setCompleted(v);
                await updateDB(v);
              }
            }}
            className="h-8 w-8 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-full">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-40 p-1 bg-card border-border shadow-xl rounded-xl">
            <button type="button" onClick={() => onEdit(video)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary rounded-lg text-left">
              <Edit className="w-3.5 h-3.5 text-primary" /> Düzenle
            </button>
            <div className="h-px bg-border my-1" />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-lg text-left">
                  <Trash2 className="w-3.5 h-3.5" /> Sil
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent className="rounded-3xl">
                <AlertDialogHeader>
                  <AlertDialogTitle>Listeyi Sil</AlertDialogTitle>
                  <AlertDialogDescription>&ldquo;{video.title}&rdquo; silinsin mi?</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="rounded-xl">İptal</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(video.id)} className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl">Sil</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
function CollapsibleShelf({
  name,
  videos,
  onEdit,
  onDelete,
  colorIndex,
}: {
  name: string;
  videos: Video[];
  onEdit: (v: Video) => void;
  onDelete: (id: string) => void;
  colorIndex: number;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const accent = SHELF_ACCENTS[colorIndex % SHELF_ACCENTS.length];
  const totalVids = videos.reduce((acc, v) => acc + v.totalVideos, 0);
  const completedVids = videos.reduce((acc, v) => acc + (v.completedVideos || 0), 0);
  const shelfProgress = totalVids > 0 ? Math.round((completedVids / totalVids) * 100) : 0;
  const isAllDone = shelfProgress === 100 && totalVids > 0;

  return (
    <div className="rounded-[2rem] border border-border bg-card shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 sm:p-5 flex flex-col gap-3 text-left hover:bg-secondary/35 transition-colors"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", isAllDone ? "bg-emerald-500/12 text-emerald-500" : cn(accent.soft, accent.text))}>
              <FolderOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-foreground truncate">{name}</h3>
              <span className="text-xs font-bold text-muted-foreground">
                {videos.length} Liste · {completedVids}/{totalVids} video
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className={cn("text-sm font-mono font-black px-2.5 py-1 rounded-xl", isAllDone ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : cn(accent.soft, accent.text))}>
              %{shelfProgress}
            </span>
            <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform duration-300", isOpen && "rotate-180")} />
          </div>
        </div>
        <div className="h-2 rounded-full bg-secondary overflow-hidden">
          <div className={cn("h-full rounded-full transition-all duration-500", isAllDone ? "bg-emerald-500" : accent.bar)} style={{ width: `${shelfProgress}%` }} />
        </div>
      </button>

      {isOpen && (
        <div className="p-4 pt-1 border-t border-border flex flex-col gap-2.5">
          {videos.map((video) => (
            <VideoRow key={video.id} video={video} onEdit={onEdit} onDelete={onDelete} accent={accent} />
          ))}
        </div>
      )}
    </div>
  );
}

function VideoShelf({
  videos,
  onEdit,
  onDelete,
  layout,
  familyMembers,
}: {
  videos: Video[];
  onEdit: (video: Video) => void;
  onDelete: (id: string) => void;
  layout: "grid" | "shelves";
  familyMembers: { id: string; name: string; color?: string }[];
}) {
  const shelves = useMemo(() => {
    const grouped: Record<string, Video[]> = {};
    videos.forEach((video) => {
      const videoTags = video.tags && video.tags.length > 0 ? video.tags : ["Genel"];
      videoTags.forEach((tag) => {
        if (!grouped[tag]) grouped[tag] = [];
        if (!grouped[tag].some((b) => b.id === video.id)) {
          grouped[tag].push(video);
        }
      });
    });
    return Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b, "tr"));
  }, [videos]);

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[2rem] border-2 border-dashed border-border bg-card p-14 text-center">
        <FileText className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <p className="text-lg font-black text-foreground">Video Listesi Bulunamadı</p>
        <p className="text-sm text-muted-foreground mt-1">Filtreyi değiştir veya yeni video listesi ekle.</p>
      </div>
    );
  }

  if (layout === "grid") {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 pb-10">
        {videos.map((video) => {
          const member = familyMembers.find((m) => m.id === video.assigneeId);
          return (
            <VideoCard
              key={video.id}
              video={video}
              onEdit={onEdit}
              onDelete={onDelete}
              assigneeName={member?.name}
              assigneeColor={member?.color}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      {shelves.map(([shelfName, shelfVideos], index) => (
        <CollapsibleShelf
          key={shelfName}
          name={shelfName}
          videos={shelfVideos}
          onEdit={onEdit}
          onDelete={onDelete}
          colorIndex={index}
        />
      ))}
    </div>
  );
}

function PlanningModule({ videos }: { videos: Video[] }) {
  const { toast } = useToast();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [isPlanDialogOpen, setIsPlanDialogOpen] = useState(false);
  const [selectedVideoForPlan, setSelectedVideoForPlan] = useState<string | null>(null);
  const [targetCountInput, setTargetCountInput] = useState(1);

  const todaysPlans = plans.filter((p) => p.targetDate === selectedDate);
  const remainingVideos = videos.filter((v) => (v.completedVideos || 0) < v.totalVideos);

  const handleCreatePlan = () => {
    if (!selectedVideoForPlan) return;
    setPlans([...plans, { videoId: selectedVideoForPlan, targetDate: selectedDate, targetCount: targetCountInput, completedToday: 0 }]);
    setIsPlanDialogOpen(false);
    setSelectedVideoForPlan(null);
  };

  const handleCompleteOneVideo = async (plan: StudyPlan, video: Video) => {
    const nextPlanDone = Math.min(plan.targetCount, plan.completedToday + 1);
    setPlans(
      plans.map((p) =>
        p.videoId === plan.videoId && p.targetDate === selectedDate ? { ...p, completedToday: nextPlanDone } : p
      )
    );
    const nextCompleted = Math.min(video.totalVideos, (video.completedVideos || 0) + 1);
    try {
      await updateVideo(video.id, { completedVideos: nextCompleted });
      toast({ title: "İlerleme kaydedildi", description: `${video.title} · ${nextCompleted}/${video.totalVideos}` });
    } catch {}
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-10">
      <div className="lg:col-span-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-5 rounded-[2rem] border border-border shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Planlanan Dersler</h2>
              <p className="text-xs text-muted-foreground">
                {format(new Date(selectedDate), "d MMMM yyyy, EEEE", { locale: tr })}
              </p>
            </div>
          </div>
          <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="w-auto rounded-xl" />
        </div>

        {todaysPlans.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 border-2 border-dashed border-border rounded-[2rem] bg-card text-center">
            <CalendarClock className="w-11 h-11 text-muted-foreground/40 mb-3" />
            <h3 className="font-black text-foreground">Bugün için plan yok</h3>
            <p className="text-muted-foreground text-sm mt-1">Sağ taraftan ders seçerek günlük hedef ekleyin.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {todaysPlans.map((plan) => {
              const video = videos.find((v) => v.id === plan.videoId);
              if (!video) return null;
              const progress = Math.min(100, (plan.completedToday / plan.targetCount) * 100);
              return (
                <div key={plan.videoId} className="bg-card border border-border p-5 rounded-[2rem] space-y-4 shadow-sm">
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-rose-500/12 flex items-center justify-center text-rose-500 shrink-0">
                        <Target className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-foreground truncate">{video.title}</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Hedef: {plan.completedToday}/{plan.targetCount} · Genel: {video.completedVideos || 0}/{video.totalVideos}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setPlans(plans.filter((p) => !(p.videoId === plan.videoId && p.targetDate === selectedDate)))}
                      className="text-muted-foreground hover:text-rose-500 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <Progress value={progress} className="h-2.5" indicatorClassName={progress >= 100 ? "bg-emerald-500" : "bg-rose-500"} />
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={plan.completedToday >= plan.targetCount}
                      onClick={() => handleCompleteOneVideo(plan, video)}
                      className={cn("rounded-xl font-bold", progress >= 100 ? "bg-emerald-600 text-white" : "bg-rose-600 hover:bg-rose-700 text-white")}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> {progress >= 100 ? "Hedef Tamamlandı" : "1 Video Bitirdim"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-card border border-border p-6 rounded-[2rem] shadow-sm space-y-4 h-fit">
        <h3 className="text-base font-black text-foreground flex items-center gap-2">
          <ListTodo className="w-5 h-5 text-primary" /> Ders Listesi ({remainingVideos.length})
        </h3>
        <div className="space-y-2 max-h-[420px] overflow-y-auto">
          {remainingVideos.map((video) => {
            const isPlanned = todaysPlans.some((p) => p.videoId === video.id);
            return (
              <div key={video.id} className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-secondary/50 border border-border">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{video.title}</p>
                  <p className="text-[11px] text-muted-foreground">{video.totalVideos - (video.completedVideos || 0)} video kaldı</p>
                </div>
                {isPlanned ? (
                  <span className="text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 px-2.5 py-1 rounded-lg font-black shrink-0">Eklendi</span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 w-8 rounded-xl p-0 shrink-0"
                    onClick={() => { setSelectedVideoForPlan(video.id); setIsPlanDialogOpen(true); }}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Dialog open={isPlanDialogOpen} onOpenChange={setIsPlanDialogOpen}>
        <DialogContent className="sm:max-w-xs rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-black">Günlük Hedef</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-2">
            <label className="text-xs font-bold text-muted-foreground uppercase">Kaç Video İzlenecek?</label>
            <Input
              type="number"
              min={1}
              value={targetCountInput}
              onChange={(e) => setTargetCountInput(parseInt(e.target.value) || 1)}
              className="text-center text-2xl font-black h-14 rounded-2xl"
            />
          </div>
          <DialogFooter>
            <Button onClick={handleCreatePlan} className="w-full bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-11 font-black">
              Planı Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function VideosClient() {
  const router = useRouter();
  const { user, familyMembers } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [editingShelf, setEditingShelf] = useState<{ originalName: string; isNew: boolean } | null>(null);

  const [view, setView] = useState<"videos" | "planning" | "management">("videos");
  const [layout, setLayout] = useState<"grid" | "shelves">("grid");
  const [statusFilter, setStatusFilter] = useState<"all" | "watching" | "completed">("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [localSearchQuery, setLocalSearchQuery] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState<string>("shared");

  const { toast } = useToast();
  const shelfFormMethods = useForm<ShelfFormData>({ resolver: zodResolver(shelfFormSchema) });

  useEffect(() => {
    const unsubVideos = onVideosUpdate(setVideos);
    const unsubTags = onTagsUpdate("videoTags", setAllTags);
    return () => {
      unsubVideos();
      unsubTags();
    };
  }, [user]);

  const handleOpenForm = useCallback((initialData: Video | null = null) => {
    setEditingVideo(initialData);
    setIsFormOpen(true);
  }, []);

  const handleAddOrUpdateVideo = async (formData: VideoFormData) => {
    const ytId = extractYouTubeId(formData.url || "");
    const thumbnail = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null;
    const videoData: Omit<Video, "id" | "familyId" | "createdAt" | "completedVideos"> = {
      ...formData,
      platform: "YouTube",
      thumbnail: thumbnail || undefined,
    };
    try {
      const newTags = new Set([...allTags, ...(videoData.tags || [])]);
      await updateTags("videoTags", Array.from(newTags));
      if (editingVideo) {
        await updateVideo(editingVideo.id, videoData);
        toast({ title: "Video Güncellendi" });
      } else {
        await addVideo({ ...videoData, completedVideos: 0 });
        toast({ title: "Video Eklendi" });
      }
      setIsFormOpen(false);
    } catch {
      toast({ title: "Hata", description: "İşlem sırasında bir sorun oluştu.", variant: "destructive" });
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    try {
      await deleteVideo(videoId);
      toast({ title: "Video Silindi", variant: "destructive" });
    } catch {
      toast({ title: "Hata", description: "Silme işlemi başarısız.", variant: "destructive" });
    }
  };

  const handleShelfFormSubmit = async (data: ShelfFormData) => {
    if (!editingShelf) return;
    const newShelfName = data.name.trim();
    if (allTags.includes(newShelfName) && newShelfName !== editingShelf.originalName) {
      toast({ title: "Hata", description: "Bu isimde bir kategori zaten var.", variant: "destructive" });
      return;
    }
    try {
      if (editingShelf.isNew) {
        await updateTags("videoTags", [...allTags, newShelfName]);
        toast({ title: "Kategori Oluşturuldu" });
      } else {
        await updateTags("videoTags", allTags.map((tag) => (tag === editingShelf.originalName ? newShelfName : tag)));
        toast({ title: "Kategori Güncellendi" });
      }
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
    setEditingShelf(null);
  };

  const filteredVideos = useMemo(() => {
    return videos.filter((video) => {
      if (selectedMemberId !== "shared" && video.assigneeId !== selectedMemberId) return false;
      const done = video.completedVideos || 0;
      const isDone = video.totalVideos > 0 && done >= video.totalVideos;
      if (statusFilter === "watching" && isDone) return false;
      if (statusFilter === "completed" && !isDone) return false;
      if (selectedTag !== "all" && !(video.tags || ["Genel"]).includes(selectedTag)) return false;
      if (!localSearchQuery) return true;
      const q = localSearchQuery.toLowerCase();
      return video.title.toLowerCase().includes(q) || (video.tags && video.tags.some((t) => t.toLowerCase().includes(q)));
    });
  }, [videos, selectedMemberId, statusFilter, selectedTag, localSearchQuery]);

  const stats = useMemo(() => {
    let totalAssigned = 0;
    let totalCompleted = 0;
    let completedPlaylists = 0;
    filteredVideos.forEach((v) => {
      totalAssigned += v.totalVideos;
      const done = v.completedVideos || 0;
      totalCompleted += done;
      if (v.totalVideos > 0 && done >= v.totalVideos) completedPlaylists++;
    });
    const remaining = Math.max(0, totalAssigned - totalCompleted);
    const percentage = totalAssigned > 0 ? Math.round((totalCompleted / totalAssigned) * 100) : 0;
    return {
      playlistCount: filteredVideos.length,
      totalAssigned,
      totalCompleted,
      remaining,
      completedPlaylists,
      percentage,
    };
  }, [filteredVideos]);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 pt-4 md:pt-6 pb-28 md:pb-12 space-y-6">
      {/* ── CLEAN MODERN HERO ── */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#2b102f] to-[#9f1239] p-6 sm:p-8 text-white shadow-xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-rose-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <SidebarTrigger className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 h-8 px-3 text-xs font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Geri
              </Button>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/30 bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-100">
                <Youtube className="w-3.5 h-3.5" /> Video Ders Stüdyosu
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Aile Video Dersleri</h1>
            <p className="text-sm text-rose-100/80 font-medium max-w-xl">
              Oynatma listeleri, ders rafları ve günlük izleme hedefleri tek merkezde.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="relative sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" />
              <Input
                placeholder="Ders veya raf ara..."
                value={localSearchQuery}
                onChange={(e) => setLocalSearchQuery(e.target.value)}
                className="pl-10 rounded-xl h-10 bg-white/15 border-white/20 text-white placeholder:text-white/65 backdrop-blur-md"
              />
            </div>
            <Button onClick={() => handleOpenForm(null)} className="rounded-xl bg-white text-rose-700 hover:bg-rose-50 font-black h-10 px-4 shadow-md">
              <Plus className="w-4 h-4 mr-1" /> Yeni Liste
            </Button>
          </div>
        </div>
      </section>

      {/* ── KPI PULSE STRIP ── */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
            <Youtube className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Liste</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">{stats.playlistCount}</p>
          </div>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/12 text-primary flex items-center justify-center shrink-0">
            <PlayCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">İzlenen</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">
              {stats.totalCompleted}<span className="text-xs font-bold text-muted-foreground">/{stats.totalAssigned}</span>
            </p>
          </div>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-500 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Kalan</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">{stats.remaining}</p>
          </div>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">İlerleme</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">%{stats.percentage}</p>
          </div>
        </div>
      </section>

      {/* ── VIEW TABS + MEMBER SCOPE CHIPS ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex p-1.5 rounded-2xl bg-card border border-border shadow-sm self-start">
          {([
            { id: "videos", label: "Arşiv", icon: PlayCircle },
            { id: "planning", label: "Planlama", icon: CalendarDays },
            { id: "management", label: "Kategoriler", icon: Layers },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all",
                view === tab.id
                  ? "bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedMemberId("shared")}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 transition-all",
              selectedMemberId === "shared"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent"
                : "bg-card text-muted-foreground border-border hover:text-foreground"
            )}
          >
            Tümü
          </button>
          {familyMembers.map((member) => (
            <button
              key={member.id}
              type="button"
              onClick={() => setSelectedMemberId(member.id)}
              className={cn(
                "flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border font-bold text-xs shrink-0 transition-all",
                selectedMemberId === member.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent"
                  : "bg-card text-foreground border-border hover:bg-secondary/70"
              )}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white" style={{ backgroundColor: member.color || "#e11d48" }}>
                {member.name[0]}
              </span>
              {member.name.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* ── ARCHIVE VIEW ── */}
      {view === "videos" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-secondary border border-border">
                {([
                  { key: "all", label: "Tümü" },
                  { key: "watching", label: "İzleniyor" },
                  { key: "completed", label: "Bitti" },
                ] as const).map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStatusFilter(st.key)}
                    className={cn("px-3 py-1 rounded-lg text-xs font-bold transition-all", statusFilter === st.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedTag("all")}
                  className={cn("px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0 transition-all", selectedTag === "all" ? "bg-rose-600 text-white border-rose-600" : "bg-card text-muted-foreground border-border hover:text-foreground")}
                >
                  Tüm Raflar
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className={cn("px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0 transition-all", selectedTag === tag ? "bg-rose-600 text-white border-rose-600" : "bg-card text-muted-foreground border-border hover:text-foreground")}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-card border border-border shadow-sm">
              <button
                type="button"
                onClick={() => setLayout("grid")}
                className={cn("p-1.5 rounded-lg transition-all", layout === "grid" ? "bg-rose-600 text-white" : "text-muted-foreground")}
                title="Kart Izgarası"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayout("shelves")}
                className={cn("p-1.5 rounded-lg transition-all", layout === "shelves" ? "bg-rose-600 text-white" : "text-muted-foreground")}
                title="Raf Görünümü"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          <VideoShelf videos={filteredVideos} onEdit={handleOpenForm} onDelete={handleDeleteVideo} layout={layout} familyMembers={familyMembers} />
        </div>
      )}

      {view === "planning" && <PlanningModule videos={filteredVideos} />}

      {view === "management" && (
        <div className="rounded-[2rem] border border-border bg-card shadow-sm overflow-hidden">
          <div className="p-6 flex flex-wrap items-center justify-between gap-3 border-b border-border">
            <div>
              <h2 className="text-xl font-black text-foreground">Kategori Yönetimi</h2>
              <p className="text-xs sm:text-sm text-muted-foreground">Video ders raflarını ekleyin, düzenleyin veya silin.</p>
            </div>
            <Button
              onClick={() => { shelfFormMethods.reset({ name: "" }); setEditingShelf({ originalName: "", isNew: true }); }}
              className="rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white font-bold"
            >
              <PlusCircle className="mr-2 h-4 w-4" /> Yeni Raf
            </Button>
          </div>
          <div className="p-6">
            {allTags.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Henüz kategori eklenmedi.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {allTags.map((tag, idx) => {
                  const accent = SHELF_ACCENTS[idx % SHELF_ACCENTS.length];
                  return (
                    <div key={tag} className="flex items-center justify-between p-4 rounded-2xl border border-border bg-secondary/40">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center shrink-0", accent.soft, accent.text)}>
                          <FolderOpen className="h-4 w-4" />
                        </div>
                        <p className="font-black text-sm text-foreground truncate">{tag}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg"
                          onClick={() => { shelfFormMethods.reset({ name: tag }); setEditingShelf({ originalName: tag, isNew: false }); }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-500/10"
                          onClick={() => deleteTag("videoTags", tag, "video")}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black flex items-center gap-2">
              {editingVideo ? <Edit className="w-5 h-5 text-primary" /> : <Youtube className="w-5 h-5 text-rose-500" />}
              {editingVideo ? "Video Kaydını Düzenle" : "Yeni Video Listesi"}
            </DialogTitle>
          </DialogHeader>
          <NewVideoForm onSubmit={handleAddOrUpdateVideo} initialData={editingVideo} existingTags={allTags} familyMembers={familyMembers} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingShelf} onOpenChange={(open) => !open && setEditingShelf(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-black">{editingShelf?.isNew ? "Yeni Kategori" : "Kategoriyi Düzenle"}</DialogTitle>
          </DialogHeader>
          <Form {...shelfFormMethods}>
            <form onSubmit={shelfFormMethods.handleSubmit(handleShelfFormSubmit)} id="shelf-form" className="space-y-4 pt-2">
              <FormField
                control={shelfFormMethods.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold uppercase tracking-wider">Kategori Adı</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="örn: Matematik" className="rounded-xl h-11" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setEditingShelf(null)}>İptal</Button>
            <Button type="submit" form="shelf-form" className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl">Kaydet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
