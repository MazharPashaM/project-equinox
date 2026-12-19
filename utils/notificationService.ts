import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const NOTIF_PREFS_KEY = 'equinox_notif_prefs_v1';
const LEGACY_NOTIFS_KEY = 'equinox_notifs_enabled';
const DAILY_CHANNEL_ID = 'daily-checkin';
const SUPPORT_CHANNEL_ID = 'wellbeing-support';

export type ReminderTargetScreen = 'CheckIn' | 'Breathe' | 'QuoteViewer' | 'Counsellor';

interface ReminderPrompt {
  category: 'checkin' | 'breathe' | 'quotes';
  targetScreen: ReminderTargetScreen;
  title: string;
  body: string;
}

const REMINDER_PROMPTS: ReminderPrompt[] = [
  {
    category: 'checkin',
    targetScreen: 'CheckIn',
    title: 'Quick Mood Check-In',
    body: 'How are you feeling right now? Log a quick check-in.',
  },
  {
    category: 'breathe',
    targetScreen: 'Breathe',
    title: 'Time to Breathe',
    body: 'Take 60 quiet seconds to reset with guided breathing.',
  },
  {
    category: 'quotes',
    targetScreen: 'QuoteViewer',
    title: 'Today’s Mindful Quote',
    body: 'Open Equinox for a fresh quote to ground your day.',
  },
  {
    category: 'checkin',
    targetScreen: 'CheckIn',
    title: 'Pause & Reflect',
    body: 'Take 30 seconds to check in with your mood today.',
  },
  {
    category: 'breathe',
    targetScreen: 'Breathe',
    title: 'Slow Down for a Minute',
    body: 'A short breathing session can help clear your mind.',
  },
  {
    category: 'quotes',
    targetScreen: 'QuoteViewer',
    title: 'A Thought for Today',
    body: 'Swipe through today’s reflections in Quotes.',
  },
  {
    category: 'checkin',
    targetScreen: 'CheckIn',
    title: 'Track Your Day',
    body: 'Notice what shaped your mood today in Equinox.',
  },
  {
    category: 'breathe',
    targetScreen: 'Breathe',
    title: 'Catch Your Breath',
    body: 'Step away for a calm breathing break in Equinox.',
  },
  {
    category: 'quotes',
    targetScreen: 'QuoteViewer',
    title: 'Daily Inspiration',
    body: 'Read a calming quote and save your favorite.',
  },
];

export interface NotificationPreferences {
  dailyRemindersEnabled: boolean;
  wellbeingPromptsEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  scheduledReminderId: string | null;
  lastPromptIndex?: number;
  lastPromptDate?: string | null;
}

const DEFAULT_PREFS: NotificationPreferences = {
  dailyRemindersEnabled: false,
  wellbeingPromptsEnabled: true,
  reminderHour: 20,
  reminderMinute: 0,
  scheduledReminderId: null,
  lastPromptIndex: -1,
  lastPromptDate: null,
};

let handlerConfigured = false;
let channelsConfigured = false;

const getLocalDateKey = () => {
  const now = new Date();
  return (
    now.getFullYear() +
    '-' +
    String(now.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(now.getDate()).padStart(2, '0')
  );
};

export function formatReminderTime(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minStr = String(minute).padStart(2, '0');
  return `${hour12}:${minStr} ${period}`;
}

function getNextPrompt(lastIndex: number): { index: number; prompt: ReminderPrompt } {
  const safeLast = Number.isInteger(lastIndex) ? lastIndex : -1;
  const nextIndex = (safeLast + 1) % REMINDER_PROMPTS.length;
  return { index: nextIndex, prompt: REMINDER_PROMPTS[nextIndex] };
}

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

async function ensureAndroidChannels(): Promise<void> {
  if (channelsConfigured || Platform.OS !== 'android') return;
  channelsConfigured = true;
  try {
    if (typeof Notifications.setNotificationChannelAsync === 'function') {
      await Notifications.setNotificationChannelAsync(DAILY_CHANNEL_ID, {
        name: 'Daily Check-In & Mindful Reminders',
        importance: 3,
        sound: null,
      });
      await Notifications.setNotificationChannelAsync(SUPPORT_CHANNEL_ID, {
        name: 'Wellbeing Support Prompts',
        importance: 3,
        sound: null,
      });
    }
  } catch {
    // Ignore on unsupported environments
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
        lastPromptIndex:
          typeof parsed?.lastPromptIndex === 'number' ? parsed.lastPromptIndex : -1,
        lastPromptDate:
          typeof parsed?.lastPromptDate === 'string' ? parsed.lastPromptDate : null,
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

const DEFAULT_DAILY_SLOTS: {
  hour: number;
  minute: number;
  prompts: ReminderPrompt[];
}[] = [
  {
    hour: 6,
    minute: 0,
    prompts: [
      {
        category: 'breathe',
        targetScreen: 'Breathe',
        title: 'Good Morning',
        body: 'Start your day with a calm 60-second breath.',
      },
      {
        category: 'checkin',
        targetScreen: 'CheckIn',
        title: 'Morning Check-In',
        body: 'Set a gentle tone—how are you feeling this morning?',
      },
      {
        category: 'quotes',
        targetScreen: 'QuoteViewer',
        title: 'Morning Reflection',
        body: 'Read a short mindful quote to start your day.',
      },
    ],
  },
  {
    hour: 13,
    minute: 0,
    prompts: [
      {
        category: 'breathe',
        targetScreen: 'Breathe',
        title: 'Midday Reset',
        body: 'Pause for 60 seconds of calm breathing.',
      },
      {
        category: 'checkin',
        targetScreen: 'CheckIn',
        title: 'Afternoon Check-In',
        body: 'How is your energy holding up this afternoon?',
      },
      {
        category: 'quotes',
        targetScreen: 'QuoteViewer',
        title: 'Midday Quote',
        body: 'Take a quick break with today’s mindfulness quote.',
      },
    ],
  },
  {
    hour: 19,
    minute: 0,
    prompts: [
      {
        category: 'checkin',
        targetScreen: 'CheckIn',
        title: 'Evening Check-In',
        body: 'Take a quiet moment to log how your day felt.',
      },
      {
        category: 'breathe',
        targetScreen: 'Breathe',
        title: 'Evening Unwind',
        body: 'Release the day’s tension with a slow breathing break.',
      },
      {
        category: 'quotes',
        targetScreen: 'QuoteViewer',
        title: 'Evening Reflection',
        body: 'Wind down with a calming quote in Equinox.',
      },
    ],
  },
  {
    hour: 22,
    minute: 0,
    prompts: [
      {
        category: 'checkin',
        targetScreen: 'CheckIn',
        title: 'Night Wind-Down',
        body: 'Close your day gently—log a quick reflection.',
      },
      {
        category: 'breathe',
        targetScreen: 'Breathe',
        title: 'Quiet Breathing',
        body: 'Slow your breath before sleep with a calm session.',
      },
      {
        category: 'quotes',
        targetScreen: 'QuoteViewer',
        title: 'Before You Rest',
        body: 'One peaceful quote before you call it a night.',
      },
    ],
  },
];

function getExpectedScheduleCount(hour: number, minute: number): number {
  const overlapsDefault = DEFAULT_DAILY_SLOTS.some(
    (slot) => slot.hour === hour && slot.minute === minute
  );
  return overlapsDefault ? DEFAULT_DAILY_SLOTS.length : DEFAULT_DAILY_SLOTS.length + 1;
}

async function scheduleSingleDailyReminder(
  prefs: NotificationPreferences
): Promise<{
  scheduledId: string | null;
  promptIndex: number;
  errorMessage?: string;
}> {
  await ensureAndroidChannels();
  await cancelAllReminders();

  const { index: promptIndex, prompt } = getNextPrompt(prefs.lastPromptIndex ?? -1);

  try {
    // 1. Schedule the 4 default time-of-day reminders (6 AM, 1 PM, 7 PM, 10 PM)
    for (const slot of DEFAULT_DAILY_SLOTS) {
      const slotPrompt = slot.prompts[promptIndex % slot.prompts.length];
      await Notifications.scheduleNotificationAsync({
        content: {
          title: slotPrompt.title,
          body: slotPrompt.body,
          sound: false,
          data: {
            targetScreen: slotPrompt.targetScreen,
            reminderHour: slot.hour,
            reminderMinute: slot.minute,
            isDefaultSlot: true,
          },
          ...(Platform.OS === 'android' ? { channelId: DAILY_CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: slot.hour,
          minute: slot.minute,
        },
      });
    }

    // 2. Schedule the user's custom reminder time (skip if identical to a default slot)
    const overlapsDefault = DEFAULT_DAILY_SLOTS.some(
      (slot) => slot.hour === prefs.reminderHour && slot.minute === prefs.reminderMinute
    );
    let customScheduledId: string | null = null;
    if (!overlapsDefault) {
      customScheduledId = await Notifications.scheduleNotificationAsync({
        content: {
          title: prompt.title,
          body: prompt.body,
          sound: false,
          data: {
            targetScreen: prompt.targetScreen,
            reminderHour: prefs.reminderHour,
            reminderMinute: prefs.reminderMinute,
            isDefaultSlot: false,
          },
          ...(Platform.OS === 'android' ? { channelId: DAILY_CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: prefs.reminderHour,
          minute: prefs.reminderMinute,
        },
      });
    }

    return { scheduledId: customScheduledId, promptIndex };
  } catch {
    return {
      scheduledId: null,
      promptIndex: prefs.lastPromptIndex ?? -1,
      errorMessage: 'Could not schedule reminder on this device.',
    };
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

  const { scheduledId, promptIndex, errorMessage } =
    await scheduleSingleDailyReminder(current);
  if (errorMessage) {
    return {
      prefs: current,
      permissionGranted: true,
      errorMessage,
    };
  }

  const updated: NotificationPreferences = {
    ...current,
    dailyRemindersEnabled: true,
    scheduledReminderId: scheduledId,
    lastPromptIndex: promptIndex,
    lastPromptDate: getLocalDateKey(),
  };
  await saveNotificationPreferences(updated);
  return { prefs: updated, permissionGranted: true };
}

export async function setReminderTime(
  hour: number,
  minute: number
): Promise<{
  prefs: NotificationPreferences;
  errorMessage?: string;
}> {
  configureNotificationHandler();
  const normalizedHour = ((Math.floor(hour) % 24) + 24) % 24;
  const normalizedMinute = ((Math.floor(minute) % 60) + 60) % 60;
  const current = await getNotificationPreferences();

  const updatedBase: NotificationPreferences = {
    ...current,
    reminderHour: normalizedHour,
    reminderMinute: normalizedMinute,
  };

  if (!updatedBase.dailyRemindersEnabled) {
    await saveNotificationPreferences(updatedBase);
    return { prefs: updatedBase };
  }

  const { scheduledId, promptIndex, errorMessage } =
    await scheduleSingleDailyReminder(updatedBase);
  if (errorMessage) {
    await saveNotificationPreferences(updatedBase);
    return { prefs: updatedBase, errorMessage };
  }

  const updated: NotificationPreferences = {
    ...updatedBase,
    scheduledReminderId: scheduledId,
    lastPromptIndex: promptIndex,
    lastPromptDate: getLocalDateKey(),
  };
  await saveNotificationPreferences(updated);
  return { prefs: updated };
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
 * Ensures disabled reminders stay canceled, enabled reminders aren't duplicated,
 * and rotates to a fresh unique reminder each new day.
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
    const todayKey = getLocalDateKey();
    const expectedCount = getExpectedScheduleCount(
      prefs.reminderHour,
      prefs.reminderMinute
    );
    const hasCustomTrigger = scheduled.some((item) => {
      const trig = item?.trigger as { hour?: number; minute?: number } | undefined;
      return (
        trig &&
        trig.hour === prefs.reminderHour &&
        trig.minute === prefs.reminderMinute
      );
    });
    const shouldRotateForNewDay =
      Boolean(prefs.lastPromptDate) && prefs.lastPromptDate !== todayKey;

    if (scheduled.length !== expectedCount || !hasCustomTrigger || shouldRotateForNewDay) {
      await setDailyRemindersEnabled(true);
    }
  } catch {
    // Safe no-op in unsupported environments
  }
}

export async function sendImmediateTestNotification(): Promise<{
  sent: boolean;
  errorMessage?: string;
}> {
  try {
    const perm = await requestNotificationPermissionIfNeeded();
    if (!perm.granted) {
      return {
        sent: false,
        errorMessage: 'Notification permission is required to preview a reminder.',
      };
    }
    configureNotificationHandler();
    await ensureAndroidChannels();
    const prefs = await getNotificationPreferences();
    const { prompt } = getNextPrompt(prefs.lastPromptIndex ?? -1);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: prompt.title,
        body: prompt.body,
        sound: false,
        data: { targetScreen: prompt.targetScreen },
        ...(Platform.OS === 'android' ? { channelId: DAILY_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return { sent: true };
  } catch {
    return {
      sent: false,
      errorMessage: 'Could not send test notification on this device.',
    };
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
    await ensureAndroidChannels();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'A gentle check-in from Equinox',
        body: 'You have logged a few heavier days recently. Support resources and breathing exercises are available whenever you need them.',
        sound: false,
        data: { targetScreen: 'Counsellor' as ReminderTargetScreen },
        ...(Platform.OS === 'android' ? { channelId: SUPPORT_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
