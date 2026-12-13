import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  Animated,
  Easing,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';

interface AnimatedSplashScreenProps {
  isReady: boolean;
  onFinish: () => void;
}

export default function AnimatedSplashScreen({
  isReady,
  onFinish,
}: AnimatedSplashScreenProps) {
  const [introDone, setIntroDone] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const hasHiddenNativeRef = useRef(false);
  const hasExitedRef = useRef(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  // Start visible at 1 so there is never an empty dark screen on first frame
  const logoScale = useRef(new Animated.Value(0.94)).current;
  const haloScale = useRef(new Animated.Value(0.85)).current;
  const haloOpacity = useRef(new Animated.Value(0.35)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(10)).current;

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
          logoScale.setValue(1);
          haloOpacity.setValue(0);
          textOpacity.setValue(1);
          textTranslateY.setValue(0);
          timer = setTimeout(() => {
            if (mounted) setIntroDone(true);
          }, 220);
          return;
        }

        Animated.sequence([
          Animated.parallel([
            Animated.spring(logoScale, {
              toValue: 1,
              friction: 6.5,
              tension: 75,
              useNativeDriver: true,
            }),
            Animated.parallel([
              Animated.timing(haloScale, {
                toValue: 1.55,
                duration: 680,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(haloOpacity, {
                toValue: 0,
                duration: 680,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
              }),
            ]),
          ]),
          Animated.delay(180),
        ]).start(() => {
          if (mounted) setIntroDone(true);
        });
      })
      .catch(() => {
        if (mounted) setIntroDone(true);
      });

    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [logoScale, haloOpacity, haloScale, textOpacity, textTranslateY]);

  // Reveal brand text only after fonts & app are ready so Manrope renders cleanly
  useEffect(() => {
    if (!isReady || reduceMotion) return;
    Animated.parallel([
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textTranslateY, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [isReady, reduceMotion, textOpacity, textTranslateY]);

  useEffect(() => {
    if (!isReady || !introDone || hasExitedRef.current) return;
    hasExitedRef.current = true;
    setIsExiting(true);

    if (reduceMotion) {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => onFinish());
      return;
    }

    const exitTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 300,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(containerScale, {
          toValue: 1.04,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => onFinish());
    }, 220);

    return () => clearTimeout(exitTimer);
  }, [isReady, introDone, reduceMotion, containerOpacity, containerScale, onFinish]);

  return (
    <Animated.View
      onLayout={handleLayout}
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
      accessible
      accessibilityLabel="Loading Equinox"
    >
      <LinearGradient colors={['#071039', '#0A1C38']} style={styles.gradient}>
        <View style={styles.logoStage}>
          {/* Concentric breathing halo centered strictly behind the logo */}
          <Animated.View
            style={[
              styles.halo,
              {
                opacity: haloOpacity,
                transform: [{ scale: haloScale }],
              },
            ]}
          />

          <Animated.View
            style={[
              styles.logoWrap,
              {
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Image
              source={require('../assets/Equinox Logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Equinox logo"
            />
          </Animated.View>

          {/* Positioned below the centered logoStage so the logo stays dead-center */}
          <Animated.View
            style={[
              styles.textWrap,
              {
                opacity: textOpacity,
                transform: [{ translateY: textTranslateY }],
              },
            ]}
          >
            <Text style={styles.brandTitle}>Equinox</Text>
            <Text style={styles.brandTagline}>Reflect · Breathe · Grow</Text>
          </Animated.View>
        </View>
      </LinearGradient>
    </Animated.View>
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
  halo: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1.5,
    borderColor: 'rgba(25, 207, 240, 0.55)',
    backgroundColor: 'rgba(25, 207, 240, 0.12)',
  },
  logoWrap: {
    width: 124,
    height: 124,
    borderRadius: 28,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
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
