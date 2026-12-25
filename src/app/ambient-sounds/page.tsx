"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  Square,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  CloudRain,
  Wind,
  Sparkles,
  Headphones,
  ArrowLeft,
  Waves,
  Radio,
} from "lucide-react";

import { onAmbientSoundsUpdate, addAmbientSound, deleteAmbientSound } from "@/lib/dataService";
import type { AmbientSound } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type PresetGenerator = "rain" | "brown" | "pink" | "waves";

interface BuiltInSound {
  id: string;
  name: string;
  subtitle: string;
  generator: PresetGenerator;
  accent: string;
}

const BUILT_IN_PRESETS: BuiltInSound[] = [
  { id: "preset-rain", name: "Yağmur Sesi", subtitle: "Sakinleştirici yağmur dokusu", generator: "rain", accent: "from-sky-500 to-cyan-600" },
  { id: "preset-waves", name: "Okyanus Dalgaları", subtitle: "Ritimli kıyı dalgaları", generator: "waves", accent: "from-teal-500 to-emerald-600" },
  { id: "preset-brown", name: "Derin Odak (Kahverengi Gürültü)", subtitle: "Dikkat dağıtıcıları maskeleyen sıcak frekans", generator: "brown", accent: "from-amber-600 to-orange-700" },
  { id: "preset-pink", name: "Orman Rüzgarı (Pembe Gürültü)", subtitle: "Yumuşak doğal arka plan akışı", generator: "pink", accent: "from-violet-500 to-indigo-600" },
];

export default function AmbientSoundsPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [customSounds, setCustomSounds] = React.useState<AmbientSound[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [activeTitle, setActiveTitle] = React.useState<string>("");
  const [volume, setVolume] = React.useState<number>(0.7);
  const [addOpen, setAddOpen] = React.useState(false);
  const [soundName, setSoundName] = React.useState("");
  const [soundUrl, setSoundUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const audioElRef = React.useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const gainNodeRef = React.useRef<GainNode | null>(null);
  const sourceNodeRef = React.useRef<AudioNode | null>(null);

  React.useEffect(() => {
    const unsub = onAmbientSoundsUpdate(setCustomSounds);
    return () => {
      unsub();
      stopAllAudio();
    };
  }, []);

  const stopAllAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = "";
      audioElRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        (sourceNodeRef.current as AudioBufferSourceNode).stop?.();
        sourceNodeRef.current.disconnect();
      } catch {}
      sourceNodeRef.current = null;
    }
    if (gainNodeRef.current) {
      try {
        gainNodeRef.current.disconnect();
      } catch {}
      gainNodeRef.current = null;
    }
  };

  React.useEffect(() => {
    if (audioElRef.current) audioElRef.current.volume = volume;
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(volume * 0.45, audioCtxRef.current.currentTime, 0.05);
    }
  }, [volume]);

  const playPresetNoise = (preset: BuiltInSound) => {
    stopAllAudio();
    if (activeId === preset.id) {
      setActiveId(null);
      setActiveTitle("");
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const bufferSize = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      let lastOut = 0;
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (preset.generator === "brown") {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        } else if (preset.generator === "pink" || preset.generator === "rain") {
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * (preset.generator === "rain" ? 0.16 : 0.12);
        } else {
          // waves: slow amplitude modulation on pink noise
          lastOut = (lastOut + 0.03 * white) / 1.03;
          const mod = 0.45 + 0.55 * Math.sin((i / bufferSize) * Math.PI * 2);
          data[i] = lastOut * 3.0 * mod;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value =
        preset.generator === "rain" ? 1800 : preset.generator === "waves" ? 650 : preset.generator === "brown" ? 420 : 1100;

      const gain = ctx.createGain();
      gain.gain.value = volume * 0.45;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      sourceNodeRef.current = src;
      gainNodeRef.current = gain;
      setActiveId(preset.id);
      setActiveTitle(preset.name);
    } catch {
      toast({ title: "Ses başlatılamadı", variant: "destructive" });
    }
  };

  const playRemoteSound = async (sound: AmbientSound) => {
    if (activeId === sound.id) {
      stopAllAudio();
      setActiveId(null);
      setActiveTitle("");
      return;
    }
    stopAllAudio();
    try {
      const audio = new Audio(sound.url);
      audio.loop = sound.loop ?? true;
      audio.volume = volume;
      audioElRef.current = audio;
      await audio.play();
      setActiveId(sound.id);
      setActiveTitle(sound.name);
    } catch {
      toast({
        title: "Ses çalınamadı",
        description: "URL formatı veya tarayıcı ses izni kontrol edilmeli.",
        variant: "destructive",
      });
      setActiveId(null);
      setActiveTitle("");
    }
  };

  const handleAddCustomSound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!soundName.trim() || !soundUrl.trim() || saving) return;
    setSaving(true);
    try {
      await addAmbientSound({
        name: soundName.trim(),
        url: soundUrl.trim(),
        loop: true,
      });
      setSoundName("");
      setSoundUrl("");
      setAddOpen(false);
      toast({ title: "Özel odak sesi eklendi!" });
    } catch {
      toast({ title: "Hata", description: "Ses eklenemedi.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-32 md:pb-14">
      {/* AURORA AUDIO HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#0f1f3d] to-[#0d4f4f] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3">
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
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-teal-200">
                <Headphones className="w-3.5 h-3.5" /> Odaklanma Stüdyosu
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Ortam Sesleri</h1>
              <p className="text-sm text-teal-100/80 font-medium mt-1">
                Ders çalışma, kitap okuma ve Pomodoro seansları için kesintisiz ses ortamı
              </p>
            </div>

            <Button
              onClick={() => setAddOpen(true)}
              className="rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 font-bold backdrop-blur"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Özel Ses Bağlantısı Ekle
            </Button>
          </div>

          {/* VOLUME PANEL */}
          <div className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-xl p-5 min-w-[270px] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-teal-200">Ses Düzeyi</span>
              <span className="text-sm font-black">{Math.round(volume * 100)}%</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setVolume((v) => Math.max(0, Number((v - 0.1).toFixed(2))))}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <VolumeX className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 accent-teal-400 cursor-pointer"
              />
              <button
                onClick={() => setVolume((v) => Math.min(1, Number((v + 0.1).toFixed(2))))}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* BUILT-IN GENERATORS */}
      <div className="space-y-3">
        <h2 className="text-sm font-black uppercase tracking-widest text-slate-500 px-1">
          Hazır Odak Frekansları (Anında Çevrimdışı)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BUILT_IN_PRESETS.map((p) => {
            const isPlaying = activeId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => playPresetNoise(p)}
                className={cn(
                  "cursor-pointer rounded-[1.75rem] border p-5 flex items-center justify-between gap-4 transition-all",
                  isPlaying
                    ? "bg-teal-50/90 dark:bg-teal-500/15 border-teal-400 dark:border-teal-400/50 shadow-lg shadow-teal-500/10"
                    : "bg-white dark:bg-slate-900/90 border-slate-200/80 dark:border-white/10 hover:border-teal-300"
                )}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={cn(
                      "w-12 h-12 rounded-2xl bg-gradient-to-br text-white flex items-center justify-center shrink-0 shadow-md",
                      p.accent
                    )}
                  >
                    {p.generator === "rain" ? (
                      <CloudRain className="w-6 h-6" />
                    ) : p.generator === "waves" ? (
                      <Waves className="w-6 h-6" />
                    ) : p.generator === "pink" ? (
                      <Wind className="w-6 h-6" />
                    ) : (
                      <Sparkles className="w-6 h-6" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-black text-base text-slate-900 dark:text-white truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{p.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className={cn(
                    "w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all",
                    isPlaying
                      ? "bg-teal-600 text-white shadow-md"
                      : "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white"
                  )}
                >
                  {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* FAMILY CUSTOM SOUNDS FROM FIRESTORE */}
      <div className="space-y-3">
        <h2 className="text-sm font-black uppercase tracking-widest text-slate-500 px-1">
          Aile Özel Ses Kitaplığı ({customSounds.length})
        </h2>
        {customSounds.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-500">
            Henüz özel ses bağlantısı eklenmemiş. Sağ üstten MP3/audio akış adresi ekleyebilirsin.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {customSounds.map((sound) => {
              const isPlaying = activeId === sound.id;
              return (
                <div
                  key={sound.id}
                  className={cn(
                    "rounded-3xl border p-4 flex items-center justify-between gap-3 transition-all",
                    isPlaying
                      ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-400"
                      : "bg-white dark:bg-slate-900/90 border-slate-200/80 dark:border-white/10"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 cursor-pointer flex-1" onClick={() => playRemoteSound(sound)}>
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <Radio className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-sm text-slate-900 dark:text-white truncate">{sound.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{sound.url}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => playRemoteSound(sound)}
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center",
                        isPlaying ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-white/10"
                      )}
                    >
                      {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                    </button>
                    <button
                      onClick={async () => {
                        if (activeId === sound.id) {
                          stopAllAudio();
                          setActiveId(null);
                          setActiveTitle("");
                        }
                        await deleteAmbientSound(sound.id);
                        toast({ title: "Ses silindi" });
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STICKY BOTTOM MINI PLAYER */}
      {activeId && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-2xl border border-teal-500/30 bg-slate-950/90 backdrop-blur-xl text-white p-3.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-teal-300">Şimdi Çalıyor</p>
              <p className="text-sm font-black truncate">{activeTitle}</p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => {
              stopAllAudio();
              setActiveId(null);
              setActiveTitle("");
            }}
            className="rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black shrink-0"
          >
            <Square className="w-3.5 h-3.5 mr-1 fill-current" /> Durdur
          </Button>
        </div>
      )}

      {/* ADD SOUND MODAL */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-[2rem] max-w-md bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="font-black text-lg">Özel Ortam Sesi Ekle</DialogTitle>
            <DialogDescription>Doğrudan çalınabilen ses dosyası (.mp3, .ogg, .wav) bağlantısı girin.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCustomSound} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-black uppercase text-slate-500">Ses Adı</label>
              <Input
                value={soundName}
                onChange={(e) => setSoundName(e.target.value)}
                placeholder="Örn: Şömine Çıtırtısı"
                className="rounded-xl mt-1"
                required
              />
            </div>
            <div>
              <label className="text-xs font-black uppercase text-slate-500">Ses URL</label>
              <Input
                value={soundUrl}
                onChange={(e) => setSoundUrl(e.target.value)}
                placeholder="https://.../fireplace.mp3"
                className="rounded-xl mt-1"
                required
              />
            </div>
            <Button type="submit" disabled={saving} className="w-full rounded-xl font-black">
              {saving ? "Ekleniyor..." : "Kitaplığa Kaydet"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
