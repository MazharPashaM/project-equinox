export type AnalyticsPeriod = '7d' | '30d' | '90d' | 'all';
export type MoodFilterKey = 'all' | '5' | '4' | '3' | '2' | '1';
export type DateFilterKey = 'all' | 'today' | 'week' | 'month' | 'custom';

export interface EquinoxRecord {
  id: string;
  storageIndex: number;
  type: 'mood' | 'photo';
  nickname?: string;
  mood?: number;
  activities: string[];
  feelings: string[];
  title: string;
  note: string;
  reflectionPrompt?: string;
  reflectionResponse?: string;
  imageUri?: string;
  date: string;
  timestamp: number;
  isValidDate: boolean;
}

export interface MoodCategoryMeta {
  value: number;
  label: string;
  shortLabel: string;
  emoji: string;
  color: string;
  lightBg: string;
  darkBg: string;
}

export const MOOD_SCALE: Record<number, MoodCategoryMeta> = {
  1: {
    value: 1,
    label: 'Very Low Mood',
    shortLabel: 'Very Low',
    emoji: '😭',
    color: '#3B82F6',
    lightBg: 'rgba(59, 130, 246, 0.12)',
    darkBg: 'rgba(59, 130, 246, 0.22)',
  },
  2: {
    value: 2,
    label: 'Low Mood',
    shortLabel: 'Low',
    emoji: '😔',
    color: '#6366F1',
    lightBg: 'rgba(99, 102, 241, 0.12)',
    darkBg: 'rgba(99, 102, 241, 0.22)',
  },
  3: {
    value: 3,
    label: 'Neutral',
    shortLabel: 'Neutral',
    emoji: '😐',
    color: '#087EF5',
    lightBg: 'rgba(8, 126, 245, 0.12)',
    darkBg: 'rgba(25, 207, 240, 0.18)',
  },
  4: {
    value: 4,
    label: 'Good',
    shortLabel: 'Good',
    emoji: '🙂',
    color: '#19CFF0',
    lightBg: 'rgba(25, 207, 240, 0.14)',
    darkBg: 'rgba(25, 207, 240, 0.22)',
  },
  5: {
    value: 5,
    label: 'Excellent',
    shortLabel: 'Excellent',
    emoji: '🤩',
    color: '#FCA311',
    lightBg: 'rgba(252, 163, 17, 0.15)',
    darkBg: 'rgba(252, 163, 17, 0.24)',
  },
};

export const REFLECTION_PROMPTS: Record<number, string> = {
  1: 'What is one small, gentle thing that could help you recharge right now?',
  2: 'What is taking up most of your mental energy today?',
  3: 'What stood out most about how your day unfolded?',
  4: 'What contributed to the steadier moments in your day?',
  5: 'What made today feel especially meaningful or energizing?',
};

const ACTIVITY_LABELS: Record<string, string> = {
  work: 'Work',
  family: 'Family',
  friends: 'Friends',
  school: 'Studies',
  relationship: 'Partner',
  traveling: 'Travel',
  food: 'Food',
  exercise: 'Exercise',
  health: 'Health',
  hobbies: 'Hobbies',
  gaming: 'Gaming',
  weather: 'Weather',
  sleep: 'Sleep',
  shopping: 'Shopping',
  music: 'Music',
};

export const formatTagDisplay = (raw: string): string => {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (ACTIVITY_LABELS[lower]) return ACTIVITY_LABELS[lower];
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

export const getLocalDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
};

/**
 * Safely normalizes legacy and current AsyncStorage records without discarding fields.
 */
export const normalizeRecords = (rawList: unknown): EquinoxRecord[] => {
  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((item: any, index: number): EquinoxRecord | null => {
      if (!item || typeof item !== 'object') return null;

      const parsedDate = item.date ? new Date(item.date) : new Date(0);
      const isValidDate = !isNaN(parsedDate.getTime()) && parsedDate.getTime() > 0;
      const timestamp = isValidDate ? parsedDate.getTime() : 0;

      const numericMood = Number(item.mood);
      const hasValidMood =
        item.mood !== null &&
        item.mood !== undefined &&
        item.mood !== '' &&
        !isNaN(numericMood) &&
        numericMood >= 1 &&
        numericMood <= 5;

      const resolvedImageUri =
        typeof item.imageUri === 'string' && item.imageUri.trim().length > 0
          ? item.imageUri
          : typeof item.photoUri === 'string' && item.photoUri.trim().length > 0
            ? item.photoUri
            : undefined;

      const type: 'mood' | 'photo' =
        item.type === 'photo' || (!hasValidMood && Boolean(resolvedImageUri))
          ? 'photo'
          : 'mood';

      // Missing or invalid mood must remain undefined; never invent mood 3.
      const clampedMood =
        type === 'mood' && hasValidMood ? Math.round(numericMood) : undefined;

      const activities = Array.isArray(item.activities)
        ? item.activities.filter((a: unknown) => typeof a === 'string' && a.trim().length > 0)
        : [];

      const feelings = Array.isArray(item.feelings)
        ? item.feelings.filter((f: unknown) => typeof f === 'string' && f.trim().length > 0)
        : [];

      const stableId =
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id
          : (item.date || 'undated') + '__' + index;

      return {
        id: stableId,
        storageIndex: index,
        type,
        nickname: typeof item.nickname === 'string' ? item.nickname : undefined,
        mood: clampedMood,
        activities,
        feelings,
        title: typeof item.title === 'string' ? item.title : '',
        note: typeof item.note === 'string' ? item.note : '',
        reflectionPrompt:
          typeof item.reflectionPrompt === 'string' ? item.reflectionPrompt : undefined,
        reflectionResponse:
          typeof item.reflectionResponse === 'string' ? item.reflectionResponse : undefined,
        imageUri: resolvedImageUri,
        date: typeof item.date === 'string' ? item.date : new Date(0).toISOString(),
        timestamp,
        isValidDate,
      };
    })
    .filter((rec): rec is EquinoxRecord => rec !== null);
};

export const sortRecordsNewestFirst = (records: EquinoxRecord[]): EquinoxRecord[] =>
  [...records].sort((a, b) => b.timestamp - a.timestamp);

export const sortRecordsOldestFirst = (records: EquinoxRecord[]): EquinoxRecord[] =>
  [...records].sort((a, b) => a.timestamp - b.timestamp);

export const filterByAnalyticsPeriod = (
  records: EquinoxRecord[],
  period: AnalyticsPeriod,
  now: Date = new Date()
): EquinoxRecord[] => {
  if (period === 'all') return records;
  const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const cutoff = startOfToday - (days - 1) * 86400000;
  return records.filter((r) => r.isValidDate && r.timestamp >= cutoff);
};

export interface MoodOverviewStats {
  totalMoodEntries: number;
  totalAllRecords: number;
  mostFrequentMood: MoodCategoryMeta | null;
  mostFrequentMoodCount: number;
  currentStreakDays: number;
  checkedInToday: boolean;
  todayEntryCount: number;
}

export const computeMoodOverview = (
  allRecords: EquinoxRecord[],
  now: Date = new Date()
): MoodOverviewStats => {
  const moodRecords = allRecords.filter((r) => r.type === 'mood' && typeof r.mood === 'number');
  const todayKey = getLocalDateKey(now);

  const activeDateKeys = new Set<string>();
  const freqMap: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let todayEntryCount = 0;

  moodRecords.forEach((rec) => {
    if (rec.mood && freqMap[rec.mood] !== undefined) {
      freqMap[rec.mood] += 1;
    }
    if (rec.isValidDate) {
      const key = getLocalDateKey(new Date(rec.timestamp));
      activeDateKeys.add(key);
      if (key === todayKey) {
        todayEntryCount += 1;
      }
    }
  });

  let topMoodVal: number | null = null;
  let topMoodCount = 0;
  ([5, 4, 3, 2, 1] as const).forEach((val) => {
    if (freqMap[val] > topMoodCount) {
      topMoodCount = freqMap[val];
      topMoodVal = val;
    }
  });

  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDateKeys.has(getLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (activeDateKeys.has(getLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    totalMoodEntries: moodRecords.length,
    totalAllRecords: allRecords.length,
    mostFrequentMood: topMoodVal ? MOOD_SCALE[topMoodVal] : null,
    mostFrequentMoodCount: topMoodCount,
    currentStreakDays: streak,
    checkedInToday: todayEntryCount > 0,
    todayEntryCount,
  };
};

export interface MoodTimeSeriesPoint {
  dateKey: string;
  label: string;
  averageMood: number;
  entryCount: number;
}

/**
 * Plots each recorded mood check-in chronologically, appending time labels
 * when multiple entries occur on the same calendar day.
 */
export const computeMoodOverTime = (records: EquinoxRecord[]): MoodTimeSeriesPoint[] => {
  const moodRecords = records
    .filter((r) => r.type === 'mood' && typeof r.mood === 'number' && r.isValidDate)
    .sort((a, b) => a.timestamp - b.timestamp);

  const dayCounts: Record<string, number> = {};
  moodRecords.forEach((r) => {
    const dayKey = getLocalDateKey(new Date(r.timestamp));
    dayCounts[dayKey] = (dayCounts[dayKey] || 0) + 1;
  });

  return moodRecords
    .map((r): MoodTimeSeriesPoint => {
      const d = new Date(r.timestamp);
      const dayKey = getLocalDateKey(d);
      const datePart = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const timePart = d
        .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        .replace(/\s+/g, '')
        .toLowerCase();

      return {
        dateKey: r.id,
        label: dayCounts[dayKey] > 1 ? `${datePart} ${timePart}` : datePart,
        averageMood: r.mood as number,
        entryCount: 1,
      };
    })
    .slice(-24);
};

export interface MoodDistributionSlice {
  mood: MoodCategoryMeta;
  count: number;
  percentage: number;
}

export const computeMoodDistribution = (
  periodRecords: EquinoxRecord[]
): { total: number; slices: MoodDistributionSlice[] } => {
  const moodRecords = periodRecords.filter(
    (r) => r.type === 'mood' && typeof r.mood === 'number'
  );
  const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  moodRecords.forEach((r) => {
    if (r.mood && counts[r.mood] !== undefined) {
      counts[r.mood] += 1;
    }
  });

  const total = moodRecords.length;
  const slices: MoodDistributionSlice[] = ([5, 4, 3, 2, 1] as const).map((val) => ({
    mood: MOOD_SCALE[val],
    count: counts[val],
    percentage: total > 0 ? Math.round((counts[val] / total) * 100) : 0,
  }));

  return { total, slices };
};

export interface TagFrequencyItem {
  rawTag: string;
  label: string;
  category: 'activity' | 'feeling';
  count: number;
  percentageOfEntries: number;
}

export const computeTagFrequencies = (
  periodRecords: EquinoxRecord[],
  limit = 6
): TagFrequencyItem[] => {
  if (periodRecords.length === 0) return [];
  const counter = new Map<
    string,
    { rawTag: string; label: string; category: 'activity' | 'feeling'; count: number }
  >();

  periodRecords.forEach((rec) => {
    const seenInRecord = new Set<string>();

    rec.activities.forEach((act) => {
      const key = 'act:' + act.toLowerCase();
      if (seenInRecord.has(key)) return;
      seenInRecord.add(key);
      const existing = counter.get(key);
      if (existing) existing.count += 1;
      else {
        counter.set(key, {
          rawTag: act,
          label: formatTagDisplay(act),
          category: 'activity',
          count: 1,
        });
      }
    });

    rec.feelings.forEach((feel) => {
      const key = 'feel:' + feel.toLowerCase();
      if (seenInRecord.has(key)) return;
      seenInRecord.add(key);
      const existing = counter.get(key);
      if (existing) existing.count += 1;
      else {
        counter.set(key, {
          rawTag: feel,
          label: formatTagDisplay(feel),
          category: 'feeling',
          count: 1,
        });
      }
    });
  });

  return Array.from(counter.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((item) => ({
      ...item,
      percentageOfEntries: Math.round((item.count / periodRecords.length) * 100),
    }));
};

/**
 * Generates correlation-only observations grounded strictly in actual recorded sample sizes.
 */
export const generateDescriptiveObservations = (
  periodRecords: EquinoxRecord[],
  allRecords: EquinoxRecord[],
  now: Date = new Date()
): string[] => {
  const observations: string[] = [];
  const moodRecords = periodRecords.filter(
    (r) => r.type === 'mood' && typeof r.mood === 'number'
  );

  if (moodRecords.length < 3) return observations;

  const { slices, total } = computeMoodDistribution(moodRecords);
  const sortedSlices = [...slices].sort((a, b) => b.count - a.count);
  if (sortedSlices[0] && sortedSlices[0].count >= 2) {
    observations.push(
      'Your most frequently recorded mood was ' +
        sortedSlices[0].mood.label +
        ' (' +
        sortedSlices[0].count +
        ' of ' +
        total +
        ' check-ins).'
    );
  }

  const topTags = computeTagFrequencies(periodRecords, 2);
  if (topTags[0] && topTags[0].count >= 2) {
    observations.push(
      topTags[0].label +
        ' appeared in ' +
        topTags[0].count +
        ' of your ' +
        periodRecords.length +
        ' recorded entries.'
    );
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneWeekAgo = startOfToday - 6 * 86400000;
  const twoWeeksAgo = startOfToday - 13 * 86400000;

  const allMoods = allRecords.filter(
    (r) => r.type === 'mood' && typeof r.mood === 'number' && r.isValidDate
  );
  const thisWeekPositive = allMoods.filter(
    (r) => r.timestamp >= oneWeekAgo && (r.mood as number) >= 4
  ).length;
  const lastWeekPositive = allMoods.filter(
    (r) =>
      r.timestamp >= twoWeeksAgo &&
      r.timestamp < oneWeekAgo &&
      (r.mood as number) >= 4
  ).length;

  if (thisWeekPositive >= 2 && lastWeekPositive >= 1 && thisWeekPositive > lastWeekPositive) {
    observations.push(
      'You logged ' +
        thisWeekPositive +
        ' positive check-ins over the past 7 days compared to ' +
        lastWeekPositive +
        ' in the prior 7 days.'
    );
  }

  return observations.slice(0, 3);
};

export interface RecordSearchAndFilterOptions {
  moodFilter: MoodFilterKey;
  dateFilter: DateFilterKey;
  customStartDate?: string; // YYYY-MM-DD
  customEndDate?: string; // YYYY-MM-DD
  searchQuery: string;
}

export const filterAndSearchRecords = (
  records: EquinoxRecord[],
  options: RecordSearchAndFilterOptions,
  now: Date = new Date()
): EquinoxRecord[] => {
  const { moodFilter, dateFilter, customStartDate, customEndDate, searchQuery } = options;
  const trimmedQuery = searchQuery.trim().toLowerCase();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayOfWeek = now.getDay();
  const offsetToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const startOfWeek = startOfToday - offsetToMonday * 86400000;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let customStartMs: number | null = null;
  let customEndMs: number | null = null;
  if (dateFilter === 'custom') {
    if (customStartDate && /^\d{4}-\d{2}-\d{2}$/.test(customStartDate.trim())) {
      const [y, m, d] = customStartDate.trim().split('-').map(Number);
      customStartMs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    }
    if (customEndDate && /^\d{4}-\d{2}-\d{2}$/.test(customEndDate.trim())) {
      const [y, m, d] = customEndDate.trim().split('-').map(Number);
      customEndMs = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    }
  }

  return sortRecordsNewestFirst(records).filter((rec) => {
    if (moodFilter !== 'all') {
      if (rec.type !== 'mood' || String(rec.mood) !== moodFilter) {
        return false;
      }
    }

    if (dateFilter !== 'all') {
      if (!rec.isValidDate) return false;
      if (dateFilter === 'today' && rec.timestamp < startOfToday) return false;
      if (dateFilter === 'week' && rec.timestamp < startOfWeek) return false;
      if (dateFilter === 'month' && rec.timestamp < startOfMonth) return false;
      if (dateFilter === 'custom') {
        if (customStartMs !== null && rec.timestamp < customStartMs) return false;
        if (customEndMs !== null && rec.timestamp > customEndMs) return false;
      }
    }

    if (trimmedQuery.length > 0) {
      const titleMatch = rec.title.toLowerCase().includes(trimmedQuery);
      const noteMatch = rec.note.toLowerCase().includes(trimmedQuery);
      const reflectionMatch = (rec.reflectionResponse || '').toLowerCase().includes(trimmedQuery);
      const activityMatch = rec.activities.some(
        (a) =>
          a.toLowerCase().includes(trimmedQuery) ||
          formatTagDisplay(a).toLowerCase().includes(trimmedQuery)
      );
      const feelingMatch = rec.feelings.some(
        (f) =>
          f.toLowerCase().includes(trimmedQuery) ||
          formatTagDisplay(f).toLowerCase().includes(trimmedQuery)
      );
      if (!titleMatch && !noteMatch && !reflectionMatch && !activityMatch && !feelingMatch) {
        return false;
      }
    }

    return true;
  });
};

export interface DateGroup {
  dateKey: string;
  dateHeading: string; // e.g., "Friday, December 4"
  entryCountLabel: string; // e.g., "3 Entries"
  records: EquinoxRecord[];
}

export interface TimePeriodSection {
  periodKey: string;
  periodLabel:
    | 'Today'
    | 'Yesterday'
    | 'Earlier this week'
    | 'Previous weeks'
    | 'Previous months';
  dateGroups: DateGroup[];
}

const classifyTimePeriod = (
  recordDate: Date,
  isValidDate: boolean,
  now: Date
): TimePeriodSection['periodLabel'] => {
  if (!isValidDate) return 'Previous months';

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;

  const dayOfWeek = now.getDay();
  const offsetToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = todayStart - offsetToMonday * 86400000;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const recDayStart = new Date(
    recordDate.getFullYear(),
    recordDate.getMonth(),
    recordDate.getDate()
  ).getTime();

  if (recDayStart >= todayStart) return 'Today';
  if (recDayStart >= yesterdayStart) return 'Yesterday';
  if (recDayStart >= weekStart) return 'Earlier this week';
  if (recDayStart >= monthStart) return 'Previous weeks';
  return 'Previous months';
};

/**
 * Groups sorted records into Level 1 (Time Period) -> Level 2 (Individual Date) -> Level 3 (Entries).
 */
export const groupRecordsHierarchically = (
  records: EquinoxRecord[],
  now: Date = new Date()
): TimePeriodSection[] => {
  const sorted = sortRecordsNewestFirst(records);
  const periodOrder: TimePeriodSection['periodLabel'][] = [
    'Today',
    'Yesterday',
    'Earlier this week',
    'Previous weeks',
    'Previous months',
  ];

  const periodMap = new Map<TimePeriodSection['periodLabel'], Map<string, DateGroup>>();

  sorted.forEach((rec) => {
    const d = new Date(rec.timestamp);
    const periodLabel = classifyTimePeriod(d, rec.isValidDate, now);

    if (!periodMap.has(periodLabel)) {
      periodMap.set(periodLabel, new Map());
    }
    const dateGroupsMap = periodMap.get(periodLabel)!;

    const dateKey = rec.isValidDate ? getLocalDateKey(d) : 'undated';
    const dateHeading = rec.isValidDate
      ? d.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })
      : 'Earlier Entry';

    if (!dateGroupsMap.has(dateKey)) {
      dateGroupsMap.set(dateKey, {
        dateKey,
        dateHeading,
        entryCountLabel: '1 Entry',
        records: [],
      });
    }

    const group = dateGroupsMap.get(dateKey)!;
    group.records.push(rec);
    group.entryCountLabel =
      group.records.length === 1 ? '1 Entry' : group.records.length + ' Entries';
  });

  const sections: TimePeriodSection[] = [];
  periodOrder.forEach((label) => {
    const groupsMap = periodMap.get(label);
    if (groupsMap && groupsMap.size > 0) {
      sections.push({
        periodKey: label,
        periodLabel: label,
        dateGroups: Array.from(groupsMap.values()),
      });
    }
  });

  return sections;
};

export interface AiSummaryResult {
  bullets: string[];
  source: 'remote_ai' | 'local';
}

const AI_SUMMARY_ENDPOINT =
  typeof process !== 'undefined' && process.env
    ? (process.env.EXPO_PUBLIC_AI_SUMMARY_ENDPOINT || '').trim()
    : '';

const DIAGNOSTIC_BLOCKLIST =
  /\b(diagnos\w*|disorder\w*|depress\w*|clinical\w*|prescrib\w*|medication\w*|therap\w*|illness\w*|syndrome\w*|pathology|symptom\w*)\b/i;

export const buildAnalyticsCacheKey = (
  period: AnalyticsPeriod,
  periodRecords: EquinoxRecord[]
): string => {
  const sig = periodRecords
    .map(
      (r) =>
        `${r.id}:${r.timestamp}:${r.mood ?? 'none'}:${r.activities.length}:${r.feelings.length}:${r.title.length}:${r.note.length}`
    )
    .join('|');
  return `${period}::${periodRecords.length}::${sig}`;
};

const sanitizeAiBullets = (rawBullets: unknown): string[] => {
  if (!Array.isArray(rawBullets)) return [];
  return rawBullets
    .filter((line): line is string => typeof line === 'string')
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(
      (line) =>
        line.length >= 8 &&
        line.length <= 160 &&
        !DIAGNOSTIC_BLOCKLIST.test(line)
    )
    .slice(0, 3);
};

/**
 * Generates descriptive observations locally by default.
 * Only calls an external AI proxy if BOTH explicit user AI consent is granted
 * AND EXPO_PUBLIC_AI_SUMMARY_ENDPOINT is configured (never with a client-side API key).
 * Never transmits raw journal notes, titles, or nicknames.
 */
export const generateWorkingAiSummary = async (
  period: AnalyticsPeriod,
  periodRecords: EquinoxRecord[],
  allRecords: EquinoxRecord[],
  options?: { aiConsentGranted?: boolean; signal?: AbortSignal }
): Promise<AiSummaryResult> => {
  const localFallback = generateDescriptiveObservations(periodRecords, allRecords);
  const safeLocalBullets =
    localFallback.length > 0
      ? localFallback
      : periodRecords.length > 0
        ? [
            'You have ' +
              periodRecords.length +
              ' ' +
              (periodRecords.length === 1 ? 'entry' : 'entries') +
              ' in this view. Keep logging check-ins to spot steadier patterns.',
          ]
        : ['Log a few check-ins to generate a helpful reflection summary.'];

  if (
    !options?.aiConsentGranted ||
    !AI_SUMMARY_ENDPOINT ||
    periodRecords.length === 0
  ) {
    return { bullets: safeLocalBullets, source: 'local' };
  }

  const moodCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const tagCounts = new Map<string, number>();

  periodRecords.forEach((r) => {
    if (r.type === 'mood' && typeof r.mood === 'number' && moodCounts[r.mood] !== undefined) {
      moodCounts[r.mood] += 1;
    }
    [...r.activities, ...r.feelings].forEach((raw) => {
      const label = formatTagDisplay(raw);
      if (label) tagCounts.set(label, (tagCounts.get(label) || 0) + 1);
    });
  });

  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const onExternalAbort = () => controller.abort();
    options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

    const response = await fetch(AI_SUMMARY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        period,
        entryCount: periodRecords.length,
        moodCounts,
        topTags,
      }),
    });

    clearTimeout(timeoutId);
    options?.signal?.removeEventListener('abort', onExternalAbort);

    if (response.status === 429 || !response.ok) {
      return { bullets: safeLocalBullets, source: 'local' };
    }

    const json = await response.json();
    const rawBullets = Array.isArray(json?.bullets)
      ? json.bullets
      : typeof json?.text === 'string'
        ? json.text.split('\n')
        : [];
    const parsedBullets = sanitizeAiBullets(rawBullets);

    if (parsedBullets.length === 0) {
      return { bullets: safeLocalBullets, source: 'local' };
    }

    return { bullets: parsedBullets, source: 'remote_ai' };
  } catch {
    return { bullets: safeLocalBullets, source: 'local' };
  }
};