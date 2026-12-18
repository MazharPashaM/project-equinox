import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { globalNavDirection } from './CustomTabBar';
import { REANIMATED_EASING, useReducedMotion } from '../utils/motion';

interface TabTransitionViewProps {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * UI-thread directional glide wrapper for bottom tab screens.
 * Coordinates with CustomTabBar's globalNavDirection for spatial continuity.
 */
export default function TabTransitionView({
  style,
  children,
}: TabTransitionViewProps) {
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();

  const translateX = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      translateX.value = 0;
      opacity.value = 1;
      return;
    }

    if (isFocused) {
      const startX = globalNavDirection === 'right' ? 22 : -22;
      translateX.value = startX;
      opacity.value = 0.35;

      translateX.value = withTiming(0, {
        duration: 280,
        easing: REANIMATED_EASING.standardOut,
      });
      opacity.value = withTiming(1, {
        duration: 240,
        easing: REANIMATED_EASING.standardOut,
      });
    } else {
      opacity.value = withTiming(0.25, {
        duration: 150,
        easing: REANIMATED_EASING.gentleInOut,
      });
    }
  }, [isFocused, reduceMotion, translateX, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={[{ flex: 1 }, style, animStyle]}>
      {children}
    </Animated.View>
  );
}
