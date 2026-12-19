import { resetAllTestStores } from './setupMocks';
import * as IntentLauncher from 'expo-intent-launcher';
import {
  checkForAppUpdate,
  compareVersions,
  dismissUpdateForVersion,
  downloadAndInstallUpdate,
} from '../utils/appUpdater';

describe('appUpdater version comparison, GitHub release check, and APK install', () => {
  beforeEach(() => {
    resetAllTestStores();
    jest.restoreAllMocks();
  });

  test('compareVersions handles v-prefixed and multi-segment versions', () => {
    expect(compareVersions('v2.1.0', '2.0.0')).toBe(1);
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0);
    expect(compareVersions('1.9.5', '2.0.0')).toBe(-1);
  });

  test('checkForAppUpdate returns update info when newer GitHub release has APK and respects dismissal', async () => {
    (global as any).fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        tag_name: 'v2.1.0',
        name: 'Equinox v2.1.0',
        body: 'Bug fixes and improvements',
        html_url: 'https://github.com/MazharPashaM/project-equinox/releases/tag/v2.1.0',
        assets: [
          {
            name: 'equinox-v2.1.0.apk',
            size: 42_000_000,
            browser_download_url:
              'https://github.com/MazharPashaM/project-equinox/releases/download/v2.1.0/equinox-v2.1.0.apk',
          },
        ],
      }),
    }));

    const update = await checkForAppUpdate('2.0.0');
    expect(update).not.toBeNull();
    expect(update?.latestVersion).toBe('2.1.0');
    expect(update?.apkUrl).toContain('.apk');

    await dismissUpdateForVersion('2.1.0');
    const dismissedCheck = await checkForAppUpdate('2.0.0');
    expect(dismissedCheck).toBeNull();
  });

  test('downloadAndInstallUpdate downloads APK, reports progress, and launches Android installer', async () => {
    const progressValues: number[] = [];
    const result = await downloadAndInstallUpdate(
      {
        currentVersion: '2.0.0',
        latestVersion: '2.1.0',
        releaseName: 'Equinox v2.1.0',
        releaseNotes: 'Update notes',
        apkUrl: 'https://example.com/equinox-v2.1.0.apk',
        apkSizeBytes: 100,
        releasePageUrl: 'https://example.com/release',
      },
      (p) => progressValues.push(p)
    );

    expect(result).toBe('launched_installer');
    expect(progressValues).toEqual([0.5, 1]);
    expect(IntentLauncher.startActivityAsync).toHaveBeenCalledWith(
      'android.intent.action.VIEW',
      expect.objectContaining({
        data: 'content://app.cache/equinox-v2.1.0.apk',
        type: 'application/vnd.android.package-archive',
      })
    );
  });
});
