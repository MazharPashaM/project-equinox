import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';
import { Easing as ReanimatedEasing } from 'react-native-reanimated';

export const MOTION_DURATION = {
  instant: 180,
  fast: 300,
  normal: 440,
  calm: 680,
  deliberate: 920,
} as const;

export const MOTION_STAGGER = {
  tight: 55,
  relaxed: 85,
} as const;

export const MOTION_EASING = {
  standardOut: Easing.bezier(0.22, 1, 0.36, 1),
  gentleInOut: Easing.bezier(0.45, 0, 0.55, 1),
  decelerate: Easing.bezier(0, 0, 0.2, 1),
} as const;

export const REANIMATED_EASING = {
  standardOut: ReanimatedEasing.bezier(0.22, 1, 0.36, 1),
  gentleInOut: ReanimatedEasing.bezier(0.45, 0, 0.55, 1),
} as const;

export const MOTION_SPRING = {
  tactile: { damping: 18, stiffness: 180 },
  organic: { damping: 16, stiffness: 115 },
  snappy: { damping: 20, stiffness: 200 },
} as const;

export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (mounted) setReduceMotion(enabled);
    });

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduceMotion;
}
