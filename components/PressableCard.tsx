import React from 'react';
import {
  Pressable,
  StyleProp,
  ViewStyle,
  GestureResponderEvent,
  AccessibilityRole,
  AccessibilityState,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';

interface PressableCardProps {
  children: React.ReactNode;
  onPress: (event: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  reduceMotion?: boolean;
  scaleTo?: number;
  disabled?: boolean;
  haptic?: 'light' | 'selection' | 'none';
}

export default function PressableCard({
  children,
  onPress,
  style,
  contentStyle,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
  accessibilityState,
  reduceMotion = false,
  scaleTo = 0.975,
  disabled = false,
  haptic = 'light',
}: PressableCardProps) {
  const scale = useSharedValue(1);
  const sheen = useSharedValue(0);

  const handlePressIn = () => {
    if (disabled) return;
    if (haptic === 'selection') triggerSelectionHaptic();
    else if (haptic === 'light') triggerImpactHaptic('light');

    if (reduceMotion) return;
    scale.value = withSpring(scaleTo, { damping: 20, stiffness: 200, mass: 1 });
    sheen.value = withTiming(1, { duration: 120 });
  };

  const handlePressOut = () => {
    if (reduceMotion || disabled) return;
    scale.value = withSpring(1, { damping: 20, stiffness: 200, mass: 1 });
    sheen.value = withTiming(0, { duration: 180 });
  };

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const sheenOverlayStyle = useAnimatedStyle(() => ({
    opacity: sheen.value * 0.08,
    backgroundColor: '#19CFF0',
  }));

  return (
    <Animated.View style={[style, cardAnimStyle]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={accessibilityState}
        style={({ pressed }) => [
          contentStyle,
          pressed && reduceMotion ? { opacity: 0.85 } : null,
        ]}
      >
        {children}
        {!reduceMotion && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: 24,
              },
              sheenOverlayStyle,
            ]}
          />
        )}
      </Pressable>
    </Animated.View>
  );
}
