import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Animated,
  StatusBar,
  Linking,
  useWindowDimensions,
  AccessibilityInfo,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';
import SpringModal from '../components/SpringModal';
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
  saveCampusSupportConfig,
} from '../utils/supportConfig';

export default function CounsellorScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [campusSupport, setCampusSupport] = useState<CampusSupportConfig>(DEFAULT_CAMPUS_SUPPORT);
  const [draftSupport, setDraftSupport] = useState<CampusSupportConfig>(DEFAULT_CAMPUS_SUPPORT);
  const [trustedContacts, setTrustedContacts] = useState<CustomEmergencyContact[]>([]);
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
      getCampusSupportConfig()
        .then((cfg) => {
          setCampusSupport(cfg);
          setDraftSupport(cfg);
        })
        .catch(() => {});
      getCustomEmergencyContacts()
        .then((list) => setTrustedContacts(list))
        .catch(() => {});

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
        setShowConfigModal(false);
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
    if (!campusSupport.email.trim()) return;
    setShowBookingModal(false);
    const subject = encodeURIComponent('Student Wellbeing Support Inquiry');
    const body = encodeURIComponent(
      `Hello ${campusSupport.centerName || 'Student Support Team'},\n\nI would like to inquire about available student support or counseling sessions.\n\nPreferred day/time: \n`
    );
    openExternalUrl(
      'mailto:' + encodeURIComponent(campusSupport.email.trim()) + '?subject=' + subject + '&body=' + body,
      campusSupport.centerName || 'Campus Support',
      `No email app was found on this device. You can reach out to ${campusSupport.email.trim()}${campusSupport.phone ? ' or call ' + campusSupport.phone : ''}.`
    );
  };

  const handleSaveCampusConfig = async () => {
    try {
      const saved = await saveCampusSupportConfig(draftSupport);
      setCampusSupport(saved);
      setDraftSupport(saved);
      setShowConfigModal(false);
      setNotice({
        visible: true,
        title: 'Support Info Saved',
        message: isCampusSupportConfigured(saved)
          ? 'Your verified campus support details are saved locally on this device.'
          : 'Campus support details cleared.',
      });
    } catch {
      setNotice({
        visible: true,
        title: 'Save Failed',
        message: 'Could not save campus support details. Please try again.',
      });
    }
  };

  const campusConfigured = isCampusSupportConfigured(campusSupport);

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
            CAMPUS SUPPORT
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
                  {campusConfigured ? campusSupport.centerName : 'Campus Support (Not Configured)'}
                </Text>
                <Text
                  style={[styles.cardSubtitle, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  {campusConfigured
                    ? campusSupport.hours || 'Verified institutional support details'
                    : 'Add your institution’s verified wellness contact details.'}
                </Text>
              </View>
            </View>

            {campusConfigured ? (
              <View style={{ gap: 10 }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setShowBookingModal(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Contact Campus Support"
                >
                  <LinearGradient
                    colors={ctaGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.primaryBtn, styles.ctaShadow]}
                  >
                    <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                      Contact Campus Support
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { borderColor: COLORS.border }]}
                  onPress={() => {
                    setDraftSupport(campusSupport);
                    setShowConfigModal(true);
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Edit Campus Support Details"
                >
                  <Text
                    style={[styles.secondaryBtnText, { color: COLORS.textPrimary }]}
                    maxFontSizeMultiplier={1.2}
                  >
                    Edit Campus Details
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setDraftSupport(campusSupport);
                  setShowConfigModal(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Configure Campus Support Details"
              >
                <LinearGradient
                  colors={ctaGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.primaryBtn, styles.ctaShadow]}
                >
                  <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                    Add Verified Campus Contact
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>

        <Animated.View style={[styles.section, getSlideStyle(animCard2)]}>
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
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border, marginBottom: 20 },
            ]}
          >
            <TrustedContactsSection
              contacts={trustedContacts}
              onContactsChange={setTrustedContacts}
              onDial={(phone, label) =>
                openExternalUrl(
                  'tel:' + phone,
                  label,
                  `Dial ${phone} from your phone app.`
                )
              }
              onNotice={(title, message) =>
                setNotice({ visible: true, title, message })
              }
            />
          </View>

          <Text
            style={[styles.sectionEyebrow, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            VERIFIED NATIONAL HELPLINES (INDIA)
          </Text>

          {VERIFIED_NATIONAL_HELPLINES.map((helpline) => (
            <TouchableOpacity
              key={helpline.id}
              style={[
                styles.helpCard,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
              ]}
              onPress={() =>
                openExternalUrl(
                  'tel:' + helpline.number,
                  helpline.name,
                  `Dial ${helpline.displayNumber} from your phone app. ${helpline.description}.`
                )
              }
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel={`Call ${helpline.name} ${helpline.displayNumber}`}
            >
              <View style={styles.helpTextCol}>
                <Text
                  style={[styles.helpTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  {helpline.name}
                </Text>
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
                  size={17}
                  color={COLORS.statusDanger}
                />
              </View>
            </TouchableOpacity>
          ))}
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
              {NON_CLINICAL_DISCLAIMER} Equinox never shares your check-in logs.
            </Text>
          </View>
        </Animated.View>
      </Animated.ScrollView>

      <SpringModal visible={showBookingModal} onClose={() => setShowBookingModal(false)}>
        <Text
          style={[styles.modalTitle, { color: COLORS.textPrimary }]}
          maxFontSizeMultiplier={1.25}
        >
          {campusSupport.centerName || 'Campus Support'}
        </Text>
        <Text
          style={[styles.modalDesc, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          {campusSupport.hours ? `Hours: ${campusSupport.hours}\n` : ''}
          {campusSupport.notes ? `${campusSupport.notes}\n` : ''}
          Opening an email draft or phone call lets you reach out directly—it does not automatically book an appointment.
        </Text>

        {campusSupport.phone.trim() ? (
          <TouchableOpacity
            onPress={() => {
              setShowBookingModal(false);
              openExternalUrl(
                'tel:' + campusSupport.phone.replace(/[^\d+]/g, ''),
                campusSupport.centerName || 'Campus Support',
                `Dial ${campusSupport.phone} from your phone app.`
              );
            }}
            activeOpacity={0.85}
            style={{ marginBottom: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Call campus support"
          >
            <LinearGradient
              colors={ctaGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                Call {campusSupport.phone}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : null}

        {campusSupport.email.trim() ? (
          <TouchableOpacity
            onPress={handleRequestAppointmentEmail}
            activeOpacity={0.85}
            style={{ marginBottom: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Draft inquiry email"
          >
            <LinearGradient
              colors={ctaGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                Draft Email Inquiry
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.secondaryBtn, { borderColor: COLORS.border }]}
          onPress={() => setShowBookingModal(false)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Close contact modal"
        >
          <Text
            style={[styles.secondaryBtnText, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.2}
          >
            Close
          </Text>
        </TouchableOpacity>
      </SpringModal>

      <SpringModal visible={showConfigModal} onClose={() => setShowConfigModal(false)} maxWidth={380}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text
            style={[styles.modalTitle, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.25}
          >
            Configure Campus Support
          </Text>
          <Text
            style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 14 }]}
            maxFontSizeMultiplier={1.2}
          >
            Enter verified contact details from your college or university wellness office. Stored locally on your device.
          </Text>
          <TextInput
            style={[styles.configInput, { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border, color: COLORS.textPrimary }]}
            placeholder="Wellness Center Name"
            placeholderTextColor={COLORS.textMuted}
            value={draftSupport.centerName}
            onChangeText={(t) => setDraftSupport((p) => ({ ...p, centerName: t }))}
          />
          <TextInput
            style={[styles.configInput, { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border, color: COLORS.textPrimary }]}
            placeholder="Phone Number (optional)"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="phone-pad"
            value={draftSupport.phone}
            onChangeText={(t) => setDraftSupport((p) => ({ ...p, phone: t }))}
          />
          <TextInput
            style={[styles.configInput, { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border, color: COLORS.textPrimary }]}
            placeholder="Verified Email (optional)"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={draftSupport.email}
            onChangeText={(t) => setDraftSupport((p) => ({ ...p, email: t }))}
          />
          <TextInput
            style={[styles.configInput, { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border, color: COLORS.textPrimary }]}
            placeholder="Hours / Location (optional)"
            placeholderTextColor={COLORS.textMuted}
            value={draftSupport.hours}
            onChangeText={(t) => setDraftSupport((p) => ({ ...p, hours: t }))}
          />

          <TouchableOpacity
            onPress={handleSaveCampusConfig}
            activeOpacity={0.85}
            style={{ marginBottom: 10, marginTop: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Save campus support details"
          >
            <LinearGradient
              colors={ctaGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText} maxFontSizeMultiplier={1.2}>
                Save Details
              </Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: COLORS.border }]}
            onPress={() => setShowConfigModal(false)}
            activeOpacity={0.8}
          >
            <Text style={[styles.secondaryBtnText, { color: COLORS.textPrimary }]} maxFontSizeMultiplier={1.2}>
              Cancel
            </Text>
          </TouchableOpacity>
        </ScrollView>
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
  configInput: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    marginBottom: 10,
  },
});