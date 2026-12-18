import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import Svg, { Path } from 'react-native-svg';
import Reanimated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

interface AnimatedSplashScreenProps {
  isReady: boolean;
  onFinish: () => void;
}

// Bezier arc lengths (approximate) for smooth strokeDashoffset drawing & tail retraction
const TRAIL_1_LEN = 260;
const TRAIL_2_LEN = 240;
const TRAIL_3_LEN = 220;

export default function AnimatedSplashScreen({
  isReady,
  onFinish,
}: AnimatedSplashScreenProps) {
  const [introDone, setIntroDone] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const hasHiddenNativeRef = useRef(false);
  const hasExitedRef = useRef(false);

  // Container exit
  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);

  // Stage 1: Sparkles
  const sparkleOpacity = useSharedValue(0);
  const sparkleScale = useSharedValue(0.4);

  // Stage 2 & 3: Orbital sweeping trails (draw in 0->1, retract tail 0->1)
  const trailDraw = useSharedValue(0);
  const trailRetract = useSharedValue(0);

  // Stage 4: Layered Equinox capsule -> horizon glow -> logo reveal
  const capsuleOpacity = useSharedValue(0);
  const capsuleScaleX = useSharedValue(0.45);
  const capsuleScaleY = useSharedValue(0.45);
  const horizonGlowOpacity = useSharedValue(0);
  const horizonGlowScaleX = useSharedValue(0.5);

  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.82);
  const ambientGlowOpacity = useSharedValue(0);
  const ambientGlowScale = useSharedValue(0.7);
  const haloScale = useSharedValue(0.75);
  const haloOpacity = useSharedValue(0);

  // Stage 5: Brand typography
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(12);

  const handleLayout = () => {
    if (hasHiddenNativeRef.current) return;
    hasHiddenNativeRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  };

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!mounted) return;
        setReduceMotion(reduced);

        if (reduced) {
          logoOpacity.value = 1;
          logoScale.value = 1;
          ambientGlowOpacity.value = 0.2;
          ambientGlowScale.value = 1;
          textOpacity.value = 1;
          textTranslateY.value = 0;
          timer = setTimeout(() => {
            if (mounted) setIntroDone(true);
          }, 220);
          return;
        }

        // 1. Sparkle ignition (0 - 340ms)
        sparkleOpacity.value = withSequence(
          withTiming(0.95, { duration: 150, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) })
        );
        sparkleScale.value = withTiming(1.15, {
          duration: 350,
          easing: Easing.out(Easing.cubic),
        });

        // 2 & 3. Luminous orbital trails sweep inward & retract smoothly (60 - 720ms)
        trailDraw.value = withDelay(
          60,
          withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) })
        );
        trailRetract.value = withDelay(
          260,
          withTiming(1, { duration: 460, easing: Easing.inOut(Easing.cubic) })
        );

        // 4. Capsule & horizon glow bridge into earlier logo reveal (420 - 820ms)
        capsuleOpacity.value = withDelay(
          380,
          withSequence(
            withTiming(0.95, { duration: 140, easing: Easing.out(Easing.cubic) }),
            withTiming(0, { duration: 180, easing: Easing.inOut(Easing.cubic) })
          )
        );
        capsuleScaleX.value = withDelay(
          380,
          withSequence(
            withSpring(1.04, { damping: 16, stiffness: 220 }),
            withTiming(1.24, { duration: 180, easing: Easing.out(Easing.cubic) })
          )
        );
        capsuleScaleY.value = withDelay(
          380,
          withSequence(
            withSpring(1, { damping: 16, stiffness: 220 }),
            withTiming(0.18, { duration: 180, easing: Easing.inOut(Easing.cubic) })
          )
        );

        horizonGlowOpacity.value = withDelay(
          460,
          withSequence(
            withTiming(0.9, { duration: 160, easing: Easing.out(Easing.cubic) }),
            withTiming(0, { duration: 360, easing: Easing.out(Easing.cubic) })
          )
        );
        horizonGlowScaleX.value = withDelay(
          460,
          withTiming(1.45, { duration: 480, easing: Easing.out(Easing.cubic) })
        );

        // Soft ambient lighting blooms behind the logo
        ambientGlowOpacity.value = withDelay(
          440,
          withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })
        );
        ambientGlowScale.value = withDelay(
          440,
          withTiming(1.05, { duration: 640, easing: Easing.out(Easing.cubic) })
        );

        // Reveal logo much earlier (~480ms) as trails converge
        logoOpacity.value = withDelay(
          480,
          withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) })
        );
        logoScale.value = withDelay(
          480,
          withSpring(1, { damping: 16, stiffness: 180, mass: 0.88 })
        );

        haloOpacity.value = withDelay(
          500,
          withSequence(
            withTiming(0.5, { duration: 180, easing: Easing.out(Easing.cubic) }),
            withTiming(0, { duration: 680, easing: Easing.out(Easing.quad) })
          )
        );
        haloScale.value = withDelay(
          500,
          withTiming(1.65, { duration: 780, easing: Easing.out(Easing.cubic) })
        );

        timer = setTimeout(() => {
          if (mounted) setIntroDone(true);
        }, 1280);
      })
      .catch(() => {
        if (mounted) setIntroDone(true);
      });

    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [
    sparkleOpacity,
    sparkleScale,
    trailDraw,
    trailRetract,
    capsuleOpacity,
    capsuleScaleX,
    capsuleScaleY,
    horizonGlowOpacity,
    horizonGlowScaleX,
    logoOpacity,
    logoScale,
    ambientGlowOpacity,
    ambientGlowScale,
    haloOpacity,
    haloScale,
    textOpacity,
    textTranslateY,
  ]);

  // Reveal brand text right after logo blooms
  useEffect(() => {
    if (!isReady || reduceMotion) return;
    const delayMs = introDone ? 0 : 580;
    textOpacity.value = withDelay(
      delayMs,
      withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) })
    );
    textTranslateY.value = withDelay(
      delayMs,
      withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) })
    );
  }, [isReady, introDone, reduceMotion, textOpacity, textTranslateY]);

  useEffect(() => {
    if (!isReady || !introDone || hasExitedRef.current) return;
    hasExitedRef.current = true;
    setIsExiting(true);

    if (reduceMotion) {
      containerOpacity.value = withTiming(
        0,
        { duration: 200 },
        (finished) => {
          if (finished) runOnJS(onFinish)();
        }
      );
      return;
    }

    const exitTimer = setTimeout(() => {
      ambientGlowOpacity.value = withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
      containerOpacity.value = withTiming(
        0,
        { duration: 420, easing: Easing.inOut(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(onFinish)();
        }
      );
      containerScale.value = withTiming(1.03, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      });
    }, 320);

    return () => clearTimeout(exitTimer);
  }, [isReady, introDone, reduceMotion, ambientGlowOpacity, containerOpacity, containerScale, onFinish]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const sparkleStyle = useAnimatedStyle(() => ({
    opacity: sparkleOpacity.value,
    transform: [{ scale: sparkleScale.value }],
  }));

  const trail1Props = useAnimatedProps(() => {
    const visibleLen = TRAIL_1_LEN * Math.max(0, trailDraw.value - trailRetract.value);
    const fade = Math.min(1, trailDraw.value * 4) * Math.max(0, (1 - trailRetract.value) * 3.5);
    return {
      strokeDasharray: `${Math.max(0.1, visibleLen)} ${TRAIL_1_LEN}`,
      strokeDashoffset: -TRAIL_1_LEN * trailRetract.value,
      opacity: Math.min(1, fade),
    };
  });

  const trail1GlowProps = useAnimatedProps(() => {
    const visibleLen = TRAIL_1_LEN * Math.max(0, trailDraw.value - trailRetract.value);
    const fade = Math.min(1, trailDraw.value * 4) * Math.max(0, (1 - trailRetract.value) * 3.5);
    return {
      strokeDasharray: `${Math.max(0.1, visibleLen)} ${TRAIL_1_LEN}`,
      strokeDashoffset: -TRAIL_1_LEN * trailRetract.value,
      opacity: Math.min(1, fade) * 0.24,
    };
  });

  const trail2Props = useAnimatedProps(() => {
    const visibleLen = TRAIL_2_LEN * Math.max(0, trailDraw.value - trailRetract.value);
    const fade = Math.min(1, trailDraw.value * 4) * Math.max(0, (1 - trailRetract.value) * 3.5);
    return {
      strokeDasharray: `${Math.max(0.1, visibleLen)} ${TRAIL_2_LEN}`,
      strokeDashoffset: -TRAIL_2_LEN * trailRetract.value,
      opacity: Math.min(1, fade),
    };
  });

  const trail2GlowProps = useAnimatedProps(() => {
    const visibleLen = TRAIL_2_LEN * Math.max(0, trailDraw.value - trailRetract.value);
    const fade = Math.min(1, trailDraw.value * 4) * Math.max(0, (1 - trailRetract.value) * 3.5);
    return {
      strokeDasharray: `${Math.max(0.1, visibleLen)} ${TRAIL_2_LEN}`,
      strokeDashoffset: -TRAIL_2_LEN * trailRetract.value,
      opacity: Math.min(1, fade) * 0.24,
    };
  });

  const trail3Props = useAnimatedProps(() => {
    const visibleLen = TRAIL_3_LEN * Math.max(0, trailDraw.value - trailRetract.value);
    const fade = Math.min(1, trailDraw.value * 4) * Math.max(0, (1 - trailRetract.value) * 3.5);
    return {
      strokeDasharray: `${Math.max(0.1, visibleLen)} ${TRAIL_3_LEN}`,
      strokeDashoffset: -TRAIL_3_LEN * trailRetract.value,
      opacity: Math.min(1, fade),
    };
  });

  const trail3GlowProps = useAnimatedProps(() => {
    const visibleLen = TRAIL_3_LEN * Math.max(0, trailDraw.value - trailRetract.value);
    const fade = Math.min(1, trailDraw.value * 4) * Math.max(0, (1 - trailRetract.value) * 3.5);
    return {
      strokeDasharray: `${Math.max(0.1, visibleLen)} ${TRAIL_3_LEN}`,
      strokeDashoffset: -TRAIL_3_LEN * trailRetract.value,
      opacity: Math.min(1, fade) * 0.24,
    };
  });

  const ambientGlowStyle = useAnimatedStyle(() => ({
    opacity: ambientGlowOpacity.value,
    transform: [{ scale: ambientGlowScale.value }],
  }));

  const capsuleStyle = useAnimatedStyle(() => ({
    opacity: capsuleOpacity.value,
    transform: [
      { scaleX: capsuleScaleX.value },
      { scaleY: capsuleScaleY.value },
    ],
  }));

  const horizonGlowStyle = useAnimatedStyle(() => ({
    opacity: horizonGlowOpacity.value,
    transform: [{ scaleX: horizonGlowScaleX.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
    transform: [{ scale: haloScale.value }],
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  return (
    <Reanimated.View
      onLayout={handleLayout}
      pointerEvents={isExiting ? 'none' : 'auto'}
      needsOffscreenAlphaCompositing
      renderToHardwareTextureAndroid
      style={[styles.overlay, containerStyle]}
      accessible
      accessibilityLabel="Loading Equinox"
    >
      <LinearGradient colors={['#071039', '#0A1C38']} style={styles.gradient}>
        <View style={styles.logoStage}>
          {/* Soft ambient dual-tone lighting behind the logo */}
          <Reanimated.View pointerEvents="none" style={[styles.ambientGlowWrap, ambientGlowStyle]}>
            <View style={styles.ambientGlowCyan} />
            <View style={styles.ambientGlowAmber} />
          </Reanimated.View>

          {/* Stage 1: Subtle sparkle ignition */}
          <Reanimated.View pointerEvents="none" style={[styles.svgStage, sparkleStyle]}>
            <Svg width={240} height={240} viewBox="0 0 240 240">
              <Path
                d="M 52 158 L 55 166 L 63 169 L 55 172 L 52 180 L 49 172 L 41 169 L 49 166 Z"
                fill="#FFFFFF"
                opacity={0.85}
              />
              <Path
                d="M 188 182 L 190 187 L 195 189 L 190 191 L 188 196 L 186 191 L 181 189 L 186 187 Z"
                fill="#19CFF0"
                opacity={0.85}
              />
            </Svg>
          </Reanimated.View>

          {/* Stage 2 & 3: Orbital sweeping trails with soft glow strokes */}
          <View pointerEvents="none" style={styles.svgStage}>
            <Svg width={240} height={240} viewBox="0 0 240 240">
              <AnimatedPath
                d="M 32 168 C 40 94, 114 48, 168 92 C 192 112, 160 124, 120 120"
                fill="none"
                stroke="#19CFF0"
                strokeWidth={9}
                strokeLinecap="round"
                animatedProps={trail1GlowProps}
              />
              <AnimatedPath
                d="M 32 168 C 40 94, 114 48, 168 92 C 192 112, 160 124, 120 120"
                fill="none"
                stroke="#19CFF0"
                strokeWidth={3.5}
                strokeLinecap="round"
                animatedProps={trail1Props}
              />
              <AnimatedPath
                d="M 206 76 C 196 154, 124 190, 76 146 C 54 126, 84 116, 120 120"
                fill="none"
                stroke="#FCA311"
                strokeWidth={9}
                strokeLinecap="round"
                animatedProps={trail2GlowProps}
              />
              <AnimatedPath
                d="M 206 76 C 196 154, 124 190, 76 146 C 54 126, 84 116, 120 120"
                fill="none"
                stroke="#FCA311"
                strokeWidth={3.5}
                strokeLinecap="round"
                animatedProps={trail2Props}
              />
              <AnimatedPath
                d="M 92 42 C 148 34, 198 76, 182 128 C 172 156, 146 124, 120 120"
                fill="none"
                stroke="#087EF5"
                strokeWidth={8}
                strokeLinecap="round"
                animatedProps={trail3GlowProps}
              />
              <AnimatedPath
                d="M 92 42 C 148 34, 198 76, 182 128 C 172 156, 146 124, 120 120"
                fill="none"
                stroke="#087EF5"
                strokeWidth={3}
                strokeLinecap="round"
                animatedProps={trail3Props}
              />
            </Svg>
          </View>

          {/* Stage 4: Layered Equinox capsule & horizon glow */}
          <Reanimated.View pointerEvents="none" style={[styles.capsuleWrap, capsuleStyle]}>
            <View style={[styles.capsuleBand, { backgroundColor: '#087EF5', height: 10 }]} />
            <View style={[styles.capsuleBand, { backgroundColor: '#19CFF0', height: 10 }]} />
            <View style={[styles.capsuleBand, { backgroundColor: '#FCA311', height: 18 }]} />
          </Reanimated.View>

          <Reanimated.View pointerEvents="none" style={[styles.horizonGlow, horizonGlowStyle]} />

          {/* Concentric breathing halo centered strictly behind the logo */}
          <Reanimated.View style={[styles.halo, haloStyle]} />

          <Reanimated.View style={[styles.logoWrap, logoStyle]}>
            <Image
              source={require('../assets/Equinox Logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Equinox logo"
            />
          </Reanimated.View>

          {/* Stage 5: Brand typography */}
          <Reanimated.View style={[styles.textWrap, textStyle]}>
            <Text style={styles.brandTitle}>Equinox</Text>
            <Text style={styles.brandTagline}>Reflect · Breathe · Grow</Text>
          </Reanimated.View>
        </View>
      </LinearGradient>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoStage: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgStage: {
    position: 'absolute',
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleWrap: {
    position: 'absolute',
    width: 82,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'center',
    backgroundColor: '#FCA311',
  },
  capsuleBand: {
    width: '100%',
  },
  horizonGlow: {
    position: 'absolute',
    width: 120,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FCA311',
  },
  halo: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1.5,
    borderColor: 'rgba(25, 207, 240, 0.55)',
    backgroundColor: 'rgba(25, 207, 240, 0.12)',
  },
  ambientGlowWrap: {
    position: 'absolute',
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientGlowCyan: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: 'rgba(25, 207, 240, 0.14)',
    transform: [{ translateX: 16 }, { translateY: -8 }],
  },
  ambientGlowAmber: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: 'rgba(252, 163, 17, 0.12)',
    transform: [{ translateX: -16 }, { translateY: 10 }],
  },
  logoWrap: {
    width: 124,
    height: 124,
    borderRadius: 28,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#19CFF0',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.34,
    shadowRadius: 22,
  },
  logo: {
    width: 124,
    height: 124,
  },
  textWrap: {
    position: 'absolute',
    top: 156,
    width: 260,
    alignItems: 'center',
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.8,
  },
  brandTagline: {
    color: '#A9B9D1',
    fontSize: 13.5,
    fontFamily: 'Manrope_500Medium',
    letterSpacing: 1.4,
    marginTop: 6,
  },
});
