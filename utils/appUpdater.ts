import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

export const GITHUB_RELEASES_API =
  'https://api.github.com/repos/MazharPashaM/project-equinox/releases/latest';
const DISMISSED_UPDATE_KEY = 'equinox_dismissed_update_version_v1';
const FALLBACK_APP_VERSION = '2.0.0';

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  apkUrl: string | null;
  apkSizeBytes: number | null;
  releasePageUrl: string;
}

/** Parse a semver-like tag (e.g. "v2.1.0-beta" -> [2, 1, 0]). */
export function parseVersionParts(raw: string): number[] {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  return cleaned
    .split('.')
    .map((part) => {
      const n = parseInt(part.replace(/[^\d]/g, ''), 10);
      return Number.isFinite(n) ? n : 0;
    });
}

/** Compare two version strings: returns 1 if a > b, -1 if a < b, 0 if equal. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function getInstalledAppVersion(): string {
  return Application.nativeApplicationVersion || FALLBACK_APP_VERSION;
}

export async function isUpdateDismissed(version: string): Promise<boolean> {
  try {
    const dismissed = await AsyncStorage.getItem(DISMISSED_UPDATE_KEY);
    return dismissed === version;
  } catch {
    return false;
  }
}

export async function dismissUpdateForVersion(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DISMISSED_UPDATE_KEY, version);
  } catch {
    // Ignore storage failures
  }
}

export async function checkForAppUpdate(
  currentVersionOverride?: string
): Promise<AppUpdateInfo | null> {
  const currentVersion = currentVersionOverride || getInstalledAppVersion();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const data = await res.json();
    const rawTag = typeof data?.tag_name === 'string' ? data.tag_name : '';
    const latestVersion = rawTag.replace(/^v/i, '').trim();
    if (!latestVersion || compareVersions(latestVersion, currentVersion) <= 0) {
      return null;
    }

    const dismissed = await isUpdateDismissed(latestVersion);
    if (dismissed) return null;

    const assets = Array.isArray(data?.assets) ? data.assets : [];
    const apkAsset = assets.find(
      (a: any) =>
        typeof a?.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        typeof a?.browser_download_url === 'string'
    );

    return {
      currentVersion,
      latestVersion,
      releaseName:
        typeof data?.name === 'string' && data.name.trim()
          ? data.name.trim()
          : `Equinox v${latestVersion}`,
      releaseNotes:
        typeof data?.body === 'string' && data.body.trim()
          ? data.body.trim()
          : 'Performance improvements, bug fixes, and new features.',
      apkUrl: apkAsset ? apkAsset.browser_download_url : null,
      apkSizeBytes:
        apkAsset && typeof apkAsset.size === 'number' ? apkAsset.size : null,
      releasePageUrl:
        typeof data?.html_url === 'string'
          ? data.html_url
          : 'https://github.com/MazharPashaM/project-equinox/releases/latest',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadAndInstallUpdate(
  update: AppUpdateInfo,
  onProgress?: (fraction: number) => void
): Promise<'launched_installer' | 'opened_release_page'> {
  if (Platform.OS !== 'android' || !update.apkUrl || !FileSystem.cacheDirectory) {
    await Linking.openURL(update.releasePageUrl);
    return 'opened_release_page';
  }

  const targetUri = `${FileSystem.cacheDirectory}equinox-v${update.latestVersion}.apk`;
  try {
    await FileSystem.deleteAsync(targetUri, { idempotent: true });
  } catch {
    // Ignore cleanup failure
  }

  const downloadResumable = FileSystem.createDownloadResumable(
    update.apkUrl,
    targetUri,
    {},
    (progressData) => {
      if (
        onProgress &&
        progressData.totalBytesExpectedToWrite > 0
      ) {
        const fraction = Math.min(
          1,
          Math.max(
            0,
            progressData.totalBytesWritten / progressData.totalBytesExpectedToWrite
          )
        );
        onProgress(fraction);
      }
    }
  );

  const result = await downloadResumable.downloadAsync();
  if (!result?.uri) {
    throw new Error('Could not download the update package.');
  }

  const contentUri = await FileSystem.getContentUriAsync(result.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    // FLAG_GRANT_READ_URI_PERMISSION (1) | FLAG_ACTIVITY_NEW_TASK (0x10000000)
    flags: 1 | 0x10000000,
    type: 'application/vnd.android.package-archive',
  });

  return 'launched_installer';
}
