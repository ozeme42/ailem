"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/components/auth-provider';
import { db } from '@/lib/firebase';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { format, subDays, addDays, isToday, parseISO, startOfWeek } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
  Sunrise, Sun, CloudMoon, Sunset, Moon, Sparkles, Heart, Compass, 
  MapPin, Clock, RotateCcw, Plus, Minus, Check, Award, ChevronLeft, ChevronRight,
  BookOpen, Users, Volume2, Flame, X, Target, Share2, CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import type { FamilyMember } from '@/lib/data';

// --- PRAYER CONSTANTS ---
interface PrayerDef {
  id: string;
  name: string;
  subtitle: string;
  icon: any;
  rakats: string;
  color: string;
  accent: string;
}

const PRAYERS: PrayerDef[] = [
  { id: 'fajr', name: 'Sabah', subtitle: '2 Sünnet + 2 Farz', icon: Sunrise, rakats: '4 Rekat', color: 'text-amber-500', accent: 'bg-amber-50 dark:bg-amber-950/30' },
  { id: 'dhuhr', name: 'Öğle', subtitle: '4 İlk Sünnet + 4 Farz + 2 Son Sünnet', icon: Sun, rakats: '10 Rekat', color: 'text-sky-500', accent: 'bg-sky-50 dark:bg-sky-950/30' },
  { id: 'asr', name: 'İkindi', subtitle: '4 Sünnet + 4 Farz', icon: CloudMoon, rakats: '8 Rekat', color: 'text-purple-500', accent: 'bg-purple-50 dark:bg-purple-950/30' },
  { id: 'maghrib', name: 'Akşam', subtitle: '3 Farz + 2 Sünnet', icon: Sunset, rakats: '5 Rekat', color: 'text-orange-500', accent: 'bg-orange-50 dark:bg-orange-950/30' },
  { id: 'isha', name: 'Yatsı', subtitle: '4 İlk Sünnet + 4 Farz + 2 Son Sünnet + 3 Vitir', icon: Moon, rakats: '13 Rekat', color: 'text-indigo-500', accent: 'bg-indigo-50 dark:bg-indigo-950/30' },
];

const NAFILE_PRAYERS = [
  { id: 'teheccud', name: 'Teheccüd', time: 'Gece', desc: 'Gecenin üçte birinde kılınan mübarek namaz', rakats: '2-8 Rekat', icon: Moon, color: 'text-indigo-500' },
  { id: 'israk', name: 'İşrak', time: 'Sabah / Kuşluk Başı', desc: 'Güneş doğup 45 dk geçtikten sonra', rakats: '2 Rekat', icon: Sunrise, color: 'text-amber-500' },
  { id: 'duha', name: 'Kuşluk (Duha)', time: 'Öğle Öncesi', desc: 'Güneşin yükseldiği kuşluk vaktinde', rakats: '4-8 Rekat', icon: Sun, color: 'text-emerald-500' },
  { id: 'evvabin', name: 'Evvabin', time: 'Akşam Sonrası', desc: 'Akşam namazından hemen sonra', rakats: '6 Rekat', icon: Sunset, color: 'text-orange-500' },
  { id: 'sukur', name: 'Şükür / Hacet', time: 'Her Zaman', desc: 'Şükretmek veya bir murat için', rakats: '2 Rekat', icon: Sparkles, color: 'text-cyan-500' },
];

const CITIES = [
  { id: 'istanbul', name: 'İstanbul', lat: 41.0082, lng: 28.9784, baseOffset: 0 },
  { id: 'ankara', name: 'Ankara', lat: 39.9334, lng: 32.8597, baseOffset: -14 },
  { id: 'izmir', name: 'İzmir', lat: 38.4237, lng: 27.1428, baseOffset: 8 },
  { id: 'bursa', name: 'Bursa', lat: 40.1885, lng: 29.0610, baseOffset: 1 },
  { id: 'antalya', name: 'Antalya', lat: 36.8969, lng: 30.7133, baseOffset: -3 },
  { id: 'konya', name: 'Konya', lat: 37.8746, lng: 32.4932, baseOffset: -7 },
  { id: 'adana', name: 'Adana', lat: 37.0000, lng: 35.3213, baseOffset: -16 },
  { id: 'gaziantep', name: 'Gaziantep', lat: 37.0662, lng: 37.3833, baseOffset: -22 },
  { id: 'kayseri', name: 'Kayseri', lat: 38.7205, lng: 35.4826, baseOffset: -14 },
  { id: 'trabzon', name: 'Trabzon', lat: 41.0027, lng: 39.7168, baseOffset: -26 },
  { id: 'diyarbakir', name: 'Diyarbakır', lat: 37.9144, lng: 40.2306, baseOffset: -30 },
  { id: 'samsun', name: 'Samsun', lat: 41.2867, lng: 36.3300, baseOffset: -16 },
];

const DHIKR_PRESETS = [
  { id: 'subhanallah', text: 'سُبْحَانَ اللَّهِ', tr: 'Sübhanallâh', desc: 'Allah her türlü noksanlıktan uzaktır', target: 33 },
  { id: 'alhamdulillah', text: 'الْحَمْدُ لِلَّهِ', tr: 'Elhamdülillâh', desc: 'Hamd ve övgü yalnızca Allah’adır', target: 33 },
  { id: 'allahuakbar', text: 'اللَّهُ أَكْبَرُ', tr: 'Allâhuekber', desc: 'Allah her şeyden büyüktür', target: 33 },
  { id: 'tevhid', text: 'لاَ إِلٰهَ إِلاَّ اللَّهُ', tr: 'Lâ ilâhe illallâh', desc: 'Allah’tan başka ilah yoktur', target: 100 },
  { id: 'istigfar', text: 'أَسْتَغْفِرُ اللَّهَ', tr: 'Estağfirullâh', desc: 'Allah’tan bağışlanma dilerim', target: 100 },
  { id: 'salavat', text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', tr: 'Allâhümme Salli Alâ Muhammed', desc: 'Peygamberimize salat ve selam olsun', target: 100 },
  { id: 'lahavle', text: 'لاَ حَوْلَ وَلاَ قُوَّةَ إِلاَّ بِاللَّهِ', tr: 'Lâ havle velâ kuvvete illâ billâh', desc: 'Güç ve kuvvet ancak Allah’ındır', target: 100 },
  { id: 'serbest', text: 'Zikir & Tesbih', tr: 'Serbest Zikir', desc: 'Kendi hedefini belirle', target: 99 },
];

function calculatePrayerTimes(cityId: string, targetDate: Date = new Date()) {
  const city = CITIES.find(c => c.id === cityId) || CITIES[0];
  const startOfYearDate = new Date(targetDate.getFullYear(), 0, 0);
  const diff = targetDate.getTime() - startOfYearDate.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);

  const declination = 23.45 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const seasonalMinutes = Math.round(declination * 2.2);

  let fajrMin = 5 * 60 + 15 - seasonalMinutes + city.baseOffset;
  let sunriseMin = 6 * 60 + 40 - seasonalMinutes + city.baseOffset;
  let dhuhrMin = 13 * 60 + 10 + city.baseOffset;
  let asrMin = 16 * 60 + 45 + seasonalMinutes + city.baseOffset;
  let maghribMin = 19 * 60 + 35 + seasonalMinutes + city.baseOffset;
  let ishaMin = 21 * 60 + 0 + seasonalMinutes + city.baseOffset;

  const toTimeString = (minutes: number) => {
    const norm = (minutes + 1440) % 1440;
    const h = Math.floor(norm / 60).toString().padStart(2, '0');
    const m = (norm % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  return [
    { id: 'fajr', name: 'İmsak / Sabah', time: toTimeString(fajrMin), minutes: fajrMin },
    { id: 'sunrise', name: 'Güneş', time: toTimeString(sunriseMin), minutes: sunriseMin },
    { id: 'dhuhr', name: 'Öğle', time: toTimeString(dhuhrMin), minutes: dhuhrMin },
    { id: 'asr', name: 'İkindi', time: toTimeString(asrMin), minutes: asrMin },
    { id: 'maghrib', name: 'Akşam', time: toTimeString(maghribMin), minutes: maghribMin },
    { id: 'isha', name: 'Yatsı', time: toTimeString(ishaMin), minutes: ishaMin },
  ];
}

function getEstimatedHijriDate(date: Date): string {
  const gregorianYear = date.getFullYear();
  const gregorianMonth = date.getMonth() + 1;
  const gregorianDay = date.getDate();

  const jd = Math.floor((1461 * (gregorianYear + 4800 + Math.floor((gregorianMonth - 14) / 12))) / 4)
    + Math.floor((367 * (gregorianMonth - 2 - 12 * (Math.floor((gregorianMonth - 14) / 12)))) / 12)
    - Math.floor((3 * (Math.floor((gregorianYear + 4900 + Math.floor((gregorianMonth - 14) / 12)) / 100))) / 4)
    + gregorianDay - 32075;

  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = (Math.floor((10985 - l) / 5316)) * (Math.floor((50 * l) / 17719)) + (Math.floor(l / 5670)) * (Math.floor((43 * l) / 15238));
  l = l - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50)) - (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
  const hijriMonth = Math.floor((24 * l) / 709);
  const hijriDay = l - Math.floor((709 * hijriMonth) / 24);
  const hijriYear = 30 * n + j - 30;

  const hijriMonths = [
    'Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir',
    'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'
  ];

  const monthName = hijriMonths[(hijriMonth - 1) % 12] || 'Ramazan';
  return `${hijriDay} ${monthName} ${hijriYear}`;
}

export default function PrayersPage() {
  const { user, familyMembers } = useAuth();
  const { toast } = useToast();

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('istanbul');
  const [activeTab, setActiveTab] = useState<'daily' | 'nafile' | 'dhikr' | 'kaza'>('daily');
  const [loading, setLoading] = useState(true);

  const [prayerData, setPrayerData] = useState<any>({
    completions: {},
    congregations: {},
    nafileCompletions: {},
    kazaCounters: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 },
    dhikrStats: { totalCount: 0 },
  });

  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isDhikrSelectModalOpen, setIsDhikrSelectModalOpen] = useState(false);

  // Dhikr Counter State
  const [currentDhikrIndex, setCurrentDhikrIndex] = useState(0);
  const [dhikrCount, setDhikrCount] = useState(0);
  const [dhikrLaps, setDhikrLaps] = useState(0);

  const activeDhikr = DHIKR_PRESETS[currentDhikrIndex];
  const dateKey = format(selectedDate, 'yyyy-MM-dd');

  const currentTargetMemberId = selectedMember?.id || user?.uid || '';

  useEffect(() => {
    if (familyMembers.length > 0 && !selectedMember) {
      setSelectedMember(familyMembers[0]);
    }
  }, [familyMembers, selectedMember]);

  useEffect(() => {
    if (!currentTargetMemberId) return;

    setLoading(true);
    const docRef = doc(db, 'prayerProgress', currentTargetMemberId);
    const unsubscribe = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setPrayerData({
          completions: data.completions || {},
          congregations: data.congregations || {},
          nafileCompletions: data.nafileCompletions || {},
          kazaCounters: data.kazaCounters || { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 },
          dhikrStats: data.dhikrStats || { totalCount: 0 },
        });
      } else {
        setPrayerData({
          completions: {},
          congregations: {},
          nafileCompletions: {},
          kazaCounters: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 },
          dhikrStats: { totalCount: 0 },
        });
      }
      setLoading(false);
    }, (err) => {
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentTargetMemberId]);

  const prayerTimes = useMemo(() => {
    return calculatePrayerTimes(selectedCity, selectedDate);
  }, [selectedCity, selectedDate]);

  const selectedCityObj = CITIES.find(c => c.id === selectedCity) || CITIES[0];
  const hijriDateStr = getEstimatedHijriDate(selectedDate);

  const handleTogglePrayer = async (prayerName: string) => {
    if (!currentTargetMemberId) return;
    const currentList: string[] = prayerData.completions[dateKey] || [];
    const isCompleted = currentList.includes(prayerName);
    const updatedList = isCompleted
      ? currentList.filter(p => p !== prayerName)
      : [...currentList, prayerName];

    const updatedCompletions = { ...prayerData.completions, [dateKey]: updatedList };
    setPrayerData((prev: any) => ({ ...prev, completions: updatedCompletions }));

    try {
      await setDoc(doc(db, 'prayerProgress', currentTargetMemberId), {
        memberId: currentTargetMemberId,
        completions: updatedCompletions,
      }, { merge: true });
      toast({
        title: isCompleted ? "Namaz İptal Edildi" : "Namaz Kılındı! 🤲",
        description: `${prayerName} namazı güncellendi.`
      });
    } catch (e) {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleToggleNafile = async (nafileId: string) => {
    if (!currentTargetMemberId) return;
    const currentList: string[] = prayerData.nafileCompletions[dateKey] || [];
    const isCompleted = currentList.includes(nafileId);
    const updatedList = isCompleted
      ? currentList.filter(id => id !== nafileId)
      : [...currentList, nafileId];

    const updatedNafile = { ...prayerData.nafileCompletions, [dateKey]: updatedList };
    setPrayerData((prev: any) => ({ ...prev, nafileCompletions: updatedNafile }));

    try {
      await setDoc(doc(db, 'prayerProgress', currentTargetMemberId), {
        memberId: currentTargetMemberId,
        nafileCompletions: updatedNafile,
      }, { merge: true });
    } catch (e) {}
  };

  const handleKazaChange = async (key: string, delta: number) => {
    if (!currentTargetMemberId) return;
    const current = prayerData.kazaCounters[key] || 0;
    const nextVal = Math.max(0, current + delta);
    const updatedKaza = { ...prayerData.kazaCounters, [key]: nextVal };

    setPrayerData((prev: any) => ({ ...prev, kazaCounters: updatedKaza }));
    try {
      await setDoc(doc(db, 'prayerProgress', currentTargetMemberId), {
        memberId: currentTargetMemberId,
        kazaCounters: updatedKaza,
      }, { merge: true });
    } catch (e) {}
  };

  const handleIncrementDhikr = () => {
    const nextCount = dhikrCount + 1;
    if (nextCount >= activeDhikr.target) {
      setDhikrCount(0);
      setDhikrLaps(prev => prev + 1);
      toast({ title: "Tebrikler! 🎉", description: `${activeDhikr.tr} zikri (${activeDhikr.target}) tamamlandı.` });
    } else {
      setDhikrCount(nextCount);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 font-sans pb-24">
      {/* Header */}
      <div className="bg-white/80 dark:bg-[#0d131f]/80 backdrop-blur-xl border-b border-slate-200 dark:border-white/5 sticky top-0 z-40 px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md">
              <Moon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight">Namaz & Zikir Vakti</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-emerald-500" /> {format(selectedDate, "dd MMMM yyyy EEEE", { locale: tr })} • <span className="text-emerald-600 dark:text-emerald-400 font-bold">{hijriDateStr}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsCityModalOpen(true)}
            className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 px-3.5 py-2 rounded-2xl text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
          >
            <MapPin className="w-4 h-4 text-emerald-500" />
            <span>{selectedCityObj.name}</span>
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-6 mt-6 space-y-6">
        {/* Family Member Chips */}
        {familyMembers.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {familyMembers.map((m) => {
              const isSelected = selectedMember?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedMember(m)}
                  className={cn(
                    "px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all shrink-0 cursor-pointer",
                    isSelected
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20 scale-105"
                      : "bg-white dark:bg-[#131926] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/10"
                  )}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color || '#10b981' }} />
                  {m.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Tab Selector */}
        <div className="bg-slate-200/60 dark:bg-white/5 p-1 rounded-2xl flex max-w-2xl mx-auto">
          <button
            onClick={() => setActiveTab('daily')}
            className={cn("flex-1 py-2.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer", activeTab === 'daily' ? "bg-white dark:bg-[#131926] shadow-sm text-emerald-600 dark:text-emerald-400" : "text-slate-500")}
          >
            🕌 5 Vakit
          </button>
          <button
            onClick={() => setActiveTab('nafile')}
            className={cn("flex-1 py-2.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer", activeTab === 'nafile' ? "bg-white dark:bg-[#131926] shadow-sm text-emerald-600 dark:text-emerald-400" : "text-slate-500")}
          >
            ✨ Nafile
          </button>
          <button
            onClick={() => setActiveTab('dhikr')}
            className={cn("flex-1 py-2.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer", activeTab === 'dhikr' ? "bg-white dark:bg-[#131926] shadow-sm text-emerald-600 dark:text-emerald-400" : "text-slate-500")}
          >
            📿 Zikirmatik
          </button>
          <button
            onClick={() => setActiveTab('kaza')}
            className={cn("flex-1 py-2.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer", activeTab === 'kaza' ? "bg-white dark:bg-[#131926] shadow-sm text-emerald-600 dark:text-emerald-400" : "text-slate-500")}
          >
            ⏳ Kaza
          </button>
        </div>

        {/* TAB 1: 5 VAKİT NAMAZ */}
        {activeTab === 'daily' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Prayer Times Card */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 bg-white dark:bg-[#131926] p-4 md:p-5 rounded-3xl border border-slate-200 dark:border-white/5 shadow-sm">
              <div className="hidden lg:flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-white/5">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">Vakit Saatleri</h3>
                  <p className="text-[11px] font-semibold text-slate-500">{selectedCityObj.name}</p>
                </div>
                <Clock className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="grid grid-cols-6 lg:grid-cols-2 gap-2 lg:gap-3 text-center">
                {prayerTimes.map((pt) => (
                  <div key={pt.id} className="space-y-1 lg:p-3 lg:rounded-2xl lg:bg-slate-50 lg:dark:bg-white/5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">{pt.name}</p>
                    <p className="text-xs sm:text-sm lg:text-base font-black text-slate-800 dark:text-slate-200">{pt.time}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 5 Vakit Cards */}
            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {PRAYERS.map((p) => {
                const IconComponent = p.icon;
                const completedList: string[] = prayerData.completions[dateKey] || [];
                const isCompleted = completedList.includes(p.name);

                return (
                  <div
                    key={p.id}
                    onClick={() => handleTogglePrayer(p.name)}
                    className={cn(
                      "p-5 rounded-3xl border transition-all cursor-pointer flex items-center justify-between group hover:-translate-y-0.5",
                      isCompleted
                        ? "bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 shadow-sm"
                        : "bg-white dark:bg-[#131926] border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                    )}
                  >
                    <div className="flex items-center gap-4 min-w-0 pr-2">
                      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center font-bold shrink-0", p.accent, p.color)}>
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">{p.name} Namazı</h3>
                          <Badge variant="outline" className="text-[10px] rounded-full shrink-0">{p.rakats}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 line-clamp-2">{p.subtitle}</p>
                      </div>
                    </div>

                    <div className={cn(
                      "w-9 h-9 rounded-2xl flex items-center justify-center border-2 transition-all shrink-0",
                      isCompleted
                        ? "bg-emerald-500 border-emerald-500 text-white scale-110 shadow-sm"
                        : "border-slate-200 dark:border-white/10 group-hover:border-emerald-400"
                    )}>
                      {isCompleted && <Check className="w-5 h-5 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: NAFİLE NAMAZLAR */}
        {activeTab === 'nafile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {NAFILE_PRAYERS.map((n) => {
              const IconComp = n.icon;
              const completedList: string[] = prayerData.nafileCompletions[dateKey] || [];
              const isCompleted = completedList.includes(n.id);

              return (
                <div
                  key={n.id}
                  onClick={() => handleToggleNafile(n.id)}
                  className={cn(
                    "p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between space-y-4",
                    isCompleted
                      ? "bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 shadow-sm"
                      : "bg-white dark:bg-[#131926] border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-10 h-10 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center", n.color)}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base">{n.name} Namazı</h4>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{n.time} • {n.rakats}</span>
                      </div>
                    </div>
                    <div className={cn(
                      "w-7 h-7 rounded-xl flex items-center justify-center border-2 transition-all",
                      isCompleted ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-200 dark:border-white/10"
                    )}>
                      {isCompleted && <Check className="w-4 h-4 stroke-[3]" />}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{n.desc}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: ZİKİRMATİK */}
        {activeTab === 'dhikr' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Active Dhikr Selector Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 md:p-8 rounded-3xl shadow-xl flex flex-col justify-between gap-6">
              <div>
                <p className="text-xs font-bold text-emerald-100 uppercase tracking-widest">Seçili Zikir</p>
                <h3 className="text-2xl md:text-3xl font-black mt-1">{activeDhikr.tr}</h3>
                <p className="text-xl md:text-2xl font-medium opacity-90 mt-2">{activeDhikr.text}</p>
                <p className="text-xs md:text-sm text-emerald-100/80 mt-3 font-medium">{activeDhikr.desc}</p>
              </div>

              <Button
                variant="secondary"
                onClick={() => setIsDhikrSelectModalOpen(true)}
                className="w-full sm:w-auto self-start rounded-2xl bg-white/20 hover:bg-white/30 text-white border border-white/30 font-bold text-xs px-5 py-2.5"
              >
                Zikir Değiştir
              </Button>
            </div>

            {/* Interactive Dhikr Counter */}
            <div className="lg:col-span-7 bg-white dark:bg-[#131926] rounded-3xl p-8 border border-slate-200 dark:border-white/5 shadow-sm text-center flex flex-col items-center justify-center space-y-6">
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Tur</p>
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{dhikrLaps}</p>
                </div>
                <div className="w-px h-8 bg-slate-200 dark:bg-white/10" />
                <div className="text-center">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Hedef</p>
                  <p className="text-2xl font-black text-slate-700 dark:text-slate-300">{activeDhikr.target}</p>
                </div>
              </div>

              {/* Big Tap Button */}
              <button
                onClick={handleIncrementDhikr}
                className="w-48 h-48 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white flex flex-col items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer border-4 border-white/30"
              >
                <span className="text-6xl font-black tracking-tight">{dhikrCount}</span>
                <span className="text-xs font-bold opacity-80 uppercase tracking-widest mt-2">Tıkla</span>
              </button>

              <Button
                variant="ghost"
                onClick={() => { setDhikrCount(0); setDhikrLaps(0); }}
                className="rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <RotateCcw className="w-4 h-4 mr-2" /> Sayacı Sıfırla
              </Button>
            </div>
          </div>
        )}

        {/* TAB 4: KAZA NAMAZLARI */}
        {activeTab === 'kaza' && (
          <div className="bg-white dark:bg-[#131926] p-6 rounded-3xl border border-slate-200 dark:border-white/5 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Kaza Namazı Takibi</h3>
              <p className="text-xs text-slate-500 font-medium">Eksik namazlarınızı takip edin ve kıldıkça düşürün.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: 'fajr', label: 'Sabah Kazası' },
                { key: 'dhuhr', label: 'Öğle Kazası' },
                { key: 'asr', label: 'İkindi Kazası' },
                { key: 'maghrib', label: 'Akşam Kazası' },
                { key: 'isha', label: 'Yatsı Kazası' },
                { key: 'witr', label: 'Vitir Kazası' },
              ].map((item) => {
                const count = prayerData.kazaCounters[item.key] || 0;

                return (
                  <div key={item.key} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
                    <span className="font-bold text-sm">{item.label}</span>
                    <div className="flex items-center gap-3">
                      <Button size="icon" variant="outline" className="h-9 w-9 rounded-xl" onClick={() => handleKazaChange(item.key, -1)} disabled={count <= 0}>
                        <Minus className="w-4 h-4" />
                      </Button>
                      <span className="font-black text-base w-8 text-center">{count}</span>
                      <Button size="icon" variant="outline" className="h-9 w-9 rounded-xl" onClick={() => handleKazaChange(item.key, 1)}>
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* City Select Dialog */}
      <Dialog open={isCityModalOpen} onOpenChange={setIsCityModalOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-[#131926] border-0 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Şehir Seçin</DialogTitle>
            <DialogDescription>Namaz vakitlerinin hesaplanacağı şehri seçin.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 mt-4 max-h-80 overflow-y-auto pr-1">
            {CITIES.map((c) => (
              <button
                key={c.id}
                onClick={() => { setSelectedCity(c.id); setIsCityModalOpen(false); }}
                className={cn(
                  "p-3 rounded-2xl text-left text-sm font-bold border transition-colors cursor-pointer",
                  selectedCity === c.id
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-600 dark:text-emerald-400"
                    : "bg-slate-50 dark:bg-white/5 border-slate-100 dark:border-white/5 text-slate-700 dark:text-slate-300 hover:bg-slate-100"
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dhikr Select Dialog */}
      <Dialog open={isDhikrSelectModalOpen} onOpenChange={setIsDhikrSelectModalOpen}>
        <DialogContent className="sm:max-w-lg bg-white dark:bg-[#131926] border-0 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Zikir Seçin</DialogTitle>
            <DialogDescription>Çekmek istediğiniz zikri veya tesbihatı seçin.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 mt-4 max-h-96 overflow-y-auto pr-1">
            {DHIKR_PRESETS.map((d, index) => (
              <div
                key={d.id}
                onClick={() => { setCurrentDhikrIndex(index); setDhikrCount(0); setDhikrLaps(0); setIsDhikrSelectModalOpen(false); }}
                className={cn(
                  "p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between",
                  currentDhikrIndex === index
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                    : "bg-slate-50 dark:bg-white/5 border-slate-100 dark:border-white/5 hover:bg-slate-100"
                )}
              >
                <div>
                  <h4 className="font-extrabold text-sm">{d.tr}</h4>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">{d.desc}</p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-bold font-serif">{d.text}</span>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">Hedef: {d.target}</p>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
