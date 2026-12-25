"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  addDays,
  format,
  startOfWeek,
  isSameMonth,
  isToday,
  isWithinInterval,
  isAfter,
  parseISO,
  compareAsc,
  startOfMonth,
  addMonths,
  differenceInDays,
  isSameDay,
  getDate,
  getMonth,
  startOfDay,
  isBefore,
  addYears,
  setDate,
  addWeeks,
} from "date-fns";
import { tr } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Trash2,
  Edit,
  Clock,
  MoreHorizontal,
  Search,
  Zap,
  ArrowLeft,
  Bell,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CalendarEvent, Bill } from "@/lib/data";
import {
  onCalendarEventsUpdate,
  deleteCalendarEvent,
  updateCalendarEvent,
  onBillsUpdate,
} from "@/lib/dataService";
import { NewEventForm } from "@/components/new-event-form";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const CATEGORY_EMOJI: Record<string, string> = {
  "Doğum Günü": "🎂",
  Fatura: "💳",
  Sağlık: "🏥",
  Okul: "🎓",
  Aile: "👨‍👩‍👧‍👦",
  Tatil: "✈️",
  İbadet: "🕌",
  Genel: "📌",
};

const DaysLeftBadge = ({ days }: { days: number }) => {
  if (days < 0)
    return (
      <Badge
        variant="secondary"
        className="px-2 bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-500/30 text-[10px] uppercase font-bold"
      >
        Geçti
      </Badge>
    );
  if (days === 0)
    return (
      <Badge className="bg-emerald-500 text-white px-2 animate-pulse text-[10px] uppercase font-bold">
        Bugün!
      </Badge>
    );
  if (days === 1)
    return <Badge className="bg-amber-500 text-white px-2 text-[10px] uppercase font-bold">Yarın</Badge>;
  if (days <= 3)
    return (
      <Badge
        variant="secondary"
        className="px-2 bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30 text-[10px] uppercase font-bold"
      >
        {days} gün
      </Badge>
    );
  return (
    <Badge
      variant="outline"
      className="border-slate-200 dark:border-white/15 text-slate-500 dark:text-slate-300 font-bold text-[10px] uppercase bg-slate-50 dark:bg-white/5"
    >
      {days} gün var
    </Badge>
  );
};

export default function CalendarPage() {
  const router = useRouter();
  const [currentDate, setCurrentDate] = React.useState(new Date());
  const [selectedDate, setSelectedDate] = React.useState(new Date());
  const [calendarEvents, setCalendarEvents] = React.useState<CalendarEvent[]>([]);
  const [bills, setBills] = React.useState<Bill[]>([]);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingEvent, setEditingEvent] = React.useState<CalendarEvent | null>(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterType, setFilterType] = React.useState<"all" | "recurring" | "one-time">("all");
  const [viewMode, setViewMode] = React.useState<"month" | "week" | "day">("month");

  const { toast } = useToast();

  React.useEffect(() => {
    const unsubscribeEvents = onCalendarEventsUpdate(setCalendarEvents);
    const unsubscribeBills = onBillsUpdate(setBills);
    return () => {
      unsubscribeEvents();
      unsubscribeBills();
    };
  }, []);

  const { upcomingEvents, monthlyStats } = React.useMemo(() => {
    const today = startOfDay(new Date());

    const processedEvents = calendarEvents.map((e) => {
      const originalDate = parseISO(e.startDate);
      let nextOccurrence = originalDate;

      if (isBefore(originalDate, today)) {
        if (e.recurrence === "monthly") {
          const currentMonthDate = setDate(
            new Date(today.getFullYear(), today.getMonth(), 1),
            getDate(originalDate)
          );
          nextOccurrence = isBefore(currentMonthDate, today)
            ? addMonths(currentMonthDate, 1)
            : currentMonthDate;
        } else if (e.recurrence === "yearly") {
          const currentYearDate = new Date(
            today.getFullYear(),
            getMonth(originalDate),
            getDate(originalDate)
          );
          nextOccurrence = isBefore(currentYearDate, today)
            ? addYears(currentYearDate, 1)
            : currentYearDate;
        }
      }

      return {
        ...e,
        displayDate: nextOccurrence,
        daysLeft: differenceInDays(nextOccurrence, today),
      };
    });

    const virtualBillEvents = bills
      .filter((b) => !b.isPaid)
      .map((b) => {
        const originalDate = parseISO(b.dueDate);
        return {
          id: `bill-${b.id}`,
          title: `${b.title} (Fatura)`,
          startDate: b.dueDate,
          category: "Fatura",
          recurrence: "one-time" as const,
          color: "bg-rose-500 text-white border-rose-600",
          displayDate: originalDate,
          daysLeft: differenceInDays(originalDate, today),
          reminderMinutes: 0,
          startTime: undefined,
          endTime: undefined,
          isVirtual: true,
        };
      });

    const allEvents = [...processedEvents, ...virtualBillEvents];

    const filtered = allEvents
      .filter((e) => {
        const matchesSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesType =
          filterType === "all"
            ? true
            : filterType === "recurring"
            ? e.recurrence === "monthly" || e.recurrence === "yearly"
            : e.recurrence === "one-time";
        const isNotPast =
          e.recurrence === "one-time"
            ? isAfter(e.displayDate, today) || isSameDay(e.displayDate, today)
            : true;

        return matchesSearch && matchesType && isNotPast;
      })
      .sort((a, b) => compareAsc(a.displayDate, b.displayDate));

    return {
      upcomingEvents: filtered,
      monthlyStats: {
        total: filtered.length,
        thisMonth: filtered.filter((e) => isSameMonth(e.displayDate, new Date())).length,
      },
    };
  }, [calendarEvents, bills, searchQuery, filterType]);

  const displayedDaysMonth = React.useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    return Array.from({ length: 42 }, (_, i) => addDays(startDate, i));
  }, [currentDate]);

  const displayedDaysWeek = React.useMemo(() => {
    const startDate = startOfWeek(currentDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(startDate, i));
  }, [currentDate]);

  const getEventsForDay = (day: Date) => {
    const normalEvents = calendarEvents.filter((event) => {
      const eventStartDate = parseISO(event.startDate);
      if (isBefore(day, startOfDay(eventStartDate))) return false;
      switch (event.recurrence) {
        case "one-time":
          if (event.endDate) {
            const eventEndDate = parseISO(event.endDate);
            return isWithinInterval(day, {
              start: startOfDay(eventStartDate),
              end: startOfDay(eventEndDate),
            });
          }
          return isSameDay(eventStartDate, day);
        case "monthly":
          return getDate(eventStartDate) === getDate(day);
        case "yearly":
          return getDate(eventStartDate) === getDate(day) && getMonth(eventStartDate) === getMonth(day);
        default:
          return false;
      }
    });

    const virtualBillEvents = bills
      .filter((b) => !b.isPaid)
      .map((b) => ({
        id: `bill-${b.id}`,
        title: `${b.title} (Fatura)`,
        startDate: b.dueDate,
        category: "Fatura",
        recurrence: "one-time" as const,
        color: "bg-rose-500 text-white border-rose-600",
        isVirtual: true,
      }))
      .filter((event) => {
        const eventStartDate = parseISO(event.startDate);
        if (isBefore(day, startOfDay(eventStartDate))) return false;
        return isSameDay(eventStartDate, day);
      });

    return [...normalEvents, ...virtualBillEvents];
  };

  const handlePrev = () => {
    if (viewMode === "month") setCurrentDate((d) => addMonths(d, -1));
    else if (viewMode === "week") setCurrentDate((d) => addWeeks(d, -1));
    else setCurrentDate((d) => addDays(d, -1));
  };
  const handleNext = () => {
    if (viewMode === "month") setCurrentDate((d) => addMonths(d, 1));
    else if (viewMode === "week") setCurrentDate((d) => addWeeks(d, 1));
    else setCurrentDate((d) => addDays(d, 1));
  };
  const handleToday = () => {
    const t = new Date();
    setCurrentDate(t);
    setSelectedDate(t);
  };

  const handleDeleteEvent = async (eventId: string) => {
    try {
      await deleteCalendarEvent(eventId);
      toast({ title: "Etkinlik silindi" });
    } catch {
      toast({ title: "Hata", description: "Bir sorun oluştu.", variant: "destructive" });
    }
  };

  const weekHeaderDays = Array.from({ length: 7 }).map((_, i) =>
    addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i)
  );

  const handleDragStart = (e: React.DragEvent, eventId: string) => {
    e.dataTransfer.setData("eventId", eventId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = async (e: React.DragEvent, targetDate: Date) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData("eventId");
    if (!eventId) return;
    const event = calendarEvents.find((ev) => ev.id === eventId);
    if (event && event.recurrence === "one-time") {
      const newDateStr = format(targetDate, "yyyy-MM-dd");
      if (event.startDate !== newDateStr) {
        try {
          await updateCalendarEvent(eventId, { startDate: newDateStr });
          toast({ title: "Tarih güncellendi" });
        } catch {
          toast({ title: "Hata", variant: "destructive" });
        }
      }
    }
  };

  const renderMonthView = () => (
    <div className="px-1 md:px-2">
      <div className="grid grid-cols-7 mb-2">
        {weekHeaderDays.map((day) => (
          <div
            key={day.toISOString()}
            className="text-center text-[10px] md:text-xs font-black uppercase tracking-widest py-2 text-slate-400"
          >
            {format(day, "EEE", { locale: tr })}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {displayedDaysMonth.map((day) => {
          const dayEvents = getEventsForDay(day);
          const isSelected = isSameDay(day, selectedDate);
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isDayToday = isToday(day);
          const hasEvents = dayEvents.length > 0;

          return (
            <div
              key={day.toString()}
              onClick={() => setSelectedDate(day)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, day)}
              className={cn(
                "aspect-[1/1.2] sm:aspect-square rounded-[14px] md:rounded-2xl flex flex-col p-1 cursor-pointer transition-all duration-200 relative border",
                !isCurrentMonth ? "opacity-30 border-transparent" : "border-transparent",
                hasEvents && !isSelected && "bg-slate-50 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10",
                isDayToday && !isSelected && "ring-2 ring-indigo-500 bg-indigo-50 dark:bg-indigo-500/20",
                isSelected
                  ? "bg-indigo-50 dark:bg-indigo-500/25 border-indigo-300 dark:border-indigo-400 shadow-md z-10"
                  : "hover:bg-slate-100 dark:hover:bg-white/5"
              )}
            >
              <span
                className={cn(
                  "text-xs md:text-sm font-black text-center mt-1",
                  isSelected || isDayToday
                    ? "text-indigo-600 dark:text-indigo-300"
                    : "text-slate-700 dark:text-slate-200"
                )}
              >
                {format(day, "d")}
              </span>

              <div className="flex-1 flex flex-col gap-1 overflow-hidden mt-1 px-0.5">
                {dayEvents.slice(0, 3).map((ev, i) => (
                  <div
                    key={i}
                    draggable
                    onDragStart={(e) => handleDragStart(e, ev.id)}
                    className={cn(
                      "w-full text-[9px] md:text-[10px] font-bold px-1 py-0.5 rounded-md truncate cursor-grab active:cursor-grabbing",
                      ev.recurrence === "one-time"
                        ? ev.color || "bg-indigo-500 text-white"
                        : "bg-fuchsia-600 text-white"
                    )}
                  >
                    {ev.title}
                  </div>
                ))}
                {dayEvents.length > 3 && (
                  <div className="text-[8px] text-slate-400 font-bold text-center mt-auto">
                    +{dayEvents.length - 3}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderWeekView = () => (
    <div className="flex flex-col h-[560px] overflow-y-auto">
      <div className="grid grid-cols-8 sticky top-0 bg-white dark:bg-slate-900 z-20 border-b border-slate-200 dark:border-white/10">
        <div className="w-12 md:w-16" />
        {displayedDaysWeek.map((day) => (
          <div
            key={day.toISOString()}
            className={cn(
              "text-center py-3 border-l border-slate-100 dark:border-white/10",
              isToday(day) && "bg-indigo-50 dark:bg-indigo-500/15"
            )}
          >
            <p className="text-[10px] font-bold uppercase text-slate-400">
              {format(day, "EEE", { locale: tr })}
            </p>
            <p className={cn("text-lg font-black", isToday(day) ? "text-indigo-500" : "")}>
              {format(day, "d")}
            </p>
          </div>
        ))}
      </div>
      <div className="flex-1 relative">
        {Array.from({ length: 13 }).map((_, i) => (
          <div key={i} className="grid grid-cols-8 border-b border-slate-100 dark:border-white/5 h-16">
            <div className="w-12 md:w-16 flex items-start justify-center pt-2">
              <span className="text-[10px] font-bold text-slate-400">{i + 8}:00</span>
            </div>
            {displayedDaysWeek.map((day) => (
              <div
                key={`${day.toISOString()}-${i}`}
                className="border-l border-slate-100 dark:border-white/5"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, day)}
              />
            ))}
          </div>
        ))}
        <div className="absolute inset-0 grid grid-cols-8 pointer-events-none">
          <div className="w-12 md:w-16" />
          {displayedDaysWeek.map((day, dIdx) => (
            <div key={dIdx} className="relative pt-2 px-1 pointer-events-auto">
              {getEventsForDay(day).map((ev) => (
                <div
                  key={ev.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, ev.id)}
                  className={cn(
                    "mb-1 p-1 rounded-md text-[10px] font-bold cursor-grab leading-tight",
                    ev.recurrence === "one-time"
                      ? ev.color || "bg-indigo-500 text-white"
                      : "bg-fuchsia-600 text-white"
                  )}
                >
                  {ev.title}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderDayView = () => {
    const dayEvents = getEventsForDay(currentDate);
    return (
      <div className="flex flex-col h-[560px] overflow-y-auto">
        {Array.from({ length: 13 }).map((_, i) => (
          <div key={i} className="flex border-b border-slate-100 dark:border-white/5 min-h-[4rem]">
            <div className="w-16 flex justify-center pt-2 border-r border-slate-100 dark:border-white/5">
              <span className="text-[10px] font-bold text-slate-400">{i + 8}:00</span>
            </div>
            <div
              className="flex-1 p-2 flex flex-col gap-1"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, currentDate)}
            >
              {i === 0 &&
                dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className={cn(
                      "p-2.5 rounded-xl text-xs font-bold",
                      ev.recurrence === "one-time"
                        ? ev.color || "bg-indigo-500 text-white"
                        : "bg-fuchsia-600 text-white"
                    )}
                  >
                    {ev.title}
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* AURORA CALENDAR HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#1b1649] to-[#3b0a45] p-6 sm:p-8 text-white shadow-2xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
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
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-indigo-200">
                Bu Ay: {monthlyStats.thisMonth} · Toplam: {monthlyStats.total}
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight capitalize">
                {format(new Date(), "d MMMM, EEEE", { locale: tr })}
              </h1>
              <p className="text-sm text-indigo-100/80 font-medium mt-1">
                Aile ajandası, tekrarlayan tarihler ve yaklaşan faturalar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-52">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Etkinlik ara..."
                className="pl-9 rounded-xl h-10 bg-white/15 border-white/20 text-white placeholder:text-white/60"
              />
            </div>

            <div className="flex bg-white/15 p-1 rounded-xl border border-white/20 backdrop-blur">
              {(["month", "week", "day"] as const).map((vm) => (
                <button
                  key={vm}
                  onClick={() => setViewMode(vm)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-black rounded-lg transition-all",
                    viewMode === vm ? "bg-white text-indigo-700 shadow" : "text-white/80 hover:text-white"
                  )}
                >
                  {vm === "month" ? "Ay" : vm === "week" ? "Hafta" : "Gün"}
                </button>
              ))}
            </div>

            <Button
              onClick={() => {
                setEditingEvent(null);
                setIsFormDialogOpen(true);
              }}
              className="rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 font-black h-10"
            >
              <Plus className="w-4 h-4 mr-1" /> Yeni Ekle
            </Button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 md:gap-6">
        {/* LEFT: CALENDAR */}
        <div className="lg:col-span-8">
          <div className="p-3 md:p-5 rounded-[2rem] bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between px-2 md:px-4 py-3 border-b border-slate-100 dark:border-white/10 mb-3">
              <h2 className="text-lg md:text-xl font-black capitalize text-slate-900 dark:text-white">
                {viewMode === "month" && format(currentDate, "MMMM yyyy", { locale: tr })}
                {viewMode === "week" &&
                  `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), "d MMM", {
                    locale: tr,
                  })} - ${format(addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), 6), "d MMM", {
                    locale: tr,
                  })}`}
                {viewMode === "day" && format(currentDate, "d MMMM yyyy, EEEE", { locale: tr })}
              </h2>
              <div className="flex gap-1 bg-slate-100 dark:bg-white/5 rounded-full p-1 border border-slate-200 dark:border-white/10">
                <Button variant="ghost" size="icon" onClick={handlePrev} className="rounded-full w-8 h-8">
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <Button variant="ghost" size="sm" onClick={handleToday} className="rounded-full px-3 text-xs font-black">
                  Bugün
                </Button>
                <Button variant="ghost" size="icon" onClick={handleNext} className="rounded-full w-8 h-8">
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {viewMode === "month" && renderMonthView()}
            {viewMode === "week" && renderWeekView()}
            {viewMode === "day" && renderDayView()}
          </div>
        </div>

        {/* RIGHT: UPCOMING EVENTS */}
        <div className="lg:col-span-4 flex flex-col space-y-4">
          <div className="flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            {(
              [
                { key: "all", label: "Tümü" },
                { key: "recurring", label: "Düzenli" },
                { key: "one-time", label: "Tek Sefer" },
              ] as const
            ).map((ft) => (
              <button
                key={ft.key}
                onClick={() => setFilterType(ft.key)}
                className={cn(
                  "flex-1 py-2 text-xs font-black rounded-xl transition-all",
                  filterType === ft.key
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500"
                )}
              >
                {ft.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col flex-1 min-h-[500px] lg:h-[640px] overflow-hidden rounded-[2rem] bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-white/10 shadow-sm">
            <div className="p-4 md:p-5 border-b border-slate-100 dark:border-white/10 flex justify-between items-center">
              <h3 className="font-black text-lg">Yaklaşan Etkinlikler</h3>
              <Badge variant="secondary" className="font-black">
                {upcomingEvents.length} Plan
              </Badge>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-3 md:p-4 space-y-3">
                {upcomingEvents.length > 0 ? (
                  upcomingEvents.map((event) => (
                    <div
                      key={event.id}
                      onClick={() => setSelectedDate(event.displayDate)}
                      className="group relative rounded-2xl p-3 border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.04] hover:shadow-md cursor-pointer flex gap-3 transition-all"
                    >
                      <div
                        className={cn(
                          "flex flex-col items-center justify-center w-12 h-14 rounded-xl shrink-0 border",
                          event.recurrence === "one-time"
                            ? event.color || "bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-200"
                            : "bg-fuchsia-600 text-white border-fuchsia-700"
                        )}
                      >
                        <span className="text-lg font-black leading-none">
                          {format(event.displayDate, "d")}
                        </span>
                        <span className="text-[9px] uppercase font-bold mt-0.5">
                          {format(event.displayDate, "MMM", { locale: tr })}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="font-black truncate text-sm text-slate-900 dark:text-white pr-6">
                            {CATEGORY_EMOJI[event.category || "Genel"] || "📌"} {event.title}
                          </h4>
                          <DaysLeftBadge days={event.daysLeft} />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-semibold text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {event.recurrence === "one-time"
                              ? "Tek Sefer"
                              : event.recurrence === "monthly"
                              ? "Her Ay"
                              : "Her Yıl"}
                          </span>
                          {event.startTime && (
                            <span>
                              · {event.startTime}
                              {event.endTime ? ` - ${event.endTime}` : ""}
                            </span>
                          )}
                          {(event.reminderMinutes || 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                              <Bell className="w-3 h-3" /> Hatırlatıcı
                            </span>
                          )}
                        </div>
                      </div>

                      {!(event as any).isVirtual && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              className="h-8 w-8 p-0 rounded-full absolute top-2 right-2 md:opacity-0 md:group-hover:opacity-100"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40 rounded-2xl p-1.5">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingEvent(event as CalendarEvent);
                                setIsFormDialogOpen(true);
                              }}
                              className="cursor-pointer font-bold rounded-xl"
                            >
                              <Edit className="mr-2 h-4 w-4" /> Düzenle
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <DropdownMenuItem
                                  onSelect={(e) => e.preventDefault()}
                                  className="text-rose-600 cursor-pointer font-bold rounded-xl"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" /> Sil
                                </DropdownMenuItem>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="rounded-[2rem]">
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Emin misin?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Etkinlik takvimden kalıcı olarak silinecek.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="rounded-xl">İptal</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-rose-600 hover:bg-rose-700 rounded-xl"
                                    onClick={() => handleDeleteEvent(event.id)}
                                  >
                                    Sil
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-center space-y-2">
                    <CalendarIcon className="w-10 h-10 text-slate-400" />
                    <p className="font-black">Liste Boş</p>
                    <p className="text-sm text-slate-500">Yaklaşan etkinlik bulunamadı.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>

      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="w-[95%] sm:max-w-md rounded-[2rem] p-6">
          <DialogHeader className="text-left">
            <DialogTitle className="text-xl font-black flex items-center gap-2">
              {editingEvent ? (
                <Edit className="w-5 h-5 text-indigo-500" />
              ) : (
                <Zap className="w-5 h-5 text-amber-500" />
              )}
              {editingEvent ? "Etkinliği Düzenle" : "Yeni Etkinlik"}
            </DialogTitle>
            <DialogDescription>Gerekli bilgileri girerek takvime işle.</DialogDescription>
          </DialogHeader>
          <NewEventForm
            onSave={() => {
              setIsFormDialogOpen(false);
              setEditingEvent(null);
              toast({
                title: "Başarılı",
                description: editingEvent ? "Değişiklikler kaydedildi." : "Etkinlik oluşturuldu.",
              });
            }}
            initialData={editingEvent}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
