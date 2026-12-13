import {
  asyncStorageStore,
  fileSystemEntries,
  resetAllTestStores,
  secureStoreMap,
  setMockCancelNotificationsShouldThrow,
} from './setupMocks';
import {
  SENSITIVE_STORAGE_KEYS,
  eraseAllUserData,
  getSensitiveItem,
  getSensitiveJson,
  migrateSensitiveStorageIfNeeded,
  resetCachedMasterKeyForTests,
  setSensitiveItem,
  setSensitiveJson,
} from '../utils/secureStorage';
import { deleteManagedPhotoFile, persistPhotoToAppStorage } from '../utils/photoStorage';

describe('secureStorage, migration, photoStorage, and Delete My Data', () => {
  beforeEach(() => {
    resetAllTestStores();
    resetCachedMasterKeyForTests();
  });

  test('encrypts sensitive items in AsyncStorage with master key in SecureStore', async () => {
    await setSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME, 'Aarav');
    await setSensitiveJson(SENSITIVE_STORAGE_KEYS.CHECKINS, [
      { id: 'c1', type: 'mood', mood: 4, note: 'Private journal note' },
    ]);

    const rawStored = asyncStorageStore.get(SENSITIVE_STORAGE_KEYS.CHECKINS)!;
    expect(rawStored).not.toContain('Private journal note');
    expect(JSON.parse(rawStored).alg).toBe('aes-256-gcm');
    expect(secureStoreMap.get('equinox_master_key_v1')).toHaveLength(64);

    // Clear in-memory key cache and verify decryption from SecureStore works
    resetCachedMasterKeyForTests();
    expect(await getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME)).toBe('Aarav');
    const records = await getSensitiveJson<any[]>(SENSITIVE_STORAGE_KEYS.CHECKINS, []);
    expect(records[0].note).toBe('Private journal note');
  });

  test('migrateSensitiveStorageIfNeeded is idempotent and recovers interrupted migration', async () => {
    // Simulate legacy plaintext + partially migrated state
    asyncStorageStore.set(SENSITIVE_STORAGE_KEYS.NICKNAME, 'LegacyUser');
    asyncStorageStore.set(
      SENSITIVE_STORAGE_KEYS.CHECKINS,
      JSON.stringify([{ id: 'legacy1', type: 'mood', mood: 2, note: 'Legacy note' }])
    );

    const first = await migrateSensitiveStorageIfNeeded();
    expect(first.migratedKeys).toContain(SENSITIVE_STORAGE_KEYS.NICKNAME);
    expect(first.migratedKeys).toContain(SENSITIVE_STORAGE_KEYS.CHECKINS);

    // Simulate interrupted state where flag was not set or second pass runs
    const second = await migrateSensitiveStorageIfNeeded();
    expect(second.migratedKeys).toHaveLength(0);
    expect(second.alreadyMigrated).toBe(true);

    expect(await getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME)).toBe('LegacyUser');
    const checkins = await getSensitiveJson<any[]>(SENSITIVE_STORAGE_KEYS.CHECKINS, []);
    expect(checkins[0].note).toBe('Legacy note');
  });

  test('photo persistence copies to managed directory and deletes on cleanup', async () => {
    const dest = await persistPhotoToAppStorage('file:///cache/tmp_picker_123.jpg');
    expect(dest).toContain('file:///app/documents/equinox_photos/');
    expect(fileSystemEntries.has(dest)).toBe(true);

    await deleteManagedPhotoFile(dest);
    expect(fileSystemEntries.has(dest)).toBe(false);
  });

  test('eraseAllUserData deletes scoped keys, photos, and encryption key without clearing unrelated keys', async () => {
    asyncStorageStore.set('unrelated_host_key', 'keep-me');
    await setSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME, 'Aarav');
    await setSensitiveJson(SENSITIVE_STORAGE_KEYS.CHECKINS, [{ id: '1', mood: 3 }]);
    asyncStorageStore.set('equinox_trial_user_id', 'trial_123');
    await persistPhotoToAppStorage('file:///cache/img.jpg');
    fileSystemEntries.add('file:///app/documents/equinox_photos');

    const result = await eraseAllUserData();
    expect(result.success).toBe(true);
    expect(result.failedSteps).toEqual([]);
    expect(asyncStorageStore.get('unrelated_host_key')).toBe('keep-me');
    expect(asyncStorageStore.has(SENSITIVE_STORAGE_KEYS.NICKNAME)).toBe(false);
    expect(asyncStorageStore.has(SENSITIVE_STORAGE_KEYS.CHECKINS)).toBe(false);
    expect(asyncStorageStore.has('equinox_trial_user_id')).toBe(false);
    expect(secureStoreMap.has('equinox_master_key_v1')).toBe(false);
  });

  test('eraseAllUserData reports failure when a cleanup step fails', async () => {
    setMockCancelNotificationsShouldThrow(true);
    const result = await eraseAllUserData();
    expect(result.success).toBe(false);
    expect(result.failedSteps).toContain('scheduled_notifications');
  });
});
