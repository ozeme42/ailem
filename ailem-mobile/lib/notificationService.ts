import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { CalendarEvent, Bill } from './data';
import { parseISO, subMinutes, isAfter, isSameDay, startOfDay, isValid } from 'date-fns';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIFICATIONS_PREF_KEY = '@ailem/notifications-enabled';
let notificationsEnabledCache: boolean | null = null;

/** Kullanıcının bildirim tercihini döndürür (varsayılan: açık). */
export async function getNotificationsEnabled(): Promise<boolean> {
  if (notificationsEnabledCache !== null) return notificationsEnabledCache;
  try {
    const raw = await AsyncStorage.getItem(NOTIFICATIONS_PREF_KEY);
    notificationsEnabledCache = raw === null ? true : raw === 'true';
  } catch {
    notificationsEnabledCache = true;
  }
  return notificationsEnabledCache;
}

// Expo Go'da push/native bildirim desteği SDK 53 sonrasında kaldırıldığı için
// Expo Go içindeyken veya web'deyken modülü yüklemiyoruz; release/dev build'lerde sorunsuz çalışır.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: any = null;

if (!isExpoGo && Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (e) {
    console.warn('Could not initialize expo-notifications:', e);
    Notifications = null;
  }
}

// İzinleri kontrol et ve iste
export async function registerForPushNotificationsAsync() {
  if (!Notifications || isExpoGo) {
    return false;
  }
  if (!(await getNotificationsEnabled())) {
    return false;
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#4f46e5',
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        console.log('Bildirim izni alınamadı!');
        return false;
      }
    } else {
      console.log('Bildirimler fiziksel bir cihazda çalışır');
    }

    return true;
  } catch (err) {
    console.warn('Bildirim servisi başlatılamadı:', err);
    return false;
  }
}

// Bir etkinlik için bildirim kur
export async function scheduleEventNotification(event: CalendarEvent) {
  if (!Notifications || isExpoGo || Platform.OS === 'web') return;
  if (!(await getNotificationsEnabled())) return;
  // Eski bildirimi varsa iptal et (güncelleme durumları için)
  await cancelEventNotification(event.id);

  if (!event.reminderMinutes || event.reminderMinutes <= 0) return;

  const eventDate = parseISO(event.startDate); 
  
  if (event.startTime) {
    const [hours, minutes] = event.startTime.split(':').map(Number);
    eventDate.setHours(hours, minutes, 0, 0);
  } else {
    // Eğer saati yoksa sabah 09:00 kabul edelim
    eventDate.setHours(9, 0, 0, 0);
  }

  // Hatırlatıcı süresini çıkar
  let triggerDate = subMinutes(eventDate, event.reminderMinutes);

  // Eğer bildirim zamanı geçmişteyse kurma
  if (!isAfter(triggerDate, new Date())) return;

  let reminderText = `${event.reminderMinutes} dakika sonra`;
  if (event.reminderMinutes === 60) reminderText = '1 saat sonra';
  if (event.reminderMinutes === 1440) reminderText = 'Yarın';

  const title = `Yaklaşan Etkinlik: ${event.title}`;
  const body = `${event.title} etkinliği ${reminderText} başlayacak. ${event.location ? 'Konum: ' + event.location : ''}`;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { eventId: event.id },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
      identifier: event.id, // ID'yi identifier olarak veriyoruz ki sonra iptal edebilelim
    });
    console.log(`Bildirim kuruldu: ${title} - Zaman: ${triggerDate}`);
  } catch (e) {
    console.warn('Error scheduling event notification:', e);
  }
}

// Belirli bir etkinliğin bildirimini iptal et
export async function cancelEventNotification(eventId: string) {
  if (!Notifications || isExpoGo || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(eventId);
  } catch (e) {
    console.warn('Error cancelling event notification:', e);
  }
}

let lastEventFingerprint: string | null = null;
let lastBillFingerprint: string | null = null;
let lastEvents: CalendarEvent[] = [];
let lastBills: Bill[] = [];

/** Bildirim tercihini kaydeder. Kapatınca planlı tüm bildirimleri iptal eder. */
export async function setNotificationsEnabled(enabled: boolean): Promise<void> {
  notificationsEnabledCache = enabled;
  try {
    await AsyncStorage.setItem(NOTIFICATIONS_PREF_KEY, enabled ? 'true' : 'false');
  } catch (e) {
    console.warn('Bildirim tercihi kaydedilemedi:', e);
  }
  lastEventFingerprint = null;
  lastBillFingerprint = null;

  if (!enabled) {
    if (Notifications && !isExpoGo && Platform.OS !== 'web') {
      try {
        await Notifications.cancelAllScheduledNotificationsAsync();
      } catch (e) {
        console.warn('Planlı bildirimler iptal edilemedi:', e);
      }
    }
    return;
  }
  await registerForPushNotificationsAsync().catch(() => {});
  // Bildirimler kapatılırken veri değişmiş olabilir; açınca son durumu yeniden planla.
  if (lastEvents.length > 0) await syncLocalNotifications(lastEvents);
  if (lastBills.length > 0) await syncBillNotifications(lastBills);
}

// Firebase'den gelen tüm etkinlikleri senkronize et (Silinmişleri iptal et, yenileri kur)
export async function syncLocalNotifications(events: CalendarEvent[]) {
  lastEvents = events;
  if (!Notifications || isExpoGo || Platform.OS === 'web') return;
  if (!(await getNotificationsEnabled())) return;
  try {
    const eventsWithReminder = events.filter(e => e.reminderMinutes && e.reminderMinutes > 0);
    const fingerprint = eventsWithReminder
      .map(e => `${e.id}|${e.startDate}|${e.startTime || ''}|${e.reminderMinutes}|${e.title}|${e.location || ''}`)
      .sort()
      .join(';');
    if (fingerprint === lastEventFingerprint) return;
    lastEventFingerprint = fingerprint;

    // Şu anki kurulu tüm bildirimleri al
    const scheduledNotifications = await Notifications.getAllScheduledNotificationsAsync();
    const scheduledIds = scheduledNotifications.map((n: any) => n.identifier);

    // Hatırlatıcısı olan etkinliklerin ID'leri (hatırlatıcı kaldırılanlar da iptal edilsin)
    const desiredEventIds = new Set(eventsWithReminder.map(e => e.id));

    // Silinmiş veya hatırlatıcısı kaldırılmış etkinliklerin bildirimlerini iptal et (fatura olmayanlar)
    await Promise.allSettled(
      scheduledIds
        .filter((id: string) => !id.startsWith('bill-') && !desiredEventIds.has(id))
        .map((id: string) => cancelEventNotification(id))
    );

    // Aktif etkinlikler için (eğer hatırlatıcı varsa) paralel bildirim kur
    await Promise.allSettled(
      eventsWithReminder.map(e => scheduleEventNotification(e))
    );
  } catch (e) {
    console.warn('Error syncing local notifications:', e);
  }
}

// ─── FATURA BİLDİRİMLERİ (SON ÖDEME GÜNÜ) ──────────────────────────

// Bir fatura için son ödeme günü bildirim kur (Sabah 09:00 veya son gün ise anında)
export async function scheduleBillNotification(bill: Bill) {
  if (!Notifications || isExpoGo || Platform.OS === 'web') return;
  if (!(await getNotificationsEnabled())) return;
  if (!bill || !bill.dueDate || bill.isPaid) {
    if (bill?.id) await cancelBillNotification(bill.id);
    return;
  }

  const billIdentifier = `bill-${bill.id}`;
  await cancelBillNotification(bill.id);

  try {
    const rawDueDate = parseISO(bill.dueDate);
    if (!isValid(rawDueDate)) return;

    const now = new Date();
    const today = startOfDay(now);
    const dueDay = startOfDay(rawDueDate);

    let triggerDate: Date;

    if (isSameDay(dueDay, today)) {
      // Faturanın son günü BUGÜN!
      const morningNine = new Date(now);
      morningNine.setHours(9, 0, 0, 0);

      if (isAfter(morningNine, now)) {
        // Sabah 09:00'dan önceyse 09:00'da çal
        triggerDate = morningNine;
      } else {
        // Sabah 09:00 geçmiş ama gün henüz bitmemişse (saat 22:00'ye kadar)
        // Kullanıcı son günü kaçırmasın diye 10 saniye sonra bildir
        if (now.getHours() < 22) {
          triggerDate = new Date(Date.now() + 10 * 1000);
        } else {
          return; // Gece rahatsız etme
        }
      }
    } else if (isAfter(dueDay, today)) {
      // Gelecek bir gün: son günün sabahı saat 09:00'da bildirim
      triggerDate = new Date(dueDay);
      triggerDate.setHours(9, 0, 0, 0);
    } else {
      // Vadesi geçmiş faturalar için gelecek bildirim planlanmaz
      return;
    }

    const formattedAmount = Number(bill.amount || 0).toLocaleString('tr-TR');
    const title = `⚠️ Fatura Son Ödeme Günü!`;
    const body = `Bugün "${bill.title}" faturanızın son günüdür (₺${formattedAmount}). Gecikme ve kesinti yaşamamak için ödemeyi unutmayın.`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { billId: bill.id, type: 'bill_due_date' },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
      identifier: billIdentifier,
    });

    console.log(`Fatura bildirimi kuruldu: ${title} - Hedef: ${triggerDate.toLocaleString('tr-TR')}`);
  } catch (e) {
    console.log('Error scheduling bill notification:', e);
  }
}

// Belirli bir faturanın bildirimini iptal et (Ödendiğinde veya silindiğinde)
export async function cancelBillNotification(billId: string) {
  if (!Notifications || isExpoGo || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(`bill-${billId}`);
  } catch (e) {
    console.log('Error cancelling bill notification:', e);
  }
}

// Tüm faturaları senkronize et (Ödenmiş/silinmişleri iptal et, bekleyenler için bildirim kur)
export async function syncBillNotifications(bills: Bill[]) {
  lastBills = bills;
  if (!Notifications || isExpoGo || Platform.OS === 'web') return;
  if (!(await getNotificationsEnabled())) return;
  try {
    const fingerprint = bills
      .map(b => `${b.id}|${b.dueDate || ''}|${b.amount || 0}|${b.isPaid ? 1 : 0}|${b.title}`)
      .sort()
      .join(';');
    if (fingerprint === lastBillFingerprint) return;
    lastBillFingerprint = fingerprint;

    const scheduledNotifications = await Notifications.getAllScheduledNotificationsAsync();
    const scheduledBillIds = scheduledNotifications
      .filter((n: any) => n.identifier.startsWith('bill-'))
      .map((n: any) => n.identifier);

    const unpaidBillIdentifiers = new Set(bills.filter(b => !b.isPaid).map(b => `bill-${b.id}`));

    await Promise.allSettled(
      scheduledBillIds
        .filter((ident: string) => !unpaidBillIdentifiers.has(ident))
        .map((ident: string) => Notifications.cancelScheduledNotificationAsync(ident))
    );

    await Promise.allSettled(
      bills
        .filter(b => !b.isPaid)
        .map(b => scheduleBillNotification(b))
    );
  } catch (e) {
    console.log('Error syncing bill notifications:', e);
  }
}

