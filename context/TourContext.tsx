import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useMemo,
  useEffect,
} from 'react';
import { View, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { trackTrialAction } from '../utils/trialTelemetry';

export const FIRST_TIME_GUIDE_KEY = 'equinox_first_time_guide_seen_v1';
export const WHATS_NEW_TOUR_KEY = 'equinox_whats_new_tour_seen_v2';

export type TourId = 'first_time' | 'whats_new';
export type TourTargetNode = React.ComponentRef<typeof View>;

export interface TourTargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TourStep {
  id: string;
  targetKey: string;
  screen: 'Home' | 'CheckIn' | 'QuoteViewer' | 'Trend' | 'Profile';
  badge: string;
  title: string;
  description: string;
  actionHint: string;
  shape: 'rect' | 'circle';
  padding: number;
  requiresTargetPress: boolean;
}

const FIRST_TIME_STEPS: TourStep[] = [
  {
    id: 'home_progress',
    targetKey: 'home-progress',
    screen: 'Home',
    badge: '1 OF 6 · DAILY PROGRESS',
    title: 'Your Daily Wellness Hub',
    description:
      'Track today’s mood check-in, calm sessions, and current streak right here.',
    actionHint: 'Tap card or Continue',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: false,
  },
  {
    id: 'tab_fab',
    targetKey: 'tab-fab',
    screen: 'Home',
    badge: '2 OF 6 · QUICK LOG',
    title: 'Tap + to Quick Log',
    description:
      'Press the + button to preview the 4-step Mood Check-in (or save a Photo Memory anytime).',
    actionHint: 'Press the + button',
    shape: 'circle',
    padding: 8,
    requiresTargetPress: true,
  },
  {
    id: 'checkin_mood',
    targetKey: 'checkin-mood',
    screen: 'CheckIn',
    badge: '3 OF 6 · MOOD CHECK-IN',
    title: '4-Step Mood Check-in',
    description:
      'Slide to pick how you feel, then tag activities, feelings, and an optional reflection.',
    actionHint: 'Tap slider or Continue',
    shape: 'rect',
    padding: 10,
    requiresTargetPress: false,
  },
  {
    id: 'tab_quotes',
    targetKey: 'tab-QuoteViewer',
    screen: 'Home',
    badge: '4 OF 6 · QUOTES',
    title: 'Open Daily Quotes',
    description:
      'Press the Quotes tab to read and swipe through daily mindfulness reflections.',
    actionHint: 'Press Quotes tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'tab_trend',
    targetKey: 'tab-Trend',
    screen: 'QuoteViewer',
    badge: '5 OF 6 · INSIGHTS',
    title: 'Explore Mood Trends',
    description:
      'Press the Trend tab to view your mood charts, pattern summaries, and records.',
    actionHint: 'Press Trend tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'tab_profile',
    targetKey: 'tab-Profile',
    screen: 'Trend',
    badge: '6 OF 6 · PROFILE & SETTINGS',
    title: 'Visit Profile & Controls',
    description:
      'Press Profile to manage daily reminders, delete a day’s entries, or send feedback.',
    actionHint: 'Press Profile tab to finish',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
];

const WHATS_NEW_STEPS: TourStep[] = [
  {
    id: 'whats_new_share',
    targetKey: 'quote-share-btn',
    screen: 'QuoteViewer',
    badge: '1 OF 7 · WHAT’S NEW',
    title: 'Share Quote Cards',
    description:
      'New! Press Share to send a cropped Quote Card with the Equinox logo or Unicode-bold text.',
    actionHint: 'Press the Share button',
    shape: 'circle',
    padding: 8,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_trend_tab',
    targetKey: 'tab-Trend',
    screen: 'QuoteViewer',
    badge: '2 OF 7 · WHAT’S NEW',
    title: 'Redesigned Insights',
    description:
      'Press Trend to explore the new chart-first hierarchy, pinch zoom, and record controls.',
    actionHint: 'Press Trend tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_chart',
    targetKey: 'trend-mood-chart',
    screen: 'Trend',
    badge: '3 OF 7 · WHAT’S NEW',
    title: 'Pinch Graph & Quick Delete',
    description:
      'Pinch horizontally to zoom, sweep the timeline, or long-press records below to delete from the top bar.',
    actionHint: 'Tap chart or Continue',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: false,
  },
  {
    id: 'whats_new_profile_tab',
    targetKey: 'tab-Profile',
    screen: 'Trend',
    badge: '4 OF 7 · WHAT’S NEW',
    title: 'Support, Privacy & Reminders',
    description:
      'Press Profile to see the remade Support & Privacy screens and 15-min reminder time picker.',
    actionHint: 'Press Profile tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_support',
    targetKey: 'profile-support',
    screen: 'Profile',
    badge: '5 OF 7 · WHAT’S NEW',
    title: 'Support, WhatsApp & Grounding',
    description:
      'Remade Support screen with 1-tap WhatsApp, 5-4-3-2-1 Grounding, Campus Support, plus dedicated Privacy & Reminder Time settings below.',
    actionHint: 'Tap card or Continue',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: false,
  },
  {
    id: 'whats_new_home_tab',
    targetKey: 'tab-Home',
    screen: 'Profile',
    badge: '6 OF 7 · WHAT’S NEW',
    title: 'Back to Home',
    description:
      'Press Home to check out the wavy daily progress bar and redesigned Calm Space.',
    actionHint: 'Press Home tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_breathing',
    targetKey: 'home-breathing',
    screen: 'Home',
    badge: '7 OF 7 · WHAT’S NEW',
    title: 'Calm Space & Mindful Focus',
    description:
      'Press Calm Space for Box Breathing, Mindful Focus mode, 5 ambient soundscapes, and inhale/exhale chimes.',
    actionHint: 'Press Calm Space to finish',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: true,
  },
];

interface TourContextValue {
  activeTour: TourId | null;
  isTourActive: boolean;
  activeStep: TourStep | null;
  stepIndex: number;
  totalSteps: number;
  targetRect: TourTargetRect | null;
  startTour: (tourId: TourId) => void;
  advanceTour: () => void;
  skipTour: () => void;
  completeTourStep: (stepId: string) => void;
  isStepActive: (stepId: string) => boolean;
  registerTarget: (key: string, node: TourTargetNode | null) => void;
  remeasureActiveTarget: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

interface TourProviderProps {
  children: React.ReactNode;
  onNavigateToScreen?: (screen: TourStep['screen']) => void;
}

export function TourProvider({ children, onNavigateToScreen }: TourProviderProps) {
  const [activeTour, setActiveTour] = useState<TourId | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TourTargetRect | null>(null);

  const targetsRef = useRef<Record<string, TourTargetNode | null>>({});
  const measureTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCandidateRef = useRef<TourTargetRect | null>(null);

  const steps = useMemo(() => {
    if (activeTour === 'first_time') return FIRST_TIME_STEPS;
    if (activeTour === 'whats_new') return WHATS_NEW_STEPS;
    return [];
  }, [activeTour]);

  const activeStep = activeTour ? steps[stepIndex] ?? null : null;

  const persistTourCompletion = useCallback(
    async (tourId: TourId, completedAll: boolean, reachedStep: number) => {
      try {
        if (tourId === 'first_time') {
          await AsyncStorage.setItem(FIRST_TIME_GUIDE_KEY, 'true');
          trackTrialAction('first_time_guide_closed', {
            stepReached: reachedStep,
            completedAll,
          });
        } else {
          await AsyncStorage.setItem(WHATS_NEW_TOUR_KEY, 'true');
          trackTrialAction('whats_new_tour_closed', {
            stepReached: reachedStep,
            completedAll,
          });
        }
      } catch (err) {
        console.warn('Failed to persist tour completion:', err);
      }
    },
    []
  );

  const measureKey = useCallback((key: string, attempt = 0) => {
    if (measureTimerRef.current) {
      clearTimeout(measureTimerRef.current);
      measureTimerRef.current = null;
    }

    const node = targetsRef.current[key];
    if (!node || typeof node.measureInWindow !== 'function') {
      if (attempt < 10) {
        measureTimerRef.current = setTimeout(() => measureKey(key, attempt + 1), 130);
      }
      return;
    }

    node.measureInWindow((x: number, y: number, width: number, height: number) => {
      if (width > 0 && height > 0) {
        const prevCandidate = lastCandidateRef.current;
        const settled =
          prevCandidate &&
          Math.abs(prevCandidate.x - x) < 1 &&
          Math.abs(prevCandidate.y - y) < 1 &&
          Math.abs(prevCandidate.width - width) < 1 &&
          Math.abs(prevCandidate.height - height) < 1;

        lastCandidateRef.current = { x, y, width, height };

        if (settled || attempt >= 8) {
          setTargetRect({ x, y, width, height });
        } else {
          measureTimerRef.current = setTimeout(() => measureKey(key, attempt + 1), 130);
        }
      } else if (attempt < 10) {
        measureTimerRef.current = setTimeout(() => measureKey(key, attempt + 1), 130);
      }
    });
  }, []);

  const remeasureActiveTarget = useCallback(() => {
    if (!activeStep) return;
    lastCandidateRef.current = null;
    const delay = Platform.OS === 'android' ? 180 : 140;
    if (measureTimerRef.current) clearTimeout(measureTimerRef.current);

    measureTimerRef.current = setTimeout(() => {
      measureKey(activeStep.targetKey, 0);
    }, delay);
  }, [activeStep, measureKey]);

  useEffect(() => {
    if (!activeStep) {
      setTargetRect(null);
      lastCandidateRef.current = null;
      return;
    }
    remeasureActiveTarget();
    return () => {
      if (measureTimerRef.current) {
        clearTimeout(measureTimerRef.current);
        measureTimerRef.current = null;
      }
    };
  }, [activeStep, remeasureActiveTarget]);

  const registerTarget = useCallback((key: string, node: TourTargetNode | null) => {
    if (node) {
      targetsRef.current[key] = node;
    } else {
      delete targetsRef.current[key];
    }
  }, []);

  const startTour = useCallback(
    (tourId: TourId) => {
      const initialSteps = tourId === 'first_time' ? FIRST_TIME_STEPS : WHATS_NEW_STEPS;
      const firstScreen = initialSteps[0]?.screen;
      const keyToMark =
        tourId === 'first_time' ? FIRST_TIME_GUIDE_KEY : WHATS_NEW_TOUR_KEY;
      AsyncStorage.setItem(keyToMark, 'true').catch(() => {});
      setTargetRect(null);
      setStepIndex(0);
      setActiveTour(tourId);
      if (firstScreen) {
        onNavigateToScreen?.(firstScreen);
      }
    },
    [onNavigateToScreen]
  );

  const advanceTour = useCallback(() => {
    if (!activeTour) return;
    const currentStep = steps[stepIndex];
    const nextIdx = stepIndex + 1;
    if (nextIdx >= steps.length) {
      const finishedTour = activeTour;
      setActiveTour(null);
      setTargetRect(null);
      setStepIndex(0);
      persistTourCompletion(finishedTour, true, steps.length);
      if (finishedTour === 'first_time') {
        AsyncStorage.getItem(WHATS_NEW_TOUR_KEY)
          .then((seenWhatsNew) => {
            if (!seenWhatsNew) {
              startTour('whats_new');
            }
          })
          .catch(() => {});
      }
      return;
    }
    const nextStep = steps[nextIdx];
    setTargetRect(null);
    setStepIndex(nextIdx);
    if (nextStep && (nextStep.screen === 'CheckIn' || currentStep?.screen === 'CheckIn')) {
      onNavigateToScreen?.(nextStep.screen);
    }
  }, [activeTour, stepIndex, steps, persistTourCompletion, startTour, onNavigateToScreen]);

  const skipTour = useCallback(() => {
    if (!activeTour) return;
    const skippedTour = activeTour;
    const currentStep = steps[stepIndex];
    const reached = stepIndex + 1;
    setActiveTour(null);
    setTargetRect(null);
    setStepIndex(0);
    if (currentStep?.screen === 'CheckIn') {
      onNavigateToScreen?.('Home');
    }
    persistTourCompletion(skippedTour, false, reached);
  }, [activeTour, stepIndex, steps, persistTourCompletion, onNavigateToScreen]);

  const completeTourStep = useCallback(
    (stepId: string) => {
      if (!activeStep || activeStep.id !== stepId) return;
      advanceTour();
    },
    [activeStep, advanceTour]
  );

  const isStepActive = useCallback(
    (stepId: string) => Boolean(activeStep && activeStep.id === stepId),
    [activeStep]
  );

  const value = useMemo<TourContextValue>(
    () => ({
      activeTour,
      isTourActive: activeTour !== null,
      activeStep,
      stepIndex,
      totalSteps: steps.length,
      targetRect,
      startTour,
      advanceTour,
      skipTour,
      completeTourStep,
      isStepActive,
      registerTarget,
      remeasureActiveTarget,
    }),
    [
      activeTour,
      activeStep,
      stepIndex,
      steps.length,
      targetRect,
      startTour,
      advanceTour,
      skipTour,
      completeTourStep,
      isStepActive,
      registerTarget,
      remeasureActiveTarget,
    ]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error('useTour must be used inside a TourProvider');
  }
  return ctx;
}

export function useTourTarget(key: string) {
  const { registerTarget } = useTour();
  return useCallback(
    (node: TourTargetNode | null) => {
      registerTarget(key, node);
    },
    [key, registerTarget]
  );
}
