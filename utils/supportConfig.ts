import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SENSITIVE_STORAGE_KEYS,
  getSensitiveJson,
  setSensitiveJson,
} from './secureStorage';

const CAMPUS_SUPPORT_KEY = 'equinox_campus_support_v1';

export interface CustomEmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship?: string;
  source: 'phone_contacts' | 'manual';
  createdAt: string;
}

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

export function normalizeDialablePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export async function getCustomEmergencyContacts(): Promise<CustomEmergencyContact[]> {
  try {
    const list = await getSensitiveJson<CustomEmergencyContact[]>(
      SENSITIVE_STORAGE_KEYS.CUSTOM_EMERGENCY_CONTACTS,
      []
    );
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function addCustomEmergencyContact(input: {
  name: string;
  phone: string;
  relationship?: string;
  source: 'phone_contacts' | 'manual';
}): Promise<CustomEmergencyContact[]> {
  const cleanName = input.name.trim();
  const cleanPhoneDisplay = input.phone.trim();
  const dialable = normalizeDialablePhone(cleanPhoneDisplay);

  if (!cleanName) {
    throw new Error('Contact name is required.');
  }
  if (dialable.replace(/\+/g, '').length < 3) {
    throw new Error('Please provide a valid phone number.');
  }

  const existing = await getCustomEmergencyContacts();
  const duplicate = existing.find(
    (c) => normalizeDialablePhone(c.phone) === dialable
  );
  if (duplicate) {
    throw new Error(`${duplicate.name} is already saved with this phone number.`);
  }

  const nextItem: CustomEmergencyContact = {
    id: 'ec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    name: cleanName.slice(0, 60),
    phone: cleanPhoneDisplay.slice(0, 32),
    relationship: input.relationship?.trim()
      ? input.relationship.trim().slice(0, 32)
      : undefined,
    source: input.source,
    createdAt: new Date().toISOString(),
  };

  const updated = [nextItem, ...existing];
  await setSensitiveJson(SENSITIVE_STORAGE_KEYS.CUSTOM_EMERGENCY_CONTACTS, updated);
  return updated;
}

export async function removeCustomEmergencyContact(
  id: string
): Promise<CustomEmergencyContact[]> {
  const existing = await getCustomEmergencyContacts();
  const updated = existing.filter((c) => c.id !== id);
  await setSensitiveJson(SENSITIVE_STORAGE_KEYS.CUSTOM_EMERGENCY_CONTACTS, updated);
  return updated;
}
