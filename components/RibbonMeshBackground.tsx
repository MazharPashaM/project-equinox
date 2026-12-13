import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  SharedValue,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useReducedMotion } from '../utils/motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const WAVE_AMP = (12 / 100) * 0.35 * 100; // 4.2 in 0..100 viewBox units
const BASE_ANGLE = 136;
const ANGLE_SWAY = 28;
const BASE_WAVE_CLOCK = 20.75;

/**
 * Builds a smooth curved ribbon stripe path in a 0..100 normalized viewBox.
 * Runs inside a Reanimated worklet with zero quantization (no Math.round).
 */
function buildRibbonBandPath(
  bandCenterU: number,
  bandHalfWidth: number,
  angleDeg: number,
  waveClock: number
): string {
  'worklet';
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const steps = 10;
  const topPoints: string[] = [];
  const bottomPoints: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const cross = -0.35 + (i / steps) * 1.7; // overshoot -35..135 so rotated edges never clip
    const v = cross * 100 - 50;
    const waveOffset =
      WAVE_AMP * Math.sin(cross * 2.4 * 2 * Math.PI + waveClock);

    const uTop = bandCenterU - bandHalfWidth - 50 + waveOffset;
    const uBot = bandCenterU + bandHalfWidth - 50 + waveOffset;

    const xTop = 50 + uTop * cosA - v * sinA;
    const yTop = 50 + uTop * sinA + v * cosA;
    const xBot = 50 + uBot * cosA - v * sinA;
    const yBot = 50 + uBot * sinA + v * cosA;

    topPoints.push(`${xTop.toFixed(2)} ${yTop.toFixed(2)}`);
    bottomPoints.unshift(`${xBot.toFixed(2)} ${yBot.toFixed(2)}`);
  }

  return `M ${topPoints[0]} L ${topPoints.slice(1).join(' L ')} L ${bottomPoints.join(' L ')} Z`;
}

interface AnimatedRibbonStripeProps {
  bandCenterU: number;
  bandHalfWidth: number;
  fill: string;
  opacity: number;
  clock: SharedValue<number>;
}

function AnimatedRibbonStripe({
  bandCenterU,
  bandHalfWidth,
  fill,
  opacity,
  clock,
}: AnimatedRibbonStripeProps) {
  const animatedProps = useAnimatedProps(() => {
    const ph = clock.value;
    const angle = BASE_ANGLE + Math.sin(ph * 0.6) * ANGLE_SWAY;
    const waveClock = BASE_WAVE_CLOCK + ph * 1.2;
    return {
      d: buildRibbonBandPath(bandCenterU, bandHalfWidth, angle, waveClock),
    };
  });

  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill={fill}
      fillOpacity={opacity}
    />
  );
}

export default function RibbonMeshBackground() {
  const { isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const clock = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      clock.value = 0;
      return;
    }
    clock.value = 0;
    clock.value = withRepeat(
      withTiming(120, {
        duration: 120000,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, [reduceMotion, clock]);

  const palette = isDark
    ? {
        baseStart: '#071039',
        baseMid: '#02006F',
        baseEnd: '#000000',
        halo: '#F7F3FF',
        haloOpacity: 0.16,
        lapis: '#083DA9',
        lapisOpacity: 0.72,
        midnight: '#02006F',
        midnightOpacity: 0.88,
        ink: '#000000',
        inkOpacity: 0.76,
        vignetteEdge: 'rgba(0, 0, 0, 0.24)',
      }
    : {
        baseStart: '#F7F3FF',
        baseMid: '#EDF4FF',
        baseEnd: '#DCEBFF',
        halo: '#F7F3FF',
        haloOpacity: 0.92,
        lapis: '#B7D4FF',
        lapisOpacity: 0.52,
        midnight: '#083DA9',
        midnightOpacity: 0.12,
        ink: '#02006F',
        inkOpacity: 0.06,
        vignetteEdge: 'rgba(0, 0, 0, 0.024)',
      };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <SvgLinearGradient id="ribbonBase" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={palette.baseStart} />
            <Stop offset="55%" stopColor={palette.baseMid} />
            <Stop offset="100%" stopColor={palette.baseEnd} />
          </SvgLinearGradient>
          <RadialGradient id="ribbonVignette" cx="50%" cy="50%" r="72%">
            <Stop offset="52%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="100%" stopColor="#000000" stopOpacity={isDark ? '0.24' : '0.024'} />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="100" height="100" fill="url(#ribbonBase)" />

        {/* Feathered Ribbon Field Stripes: Halo @ 5%, Lapis @ 33%, Midnight @ 57%, Ink @ 100% */}
        <AnimatedRibbonStripe
          bandCenterU={5}
          bandHalfWidth={18}
          fill={palette.halo}
          opacity={palette.haloOpacity}
          clock={clock}
        />
        <AnimatedRibbonStripe
          bandCenterU={33}
          bandHalfWidth={20}
          fill={palette.lapis}
          opacity={palette.lapisOpacity}
          clock={clock}
        />
        <AnimatedRibbonStripe
          bandCenterU={57}
          bandHalfWidth={22}
          fill={palette.midnight}
          opacity={palette.midnightOpacity}
          clock={clock}
        />
        <AnimatedRibbonStripe
          bandCenterU={92}
          bandHalfWidth={24}
          fill={palette.ink}
          opacity={palette.inkOpacity}
          clock={clock}
        />

        <Rect x="0" y="0" width="100" height="100" fill="url(#ribbonVignette)" />
      </Svg>
    </View>
  );
}
