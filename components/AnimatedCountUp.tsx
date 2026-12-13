import React, { useEffect, useRef, useState } from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';
import { MOTION_DURATION } from '../utils/motion';

interface AnimatedCountUpProps {
  value: number;
  suffix?: string;
  style?: StyleProp<TextStyle>;
  reduceMotion?: boolean;
  maxFontSizeMultiplier?: number;
}

export default function AnimatedCountUp({
  value,
  suffix = '',
  style,
  reduceMotion = false,
  maxFontSizeMultiplier = 1.25,
}: AnimatedCountUpProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(0);

  useEffect(() => {
    if (reduceMotion) {
      prevValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startVal = prevValueRef.current;
    const endVal = value;
    if (startVal === endVal) {
      setDisplayValue(endVal);
      return;
    }

    const startTime = Date.now();
    const duration = MOTION_DURATION.calm;
    let rafId: number;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setDisplayValue(current);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevValueRef.current = endVal;
    };
  }, [value, reduceMotion]);

  return (
    <Text style={style} maxFontSizeMultiplier={maxFontSizeMultiplier}>
      {displayValue}
      {suffix}
    </Text>
  );
}
