import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const NOTIF_PREFS_KEY = 'equinox_notif_prefs_v1';
const LEGACY_NOTIFS_KEY = 'equinox_notifs_enabled';

export interface NotificationPreferences {
  dailyRemindersEnabled: boolean;
  wellbeingPromptsEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  scheduledReminderId: string | null;
}

const DEFAULT_PREFS: NotificationPreferences = {
  dailyRemindersEnabled: false,
  wellbeingPromptsEnabled: true,
  reminderHour: 20,
  reminderMinute: 0,
  scheduledReminderId: null,
};

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Safe fallback in test or unsupported environments
  }
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        dailyRemindersEnabled: parsed?.dailyRemindersEnabled === true,
        wellbeingPromptsEnabled: parsed?.wellbeingPromptsEnabled !== false,
        reminderHour:
          typeof parsed?.reminderHour === 'number' ? parsed.reminderHour : 20,
        reminderMinute:
          typeof parsed?.reminderMinute === 'number' ? parsed.reminderMinute : 0,
        scheduledReminderId:
          typeof parsed?.scheduledReminderId === 'string'
            ? parsed.scheduledReminderId
            : null,
      };
    }

    // Migrate legacy boolean key if present
    const legacy = await AsyncStorage.getItem(LEGACY_NOTIFS_KEY);
    if (legacy !== null) {
      const enabled = legacy === 'true';
      const migrated: NotificationPreferences = {
        ...DEFAULT_PREFS,
        dailyRemindersEnabled: enabled,
        wellbeingPromptsEnabled: enabled,
      };
      await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // Return defaults on storage read error
  }
  return { ...DEFAULT_PREFS };
}

async function saveNotificationPreferences(
  prefs: NotificationPreferences
): Promise<void> {
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs));
  await AsyncStorage.setItem(
    LEGACY_NOTIFS_KEY,
    String(prefs.dailyRemindersEnabled)
  );
}

export async function requestNotificationPermissionIfNeeded(): Promise<{
  granted: boolean;
  status: string;
}> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted || existing.status === 'granted') {
      return { granted: true, status: existing.status };
    }
    const requested = await Notifications.requestPermissionsAsync();
    return {
      granted: Boolean(requested.granted || requested.status === 'granted'),
      status: requested.status,
    };
  } catch {
    return { granted: false, status: 'unavailable' };
  }
}

export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore if unavailable
  }
}

export async function setDailyRemindersEnabled(enabled: boolean): Promise<{
  prefs: NotificationPreferences;
  permissionGranted: boolean;
  errorMessage?: string;
}> {
  configureNotificationHandler();
  const current = await getNotificationPreferences();

  if (!enabled) {
    await cancelAllReminders();
    const updated: NotificationPreferences = {
      ...current,
      dailyRemindersEnabled: false,
      scheduledReminderId: null,
    };
    await saveNotificationPreferences(updated);
    return { prefs: updated, permissionGranted: true };
  }

  const perm = await requestNotificationPermissionIfNeeded();
  if (!perm.granted) {
    const updated: NotificationPreferences = {
      ...current,
      dailyRemindersEnabled: false,
      scheduledReminderId: null,
    };
    await saveNotificationPreferences(updated);
    return {
      prefs: updated,
      permissionGranted: false,
      errorMessage:
        'Notification permission was not granted. You can enable it later in your device Settings.',
    };
  }

  // Prevent duplicate scheduling by canceling previous scheduled notifications first
  await cancelAllReminders();

  let scheduledId: string | null = null;
  try {
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Evening Check-In',
        body: 'Take a quiet moment to log how your day felt in Equinox.',
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: current.reminderHour,
        minute: current.reminderMinute,
      },
    });
  } catch {
    return {
      prefs: current,
      permissionGranted: true,
      errorMessage: 'Could not schedule reminder on this device.',
    };
  }

  const updated: NotificationPreferences = {
    ...current,
    dailyRemindersEnabled: true,
    scheduledReminderId: scheduledId,
  };
  await saveNotificationPreferences(updated);
  return { prefs: updated, permissionGranted: true };
}

export async function setWellbeingPromptsEnabled(
  enabled: boolean
): Promise<NotificationPreferences> {
  const current = await getNotificationPreferences();
  const updated: NotificationPreferences = {
    ...current,
    wellbeingPromptsEnabled: enabled,
  };
  await saveNotificationPreferences(updated);
  return updated;
}

/**
 * Reconciles scheduled OS notifications on app startup / foreground transitions.
 * Ensures disabled reminders stay canceled and enabled reminders aren't duplicated.
 */
export async function syncNotificationSchedule(): Promise<void> {
  const prefs = await getNotificationPreferences();
  if (!prefs.dailyRemindersEnabled) {
    await cancelAllReminders();
    return;
  }

  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.status !== 'granted') {
      await cancelAllReminders();
      await saveNotificationPreferences({
        ...prefs,
        dailyRemindersEnabled: false,
        scheduledReminderId: null,
      });
      return;
    }

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    if (scheduled.length !== 1) {
      await setDailyRemindersEnabled(true);
    }
  } catch {
    // Safe no-op in unsupported environments
  }
}

export async function sendWellbeingSupportNotificationIfAllowed(): Promise<boolean> {
  const prefs = await getNotificationPreferences();
  if (!prefs.wellbeingPromptsEnabled || !prefs.dailyRemindersEnabled) {
    return false;
  }
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.status !== 'granted') return false;

    configureNotificationHandler();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'A gentle check-in from Equinox',
        body: 'You have logged a few heavier days recently. Support resources and breathing exercises are available whenever you need them.',
        sound: false,
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
