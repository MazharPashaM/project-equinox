import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { REANIMATED_EASING, useReducedMotion } from '../utils/motion';

interface MotionSectionProps {
  index?: number;
  staggerMs?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * UI-thread Reanimated entrance & exit wrapper for individual screen components.
 * Animates smoothly on focus and softly settles out on blur without blocking JS-thread data loads.
 */
export default function MotionSection({
  index = 0,
  staggerMs = 45,
  offsetY = 14,
  style,
  children,
}: MotionSectionProps) {
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();

  const opacity = useSharedValue(reduceMotion ? 1 : 0.15);
  const translateY = useSharedValue(reduceMotion ? 0 : offsetY);
  const scale = useSharedValue(reduceMotion ? 1 : 0.98);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      translateY.value = 0;
      scale.value = 1;
      return;
    }

    if (isFocused) {
      const delay = index * staggerMs;
      opacity.value = 0.15;
      translateY.value = offsetY;
      scale.value = 0.98;

      opacity.value = withDelay(
        delay,
        withTiming(1, { duration: 280, easing: REANIMATED_EASING.standardOut })
      );
      translateY.value = withDelay(
        delay,
        withTiming(0, { duration: 300, easing: REANIMATED_EASING.standardOut })
      );
      scale.value = withDelay(
        delay,
        withTiming(1, { duration: 300, easing: REANIMATED_EASING.standardOut })
      );
    } else {
      opacity.value = withTiming(0.15, {
        duration: 140,
        easing: REANIMATED_EASING.gentleInOut,
      });
      translateY.value = withTiming(-4, {
        duration: 140,
        easing: REANIMATED_EASING.gentleInOut,
      });
      scale.value = withTiming(0.99, {
        duration: 140,
        easing: REANIMATED_EASING.gentleInOut,
      });
    }
  }, [isFocused, reduceMotion, index, staggerMs, offsetY, opacity, translateY, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}
