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
  AppState,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import {
  FIRST_TIME_GUIDE_KEY,
  WHATS_NEW_TOUR_KEY,
  useTour,
} from '../context/TourContext';
import {
  exitDemoMode,
  isDemoModeActive,
  loadDemoPreset,
} from '../utils/demoData';
import { sendImmediateTestNotification } from '../utils/notificationService';
import { setOnboardingCompleted } from '../utils/privacyConsent';
import { SENSITIVE_STORAGE_KEYS, getSensitiveItem } from '../utils/secureStorage';
import { triggerImpactHaptic, triggerSuccessHaptic } from '../utils/haptics';

export default function AdminPanelScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { startTour } = useTour();

  const [demoMode, setDemoMode] = useState(false);
  const [nickname, setNickname] = useState('Explorer');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const animHeader = useRef(new Animated.Value(0)).current;
  const animDemoCard = useRef(new Animated.Value(0)).current;
  const animTourCard = useRef(new Animated.Value(0)).current;
  const animNotifCard = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && navigation.canGoBack()) {
        navigation.goBack();
      }
    });

    return () => {
      mounted = false;
      appSub.remove();
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [navigation]);

  const showBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setStatusBanner(null), 3200);
  }, []);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return true;
    const allAnims = [animHeader, animDemoCard, animTourCard, animNotifCard];
    if (reduceMotion) {
      navigation.goBack();
      return true;
    }
    isClosingRef.current = true;
    Animated.stagger(
      34,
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
  }, [reduceMotion, navigation, animHeader, animDemoCard, animTourCard, animNotifCard]);

  useFocusEffect(
    useCallback(() => {
      isClosingRef.current = false;
      Promise.all([
        isDemoModeActive(),
        getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME),
      ])
        .then(([active, savedName]) => {
          setDemoMode(active);
          if (savedName) setNickname(savedName);
        })
        .catch(() => {});

      const allAnims = [animHeader, animDemoCard, animTourCard, animNotifCard];
      if (reduceMotion) {
        allAnims.forEach((a) => a.setValue(1));
      } else {
        allAnims.forEach((a) => a.setValue(0));
        Animated.stagger(
          55,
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
    }, [reduceMotion, handleClose, animHeader, animDemoCard, animTourCard, animNotifCard])
  );

  const handleLoadPreset = async (preset: 'early_warning' | 'rich_entries') => {
    triggerImpactHaptic('light');
    await loadDemoPreset(preset, nickname, true);
    setDemoMode(true);
    triggerSuccessHaptic();
    showBanner(
      preset === 'early_warning'
        ? 'Early Warning demo data loaded.'
        : 'Rich Entries (10-day) demo data loaded.'
    );
  };

  const handleExitDemo = async () => {
    triggerImpactHaptic('light');
    await exitDemoMode();
    setDemoMode(false);
    triggerSuccessHaptic();
    showBanner('Exited Demo Mode. Real encrypted data restored.');
  };

  const handleResetTours = async () => {
    triggerImpactHaptic('light');
    await AsyncStorage.multiRemove([FIRST_TIME_GUIDE_KEY, WHATS_NEW_TOUR_KEY]);
    triggerSuccessHaptic();
    showBanner('Tour flags reset. Next Home visit will auto-launch guides.');
  };

  const handleRestartOnboarding = async () => {
    triggerImpactHaptic('light');
    await setOnboardingCompleted(false);
    navigation.reset({
      index: 0,
      routes: [{ name: 'Onboarding' }],
    });
  };

  const handleSendTestNotif = async () => {
    triggerImpactHaptic('light');
    const res = await sendImmediateTestNotification();
    if (res.sent) {
      triggerSuccessHaptic();
      showBanner('Test reminder sent! Tap it to test deep linking.');
    } else {
      showBanner(res.errorMessage || 'Could not send test notification.');
    }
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
          accessibilityLabel="Lock and go back"
        >
          <Feather name="arrow-left" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: COLORS.textPrimary }]}>
          Admin & Demo Tools
        </Text>
        <View
          style={[
            styles.lockPill,
            {
              backgroundColor: COLORS.amberSoft,
              borderColor: COLORS.amberSoftBorder,
            },
          ]}
        >
          <Feather name="unlock" size={12} color={COLORS.accentAmber} />
        </View>
      </Animated.View>

      <Animated.ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        {statusBanner && (
          <View
            style={[
              styles.bannerBox,
              {
                backgroundColor: COLORS.amberSoft,
                borderColor: COLORS.amberSoftBorder,
              },
            ]}
          >
            <Feather name="check-circle" size={15} color={COLORS.accentAmber} />
            <Text style={[styles.bannerText, { color: COLORS.textPrimary }]}>
              {statusBanner}
            </Text>
          </View>
        )}

        {/* Section 1: Demo Data Presets */}
        <Animated.View style={[styles.section, getAnimStyle(animDemoCard, 14)]}>
          <View style={styles.eyebrowRow}>
            <Text style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}>
              DEMO DATA PRESETS
            </Text>
            {demoMode && (
              <View style={[styles.demoBadge, { backgroundColor: COLORS.amberSoft }]}>
                <Text style={[styles.demoBadgeText, { color: COLORS.accentAmber }]}>
                  DEMO ACTIVE
                </Text>
              </View>
            )}
          </View>

          <View
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.actionRow,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => handleLoadPreset('rich_entries')}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Load Rich Entries Preset
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Populates 10 days of balanced mood data for Insights & charts.
                </Text>
              </View>
              <Feather name="bar-chart-2" size={18} color={COLORS.primaryAccent} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionRow,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => handleLoadPreset('early_warning')}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Load Early Warning Preset
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Simulates consecutive low days to demonstrate Support prompts.
                </Text>
              </View>
              <Feather name="alert-circle" size={18} color={COLORS.accentAmber} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              onPress={handleExitDemo}
              disabled={!demoMode}
            >
              <View style={styles.actionTextCol}>
                <Text
                  style={[
                    styles.actionTitle,
                    { color: demoMode ? COLORS.statusDanger : COLORS.textMuted },
                  ]}
                >
                  Exit Demo Mode
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  {demoMode
                    ? 'Restore your real encrypted entries.'
                    : 'Currently using real local data.'}
                </Text>
              </View>
              <Feather
                name="rotate-ccw"
                size={18}
                color={demoMode ? COLORS.statusDanger : COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Section 2: Guides & Onboarding */}
        <Animated.View style={[styles.section, getAnimStyle(animTourCard, 14)]}>
          <Text style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}>
            GUIDES & ONBOARDING DEMO
          </Text>
          <View
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.actionRow,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => startTour('whats_new')}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Explore What’s New (Preview)
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Launch the 7-step interactive highlight guide.
                </Text>
              </View>
              <Feather name="zap" size={18} color={COLORS.accentAmber} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionRow,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => startTour('first_time')}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Replay First-Time App Guide
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Launch the 6-step core onboarding spotlight tour.
                </Text>
              </View>
              <Feather name="compass" size={18} color={COLORS.primaryAccent} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionRow,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={handleResetTours}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Reset Tour Flags
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Clear seen flags so both guides auto-launch on next start.
                </Text>
              </View>
              <Feather name="refresh-cw" size={17} color={COLORS.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              onPress={handleRestartOnboarding}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Restart Onboarding Setup
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Jump back to the Welcome & Nickname setup screen.
                </Text>
              </View>
              <Feather name="log-out" size={17} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Section 3: Live Notification Test */}
        <Animated.View style={[styles.section, getAnimStyle(animNotifCard, 14)]}>
          <Text style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}>
            LIVE PRESENTATION TEST
          </Text>
          <View
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              onPress={handleSendTestNotif}
            >
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionTitle, { color: COLORS.textPrimary }]}>
                  Send Test Notification Now
                </Text>
                <Text style={[styles.actionDesc, { color: COLORS.textSecondary }]}>
                  Trigger an immediate sample reminder to demo tap routing.
                </Text>
              </View>
              <Feather name="bell" size={18} color={COLORS.accentAmber} />
            </TouchableOpacity>
          </View>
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
    fontSize: 19,
    fontFamily: 'Manrope_800ExtraBold',
  },
  lockPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.md + 4,
    paddingTop: 6,
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  bannerText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Manrope_600SemiBold',
  },
  section: { marginBottom: 22 },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
    marginLeft: 4,
    marginBottom: 8,
  },
  demoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  demoBadgeText: {
    fontSize: 10,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.6,
  },
  card: {
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderBottomWidth: 1,
    gap: 12,
  },
  actionTextCol: { flex: 1 },
  actionTitle: {
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 3,
  },
  actionDesc: {
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 18,
  },
});
