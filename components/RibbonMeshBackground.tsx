import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useReducedMotion } from '../utils/motion';

/**
 * Hardware-accelerated, zero-jitter Gaussian-feathered mesh gradient with fine film grain.
 * Only GPU transforms (translateX/translateY/scale) are animated on a very slow 26s cycle,
 * keeping 60fps across mid-range Android devices.
 */
export default function RibbonMeshBackground() {
  const { isDark } = useTheme();
  const reduceMotion = useReducedMotion();

  const driftA = useSharedValue(0);
  const driftB = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      driftA.value = 0;
      driftB.value = 0;
      return;
    }

    driftA.value = withRepeat(
      withTiming(1, {
        duration: 8500,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );

    driftB.value = withRepeat(
      withTiming(1, {
        duration: 11000,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );
  }, [reduceMotion, driftA, driftB]);

  const orb1Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (driftA.value - 0.5) * 110 },
      { translateY: (driftB.value - 0.5) * 84 },
      { scale: 0.96 + driftA.value * 0.14 },
    ],
  }));

  const orb2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (0.5 - driftB.value) * 116 },
      { translateY: (driftA.value - 0.5) * 90 },
      { scale: 1.08 - driftB.value * 0.12 },
    ],
  }));

  const palette = isDark
    ? {
        baseTop: '#071039',
        baseMid: '#04092E',
        baseBot: '#010314',
        haloColor: '#F7F3FF',
        haloOpacity: '0.18',
        lapisColor: '#083DA9',
        lapisOpacity: '0.68',
        skyColor: '#19CFF0',
        skyOpacity: '0.16',
        midnightColor: '#02006F',
        midnightOpacity: '0.78',
        grainColor: '#FFFFFF',
        grainOpacity: '0.035',
      }
    : {
        baseTop: '#F7F3FF',
        baseMid: '#D8ECFF',
        baseBot: '#BFDFFF',
        haloColor: '#FFFFFF',
        haloOpacity: '0.92',
        lapisColor: '#3B66F5',
        lapisOpacity: '0.42',
        skyColor: '#5EB8FF',
        skyOpacity: '0.52',
        midnightColor: '#4834F7',
        midnightOpacity: '0.32',
        grainColor: '#071039',
        grainOpacity: '0.032',
      };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Static base backdrop */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <SvgLinearGradient id="meshBase" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={palette.baseTop} />
            <Stop offset="52%" stopColor={palette.baseMid} />
            <Stop offset="100%" stopColor={palette.baseBot} />
          </SvgLinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#meshBase)" />
      </Svg>

      {/* Layer 1: Top-left Halo + Center Sky Gaussian blobs (slow GPU drift) */}
      <Animated.View style={[StyleSheet.absoluteFill, orb1Style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Defs>
            <RadialGradient id="haloBlob" cx="12%" cy="10%" r="48%">
              <Stop offset="0%" stopColor={palette.haloColor} stopOpacity={palette.haloOpacity} />
              <Stop offset="45%" stopColor={palette.haloColor} stopOpacity={isDark ? '0.06' : '0.42'} />
              <Stop offset="100%" stopColor={palette.haloColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="skyBlob" cx="54%" cy="56%" r="55%">
              <Stop offset="0%" stopColor={palette.skyColor} stopOpacity={palette.skyOpacity} />
              <Stop offset="55%" stopColor={palette.skyColor} stopOpacity={isDark ? '0.05' : '0.22'} />
              <Stop offset="100%" stopColor={palette.skyColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#haloBlob)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#skyBlob)" />
        </Svg>
      </Animated.View>

      {/* Layer 2: Upper-mid Lapis + Bottom-right Midnight/Indigo Gaussian blobs */}
      <Animated.View style={[StyleSheet.absoluteFill, orb2Style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Defs>
            <RadialGradient id="lapisBlob" cx="42%" cy="22%" r="46%">
              <Stop offset="0%" stopColor={palette.lapisColor} stopOpacity={palette.lapisOpacity} />
              <Stop offset="50%" stopColor={palette.lapisColor} stopOpacity={isDark ? '0.28' : '0.18'} />
              <Stop offset="100%" stopColor={palette.lapisColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="midnightBlob" cx="84%" cy="88%" r="52%">
              <Stop offset="0%" stopColor={palette.midnightColor} stopOpacity={palette.midnightOpacity} />
              <Stop offset="55%" stopColor={palette.midnightColor} stopOpacity={isDark ? '0.30' : '0.12'} />
              <Stop offset="100%" stopColor={palette.midnightColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#lapisBlob)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#midnightBlob)" />
        </Svg>
      </Animated.View>

      {/* Static micro film-grain texture overlay (rendered once, zero frame cost) */}
      <Svg
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <Pattern
            id="filmGrain"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <Rect x="1" y="2" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="5" y="1" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="9" y="4" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="13" y="2" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="3" y="7" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="7" y="9" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="11" y="6" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="15" y="8" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="2" y="12" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="6" y="14" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="10" y="11" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
            <Rect x="14" y="15" width="1" height="1" fill={palette.grainColor} fillOpacity={palette.grainOpacity} />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#filmGrain)" />
      </Svg>
    </View>
  );
}
