import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../theme';
import { MOTION_SPRING } from '../utils/motion';

interface AnimatedSwitchProps {
  value: boolean;
  reduceMotion?: boolean;
}

export default function AnimatedSwitch({
  value,
  reduceMotion = false,
}: AnimatedSwitchProps) {
  const { COLORS, isDark } = useTheme();
  const translateX = useSharedValue(value ? 18 : 2);

  useEffect(() => {
    const target = value ? 18 : 2;
    if (reduceMotion) {
      translateX.value = target;
      return;
    }
    translateX.value = withSpring(target, MOTION_SPRING.snappy);
  }, [value, reduceMotion, translateX]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: value
            ? COLORS.primaryAccent
            : isDark
              ? COLORS.backgroundPrimary
              : COLORS.surfaceElevated,
          borderColor: value ? COLORS.primaryAccent : COLORS.border,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.thumb,
          {
            backgroundColor: value ? '#FFFFFF' : COLORS.textMuted,
          },
          thumbStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 44,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
});
