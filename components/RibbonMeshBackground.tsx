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
 * Hardware-accelerated, seamless Gaussian-feathered mesh gradient with fine film grain.
 * Animated layers are oversized (160% x 160%) and gradients fade to 0 well before edges
 * so GPU transforms never expose rectangular seams or blur boxes.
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
      { translateX: (driftA.value - 0.5) * 96 },
      { translateY: (driftB.value - 0.5) * 76 },
      { scale: 0.98 + driftA.value * 0.1 },
    ],
  }));

  const orb2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (0.5 - driftB.value) * 102 },
      { translateY: (driftA.value - 0.5) * 82 },
      { scale: 1.06 - driftB.value * 0.08 },
    ],
  }));

  const palette = isDark
    ? {
        baseTop: '#071039',
        baseMid: '#04092E',
        baseBot: '#010314',
        haloColor: '#F7F3FF',
        haloPeak: 0.16,
        lapisColor: '#083DA9',
        lapisPeak: 0.65,
        skyColor: '#19CFF0',
        skyPeak: 0.18,
        midnightColor: '#02006F',
        midnightPeak: 0.72,
        grainColor: '#FFFFFF',
        grainOpacity: '0.032',
      }
    : {
        baseTop: '#F7F3FF',
        baseMid: '#DCEEFF',
        baseBot: '#C4E2FF',
        haloColor: '#FFFFFF',
        haloPeak: 0.88,
        lapisColor: '#3B66F5',
        lapisPeak: 0.36,
        skyColor: '#5EB8FF',
        skyPeak: 0.46,
        midnightColor: '#4834F7',
        midnightPeak: 0.28,
        grainColor: '#071039',
        grainOpacity: '0.028',
      };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents="none">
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

      {/* Oversized Layer 1: Top-left Halo + Center Sky */}
      <Animated.View style={[styles.oversizedLayer, orb1Style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <RadialGradient id="haloBlob" cx="30%" cy="28%" r="34%">
              <Stop offset="0%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak)} />
              <Stop offset="28%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.62)} />
              <Stop offset="58%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.22)} />
              <Stop offset="82%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.05)} />
              <Stop offset="100%" stopColor={palette.haloColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="skyBlob" cx="52%" cy="54%" r="38%">
              <Stop offset="0%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak)} />
              <Stop offset="30%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak * 0.65)} />
              <Stop offset="60%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak * 0.25)} />
              <Stop offset="85%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak * 0.06)} />
              <Stop offset="100%" stopColor={palette.skyColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#haloBlob)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#skyBlob)" />
        </Svg>
      </Animated.View>

      {/* Oversized Layer 2: Upper-mid Lapis + Bottom-right Midnight/Indigo */}
      <Animated.View style={[styles.oversizedLayer, orb2Style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <RadialGradient id="lapisBlob" cx="46%" cy="32%" r="36%">
              <Stop offset="0%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak)} />
              <Stop offset="30%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.64)} />
              <Stop offset="60%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.24)} />
              <Stop offset="85%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.05)} />
              <Stop offset="100%" stopColor={palette.lapisColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="midnightBlob" cx="68%" cy="72%" r="38%">
              <Stop offset="0%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak)} />
              <Stop offset="30%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak * 0.64)} />
              <Stop offset="60%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak * 0.24)} />
              <Stop offset="85%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak * 0.05)} />
              <Stop offset="100%" stopColor={palette.midnightColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#lapisBlob)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#midnightBlob)" />
        </Svg>
      </Animated.View>

      {/* Static micro film-grain texture overlay */}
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
        <Rect x="0" y="0" width="100" height="100" fill="url(#filmGrain)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
  oversizedLayer: {
    position: 'absolute',
    top: '-30%',
    left: '-30%',
    width: '160%',
    height: '160%',
  },
});
