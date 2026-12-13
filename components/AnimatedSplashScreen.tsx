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
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.9)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(12)).current;

  const handleLayout = () => {
    if (hasHiddenNativeRef.current) return;
    hasHiddenNativeRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  };

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!mounted) return;
        setReduceMotion(reduced);

        if (reduced) {
          logoScale.setValue(1);
          logoOpacity.setValue(1);
          textOpacity.setValue(1);
          textTranslateY.setValue(0);
          const timer = setTimeout(() => {
            if (mounted) setIntroDone(true);
          }, 250);
          return () => clearTimeout(timer);
        }

        Animated.sequence([
          Animated.parallel([
            Animated.timing(logoOpacity, {
              toValue: 1,
              duration: 320,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.spring(logoScale, {
              toValue: 1,
              friction: 6.5,
              tension: 75,
              useNativeDriver: true,
            }),
            Animated.sequence([
              Animated.timing(haloOpacity, {
                toValue: 0.48,
                duration: 240,
                useNativeDriver: true,
              }),
              Animated.parallel([
                Animated.timing(haloScale, {
                  toValue: 1.48,
                  duration: 620,
                  easing: Easing.out(Easing.cubic),
                  useNativeDriver: true,
                }),
                Animated.timing(haloOpacity, {
                  toValue: 0,
                  duration: 620,
                  easing: Easing.out(Easing.quad),
                  useNativeDriver: true,
                }),
              ]),
            ]),
          ]),
          Animated.parallel([
            Animated.timing(textOpacity, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(textTranslateY, {
              toValue: 0,
              duration: 320,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
          Animated.delay(240),
        ]).start(() => {
          if (mounted) setIntroDone(true);
        });
      })
      .catch(() => {
        if (mounted) setIntroDone(true);
      });

    return () => {
      mounted = false;
    };
  }, [
    logoOpacity,
    logoScale,
    haloOpacity,
    haloScale,
    textOpacity,
    textTranslateY,
  ]);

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

    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 320,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.04,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => onFinish());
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
      <LinearGradient
        colors={['#071039', '#0A1C38']}
        style={styles.gradient}
      >
        <View style={styles.center}>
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
                opacity: logoOpacity,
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
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 2,
    borderColor: '#19CFF0',
    backgroundColor: 'rgba(25, 207, 240, 0.14)',
  },
  logoWrap: {
    width: 128,
    height: 128,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#19CFF0',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 10,
  },
  logo: {
    width: 124,
    height: 124,
    borderRadius: 26,
  },
  textWrap: {
    alignItems: 'center',
    marginTop: 22,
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
