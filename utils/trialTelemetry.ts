import AsyncStorage from '@react-native-async-storage/async-storage';
import { Dimensions, Platform } from 'react-native';

export const TRIAL_TRACKING_ENABLED = true;

const TRIAL_USER_ID_KEY = 'equinox_trial_user_id';
const TRIAL_FEEDBACK_KEY = 'equinox_trial_feedback';

export type TrialFeedbackCategory = 'Bug' | 'UI / Layout' | 'Feature Idea' | 'Other';
export type TrialFeedbackScreen =
  | 'General'
  | 'Home'
  | 'Check-In'
  | 'Insights'
  | 'Breathe'
  | 'Profile';
export type TrialFeedbackSeverity = 'Minor' | 'Annoying' | 'Blocker';

export interface TrialFeedbackPayload {
  id: string;
  trialUserId: string;
  platform: string;
  rating: number; // 1–5
  category: TrialFeedbackCategory;
  screen: TrialFeedbackScreen;
  severity?: TrialFeedbackSeverity;
  message: string;
  deviceInfo: string;
  createdAt: string;
}

const TRIAL_WEBHOOK_URL =
  typeof process !== 'undefined' && process.env
    ? (process.env.EXPO_PUBLIC_TRIAL_WEBHOOK_URL || '').trim()
    : '';

export async function getTrialUserId(): Promise<string> {
  const existing = await AsyncStorage.getItem(TRIAL_USER_ID_KEY);
  if (existing) return existing;

  const id =
    'trial_' +
    Date.now().toString(36) +
    '_' +
    Math.random().toString(36).slice(2, 7);
  await AsyncStorage.setItem(TRIAL_USER_ID_KEY, id);
  return id;
}

export async function trackTrialAction(
  action: string,
  meta: Record<string, string | number | boolean> = {}
): Promise<void> {
  if (!TRIAL_TRACKING_ENABLED) return;

  try {
    const trialUserId = await getTrialUserId();

    const record = {
      kind: 'action',
      action,
      trialUserId,
      platform: Platform.OS,
      timestamp: new Date().toISOString(),
      meta,
    };

    if (__DEV__) {
      console.log('[EquinoxTrial]', record);
    }

    if (TRIAL_WEBHOOK_URL) {
      await fetch(TRIAL_WEBHOOK_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
    }
  } catch {
    // Never block or crash the app if network fails
  }
}

export async function saveTrialFeedback(params: {
  rating: number;
  category: TrialFeedbackCategory;
  screen: TrialFeedbackScreen;
  severity?: TrialFeedbackSeverity;
  theme: 'dark' | 'light';
  message: string;
}): Promise<{ sentRemote: boolean; totalStored: number }> {
  const trialUserId = await getTrialUserId();
  const { width, height } = Dimensions.get('window');
  const deviceInfo =
    Platform.OS +
    ' ' +
    String(Platform.Version) +
    ' | ' +
    Math.round(width) +
    'x' +
    Math.round(height) +
    ' | ' +
    params.theme;

  const item: TrialFeedbackPayload = {
    id: 'fb_' + Date.now().toString(36),
    trialUserId,
    platform: Platform.OS,
    rating: params.rating,
    category: params.category,
    screen: params.screen,
    severity: params.category === 'Bug' ? params.severity || 'Minor' : undefined,
    message: params.message.trim(),
    deviceInfo,
    createdAt: new Date().toISOString(),
  };

  const raw = await AsyncStorage.getItem(TRIAL_FEEDBACK_KEY);
  const existing = raw ? JSON.parse(raw) : [];
  const updated = Array.isArray(existing) ? [...existing, item] : [item];
  await AsyncStorage.setItem(TRIAL_FEEDBACK_KEY, JSON.stringify(updated));

  let sentRemote = false;
  if (TRIAL_WEBHOOK_URL) {
    try {
      const res = await fetch(TRIAL_WEBHOOK_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'feedback', ...item }),
      });
      sentRemote = res.ok;
    } catch {
      sentRemote = false;
    }
  }

  return { sentRemote, totalStored: updated.length };
}