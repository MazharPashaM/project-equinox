import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  StatusBar,
  Linking,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import TrustedContactsSection from '../components/TrustedContactsSection';
import {
  CampusSupportConfig,
  CustomEmergencyContact,
  DEFAULT_CAMPUS_SUPPORT,
  NON_CLINICAL_DISCLAIMER,
  VERIFIED_NATIONAL_HELPLINES,
  getCampusSupportConfig,
  getCustomEmergencyContacts,
  isCampusSupportConfigured,
} from '../utils/supportConfig';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';

export default function CounsellorScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [campusSupport, setCampusSupport] = useState<CampusSupportConfig>(DEFAULT_CAMPUS_SUPPORT);
  const [trustedContacts, setTrustedContacts] = useState<CustomEmergencyContact[]>([]);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const screenFade = useRef(new Animated.Value(0)).current;
  const screenDrift = useRef(new Animated.Value(10)).current;
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const showInlineBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setStatusBanner(null), 3200);
  }, []);

  useFocusEffect(
    useCallback(() => {
      getCampusSupportConfig()
        .then((cfg) => setCampusSupport(cfg))
        .catch(() => {});
      getCustomEmergencyContacts()
        .then((list) => setTrustedContacts(list))
        .catch(() => {});

      if (reduceMotion) {
        screenFade.setValue(1);
        screenDrift.setValue(0);
        return;
      }

      screenFade.setValue(0);
      screenDrift.setValue(10);
      Animated.parallel([
        Animated.timing(screenFade, {
          toValue: 1,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(screenDrift, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }, [reduceMotion, screenFade, screenDrift])
  );

  const openDialUrl = async (phone: string, fallbackMsg: string) => {
    triggerImpactHaptic('light');
    try {
      const url = 'tel:' + phone;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showInlineBanner(fallbackMsg);
      }
    } catch {
      showInlineBanner(fallbackMsg);
    }
  };

  const handleCopyNumber = async (displayNumber: string, name: string) => {
    triggerSelectionHaptic();
    try {
      await Clipboard.setStringAsync(displayNumber);
      showInlineBanner(`Copied ${name} (${displayNumber})`);
    } catch {
      showInlineBanner(`${name}: ${displayNumber}`);
    }
  };

  const campusConfigured = isCampusSupportConfigured(campusSupport);
  const topPadding = Math.max(insets.top + 12, 24);
  const bottomPadding = Math.max(insets.bottom + 24, 36);

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AmbientBackground />

      <View style={[styles.header, { paddingTop: topPadding }]}>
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
      </View>

      <Animated.ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        style={{
          flex: 1,
          opacity: screenFade,
          transform: [{ translateY: screenDrift }],
        }}
      >
        {statusBanner && (
          <View
            style={[
              styles.inlineBanner,
              {
                backgroundColor: COLORS.amberSoft,
                borderColor: COLORS.amberSoftBorder,
              },
            ]}
          >
            <Feather name="info" size={15} color={COLORS.accentAmber} />
            <Text style={[styles.inlineBannerText, { color: COLORS.textPrimary }]}>
              {statusBanner}
            </Text>
          </View>
        )}

        {/* Calm Hero + Fast Relief Actions */}
        <View
          style={[
            styles.heroCard,
            CARD_SHADOW,
            { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
          ]}
        >
          <View style={styles.heroTop}>
            <View
              style={[
                styles.heroBadge,
                {
                  backgroundColor: COLORS.amberSoft,
                  borderColor: COLORS.amberSoftBorder,
                },
              ]}
            >
              <Feather name="heart" size={18} color={COLORS.accentAmber} />
            </View>
            <View style={styles.heroTextCol}>
              <Text style={[styles.heroTitle, { color: COLORS.textPrimary }]}>
                You’re not alone
              </Text>
              <Text style={[styles.heroSubtitle, { color: COLORS.textSecondary }]}>
                Reach out to someone you trust, ground yourself, or call for immediate help.
              </Text>
            </View>
          </View>

          <View style={styles.quickActionRow}>
            <TouchableOpacity
              onPress={() => openDialUrl('112', 'Dial 112 for urgent emergency assistance.')}
              style={[
                styles.quickPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 116, 125, 0.16)'
                    : 'rgba(230, 57, 70, 0.10)',
                  borderColor: isDark
                    ? 'rgba(255, 116, 125, 0.34)'
                    : 'rgba(230, 57, 70, 0.25)',
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Call 112 emergency helpline"
            >
              <Feather name="alert-triangle" size={14} color={COLORS.statusDanger} />
              <Text style={[styles.quickPillText, { color: COLORS.statusDanger }]}>
                Call 112
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Breathe')}
              style={[
                styles.quickPill,
                {
                  backgroundColor: COLORS.accentSoft,
                  borderColor: COLORS.accentSoftBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open Calm Space"
            >
              <Feather name="wind" size={14} color={COLORS.primaryAccent} />
              <Text style={[styles.quickPillText, { color: COLORS.primaryAccent }]}>
                Calm Space
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Grounding')}
              style={[
                styles.quickPill,
                {
                  backgroundColor: COLORS.amberSoft,
                  borderColor: COLORS.amberSoftBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open 5-4-3-2-1 Grounding"
            >
              <Feather name="compass" size={14} color={COLORS.accentAmber} />
              <Text style={[styles.quickPillText, { color: COLORS.accentAmber }]}>
                5-4-3-2-1
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Priority 1: Trusted Contacts (Call + WhatsApp) */}
        <View style={styles.section}>
          <Text
            style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            MY TRUSTED CONTACTS
          </Text>
          <View
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <TrustedContactsSection
              contacts={trustedContacts}
              onContactsChange={setTrustedContacts}
              onDial={(phone, label) =>
                openDialUrl(phone, `Dial ${label} (${phone}) from your phone app.`)
              }
              onNotice={(_, message) => showInlineBanner(message)}
            />
          </View>
        </View>

        {/* Priority 2: Verified National Helplines */}
        <View style={styles.section}>
          <Text
            style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            VERIFIED NATIONAL HELPLINES (INDIA)
          </Text>

          {VERIFIED_NATIONAL_HELPLINES.map((helpline) => (
            <View
              key={helpline.id}
              style={[
                styles.helpCard,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
              ]}
            >
              <TouchableOpacity
                style={styles.helpMain}
                onPress={() =>
                  openDialUrl(
                    helpline.number,
                    `Dial ${helpline.displayNumber} (${helpline.name}).`
                  )
                }
                activeOpacity={0.78}
                accessibilityRole="button"
                accessibilityLabel={`Call ${helpline.name} ${helpline.displayNumber}`}
              >
                <View style={styles.helpTextCol}>
                  <View style={styles.helpTitleRow}>
                    <Text
                      style={[styles.helpTitle, { color: COLORS.textPrimary }]}
                      maxFontSizeMultiplier={1.25}
                    >
                      {helpline.name}
                    </Text>
                    <View
                      style={[
                        styles.availabilityBadge,
                        {
                          backgroundColor: helpline.isEmergency
                            ? isDark
                              ? 'rgba(255, 116, 125, 0.14)'
                              : 'rgba(230, 57, 70, 0.10)'
                            : COLORS.accentSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.availabilityBadgeText,
                          {
                            color: helpline.isEmergency
                              ? COLORS.statusDanger
                              : COLORS.primaryAccent,
                          },
                        ]}
                      >
                        {helpline.isEmergency ? 'EMERGENCY' : '24/7'}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[styles.helpDesc, { color: COLORS.textSecondary }]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {helpline.displayNumber} · {helpline.description}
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
                  <Feather
                    name={helpline.isEmergency ? 'alert-triangle' : 'phone-call'}
                    size={16}
                    color={COLORS.statusDanger}
                  />
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleCopyNumber(helpline.displayNumber, helpline.name)}
                style={[styles.copyBtn, { borderColor: COLORS.border }]}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Copy ${helpline.name} number`}
              >
                <Feather name="copy" size={14} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* Priority 3: Campus Support (Opens Dedicated Screen) */}
        <View style={styles.section}>
          <Text
            style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            CAMPUS SUPPORT
          </Text>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => navigation.navigate('CampusSupport')}
            style={[
              styles.campusRowCard,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Campus Support screen"
          >
            <View
              style={[
                styles.campusIconBadge,
                {
                  backgroundColor: COLORS.accentSoft,
                  borderColor: isDark ? COLORS.accentSoftBorder : 'transparent',
                },
              ]}
            >
              <Feather name="home" size={19} color={COLORS.primaryAccent} />
            </View>
            <View style={styles.campusTextCol}>
              <Text style={[styles.campusTitle, { color: COLORS.textPrimary }]}>
                {campusConfigured
                  ? campusSupport.centerName
                  : 'Add Campus Counsellor Details'}
              </Text>
              <Text style={[styles.campusSubtitle, { color: COLORS.textSecondary }]}>
                {campusConfigured
                  ? campusSupport.hours || 'Tap to call, email, or edit details'
                  : 'Save your institution’s verified wellness contact'}
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.infoBox,
            {
              backgroundColor: COLORS.amberSoft,
              borderColor: COLORS.amberSoftBorder,
            },
          ]}
        >
          <Feather
            name="shield"
            size={18}
            color={COLORS.accentAmber}
            style={styles.infoIcon}
          />
          <Text
            style={[styles.infoText, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.25}
          >
            {NON_CLINICAL_DISCLAIMER}
          </Text>
        </View>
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
    fontSize: 22,
    fontFamily: 'Manrope_800ExtraBold',
  },
  headerSpacer: { width: 42 },
  scrollContent: { paddingHorizontal: SPACING.md + 4, paddingTop: 4 },
  inlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  inlineBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Manrope_600SemiBold',
  },
  heroCard: {
    borderRadius: RADIUS.xl,
    padding: 18,
    borderWidth: 1,
    marginBottom: 22,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  heroTextCol: { flex: 1 },
  heroTitle: {
    fontSize: 17,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 2,
  },
  heroSubtitle: {
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 18,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  quickPillText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  section: { marginBottom: 22 },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
    marginBottom: 10,
    marginLeft: 4,
  },
  card: {
    borderRadius: RADIUS.xl,
    padding: 18,
    borderWidth: 1,
  },
  helpCard: {
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  helpMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  helpTextCol: { flex: 1 },
  helpTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  helpTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
  },
  availabilityBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  availabilityBadgeText: {
    fontSize: 9.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.6,
  },
  helpDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
  },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  copyBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  campusRowCard: {
    borderRadius: RADIUS.xl,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  campusIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  campusTextCol: { flex: 1 },
  campusTitle: {
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 2,
  },
  campusSubtitle: {
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
  },
  infoBox: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  infoIcon: { marginRight: 12, marginTop: 2 },
  infoText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 19,
  },
});
