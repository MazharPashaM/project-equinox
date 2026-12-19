import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  StatusBar,
  AccessibilityInfo,
  BackHandler,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import AnimatedSwitch from '../components/AnimatedSwitch';
import { getPrivacyConsent, setPrivacyConsent } from '../utils/privacyConsent';
import { triggerSelectionHaptic } from '../utils/haptics';

export default function PrivacyScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [telemetryConsent, setTelemetryConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const animHeader = useRef(new Animated.Value(0)).current;
  const animOverview = useRef(new Animated.Value(0)).current;
  const animTelemetry = useRef(new Animated.Value(0)).current;
  const animAi = useRef(new Animated.Value(0)).current;
  const animNote = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return true;
    const allAnims = [animHeader, animOverview, animTelemetry, animAi, animNote];
    if (reduceMotion) {
      navigation.goBack();
      return true;
    }
    isClosingRef.current = true;
    Animated.stagger(
      32,
      [...allAnims].reverse().map((anim) =>
        Animated.timing(anim, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        })
      )
    ).start(() => {
      isClosingRef.current = false;
      navigation.goBack();
    });
    return true;
  }, [
    reduceMotion,
    navigation,
    animHeader,
    animOverview,
    animTelemetry,
    animAi,
    animNote,
  ]);

  useFocusEffect(
    useCallback(() => {
      isClosingRef.current = false;
      getPrivacyConsent()
        .then((consent) => {
          setTelemetryConsent(consent.telemetryConsent);
          setAiConsent(consent.aiSummaryConsent);
        })
        .catch(() => {});

      const allAnims = [animHeader, animOverview, animTelemetry, animAi, animNote];
      if (reduceMotion) {
        allAnims.forEach((a) => a.setValue(1));
      } else {
        allAnims.forEach((a) => a.setValue(0));
        Animated.stagger(
          52,
          allAnims.map((anim) =>
            Animated.timing(anim, {
              toValue: 1,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            })
          )
        ).start();
      }

      const backSub = BackHandler.addEventListener('hardwareBackPress', handleClose);
      return () => backSub.remove();
    }, [
      reduceMotion,
      handleClose,
      animHeader,
      animOverview,
      animTelemetry,
      animAi,
      animNote,
    ])
  );

  const handleToggleTelemetry = async () => {
    triggerSelectionHaptic();
    const updated = await setPrivacyConsent({ telemetryConsent: !telemetryConsent });
    setTelemetryConsent(updated.telemetryConsent);
  };

  const handleToggleAi = async () => {
    triggerSelectionHaptic();
    const updated = await setPrivacyConsent({ aiSummaryConsent: !aiConsent });
    setAiConsent(updated.aiSummaryConsent);
  };

  const getAnimStyle = (anim: Animated.Value, distance = 14) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  });

  const topPadding = Math.max(insets.top + 12, 24);
  const bottomPadding = Math.max(insets.bottom + 24, 36);

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AmbientBackground />

      <Animated.View
        style={[
          styles.header,
          { paddingTop: topPadding },
          getAnimStyle(animHeader, 10),
        ]}
      >
        <TouchableOpacity
          onPress={handleClose}
          style={[
            styles.backBtn,
            CARD_SHADOW,
            { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
          ]}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text
          style={[styles.headerTitle, { color: COLORS.textPrimary }]}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.25}
        >
          Privacy & Data
        </Text>
        <View style={styles.headerSpacer} />
      </Animated.View>

      <Animated.ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        {/* Local-First Privacy Overview */}
        <Animated.View
          style={[
            styles.overviewCard,
            CARD_SHADOW,
            { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            getAnimStyle(animOverview, 14),
          ]}
        >
          <View style={styles.overviewHeader}>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: COLORS.accentSoft,
                  borderColor: isDark ? COLORS.accentSoftBorder : 'transparent',
                },
              ]}
            >
              <Feather name="lock" size={20} color={COLORS.primaryAccent} />
            </View>
            <View style={styles.overviewTextCol}>
              <Text style={[styles.overviewTitle, { color: COLORS.textPrimary }]}>
                Encrypted On Your Device
              </Text>
              <Text style={[styles.overviewSubtitle, { color: COLORS.textSecondary }]}>
                Local-first storage by default
              </Text>
            </View>
          </View>
          <Text style={[styles.bodyText, { color: COLORS.textSecondary }]}>
            Equinox encrypts your nickname, mood check-ins, notes, and feedback locally on your device. Private journal notes are never uploaded by default.
          </Text>
        </Animated.View>

        <Text
          style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.2}
        >
          OPTIONAL CONSENT CONTROLS
        </Text>

        {/* Telemetry Consent */}
        <Animated.View style={getAnimStyle(animTelemetry, 14)}>
          <TouchableOpacity
            onPress={handleToggleTelemetry}
            activeOpacity={0.82}
            style={[
              styles.consentCard,
              CARD_SHADOW,
              {
                backgroundColor: COLORS.surfaceCard,
                borderColor: telemetryConsent ? COLORS.primaryAccent : COLORS.border,
              },
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: telemetryConsent }}
            accessibilityLabel="Optional trial telemetry consent"
          >
            <View style={styles.consentTextCol}>
              <Text style={[styles.consentTitle, { color: COLORS.textPrimary }]}>
                Optional Trial Telemetry
              </Text>
              <Text style={[styles.consentDesc, { color: COLORS.textSecondary }]}>
                Anonymous feature counts only (no notes or nicknames). Turning off deletes your trial ID.
              </Text>
            </View>
            <AnimatedSwitch value={telemetryConsent} reduceMotion={reduceMotion} />
          </TouchableOpacity>
        </Animated.View>

        {/* AI Summary Consent */}
        <Animated.View style={getAnimStyle(animAi, 14)}>
          <TouchableOpacity
            onPress={handleToggleAi}
            activeOpacity={0.82}
            style={[
              styles.consentCard,
              CARD_SHADOW,
              {
                backgroundColor: COLORS.surfaceCard,
                borderColor: aiConsent ? COLORS.primaryAccent : COLORS.border,
              },
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: aiConsent }}
            accessibilityLabel="Optional external AI summaries consent"
          >
            <View style={styles.consentTextCol}>
              <Text style={[styles.consentTitle, { color: COLORS.textPrimary }]}>
                Optional External AI Summaries
              </Text>
              <Text style={[styles.consentDesc, { color: COLORS.textSecondary }]}>
                Off by default (uses local pattern observations). Sends only aggregate mood/tag counts when enabled.
              </Text>
            </View>
            <AnimatedSwitch value={aiConsent} reduceMotion={reduceMotion} />
          </TouchableOpacity>
        </Animated.View>

        {/* External Providers Info */}
        <Animated.View
          style={[
            styles.infoBox,
            {
              backgroundColor: COLORS.amberSoft,
              borderColor: COLORS.amberSoftBorder,
            },
            getAnimStyle(animNote, 12),
          ]}
        >
          <Feather
            name="shield"
            size={18}
            color={COLORS.accentAmber}
            style={styles.infoIcon}
          />
          <Text style={[styles.infoText, { color: COLORS.textSecondary }]}>
            External providers: Quotes tab uses ZenQuotes & Picsum when online; optional trial telemetry/feedback uses the configured trial webhook; optional AI summaries only run if a proxy endpoint is configured and you opt in.
          </Text>
        </Animated.View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md + 4,
    paddingBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  headerTitle: {
    fontSize: 21,
    fontFamily: 'Manrope_800ExtraBold',
  },
  headerSpacer: { width: 42 },
  scrollContent: {
    paddingHorizontal: SPACING.md + 4,
    paddingTop: 6,
  },
  overviewCard: {
    borderRadius: RADIUS.xl,
    padding: 18,
    borderWidth: 1,
    marginBottom: 22,
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  overviewTextCol: { flex: 1 },
  overviewTitle: {
    fontSize: 16.5,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 2,
  },
  overviewSubtitle: {
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
  },
  bodyText: {
    fontSize: 13.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 20,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
    marginBottom: 10,
    marginLeft: 4,
  },
  consentCard: {
    borderRadius: RADIUS.xl,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  consentTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  consentTitle: {
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 4,
  },
  consentDesc: {
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 18,
  },
  infoBox: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'flex-start',
    marginTop: 8,
  },
  infoIcon: { marginRight: 12, marginTop: 2 },
  infoText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 19,
  },
});
