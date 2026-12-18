import React, { useEffect, useState } from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

interface AnimatedCountUpProps {
  value: number;
  suffix?: string;
  style?: StyleProp<TextStyle>;
  reduceMotion?: boolean;
  maxFontSizeMultiplier?: number;
  durationMs?: number;
}

export default function AnimatedCountUp({
  value,
  suffix = '',
  style,
  reduceMotion = false,
  maxFontSizeMultiplier = 1.25,
  durationMs = 1250,
}: AnimatedCountUpProps) {
  const isFocused = useIsFocused();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (!isFocused) return;
    if (reduceMotion) {
      setDisplayValue(value);
      return;
    }

    const endVal = Math.max(0, Math.round(value));
    if (endVal === 0) {
      setDisplayValue(0);
      return;
    }

    setDisplayValue(0);
    const startTime = Date.now();
    let rafId: number;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quartic ease-out so final digits decelerate noticeably
      const eased = 1 - Math.pow(1 - t, 4);
      const current = Math.round(endVal * eased);
      setDisplayValue(current);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isFocused, value, reduceMotion, durationMs]);

  return (
    <Text style={style} maxFontSizeMultiplier={maxFontSizeMultiplier}>
      {displayValue}
      {suffix}
    </Text>
  );
}
