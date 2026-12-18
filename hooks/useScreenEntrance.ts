import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  Easing as ReanimatedEasing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { globalNavDirection } from '../components/CustomTabBar';
import { MOTION_DURATION } from '../utils/motion';

export interface UseScreenEntranceOptions {
  offsetPx?: number;
  durationMs?: number;
  useDirection?: boolean;
}

const CUBIC_OUT = ReanimatedEasing.out(ReanimatedEasing.cubic);

/**
 * Reusable UI-thread screen entrance hook driven by `globalNavDirection`.
 * Provides a consistent horizontal glide + subtle fade and respects `reduceMotion`.
 */
export function useScreenEntrance(
  width: number,
  reduceMotion: boolean,
  options?: UseScreenEntranceOptions
) {
  const offsetPx = options?.offsetPx ?? Math.min(24, Math.round(width * 0.055));
  const durationMs = options?.durationMs ?? MOTION_DURATION.fast;
  const useDirection = options?.useDirection ?? true;

  const translateX = useSharedValue(0);
  const opacity = useSharedValue(1);

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) {
        translateX.value = 0;
        opacity.value = 1;
        return;
      }

      const startX = useDirection
        ? globalNavDirection === 'right'
          ? offsetPx
          : -offsetPx
        : 0;

      translateX.value = startX;
      opacity.value = 0.25;

      translateX.value = withTiming(0, {
        duration: durationMs,
        easing: CUBIC_OUT,
      });
      opacity.value = withTiming(1, {
        duration: Math.max(180, durationMs - 40),
        easing: CUBIC_OUT,
      });
    }, [reduceMotion, useDirection, offsetPx, durationMs, translateX, opacity])
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  return animatedStyle;
}
