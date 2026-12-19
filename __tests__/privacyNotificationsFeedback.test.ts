import {
  asyncStorageStore,
  resetAllTestStores,
  scheduledNotifications,
  setMockPermissionGranted,
} from './setupMocks';
import {
  getPrivacyConsent,
  hasCompletedOnboarding,
  setOnboardingCompleted,
  setPrivacyConsent,
} from '../utils/privacyConsent';
import {
  getTrialUserId,
  resetTelemetryRateLimitsForTests,
  saveTrialFeedback,
  trackTrialAction,
} from '../utils/trialTelemetry';
import {
  getNotificationPreferences,
  setDailyRemindersEnabled,
  syncNotificationSchedule,
} from '../utils/notificationService';
import { resetCachedMasterKeyForTests } from '../utils/secureStorage';

describe('privacy consent, onboarding, notifications, and feedback', () => {
  beforeEach(() => {
    resetAllTestStores();
    resetCachedMasterKeyForTests();
    resetTelemetryRateLimitsForTests();
    (global as any).fetch = jest.fn();
  });

  test('onboarding flag works independently of nickname or check-ins', async () => {
    expect(await hasCompletedOnboarding()).toBe(false);
    await setOnboardingCompleted(true);
    expect(await hasCompletedOnboarding()).toBe(true);
    await setOnboardingCompleted(false);
    expect(await hasCompletedOnboarding()).toBe(false);
  });

  test('telemetry is disabled by default and revoking consent deletes trial ID', async () => {
    const initial = await getPrivacyConsent();
    expect(initial.telemetryConsent).toBe(false);
    expect(initial.aiSummaryConsent).toBe(false);

    // No trial user ID generated without consent
    expect(await getTrialUserId()).toBeNull();
    await trackTrialAction('app_opened');
    expect((global as any).fetch).not.toHaveBeenCalled();

    // Grant consent -> trial ID created
    await setPrivacyConsent({ telemetryConsent: true });
    const id = await getTrialUserId();
    expect(id).toMatch(/^trial_/);

    // Withdraw consent -> trial ID deleted
    await setPrivacyConsent({ telemetryConsent: false });
    expect(asyncStorageStore.has('equinox_trial_user_id')).toBe(false);
  });

  test('notifications handle permission denial, cancellation, and duplicate prevention', async () => {
    setMockPermissionGranted(false);
    const denied = await setDailyRemindersEnabled(true);
    expect(denied.permissionGranted).toBe(false);
    expect(denied.prefs.dailyRemindersEnabled).toBe(false);
    expect(scheduledNotifications).toHaveLength(0);

    setMockPermissionGranted(true);
    const enabled = await setDailyRemindersEnabled(true);
    expect(enabled.permissionGranted).toBe(true);
    expect(enabled.prefs.dailyRemindersEnabled).toBe(true);
    // 4 default slots (6 AM, 1 PM, 7 PM, 10 PM) + 1 custom reminder (8 PM)
    expect(scheduledNotifications).toHaveLength(5);

    // Re-syncing should not create duplicates
    await syncNotificationSchedule();
    expect(scheduledNotifications).toHaveLength(5);

    // Disabling cancels pending reminders
    const disabled = await setDailyRemindersEnabled(false);
    expect(disabled.prefs.dailyRemindersEnabled).toBe(false);
    expect(scheduledNotifications).toHaveLength(0);
    expect((await getNotificationPreferences()).dailyRemindersEnabled).toBe(false);
  });

  test('saveTrialFeedback validates input, prevents duplicates, and handles offline/remote failure', async () => {
    await expect(
      saveTrialFeedback({
        rating: 0,
        category: 'Other',
        screen: 'General',
        theme: 'dark',
        message: 'hi',
      })
    ).rejects.toThrow();

    process.env.EXPO_PUBLIC_TRIAL_WEBHOOK_URL = 'https://example.com/webhook';
    (global as any).fetch = jest.fn().mockRejectedValue(new Error('Network down'));

    const res = await saveTrialFeedback({
      rating: 4,
      category: 'Feature Idea',
      screen: 'Insights',
      theme: 'dark',
      message: 'Love the new date filter!',
    });

    expect(res.savedLocal).toBe(true);
    expect(res.sentRemote).toBe(false);
    expect(res.totalStored).toBe(1);
    expect(res.remoteError).toBeTruthy();

    // Duplicate immediate submission is rejected
    await expect(
      saveTrialFeedback({
        rating: 4,
        category: 'Feature Idea',
        screen: 'Insights',
        theme: 'dark',
        message: 'Love the new date filter!',
      })
    ).rejects.toThrow();
  });
});
