import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const ADMIN_PIN_STORE_KEY = 'equinox_admin_pin_v1';
const DEFAULT_ADMIN_PIN = ['0', '5', '1', '6'].join('');
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30000;

interface StoredPinRecord {
  salt: string;
  hash: string;
}

let failedAttempts = 0;
let lockedUntilMs = 0;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function readPinRecord(): Promise<StoredPinRecord | null> {
  try {
    const secureVal = await SecureStore.getItemAsync(ADMIN_PIN_STORE_KEY);
    if (secureVal) {
      const parsed = JSON.parse(secureVal);
      if (parsed?.salt && parsed?.hash) return parsed;
    }
  } catch {
    // Fallback below if SecureStore unavailable
  }
  try {
    const fallbackVal = await AsyncStorage.getItem(ADMIN_PIN_STORE_KEY);
    if (fallbackVal) {
      const parsed = JSON.parse(fallbackVal);
      if (parsed?.salt && parsed?.hash) return parsed;
    }
  } catch {
    // Ignore
  }
  return null;
}

async function writePinRecord(record: StoredPinRecord): Promise<void> {
  const serialized = JSON.stringify(record);
  try {
    await SecureStore.setItemAsync(ADMIN_PIN_STORE_KEY, serialized);
    return;
  } catch {
    // Fallback if SecureStore unavailable (e.g. web/test)
  }
  await AsyncStorage.setItem(ADMIN_PIN_STORE_KEY, serialized);
}

async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`
  );
}

async function ensureAdminPinInitialized(): Promise<StoredPinRecord> {
  const existing = await readPinRecord();
  if (existing) return existing;

  const saltBytes = await Crypto.getRandomBytesAsync(16);
  const salt = bytesToHex(saltBytes);
  const hash = await hashPinWithSalt(DEFAULT_ADMIN_PIN, salt);
  const record: StoredPinRecord = { salt, hash };
  await writePinRecord(record);
  return record;
}

export function getAdminLockoutRemainingSec(): number {
  const remaining = lockedUntilMs - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export async function verifyAdminPin(pin: string): Promise<{
  ok: boolean;
  lockedRemainingSec?: number;
  attemptsLeft?: number;
}> {
  const lockoutSec = getAdminLockoutRemainingSec();
  if (lockoutSec > 0) {
    return { ok: false, lockedRemainingSec: lockoutSec };
  }

  const trimmed = pin.trim();
  if (!/^\d{4}$/.test(trimmed)) {
    return { ok: false, attemptsLeft: MAX_FAILED_ATTEMPTS - failedAttempts };
  }

  const record = await ensureAdminPinInitialized();
  const candidateHash = await hashPinWithSalt(trimmed, record.salt);

  if (timingSafeEqual(candidateHash, record.hash)) {
    failedAttempts = 0;
    lockedUntilMs = 0;
    return { ok: true };
  }

  failedAttempts += 1;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    lockedUntilMs = Date.now() + LOCKOUT_DURATION_MS;
    failedAttempts = 0;
    return { ok: false, lockedRemainingSec: Math.ceil(LOCKOUT_DURATION_MS / 1000) };
  }

  return { ok: false, attemptsLeft: MAX_FAILED_ATTEMPTS - failedAttempts };
}

export function resetAdminSessionLockForTests(): void {
  failedAttempts = 0;
  lockedUntilMs = 0;
}
