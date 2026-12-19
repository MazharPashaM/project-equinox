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
  screen: 'Home' | 'QuoteViewer' | 'Trend' | 'Profile';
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
    badge: '1 OF 5 · DAILY PROGRESS',
    title: 'Your Daily Wellness Hub',
    description:
      'Track today’s mood check-in, breathing sessions, and current streak right here.',
    actionHint: 'Tap card or Continue',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: false,
  },
  {
    id: 'tab_fab',
    targetKey: 'tab-fab',
    screen: 'Home',
    badge: '2 OF 5 · QUICK LOG',
    title: 'Tap + to Quick Log',
    description:
      'Press the + button anytime to start a 4-step Mood Check-in or save a Photo Memory.',
    actionHint: 'Press the + button',
    shape: 'circle',
    padding: 8,
    requiresTargetPress: true,
  },
  {
    id: 'tab_quotes',
    targetKey: 'tab-QuoteViewer',
    screen: 'Home',
    badge: '3 OF 5 · QUOTES',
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
    badge: '4 OF 5 · INSIGHTS',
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
    badge: '5 OF 5 · PROFILE & TRIAL',
    title: 'Visit Profile & Controls',
    description:
      'Press Profile to load sample trends, delete a day’s entries, or send trial feedback.',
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
    badge: '1 OF 5 · WHAT’S NEW',
    title: 'Share Quote Cards',
    description:
      'New! Press the glass Share button to send a cropped Quote Card image or Unicode-bold text.',
    actionHint: 'Press the Share button',
    shape: 'circle',
    padding: 8,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_trend_tab',
    targetKey: 'tab-Trend',
    screen: 'QuoteViewer',
    badge: '2 OF 5 · WHAT’S NEW',
    title: 'Redesigned Insights',
    description:
      'Press the Trend tab to explore the updated layout and interactive mood graph.',
    actionHint: 'Press Trend tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_chart',
    targetKey: 'trend-mood-chart',
    screen: 'Trend',
    badge: '3 OF 5 · WHAT’S NEW',
    title: 'Pinch & Sweep the Graph',
    description:
      'Pinch horizontally to zoom in/out, or drag across the chart to inspect past mood entries.',
    actionHint: 'Tap chart or Continue',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: false,
  },
  {
    id: 'whats_new_home_tab',
    targetKey: 'tab-Home',
    screen: 'Trend',
    badge: '4 OF 5 · WHAT’S NEW',
    title: 'Back to Home',
    description:
      'Press Home to check out the wavy daily progress tracker and redesigned Breathing flow.',
    actionHint: 'Press Home tab',
    shape: 'rect',
    padding: 4,
    requiresTargetPress: true,
  },
  {
    id: 'whats_new_breathing',
    targetKey: 'home-breathing',
    screen: 'Home',
    badge: '5 OF 5 · WHAT’S NEW',
    title: 'Full-Screen Breathing',
    description:
      'Press Breathing to pick a duration and try the distraction-free session & completion screen.',
    actionHint: 'Press Breathing to finish',
    shape: 'rect',
    padding: 8,
    requiresTargetPress: true,
  },
];

interface TourContextValue {
  activeTour: TourId | null;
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
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
          await AsyncStorage.setItem(WHATS_NEW_TOUR_KEY, 'true');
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
      if (attempt < 8) {
        measureTimerRef.current = setTimeout(() => measureKey(key, attempt + 1), 90);
      }
      return;
    }

    node.measureInWindow((x: number, y: number, width: number, height: number) => {
      if (width > 0 && height > 0) {
        setTargetRect((prev) => {
          if (
            prev &&
            Math.abs(prev.x - x) < 0.5 &&
            Math.abs(prev.y - y) < 0.5 &&
            Math.abs(prev.width - width) < 0.5 &&
            Math.abs(prev.height - height) < 0.5
          ) {
            return prev;
          }
          return { x, y, width, height };
        });
      } else if (attempt < 8) {
        measureTimerRef.current = setTimeout(() => measureKey(key, attempt + 1), 90);
      }
    });
  }, []);

  const remeasureActiveTarget = useCallback(() => {
    if (!activeStep) return;
    // Wait for tab/screen entrance animations to settle, then confirm after longer springs
    const delay = Platform.OS === 'android' ? 340 : 280;
    if (measureTimerRef.current) clearTimeout(measureTimerRef.current);
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);

    measureTimerRef.current = setTimeout(() => {
      measureKey(activeStep.targetKey);
    }, delay);

    settleTimerRef.current = setTimeout(() => {
      measureKey(activeStep.targetKey);
    }, 720);
  }, [activeStep, measureKey]);

  useEffect(() => {
    if (!activeStep) {
      setTargetRect(null);
      return;
    }
    remeasureActiveTarget();
    return () => {
      if (measureTimerRef.current) {
        clearTimeout(measureTimerRef.current);
        measureTimerRef.current = null;
      }
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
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
    const nextIdx = stepIndex + 1;
    if (nextIdx >= steps.length) {
      const finishedTour = activeTour;
      setActiveTour(null);
      setTargetRect(null);
      setStepIndex(0);
      persistTourCompletion(finishedTour, true, steps.length);
      return;
    }
    setTargetRect(null);
    setStepIndex(nextIdx);
  }, [activeTour, stepIndex, steps.length, persistTourCompletion]);

  const skipTour = useCallback(() => {
    if (!activeTour) return;
    const skippedTour = activeTour;
    const reached = stepIndex + 1;
    setActiveTour(null);
    setTargetRect(null);
    setStepIndex(0);
    persistTourCompletion(skippedTour, false, reached);
  }, [activeTour, stepIndex, persistTourCompletion]);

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
