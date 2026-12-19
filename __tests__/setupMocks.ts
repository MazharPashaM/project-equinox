import nodeCrypto from 'crypto';

export const asyncStorageStore = new Map<string, string>();
export const secureStoreMap = new Map<string, string>();
export const fileSystemEntries = new Set<string>();
export let scheduledNotifications: Array<{ id: string; content: unknown; trigger: unknown }> = [];
export let mockPermissionGranted = true;
export let mockCancelNotificationsShouldThrow = false;

export function resetAllTestStores(): void {
  asyncStorageStore.clear();
  secureStoreMap.clear();
  fileSystemEntries.clear();
  scheduledNotifications = [];
  mockPermissionGranted = true;
  mockCancelNotificationsShouldThrow = false;
}

export function setMockPermissionGranted(granted: boolean): void {
  mockPermissionGranted = granted;
}

export function setMockCancelNotificationsShouldThrow(shouldThrow: boolean): void {
  mockCancelNotificationsShouldThrow = shouldThrow;
}

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) =>
      asyncStorageStore.has(key) ? asyncStorageStore.get(key)! : null
    ),
    setItem: jest.fn(async (key: string, value: string) => {
      asyncStorageStore.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      asyncStorageStore.delete(key);
    }),
    multiGet: jest.fn(async (keys: string[]) =>
      keys.map((k) => [k, asyncStorageStore.has(k) ? asyncStorageStore.get(k)! : null])
    ),
    multiSet: jest.fn(async (pairs: [string, string][]) => {
      for (const [k, v] of pairs) asyncStorageStore.set(k, v);
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      for (const k of keys) asyncStorageStore.delete(k);
    }),
    clear: jest.fn(async () => {
      asyncStorageStore.clear();
    }),
  },
}));

jest.mock('expo-secure-store', () => ({
  __esModule: true,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: jest.fn(async (key: string) =>
    secureStoreMap.has(key) ? secureStoreMap.get(key)! : null
  ),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    secureStoreMap.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    secureStoreMap.delete(key);
  }),
}));

jest.mock('expo-crypto', () => ({
  __esModule: true,
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomBytes: jest.fn((size: number) => new Uint8Array(nodeCrypto.randomBytes(size))),
  getRandomBytesAsync: jest.fn(async (size: number) => new Uint8Array(nodeCrypto.randomBytes(size))),
  digestStringAsync: jest.fn(async (_algorithm: string, data: string) =>
    nodeCrypto.createHash('sha256').update(data).digest('hex')
  ),
}));

jest.mock('expo-file-system/legacy', () => ({
  __esModule: true,
  documentDirectory: 'file:///app/documents/',
  cacheDirectory: 'file:///app/cache/',
  getContentUriAsync: jest.fn(async (uri: string) => `content://app.cache/${uri.split('/').pop()}`),
  createDownloadResumable: jest.fn(
    (
      _url: string,
      fileUri: string,
      _options?: unknown,
      onProgress?: (data: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void
    ) => ({
      downloadAsync: jest.fn(async () => {
        if (onProgress) {
          onProgress({ totalBytesWritten: 50, totalBytesExpectedToWrite: 100 });
          onProgress({ totalBytesWritten: 100, totalBytesExpectedToWrite: 100 });
        }
        fileSystemEntries.add(fileUri);
        return { uri: fileUri };
      }),
    })
  ),
  getInfoAsync: jest.fn(async (uri: string) => ({
    exists: fileSystemEntries.has(uri),
    isDirectory: uri.endsWith('/'),
  })),
  makeDirectoryAsync: jest.fn(async (uri: string) => {
    fileSystemEntries.add(uri);
  }),
  copyAsync: jest.fn(async ({ to }: { from: string; to: string }) => {
    fileSystemEntries.add(to);
  }),
  deleteAsync: jest.fn(async (uri: string) => {
    for (const entry of Array.from(fileSystemEntries)) {
      if (entry === uri || entry.startsWith(uri)) {
        fileSystemEntries.delete(entry);
      }
    }
  }),
}));

jest.mock('expo-notifications', () => ({
  __esModule: true,
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({
    granted: mockPermissionGranted,
    status: mockPermissionGranted ? 'granted' : 'denied',
  })),
  requestPermissionsAsync: jest.fn(async () => ({
    granted: mockPermissionGranted,
    status: mockPermissionGranted ? 'granted' : 'denied',
  })),
  scheduleNotificationAsync: jest.fn(async (req: { content: unknown; trigger: unknown }) => {
    const id = 'notif_' + (scheduledNotifications.length + 1);
    scheduledNotifications.push({ id, ...req });
    return id;
  }),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    if (mockCancelNotificationsShouldThrow) {
      throw new Error('Notification service error');
    }
    scheduledNotifications = [];
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => scheduledNotifications),
}));

jest.mock('expo-application', () => ({
  __esModule: true,
  nativeApplicationVersion: '2.0.0',
}));

jest.mock('expo-intent-launcher', () => ({
  __esModule: true,
  startActivityAsync: jest.fn(async () => ({ resultCode: 0 })),
}));

jest.mock('react-native', () => ({
  __esModule: true,
  Platform: { OS: 'android', Version: 34 },
  Dimensions: { get: () => ({ width: 390, height: 844 }) },
  Linking: { openURL: jest.fn(async () => {}) },
}));
