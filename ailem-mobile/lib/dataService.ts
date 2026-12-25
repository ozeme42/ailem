import { db, storage } from './firebase';
import { collection, getDocs, doc, getDoc, addDoc, updateDoc, deleteDoc, setDoc, writeBatch, query, where, onSnapshot, arrayUnion, arrayRemove, orderBy, limit, Unsubscribe, serverTimestamp } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import type { Book, Task, CalendarEvent, ShoppingList, ShoppingItem, Need, Test, PracticeExam, MealPlan, Recipe, User, FamilyMember, UserLibrary, UserLibraryBook, BookReadingStatus, Mistake, StudyPlan, StudyAssignment, Goal, GoalSection, ReadingSession, AmbientSound, MemorizationItem, MemorizationProgress, Notebook, Note, PrayerProgress, Video, CalorieLog, DailyTracking, BankQuestion, TrackedBook, TrackedBookTest, BudgetCategory, PomodoroProject, PomodoroSession, Summary, PerformanceGoal, Bill, TransactionTemplate, Transaction, Account, QuickTestQuestion, Deck, Flashcard, BehaviorRecord, RewardItem, RewardClaim, FamilyRewardSettings, StickerRecord, BehaviorOption, MemberRewardTarget, EarnedSticker, ShopSticker } from './data';
import { DEFAULT_REWARD_SETTINGS, DEFAULT_POSITIVE_BEHAVIORS, DEFAULT_NEGATIVE_BEHAVIORS } from './data';
import { syncLocalNotifications, syncBillNotifications, cancelBillNotification } from './notificationService';
import { isPast, parseISO, isSameDay, subDays, format, startOfWeek, endOfWeek, subWeeks, isWithinInterval, differenceInDays, startOfMonth, endOfMonth, isFuture, subMonths, addMonths, parse } from 'date-fns';
import { tr } from 'date-fns/locale';

let cachedFamilyEntry: { uid: string; familyId: string | null } | null = null;
const inFlightFamilyIdFetches = new Map<string, Promise<string | null>>();

export const setCachedFamilyId = (uid: string | null, familyId: string | null) => {
    if (!uid) {
        cachedFamilyEntry = null;
        return;
    }
    cachedFamilyEntry = { uid, familyId };
};

const getFamilyIdForUid = async (uid: string): Promise<string | null> => {
    if (cachedFamilyEntry && cachedFamilyEntry.uid === uid && cachedFamilyEntry.familyId) {
        return cachedFamilyEntry.familyId;
    }
    const existing = inFlightFamilyIdFetches.get(uid);
    if (existing) return existing;

    const promise = getDoc(doc(db, 'users', uid))
        .then((userDoc) => {
            const fid = userDoc.exists() ? (userDoc.data()?.familyId || null) : null;
            cachedFamilyEntry = { uid, familyId: fid };
            return fid;
        })
        .catch(() => null)
        .finally(() => {
            inFlightFamilyIdFetches.delete(uid);
        });

    inFlightFamilyIdFetches.set(uid, promise);
    return promise;
};

const getCurrentFamilyId = async (): Promise<string | null> => {
    const auth = getAuth();
    const user = auth.currentUser;
    if (!user) return null;
    return getFamilyIdForUid(user.uid);
}

export function safeParseDate(dateStr: any): Date {
  if (!dateStr) return new Date();
  if (dateStr instanceof Date) return dateStr;
  if (typeof dateStr !== 'string') return new Date(dateStr) || new Date();
  
  // Try ISO parse
  try {
    const parsedDate = parseISO(dateStr);
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  } catch (e) {}

  // Try parsing direct Date
  try {
    const parsedDate = new Date(dateStr);
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  } catch (e) {}

  // Try custom Turkish format e.g. "15 Ağustos 2024" or "01 Ağustos 2024"
  try {
    const parsedDate = parse(dateStr, 'dd MMMM yyyy', new Date(), { locale: tr });
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  } catch (e) {}

  try {
    const parsedDate = parse(dateStr, 'd MMMM yyyy', new Date(), { locale: tr });
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  } catch (e) {}

  try {
    const parsedDate = parse(dateStr, 'yyyy-MM-dd', new Date());
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  } catch (e) {}

  return new Date();
}

function removeUndefined(obj: any): any {
  if (obj === null || obj === undefined) return undefined;
  if (Array.isArray(obj)) return obj.map(removeUndefined);
  if (typeof obj === 'object') {
    const newObj: { [key: string]: any } = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const value = obj[key];
        if (value !== undefined) {
          const cleanedValue = removeUndefined(value);
          if (cleanedValue !== undefined) newObj[key] = cleanedValue;
        }
      }
    }
    return newObj;
  }
  return obj;
}

const onFamilyDataUpdate = <T>(
    collectionName: string,
    callback: (data: T[]) => void,
    runOnce = false,
    orderByField?: string,
    orderByDirection?: 'desc' | 'asc',
    explicitFamilyId?: string | null
): (() => void) => {
    if (explicitFamilyId) {
        let q = query(collection(db, collectionName), where("familyId", "==", explicitFamilyId));
        if (orderByField) q = query(q, orderBy(orderByField, orderByDirection || 'asc'));
        if (runOnce) {
            getDocs(q).then(snapshot => callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as T)))).catch(() => callback([]));
            return () => {};
        } else {
            return onSnapshot(q, (snapshot) => {
                callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as T)));
            }, () => callback([]));
        }
    }

    const auth = getAuth();
    let unsubscribe: Unsubscribe | null = null;
    let isActive = true;
    
    const authUnsubscribe = onAuthStateChanged(auth, async (user) => {
        if (unsubscribe) { unsubscribe(); unsubscribe = null; }
        if (!isActive) return;
        if (user) {
            try {
                const familyId = await getFamilyIdForUid(user.uid);
                if (!isActive) return;
                if (familyId) {
                    let q = query(collection(db, collectionName), where("familyId", "==", familyId));
                    if (orderByField) q = query(q, orderBy(orderByField, orderByDirection || 'asc'));
                    if (runOnce) {
                        const snapshot = await getDocs(q);
                        if (isActive) callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as T)));
                    } else {
                        unsubscribe = onSnapshot(q, (snapshot) => {
                            if (isActive) callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as T)));
                        }, (error) => {
                            console.warn(`Firestore snapshot error for ${collectionName}:`, error);
                            if (isActive) callback([]);
                        });
                    }
                } else callback([]);
            } catch (error) { if (isActive) callback([]); }
        } else callback([]);
    });
    return () => { isActive = false; authUnsubscribe(); if (unsubscribe) unsubscribe(); };
};

// --- FAMILY MEMBERS ---
export const updateFamilyMemberInFamily = async (familyId: string, memberId: string, memberData: Partial<FamilyMember>) => {
  const familyRef = doc(db, 'families', familyId);
  const familySnap = await getDoc(familyRef);
  if (familySnap.exists()) {
    const members = familySnap.data().members || [];
    const memberIndex = members.findIndex((m: any) => m.id === memberId);
    if (memberIndex > -1) {
      members[memberIndex] = { ...members[memberIndex], ...memberData };
      await updateDoc(familyRef, { members });
    }
  }
};

// --- PERFORMANCE GOALS ---
export const onPerformanceGoalsUpdate = (memberId: string, callback: (goals: PerformanceGoal[]) => void) => {
    const q = query(collection(db, 'performanceGoals'), where('memberId', '==', memberId));
    return onSnapshot(q, (snapshot) => {
        callback(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PerformanceGoal)));
    });
};
export const addPerformanceGoal = async (data: Omit<PerformanceGoal, 'id' | 'familyId' | 'createdAt'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'performanceGoals'), { ...removeUndefined(data), familyId, createdAt: new Date().toISOString() });
};
export const updatePerformanceGoal = (id: string, data: Partial<PerformanceGoal>) => updateDoc(doc(db, 'performanceGoals', id), removeUndefined(data));
export const deletePerformanceGoal = (id: string) => deleteDoc(doc(db, "performanceGoals", id));

// --- BILLS ---
export const onBillsUpdate = (callback: (bills: Bill[]) => void, runOnce = false, familyId?: string | null) => {
  return onFamilyDataUpdate<Bill>('bills', (bills) => {
    syncBillNotifications(bills).catch(e => console.warn("Bill notification sync error:", e));
    callback(bills);
  }, runOnce, undefined, undefined, familyId);
};
export const addBill = async (data: Omit<Bill, 'id' | 'familyId'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'bills'), { ...removeUndefined(data), familyId });
};
export const updateBill = (id: string, data: Partial<Bill>) => {
  if (data.isPaid) {
    cancelBillNotification(id).catch(e => console.warn(e));
  }
  return updateDoc(doc(db, 'bills', id), removeUndefined(data));
};
export const deleteBill = (id: string) => {
  cancelBillNotification(id).catch(e => console.warn(e));
  return deleteDoc(doc(db, "bills", id));
};

// --- TRANSACTION TEMPLATES ---
export const onTransactionTemplatesUpdate = (callback: (templates: TransactionTemplate[]) => void, runOnce = false) => onFamilyDataUpdate<TransactionTemplate>('transactionTemplates', callback, runOnce);
export const addTransactionTemplate = async (data: Omit<TransactionTemplate, 'id' | 'familyId'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'transactionTemplates'), { ...removeUndefined(data), familyId });
};
export const updateTransactionTemplate = (id: string, data: Partial<TransactionTemplate>) => updateDoc(doc(db, "transactionTemplates", id), removeUndefined(data));
export const deleteTransactionTemplate = (id: string) => deleteDoc(doc(db, "transactionTemplates", id));


// --- BOOKS & LIBRARY ---
export const onBooksUpdate = (callback: (books: Book[]) => void, runOnce = false, familyId?: string | null) => onFamilyDataUpdate<Book>('mediaItems', callback, runOnce, undefined, undefined, familyId);
export const addBook = async (data: Omit<Book, 'id' | 'familyId' | 'createdAt'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'mediaItems'), { ...data, familyId, createdAt: new Date().toISOString() });
};
export const updateBook = async (id: string, data: Partial<Omit<Book, 'id' | 'familyId' | 'createdAt'>>) => updateDoc(doc(db, 'mediaItems', id), removeUndefined(data));
export const deleteBook = async (id: string) => {
    try {
        const familyId = await getCurrentFamilyId();
        const q = familyId 
            ? query(collection(db, 'userLibraries'), where("familyId", "==", familyId))
            : collection(db, 'userLibraries');
        const libsSnap = await getDocs(q);
        for (const libDoc of libsSnap.docs) {
            const libData = libDoc.data() as UserLibrary;
            if (libData.books && libData.books.some(b => b.bookId === id)) {
                const updatedBooks = libData.books.filter(b => b.bookId !== id);
                await updateDoc(libDoc.ref, { books: updatedBooks }).catch(() => {});
            }
        }
    } catch (e) {
        console.error("Error cleaning up userLibraries on deleteBook:", e);
    }
    return deleteDoc(doc(db, "mediaItems", id));
};

export const onUserLibrariesUpdate = (familyId: string, callback: (libs: UserLibrary[]) => void) => {
    const q = query(collection(db, 'userLibraries'), where("familyId", "==", familyId));
    return onSnapshot(q, (snapshot) => {
        callback(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserLibrary)));
    });
};
export const onSingleUserLibraryUpdate = (uid: string, cb: (lib: UserLibrary | null) => void) => onSnapshot(doc(db, 'userLibraries', uid), d => cb(d.exists() ? d.data() as UserLibrary : null));
export const addBookToMemberLibrary = async (fid: string, mid: string, bid: string) => {
    // 1. Üyeye ait var olan kütüphane belgesini bul (ID'si mid olmayabilir!)
    const q = query(collection(db, 'userLibraries'), where("memberId", "==", mid));
    const querySnapshot = await getDocs(q);
    
    let libRef;
    let books: any[] = [];
    
    if (!querySnapshot.empty) {
        const existingDoc = querySnapshot.docs[0];
        libRef = doc(db, 'userLibraries', existingDoc.id);
        books = existingDoc.data().books || [];
    } else {
        libRef = doc(db, 'userLibraries', mid);
    }
    
    // Kitap daha önce eklenmiş mi kontrol et
    const existingBook = books.find((b: any) => b.bookId === bid);
    
    let result = "added";
    if (existingBook) {
        result = "exists_" + existingBook.status; // exists_to-read, exists_reading, exists_finished
    } else {
        const newBook: UserLibraryBook = { bookId: bid, status: 'to-read', addedAt: new Date().toISOString(), progress: 0 };
        books.push(newBook);
        await setDoc(libRef, { familyId: fid, memberId: mid, books }, { merge: true });
    }

    // mediaItems koleksiyonundaki readers dizisini de güncelle
    const bookRef = doc(db, 'mediaItems', bid);
    const bookSnap = await getDoc(bookRef);
    if (bookSnap.exists()) {
        await updateDoc(bookRef, { readers: arrayUnion(mid) });
    }
    
    return result;
};

export const removeBookFromMemberLibrary = async (fid: string, mid: string, bid: string) => {
    const q = query(collection(db, 'userLibraries'), where("memberId", "==", mid));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) return;

    for (const libDoc of querySnapshot.docs) {
        const books = libDoc.data().books || [];
        const filteredBooks = books.filter((b: any) => b.bookId !== bid);
        if (books.length !== filteredBooks.length) {
            const libRef = doc(db, 'userLibraries', libDoc.id);
            await updateDoc(libRef, { books: filteredBooks });
        }
    }

    // mediaItems koleksiyonundaki readers dizisinden çıkar
    const bookRef = doc(db, 'mediaItems', bid);
    const bookSnap = await getDoc(bookRef);
    if (bookSnap.exists()) {
        await updateDoc(bookRef, { readers: arrayRemove(mid) });
    }
};

export const updateUserBookStatus = async (fid: string, mid: string, bid: string, status: string, progress?: number, summaryImages?: string | string[]) => {
    const q = query(collection(db, 'userLibraries'), where("memberId", "==", mid));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) return;

    for (const libDoc of querySnapshot.docs) {
        const books = libDoc.data().books || [];
        const idx = books.findIndex((b: any) => b.bookId === bid);
        
        if (idx !== -1) {
            books[idx] = { ...books[idx], status, progress: progress ?? books[idx].progress };
            
            if (summaryImages !== undefined) {
                if (Array.isArray(summaryImages)) {
                    books[idx].summaryImageUrls = summaryImages;
                    // Legacy support
                    if (summaryImages.length > 0) {
                        books[idx].summaryImageUrl = summaryImages[0];
                    } else {
                        delete books[idx].summaryImageUrl;
                        delete books[idx].summaryImageUrls;
                    }
                } else {
                    books[idx].summaryImageUrl = summaryImages;
                    books[idx].summaryImageUrls = [summaryImages];
                }
            }
            
            // Okunuyor durumuna geçtiyse ve başlama tarihi yoksa ekle
            if (status === 'reading' && !books[idx].startedAt) {
                books[idx].startedAt = new Date().toISOString();
            }
            
            // Bitti durumuna geçtiyse bitiş tarihini ve %100 ilerlemeyi kaydet
            if (status === 'finished') {
                books[idx].finishedAt = new Date().toISOString();
            }
            
            const libRef = doc(db, 'userLibraries', libDoc.id);
            await updateDoc(libRef, { books });
            return; // Bulduk ve güncelledik, diğer fragmanlara bakmaya gerek yok
        }
    }
};

export const getUserBookProgress = async (memberId: string, bookId: string): Promise<number> => {
    try {
        const q = query(collection(db, 'userLibraries'), where("memberId", "==", memberId));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
            const libDoc = snapshot.docs[0];
            const books = libDoc.data().books || [];
            const book = books.find((b: any) => b.bookId === bookId);
            if (book && book.progress) {
                return book.progress;
            }
        }
    } catch (err) {
        console.error("Error fetching user book progress:", err);
    }
    return 0;
};

import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';

// Accepts both File (web) and Blob (React Native mobile)
export const uploadImageToStorage = async (file: Blob | File, path: string): Promise<string> => {
    const storageRef = ref(storage, path);
    const uploadTask = uploadBytesResumable(storageRef, file as Blob);
    await uploadTask;
    return await getDownloadURL(storageRef);
};

export const uploadFileToStorage = async (file: Blob | File, path: string): Promise<string> => {
    const storageRef = ref(storage, path);
    const uploadTask = uploadBytesResumable(storageRef, file as Blob);
    await uploadTask;
    return await getDownloadURL(storageRef);
};

export const uploadFileUriToStorage = async (uri: string, path: string): Promise<string> => {
    // Use XMLHttpRequest to handle Android content:// URIs (fetch fails on Android)
    const blob: Blob = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.onload = () => resolve(xhr.response);
        xhr.onerror = () => reject(new Error('URI okuma hatası'));
        xhr.responseType = 'blob';
        xhr.open('GET', uri, true);
        xhr.send(null);
    });
    const storageRef = ref(storage, path);
    const uploadTask = uploadBytesResumable(storageRef, blob);
    await uploadTask;
    return await getDownloadURL(storageRef);
};

export const deleteFileFromStorage = async (fileUrl: string): Promise<void> => {
    try {
        if (!fileUrl.includes('firebasestorage.googleapis.com')) return;
        const storageRef = ref(storage, fileUrl);
        await deleteObject(storageRef);
    } catch (error) {
        console.error("Storage'dan dosya silinirken hata:", error);
    }
};

// --- VIDEOS ---
export const onVideosUpdate = (callback: (videos: Video[]) => void, runOnce = false, familyId?: string | null) => onFamilyDataUpdate<Video>('videos', callback, runOnce, undefined, undefined, familyId);
export const addVideo = async (data: Omit<Video, 'id' | 'familyId' | 'createdAt'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'videos'), { ...data, familyId, createdAt: new Date().toISOString() });
};
export const updateVideo = (id: string, data: Partial<Omit<Video, 'id' | 'familyId'>>) => updateDoc(doc(db, 'videos', id), removeUndefined(data));
export const deleteVideo = (id: string) => deleteDoc(doc(db, "videos", id));

// --- TASKS ---
export const onTasksUpdate = (callback: (tasks: Task[]) => void, familyId?: string | null) => onFamilyDataUpdate<Task>('tasks', callback, false, undefined, undefined, familyId);
export const addTask = async (data: Omit<Task, 'id' | 'familyId' | 'createdAt'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'tasks'), { ...data, familyId, createdAt: new Date().toISOString() });
};
export const updateTask = async (id: string, data: Partial<Task>) => updateDoc(doc(db, 'tasks', id), removeUndefined(data));
export const deleteTask = (id: string) => deleteDoc(doc(db, "tasks", id));

// --- CALENDAR ---
export const onCalendarEventsUpdate = (callback: (events: CalendarEvent[]) => void, familyId?: string | null) => {
  return onFamilyDataUpdate<CalendarEvent>('calendarEvents', (events) => {
    const sorted = [...events].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
    syncLocalNotifications(sorted).catch(e => console.error("Notification sync error:", e));
    callback(sorted);
  }, false, undefined, undefined, familyId);
};
export const addCalendarEvent = async (data: Omit<CalendarEvent, 'id' | 'familyId'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    return addDoc(collection(db, 'calendarEvents'), removeUndefined({ ...data, familyId }));
};
export const updateCalendarEvent = (id: string, data: Partial<Omit<CalendarEvent, 'id' | 'familyId'>>) => updateDoc(doc(db, 'calendarEvents', id), removeUndefined(data));
export const deleteCalendarEvent = (id: string) => deleteDoc(doc(db, "calendarEvents", id));

// --- TESTS ---
export const onTestsUpdate = (callback: (tests: Test[]) => void, runOnce = false, orderByField = 'assignedDate', orderByDirection: 'asc' | 'desc' = 'desc') => 
    onFamilyDataUpdate<Test>('tests', callback, runOnce, orderByField, orderByDirection);

export const addTest = async (data: Omit<Test, 'id' | 'familyId' | 'questions'>, questionsForSubcollection?: (BankQuestion | QuickTestQuestion)[]) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("User not in a family");
    const testDocRef = doc(collection(db, 'tests'));
    let openEnded = data.openEnded || questionsForSubcollection?.some(q => 'type' in q && q.type === 'open_ended') || false;
    const mainTestData = { ...data, familyId, openEnded, gradingType: openEnded ? 'manual' : 'auto' };
    await setDoc(testDocRef, removeUndefined(mainTestData));
    if (questionsForSubcollection?.length) {
        const batch = writeBatch(db);
        questionsForSubcollection.forEach((q, idx) => {
            const qRef = doc(collection(testDocRef, 'questions'));
            batch.set(qRef, { 
                questionId: 'id' in q ? (q as any).id : ('questionId' in q ? (q as any).questionId : ''), 
                questionNumber: idx + 1, 
                imageUrl: (q as any).imageUrl || '',
                correctAnswer: (q as any).correctAnswer || '',
                options: (q as any).options || {},
                type: (q as any).type || 'mcq'
            });
        });
        await batch.commit();
    }
};
export const updateTest = async (id: string, data: Partial<Omit<Test, 'id' | 'familyId' | 'questions'>>) => updateDoc(doc(db, 'tests', id), removeUndefined(data));
export const onTestQuestionsUpdate = (testId: string, callback: (questions: any[]) => void) => {
    return onSnapshot(
        query(collection(db, 'tests', testId, 'questions'), orderBy('questionNumber', 'asc')),
        s => callback(s.docs.map(d => ({ id: d.id, ...d.data() } as any)))
    );
};
export const deleteTest = async (id: string, fileUrl?: string) => {
    if (fileUrl) {
        await deleteFileFromStorage(fileUrl);
    }
    return deleteDoc(doc(db, "tests", id));
};

// --- GOALS ---
export const onGoalsUpdate = (callback: (goals: Goal[]) => void, familyId?: string | null) => onFamilyDataUpdate<Goal>('goals', callback, false, undefined, undefined, familyId);
export const getGoal = async (goalId: string): Promise<Goal | null> => {
    const snap = await getDoc(doc(db, 'goals', goalId));
    return snap.exists() ? { id: snap.id, ...snap.data() } as Goal : null;
};
export const addGoal = async (data: Omit<Goal, 'id' | 'familyId' | 'createdAt' | 'status'>) => {
    const familyId = await getCurrentFamilyId();
    const user = getAuth().currentUser;
    if (!familyId || !user) throw new Error("Unauthorized");
    return addDoc(collection(db, 'goals'), { ...data, familyId, creatorId: user.uid, createdAt: new Date().toISOString(), status: 'in-progress', sections: data.sections.map((s, i) => ({ ...s, id: Date.now().toString() + i, status: 'unlocked', completedUnits: 0 })) });
};
export const updateGoal = async (id: string, data: Partial<Omit<Goal, 'id' | 'familyId' | 'creatorId' | 'createdAt'>>) => updateDoc(doc(db, 'goals', id), removeUndefined(data));
export const deleteGoal = (id: string) => deleteDoc(doc(db, "goals", id));

// --- TRACKED BOOKS ---
export const onTrackedBooksUpdate = (callback: (books: TrackedBook[]) => void, runOnce = false) => onFamilyDataUpdate<TrackedBook>('trackedBooks', callback, runOnce);
export const onTrackedBookUpdate = (id: string, cb: (b: TrackedBook | null) => void) => onSnapshot(doc(db, 'trackedBooks', id), d => cb(d.exists() ? {id:d.id, ...d.data()} as any : null));
export const addTrackedBook = async (data: any) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("Unauthorized");
    return addDoc(collection(db, 'trackedBooks'), { subjects: [], ...data, familyId, createdAt: new Date().toISOString() });
};
export const updateTrackedBook = (id: string, data: Partial<Omit<TrackedBook, 'id' | 'familyId'>>) => setDoc(doc(db, 'trackedBooks', id), removeUndefined(data), { merge: true });
export const deleteTrackedBook = async (id: string) => {
    try {
        const testsSnap = await getDocs(query(collection(db, 'trackedBookTests'), where('bookId', '==', id)));
        for (const docItem of testsSnap.docs) {
            await deleteDoc(docItem.ref).catch(() => {});
        }
    } catch (e) {
        console.error("Error deleting book tests:", e);
    }
    return deleteDoc(doc(db, "trackedBooks", id));
};

export const onAllTrackedBookTestsUpdate = (callback: (tests: TrackedBookTest[]) => void) => onFamilyDataUpdate<TrackedBookTest>('trackedBookTests', callback);
export const onTrackedBookTestsUpdate = (id: string, cb: (t: TrackedBookTest[]) => void) => onSnapshot(query(collection(db, 'trackedBookTests'), where('bookId', '==', id)), s => cb(s.docs.map(d => ({id:d.id, ...d.data()} as any))));
export const addTrackedBookTest = async (id: string, data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'trackedBookTests'), { ...data, familyId, bookId: id }); };
export const updateTrackedBookTest = (id: string, data: any) => updateDoc(doc(db, 'trackedBookTests', id), data);
export const deleteTrackedBookTest = (id: string) => deleteDoc(doc(db, 'trackedBookTests', id));

export const addBulkTrackedBookTests = async (bid: string, sid: string, tid: string, count: number, qCount: number, prefix: string) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return;
    const batch = writeBatch(db);
    for (let i = 1; i <= count; i++) {
        const ref = doc(collection(db, 'trackedBookTests'));
        batch.set(ref, { bookId: bid, subjectId: sid, topicId: tid, familyId, name: `${prefix} ${i}`, questionCount: qCount });
    }
    await batch.commit();
};

export const deleteTrackedBookTopic = async (bid: string, sid: string, tid: string) => {
    const bookRef = doc(db, 'trackedBooks', bid);
    const snap = await getDoc(bookRef);
    if (!snap.exists()) return;
    const subjects = snap.data().subjects || [];
    const sIdx = subjects.findIndex((s: any) => s.id === sid);
    if (sIdx !== -1) {
        subjects[sIdx].topics = (subjects[sIdx].topics || []).filter((t: any) => t.id !== tid);
        await updateDoc(bookRef, { subjects });
    }
};
export const deleteTrackedBookSubject = async (bid: string, sid: string) => {
    const bookRef = doc(db, 'trackedBooks', bid);
    const snap = await getDoc(bookRef);
    if (!snap.exists()) return;
    const subjects = (snap.data().subjects || []).filter((s: any) => s.id !== sid);
    await updateDoc(bookRef, { subjects });
};

// --- STUDY PLANS & ASSIGNMENTS ---
export const onStudyPlansUpdate = (callback: (plans: StudyPlan[]) => void) => onFamilyDataUpdate<StudyPlan>('studyPlans', callback);
export const onStudyAssignmentsUpdate = (callback: (assignments: StudyAssignment[]) => void) => onFamilyDataUpdate<StudyAssignment>('studyAssignments', callback);
export const addStudyAssignment = async (data: Omit<StudyAssignment, 'id' | 'familyId' | 'status'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("Unauthorized");
    return addDoc(collection(db, 'studyAssignments'), { ...data, status: 'assigned', familyId });
};
export const deleteStudyAssignment = (id: string) => deleteDoc(doc(db, 'studyAssignments', id));
export const updateStudyAssignment = (id: string, data: Partial<Omit<StudyAssignment, 'id' | 'familyId'>>) => updateDoc(doc(db, 'studyAssignments', id), removeUndefined(data));
export const addStudyPlan = async (data: Omit<StudyPlan, 'id' | 'familyId'>) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) throw new Error("Unauthorized");
    return addDoc(collection(db, 'studyPlans'), { ...data, familyId, createdAt: new Date().toISOString() });
};
export const updateStudyPlan = (id: string, data: any) => updateDoc(doc(db, 'studyPlans', id), removeUndefined(data));
export const deleteStudyPlan = (id: string) => deleteDoc(doc(db, "studyPlans", id));
export const onStudyPlanUpdate = (id: string, cb: (p: StudyPlan | null) => void) => onSnapshot(doc(db, 'studyPlans', id), d => cb(d.exists() ? {id:d.id, ...d.data()} as any : null));

// --- SUMMARIES ---
export const onSummariesUpdate = (cb: (s: Summary[]) => void) => onFamilyDataUpdate<Summary>('summaries', cb);
export const addSummary = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'summaries'), { ...data, familyId, createdAt: new Date().toISOString() }); };
export const updateSummary = (id: string, data: any) => updateDoc(doc(db, 'summaries', id), removeUndefined(data));
export const deleteSummary = (id: string) => deleteDoc(doc(db, 'summaries', id));

// --- NOTEBOOKS ---
export const onNotebookDetailsUpdate = (id: string, cb: (d: any) => void) => onSnapshot(doc(db, 'notebooks', id), async (d) => {
    if (!d.exists()) return cb(null);
    const notebook = { id: d.id, ...d.data() } as any;
    const q = query(collection(db, 'notes'), where('notebookId', '==', id));
    const snap = await getDocs(q);
    cb({ notebook, notes: snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
});

// --- BANK QUESTIONS ---
export const onBankQuestionsUpdate = (callback: (questions: BankQuestion[]) => void) => onFamilyDataUpdate<BankQuestion>('bankQuestions', callback);
export const addBankQuestion = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'bankQuestions'), { ...data, familyId, createdAt: new Date().toISOString() }); };
export const updateBankQuestion = (id: string, data: any) => updateDoc(doc(db, 'bankQuestions', id), removeUndefined(data));
export const deleteBankQuestion = (id: string) => deleteDoc(doc(db, 'bankQuestions', id));
export const addBulkBankQuestions = async (questions: any[]) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return;
    const batch = writeBatch(db);
    questions.forEach(q => {
        const ref = doc(collection(db, 'bankQuestions'));
        batch.set(ref, { ...q, familyId, createdAt: new Date().toISOString() });
    });
    await batch.commit();
};
export const deleteBulkBankQuestions = async (ids: string[]) => {
    const batch = writeBatch(db);
    ids.forEach(id => batch.delete(doc(db, 'bankQuestions', id)));
    await batch.commit();
};

// --- MISTAKES ---
export const onMistakesUpdate = (cb: (m: Mistake[]) => void) => onFamilyDataUpdate<Mistake>('mistakes', cb);
export const addMistake = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'mistakes'), { ...data, familyId, status: 'active', createdAt: new Date().toISOString() }); };
export const deleteMistake = (id: string) => deleteDoc(doc(db, 'mistakes', id));

// --- PRACTICE EXAMS ---
export const onPracticeExamsUpdate = (cb: (e: PracticeExam[]) => void) => onFamilyDataUpdate<PracticeExam>('practiceExams', cb);
export const onSinglePracticeExamUpdate = (id: string, cb: (e: PracticeExam | null) => void) => onSnapshot(doc(db, 'practiceExams', id), d => cb(d.exists() ? {id:d.id, ...d.data()} as any : null));
export const addPracticeExam = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'practiceExams'), { ...data, familyId }); };
export const updatePracticeExam = (id: string, data: any) => updateDoc(doc(db, 'practiceExams', id), removeUndefined(data));
export const deletePracticeExam = (id: string) => deleteDoc(doc(db, "practiceExams", id));

// --- BUDGET ---
export const onBudgetCategoriesUpdate = (cb: (c: BudgetCategory[]) => void) => onFamilyDataUpdate<BudgetCategory>('budgetCategories', cb);
export const addBudgetCategory = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'budgetCategories'), { ...data, familyId }); };
export const updateBudgetCategory = (id: string, data: any) => updateDoc(doc(db, 'budgetCategories', id), data);
export const deleteBudgetCategory = (id: string) => deleteDoc(doc(db, 'budgetCategories', id));

export const onTransactionsUpdate = (cb: (t: Transaction[]) => void, s?: Date, e?: Date) => onFamilyDataUpdate<Transaction>('transactions', cb);
export const onTransactionStatsUpdate = (cb: (s: any) => void) => onFamilyDataUpdate<any>('transactions', (docs) => {
    const stats: any = {};
    docs.forEach(t => {
        const month = t.date.substring(0, 7);
        if (!stats[month]) stats[month] = { income: 0, expense: 0 };
        if (t.type === 'income') stats[month].income += t.amount;
        else stats[month].expense += t.amount;
    });
    cb(stats);
});
export const onAccountsUpdate = (cb: (a: Account[]) => void) => onFamilyDataUpdate<Account>('accounts', cb);
export const addAccount = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'accounts'), { ...data, familyId }); };
export const updateAccount = (id: string, data: any) => updateDoc(doc(db, 'accounts', id), removeUndefined(data));
export const deleteAccount = (id: string) => deleteDoc(doc(db, 'accounts', id));

export const addTransaction = async (data: any) => { 
    const familyId = await getCurrentFamilyId(); 
    const auth = getAuth();
    const user = auth.currentUser;
    return addDoc(collection(db, 'transactions'), { ...data, familyId, ownerId: user?.uid }); 
};
export const updateTransaction = (id: string, data: any) => updateDoc(doc(db, 'transactions', id), removeUndefined(data));
export const deleteTransaction = (id: string) => deleteDoc(doc(db, 'transactions', id));

// --- POMODORO ---
export const onPomodoroProjectsUpdate = (uid: string, cb: (p: PomodoroProject[]) => void) => onSnapshot(query(collection(db, 'pomodoroProjects'), where('memberId', '==', uid)), s => cb(s.docs.map(d => ({id:d.id, ...d.data()} as any))));
export const onPomodoroSessionsForUserUpdate = (uid: string, cb: (s: PomodoroSession[]) => void) => onSnapshot(query(collection(db, 'pomodoroSessions'), where('memberId', '==', uid)), s => cb(s.docs.map(d => ({id:d.id, ...d.data()} as any))));
export const addPomodoroProject = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'pomodoroProjects'), { ...data, familyId, createdAt: new Date().toISOString() }); };
export const deletePomodoroProject = (id: string) => deleteDoc(doc(db, 'pomodoroProjects', id));
export const addPomodoroSession = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'pomodoroSessions'), { ...data, familyId }); };

// --- DAILY TRACKING ---
export const onDailyTrackingsUpdate = (fid: string, mid: string, cb: (t: DailyTracking[]) => void) => onSnapshot(query(collection(db, 'dailyTrackings'), where('familyId', '==', fid), where('memberId', '==', mid)), s => cb(s.docs.map(d => ({id:d.id, ...d.data()} as any))));
export const setDailyTrackingStatus = async (mid: string, item: any, d: Date, checked: boolean) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return;
    const dateKey = format(d, 'yyyy-MM-dd');
    const trackingId = `${mid}_${item.id}_${dateKey}`;
    if (checked) {
        await setDoc(doc(db, 'dailyTrackings', trackingId), { familyId, memberId: mid, itemId: item.id, itemType: item.type, date: dateKey });
    } else {
        await deleteDoc(doc(db, 'dailyTrackings', trackingId));
    }
};

// --- NOTES ---
export const onNotesUpdate = (cb: (n: Note[]) => void) => onFamilyDataUpdate<Note>('notes', cb);
export const onNotebooksUpdate = (cb: (n: Notebook[]) => void) => onFamilyDataUpdate<Notebook>('notebooks', cb);
const cleanDocData = (data: any) => {
  if (!data || typeof data !== 'object') return data;
  const cleaned: any = {};
  for (const key of Object.keys(data)) {
    if (data[key] !== undefined) {
      cleaned[key] = data[key];
    }
  }
  return cleaned;
};

export const addNotebook = async (data: any) => { const familyId = await getCurrentFamilyId(); const user = getAuth().currentUser; return addDoc(collection(db, 'notebooks'), cleanDocData({ ...data, familyId, ownerId: user?.uid, createdAt: new Date().toISOString() })); };
export const updateNotebook = (id: string, data: any) => updateDoc(doc(db, 'notebooks', id), cleanDocData(data));
export const deleteNotebook = async (id: string) => {
    try {
        const notesSnap = await getDocs(query(collection(db, 'notes'), where('notebookId', '==', id)));
        for (const docItem of notesSnap.docs) {
            await deleteDoc(docItem.ref).catch(() => {});
        }
    } catch (e) {
        console.error("Error deleting notebook notes:", e);
    }
    return deleteDoc(doc(db, 'notebooks', id));
};
export const addNoteToSection = async (fid: string, nbid: string, sid: string, data: any) => addDoc(collection(db, 'notes'), cleanDocData({ ...data, familyId: fid, notebookId: nbid, sectionId: sid, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
export const updateNoteInSection = (nbid: string, nid: string, data: any) => updateDoc(doc(db, 'notes', nid), cleanDocData({ ...data, updatedAt: new Date().toISOString() }));
export const deleteNoteFromSection = (nid: string) => deleteDoc(doc(db, 'notes', nid));

// --- HABITS & RECURRENCE ---
export const updateHabitCompletion = async (taskId: string, day: Date, isCompleted: boolean) => {
    const taskRef = doc(db, 'tasks', taskId);
    const snap = await getDoc(taskRef);
    if (!snap.exists()) return;
    const taskData = snap.data() as Task;
    const dayKey = format(day, 'yyyy-MM-dd');
    const allDates = new Set(taskData.completedDates || []);
    if (isCompleted) allDates.add(dayKey); else allDates.delete(dayKey);
    const completedDates = Array.from(allDates).sort();
    let streak = 0;
    if (isCompleted && taskData.recurrenceType === 'daily') {
        let checkDate = new Date(day);
        while (allDates.has(format(checkDate, 'yyyy-MM-dd'))) { streak++; checkDate = subDays(checkDate, 1); }
    }
    await updateDoc(taskRef, { completedDates, streak, bestStreak: Math.max(taskData.bestStreak || 0, streak) });
};

// --- SHARED FAMILY MANAGEMENT SUBSCRIPTION ---
const onFamilyManagementFieldUpdate = <T>(
    fieldName: string,
    fallbackValue: T,
    callback: (value: T) => void
): Unsubscribe => {
    const auth = getAuth();
    let active = true;
    let userUnsub: Unsubscribe | null = null;
    let mgmtUnsub: Unsubscribe | null = null;

    const subscribeToFamilyMgmt = (fid: string) => {
        if (mgmtUnsub) { mgmtUnsub(); mgmtUnsub = null; }
        mgmtUnsub = onSnapshot(
            doc(db, 'familyManagement', fid),
            (mgmtSnap) => {
                if (!active) return;
                callback(mgmtSnap.exists() ? ((mgmtSnap.data()?.[fieldName] as T) ?? fallbackValue) : fallbackValue);
            },
            () => {
                if (active) callback(fallbackValue);
            }
        );
    };

    const authUnsub = onAuthStateChanged(auth, (user) => {
        if (userUnsub) { userUnsub(); userUnsub = null; }
        if (mgmtUnsub) { mgmtUnsub(); mgmtUnsub = null; }
        if (!active) return;

        if (!user) {
            callback(fallbackValue);
            return;
        }

        if (cachedFamilyEntry && cachedFamilyEntry.uid === user.uid && cachedFamilyEntry.familyId) {
            subscribeToFamilyMgmt(cachedFamilyEntry.familyId);
            return;
        }

        let subscribedFid: string | null = null;
        userUnsub = onSnapshot(doc(db, 'users', user.uid), (userDoc) => {
            if (!active) return;
            const fid = userDoc.data()?.familyId || null;
            if (fid) cachedFamilyEntry = { uid: user.uid, familyId: fid };
            if (fid && fid !== subscribedFid) {
                subscribedFid = fid;
                subscribeToFamilyMgmt(fid);
            } else if (!fid) {
                if (mgmtUnsub) { mgmtUnsub(); mgmtUnsub = null; }
                subscribedFid = null;
                callback(fallbackValue);
            }
        });
    });

    return () => {
        active = false;
        authUnsub();
        if (userUnsub) userUnsub();
        if (mgmtUnsub) mgmtUnsub();
    };
};

// --- SUBJECTS & TOPICS ---
export const onSubjectsUpdate = (callback: (subjects: string[]) => void) =>
    onFamilyManagementFieldUpdate<string[]>('educationSubjects', [], callback);
export const updateSubjects = async (subjects: string[]) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) await setDoc(doc(db, 'familyManagement', familyId), { educationSubjects: subjects }, { merge: true });
};
export const onTopicsUpdate = (callback: (topics: string[]) => void) =>
    onFamilyManagementFieldUpdate<string[]>('educationTopics', [], callback);
export const updateTopics = async (topics: string[]) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) await setDoc(doc(db, 'familyManagement', familyId), { educationTopics: topics }, { merge: true });
};

export const onCurriculumMapUpdate = (callback: (map: Record<string, string[]>) => void) =>
    onFamilyManagementFieldUpdate<Record<string, string[]>>('educationCurriculumMap', {}, callback);

export const updateCurriculumMap = async (map: Record<string, string[]>) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) await setDoc(doc(db, 'familyManagement', familyId), { educationCurriculumMap: map }, { merge: true });
};

// --- MEMORIZATION ---
export const onMemorizationItemsUpdate = (cb: (s: MemorizationItem[]) => void, familyId?: string | null) => onFamilyDataUpdate<MemorizationItem>('memorizationItems', cb, false, undefined, undefined, familyId);
export const onMemorizationProgressUpdate = (cb: (s: MemorizationProgress[]) => void, familyId?: string | null) => onFamilyDataUpdate<MemorizationProgress>('memorizationProgress', cb, false, undefined, undefined, familyId);
export const addMemorizationItem = async (data: any) => { const familyId = await getCurrentFamilyId(); return addDoc(collection(db, 'memorizationItems'), { ...data, familyId }); };
export const updateMemorizationItem = (id: string, data: any) => updateDoc(doc(db, 'memorizationItems', id), data);
export const deleteMemorizationItem = (id: string) => deleteDoc(doc(db, 'memorizationItems', id));
export const updateMemorizationProgress = async (itemId: string, memberId: string, completed: boolean) => {
    const familyId = await getCurrentFamilyId();
    const id = `${memberId}_${itemId}`;
    const completedAt = completed ? new Date().toISOString() : null;
    await setDoc(doc(db, 'memorizationProgress', id), { familyId, memberId, itemId, completed, completedAt }, { merge: true });
    // Also update any legacy auto-ID documents for the same member & item so queries stay consistent
    if (familyId) {
        const snap = await getDocs(query(collection(db, 'memorizationProgress'), where('familyId', '==', familyId), where('memberId', '==', memberId), where('itemId', '==', itemId)));
        const batch = writeBatch(db);
        let hasExtra = false;
        snap.docs.forEach((d) => {
            if (d.id !== id) {
                batch.update(d.ref, { completed, completedAt });
                hasExtra = true;
            }
        });
        if (hasExtra) await batch.commit();
    }
};
export const removeMemorizationProgress = async (itemId: string, memberId: string) => {
    const familyId = await getCurrentFamilyId();
    const snap = await getDocs(query(collection(db, 'memorizationProgress'), where('familyId', '==', familyId), where('memberId', '==', memberId), where('itemId', '==', itemId)));
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
};
export const resetAllMemorizationProgress = async () => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return;
    const snap = await getDocs(query(collection(db, 'memorizationProgress'), where('familyId', '==', familyId)));
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
};
export const deleteAllMemorizationItems = async () => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return;
    const batch = writeBatch(db);
    const snapItems = await getDocs(query(collection(db, 'memorizationItems'), where('familyId', '==', familyId)));
    snapItems.docs.forEach(d => batch.delete(d.ref));
    const snapProgress = await getDocs(query(collection(db, 'memorizationProgress'), where('familyId', '==', familyId)));
    snapProgress.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
};

// --- PRAYER ---
export const onSinglePrayerProgressUpdate = (mid: string, cb: (p: PrayerProgress | null) => void) => onSnapshot(doc(db, 'prayerProgress', mid), d => cb(d.exists() ? {id:d.id, ...d.data()} as any : null));
export const onPrayerProgressUpdate = (cb: (p: PrayerProgress[]) => void, familyId?: string | null) => onFamilyDataUpdate<PrayerProgress>('prayerProgress', cb, false, undefined, undefined, familyId);
export const updatePrayerProgress = async (memberId: string, completions: any) => {
    const familyId = await getCurrentFamilyId();
    await setDoc(doc(db, 'prayerProgress', memberId), { familyId, memberId, completions }, { merge: true });
};

// --- MEAL PLAN & RECIPES ---
export const onMealPlanUpdate = (cb: (m: MealPlan) => void, familyId?: string | null) => onFamilyDataUpdate<any>('mealPlans', (docs) => {
    const plan: MealPlan = {};
    docs.forEach(d => { plan[d.id] = d; });
    cb(plan);
}, false, undefined, undefined, familyId);
export const updateMealPlan = async (date: string, plan: any) => {
    const familyId = await getCurrentFamilyId();
    await setDoc(doc(db, 'mealPlans', date), { ...plan, familyId });
};
export const onRecipesUpdate = (cb: (r: Recipe[]) => void, familyId?: string | null) => onFamilyDataUpdate<Recipe>('recipes', cb, false, undefined, undefined, familyId);
export const addRecipe = async (data: any) => { 
    const familyId = await getCurrentFamilyId(); 
    const ref = await addDoc(collection(db, 'recipes'), { ...data, familyId });
    return ref.id;
};
export const updateRecipe = (id: string, data: any) => updateDoc(doc(db, 'recipes', id), data);
export const deleteRecipe = (id: string) => deleteDoc(doc(db, 'recipes', id));

// --- CALORIE LOGS ---
export const onCalorieLogsUpdate = (cb: (l: CalorieLog[]) => void, familyId?: string | null) => onFamilyDataUpdate<CalorieLog>('calorieLogs', cb, false, undefined, undefined, familyId);
export const upsertCalorieLog = async (data: any) => {
    const familyId = await getCurrentFamilyId();
    await setDoc(doc(db, 'calorieLogs', data.id), { ...data, familyId }, { merge: true });
};

// --- NEEDS ---
export const onNeedsUpdate = (cb: (needs: Need[]) => void, familyId?: string | null) =>
    onFamilyDataUpdate<Need>('needs', cb, false, undefined, undefined, familyId);
export const addNeed = async (data: { name: string; isUrgent?: boolean; addedBy?: string }) => {
    const familyId = await getCurrentFamilyId();
    return addDoc(collection(db, 'needs'), {
        name: data.name,
        isUrgent: !!data.isUrgent,
        isPurchased: false,
        addedBy: data.addedBy || '',
        familyId,
        createdAt: new Date().toISOString(),
    });
};
export const updateNeed = (id: string, data: Partial<Pick<Need, 'name' | 'isUrgent' | 'isPurchased'>>) =>
    updateDoc(doc(db, 'needs', id), data);
export const deleteNeed = (id: string) => deleteDoc(doc(db, 'needs', id));

// --- SHOPPING LISTS ---
export const onShoppingListsUpdate = (cb: (l: ShoppingList[]) => void, familyId?: string | null) => onFamilyDataUpdate<ShoppingList>('shoppingLists', cb, false, undefined, undefined, familyId);
export const addShoppingList = async (name: string, icon: string, colorId?: string) => {
    const familyId = await getCurrentFamilyId();
    return addDoc(collection(db, 'shoppingLists'), { name, icon, colorId: colorId || 'ocean', items: [], boughtItems: [], familyId, createdAt: new Date().toISOString() });
};
export const updateShoppingList = (id: string, data: any) => updateDoc(doc(db, 'shoppingLists', id), data);
export const deleteShoppingList = (id: string) => deleteDoc(doc(db, 'shoppingLists', id));
export const addShoppingListItemToList = async (listId: string, item: any) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const payload = {
        ...item,
        id: item?.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        isBought: false,
        createdAt: item?.createdAt || new Date().toISOString(),
    };
    await updateDoc(listRef, { items: arrayUnion(payload) });
};
export const addShoppingListItemsToList = async (listId: string, items: any[]) => {
    if (!items || items.length === 0) return;
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const now = Date.now();
    const payloads = items.map((item, idx) => ({
        ...item,
        id: item?.id || `${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        isBought: false,
        createdAt: item?.createdAt || new Date(now + idx).toISOString(),
    }));
    const existing = snap.data().items || [];
    await updateDoc(listRef, { items: [...existing, ...payloads] });
};
// Web ile ortak isim alias'ı
export const addShoppingListItemsBatchToList = addShoppingListItemsToList;
export const updateShoppingListItemInList = async (
    listId: string,
    itemId: string,
    data: Partial<{ name: string; category: string; quantity?: string; note?: string }>,
    fromBought: boolean = false
) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const field = fromBought ? 'boughtItems' : 'items';
    const items = snap.data()[field] || [];
    const next = items.map((i: any) => (i.id === itemId ? { ...i, ...data } : i));
    await updateDoc(listRef, { [field]: next });
};
export const toggleShoppingListItemStatusInList = async (listId: string, itemId: string, isBought: boolean) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const items = snap.data().items || [];
    const idx = items.findIndex((i: any) => i.id === itemId);
    if (idx !== -1) {
        items[idx].isBought = isBought;
        await updateDoc(listRef, { items });
    }
};
export const moveItemToBought = async (listId: string, itemId: string) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const items = snap.data().items || [];
    const boughtItems = snap.data().boughtItems || [];
    const item = items.find((i: any) => i.id === itemId);
    if (item) {
        await updateDoc(listRef, {
            items: items.filter((i: any) => i.id !== itemId),
            boughtItems: [{ ...item, isBought: true, boughtAt: new Date().toISOString() }, ...boughtItems],
        });
    }
};
export const moveItemToPending = async (listId: string, itemId: string) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const items = snap.data().items || [];
    const boughtItems = snap.data().boughtItems || [];
    const item = boughtItems.find((i: any) => i.id === itemId);
    if (item) {
        await updateDoc(listRef, {
            boughtItems: boughtItems.filter((i: any) => i.id !== itemId),
            items: [{ ...item, isBought: false, createdAt: new Date().toISOString() }, ...items],
        });
    }
};
export const deleteShoppingListItemFromList = async (listId: string, itemId: string, fromBought: boolean) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const field = fromBought ? 'boughtItems' : 'items';
    const items = snap.data()[field] || [];
    const item = items.find((i: any) => i.id === itemId);
    if (item) await updateDoc(listRef, { [field]: arrayRemove(item) });
};
export const deleteMultipleShoppingListItemsFromList = async (listId: string, itemIds: string[], fromBought: boolean) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const field = fromBought ? 'boughtItems' : 'items';
    const items = snap.data()[field] || [];
    const idSet = new Set(itemIds);
    const remaining = items.filter((i: any) => !idSet.has(i.id));
    await updateDoc(listRef, { [field]: remaining });
};
export const moveMultipleShoppingListItemsToBought = async (listId: string, itemIds: string[]) => {
    const listRef = doc(db, 'shoppingLists', listId);
    const snap = await getDoc(listRef);
    if (!snap.exists()) return;
    const items = snap.data().items || [];
    const boughtItems = snap.data().boughtItems || [];
    const idSet = new Set(itemIds);
    const moving = items.filter((i: any) => idSet.has(i.id)).map((i: any) => ({ ...i, isBought: true, boughtAt: new Date().toISOString() }));
    const remaining = items.filter((i: any) => !idSet.has(i.id));
    await updateDoc(listRef, {
        items: remaining,
        boughtItems: [...moving, ...boughtItems],
    });
};
export const clearBoughtItemsFromList = async (listId: string) => {
    const listRef = doc(db, 'shoppingLists', listId);
    await updateDoc(listRef, { boughtItems: [] });
};
// Web ile ortak isim alias'ı
export const clearBoughtItemsInList = clearBoughtItemsFromList;

// --- TAGS & LIBRARY CATEGORIES ---

export const onTagsUpdate = (collectionName: string, callback: (tags: string[]) => void) =>
    onFamilyManagementFieldUpdate<string[]>(collectionName, [], callback);
export const updateTags = async (collectionName: string, tags: string[]) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) await setDoc(doc(db, 'familyManagement', familyId), { [collectionName]: tags }, { merge: true });
};
export const deleteTag = async (collectionName: string, tag: string, type: string) => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return;
    const docRef = doc(db, 'familyManagement', familyId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
        const currentTags = snap.data()[collectionName] || [];
        await updateDoc(docRef, { [collectionName]: currentTags.filter((t: string) => t !== tag) });
    }
};

const commitBookTagUpdates = async (updates: Array<{ ref: any; tags: string[] }>) => {
    for (let i = 0; i < updates.length; i += 400) {
        const chunk = updates.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((item) => batch.update(item.ref, { tags: item.tags }));
        await batch.commit();
    }
};

export const addLibraryCategory = async (categoryName: string): Promise<string | null> => {
    const clean = categoryName.trim();
    if (!clean) return null;
    const familyId = await getCurrentFamilyId();
    if (!familyId) return null;
    const docRef = doc(db, 'familyManagement', familyId);
    const snap = await getDoc(docRef);
    const currentTags: string[] = snap.exists() ? (snap.data()?.libraryTags || []) : [];
    const existing = currentTags.find((t) => t.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    await setDoc(docRef, { libraryTags: [...currentTags, clean] }, { merge: true });
    return clean;
};

export const renameLibraryCategory = async (oldName: string, newName: string): Promise<{ updatedBooks: number }> => {
    const cleanOld = oldName.trim();
    const cleanNew = newName.trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) {
        return { updatedBooks: 0 };
    }
    const familyId = await getCurrentFamilyId();
    if (!familyId) return { updatedBooks: 0 };

    const mgmtRef = doc(db, 'familyManagement', familyId);
    const mgmtSnap = await getDoc(mgmtRef);
    const currentTags: string[] = mgmtSnap.exists() ? (mgmtSnap.data()?.libraryTags || []) : [];
    const nextTags = Array.from(
        new Set(
            (currentTags.includes(cleanOld)
                ? currentTags.map((t) => (t === cleanOld ? cleanNew : t))
                : [...currentTags, cleanNew]
            ).filter(Boolean)
        )
    );
    await setDoc(mgmtRef, { libraryTags: nextTags }, { merge: true });

    const booksSnap = await getDocs(query(collection(db, 'mediaItems'), where('familyId', '==', familyId)));
    const updates: Array<{ ref: any; tags: string[] }> = [];
    booksSnap.docs.forEach((bookDoc) => {
        const data = bookDoc.data() as any;
        if (Array.isArray(data.tags) && data.tags.includes(cleanOld)) {
            const nextBookTags = Array.from(
                new Set<string>((data.tags as string[]).map((t: string) => (t === cleanOld ? cleanNew : t)).filter(Boolean))
            );
            updates.push({ ref: bookDoc.ref, tags: nextBookTags });
        }
    });
    if (updates.length > 0) {
        await commitBookTagUpdates(updates);
    }
    return { updatedBooks: updates.length };
};

export const deleteLibraryCategory = async (tagName: string, removeFromBooks = true): Promise<{ updatedBooks: number }> => {
    const clean = tagName.trim();
    if (!clean) return { updatedBooks: 0 };
    const familyId = await getCurrentFamilyId();
    if (!familyId) return { updatedBooks: 0 };

    const mgmtRef = doc(db, 'familyManagement', familyId);
    const mgmtSnap = await getDoc(mgmtRef);
    if (mgmtSnap.exists()) {
        const currentTags: string[] = mgmtSnap.data()?.libraryTags || [];
        await setDoc(
            mgmtRef,
            { libraryTags: currentTags.filter((t) => String(t).trim() !== clean) },
            { merge: true }
        );
    }

    if (!removeFromBooks) return { updatedBooks: 0 };

    const booksSnap = await getDocs(query(collection(db, 'mediaItems'), where('familyId', '==', familyId)));
    const updates: Array<{ ref: any; tags: string[] }> = [];
    booksSnap.docs.forEach((bookDoc) => {
        const data = bookDoc.data() as any;
        if (Array.isArray(data.tags) && data.tags.some((t: string) => String(t).trim() === clean)) {
            updates.push({
                ref: bookDoc.ref,
                tags: data.tags.filter((t: string) => String(t).trim() !== clean),
            });
        }
    });
    if (updates.length > 0) {
        await commitBookTagUpdates(updates);
    }
    return { updatedBooks: updates.length };
};

export const clearAllLibraryCategories = async (removeFromBooks = true): Promise<{ updatedBooks: number }> => {
    const familyId = await getCurrentFamilyId();
    if (!familyId) return { updatedBooks: 0 };

    const mgmtRef = doc(db, 'familyManagement', familyId);
    await setDoc(mgmtRef, { libraryTags: [] }, { merge: true });

    if (!removeFromBooks) return { updatedBooks: 0 };

    const booksSnap = await getDocs(query(collection(db, 'mediaItems'), where('familyId', '==', familyId)));
    const updates: Array<{ ref: any; tags: string[] }> = [];
    booksSnap.docs.forEach((bookDoc) => {
        const data = bookDoc.data() as any;
        if (Array.isArray(data.tags) && data.tags.length > 0) {
            updates.push({ ref: bookDoc.ref, tags: [] });
        }
    });
    if (updates.length > 0) {
        await commitBookTagUpdates(updates);
    }
    return { updatedBooks: updates.length };
};

// --- BADGES & SYSTEM ---
export const checkAndAwardBadges = async (mid: string, fid: string, context: any) => {
    // Badge logic placeholder
};

export const initializeDefaultData = async (familyId: string, userId: string) => { 
    const batch = writeBatch(db);
    const familyRef = doc(db, 'families', familyId);
    batch.update(familyRef, { defaultDataInitialized: true });
    await batch.commit();
};

export const migrateOrphanBooks = async (fid: string) => {
    const q = query(collection(db, 'mediaItems'), where('familyId', '==', null));
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.update(d.ref, { familyId: fid }));
    await batch.commit();
};

export const getReadingSessions = async (familyId: string) => { if (!familyId) return []; const q = query(collection(db, 'readingSessions'), where('familyId', '==', familyId)); const snapshot = await getDocs(q); return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ReadingSession)); };
export const onReadingSessionsUpdate = (familyId: string, cb: (s: ReadingSession[]) => void) => { if (!familyId) return () => {}; return onSnapshot(query(collection(db, 'readingSessions'), where('familyId', '==', familyId)), snapshot => { cb(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ReadingSession))); }); };
export const addReadingSession = async (data: any) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) return addDoc(collection(db, 'readingSessions'), { ...data, familyId });
};

export const deleteReadingSession = async (sessionId: string) => {
    await deleteDoc(doc(db, 'readingSessions', sessionId));
};

export const onAmbientSoundsUpdate = (cb: (s: AmbientSound[]) => void) => onFamilyDataUpdate<AmbientSound>('ambientSounds', cb);
export const addAmbientSound = async (data: any) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) return addDoc(collection(db, 'ambientSounds'), { ...data, familyId, createdAt: new Date().getTime() });
};
export const updateAmbientSound = (id: string, data: any) => updateDoc(doc(db, 'ambientSounds', id), removeUndefined(data));
export const deleteAmbientSound = (id: string) => deleteDoc(doc(db, 'ambientSounds', id));

// --- EZBERLER / FLASHCARDS ---
export const onDecksUpdate = (cb: (data: Deck[]) => void) => onFamilyDataUpdate<Deck>('decks', cb);
export const addDeck = async (data: any) => {
    const familyId = await getCurrentFamilyId();
    if (familyId) return addDoc(collection(db, 'decks'), { ...data, familyId, createdAt: new Date().getTime() });
};
export const updateDeck = (id: string, data: any) => updateDoc(doc(db, 'decks', id), removeUndefined(data));
export const deleteDeck = (id: string) => deleteDoc(doc(db, 'decks', id));

export const onFlashcardsUpdate = (deckId: string, cb: (data: Flashcard[]) => void) => {
    if (!deckId) return () => {};
    return onSnapshot(query(collection(db, 'flashcards'), where('deckId', '==', deckId)), snapshot => {
        cb(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Flashcard)));
    });
};
export const addFlashcard = async (data: any) => {
    return addDoc(collection(db, 'flashcards'), { ...data, createdAt: new Date().getTime() });
};
export const updateFlashcard = (id: string, data: any) => updateDoc(doc(db, 'flashcards', id), removeUndefined(data));
export const deleteFlashcard = (id: string) => deleteDoc(doc(db, 'flashcards', id));

// --- BEHAVIOR REWARD SYSTEM ---
export const onBehaviorRecordsUpdate = (familyId: string, callback: (records: BehaviorRecord[]) => void) => {
    const q = query(collection(db, 'behaviorRecords'), where('familyId', '==', familyId), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as BehaviorRecord)));
    });
};

export const addBehaviorRecord = async (familyId: string, memberId: string, data: {
    type: 'positive' | 'negative';
    title: string;
    emoji?: string;
    stars: number;
    note?: string;
    createdBy: string;
    memberName: string;
}) => {
    const starsNum = Math.max(1, Number(data.stars) || 1);

    // 1. Update the member's star balance in family document
    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    if (familySnap.exists()) {
        const members = familySnap.data().members || [];
        const idx = members.findIndex((m: any) => 
            String(m.id) === String(memberId) || (m.uid && String(m.uid) === String(memberId))
        );
        if (idx > -1) {
            const currentBalance = Number(members[idx].starBalance) || 0;
            const currentTotal = Number(members[idx].totalStarsEarned) || 0;
            const delta = data.type === 'positive' ? starsNum : -starsNum;
            const newBalance = Math.max(0, currentBalance + delta);
            const newTotal = data.type === 'positive' ? currentTotal + starsNum : currentTotal;
            members[idx] = { ...members[idx], starBalance: newBalance, totalStarsEarned: newTotal };
            await updateDoc(familyRef, { members });
        }
    }

    // 2. Save the record in behaviorRecords collection for history logging
    try {
        const record: any = {
            familyId,
            memberId,
            type: data.type,
            title: data.title,
            emoji: data.emoji || (data.type === 'positive' ? '⭐' : '⚠️'),
            stars: starsNum,
            createdBy: data.createdBy || 'Ebeveyn',
            memberName: data.memberName,
            createdAt: new Date().toISOString(),
        };
        if (data.note) record.note = data.note;
        const ref = await addDoc(collection(db, 'behaviorRecords'), record);
        return ref.id;
    } catch (recordErr) {
        console.warn('Could not log behavior record:', recordErr);
        return null;
    }
};

export const deleteBehaviorRecord = async (familyId: string, recordId: string) => {
    const recordRef = doc(db, 'behaviorRecords', recordId);
    const recordSnap = await getDoc(recordRef);
    if (!recordSnap.exists()) return;
    
    const recordData = recordSnap.data();
    const { memberId, type, stars } = recordData;

    await deleteDoc(recordRef);

    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    if (familySnap.exists()) {
        const members = familySnap.data().members || [];
        const idx = members.findIndex((m: any) => String(m.id) === String(memberId) || (m.uid && String(m.uid) === String(memberId)));
        if (idx > -1) {
            const currentBalance = members[idx].starBalance ?? 0;
            const currentTotal = members[idx].totalStarsEarned ?? 0;
            
            const newBalance = type === 'positive' 
                ? Math.max(0, currentBalance - stars)
                : currentBalance + stars;
            
            const newTotal = type === 'positive'
                ? Math.max(0, currentTotal - stars)
                : currentTotal;

            members[idx] = { ...members[idx], starBalance: newBalance, totalStarsEarned: newTotal };
            await updateDoc(familyRef, { members });
        }
    }
};

// Reward Items (Market)
export const onRewardItemsUpdate = (familyId: string, callback: (items: RewardItem[]) => void) => {
    const q = query(collection(db, 'rewardItems'), where('familyId', '==', familyId));
    return onSnapshot(q, (snap) => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as RewardItem)));
    });
};

export const addRewardItem = async (data: Omit<RewardItem, 'id'>) => {
    return addDoc(collection(db, 'rewardItems'), data);
};

export const updateRewardItem = (id: string, data: Partial<RewardItem>) => updateDoc(doc(db, 'rewardItems', id), data);
export const deleteRewardItem = (id: string) => deleteDoc(doc(db, 'rewardItems', id));

// Reward Claims
export const onRewardClaimsUpdate = (familyId: string, callback: (claims: RewardClaim[]) => void) => {
    const q = query(collection(db, 'rewardClaims'), where('familyId', '==', familyId), orderBy('claimedAt', 'desc'));
    return onSnapshot(q, (snap) => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as RewardClaim)));
    });
};

export const claimReward = async (familyId: string, memberId: string, memberName: string, reward: RewardItem) => {
    return addDoc(collection(db, 'rewardClaims'), {
        familyId,
        memberId,
        memberName,
        rewardId: reward.id,
        rewardTitle: reward.title,
        rewardEmoji: reward.emoji,
        starCost: reward.starCost,
        status: 'pending',
        claimedAt: new Date().toISOString(),
    });
};

export const approveRewardClaim = async (familyId: string, claimId: string, memberId: string, starCost: number, resolvedBy: string) => {
    // Update claim status
    await updateDoc(doc(db, 'rewardClaims', claimId), {
        status: 'approved',
        resolvedAt: new Date().toISOString(),
        resolvedBy,
    });
    // Deduct stars from member balance
    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    if (familySnap.exists()) {
        const members = familySnap.data().members || [];
        const idx = members.findIndex((m: any) => String(m.id) === String(memberId) || (m.uid && String(m.uid) === String(memberId)));
        if (idx > -1) {
            const currentBalance = members[idx].starBalance ?? 0;
            members[idx] = { ...members[idx], starBalance: Math.max(0, currentBalance - starCost) };
            await updateDoc(familyRef, { members });
        }
    }
};

export const rejectRewardClaim = async (claimId: string, resolvedBy: string) => {
    return updateDoc(doc(db, 'rewardClaims', claimId), {
        status: 'rejected',
        resolvedAt: new Date().toISOString(),
        resolvedBy,
    });
};

// --- STICKER SYSTEM (2-tier) ---
export const getFamilyRewardSettings = async (familyId: string): Promise<FamilyRewardSettings> => {
    const ref = doc(db, 'rewardSettings', familyId);
    const snap = await getDoc(ref);
    if (snap.exists()) return { familyId, ...DEFAULT_REWARD_SETTINGS, ...snap.data() } as FamilyRewardSettings;
    return { familyId, ...DEFAULT_REWARD_SETTINGS };
};

export const onRewardSettingsUpdate = (familyId: string, callback: (s: FamilyRewardSettings) => void) => {
    const ref = doc(db, 'rewardSettings', familyId);
    return onSnapshot(ref, (snap) => {
        if (snap.exists()) callback({ familyId, ...DEFAULT_REWARD_SETTINGS, ...snap.data() } as FamilyRewardSettings);
        else callback({ familyId, ...DEFAULT_REWARD_SETTINGS });
    });
};

export const saveFamilyRewardSettings = async (familyId: string, settings: Partial<Omit<FamilyRewardSettings, 'familyId'>>) => {
    const ref = doc(db, 'rewardSettings', familyId);
    await setDoc(ref, { familyId, ...settings }, { merge: true });
};

export const onStickerRecordsUpdate = (familyId: string, callback: (records: StickerRecord[]) => void) => {
    const q = query(collection(db, 'stickerRecords'), where('familyId', '==', familyId), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as StickerRecord)));
    });
};

// Etiket ver: X yıldız harca (veya harcamadan), 1 etiket ekle
export const awardSticker = async (
    familyId: string,
    memberId: string,
    memberName: string,
    starsPerSticker: number = 20,
    count: number = 1,
    createdBy: string = 'Ebeveyn',
    note?: string,
    deductStars: boolean = true,
    pickedSticker?: { emoji: string; name: string }
) => {
    const validStarsPerSticker = Number(starsPerSticker) || 20;
    const validCount = Number(count) || 1;
    const starsSpent = deductStars ? validStarsPerSticker * validCount : 0;
    const nowIso = new Date().toISOString();

    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    if (!familySnap.exists()) throw new Error('Aile bulunamadı');

    const members = familySnap.data().members || [];
    const idx = members.findIndex((m: any) => String(m.id) === String(memberId) || (m.uid && String(m.uid) === String(memberId)));
    if (idx === -1) throw new Error('Üye bulunamadı');

    const currentStarBalance = Number(members[idx].starBalance) || 0;
    const currentStickerBalance = Number(members[idx].stickerBalance) || 0;
    const currentTotalStickers = Number(members[idx].totalStickersEarned) || 0;

    if (deductStars && currentStarBalance < starsSpent) {
        throw new Error(`Yetersiz Yıldız! Gereken: ${starsSpent}, Mevcut: ${currentStarBalance}`);
    }

    const nextCollection: EarnedSticker[] = Array.isArray(members[idx].stickerCollection)
        ? [...members[idx].stickerCollection]
        : [];
    while (nextCollection.length < currentStickerBalance) {
        nextCollection.push({
            id: `legacy_${nextCollection.length}`,
            emoji: '🌟',
            name: 'Etiket',
            earnedAt: nowIso,
        });
    }
    for (let i = 0; i < validCount; i++) {
        nextCollection.push({
            id: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
            emoji: pickedSticker?.emoji || '🌟',
            name: pickedSticker?.name || 'Yıldız Etiketi',
            earnedAt: nowIso,
            starsSpent: deductStars ? validStarsPerSticker : 0,
        });
    }

    const starBalance = Math.max(0, currentStarBalance - starsSpent);
    const stickerBalance = currentStickerBalance + validCount;
    const totalStickersEarned = currentTotalStickers + validCount;

    members[idx] = { ...members[idx], starBalance, stickerBalance, totalStickersEarned, stickerCollection: nextCollection };
    await updateDoc(familyRef, { members });

    const stickerLabel = pickedSticker ? `${pickedSticker.emoji} ${pickedSticker.name}` : `${validCount} etiket`;
    const record: any = {
        familyId,
        memberId,
        memberName,
        type: 'sticker_awarded',
        count: validCount,
        starsSpent,
        createdAt: nowIso,
        createdBy: createdBy || 'Ebeveyn',
        note: note || (deductStars ? `${starsSpent} yıldız ile ${stickerLabel} alındı` : `Doğrudan ${stickerLabel} eklendi`),
    };
    if (pickedSticker) {
        record.stickerEmoji = pickedSticker.emoji;
        record.stickerName = pickedSticker.name;
    }
    await addDoc(collection(db, 'stickerRecords'), record);
};

// Büyük ödül ver: X etiket harca, büyük ödül sayacını artır
export const awardBigReward = async (
    familyId: string,
    memberId: string,
    memberName: string,
    stickersPerBigReward: number = 10,
    createdBy: string = 'Ebeveyn',
    rewardTitle: string = 'Büyük Ödül',
    note?: string
) => {
    const validStickersNeeded = Number(stickersPerBigReward) || 10;

    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    if (!familySnap.exists()) throw new Error('Aile bulunamadı');

    const members = familySnap.data().members || [];
    const idx = members.findIndex((m: any) => String(m.id) === String(memberId) || (m.uid && String(m.uid) === String(memberId)));
    if (idx === -1) throw new Error('Üye bulunamadı');

    const currentStickerBalance = Number(members[idx].stickerBalance) || 0;
    if (currentStickerBalance < validStickersNeeded) {
        throw new Error(`Yetersiz Etiket! Gereken: ${validStickersNeeded}, Mevcut: ${currentStickerBalance}`);
    }

    const currentTotalBigRewards = Number(members[idx].totalBigRewardsEarned) || 0;
    const prevCollection: EarnedSticker[] = Array.isArray(members[idx].stickerCollection)
        ? [...members[idx].stickerCollection]
        : [];
    const nextCollection = prevCollection.slice(validStickersNeeded);

    const stickerBalance = Math.max(0, currentStickerBalance - validStickersNeeded);
    const totalBigRewardsEarned = currentTotalBigRewards + 1;

    members[idx] = { ...members[idx], stickerBalance, totalBigRewardsEarned, stickerCollection: nextCollection };
    await updateDoc(familyRef, { members });

    // Ödül kaydı, üye bakiyesi güncellendikten sonra yazılır
    const record: any = {
        familyId,
        memberId,
        memberName,
        type: 'big_reward_awarded',
        count: validStickersNeeded,
        createdAt: new Date().toISOString(),
        createdBy: createdBy || 'Ebeveyn',
    };
    record.note = note || `${rewardTitle} ödülü kazanıldı! (${validStickersNeeded} etiket harcandı)`;
    await addDoc(collection(db, 'stickerRecords'), record);
};

// Manuel etiket düzeltme (etiket geri al)
export const removeSticker = async (
    familyId: string,
    memberId: string,
    memberName: string,
    count: number = 1,
    createdBy: string = 'Ebeveyn',
    refundStars: number = 0,
    note?: string
) => {
    const validCount = Math.max(1, Number(count) || 1);
    const validRefundStars = Math.max(0, Number(refundStars) || 0);

    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    if (!familySnap.exists()) throw new Error('Aile bulunamadı');

    const members = familySnap.data().members || [];
    const idx = members.findIndex((m: any) => String(m.id) === String(memberId) || (m.uid && String(m.uid) === String(memberId)));
    if (idx === -1) throw new Error('Üye bulunamadı');

    const currentStickerBalance = Number(members[idx].stickerBalance) || 0;
    if (currentStickerBalance <= 0) {
        throw new Error('Geri alınacak etiket bulunmuyor.');
    }

    const actualRemoved = Math.min(validCount, currentStickerBalance);
    const currentTotalStickers = Number(members[idx].totalStickersEarned) || 0;
    const currentStarBalance = Number(members[idx].starBalance) || 0;

    const stickerBalance = Math.max(0, currentStickerBalance - actualRemoved);
    const totalStickersEarned = Math.max(0, currentTotalStickers - actualRemoved);
    const starBalance = currentStarBalance + validRefundStars;
    const prevCollection: EarnedSticker[] = Array.isArray(members[idx].stickerCollection)
        ? [...members[idx].stickerCollection]
        : [];
    const nextCollection = prevCollection.slice(0, Math.min(prevCollection.length, stickerBalance));

    members[idx] = { ...members[idx], stickerBalance, totalStickersEarned, starBalance, stickerCollection: nextCollection };
    await updateDoc(familyRef, { members });

    const defaultNote = validRefundStars > 0
        ? `${actualRemoved} etiket geri alındı (+${validRefundStars} ⭐ iade edildi)`
        : `${actualRemoved} etiket geri alındı`;

    const record: any = {
        familyId,
        memberId,
        memberName,
        type: 'sticker_removed',
        count: actualRemoved,
        note: note || defaultNote,
        createdAt: new Date().toISOString(),
        createdBy: createdBy || 'Ebeveyn',
    };
    if (validRefundStars > 0) record.starsRefunded = validRefundStars;
    await addDoc(collection(db, 'stickerRecords'), record);
};

export const addOrUpdateCustomShopSticker = async (familyId: string, sticker: ShopSticker) => {
    const currentSettings = await getFamilyRewardSettings(familyId);
    const currentCustom = currentSettings.customShopStickers || [];
    const idx = currentCustom.findIndex((s) => s.id === sticker.id);
    const updated = idx > -1
        ? currentCustom.map((s, i) => (i === idx ? sticker : s))
        : [...currentCustom, sticker];
    await saveFamilyRewardSettings(familyId, { customShopStickers: updated });
};

export const deleteCustomShopSticker = async (familyId: string, stickerId: string) => {
    const currentSettings = await getFamilyRewardSettings(familyId);
    const updated = (currentSettings.customShopStickers || []).filter((s) => s.id !== stickerId);
    await saveFamilyRewardSettings(familyId, { customShopStickers: updated });
};

export const addOrUpdateBehaviorOption = async (familyId: string, option: BehaviorOption) => {
    const settings = await getFamilyRewardSettings(familyId);
    let behaviors = settings.customBehaviors;
    if (!behaviors || behaviors.length === 0) {
        behaviors = [
            ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `pos_${i}`, ...b, type: 'positive' as const })),
            ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({ id: `neg_${i}`, ...b, type: 'negative' as const })),
        ];
    }
    const idx = behaviors.findIndex(b => b.id === option.id);
    if (idx > -1) {
        behaviors[idx] = option;
    } else {
        behaviors.push(option);
    }
    await saveFamilyRewardSettings(familyId, { customBehaviors: behaviors });
};

export const deleteBehaviorOption = async (familyId: string, optionId: string) => {
    const settings = await getFamilyRewardSettings(familyId);
    let behaviors = settings.customBehaviors;
    if (!behaviors || behaviors.length === 0) {
        behaviors = [
            ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `pos_${i}`, ...b, type: 'positive' as const })),
            ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({ id: `neg_${i}`, ...b, type: 'negative' as const })),
        ];
    }
    behaviors = behaviors.filter(b => b.id !== optionId);
    await saveFamilyRewardSettings(familyId, { customBehaviors: behaviors });
};

export const saveMemberRewardTarget = async (familyId: string, memberId: string, target: MemberRewardTarget) => {
    const settings = await getFamilyRewardSettings(familyId);
    const memberTargets = { ...(settings.memberTargets || {}), [memberId]: target };
    await saveFamilyRewardSettings(familyId, { memberTargets });
};
