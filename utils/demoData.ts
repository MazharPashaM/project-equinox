import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SENSITIVE_STORAGE_KEYS,
  getSensitiveJson,
  setSensitiveJson,
} from './secureStorage';

const DEMO_MODE_KEY = 'equinox_demo_mode';
const DEMO_CHECKINS_KEY = 'equinox_demo_checkins';

export const isDemoToolsAllowed = (): boolean =>
  typeof __DEV__ !== 'undefined' ? __DEV__ : false;

export async function isDemoModeActive(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(DEMO_MODE_KEY)) === 'true';
  } catch {
    return false;
  }
}

export async function setDemoModeActive(
  active: boolean,
  adminAuthorized = false
): Promise<void> {
  if (!isDemoToolsAllowed() && !adminAuthorized && active) return;
  if (active) {
    await AsyncStorage.setItem(DEMO_MODE_KEY, 'true');
  } else {
    await AsyncStorage.removeItem(DEMO_MODE_KEY);
  }
}

export async function loadActiveCheckins(): Promise<any[]> {
  const demo = await isDemoModeActive();
  if (demo) {
    try {
      const raw = await AsyncStorage.getItem(DEMO_CHECKINS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  const real = await getSensitiveJson<any[]>(SENSITIVE_STORAGE_KEYS.CHECKINS, []);
  return Array.isArray(real) ? real : [];
}

export async function saveActiveCheckins(records: any[]): Promise<void> {
  const demo = await isDemoModeActive();
  if (demo) {
    await AsyncStorage.setItem(DEMO_CHECKINS_KEY, JSON.stringify(records));
    return;
  }
  await setSensitiveJson(SENSITIVE_STORAGE_KEYS.CHECKINS, records);
}

export async function loadDemoPreset(
  preset: 'early_warning' | 'rich_entries',
  nickname: string,
  adminAuthorized = false
): Promise<void> {
  if (!isDemoToolsAllowed() && !adminAuthorized) return;
  const now = Date.now();
  const sample =
    preset === 'early_warning'
      ? [
          {
            id: 'demo_ew_1',
            nickname,
            mood: 2,
            activities: ['school', 'exams'],
            feelings: ['stressed', 'anxious'],
            title: 'Heavy academic pressure',
            note: 'Feeling overwhelmed by coursework.',
            date: new Date(now - 172800000).toISOString(),
            type: 'mood',
          },
          {
            id: 'demo_ew_2',
            nickname,
            mood: 1,
            activities: ['school'],
            feelings: ['down', 'exhausted'],
            title: 'Burnout setting in',
            note: 'Could barely focus in class today.',
            date: new Date(now - 86400000).toISOString(),
            type: 'mood',
          },
          {
            id: 'demo_ew_3',
            nickname,
            mood: 2,
            activities: ['school', 'family'],
            feelings: ['stressed'],
            title: 'Consecutive low day',
            note: 'Demo entry for date-aware alert testing.',
            date: new Date(now).toISOString(),
            type: 'mood',
          },
        ]
      : Array.from({ length: 10 }).map((_, i) => ({
          id: 'demo_rich_' + (i + 1),
          nickname,
          mood: (i % 3) + 3,
          activities: ['hobbies', 'exercise', 'music'],
          feelings: ['happy', 'blessed'],
          title: 'Balanced Day #' + (i + 1),
          note: 'Spent time outdoors and practiced mindfulness.',
          date: new Date(now - i * 86400000).toISOString(),
          type: 'mood',
        }));

  await AsyncStorage.setItem(DEMO_CHECKINS_KEY, JSON.stringify(sample));
  await setDemoModeActive(true, adminAuthorized);
}

export async function exitDemoMode(): Promise<void> {
  await AsyncStorage.multiRemove([DEMO_MODE_KEY, DEMO_CHECKINS_KEY]);
}
