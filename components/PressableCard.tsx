import React, { useRef } from 'react';
import {
  Pressable,
  Animated,
  StyleProp,
  ViewStyle,
  GestureResponderEvent,
  AccessibilityRole,
  AccessibilityState,
} from 'react-native';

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
  scaleTo = 0.965,
  disabled = false,
}: PressableCardProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const tapSheenAnim = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    if (reduceMotion || disabled) return;
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: scaleTo,
        friction: 6.5,
        tension: 160,
        useNativeDriver: true,
      }),
      Animated.timing(tapSheenAnim, {
        toValue: 1,
        duration: 110,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    if (reduceMotion || disabled) return;
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5.5,
        tension: 130,
        useNativeDriver: true,
      }),
      Animated.timing(tapSheenAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const sheenOverlayStyle = {
    opacity: tapSheenAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.08],
    }),
    backgroundColor: '#19CFF0',
  };

  return (
    <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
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
