import * as FileSystem from 'expo-file-system/legacy';

const PHOTOS_DIR_NAME = 'equinox_photos';

export function getManagedPhotosDir(): string | null {
  if (!FileSystem.documentDirectory) return null;
  return FileSystem.documentDirectory + PHOTOS_DIR_NAME + '/';
}

async function ensurePhotosDir(): Promise<string> {
  const dir = getManagedPhotosDir();
  if (!dir) {
    throw new Error('App document directory is unavailable.');
  }
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  return dir;
}

function extractExtension(uri: string): string {
  const clean = uri.split('?')[0];
  const match = clean.match(/\.([a-zA-Z0-9]{2,5})$/);
  return match ? match[1].toLowerCase() : 'jpg';
}

export function generateStableRecordId(prefix: 'chk' | 'photo' = 'chk'): string {
  return (
    prefix +
    '_' +
    Date.now().toString(36) +
    '_' +
    Math.random().toString(36).slice(2, 7)
  );
}

/**
 * Copies a temporary picker URI into app-managed persistent document storage.
 */
export async function persistPhotoToAppStorage(sourceUri: string): Promise<string> {
  const dir = await ensurePhotosDir();
  if (sourceUri.startsWith(dir)) {
    return sourceUri;
  }
  const ext = extractExtension(sourceUri);
  const filename = `mem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const destUri = dir + filename;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  return destUri;
}

export async function checkPhotoFileExists(uri?: string): Promise<boolean> {
  if (!uri || typeof uri !== 'string') return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return Boolean(info.exists);
  } catch {
    return false;
  }
}

/**
 * Deletes an associated photo file only if it lives in Equinox's managed photos directory.
 */
export async function deleteManagedPhotoFile(uri?: string): Promise<void> {
  if (!uri || typeof uri !== 'string') return;
  const dir = getManagedPhotosDir();
  if (!dir || !uri.startsWith(dir)) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // Best-effort cleanup; never crash record deletion
  }
}
