"use client";

import * as React from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import {
    BookOpen,
    BrainCircuit,
    Check,
    ChevronRight,
    Clock,
    Flame,
    Gamepad2,
    Heart,
    LayoutGrid,
    ListChecks,
    Sparkles,
    Trophy,
    Users,
    Youtube,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    updateTask,
    checkAndAwardBadges,
    updateFamilyMemberInFamily,
    updateHabitCompletion,
    updatePrayerProgress,
} from '@/lib/dataService';
import {
    FamilyMember,
    Task,
    UserLibrary,
    MemorizationProgress,
    MemorizationItem,
    Book as BookType,
    PrayerProgress,
    Video,
} from '@/lib/data';
import { Progress } from './ui/progress';
import { format, isToday, parseISO, subDays, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';

interface MemberDashboardCardProps {
    member: FamilyMember;
    tasks: Task[];
    userLibraries: UserLibrary[];
    books: BookType[];
    videos: Video[];
    memorizationItems: MemorizationItem[];
    memorizationProgress: MemorizationProgress[];
    prayerProgress: PrayerProgress[];
    expanded?: boolean;
}

type ModuleTab = 'overview' | 'tasks' | 'habits' | 'prayer' | 'reading' | 'videos' | 'memorization';

const roleThemes: Record<string, { badge: string; gradient: string; ring: string }> = {
    Baba: {
        badge: 'bg-blue-100/80 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-500/30',
        gradient: 'from-blue-500 to-indigo-600',
        ring: 'ring-blue-100 dark:ring-blue-500/20',
    },
    Anne: {
        badge: 'bg-pink-100/80 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-200/80 dark:border-pink-500/30',
        gradient: 'from-pink-500 to-purple-600',
        ring: 'ring-pink-100 dark:ring-pink-500/20',
    },
    'Kız Çocuk': {
        badge: 'bg-violet-100/80 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-500/30',
        gradient: 'from-violet-500 to-fuchsia-600',
        ring: 'ring-violet-100 dark:ring-violet-500/20',
    },
    'Erkek Çocuk': {
        badge: 'bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30',
        gradient: 'from-emerald-500 to-teal-600',
        ring: 'ring-emerald-100 dark:ring-emerald-500/20',
    },
    Bebek: {
        badge: 'bg-amber-100/80 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/30',
        gradient: 'from-amber-500 to-orange-500',
        ring: 'ring-amber-100 dark:ring-amber-500/20',
    },
};

const defaultRoleTheme = {
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    gradient: 'from-slate-500 to-slate-700',
    ring: 'ring-slate-100 dark:ring-slate-800',
};

const DAY_SHORT_TR: Record<number, string> = {
    0: 'Pz',
    1: 'Pt',
    2: 'Sa',
    3: 'Ça',
    4: 'Pe',
    5: 'Cu',
    6: 'Ct',
};

const safeParseDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const parsed = parseISO(dateStr);
    return isValid(parsed) ? parsed : null;
};

export function MemberDashboardCard({
    member,
    tasks,
    userLibraries,
    books,
    videos,
    memorizationItems,
    memorizationProgress,
    prayerProgress,
    expanded = false,
}: MemberDashboardCardProps) {
    const { toast } = useToast();
    const { familyId, familyMembers } = useAuth();

    const [isClient, setIsClient] = React.useState(false);
    const [activeTab, setActiveTab] = React.useState<ModuleTab>('overview');

    React.useEffect(() => {
        setIsClient(true);
    }, []);

    React.useEffect(() => {
        setActiveTab('overview');
    }, [member.id, expanded]);

    const todayKey = format(new Date(), 'yyyy-MM-dd');

    const {
        habits,
        habitsDoneToday,
        pendingTasks,
        readingBooks,
        pendingMemorization,
        todaysPrayers,
        prayersDoneToday,
        earnedFreeTimeMinutes,
        pendingVideos,
    } = React.useMemo(() => {
        const memberId = member.id;
        let completedActivityCount = 0;

        const memberTasks = tasks.filter((t) => t.assigneeId === memberId);

        const memberHabits = memberTasks.filter((t) => t.isRecurring);
        let habitDone = 0;
        memberHabits.forEach((habit) => {
            if (habit.completedDates?.includes(todayKey)) {
                completedActivityCount++;
                habitDone++;
            }
        });

        const otherTasks = memberTasks
            .filter((t) => !t.isRecurring && !t.completed)
            .sort((a, b) => {
                const da = safeParseDate(a.dueDate)?.getTime() ?? Infinity;
                const db = safeParseDate(b.dueDate)?.getTime() ?? Infinity;
                return da - db;
            });

        const memberLib = userLibraries.find((lib) => lib.memberId === memberId);
        const readingBooksData: (BookType & { progress?: number })[] = [];
        if (memberLib?.books) {
            memberLib.books
                .filter((libBook) => libBook.status === 'reading')
                .forEach((libBook) => {
                    const bookDetail = books.find((b) => b.id === libBook.bookId);
                    if (bookDetail) {
                        readingBooksData.push({ ...bookDetail, progress: libBook.progress });
                    }
                });
        }

        const memberProgress = memorizationProgress.filter((p) => p.memberId === memberId);
        const completedMemorizationIds = new Set(
            memberProgress
                .filter((p) => p.completed && p.completedAt && isClient && isToday(parseISO(p.completedAt)))
                .map((p) => p.itemId)
        );
        completedActivityCount += completedMemorizationIds.size;

        const pendingMemorizationData = memberProgress
            .filter((p) => !p.completed)
            .map((p) => memorizationItems.find((item) => item.id === p.itemId))
            .filter((item): item is MemorizationItem => !!item);

        const memberPrayerData = prayerProgress.find((p) => p.memberId === member.id);
        const todaysCompletions = memberPrayerData?.completions?.[todayKey] || [];
        completedActivityCount += todaysCompletions.length;

        const prayerTimes = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
        const todaysPrayersData = prayerTimes.map((prayer) => ({
            name: prayer,
            completed: todaysCompletions.includes(prayer),
        }));

        const memberVideos = videos.filter(
            (v) => v.assigneeId === memberId && (v.completedVideos || 0) < v.totalVideos
        );

        return {
            habits: memberHabits,
            habitsDoneToday: habitDone,
            pendingTasks: otherTasks,
            readingBooks: readingBooksData,
            pendingVideos: memberVideos,
            pendingMemorization: pendingMemorizationData,
            todaysPrayers: todaysPrayersData,
            prayersDoneToday: todaysCompletions.length,
            earnedFreeTimeMinutes: completedActivityCount * 15,
        };
    }, [member.id, tasks, userLibraries, books, videos, memorizationItems, memorizationProgress, prayerProgress, isClient, todayKey]);

    const handleTaskCompletion = async (task: Task) => {
        if (!familyId || !member) return;
        try {
            await updateTask(task.id, { completed: true });
            const xpChange = task.points || 0;
            await updateFamilyMemberInFamily(familyId, member.id, {
                xp: (member.xp || 0) + xpChange,
                completedTasks: (member.completedTasks || 0) + 1,
                level: Math.floor(((member.xp || 0) + xpChange) / 1000) + 1,
            });
            await checkAndAwardBadges(member.id, familyId, { type: 'task_completed', task });
            toast({ title: '🎉 Görev Tamamlandı!', description: `${xpChange} XP kazandın.` });
        } catch {
            toast({ title: 'Görev güncellenemedi', variant: 'destructive' });
        }
    };

    const handleHabitCompletion = async (habitId: string, day: Date) => {
        const habit = habits.find((h) => h.id === habitId);
        if (!habit) return;
        const dateKey = format(day, 'yyyy-MM-dd');
        const isCompleted = habit.completedDates?.includes(dateKey) || false;
        try {
            await updateHabitCompletion(habit.id, day, !isCompleted);
            if (!isCompleted) {
                toast({ title: '🎉 Süper!', description: `"${habit.title}" tamamlandı.` });
            }
        } catch {
            toast({ title: 'Alışkanlık güncellenemedi', variant: 'destructive' });
        }
    };

    const handlePrayerCompletion = async (prayerName: string) => {
        if (!familyId || !member) return;
        const memberPrayerData = prayerProgress.find((p) => p.memberId === member.id);
        const currentCompletions = memberPrayerData?.completions || {};
        const todaysCompletions = [...(currentCompletions[todayKey] || [])];

        let newTodaysCompletions: string[];
        let isCompleting = false;
        if (todaysCompletions.includes(prayerName)) {
            newTodaysCompletions = todaysCompletions.filter((p) => p !== prayerName);
        } else {
            newTodaysCompletions = [...todaysCompletions, prayerName];
            isCompleting = true;
        }

        const newCompletions = { ...currentCompletions, [todayKey]: newTodaysCompletions };
        try {
            await updatePrayerProgress(member.id, newCompletions);
            if (isCompleting) {
                const xpChange = 5;
                await updateFamilyMemberInFamily(familyId, member.id, {
                    xp: (member.xp || 0) + xpChange,
                    level: Math.floor(((member.xp || 0) + xpChange) / 1000) + 1,
                });
                toast({ title: '🎉 Harika!', description: `${prayerName} namazı kılındı. +${xpChange} XP` });
            }
        } catch {
            toast({ title: 'Namaz kaydedilemedi', variant: 'destructive' });
        }
    };

    const theme = roleThemes[member.role] || defaultRoleTheme;
    const lastSevenDays = React.useMemo(
        () => Array.from({ length: 7 }).map((_, i) => subDays(new Date(), i)).reverse(),
        []
    );

    if (member.id === 'house') {
        const houseTasks = tasks.filter(
            (t) => (t.category === 'Ev İşleri' || t.category === 'Görev') && !t.completed
        );
        if (houseTasks.length === 0) return null;

        return (
            <Link
                href="/tasks"
                className="block rounded-[2rem] border border-cyan-200/70 dark:border-cyan-800/50 bg-gradient-to-br from-cyan-50/90 to-sky-50/70 dark:from-cyan-950/30 dark:to-slate-900/90 p-5 shadow-sm hover:shadow-md transition-all h-full"
            >
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-sm">
                            <Users className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900 dark:text-white">Ev Görevleri</h3>
                            <p className="text-xs font-medium text-cyan-700/80 dark:text-cyan-400/80">
                                {houseTasks.length} ortak sorumluluk
                            </p>
                        </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                </div>
                <div className="space-y-2">
                    {houseTasks.slice(0, 4).map((task) => {
                        const assignee = familyMembers.find((m) => m.id === task.assigneeId);
                        return (
                            <div
                                key={task.id}
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-cyan-100/80 dark:border-cyan-900/40"
                            >
                                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {task.title}
                                </span>
                                {assignee && (
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 bg-cyan-100/70 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 border-0 text-[10px] font-bold"
                                    >
                                        {assignee.name.split(' ')[0]}
                                    </Badge>
                                )}
                            </div>
                        );
                    })}
                    {houseTasks.length > 4 && (
                        <p className="text-xs font-bold text-center text-cyan-700/75 dark:text-cyan-400/80 pt-1">
                            +{houseTasks.length - 4} görev daha
                        </p>
                    )}
                </div>
            </Link>
        );
    }
    const tabs: { id: ModuleTab; label: string; count?: string }[] = [
        { id: 'overview', label: 'Özet' },
    ];
    if (pendingTasks.length > 0) tabs.push({ id: 'tasks', label: 'Görev', count: `${pendingTasks.length}` });
    if (habits.length > 0) tabs.push({ id: 'habits', label: 'Alışkanlık', count: `${habitsDoneToday}/${habits.length}` });
    tabs.push({ id: 'prayer', label: 'Namaz', count: `${prayersDoneToday}/5` });
    if (readingBooks.length > 0) tabs.push({ id: 'reading', label: 'Kitap', count: `${readingBooks.length}` });
    if (pendingVideos.length > 0) tabs.push({ id: 'videos', label: 'Video', count: `${pendingVideos.length}` });
    if (pendingMemorization.length > 0) tabs.push({ id: 'memorization', label: 'Ezber', count: `${pendingMemorization.length}` });

    const effectiveTab: ModuleTab = tabs.some((t) => t.id === activeTab) ? activeTab : 'overview';

    const totalPendingCount =
        pendingTasks.length +
        readingBooks.length +
        pendingVideos.length +
        pendingMemorization.length +
        habits.length +
        (5 - prayersDoneToday);

    const renderPrayerSection = (compact = false) => (
        <div className="rounded-2xl border border-teal-100/90 dark:border-teal-900/40 bg-teal-50/40 dark:bg-teal-950/20 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-black text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    Namaz Takibi
                </h4>
                <span className="text-[11px] font-bold text-teal-700/80 dark:text-teal-400/80">
                    {prayersDoneToday}/5 vakit
                </span>
            </div>
            <div className={cn('grid grid-cols-5', compact ? 'gap-1.5' : 'gap-2.5')}>
                {todaysPrayers.map((prayer) => (
                    <button
                        type="button"
                        key={prayer.name}
                        onClick={() => handlePrayerCompletion(prayer.name)}
                        className={cn(
                            'flex flex-col items-center justify-center gap-1 rounded-xl border transition-all active:scale-95',
                            compact ? 'py-2 px-1' : 'py-2.5 px-2',
                            prayer.completed
                                ? 'bg-teal-500 border-teal-500 text-white shadow-sm shadow-teal-500/20'
                                : 'bg-white dark:bg-slate-900 border-teal-100 dark:border-teal-900/50 text-slate-600 dark:text-slate-300 hover:border-teal-300 dark:hover:border-teal-700'
                        )}
                    >
                        <Heart className={cn('w-3.5 h-3.5', prayer.completed && 'fill-white')} />
                        <span className="text-[10px] font-bold leading-none">{prayer.name}</span>
                    </button>
                ))}
            </div>
        </div>
    );

    const renderTasksSection = (limit?: number) => {
        const list = limit ? pendingTasks.slice(0, limit) : pendingTasks;
        if (list.length === 0) return null;

        return (
            <div className="rounded-2xl border border-indigo-100/90 dark:border-indigo-900/40 bg-indigo-50/35 dark:bg-indigo-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                        <ListChecks className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        Yapılacaklar ({pendingTasks.length})
                    </h4>
                    {limit && pendingTasks.length > limit ? (
                        <button
                            type="button"
                            onClick={() => setActiveTab('tasks')}
                            className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                            +{pendingTasks.length - limit} daha →
                        </button>
                    ) : (
                        <Link href="/tasks" className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                            Tümü →
                        </Link>
                    )}
                </div>

                <div className="space-y-2">
                    {list.map((task) => {
                        const dueDate = safeParseDate(task.dueDate);
                        return (
                            <div
                                key={task.id}
                                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100/80 dark:border-indigo-900/40"
                            >
                                <Checkbox
                                    id={`personal-task-${task.id}-${member.id}`}
                                    onCheckedChange={() => handleTaskCompletion(task)}
                                    className="rounded-full size-4 border-indigo-300 dark:border-indigo-700 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600 shrink-0"
                                />
                                <label
                                    htmlFor={`personal-task-${task.id}-${member.id}`}
                                    className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug cursor-pointer flex-1 min-w-0 truncate"
                                >
                                    {task.title}
                                </label>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {task.points > 0 && (
                                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/40 px-1.5 py-0.5 rounded-md">
                                            +{task.points} XP
                                        </span>
                                    )}
                                    {dueDate && (
                                        <span className="text-[10px] font-bold text-rose-500">
                                            {format(dueDate, 'd MMM', { locale: tr })}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderHabitsSection = () => {
        if (habits.length === 0) return null;
        return (
            <div className="rounded-2xl border border-orange-100/90 dark:border-orange-900/40 bg-orange-50/35 dark:bg-orange-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-orange-800 dark:text-orange-300 flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                        Alışkanlık Zinciri ({habitsDoneToday}/{habits.length})
                    </h4>
                    <Link href="/habits" className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline">
                        Tümü →
                    </Link>
                </div>

                <div className="space-y-2.5">
                    {habits.map((habit) => (
                        <div
                            key={habit.id}
                            className="rounded-xl p-3 bg-white dark:bg-slate-900 border border-orange-100/80 dark:border-orange-900/40 space-y-2.5"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <p className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">{habit.title}</p>
                                {typeof habit.streak === 'number' && habit.streak > 0 && (
                                    <span className="shrink-0 text-[10px] font-bold text-orange-600 dark:text-orange-400 bg-orange-100/70 dark:bg-orange-900/30 px-2 py-0.5 rounded-full">
                                        🔥 {habit.streak} gün
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-7 gap-1.5">
                                {lastSevenDays.map((day) => {
                                    const dayKey = format(day, 'yyyy-MM-dd');
                                    const isCompleted = habit.completedDates?.includes(dayKey) || false;
                                    const isTodayDate = isToday(day);
                                    return (
                                        <button
                                            type="button"
                                            key={dayKey}
                                            onClick={() => handleHabitCompletion(habit.id, day)}
                                            className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                                        >
                                            <div
                                                className={cn(
                                                    'w-full max-w-[36px] aspect-square rounded-lg flex items-center justify-center transition-all',
                                                    isCompleted
                                                        ? 'bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-sm'
                                                        : 'bg-orange-50 dark:bg-orange-900/25 border border-orange-100 dark:border-orange-800/60 text-transparent',
                                                    isTodayDate && !isCompleted && 'ring-2 ring-orange-400 dark:ring-orange-500'
                                                )}
                                            >
                                                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                                            </div>
                                            <span
                                                className={cn(
                                                    'text-[10px] font-bold leading-none',
                                                    isTodayDate ? 'text-orange-600 dark:text-orange-400' : 'text-slate-400 dark:text-slate-500'
                                                )}
                                            >
                                                {DAY_SHORT_TR[day.getDay()]}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    };
    const renderReadingSection = () => {
        if (readingBooks.length === 0) return null;
        return (
            <div className="rounded-2xl border border-amber-100/90 dark:border-amber-900/40 bg-amber-50/35 dark:bg-amber-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Okuma Köşesi ({readingBooks.length})
                    </h4>
                    <Link href="/library" className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline">
                        Kitaplık →
                    </Link>
                </div>
                <div className="space-y-2">
                    {readingBooks.slice(0, expanded ? 4 : 3).map((book) => {
                        const pct = Math.max(0, Math.min(100, book.progress || 0));
                        return (
                            <Link
                                href={`/library/${book.id}`}
                                key={book.id}
                                className="flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-100/80 dark:border-amber-900/40 hover:border-amber-300 dark:hover:border-amber-700 transition-colors"
                            >
                                <div className="w-10 h-12 rounded-lg bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/40 dark:to-orange-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 overflow-hidden">
                                    {book.image ? (
                                        <img src={book.image} alt={book.title} className="w-full h-full object-cover" />
                                    ) : (
                                        <BookOpen className="w-4 h-4 opacity-75" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">{book.title}</p>
                                    {book.author && (
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{book.author}</p>
                                    )}
                                    <div className="flex items-center gap-2 mt-1.5">
                                        <div className="flex-1 h-1.5 rounded-full bg-amber-100 dark:bg-amber-950/60 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 shrink-0">
                                            %{pct.toFixed(0)}
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderVideosSection = () => {
        if (pendingVideos.length === 0) return null;
        return (
            <div className="rounded-2xl border border-rose-100/90 dark:border-rose-900/40 bg-rose-50/35 dark:bg-rose-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                        <Youtube className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        Video Dersler ({pendingVideos.length})
                    </h4>
                    <Link href="/videos" className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline">
                        Tümü →
                    </Link>
                </div>
                <div className="space-y-2">
                    {pendingVideos.slice(0, expanded ? 4 : 3).map((video) => {
                        const pct = video.totalVideos > 0 ? Math.round(((video.completedVideos || 0) / video.totalVideos) * 100) : 0;
                        return (
                            <Link
                                href="/videos"
                                key={video.id}
                                className="block p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-100/80 dark:border-rose-900/40 hover:border-rose-300 dark:hover:border-rose-700 transition-colors"
                            >
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <p className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">{video.title}</p>
                                    <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 shrink-0">
                                        {video.completedVideos || 0}/{video.totalVideos}
                                    </span>
                                </div>
                                <Progress value={pct} className="h-1.5 bg-rose-100 dark:bg-rose-950/60 rounded-full" indicatorClassName="bg-rose-500" />
                            </Link>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderMemorizationSection = () => {
        if (pendingMemorization.length === 0) return null;
        return (
            <div className="rounded-2xl border border-violet-100/90 dark:border-violet-900/40 bg-violet-50/35 dark:bg-violet-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-violet-800 dark:text-violet-300 flex items-center gap-1.5">
                        <BrainCircuit className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                        Ezberler ({pendingMemorization.length})
                    </h4>
                    <Link href="/memorization" className="text-[11px] font-bold text-violet-600 dark:text-violet-400 hover:underline">
                        Tümü →
                    </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pendingMemorization.slice(0, expanded ? 6 : 4).map((item) => (
                        <Link
                            href="/memorization"
                            key={item.id}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-violet-100/80 dark:border-violet-900/40 hover:border-violet-300 dark:hover:border-violet-700 transition-colors"
                        >
                            <span className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">{item.title}</span>
                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-violet-100/80 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300">
                                Çalışılıyor
                            </span>
                        </Link>
                    ))}
                </div>
            </div>
        );
    };

    const secondarySummaryChips: { tab: ModuleTab; label: string; color: string; icon: React.ReactNode }[] = [];
    if (habits.length > 0) {
        secondarySummaryChips.push({
            tab: 'habits',
            label: `${habitsDoneToday}/${habits.length} Alışkanlık`,
            color: 'bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-200/70 dark:border-orange-500/25',
            icon: <Flame className="w-3.5 h-3.5" />,
        });
    }
    if (readingBooks.length > 0) {
        secondarySummaryChips.push({
            tab: 'reading',
            label: `${readingBooks.length} Kitap`,
            color: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/25',
            icon: <BookOpen className="w-3.5 h-3.5" />,
        });
    }
    if (pendingVideos.length > 0) {
        secondarySummaryChips.push({
            tab: 'videos',
            label: `${pendingVideos.length} Video`,
            color: 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/25',
            icon: <Youtube className="w-3.5 h-3.5" />,
        });
    }
    if (pendingMemorization.length > 0) {
        secondarySummaryChips.push({
            tab: 'memorization',
            label: `${pendingMemorization.length} Ezber`,
            color: 'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-200/70 dark:border-violet-500/25',
            icon: <BrainCircuit className="w-3.5 h-3.5" />,
        });
    }
    return (
        <div className="rounded-[2rem] border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-5 shadow-sm flex flex-col gap-4 h-full">
            {/* HEADER */}
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                        <div
                            className={cn(
                                'w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-black text-white shadow-sm bg-gradient-to-br ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
                                theme.gradient,
                                theme.ring
                            )}
                        >
                            {member.name.charAt(0).toUpperCase()}
                        </div>
                        {['Baba', 'Anne'].includes(member.role) && (
                            <div className="absolute -bottom-1 -right-1 bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-full p-1 shadow border-2 border-white dark:border-slate-900">
                                <Trophy className="w-2.5 h-2.5 fill-current" />
                            </div>
                        )}
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-lg font-black tracking-tight text-slate-900 dark:text-white truncate">{member.name}</h3>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <Badge variant="outline" className={cn('text-[10px] font-bold px-2 py-0 rounded-full border', theme.badge)}>
                                {member.role}
                            </Badge>
                            {member.xp ? (
                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    {member.xp.toLocaleString()} XP
                                </span>
                            ) : null}
                        </div>
                    </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Link
                        href="/rewards"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/25 text-[11px] font-black text-amber-700 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-amber-500/20 transition-colors"
                        title="Yıldız & Ödül Detayları"
                    >
                        <span>⭐ {member.starBalance || 0}</span>
                        <span className="text-amber-300 dark:text-amber-600">·</span>
                        <span>🌟 {member.stickerBalance || 0}</span>
                        {(member.totalBigRewardsEarned || 0) > 0 && (
                            <>
                                <span className="text-amber-300 dark:text-amber-600">·</span>
                                <span>🏆 {member.totalBigRewardsEarned}</span>
                            </>
                        )}
                    </Link>

                    {member.role.includes('Çocuk') && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/25 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            <Gamepad2 className="w-3 h-3" />
                            {earnedFreeTimeMinutes} dk serbest zaman
                        </span>
                    )}
                </div>
            </div>

            {expanded ? (
                totalPendingCount === 0 ? (
                    <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/10 p-6 text-center">
                        <Sparkles className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                        <p className="text-sm font-black text-emerald-800 dark:text-emerald-200">
                            Harika! Bugün için bekleyen görev kalmadı.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                        <div className="space-y-4">
                            {renderPrayerSection(false)}
                            {renderHabitsSection()}
                            {renderMemorizationSection()}
                        </div>
                        <div className="space-y-4">
                            {renderTasksSection()}
                            {renderReadingSection()}
                            {renderVideosSection()}
                        </div>
                    </div>
                )
            ) : (
                <>
                    {tabs.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            {tabs.map((tab) => {
                                const isActive = effectiveTab === tab.id;
                                return (
                                    <button
                                        type="button"
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            'shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all',
                                            isActive
                                                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white shadow-sm'
                                                : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                                        )}
                                    >
                                        {tab.id === 'overview' && <LayoutGrid className="w-3 h-3" />}
                                        <span>{tab.label}</span>
                                        {tab.count && (
                                            <span
                                                className={cn(
                                                    'text-[10px] font-black px-1.5 py-0.5 rounded-md leading-none',
                                                    isActive
                                                        ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                                                        : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                                )}
                                            >
                                                {tab.count}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <div className="space-y-3 flex-1">
                        {effectiveTab === 'overview' && (
                            <>
                                {renderPrayerSection(true)}

                                {pendingTasks.length > 0 ? (
                                    renderTasksSection(3)
                                ) : habits.length > 0 ? (
                                    <div className="rounded-2xl border border-orange-100/90 dark:border-orange-900/40 bg-orange-50/35 dark:bg-orange-950/20 p-3.5">
                                        <div className="flex items-center justify-between mb-2">
                                            <h4 className="text-xs font-black text-orange-800 dark:text-orange-300 flex items-center gap-1.5">
                                                <Flame className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                                                Bugünkü Alışkanlıklar
                                            </h4>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('habits')}
                                                className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline"
                                            >
                                                7 günlük zincir →
                                            </button>
                                        </div>
                                        <div className="space-y-1.5">
                                            {habits.slice(0, 3).map((habit) => {
                                                const done = habit.completedDates?.includes(todayKey) || false;
                                                return (
                                                    <button
                                                        type="button"
                                                        key={habit.id}
                                                        onClick={() => handleHabitCompletion(habit.id, new Date())}
                                                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-orange-100/80 dark:border-orange-900/40 text-left hover:border-orange-300 transition-colors"
                                                    >
                                                        <span
                                                            className={cn(
                                                                'w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors',
                                                                done ? 'bg-orange-500 text-white' : 'border border-orange-300 dark:border-orange-700'
                                                            )}
                                                        >
                                                            {done && <Check className="w-3 h-3" strokeWidth={3} />}
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                'text-sm font-semibold truncate',
                                                                done ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'
                                                            )}
                                                        >
                                                            {habit.title}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    totalPendingCount === 0 && (
                                        <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/10 px-4 py-3 flex items-center gap-2.5">
                                            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
                                            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                                                Harika! Bugün için bekleyen görev kalmadı.
                                            </p>
                                        </div>
                                    )
                                )}

                                {secondarySummaryChips.length > 0 && (
                                    <div className="flex flex-wrap gap-2 pt-0.5">
                                        {secondarySummaryChips.map((chip) => (
                                            <button
                                                type="button"
                                                key={chip.tab}
                                                onClick={() => setActiveTab(chip.tab)}
                                                className={cn(
                                                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-transform active:scale-95 hover:opacity-90',
                                                    chip.color
                                                )}
                                            >
                                                {chip.icon}
                                                <span>{chip.label}</span>
                                                <ChevronRight className="w-3 h-3 opacity-70" />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        {effectiveTab === 'tasks' && renderTasksSection()}
                        {effectiveTab === 'habits' && renderHabitsSection()}
                        {effectiveTab === 'prayer' && renderPrayerSection(false)}
                        {effectiveTab === 'reading' && renderReadingSection()}
                        {effectiveTab === 'videos' && renderVideosSection()}
                        {effectiveTab === 'memorization' && renderMemorizationSection()}
                    </div>
                </>
            )}
        </div>
    );
}
