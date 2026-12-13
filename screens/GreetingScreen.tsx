import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  StatusBar,
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import { SENSITIVE_STORAGE_KEYS, getSensitiveItem } from '../utils/secureStorage';

export default function GreetingScreen({ navigation }: any) {
  const { COLORS, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [nickname, setNickname] = useState('Explorer');
  const [greeting, setGreeting] = useState('Welcome');
  const [reduceMotion, setReduceMotion] = useState(false);

  const screenSlideAnim = useRef(new Animated.Value(0)).current;
  const animGreeting = useRef(new Animated.Value(1)).current;
  const animMessage = useRef(new Animated.Value(1)).current;
  const animButton = useRef(new Animated.Value(1)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 18) setGreeting('Good afternoon');
    else setGreeting('Good evening');

    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const loadName = async () => {
      try {
        const savedName = await getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME);
        if (savedName && mounted) setNickname(savedName);
      } catch (error) {
        console.warn('Could not load nickname:', error);
      }
    };
    loadName();

    return () => {
      mounted = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) {
        screenSlideAnim.setValue(0);
        animGreeting.setValue(1);
        animMessage.setValue(1);
        animButton.setValue(1);
        return;
      }

      screenSlideAnim.setValue(width * 0.08);
      [animGreeting, animMessage, animButton].forEach((a) => a.setValue(0));

      Animated.parallel([
        Animated.spring(screenSlideAnim, {
          toValue: 0,
          friction: 9,
          tension: 60,
          useNativeDriver: true,
        }),
        Animated.stagger(110, [
          Animated.timing(animGreeting, { toValue: 1, duration: 280, useNativeDriver: true }),
          Animated.timing(animMessage, { toValue: 1, duration: 280, useNativeDriver: true }),
          Animated.timing(animButton, { toValue: 1, duration: 280, useNativeDriver: true }),
        ]),
      ]).start();

      return () => {
        screenSlideAnim.stopAnimation();
      };
    }, [reduceMotion, width, screenSlideAnim, animGreeting, animMessage, animButton])
  );

  const handlePressIn = () => {
    if (reduceMotion) return;
    Animated.spring(buttonScale, {
      toValue: 0.965,
      friction: 6.5,
      tension: 150,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    Animated.spring(buttonScale, {
      toValue: 1,
      friction: 5.5,
      tension: 130,
      useNativeDriver: true,
    }).start();
  };

  const handleContinue = () => {
    navigation.replace('CheckIn', { isInitial: true });
  };

  const getSlideStyle = (animValue: Animated.Value, translateYOffset = 18) => ({
    opacity: animValue,
    transform: [
      {
        translateY: animValue.interpolate({
          inputRange: [0, 1],
          outputRange: [translateYOffset, 0],
        }),
      },
    ],
  });

  const ctaGradient = isDark
    ? ([COLORS.accentElectricBlue, COLORS.accentElectricBlue] as const)
    : COLORS.breathingGradient;

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AmbientBackground />

      <Animated.View
        style={[
          styles.contentWrapper,
          {
            paddingTop: Math.max(insets.top + 24, 40),
            paddingBottom: Math.max(insets.bottom + 24, 36),
            transform: [{ translateX: screenSlideAnim }],
          },
        ]}
      >
        <View style={styles.textContainer}>
          <Animated.View style={getSlideStyle(animGreeting, 16)}>
            <View
              style={[
                styles.eyebrowPill,
                {
                  backgroundColor: COLORS.accentSoft,
                  borderColor: COLORS.accentSoftBorder,
                },
              ]}
            >
              <Text
                style={[styles.eyebrowText, { color: COLORS.primaryAccent }]}
                maxFontSizeMultiplier={1.2}
              >
                DAILY CHECK-IN
              </Text>
            </View>
            <Text
              style={[styles.greetingText, { color: COLORS.primaryAccent }]}
              maxFontSizeMultiplier={1.25}
            >
              {greeting},
            </Text>
            <Text
              style={[styles.nameText, { color: COLORS.textPrimary }]}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.25}
            >
              {nickname}.
            </Text>
          </Animated.View>

          <Animated.View style={getSlideStyle(animMessage, 20)}>
            <Text
              style={[styles.messageText, { color: COLORS.textSecondary }]}
              maxFontSizeMultiplier={1.3}
            >
              Let’s take a quiet moment to pause and reflect on how you’re feeling today.
            </Text>
          </Animated.View>
        </View>

        <Animated.View style={getSlideStyle(animButton, 24)}>
          <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
            <Pressable
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              onPress={handleContinue}
              accessibilityRole="button"
              accessibilityLabel="Begin Check-in"
              accessibilityHint="Starts your daily mood check-in"
            >
              <LinearGradient
                colors={ctaGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.continueBtn, styles.ctaShadow]}
              >
                <Text style={styles.continueBtnText} maxFontSizeMultiplier={1.2}>
                  BEGIN CHECK-IN
                </Text>
                <Feather name="arrow-right" size={19} color="#FFFFFF" style={styles.arrowIcon} />
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentWrapper: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg + 4,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    marginBottom: 18,
  },
  eyebrowText: {
    fontSize: 10,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
  },
  greetingText: {
    fontSize: 22,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 6,
  },
  nameText: {
    fontSize: 42,
    fontFamily: 'Manrope_800ExtraBold',
    lineHeight: 50,
    marginBottom: 20,
  },
  messageText: {
    fontSize: 17,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 26,
    maxWidth: 320,
  },
  ctaShadow: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 8,
  },
  continueBtn: {
    width: '100%',
    minHeight: 54,
    paddingVertical: 16,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnText: {
    fontSize: 14,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.3,
    color: '#FFFFFF',
  },
  arrowIcon: {
    position: 'absolute',
    right: 22,
  },
});