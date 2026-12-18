import React from 'react';
import { StyleProp, ViewStyle, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { useScreenEntrance } from '../hooks/useScreenEntrance';
import { useReducedMotion } from '../utils/motion';

interface TabTransitionViewProps {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * UI-thread directional glide wrapper for bottom tab screens.
 * Uses `hooks/useScreenEntrance.ts` and coordinates with `globalNavDirection`.
 */
export default function TabTransitionView({
  style,
  children,
}: TabTransitionViewProps) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const animStyle = useScreenEntrance(width, reduceMotion);

  return (
    <Animated.View style={[{ flex: 1 }, style, animStyle]}>
      {children}
    </Animated.View>
  );
}
