import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  StatusBar,
  Linking,
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';
import SpringModal from '../components/SpringModal';

export default function CounsellorScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [notice, setNotice] = useState<{ visible: boolean; title: string; message: string }>({
    visible: false,
    title: '',
    message: '',
  });

  const screenSlideAnim = useRef(new Animated.Value(0)).current;
  const animHeader = useRef(new Animated.Value(1)).current;
  const animCard1 = useRef(new Animated.Value(1)).current;
  const animCard2 = useRef(new Animated.Value(1)).current;
  const animCard3 = useRef(new Animated.Value(1)).current;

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

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) {
        screenSlideAnim.setValue(0);
        [animHeader, animCard1, animCard2, animCard3].forEach((a) => a.setValue(1));
        return;
      }

      const startX = globalNavDirection === 'right' ? width * 0.08 : -width * 0.08;
      screenSlideAnim.setValue(startX);
      [animHeader, animCard1, animCard2, animCard3].forEach((a) => a.setValue(0));

      Animated.parallel([
        Animated.spring(screenSlideAnim, {
          toValue: 0,
          friction: 9,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.stagger(65, [
          Animated.timing(animHeader, { toValue: 1, duration: 220, useNativeDriver: true }),
          Animated.timing(animCard1, { toValue: 1, duration: 240, useNativeDriver: true }),
          Animated.timing(animCard2, { toValue: 1, duration: 240, useNativeDriver: true }),
          Animated.timing(animCard3, { toValue: 1, duration: 240, useNativeDriver: true }),
        ]),
      ]).start();

      return () => {
        screenSlideAnim.stopAnimation();
        setShowBookingModal(false);
        setNotice((prev) => ({ ...prev, visible: false }));
      };
    }, [reduceMotion, width, screenSlideAnim, animHeader, animCard1, animCard2, animCard3])
  );

  const openExternalUrl = async (url: string, fallbackTitle: string, fallbackMsg: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        setNotice({ visible: true, title: fallbackTitle, message: fallbackMsg });
      }
    } catch {
      setNotice({ visible: true, title: fallbackTitle, message: fallbackMsg });
    }
  };

  const handleRequestAppointmentEmail = () => {
    setShowBookingModal(false);
    const subject = encodeURIComponent('Confidential Counseling Session Request');
    const body = encodeURIComponent(
      'Hello Student Wellness Center,\n\nI would like to schedule a confidential counseling session this week.\n\nPreferred day/time: \n'
    );
    openExternalUrl(
      'mailto:counseling@campus.edu?subject=' + subject + '&body=' + body,
      'Campus Wellness Center',
      'No email app was found on this device. You can visit the Student Wellness Center directly during campus hours (Mon–Fri, 9:30 AM – 4:30 PM).'
    );
  };

  const getSlideStyle = (animValue: Animated.Value, translateYOffset = 14) => ({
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

  const topPadding = Math.max(insets.top + 12, 24);
  const bottomPadding = Math.max(insets.bottom + 24, 36);
  const ctaGradient = isDark
    ? ([COLORS.accentElectricBlue, COLORS.accentElectricBlue] as const)
    : COLORS.breathingGradient;

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AmbientBackground />

      <Animated.View
        style={[styles.header, { paddingTop: topPadding }, getSlideStyle(animHeader, 8)]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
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
          Support
        </Text>
        <View style={styles.headerSpacer} />
      </Animated.View>

      <Animated.ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1, transform: [{ translateX: screenSlideAnim }] }}
      >
        <Animated.View style={[styles.section, getSlideStyle(animCard1)]}>
          <Text
            style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            CAMPUS COUNSELOR
          </Text>
          <View
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: COLORS.accentSoft,
                    borderColor: isDark ? COLORS.accentSoftBorder : 'transparent',
                  },
                ]}
              >
                <Feather name="user" size={20} color={COLORS.primaryAccent} />
              </View>
              <View style={styles.cardHeaderText}>
                <Text
                  style={[styles.cardTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Student Wellness Center
                </Text>
                <Text
                  style={[styles.cardSubtitle, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Confidential 1-on-1 student sessions
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setShowBookingModal(true)}
              accessibilityRole="button"
              accessibilityLabel="Book Appointment with Student Wellness Center"
            >
              <LinearGradient
                colors={ctaGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.primaryBtn, styles.ctaShadow]}
              >
                <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                  Book Appointment
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.View>

        <Animated.View style={[styles.section, getSlideStyle(animCard2)]}>
          <Text
            style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            NATIONAL HELPLINES
          </Text>

          <TouchableOpacity
            style={[
              styles.helpCard,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            onPress={() =>
              openExternalUrl(
                'tel:18005990019',
                'Kiran Mental Health Helpline',
                'Dial 1800-599-0019 (24/7 Toll-Free).'
              )
            }
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Call Kiran Mental Health Helpline 1800 599 0019"
          >
            <View style={styles.helpTextCol}>
              <Text
                style={[styles.helpTitle, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.25}
              >
                Kiran Mental Health
              </Text>
              <Text
                style={[styles.helpDesc, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.25}
              >
                1800-599-0019 · 24/7 Toll-Free
              </Text>
            </View>
            <View
              style={[
                styles.callBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 116, 125, 0.14)'
                    : 'rgba(230, 57, 70, 0.10)',
                  borderColor: isDark
                    ? 'rgba(255, 116, 125, 0.30)'
                    : 'rgba(230, 57, 70, 0.20)',
                },
              ]}
            >
              <Feather name="phone-call" size={17} color={COLORS.statusDanger} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.helpCard,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            onPress={() =>
              openExternalUrl(
                'tel:112',
                'National Emergency',
                'Dial 112 for immediate emergency assistance.'
              )
            }
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Call National Emergency 112"
          >
            <View style={styles.helpTextCol}>
              <Text
                style={[styles.helpTitle, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.25}
              >
                National Emergency
              </Text>
              <Text
                style={[styles.helpDesc, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.25}
              >
                112 · Police & Medical Emergency
              </Text>
            </View>
            <View
              style={[
                styles.callBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 116, 125, 0.14)'
                    : 'rgba(230, 57, 70, 0.10)',
                  borderColor: isDark
                    ? 'rgba(255, 116, 125, 0.30)'
                    : 'rgba(230, 57, 70, 0.20)',
                },
              ]}
            >
              <Feather name="alert-triangle" size={17} color={COLORS.statusDanger} />
            </View>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={[styles.section, getSlideStyle(animCard3)]}>
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: COLORS.accentSoft,
                borderColor: COLORS.accentSoftBorder,
              },
            ]}
          >
            <Feather
              name="shield"
              size={18}
              color={COLORS.primaryAccent}
              style={styles.infoIcon}
            />
            <Text
              style={[styles.infoText, { color: COLORS.textSecondary }]}
              maxFontSizeMultiplier={1.25}
            >
              Seeking help is a sign of strength. Conversations with campus counselors are confidential, and Equinox never shares your check-in logs.
            </Text>
          </View>
        </Animated.View>
      </Animated.ScrollView>

      <SpringModal visible={showBookingModal} onClose={() => setShowBookingModal(false)}>
        <Text
          style={[styles.modalTitle, { color: COLORS.textPrimary }]}
          maxFontSizeMultiplier={1.25}
        >
          Campus Counseling
        </Text>
        <Text
          style={[styles.modalDesc, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          Walk-in & scheduled sessions are available Mon–Fri, 9:30 AM – 4:30 PM at the Student Wellness Center. You can draft a confidential email request below.
        </Text>

        <TouchableOpacity
          onPress={handleRequestAppointmentEmail}
          activeOpacity={0.85}
          style={{ marginBottom: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Draft confidential appointment email"
        >
          <LinearGradient
            colors={ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
              Draft Email Request
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryBtn, { borderColor: COLORS.border }]}
          onPress={() => setShowBookingModal(false)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Close appointment modal"
        >
          <Text
            style={[styles.secondaryBtnText, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.2}
          >
            Close
          </Text>
        </TouchableOpacity>
      </SpringModal>

      <SpringModal
        visible={notice.visible}
        onClose={() => setNotice((prev) => ({ ...prev, visible: false }))}
      >
        <Text
          style={[styles.modalTitle, { color: COLORS.primaryAccent }]}
          maxFontSizeMultiplier={1.25}
        >
          {notice.title}
        </Text>
        <Text
          style={[styles.modalDesc, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          {notice.message}
        </Text>
        <TouchableOpacity
          onPress={() => setNotice((prev) => ({ ...prev, visible: false }))}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Close notice"
        >
          <LinearGradient
            colors={ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
              Got it
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </SpringModal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md + 4,
    paddingBottom: SPACING.md,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Manrope_800ExtraBold',
  },
  headerSpacer: { width: 46 },
  scrollContent: {
    paddingHorizontal: SPACING.md + 4,
    paddingTop: SPACING.sm,
  },
  section: { marginBottom: SPACING.lg },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.2,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  card: {
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
  },
  cardHeaderText: { flex: 1 },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 3,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
  },
  ctaShadow: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.5,
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 46,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
  },
  helpCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg - 4,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    minHeight: 74,
  },
  helpTextCol: {
    flex: 1,
    paddingRight: 14,
  },
  helpTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    marginBottom: 3,
  },
  helpDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
  },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  infoBox: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  infoIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 20,
  },
  modalTitle: {
    fontSize: 19,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 10,
  },
  modalDesc: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 21,
    marginBottom: 20,
  },
});