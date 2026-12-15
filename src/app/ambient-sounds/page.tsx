"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Headphones, Play, Square, Volume2 } from "lucide-react";
import { AmbientSound } from "@/lib/data";
import { onAmbientSoundsUpdate } from "@/lib/dataService";
import { cn } from "@/lib/utils";

export default function AmbientSoundsPage() {
  const [sounds, setSounds] = useState<AmbientSound[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.7);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const unsub = onAmbientSoundsUpdate((data) => {
      setSounds(data || []);
      setLoading(false);
    });
    return () => {
      unsub();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const toggleSound = (sound: AmbientSound) => {
    if (playingId === sound.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (sound.url) {
      const audio = new Audio(sound.url);
      audio.loop = sound.loop ?? true;
      audio.volume = volume;
      audio.play().catch(() => {});
      audioRef.current = audio;
    }
    setPlayingId(sound.id);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-24">
      <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </Link>
            <h1 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Headphones className="w-5 h-5 text-teal-500" /> Odaklanma Sesleri
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-slate-500" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-24 md:w-32 accent-teal-500"
            />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-6 space-y-6">
        <div className="bg-gradient-to-br from-teal-500 to-cyan-600 rounded-3xl p-6 md:p-8 text-white shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-teal-100">Odaklanmayı Artırın</p>
            <h2 className="text-xl md:text-2xl font-black mt-1">Çalışırken veya okurken rahatlatıcı sesler dinleyin.</h2>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <Headphones className="w-7 h-7 text-white" />
          </div>
        </div>

        {sounds.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800 text-slate-400">
            Ses kütüphanesi henüz boş.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sounds.map((sound) => {
              const playing = playingId === sound.id;
              return (
                <button
                  key={sound.id}
                  onClick={() => toggleSound(sound)}
                  className={cn(
                    "flex items-center gap-4 p-4 rounded-3xl border text-left transition-all",
                    playing
                      ? "bg-teal-50 dark:bg-teal-950/30 border-teal-300 dark:border-teal-700 shadow-md"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-200"
                  )}
                >
                  <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center shrink-0">
                    <Headphones className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("font-bold truncate", playing ? "text-teal-700 dark:text-teal-300" : "text-slate-900 dark:text-white")}>
                      {sound.name}
                    </p>
                    <p className="text-xs text-slate-500">{playing ? "Çalıyor..." : "Rahatlatıcı Ses"}</p>
                  </div>
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", playing ? "bg-teal-500 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600")}>
                    {playing ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
