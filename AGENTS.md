This is an Expo/React Native mobile application (TypeScript, React Navigation, Encrypted Local Storage). Prioritize mobile-first patterns, performance, privacy-by-default, and cross-platform compatibility.

## Architecture & Navigation

Equinox uses **React Navigation** (`@react-navigation/native`, `@react-navigation/native-stack`, and `@react-navigation/bottom-tabs`) — **not** Expo Router.

- Entry point: `index.ts` -> `App.tsx`
- Root Stack (`App.tsx`): `Onboarding`, `Greeting`, `CheckIn`, `MainTabs`, `Breathe`, `Counsellor`, `AddPhoto`
- Bottom Tabs (`MainTabs` in `App.tsx` with `components/CustomTabBar.tsx`): `Home`, `QuoteViewer`, `Trend`, `Profile`
- Theme & Animated Transition: `theme.tsx` (`ThemeProvider`, `useTheme`, `AmbientBackground`)
- Core Utilities (`utils/`):
  - `utils/secureStorage.ts`: AES-256-GCM encrypted local persistence over `AsyncStorage` with master key in `expo-secure-store`, idempotent legacy migration, and scoped `eraseAllUserData()`.
  - `utils/privacyConsent.ts`: Explicit opt-in consent flags (telemetry and external AI off by default) and `onboardingCompleted` state.
  - `utils/trialTelemetry.ts`: Consent-gated telemetry and independent local/remote trial feedback.
  - `utils/insightsAnalytics.ts`: Local descriptive analytics, record normalization, filtering, and consent-gated AI proxy integration.
  - `utils/moodAlerts.ts`: Date-aware, non-diagnostic multi-day mood observation algorithm with cooldowns.
  - `utils/notificationService.ts`: Central notification preferences, permission handling, and reminder scheduling.
  - `utils/photoStorage.ts`: Persistent app-managed photo storage via `expo-file-system`.
  - `utils/supportConfig.ts`: Verified Tele-MANAS / 112 helplines and configurable campus support.
  - `utils/demoData.ts`: Dev-only isolated demo mode storage.

## Commands

```bash
npx expo install <package>  # ALWAYS use instead of npm install for native/Expo modules
npx expo start              # Start the dev server
npm run typecheck           # TypeScript verification (tsc --noEmit)
npm run lint                # ESLint check
npm test                    # Jest unit tests
npx expo-doctor             # Diagnose dependency and config issues
```

Run `npm run typecheck`, `npm run lint`, and `npm test` before declaring any task done.

## Privacy & Security Rules

- Never embed private API keys or secrets in `EXPO_PUBLIC_*` environment variables.
- Keep telemetry and external AI processing disabled by default until explicit user consent.
- Store sensitive wellbeing records via `utils/secureStorage.ts`, never raw unencrypted `AsyncStorage`.
- Never call `AsyncStorage.clear()`; use `eraseAllUserData()` for scoped deletion.
