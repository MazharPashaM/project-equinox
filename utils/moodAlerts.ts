import {
  EquinoxRecord,
  getLocalDateKey,
  normalizeRecords,
} from './insightsAnalytics';
import {
  SENSITIVE_STORAGE_KEYS,
  getSensitiveJson,
  setSensitiveJson,
} from './secureStorage';

export const MOOD_ALERT_WINDOW_DAYS = 7;
export const MOOD_ALERT_MIN_LOW_DAYS = 3;
export const MOOD_ALERT_DAILY_AVG_THRESHOLD = 2.5;
export const MOOD_ALERT_COOLDOWN_MS = 72 * 60 * 60 * 1000; // 72 hours

export interface MoodAlertHistory {
  lastTriggeredAt: number | null;
  lastTriggerDayKey: string | null;
  triggerCount: number;
}

export interface MoodAlertEvaluation {
  shouldAlert: boolean;
  reason:
    | 'triggered'
    | 'cooldown_active'
    | 'already_triggered_today'
    | 'insufficient_low_days'
    | 'latest_day_not_low';
  lowDaysCount: number;
  lowDateKeys: string[];
  windowDays: number;
}

const DEFAULT_HISTORY: MoodAlertHistory = {
  lastTriggeredAt: null,
  lastTriggerDayKey: null,
  triggerCount: 0,
};

export async function getMoodAlertHistory(): Promise<MoodAlertHistory> {
  const data = await getSensitiveJson<MoodAlertHistory>(
    SENSITIVE_STORAGE_KEYS.MOOD_ALERT_HISTORY,
    DEFAULT_HISTORY
  );
  return {
    lastTriggeredAt:
      typeof data?.lastTriggeredAt === 'number' ? data.lastTriggeredAt : null,
    lastTriggerDayKey:
      typeof data?.lastTriggerDayKey === 'string' ? data.lastTriggerDayKey : null,
    triggerCount: typeof data?.triggerCount === 'number' ? data.triggerCount : 0,
  };
}

export async function recordMoodAlertTriggered(
  now: Date = new Date()
): Promise<MoodAlertHistory> {
  const current = await getMoodAlertHistory();
  const next: MoodAlertHistory = {
    lastTriggeredAt: now.getTime(),
    lastTriggerDayKey: getLocalDateKey(now),
    triggerCount: current.triggerCount + 1,
  };
  await setSensitiveJson(SENSITIVE_STORAGE_KEYS.MOOD_ALERT_HISTORY, next);
  return next;
}

/**
 * Date-aware, non-diagnostic wellbeing check:
 * 1. Ignores photo-only records and records with invalid dates or missing/invalid moods.
 * 2. Groups valid mood entries by local calendar date (YYYY-MM-DD) and computes each day's mean mood.
 * 3. Checks the trailing 7-day window for >= 3 distinct calendar days with daily average <= 2.5,
 *    and verifies the most recent logged day in the window is also <= 2.5.
 * 4. Enforces a 72-hour cooldown and at most one prompt per calendar day.
 */
export function evaluateDateAwareMoodAlert(
  rawOrNormalizedRecords: unknown,
  history: MoodAlertHistory,
  now: Date = new Date()
): MoodAlertEvaluation {
  const records: EquinoxRecord[] =
    Array.isArray(rawOrNormalizedRecords) &&
    rawOrNormalizedRecords.length > 0 &&
    typeof (rawOrNormalizedRecords[0] as any)?.isValidDate === 'boolean'
      ? (rawOrNormalizedRecords as EquinoxRecord[])
      : normalizeRecords(rawOrNormalizedRecords);

  const todayKey = getLocalDateKey(now);
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const windowCutoff = startOfToday - (MOOD_ALERT_WINDOW_DAYS - 1) * 86400000;

  // Group valid mood entries in the observation window by local calendar date
  const dailyBuckets = new Map<string, { sum: number; count: number; latestTs: number }>();

  for (const rec of records) {
    if (rec.type !== 'mood') continue;
    if (typeof rec.mood !== 'number' || rec.mood < 1 || rec.mood > 5) continue;
    if (!rec.isValidDate || rec.timestamp < windowCutoff) continue;

    const dayKey = getLocalDateKey(new Date(rec.timestamp));
    const bucket = dailyBuckets.get(dayKey) || { sum: 0, count: 0, latestTs: 0 };
    bucket.sum += rec.mood;
    bucket.count += 1;
    if (rec.timestamp > bucket.latestTs) bucket.latestTs = rec.timestamp;
    dailyBuckets.set(dayKey, bucket);
  }

  const dailyAverages = Array.from(dailyBuckets.entries())
    .map(([dayKey, b]) => ({
      dayKey,
      avg: b.sum / b.count,
      latestTs: b.latestTs,
    }))
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey));

  const lowDays = dailyAverages.filter(
    (d) => d.avg <= MOOD_ALERT_DAILY_AVG_THRESHOLD
  );

  if (lowDays.length < MOOD_ALERT_MIN_LOW_DAYS) {
    return {
      shouldAlert: false,
      reason: 'insufficient_low_days',
      lowDaysCount: lowDays.length,
      lowDateKeys: lowDays.map((d) => d.dayKey),
      windowDays: MOOD_ALERT_WINDOW_DAYS,
    };
  }

  // Require the most recent logged day in the window to also be low
  if (dailyAverages[0] && dailyAverages[0].avg > MOOD_ALERT_DAILY_AVG_THRESHOLD) {
    return {
      shouldAlert: false,
      reason: 'latest_day_not_low',
      lowDaysCount: lowDays.length,
      lowDateKeys: lowDays.map((d) => d.dayKey),
      windowDays: MOOD_ALERT_WINDOW_DAYS,
    };
  }

  if (history.lastTriggerDayKey === todayKey) {
    return {
      shouldAlert: false,
      reason: 'already_triggered_today',
      lowDaysCount: lowDays.length,
      lowDateKeys: lowDays.map((d) => d.dayKey),
      windowDays: MOOD_ALERT_WINDOW_DAYS,
    };
  }

  if (
    history.lastTriggeredAt !== null &&
    now.getTime() - history.lastTriggeredAt < MOOD_ALERT_COOLDOWN_MS
  ) {
    return {
      shouldAlert: false,
      reason: 'cooldown_active',
      lowDaysCount: lowDays.length,
      lowDateKeys: lowDays.map((d) => d.dayKey),
      windowDays: MOOD_ALERT_WINDOW_DAYS,
    };
  }

  return {
    shouldAlert: true,
    reason: 'triggered',
    lowDaysCount: lowDays.length,
    lowDateKeys: lowDays.map((d) => d.dayKey),
    windowDays: MOOD_ALERT_WINDOW_DAYS,
  };
}
