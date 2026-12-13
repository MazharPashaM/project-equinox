import AsyncStorage from '@react-native-async-storage/async-storage';

const PRIVACY_CONSENT_KEY = 'equinox_privacy_consent_v1';
const ONBOARDING_COMPLETED_KEY = 'equinox_onboarding_completed_v1';
const TRIAL_USER_ID_KEY = 'equinox_trial_user_id';
const TELEMETRY_QUEUE_KEY = 'equinox_telemetry_queue_v1';

export interface PrivacyConsentState {
  telemetryConsent: boolean;
  aiSummaryConsent: boolean;
  updatedAt: string | null;
}

const DEFAULT_CONSENT: PrivacyConsentState = {
  telemetryConsent: false,
  aiSummaryConsent: false,
  updatedAt: null,
};

export async function getPrivacyConsent(): Promise<PrivacyConsentState> {
  try {
    const raw = await AsyncStorage.getItem(PRIVACY_CONSENT_KEY);
    if (!raw) return { ...DEFAULT_CONSENT };
    const parsed = JSON.parse(raw);
    return {
      telemetryConsent: parsed?.telemetryConsent === true,
      aiSummaryConsent: parsed?.aiSummaryConsent === true,
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_CONSENT };
  }
}

export async function setPrivacyConsent(
  partial: Partial<Pick<PrivacyConsentState, 'telemetryConsent' | 'aiSummaryConsent'>>
): Promise<PrivacyConsentState> {
  const current = await getPrivacyConsent();
  const next: PrivacyConsentState = {
    telemetryConsent:
      typeof partial.telemetryConsent === 'boolean'
        ? partial.telemetryConsent
        : current.telemetryConsent,
    aiSummaryConsent:
      typeof partial.aiSummaryConsent === 'boolean'
        ? partial.aiSummaryConsent
        : current.aiSummaryConsent,
    updatedAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(PRIVACY_CONSENT_KEY, JSON.stringify(next));

  // If telemetry consent is withdrawn, immediately remove trial identifier & pending queue
  if (!next.telemetryConsent) {
    await AsyncStorage.multiRemove([TRIAL_USER_ID_KEY, TELEMETRY_QUEUE_KEY]);
  }

  return next;
}

export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const flag = await AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY);
    return flag === 'true';
  } catch {
    return false;
  }
}

export async function setOnboardingCompleted(completed: boolean): Promise<void> {
  if (completed) {
    await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
  } else {
    await AsyncStorage.removeItem(ONBOARDING_COMPLETED_KEY);
  }
}
