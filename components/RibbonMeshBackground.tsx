import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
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
        duration: 13500,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );

    driftB.value = withRepeat(
      withTiming(1, {
        duration: 17000,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );
  }, [reduceMotion, driftA, driftB]);

  const orb1Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (driftA.value - 0.5) * 68 },
      { translateY: (driftB.value - 0.5) * 52 },
      { rotate: `${(driftA.value - 0.5) * 9}deg` },
      { scale: 0.99 + driftA.value * 0.06 },
    ],
  }));

  const orb2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (0.5 - driftB.value) * 74 },
      { translateY: (driftA.value - 0.5) * 58 },
      { rotate: `${(0.5 - driftB.value) * 8}deg` },
      { scale: 1.05 - driftB.value * 0.06 },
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
      }
    : {
        baseTop: '#F8FAFF',
        baseMid: '#EEF3FB',
        baseBot: '#E6EEF9',
        haloColor: '#FFF9F0',
        haloPeak: 0.72,
        lapisColor: '#3B66F5',
        lapisPeak: 0.1,
        skyColor: '#5EB8FF',
        skyPeak: 0.14,
        midnightColor: '#4834F7',
        midnightPeak: 0.08,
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

      {/* Oversized Layer 1: Diagonal Halo Wave Lobes + Sky Crest */}
      <Animated.View style={[styles.oversizedLayer, orb1Style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <RadialGradient id="haloBlob" cx="26%" cy="22%" r="32%">
              <Stop offset="0%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak)} />
              <Stop offset="28%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.62)} />
              <Stop offset="58%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.22)} />
              <Stop offset="82%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.05)} />
              <Stop offset="100%" stopColor={palette.haloColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="haloWave2" cx="46%" cy="30%" r="28%">
              <Stop offset="0%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.72)} />
              <Stop offset="35%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.36)} />
              <Stop offset="70%" stopColor={palette.haloColor} stopOpacity={String(palette.haloPeak * 0.1)} />
              <Stop offset="100%" stopColor={palette.haloColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="skyBlob" cx="44%" cy="56%" r="36%">
              <Stop offset="0%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak)} />
              <Stop offset="30%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak * 0.65)} />
              <Stop offset="60%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak * 0.25)} />
              <Stop offset="85%" stopColor={palette.skyColor} stopOpacity={String(palette.skyPeak * 0.06)} />
              <Stop offset="100%" stopColor={palette.skyColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#haloBlob)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#haloWave2)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#skyBlob)" />
        </Svg>
      </Animated.View>

      {/* Oversized Layer 2: Diagonal Lapis Wave + Bottom-right Midnight */}
      <Animated.View style={[styles.oversizedLayer, orb2Style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <RadialGradient id="lapisBlob" cx="56%" cy="38%" r="34%">
              <Stop offset="0%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak)} />
              <Stop offset="30%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.64)} />
              <Stop offset="60%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.24)} />
              <Stop offset="85%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.05)} />
              <Stop offset="100%" stopColor={palette.lapisColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="lapisWave2" cx="34%" cy="62%" r="32%">
              <Stop offset="0%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.78)} />
              <Stop offset="35%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.38)} />
              <Stop offset="70%" stopColor={palette.lapisColor} stopOpacity={String(palette.lapisPeak * 0.1)} />
              <Stop offset="100%" stopColor={palette.lapisColor} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="midnightBlob" cx="72%" cy="74%" r="40%">
              <Stop offset="0%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak)} />
              <Stop offset="30%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak * 0.64)} />
              <Stop offset="60%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak * 0.24)} />
              <Stop offset="85%" stopColor={palette.midnightColor} stopOpacity={String(palette.midnightPeak * 0.05)} />
              <Stop offset="100%" stopColor={palette.midnightColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#lapisBlob)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#lapisWave2)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#midnightBlob)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
  oversizedLayer: {
    position: 'absolute',
    top: '-40%',
    left: '-40%',
    width: '180%',
    height: '180%',
  },
});
