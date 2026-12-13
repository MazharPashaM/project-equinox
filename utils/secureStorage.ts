import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { gcm } from '@noble/ciphers/aes.js';
import { utf8ToBytes, bytesToUtf8 } from '@noble/ciphers/utils.js';

const MASTER_KEY_STORE_KEY = 'equinox_master_key_v1';
const MIGRATION_FLAG_KEY = 'equinox_storage_migration_v1';

export const SENSITIVE_STORAGE_KEYS = {
  NICKNAME: 'equinox_nickname',
  CHECKINS: 'equinox_checkins',
  TRIAL_FEEDBACK: 'equinox_trial_feedback',
  MOOD_ALERT_HISTORY: 'equinox_mood_alert_history',
  BREATHE_HISTORY: 'equinox_breathe_history',
  DAILY_BREATHE_COUNT: 'equinox_daily_breathe_count',
  CUSTOM_EMERGENCY_CONTACTS: 'equinox_custom_emergency_contacts_v1',
} as const;

export const ALL_EQUINOX_STORAGE_KEYS = [
  SENSITIVE_STORAGE_KEYS.NICKNAME,
  SENSITIVE_STORAGE_KEYS.CHECKINS,
  SENSITIVE_STORAGE_KEYS.TRIAL_FEEDBACK,
  SENSITIVE_STORAGE_KEYS.MOOD_ALERT_HISTORY,
  SENSITIVE_STORAGE_KEYS.BREATHE_HISTORY,
  SENSITIVE_STORAGE_KEYS.DAILY_BREATHE_COUNT,
  SENSITIVE_STORAGE_KEYS.CUSTOM_EMERGENCY_CONTACTS,
  'equinox_demo_checkins',
  'equinox_demo_mode',
  'equinox_theme',
  'equinox_notifs_enabled',
  'equinox_notif_prefs_v1',
  'equinox_onboarding_completed_v1',
  'equinox_privacy_consent_v1',
  'equinox_first_time_guide_seen_v1',
  'equinox_trial_user_id',
  'equinox_telemetry_queue_v1',
  'equinox_quote_date',
  'equinox_quote_text',
  'equinox_daily_quotes',
  'equinox_daily_quotes_read',
  'equinox_campus_support_v1',
  MIGRATION_FLAG_KEY,
] as const;

interface EncryptedEnvelope {
  v: 1;
  alg: 'aes-256-gcm';
  iv: string;
  ct: string;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) {
    throw new Error('Invalid hex length');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) throw new Error('Invalid hex character');
    out[i] = byte;
  }
  return out;
}

function isEncryptedEnvelope(parsed: unknown): parsed is EncryptedEnvelope {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return (
    obj.v === 1 &&
    obj.alg === 'aes-256-gcm' &&
    typeof obj.iv === 'string' &&
    typeof obj.ct === 'string'
  );
}

let cachedMasterKey: Uint8Array | null = null;

async function getOrCreateMasterKey(): Promise<Uint8Array> {
  if (cachedMasterKey) return cachedMasterKey;

  const existingHex = await SecureStore.getItemAsync(MASTER_KEY_STORE_KEY);
  if (existingHex && existingHex.length === 64) {
    cachedMasterKey = hexToBytes(existingHex);
    return cachedMasterKey;
  }

  const keyBytes = Crypto.getRandomBytes(32);
  const keyHex = bytesToHex(keyBytes);
  await SecureStore.setItemAsync(MASTER_KEY_STORE_KEY, keyHex, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  cachedMasterKey = keyBytes;
  return keyBytes;
}

async function encryptString(plaintext: string): Promise<string> {
  const key = await getOrCreateMasterKey();
  const iv = Crypto.getRandomBytes(12);
  const cipher = gcm(key, iv);
  const ciphertext = cipher.encrypt(utf8ToBytes(plaintext));
  const envelope: EncryptedEnvelope = {
    v: 1,
    alg: 'aes-256-gcm',
    iv: bytesToHex(iv),
    ct: bytesToHex(ciphertext),
  };
  return JSON.stringify(envelope);
}

async function decryptString(envelope: EncryptedEnvelope): Promise<string> {
  const key = await getOrCreateMasterKey();
  const iv = hexToBytes(envelope.iv);
  const ct = hexToBytes(envelope.ct);
  const cipher = gcm(key, iv);
  const plainBytes = cipher.decrypt(ct);
  return bytesToUtf8(plainBytes);
}

export async function getSensitiveItem(key: string): Promise<string | null> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return null;

  try {
    const parsed = JSON.parse(raw);
    if (isEncryptedEnvelope(parsed)) {
      return await decryptString(parsed);
    }
  } catch {
    // Legacy plaintext string (e.g. nickname) — fall through to migrate
  }

  // Legacy plaintext value: migrate transparently and idempotently
  await setSensitiveItem(key, raw);
  return raw;
}

export async function setSensitiveItem(key: string, value: string): Promise<void> {
  const encrypted = await encryptString(value);
  await AsyncStorage.setItem(key, encrypted);
}

export async function getSensitiveJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await getSensitiveItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function setSensitiveJson(key: string, value: unknown): Promise<void> {
  await setSensitiveItem(key, JSON.stringify(value));
}

/**
 * Idempotent, recoverable migration of legacy plaintext wellbeing keys to encrypted storage.
 */
export async function migrateSensitiveStorageIfNeeded(): Promise<{
  migratedKeys: string[];
  alreadyMigrated: boolean;
}> {
  const migratedKeys: string[] = [];
  const keys = Object.values(SENSITIVE_STORAGE_KEYS);

  for (const key of keys) {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) continue;

    let alreadyEncrypted = false;
    try {
      const parsed = JSON.parse(raw);
      if (isEncryptedEnvelope(parsed)) {
        // Verify decryptable
        await decryptString(parsed);
        alreadyEncrypted = true;
      }
    } catch {
      alreadyEncrypted = false;
    }

    if (!alreadyEncrypted) {
      await setSensitiveItem(key, raw);
      migratedKeys.push(key);
    }
  }

  const wasFlagged = (await AsyncStorage.getItem(MIGRATION_FLAG_KEY)) === 'v1';
  if (!wasFlagged) {
    await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'v1');
  }

  return {
    migratedKeys,
    alreadyMigrated: wasFlagged && migratedKeys.length === 0,
  };
}

export interface EraseDataResult {
  success: boolean;
  failedSteps: string[];
}

/**
 * Scoped, complete deletion of all local Equinox user data, photos, keys, and scheduled notifications.
 * Never calls AsyncStorage.clear() so unrelated host/SDK keys remain untouched.
 */
export async function eraseAllUserData(): Promise<EraseDataResult> {
  const failedSteps: string[] = [];

  // 1. Delete managed photo directory and any referenced local photo files
  try {
    const docDir = FileSystem.documentDirectory;
    if (docDir) {
      const photosDir = docDir + 'equinox_photos';
      const info = await FileSystem.getInfoAsync(photosDir);
      if (info.exists) {
        await FileSystem.deleteAsync(photosDir, { idempotent: true });
      }
    }
  } catch {
    failedSteps.push('local_photos');
  }

  // 2. Cancel all scheduled local notifications
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    failedSteps.push('scheduled_notifications');
  }

  // 3. Remove all scoped Equinox AsyncStorage keys
  try {
    await AsyncStorage.multiRemove([...ALL_EQUINOX_STORAGE_KEYS]);
  } catch {
    failedSteps.push('local_storage_records');
  }

  // 4. Delete encryption master key from SecureStore
  try {
    cachedMasterKey = null;
    await SecureStore.deleteItemAsync(MASTER_KEY_STORE_KEY);
  } catch {
    failedSteps.push('encryption_key');
  }

  return {
    success: failedSteps.length === 0,
    failedSteps,
  };
}

export function resetCachedMasterKeyForTests(): void {
  cachedMasterKey = null;
}
