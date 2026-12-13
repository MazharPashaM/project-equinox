import AsyncStorage from '@react-native-async-storage/async-storage';

const CAMPUS_SUPPORT_KEY = 'equinox_campus_support_v1';

export interface HelplineResource {
  id: string;
  name: string;
  number: string;
  displayNumber: string;
  description: string;
  isEmergency?: boolean;
}

export interface CampusSupportConfig {
  centerName: string;
  phone: string;
  email: string;
  hours: string;
  notes: string;
}

/**
 * Verified Indian national mental health and emergency helplines.
 * KIRAN (1800-599-0019) has been superseded by Tele-MANAS (14416 / 1800-89-14416).
 */
export const VERIFIED_NATIONAL_HELPLINES: HelplineResource[] = [
  {
    id: 'tele_manas_short',
    name: 'Tele-MANAS (Govt. of India)',
    number: '14416',
    displayNumber: '14416',
    description: '24/7 Free Confidential Mental Health Support (Short Code)',
  },
  {
    id: 'tele_manas_tollfree',
    name: 'Tele-MANAS Toll-Free',
    number: '18008914416',
    displayNumber: '1800-89-14416',
    description: '24/7 Toll-Free Alternate Helpline · Multiple Languages',
  },
  {
    id: 'national_emergency',
    name: 'National Emergency',
    number: '112',
    displayNumber: '112',
    description: 'Immediate Police, Fire & Medical Emergency Assistance',
    isEmergency: true,
  },
];

export const NON_CLINICAL_DISCLAIMER =
  'Equinox is a personal reflection and self-care companion. It does not provide medical diagnoses, clinical assessments, or replace professional mental health care.';

export const DEFAULT_CAMPUS_SUPPORT: CampusSupportConfig = {
  centerName:
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_CAMPUS_SUPPORT_NAME
      ? process.env.EXPO_PUBLIC_CAMPUS_SUPPORT_NAME.trim()
      : '',
  phone:
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_CAMPUS_SUPPORT_PHONE
      ? process.env.EXPO_PUBLIC_CAMPUS_SUPPORT_PHONE.trim()
      : '',
  email:
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_CAMPUS_SUPPORT_EMAIL
      ? process.env.EXPO_PUBLIC_CAMPUS_SUPPORT_EMAIL.trim()
      : '',
  hours:
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_CAMPUS_SUPPORT_HOURS
      ? process.env.EXPO_PUBLIC_CAMPUS_SUPPORT_HOURS.trim()
      : '',
  notes: '',
};

export async function getCampusSupportConfig(): Promise<CampusSupportConfig> {
  try {
    const raw = await AsyncStorage.getItem(CAMPUS_SUPPORT_KEY);
    if (!raw) return { ...DEFAULT_CAMPUS_SUPPORT };
    const parsed = JSON.parse(raw);
    return {
      centerName: typeof parsed?.centerName === 'string' ? parsed.centerName : '',
      phone: typeof parsed?.phone === 'string' ? parsed.phone : '',
      email: typeof parsed?.email === 'string' ? parsed.email : '',
      hours: typeof parsed?.hours === 'string' ? parsed.hours : '',
      notes: typeof parsed?.notes === 'string' ? parsed.notes : '',
    };
  } catch {
    return { ...DEFAULT_CAMPUS_SUPPORT };
  }
}

export async function saveCampusSupportConfig(
  config: CampusSupportConfig
): Promise<CampusSupportConfig> {
  const sanitized: CampusSupportConfig = {
    centerName: config.centerName.trim(),
    phone: config.phone.trim(),
    email: config.email.trim(),
    hours: config.hours.trim(),
    notes: config.notes.trim(),
  };
  await AsyncStorage.setItem(CAMPUS_SUPPORT_KEY, JSON.stringify(sanitized));
  return sanitized;
}

export function isCampusSupportConfigured(config: CampusSupportConfig): boolean {
  return Boolean(
    config.centerName.trim() &&
      (config.phone.trim() || config.email.trim() || config.hours.trim())
  );
}
