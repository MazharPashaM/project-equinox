import AsyncStorage from '@react-native-async-storage/async-storage';
import { Dimensions, Platform } from 'react-native';
import { getPrivacyConsent } from './privacyConsent';
import {
  SENSITIVE_STORAGE_KEYS,
  getSensitiveJson,
  setSensitiveJson,
} from './secureStorage';

const TRIAL_USER_ID_KEY = 'equinox_trial_user_id';
const TELEMETRY_QUEUE_KEY = 'equinox_telemetry_queue_v1';

const BLOCKED_META_KEYS = new Set([
  'note',
  'title',
  'nickname',
  'message',
  'reflectionresponse',
  'reflectionprompt',
  'imageuri',
  'photouri',
]);

export type TrialFeedbackCategory = 'Bug' | 'UI / Layout' | 'Feature Idea' | 'Other';
export type TrialFeedbackScreen =
  | 'General'
  | 'Home'
  | 'Quotes'
  | 'Trend'
  | 'Calm Space'
  | 'Check-In'
  | 'Insights'
  | 'Breathe'
  | 'Profile';
export type TrialFeedbackSeverity = 'Minor' | 'Annoying' | 'Blocker';

export interface TrialFeedbackPayload {
  id: string;
  trialUserId: string;
  platform: string;
  rating: number; // 1–5 (or 0 if message-only)
  category: TrialFeedbackCategory;
  screen: TrialFeedbackScreen;
  severity?: TrialFeedbackSeverity;
  message: string;
  deviceInfo: string;
  createdAt: string;
  sentRemote?: boolean;
}

export interface SaveFeedbackResult {
  savedLocal: boolean;
  sentRemote: boolean;
  totalStored: number;
  remoteError?: string;
}

const getWebhookUrl = (): string =>
  typeof process !== 'undefined' && process.env
    ? (process.env.EXPO_PUBLIC_TRIAL_WEBHOOK_URL || '').trim()
    : '';

const recentActionMap = new Map<string, number>();
let lastFeedbackFingerprint = '';
let lastFeedbackTimestamp = 0;

function sanitizeMeta(
  meta: Record<string, string | number | boolean>
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (BLOCKED_META_KEYS.has(k.toLowerCase())) continue;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      clean[k] = typeof v === 'string' ? v.slice(0, 64) : v;
    }
  }
  return clean;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function isTrialTrackingEnabled(): Promise<boolean> {
  const consent = await getPrivacyConsent();
  return consent.telemetryConsent;
}

export async function getTrialUserId(): Promise<string | null> {
  const consent = await getPrivacyConsent();
  if (!consent.telemetryConsent) return null;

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

export async function clearTelemetryIdentifiers(): Promise<void> {
  await AsyncStorage.multiRemove([TRIAL_USER_ID_KEY, TELEMETRY_QUEUE_KEY]);
}

export async function trackTrialAction(
  action: string,
  meta: Record<string, string | number | boolean> = {}
): Promise<void> {
  try {
    const enabled = await isTrialTrackingEnabled();
    if (!enabled) return;

    const cleanMeta = sanitizeMeta(meta);
    const dedupKey = action + ':' + JSON.stringify(cleanMeta);
    const now = Date.now();
    const lastSent = recentActionMap.get(dedupKey) || 0;
    if (now - lastSent < 2000) return;
    recentActionMap.set(dedupKey, now);

    // Keep map bounded
    if (recentActionMap.size > 50) {
      const oldestKey = recentActionMap.keys().next().value;
      if (oldestKey) recentActionMap.delete(oldestKey);
    }

    const trialUserId = await getTrialUserId();
    if (!trialUserId) return;

    const eventId = 'evt_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    const record = {
      kind: 'action',
      eventId,
      action,
      trialUserId,
      platform: Platform.OS,
      timestamp: new Date(now).toISOString(),
      meta: cleanMeta,
    };

    const webhookUrl = getWebhookUrl();
    if (webhookUrl) {
      await fetchWithTimeout(
        webhookUrl,
        {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        },
        6000
      );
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
}): Promise<SaveFeedbackResult> {
  const trimmedMsg = params.message.trim();
  const validRating =
    Number.isFinite(params.rating) && params.rating >= 1 && params.rating <= 5
      ? Math.round(params.rating)
      : 0;

  if (validRating === 0 && trimmedMsg.length < 3) {
    throw new Error('Please provide a rating or a short message (at least 3 characters).');
  }

  const fingerprint = `${validRating}|${params.category}|${params.screen}|${trimmedMsg}`;
  const now = Date.now();
  if (fingerprint === lastFeedbackFingerprint && now - lastFeedbackTimestamp < 5000) {
    throw new Error('This feedback was just submitted.');
  }
  lastFeedbackFingerprint = fingerprint;
  lastFeedbackTimestamp = now;

  // Use persistent trial ID only if telemetry consent is granted; otherwise ephemeral ID
  const consentedId = await getTrialUserId();
  const submissionUserId =
    consentedId || 'ephemeral_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6);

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
    id: 'fb_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 5),
    trialUserId: submissionUserId,
    platform: Platform.OS,
    rating: validRating,
    category: params.category,
    screen: params.screen,
    severity: params.category === 'Bug' ? params.severity || 'Minor' : undefined,
    message: trimmedMsg || '(Rating only)',
    deviceInfo,
    createdAt: new Date(now).toISOString(),
    sentRemote: false,
  };

  const existing = await getSensitiveJson<TrialFeedbackPayload[]>(
    SENSITIVE_STORAGE_KEYS.TRIAL_FEEDBACK,
    []
  );
  const safeList = Array.isArray(existing) ? existing : [];
  const updated = [...safeList, item];
  await setSensitiveJson(SENSITIVE_STORAGE_KEYS.TRIAL_FEEDBACK, updated);

  let sentRemote = false;
  let remoteError: string | undefined;
  const webhookUrl = getWebhookUrl();

  if (webhookUrl) {
    try {
      const res = await fetchWithTimeout(
        webhookUrl,
        {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'feedback', ...item }),
        },
        8000
      );
      sentRemote = res.ok;
      if (!res.ok) {
        remoteError = `Server returned status ${res.status}`;
      } else {
        item.sentRemote = true;
        await setSensitiveJson(SENSITIVE_STORAGE_KEYS.TRIAL_FEEDBACK, updated);
      }
    } catch {
      sentRemote = false;
      remoteError = 'Network unavailable or request timed out.';
    }
  } else {
    remoteError = 'Remote feedback endpoint is not configured in this build.';
  }

  return {
    savedLocal: true,
    sentRemote,
    totalStored: updated.length,
    remoteError,
  };
}

export function resetTelemetryRateLimitsForTests(): void {
  recentActionMap.clear();
  lastFeedbackFingerprint = '';
  lastFeedbackTimestamp = 0;
}
