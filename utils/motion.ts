import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';
import { Easing as ReanimatedEasing } from 'react-native-reanimated';

export const MOTION_DURATION = {
  instant: 180,
  fast: 240,
  normal: 280,
  calm: 520,
  deliberate: 760,
} as const;

export const MOTION_STAGGER = {
  tight: 45,
  relaxed: 60,
} as const;

export const MOTION_EASING = {
  standardOut: Easing.out(Easing.cubic),
  gentleInOut: Easing.bezier(0.45, 0, 0.55, 1),
  decelerate: Easing.out(Easing.cubic),
} as const;

export const REANIMATED_EASING = {
  standardOut: ReanimatedEasing.out(ReanimatedEasing.cubic),
  gentleInOut: ReanimatedEasing.bezier(0.45, 0, 0.55, 1),
} as const;

export const MOTION_SPRING = {
  tactile: { damping: 20, stiffness: 200, mass: 1 },
  organic: { damping: 18, stiffness: 140, mass: 1 },
  snappy: { damping: 20, stiffness: 200, mass: 1 },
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
