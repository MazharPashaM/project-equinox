import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Image,
  ScrollView,
  StatusBar,
  AccessibilityInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { SPACING, RADIUS, useTheme, AmbientBackground } from '../theme';
import SpringModal from '../components/SpringModal';
import { SENSITIVE_STORAGE_KEYS, setSensitiveItem } from '../utils/secureStorage';
import {
  getPrivacyConsent,
  setOnboardingCompleted,
  setPrivacyConsent,
} from '../utils/privacyConsent';

export default function OnboardingScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [nickname, setNickname] = useState('');
  const [telemetryOptIn, setTelemetryOptIn] = useState(false);
  const [toast, setToast] = useState({ visible: false, title: '', message: '' });
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const fadeLogo = useRef(new Animated.Value(0)).current;
  const fadeTitle = useRef(new Animated.Value(0)).current;
  const fadeInput = useRef(new Animated.Value(0)).current;
  const fadeBtn = useRef(new Animated.Value(0)).current;
  const slideLogo = useRef(new Animated.Value(20)).current;
  const slideTitle = useRef(new Animated.Value(16)).current;
  const btnScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (!mounted) return;
        if (reduceMotion) {
          fadeLogo.setValue(1);
          fadeTitle.setValue(1);
          fadeInput.setValue(1);
          fadeBtn.setValue(1);
          slideLogo.setValue(0);
          slideTitle.setValue(0);
          return;
        }

        Animated.sequence([
          Animated.delay(100),
          Animated.parallel([
            Animated.timing(fadeLogo, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.spring(slideLogo, { toValue: 0, friction: 8, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(fadeTitle, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(slideTitle, { toValue: 0, duration: 400, useNativeDriver: true }),
          ]),
          Animated.timing(fadeInput, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(fadeBtn, { toValue: 1, duration: 300, useNativeDriver: true }),
        ]).start();
      })
      .catch(() => {
        fadeLogo.setValue(1);
        fadeTitle.setValue(1);
        fadeInput.setValue(1);
        fadeBtn.setValue(1);
        slideLogo.setValue(0);
        slideTitle.setValue(0);
      });

    return () => {
      mounted = false;
    };
  }, [fadeLogo, fadeTitle, fadeInput, fadeBtn, slideLogo, slideTitle]);

  const handleBtnPressIn = () => {
    Animated.spring(btnScale, {
      toValue: 0.965,
      friction: 6.5,
      tension: 150,
      useNativeDriver: true,
    }).start();
  };

  const handleBtnPressOut = () => {
    Animated.spring(btnScale, {
      toValue: 1,
      friction: 5.5,
      tension: 130,
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    getPrivacyConsent()
      .then((c) => setTelemetryOptIn(c.telemetryConsent))
      .catch(() => {});
  }, []);

  const handleContinue = async () => {
    const trimmedName = nickname.trim();
    if (!trimmedName) {
      setToast({
        visible: true,
        title: 'Nickname Required',
        message: 'Enter any nickname you prefer so Equinox stays personal and anonymous.',
      });
      return;
    }

    try {
      await setSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME, trimmedName);
      await setPrivacyConsent({ telemetryConsent: telemetryOptIn });
      await setOnboardingCompleted(true);
      navigation.replace('CheckIn', { isInitial: true });
    } catch (error) {
      console.error('Failed to save nickname:', error);
      setToast({
        visible: true,
        title: 'Storage Error',
        message: 'Could not save your nickname locally. Please try again.',
      });
    }
  };

  const ctaGradient = isDark
    ? ([COLORS.accentElectricBlue, COLORS.accentElectricBlue] as const)
    : COLORS.breathingGradient;

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AmbientBackground />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 28, 44),
              paddingBottom: Math.max(insets.bottom + 24, 32),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.logoContainer,
              { opacity: fadeLogo, transform: [{ translateY: slideLogo }] },
            ]}
          >
            <View style={[styles.logoShadowWrap, !isDark && styles.logoShadowLight]}>
              <Image
                source={require('../assets/Equinox Logo.png')}
                style={styles.logoImage}
                resizeMode="contain"
                accessibilityLabel="Equinox logo"
              />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.formContainer,
              { opacity: fadeTitle, transform: [{ translateY: slideTitle }] },
            ]}
          >
            <Text
              style={[styles.title, { color: COLORS.textPrimary }]}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.25}
            >
              Welcome to Equinox
            </Text>
            <Text
              style={[styles.subtitle, { color: COLORS.textSecondary }]}
              maxFontSizeMultiplier={1.3}
            >
              Balancing your academic growth with your mental wellbeing. What should we call you?
            </Text>
          </Animated.View>

          <Animated.View style={[styles.inputAndActions, { opacity: fadeInput }]}>
            <TextInput
              style={[
                styles.inputRounded,
                CARD_SHADOW,
                {
                  backgroundColor: COLORS.surfaceCard,
                  borderColor: COLORS.border,
                  color: COLORS.textPrimary,
                },
              ]}
              placeholder="Your Nickname"
              placeholderTextColor={COLORS.textMuted}
              value={nickname}
              onChangeText={setNickname}
              selectionColor={COLORS.primaryAccent}
              returnKeyType="done"
              onSubmitEditing={handleContinue}
              maxLength={28}
              accessibilityLabel="Enter your nickname"
            />

            <TouchableOpacity
              onPress={() => setTelemetryOptIn((prev) => !prev)}
              activeOpacity={0.8}
              style={[
                styles.consentRow,
                {
                  backgroundColor: COLORS.surfaceCard,
                  borderColor: telemetryOptIn ? COLORS.primaryAccent : COLORS.border,
                },
              ]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: telemetryOptIn }}
              accessibilityLabel="Optional: Share anonymous trial usage events"
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: telemetryOptIn ? COLORS.primaryAccent : COLORS.textMuted,
                    backgroundColor: telemetryOptIn ? COLORS.primaryAccent : 'transparent',
                  },
                ]}
              >
                {telemetryOptIn ? <Feather name="check" size={13} color="#FFFFFF" /> : null}
              </View>
              <Text
                style={[styles.consentText, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.25}
              >
                Optional: Share anonymous feature usage counts to help improve this trial (off by default, no notes or nicknames).
              </Text>
            </TouchableOpacity>

            <Animated.View style={[styles.actionBlock, { opacity: fadeBtn }]}>
              <Animated.View style={[styles.fullWidthBtn, { transform: [{ scale: btnScale }] }]}>
                <TouchableOpacity
                  onPressIn={handleBtnPressIn}
                  onPressOut={handleBtnPressOut}
                  onPress={handleContinue}
                  activeOpacity={0.88}
                  accessibilityRole="button"
                  accessibilityLabel="Begin Journey"
                >
                  <LinearGradient
                    colors={ctaGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.continueBtn, styles.ctaShadow]}
                  >
                    <Text style={styles.continueBtnText} maxFontSizeMultiplier={1.2}>
                      Begin Journey
                    </Text>
                    <Feather name="arrow-right" size={18} color="#FFFFFF" style={styles.btnArrow} />
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>

              <TouchableOpacity
                onPress={() => setShowPolicyModal(true)}
                activeOpacity={0.75}
                style={styles.termsTouchTarget}
                accessibilityRole="button"
                accessibilityLabel="View Terms, Conditions, and Local-First Privacy Policy"
              >
                <Text
                  style={[styles.termsText, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  By continuing, you agree to our{' '}
                  <Text
                    style={[
                      styles.termsLink,
                      { color: isDark ? COLORS.accentAmber : COLORS.primaryAccent },
                    ]}
                  >
                    Terms & Privacy Policy
                  </Text>
                  .
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      <SpringModal
        visible={toast.visible}
        onClose={() => setToast({ ...toast, visible: false })}
        maxWidth={360}
      >
        <Text
          style={[styles.toastTitle, { color: COLORS.accentAmber }]}
          maxFontSizeMultiplier={1.25}
        >
          {toast.title}
        </Text>
        <Text
          style={[styles.toastMessage, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          {toast.message}
        </Text>
        <TouchableOpacity
          onPress={() => setToast({ ...toast, visible: false })}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notice"
        >
          <LinearGradient
            colors={ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.toastBtn}
          >
            <Text style={styles.toastBtnText} maxFontSizeMultiplier={1.2}>
              Got it
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </SpringModal>

      <SpringModal
        visible={showPolicyModal}
        onClose={() => setShowPolicyModal(false)}
        maxWidth={360}
      >
        <Text
          style={[styles.policyTitle, { color: COLORS.textPrimary }]}
          maxFontSizeMultiplier={1.25}
        >
          Privacy & Wellbeing Notice
        </Text>
        <Text
          style={[styles.policyBody, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          •{' '}
          <Text style={[styles.policyBold, { color: COLORS.textPrimary }]}>
            Encrypted Local Storage:
          </Text>{' '}
          Your nickname, mood entries, notes, and photos are stored locally on your device in encrypted storage. Private journal notes are never uploaded by default.
        </Text>
        <Text
          style={[styles.policyBody, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          •{' '}
          <Text style={[styles.policyBold, { color: COLORS.textPrimary }]}>
            Optional External Services:
          </Text>{' '}
          Anonymous trial telemetry and external AI summaries are off by default and require your explicit consent in Profile → Privacy & Data. When online, the Quotes tab fetches daily quotes from ZenQuotes and background images from Picsum.
        </Text>
        <Text
          style={[styles.policyBody, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          •{' '}
          <Text style={[styles.policyBold, { color: COLORS.textPrimary }]}>
            Wellbeing Scope:
          </Text>{' '}
          Equinox is a personal reflection and coping companion—not a medical diagnosis or replacement for professional counseling.
        </Text>
        <TouchableOpacity
          onPress={() => setShowPolicyModal(false)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Close privacy and wellbeing notice"
        >
          <LinearGradient
            colors={ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.toastBtn}
          >
            <Text style={styles.toastBtnText} maxFontSizeMultiplier={1.2}>
              Understood
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </SpringModal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  logoShadowWrap: {
    borderRadius: RADIUS.lg,
  },
  logoShadowLight: {
    shadowColor: '#071039',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 8,
  },
  logoImage: {
    width: 128,
    height: 128,
    borderRadius: RADIUS.lg,
  },
  formContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  title: {
    fontSize: 30,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    lineHeight: 23,
    maxWidth: 320,
  },
  inputAndActions: {
    width: '100%',
    alignItems: 'center',
  },
  inputRounded: {
    width: '100%',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    fontSize: 17,
    fontFamily: 'Manrope_600SemiBold',
    paddingVertical: 15,
    paddingHorizontal: 18,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  consentRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: SPACING.md,
    minHeight: 48,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_500Medium',
  },
  actionBlock: {
    width: '100%',
    alignItems: 'center',
  },
  fullWidthBtn: {
    width: '100%',
    marginBottom: SPACING.md,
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
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.4,
  },
  btnArrow: {
    position: 'absolute',
    right: 22,
  },
  termsTouchTarget: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  termsText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: 'Manrope_500Medium',
  },
  termsLink: {
    textDecorationLine: 'underline',
    fontFamily: 'Manrope_700Bold',
  },
  toastTitle: {
    fontSize: 20,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 8,
    textAlign: 'center',
  },
  toastMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 22,
    lineHeight: 21,
    fontFamily: 'Manrope_500Medium',
  },
  policyTitle: {
    fontSize: 19,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 14,
  },
  policyBody: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: 'Manrope_500Medium',
    marginBottom: 14,
  },
  policyBold: {
    fontFamily: 'Manrope_700Bold',
  },
  toastBtn: {
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    width: '100%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
  },
});