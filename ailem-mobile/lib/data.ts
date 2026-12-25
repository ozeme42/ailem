import { ShoppingCart, BookOpen, Calendar, CheckSquare, Timer } from 'lucide-react-native';
import { z } from 'zod';

export interface User {
    uid: string;
    email: string;
    name: string;
    role: 'Anne' | 'Baba';
    familyId: string | null;
}

export interface ReadingGoals {
    primaryGoal?: 'daily' | 'weekly' | 'monthly' | 'yearly';
    daily?: { pages?: number; books?: number };
    weekly?: { pages?: number; books?: number };
    monthly?: { pages?: number; books?: number };
    yearly?: { pages?: number; books?: number };
}

export interface FamilyMember {
  id: string; 
  name: string;
  role: 'Baba' | 'Anne' | 'Kız Çocuk' | 'Erkek Çocuk' | 'Bebek';
  avatar: string;
  completedTasks: number;
  color: string;
  level: number;
  xp: number;
  streak: number;
  badges: string[];
  mood: 'happy' | 'excited' | 'focused' | 'playful' | 'tired' | 'stressed';
  status: 'online' | 'offline';
  readingGoals?: ReadingGoals;
  starBalance?: number;
  totalStarsEarned?: number;
  stickerBalance?: number;
  totalStickersEarned?: number;
  totalBigRewardsEarned?: number;
  stickerCollection?: EarnedSticker[];
}

export interface EarnedSticker {
  id: string;
  emoji: string;
  name: string;
  earnedAt: string;
  starsSpent?: number;
}

export interface ShopSticker {
  id: string;
  emoji: string;
  name: string;
  category: 'islamic' | 'animals' | 'space' | 'heroes' | 'games' | 'treats' | 'custom';
  tier?: 'standard' | 'rare' | 'legendary';
  starCost?: number;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id:string;
  familyId: string;
  title: string;
  assigneeId: string;
  points: number;
  rewardStars?: number;
  penaltyStars?: number;
  startDate?: string;
  dueDate: string;
  completed: boolean;
  category: 'Ev İşleri' | 'Okul' | 'Kişisel' | 'Aile' | 'Görev';
  subtasks?: Subtask[];
  notes?: string;
  photo?: string;
  audioNoteUrl?: string;
  createdAt: string;

  isRecurring?: boolean;
  recurrenceType?: 'daily' | 'weekly' | 'monthly';
  recurrenceDays?: string[];
  recurrenceEndDate?: string;

  totalOccurrences?: number;
  completedOccurrences?: number;

  streak?: number;
  bestStreak?: number;
  lastCompletedDate?: string;
  completedDates?: string[];
  missedDates?: string[];
  streakBonusEvery?: number;
  streakBonusStars?: number;
}

export interface CalendarEvent {
  id: string;
  familyId: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endDate?: string; // YYYY-MM-DD
  endTime?: string; // HH:mm
  recurrence: 'one-time' | 'monthly' | 'yearly';
  location?: string;
  category?: string;
  color?: string;
  reminderMinutes?: number;
}

export interface Book {
  id: string;
  familyId: string;
  title: string;
  author: string | undefined; 
  image: string;
  type: "Kitap";
  tags?: string[] | undefined;
  rating: number | undefined;
  description: string;
  pageCount?: number;
  isForChildren?: boolean;
  readers?: string[];
  createdAt?: string;
}

export type BookReadingStatus = 'to-read' | 'reading' | 'finished';

export interface UserLibraryBook {
    bookId: string;
    status: BookReadingStatus;
    progress?: number;
    addedAt: string;
    startedAt?: string;
    finishedAt?: string;
    summaryImageUrl?: string; // Legacy single image
    summaryImageUrls?: string[]; // Multiple images
}

export interface UserLibrary {
    id: string;
    familyId: string;
    memberId: string;
    books: UserLibraryBook[];
}

export interface ReadingSession {
    id: string;
    familyId: string;
    memberId: string;
    bookId: string;
    startTime: string;
    endTime: string;
    durationSeconds: number;
    pagesRead: number;
    notes?: string;
    summary?: string;
}

export interface Recipe {
    id: string;
    familyId: string;
    title: string;
    category: string;
    rating: number;
    instructions?: string;
    sourceUrl?: string;
    imageUrls?: string[];
}

export type MealPlan = {
  [day: string]: {
    [meal: string]: Recipe | null;
  }
}

export interface CalorieEntry {
    id: string;
    name: string;
    type: 'food' | 'exercise';
    calories: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    memberId?: string;
    memberName?: string;
    memberAvatar?: string;
}

export interface CalorieLog {
    id: string;
    familyId: string;
    memberId?: string;
    memberName?: string;
    memberAvatar?: string;
    caloriesTaken: number;
    caloriesBurned: number;
    protein: number;
    carbs: number;
    fat: number;
    entries?: CalorieEntry[];
}

// Goals / Roadmaps
export interface GoalTask {
    id: string;
    title: string;
    completed: boolean;
    order: number;
}
export interface GoalSection {
    id: string;
    title: string;
    order: number;
    status: 'unlocked' | 'completed';
    sectionTotalUnits: number;
    completedUnits: number;
}
export interface Goal {
    id: string;
    familyId: string;
    creatorId: string;
    assigneeId: string;
    title: string;
    description?: string;
    createdAt: string;
    status: 'in-progress' | 'completed';
    sections: GoalSection[];
    totalUnits: number;
    unitName: string;
    sectionCount: number;
    videoUrl?: string;
    platform?: 'YouTube' | 'Other';
}

// --- NEW: Performance Goals ---
export type PerformanceGoalType = 'questions' | 'successRate' | 'net' | 'streak';
export type PerformanceGoalPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface PerformanceGoal {
    id: string;
    familyId: string;
    memberId: string;
    type: PerformanceGoalType;
    subject?: string;
    target: number;
    label: string;
    period: PerformanceGoalPeriod;
    startDate: string;
    endDate?: string;
    createdAt: string;
}

export interface MemorizationItem {
    id: string;
    familyId: string;
    title: string;
    tags: string[];
    imageUrl?: string;
    arabicText?: string;
    pronunciation?: string;
    translation?: string;
}

export type EzberItem = MemorizationItem;
export type EzberProgress = MemorizationProgress;

export interface MemorizationProgress {
    id: string;
    familyId: string;
    itemId: string;
    memberId: string;
    completed: boolean;
    completedAt?: string;
}

export interface PrayerProgress {
    id: string;
    familyId: string;
    memberId: string;
    completions: {
        [date: string]: string[];
    };
}

export type NoteContentType = 'text' | 'handwriting' | 'audio' | 'image' | 'file';

export interface NoteContentBlock {
    id: string;
    type: NoteContentType;
    data: string;
    textEquivalent?: string;
}

export interface Note {
    id: string;
    notebookId: string;
    sectionId: string;
    subSectionId?: string;
    familyId: string;
    memberId?: string;
    isShared?: boolean;
    title: string;
    content: NoteContentBlock[];
    createdAt: string;
    updatedAt: string;
    color?: string;
    tags?: string[];
    imageUrl?: string | null;
    folder?: string;
    pinned?: boolean;
    isPassword?: boolean;
    accountName?: string;
    username?: string;
    password?: string;
    passwordCategory?: string;
}

export interface NotebookSection {
    id: string;
    title: string;
    order: number;
    color: string;
    folders?: string[];
    subSections?: { id: string; title: string; color?: string; icon?: string }[];
}

export interface Notebook {
    id: string;
    familyId: string;
    ownerId: string;
    memberId?: string;
    isShared?: boolean;
    parentId?: string;
    title: string;
    description?: string;
    icon?: string;
    color?: string;
    password?: string;
    sections: NotebookSection[];
    createdAt: string;
}

export interface Video {
    id: string;
    familyId: string;
    title: string;
    url?: string;
    platform: 'YouTube' | 'Other';
    tags?: string[];
    shelf?: string;
    description?: string;
    thumbnail?: string;
    createdAt?: string;
    totalVideos: number;
    completedVideos: number;
    assigneeId: string;
}

export type TrackableItemType = 'book' | 'video' | 'habit' | 'memorization';
export interface DailyTracking {
    id: string;
    familyId: string;
    memberId: string;
    itemId: string;
    itemType: TrackableItemType;
    date: string;
}

export interface Topic {
  id: string;
  name: string;
}

export interface StudyTopic {
    id: string;
    name: string;
    sources?: string[];
}

export interface StudyPlanSubject {
    id: string;
    name: string;
    topics: StudyTopic[];
}

export interface StudyPlan {
    id: string;
    familyId: string;
    title: string;
    description?: string;
    link?: string;
    subjects: StudyPlanSubject[];
}

export interface TrackedBookSubject {
  id: string;
  name: string;
  topics: Topic[];
}

export interface TrackedBook {
  id: string;
  familyId: string;
  title: string;
  publisher: string;
  subjects: TrackedBookSubject[];
  createdAt: string;
  bookType?: 'standard' | 'open_ended';
  subjectCount?: number;
  testCount?: number;
  questionCount?: number;
  solvedTestCount?: number;
  totalCorrectAnswers?: number;
  totalIncorrectAnswers?: number;
}

export interface TrackedBookTest {
    id: string;
    familyId: string;
    bookId: string;
    subjectId: string;
    topicId: string;
    name: string;
    questionCount: number;
    answerKey?: { [key: string]: string };
    openEnded?: boolean;
}

export interface Summary {
  id: string;
  familyId: string;
  title: string;
  subject: string;
  topic: string;
  content: string;
  createdAt: string;
}

export interface Student {
  id: string;
  name: string;
  grade: string;
  avatar: string;
}

export type AnswerKey = { [key: string]: string };
export type GradingType = 'auto' | 'manual';
export type EvaluationStatus = 'correct' | 'incorrect' | 'unevaluated' | 'empty' | 'partial';

export interface QuickTestQuestion {
  questionId: string;
  questionNumber: number;
  imageUrl: string;
}

export interface BankQuestion {
  id: string;
  familyId: string;
  subject: string;
  topic: string;
  title: string;
  imageUrl: string;
  originalFilename?: string;
  options?: { [key: string]: string };
  correctAnswer: string;
  createdAt: string;
  type?: 'mcq' | 'open_ended';
}

export interface PracticeExamSubject {
    id: string;
    name: string;
    questionCount: number;
    answerKey?: AnswerKey;
}

export interface PracticeExam {
  id: string;
  familyId: string;
  name: string;
  subjects: PracticeExamSubject[];
}

export interface JsonTestQuestion {
  id: string;
  text: string;
  options: string[];
  answer: string;
}

export interface TestSection {
    name: string;
    questionCount: number;
}

import { parseISO, addMonths, format } from "date-fns";

export interface Test {
  id: string;
  familyId: string;
  title: string;
  subject: string;
  studentId: string;
  questionCount: number;
  startNumber?: number;
  startingQuestionNumber?: number;
  durationMinutes?: number;
  assignedDate: string;
  dueDate: string;
  status: 'Atandı' | 'Değerlendirme Bekliyor' | 'Sonuçlandı' | 'Tekrar Çözülüyor';
  isArchived: boolean;
  sourceType: 'bank' | 'quick' | 'exam' | 'mistake' | 'trackedBook' | 'json' | 'html' | 'pdf' | 'offline';
  sourceId?: string;
  fileUrl?: string;
  sections?: TestSection[];
  gradingType?: GradingType;
  score?: number;
  correctAnswers?: number;
  incorrectAnswers?: number;
  emptyAnswers?: number;
  studentAnswers?: AnswerKey;
  answerKey?: AnswerKey;
  timeSpentSeconds?: number;
  completedDate?: string;
  timerStatus?: 'running' | 'paused' | 'finished';
  questions?: QuickTestQuestion[]; 
  openEnded?: boolean;
  studentTextAnswers?: { [key: string]: string };
  studentTextAnswersEvaluation?: { [key: string]: EvaluationStatus };
  studentTextAnswersFeedback?: { [key: string]: string };
  topicId?: string;
  jsonQuestions?: JsonTestQuestion[];
  htmlContent?: string;
  revealedSubjectIds?: string[];
  mistakesReviewed?: boolean;
  updatedAt?: string;
}

export interface Need {
  id: string;
  familyId?: string;
  name: string;
  isUrgent: boolean;
  isPurchased: boolean;
  addedBy?: string;
  createdAt?: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  isBought: boolean;
  createdAt?: string;
  category?: string;
  quantity?: string;
}

export interface ShoppingList {
  id: string;
  familyId: string;
  name: string;
  icon: string;
  items: ShoppingItem[];
  boughtItems?: ShoppingItem[];
  createdAt?: string;
  colorId?: string;
  order?: number;
}

export interface ShoppingNoteItem {
  id: string;
  name: string;
  completed: boolean;
}
export interface ShoppingNoteList {
  id: string;
  familyId: string;
  name: string;
  icon: string;
  items: ShoppingNoteItem[];
}

export interface Mistake {
    id: string;
    familyId: string;
    creatorId: string;
    testId?: string;
    originalQuestionId?: string;
    imageUrl?: string;
    studentAnswer?: string;
    correctAnswer?: string;
    correctImageUrl?: string;
    feedback?: string;
    subject: string;
    topic: string;
    createdAt: string;
    status: 'active' | 'corrected';
    type: 'mcq' | 'open_ended';
}

export interface AmbientSound {
    id: string;
    familyId: string;
    name: string;
    url: string;
    loop: boolean;
}

export interface PomodoroProject {
    id: string;
    familyId: string;
    memberId: string;
    title: string;
    color: string;
    targetTimeSeconds: number;
    trackedTimeSeconds: number;
    sourceType?: 'task' | 'habit' | 'book' | 'test' | 'goal' | 'memorization' | 'video' | 'custom';
    sourceId?: string;
    createdAt: string;
}

export interface PomodoroSession {
    id: string;
    familyId: string;
    projectId: string;
    memberId: string;
    startTime: string;
    endTime: string;
    durationSeconds: number;
}

export interface Account {
    id: string;
    familyId: string;
    name: string;
    type: 'cash' | 'bank' | 'credit-card' | 'other' | 'debt';
    balance: number;
    ownerId: string;
    creditLimit?: number;
    targetLimit?: number;
    statementDate?: number;
    dueDate?: number;
    order?: number;
}

export interface Transaction {
    id: string;
    familyId: string;
    amount: number;
    type: 'income' | 'expense';
    accountId: string;
    ownerId: string;
    category: string;
    date: string;
    isInstallment: boolean;
    isRecurring?: boolean;
    isApplied?: boolean;
    description?: string;
    installmentDetails?: {
        current: number;
        total: number;
        originalTransactionId: string;
    };
    isAppliedToAccount?: boolean;
    skippedMonths?: string[];
    /** Son tekrarlanacak ay (YYYY-MM, dahil). Boşsa seri süresiz devam eder. */
    recurringUntil?: string;
}

export interface TransactionTemplate {
    id: string;
    familyId: string;
    name: string;
    amount?: number;
    type: 'income' | 'expense';
    accountId: string;
    category: string;
    description?: string;
}
export interface BudgetCategory {
    id: string;
    familyId: string;
    name: string;
    icon: string;
    color?: string;
    type: 'income' | 'expense';
    limit?: number;
    order?: number;
}

export interface Bill {
    id: string;
    familyId: string;
    title: string;
    amount: number;
    dueDate: string;
    isPaid: boolean;
    paidDate?: string;
    paidAccountId?: string;
    paidTransactionId?: string;
    category?: string;
    isRecurring?: boolean;
}

export interface Budget {
    id: string;
    familyId: string;
    categories: {
        [categoryName: string]: {
            limit: number;
            spent: number;
        };
    };
}

export interface StudyAssignment {
  id: string;
  familyId: string;
  studentId: string;
  studyPlanId: string;
  subject: string;
  topic: string;
  topicId: string;
  sources: string[];
  bookId?: string;
  testId?: string;
  order?: number;
  status: 'assigned' | 'completed';
  startDate: string;
  dueDate: string;
  completedAt?: string;
  durationMinutes?: number;
}

export const initialRecipes: Omit<Recipe, 'id' | 'familyId'>[] = [
    {
        title: "Menemen",
        category: 'Kahvaltı',
        rating: 4.8,
        instructions: "Biberleri ve domatesleri doğrayın. Tereyağını tavada eritin ve biberleri kavurun. Domatesleri ekleyip suyunu çekene kadar pişirin. Yumurtaları kırın ve karıştırarak pişirin. Baharatları ekleyip servis yapın."
    },
    {
        title: "Mercimek Çorbası",
        category: 'Akşam Yemeği',
        rating: 4.9,
        instructions: "Tüm sebzeleri doğrayın. Mercimeği yıkayıp süzün. Tencerede yağı kızdırıp soğanları kavurun, salçayı ekleyin. Diğer sebzeleri ve mercimeği ekleyip üzerini geçecek kadar sıcak su koyun. Sebzeler yumuşayana kadar pişirin ve blenderdan geçirin. Baharatları ekleyip bir taşım daha kaynatın."
    }
];

export const initialBooks: Omit<Book, 'id' | 'familyId' | 'createdAt'>[] = [
    { title: "Yerdeniz Büyücüsü", author: "Ursula K. Le Guin", image: 'https://placehold.co/300x450.png', type: "Kitap", tags: ["Fantastik"], rating: 4.5, description: "Ged'in büyücülük yolculuğu.", pageCount: 208, isForChildren: false, readers: [] },
    { title: "Küçük Prens", author: "Antoine de Saint-Exupéry", image: 'https://placehold.co/300x450.png', type: "Kitap", tags: ["Çocuk Klasikleri", "Felsefe"], rating: 4.9, description: "Bir pilot ve küçük bir prensin hikayesi.", pageCount: 96, isForChildren: true, readers: [] },
];

export const initialTasks: Omit<Task, 'id' | 'familyId' | 'assigneeId' | 'createdAt'>[] = [
    { title: 'Odanı Topla', points: 20, dueDate: '2024-08-15', completed: false, category: 'Ev İşleri', subtasks: [{id: 's1', title: 'Yatağını düzelt', completed: true}, {id: 's2', title: 'Oyuncakları topla', completed: false}] },
    { title: 'Matematik Ödevi', points: 50, dueDate: '2024-08-12', completed: false, category: 'Okul', subtasks: [] },
];

export const initialShoppingLists: Omit<ShoppingNoteList, 'id' | 'familyId'>[] = [
    {
        name: 'Haftalık Market Alışverişi',
        icon: 'ShoppingCart',
        items: [
            { id: '1', name: 'Süt', completed: true },
            { id: '2', name: 'Ekmek', completed: true },
            { id: '3', name: 'Yumurta', completed: false },
        ],
    }
];

export const initialCalendarEvents: Omit<CalendarEvent, 'id' | 'familyId'>[] = [
    { title: 'Doktor Randevusu', startDate: '2024-08-20', recurrence: 'one-time' },
    { title: 'Elif\'in Doğum Günü', startDate: '2024-09-05', recurrence: 'yearly' },
];

export const initialMealPlan: MealPlan = {
  "2024-08-12": {
    "Kahvaltı": initialRecipes[0] as Recipe,
    "Akşam Yemeği": initialRecipes[1] as Recipe,
  },
};

export const initialPracticeExams: Omit<PracticeExam, 'id' | 'familyId'>[] = [
         {
            name: "LGS Deneme Sınavı 1",
            subjects: [
                { id: "1", name: "Matematik", questionCount: 20 },
                { id: "2", name: "Türkçe", questionCount: 20 },
                { id: "3", name: "Fen Bilimleri", questionCount: 20 },
            ],
        }
    ];

export const initialTests: Omit<Test, 'id' | 'status' | 'familyId' | 'studentId'>[] = [
        {
            title: "LGS Deneme Sınavı 1",
            subject: "Deneme Sınavı",
            questionCount: 60,
            assignedDate: "01 Ağustos 2024",
            dueDate: "15 Ağustos 2024",
            sourceType: 'exam',
            sourceId: '1',
            gradingType: 'auto',
            isArchived: false,
        }
    ];

// Types for AI Coach
const MediaPartSchema = z.object({
  url: z.string(),
});
const ContentPartSchema = z.object({
  text: z.string().optional(),
  media: MediaPartSchema.optional(),
});
export const CoachMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.array(ContentPartSchema),
});
export type CoachMessage = z.infer<typeof CoachMessageSchema>;

export interface Deck {
  id: string;
  familyId: string;
  title: string;
  description?: string;
  color?: string;
  icon?: string;
  createdAt: number;
}

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  level: number;
  nextReviewAt?: number;
  createdAt: number;
}

export function getEffectiveMonth(txDate: string, accountId: string | undefined, accounts: Account[]): string {
  if (!txDate || typeof txDate !== 'string') return '';
  if (!accountId) return txDate.substring(0, 7);
  
  const account = accounts.find(a => a.id === accountId);
  if (!account || account.type !== 'credit-card' || !account.statementDate) {
    return txDate.substring(0, 7);
  }

  const txDay = parseInt(txDate.substring(8, 10), 10);
  if (txDay > account.statementDate) {
    try {
      const parsed = parseISO(txDate);
      if (!isNaN(parsed.getTime())) {
        const nextMonth = addMonths(parsed, 1);
        return format(nextMonth, 'yyyy-MM');
      }
    } catch {}
  }
  
  return txDate.substring(0, 7);
}

/**
 * Düzenli bir işlemin verilen efektif ay (YYYY-MM) için gerçekleşeceği
 * takvim tarihini döndürür. Kredi kartında ekstre kesim gününden sonraki
 * harcamalar bir sonraki aya yazıldığı için tarih bir önceki aya kaydırılır.
 * O ay için geçerli bir gün yoksa null döner.
 */
export function getRecurringOccurrenceDate(
  tx: Pick<Transaction, 'date' | 'accountId'>,
  monthStr: string,
  accounts: Account[],
): string | null {
  const originalDay = parseInt((tx.date || '').substring(8, 10), 10) || 1;
  const account = accounts.find(a => a.id === tx.accountId);
  const statementDay =
    account?.type === 'credit-card' && account.statementDate
      ? Number(account.statementDate)
      : 0;
  const shouldShift = statementDay > 0 && originalDay > statementDay;
  const [targetYear, targetMonth] = monthStr.split('-').map(Number);
  if (!targetYear || !targetMonth) return null;

  let year = targetYear;
  let month = shouldShift ? targetMonth - 1 : targetMonth;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  const day = Math.min(originalDay, daysInMonth);
  const projectedDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (shouldShift && getEffectiveMonth(projectedDate, tx.accountId, accounts) !== monthStr) {
    return null;
  }
  return projectedDate;
}

export function getTransactionsForMonth(
  transactions: Transaction[],
  monthStr: string,
  accounts: Account[]
): Transaction[] {
  const result: Transaction[] = [];

  // 1. Direct transactions in this effective month
  for (const tx of transactions) {
    if (!tx.date || typeof tx.date !== 'string') continue;
    const effMonth = getEffectiveMonth(tx.date, tx.accountId, accounts);
    if (effMonth === monthStr) {
      result.push(tx);
    }
  }

  // 2. Recurring transactions from previous months
  for (const tx of transactions) {
    if (!tx.isRecurring || !tx.date || typeof tx.date !== 'string') continue;
    if (tx.skippedMonths && Array.isArray(tx.skippedMonths) && tx.skippedMonths.includes(monthStr)) {
      continue;
    }
    if (tx.recurringUntil && monthStr > tx.recurringUntil) {
      continue;
    }
    const startEffMonth = getEffectiveMonth(tx.date, tx.accountId, accounts);
    if (startEffMonth && startEffMonth < monthStr) {
      const virtualId = `${tx.id}_rec_${monthStr}`;
      const alreadyHasDirect = transactions.some(
        other => other.id === virtualId || (other.installmentDetails?.originalTransactionId === tx.id && getEffectiveMonth(other.date, other.accountId, accounts) === monthStr)
      );

      if (!alreadyHasDirect) {
        const projectedDate = getRecurringOccurrenceDate(tx, monthStr, accounts);
        if (!projectedDate) continue;

        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const projectedTx: Transaction = {
          ...tx,
          id: virtualId,
          date: projectedDate,
          isApplied: projectedDate <= todayStr,
          isRecurring: true,
        };
        result.push(projectedTx);
      }
    }
  }

  return result;
}

// --- BEHAVIOR REWARD SYSTEM ---
export interface BehaviorRecord {
  id: string;
  familyId: string;
  memberId: string;
  memberName: string;
  type: 'positive' | 'negative';
  title: string;
  emoji?: string;
  stars: number;
  note?: string;
  createdAt: string;
  createdBy: string;
}

export interface RewardItem {
  id: string;
  familyId: string;
  title: string;
  starCost: number;
  emoji: string;
  description?: string;
  isActive: boolean;
  color?: string;
}

export interface RewardClaim {
  id: string;
  familyId: string;
  memberId: string;
  memberName: string;
  rewardId: string;
  rewardTitle: string;
  rewardEmoji: string;
  starCost: number;
  status: 'pending' | 'approved' | 'rejected';
  claimedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export const DEFAULT_POSITIVE_BEHAVIORS: Omit<BehaviorOption, 'id'>[] = [
  { title: 'Diş Fırçalama', emoji: '🦷', stars: 2, type: 'positive' },
  { title: 'Kitap Okuma (20 dk)', emoji: '📚', stars: 2, type: 'positive' },
  { title: 'Yatak Toplama', emoji: '🛌', stars: 1, type: 'positive' },
  { title: 'Ödev Yapma', emoji: '✏️', stars: 2, type: 'positive' },
  { title: 'Odasını Toplama', emoji: '🧹', stars: 2, type: 'positive' },
  { title: 'Sebze/Meyve Yeme', emoji: '🥦', stars: 1, type: 'positive' },
  { title: 'Zamanında Uyumak', emoji: '🌙', stars: 2, type: 'positive' },
  { title: 'Nezaket Sözcükleri Kullanma', emoji: '🤝', stars: 1, type: 'positive' },
];

export const DEFAULT_NEGATIVE_BEHAVIORS: Omit<BehaviorOption, 'id'>[] = [
  { title: 'Aşırı Ekran Süresi', emoji: '📱', stars: 1, type: 'negative' },
  { title: 'Öfke Nöbeti / Bağırma', emoji: '😤', stars: 2, type: 'negative' },
  { title: 'Söz Dinlememe', emoji: '🙉', stars: 1, type: 'negative' },
  { title: 'Dağınıklık Bırakma', emoji: '🧺', stars: 1, type: 'negative' },
];

/** Web (`src/lib/data.ts`) ile aynı seviye eşikleri (20/50/100/200 yıldız). */
export const LEVEL_THRESHOLDS = [
  { min: 0, max: 19, minStars: 0, nextLevelStars: 20, level: 1, label: 'Çaylak Kaşif', emoji: '⭐', color: '#94A3B8' },
  { min: 20, max: 49, minStars: 20, nextLevelStars: 50, level: 2, label: 'Yıldız Toplayıcı', emoji: '🌟', color: '#60A5FA' },
  { min: 50, max: 99, minStars: 50, nextLevelStars: 100, level: 3, label: 'Davranış Kahramanı', emoji: '🚀', color: '#34D399' },
  { min: 100, max: 199, minStars: 100, nextLevelStars: 200, level: 4, label: 'Süper Yıldız', emoji: '👑', color: '#FBBF24' },
  { min: 200, max: Infinity, minStars: 200, nextLevelStars: 500, level: 5, label: 'Efsane Şampiyon', emoji: '💎', color: '#A78BFA' },
];

export function getLevelInfo(totalStars: number): {
  level: number;
  label: string;
  emoji: string;
  minStars: number;
  nextLevelStars: number;
} {
  const info =
    LEVEL_THRESHOLDS.find((t) => totalStars >= t.min && totalStars <= t.max) || LEVEL_THRESHOLDS[0];
  return {
    level: info.level,
    label: info.label,
    emoji: info.emoji,
    minStars: info.minStars,
    nextLevelStars: info.nextLevelStars,
  };
}

export interface BehaviorOption {
  id: string;
  title: string;
  emoji: string;
  stars: number;
  type: 'positive' | 'negative';
}

export interface MemberRewardTarget {
  bigRewardTitle?: string;
  bigRewardEmoji?: string;
  stickersPerBigReward?: number;
}

export interface FamilyRewardSettings {
  familyId: string;
  starsPerSticker: number;        // Kaç yıldız = 1 etiket (varsayılan: 20)
  stickersPerBigReward: number;   // Kaç etiket = büyük ödül (varsayılan: 10)
  bigRewardTitle: string;         // Büyük ödülün adı
  bigRewardEmoji: string;         // Büyük ödül emojisi
  stickerEmoji: string;           // Etiket emojisi (varsayılan: 🌟)
  customBehaviors?: BehaviorOption[]; // Aileye özel hazır davranış listesi
  memberTargets?: Record<string, MemberRewardTarget>; // Çocuğa özel büyük ödül ve etiket hedefleri
  customShopStickers?: ShopSticker[]; // Etiket dükkanına eklenen özel etiketler
}

export const DEFAULT_REWARD_SETTINGS: Omit<FamilyRewardSettings, 'familyId'> = {
  starsPerSticker: 20,
  stickersPerBigReward: 10,
  bigRewardTitle: 'Özel Hedef / Oyuncak',
  bigRewardEmoji: '🎁',
  stickerEmoji: '🌟',
};

export interface StickerRecord {
  id: string;
  familyId: string;
  memberId: string;
  memberName: string;
  type: 'sticker_awarded' | 'big_reward_awarded' | 'sticker_removed';
  count: number;          // Kaç etiket verildi/alındı
  starsSpent?: number;    // Etiket verilirken harcanan yıldız
  starsRefunded?: number; // Etiket geri alınırken iade edilen yıldız
  stickerEmoji?: string;
  stickerName?: string;
  note?: string;
  createdAt: string;
  createdBy: string;
}

export const DEFAULT_STICKER_SHOP_CATALOG: ShopSticker[] = [
  // İslami Değerler & İbadet
  { id: 'st_mosque', emoji: '🕌', name: 'Cami Kahramanı', category: 'islamic', tier: 'rare' },
  { id: 'st_kaaba', emoji: '🕋', name: 'Kabe Sevgisi', category: 'islamic', tier: 'legendary' },
  { id: 'st_ramadan_moon', emoji: '🌙', name: 'Ramazan Hilali', category: 'islamic', tier: 'standard' },
  { id: 'st_tasbih', emoji: '📿', name: 'Zikir & Tesbih', category: 'islamic', tier: 'standard' },
  { id: 'st_dua', emoji: '🤲', name: 'Dua Çiçeği', category: 'islamic', tier: 'standard' },
  { id: 'st_quran', emoji: '📖', name: "Kur'an Okuyucu", category: 'islamic', tier: 'rare' },
  { id: 'st_hafiz', emoji: '🌟', name: 'Hafızlık Yıldızı', category: 'islamic', tier: 'legendary' },
  { id: 'st_bismillah', emoji: '✨', name: 'Bismillah Işığı', category: 'islamic', tier: 'standard' },
  { id: 'st_peace', emoji: '🕊️', name: 'Merhamet Güvercini', category: 'islamic', tier: 'rare' },
  { id: 'st_ahlak', emoji: '🌿', name: 'Güzel Ahlak', category: 'islamic', tier: 'standard' },
  { id: 'st_sadaka', emoji: '💎', name: 'Sadaka & Paylaşım', category: 'islamic', tier: 'rare' },
  { id: 'st_fajr', emoji: '🌅', name: 'Sabah Namazı', category: 'islamic', tier: 'rare' },
  { id: 'st_kandil', emoji: '🕯️', name: 'Kandil Işığı', category: 'islamic', tier: 'standard' },
  { id: 'st_dates', emoji: '🌴', name: 'Hurma İkramı', category: 'islamic', tier: 'standard' },
  { id: 'st_respect', emoji: '🤝', name: 'Anne-Baba Saygısı', category: 'islamic', tier: 'standard' },
  { id: 'st_shukr', emoji: '🌸', name: 'Şükür Çiçeği', category: 'islamic', tier: 'standard' },
  { id: 'st_goodness', emoji: '💚', name: 'İyilik Kalbi', category: 'islamic', tier: 'standard' },
  { id: 'st_compass', emoji: '🧭', name: 'Doğruluk Pusulası', category: 'islamic', tier: 'rare' },

  // Hayvanlar
  { id: 'st_lion', emoji: '🦁', name: 'Aslan Kral', category: 'animals', tier: 'standard' },
  { id: 'st_panda', emoji: '🐼', name: 'Sevimli Panda', category: 'animals', tier: 'standard' },
  { id: 'st_unicorn', emoji: '🦄', name: 'Tek Boynuz', category: 'animals', tier: 'rare' },
  { id: 'st_fox', emoji: '🦊', name: 'Kurnaz Tilki', category: 'animals', tier: 'standard' },
  { id: 'st_dolphin', emoji: '🐬', name: 'Mavi Yunus', category: 'animals', tier: 'standard' },
  { id: 'st_butterfly', emoji: '🦋', name: 'Kelebek', category: 'animals', tier: 'standard' },
  { id: 'st_dino', emoji: '🦖', name: 'Süper Dino', category: 'animals', tier: 'rare' },
  { id: 'st_penguin', emoji: '🐧', name: 'Penguen', category: 'animals', tier: 'standard' },
  { id: 'st_owl', emoji: '🦉', name: 'Bilge Baykuş', category: 'animals', tier: 'standard' },
  { id: 'st_koala', emoji: '🐨', name: 'Koala', category: 'animals', tier: 'standard' },
  { id: 'st_dog', emoji: '🐶', name: 'Sevimli Köpek', category: 'animals', tier: 'standard' },
  { id: 'st_cat', emoji: '🐱', name: 'Minik Kedi', category: 'animals', tier: 'standard' },
  { id: 'st_rabbit', emoji: '🐰', name: 'Tavşan', category: 'animals', tier: 'standard' },
  { id: 'st_bee', emoji: '🐝', name: 'Çalışkan Arı', category: 'animals', tier: 'standard' },
  { id: 'st_frog', emoji: '🐸', name: 'Kurbağa', category: 'animals', tier: 'standard' },
  { id: 'st_giraffe', emoji: '🦒', name: 'Zürafa', category: 'animals', tier: 'standard' },
  { id: 'st_elephant', emoji: '🐘', name: 'Büyük Fil', category: 'animals', tier: 'rare' },
  { id: 'st_turtle', emoji: '🐢', name: 'Kaplumbağa', category: 'animals', tier: 'standard' },

  // Uzay & Doğa
  { id: 'st_rocket', emoji: '🚀', name: 'Uzay Roketi', category: 'space', tier: 'rare' },
  { id: 'st_astronaut', emoji: '🧑‍🚀', name: 'Astronot', category: 'space', tier: 'legendary' },
  { id: 'st_planet', emoji: '🪐', name: 'Satürn', category: 'space', tier: 'standard' },
  { id: 'st_star', emoji: '⭐', name: 'Altın Yıldız', category: 'space', tier: 'standard' },
  { id: 'st_rainbow', emoji: '🌈', name: 'Gökkuşağı', category: 'space', tier: 'rare' },
  { id: 'st_lightning', emoji: '⚡', name: 'Şimşek', category: 'space', tier: 'standard' },
  { id: 'st_comet', emoji: '☄️', name: 'Kuyruklu Yıldız', category: 'space', tier: 'rare' },
  { id: 'st_sun', emoji: '☀️', name: 'Parlak Güneş', category: 'space', tier: 'standard' },
  { id: 'st_earth', emoji: '🌍', name: 'Dünya Kaşifi', category: 'space', tier: 'standard' },
  { id: 'st_ufo', emoji: '🛸', name: 'Uçan Daire', category: 'space', tier: 'rare' },
  { id: 'st_clover', emoji: '🍀', name: 'Dört Yaprak Yonca', category: 'space', tier: 'standard' },
  { id: 'st_snow', emoji: '❄️', name: 'Kar Tanesi', category: 'space', tier: 'standard' },
  { id: 'st_fire', emoji: '🔥', name: 'Süper Enerji', category: 'space', tier: 'rare' },
  { id: 'st_wave', emoji: '🌊', name: 'Okyanus Dalgası', category: 'space', tier: 'standard' },
  { id: 'st_mountain', emoji: '🏔️', name: 'Zirve Dağı', category: 'space', tier: 'rare' },
  { id: 'st_galaxy', emoji: '🌌', name: 'Samanyolu', category: 'space', tier: 'legendary' },

  // Kahraman & Spor
  { id: 'st_hero', emoji: '🦸', name: 'Süper Kahraman', category: 'heroes', tier: 'legendary' },
  { id: 'st_ninja', emoji: '🥷', name: 'Gölge Ninja', category: 'heroes', tier: 'rare' },
  { id: 'st_crown', emoji: '👑', name: 'Kral Tacı', category: 'heroes', tier: 'legendary' },
  { id: 'st_trophy', emoji: '🏆', name: 'Altın Kupa', category: 'heroes', tier: 'legendary' },
  { id: 'st_gem', emoji: '💎', name: 'Mavi Elmas', category: 'heroes', tier: 'rare' },
  { id: 'st_medal', emoji: '🥇', name: 'Şampiyon Madalya', category: 'heroes', tier: 'rare' },
  { id: 'st_soccer', emoji: '⚽', name: 'Altın Gol', category: 'heroes', tier: 'standard' },
  { id: 'st_target', emoji: '🎯', name: 'Tam İsabet', category: 'heroes', tier: 'standard' },
  { id: 'st_basketball', emoji: '🏀', name: 'Basketbol Yıldızı', category: 'heroes', tier: 'standard' },
  { id: 'st_swim', emoji: '🏊', name: 'Yüzme Şampiyonu', category: 'heroes', tier: 'standard' },
  { id: 'st_runner', emoji: '🏃', name: 'Hızlı Koşucu', category: 'heroes', tier: 'standard' },
  { id: 'st_wizard', emoji: '🧙‍♂️', name: 'Bilge Kahraman', category: 'heroes', tier: 'rare' },
  { id: 'st_princess', emoji: '👸', name: 'Prenses', category: 'heroes', tier: 'rare' },
  { id: 'st_prince', emoji: '🤴', name: 'Prens', category: 'heroes', tier: 'rare' },
  { id: 'st_muscle', emoji: '💪', name: 'Güçlü Kahraman', category: 'heroes', tier: 'standard' },
  { id: 'st_badge', emoji: '🎖️', name: 'Onur Nişanı', category: 'heroes', tier: 'rare' },

  // Oyun & Hobi
  { id: 'st_gamepad', emoji: '🎮', name: 'Oyun Ustası', category: 'games', tier: 'rare' },
  { id: 'st_robot', emoji: '🤖', name: 'Süper Robot', category: 'games', tier: 'rare' },
  { id: 'st_bike', emoji: '🚲', name: 'Bisiklet', category: 'games', tier: 'standard' },
  { id: 'st_skate', emoji: '🛹', name: 'Kaykay', category: 'games', tier: 'standard' },
  { id: 'st_guitar', emoji: '🎸', name: 'Rock Gitar', category: 'games', tier: 'standard' },
  { id: 'st_magic', emoji: '🪄', name: 'Sihirli Değnek', category: 'games', tier: 'rare' },
  { id: 'st_art', emoji: '🎨', name: 'Küçük Ressam', category: 'games', tier: 'standard' },
  { id: 'st_book', emoji: '📚', name: 'Bilgi Kurdu', category: 'games', tier: 'standard' },
  { id: 'st_car', emoji: '🏎️', name: 'Yarış Arabası', category: 'games', tier: 'rare' },
  { id: 'st_train', emoji: '🚂', name: 'Hızlı Tren', category: 'games', tier: 'standard' },
  { id: 'st_plane', emoji: '✈️', name: 'Kaptan Pilot', category: 'games', tier: 'rare' },
  { id: 'st_teddy', emoji: '🧸', name: 'Oyuncak Ayı', category: 'games', tier: 'standard' },
  { id: 'st_puzzle', emoji: '🧩', name: 'Zeka Küpü', category: 'games', tier: 'standard' },
  { id: 'st_chess', emoji: '♟️', name: 'Satranç Ustası', category: 'games', tier: 'rare' },
  { id: 'st_microscope', emoji: '🔬', name: 'Bilim İnsanı', category: 'games', tier: 'rare' },
  { id: 'st_headphones', emoji: '🎧', name: 'Müzik Keyfi', category: 'games', tier: 'standard' },

  // Tatlı & İkram
  { id: 'st_icecream', emoji: '🍦', name: 'Dondurma', category: 'treats', tier: 'standard' },
  { id: 'st_donut', emoji: '🍩', name: 'Çikolatalı Donut', category: 'treats', tier: 'standard' },
  { id: 'st_cupcake', emoji: '🧁', name: 'Cupcake', category: 'treats', tier: 'standard' },
  { id: 'st_strawberry', emoji: '🍓', name: 'Tatlı Çilek', category: 'treats', tier: 'standard' },
  { id: 'st_pizza', emoji: '🍕', name: 'Pizza Dilimi', category: 'treats', tier: 'standard' },
  { id: 'st_popcorn', emoji: '🍿', name: 'Sinema Mısırı', category: 'treats', tier: 'standard' },
  { id: 'st_watermelon', emoji: '🍉', name: 'Karpuz', category: 'treats', tier: 'standard' },
  { id: 'st_apple', emoji: '🍎', name: 'Kırmızı Elma', category: 'treats', tier: 'standard' },
  { id: 'st_milk', emoji: '🥛', name: 'Sağlıklı Süt', category: 'treats', tier: 'standard' },
  { id: 'st_cookie', emoji: '🍪', name: 'Kurabiye', category: 'treats', tier: 'standard' },
  { id: 'st_cake', emoji: '🎂', name: 'Kutlama Pastası', category: 'treats', tier: 'rare' },
  { id: 'st_honey', emoji: '🍯', name: 'Şifalı Bal', category: 'treats', tier: 'standard' },
  { id: 'st_juice', emoji: '🧃', name: 'Meyve Suyu', category: 'treats', tier: 'standard' },
  { id: 'st_choc', emoji: '🍫', name: 'Çikolata', category: 'treats', tier: 'standard' },
];

export function getShopStickerPrice(sticker: ShopSticker, _baseStarsPerSticker?: number): number {
  if (sticker.category === 'custom' && sticker.starCost && sticker.starCost > 0) return sticker.starCost;
  return 20;
}
