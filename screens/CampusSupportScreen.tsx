import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Linking,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
  BackHandler,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import {
  CampusSupportConfig,
  DEFAULT_CAMPUS_SUPPORT,
  getCampusSupportConfig,
  isCampusSupportConfigured,
  saveCampusSupportConfig,
} from '../utils/supportConfig';
import { triggerImpactHaptic, triggerSuccessHaptic } from '../utils/haptics';

export default function CampusSupportScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [campusSupport, setCampusSupport] = useState<CampusSupportConfig>(DEFAULT_CAMPUS_SUPPORT);
  const [draftSupport, setDraftSupport] = useState<CampusSupportConfig>(DEFAULT_CAMPUS_SUPPORT);
  const [isEditing, setIsEditing] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const animHeader = useRef(new Animated.Value(0)).current;
  const animCard = useRef(new Animated.Value(0)).current;
  const animActions = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);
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

  const showBanner = (msg: string) => {
    setStatusBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setStatusBanner(null), 3200);
  };

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return true;
    const allAnims = [animHeader, animCard, animActions];
    if (reduceMotion) {
      navigation.goBack();
      return true;
    }
    isClosingRef.current = true;
    Animated.stagger(
      36,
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
  }, [reduceMotion, navigation, animHeader, animCard, animActions]);

  useFocusEffect(
    useCallback(() => {
      isClosingRef.current = false;
      getCampusSupportConfig()
        .then((cfg) => {
          setCampusSupport(cfg);
          setDraftSupport(cfg);
          setIsEditing(!isCampusSupportConfigured(cfg));
        })
        .catch(() => {});

      const allAnims = [animHeader, animCard, animActions];
      if (reduceMotion) {
        allAnims.forEach((a) => a.setValue(1));
      } else {
        allAnims.forEach((a) => a.setValue(0));
        Animated.stagger(
          58,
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
    }, [reduceMotion, handleClose, animHeader, animCard, animActions])
  );

  const openExternalUrl = async (url: string, fallbackMsg: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showBanner(fallbackMsg);
      }
    } catch {
      showBanner(fallbackMsg);
    }
  };

  const handleRequestAppointmentEmail = () => {
    if (!campusSupport.email.trim()) return;
    triggerImpactHaptic('light');
    const subject = encodeURIComponent('Student Wellbeing Support Inquiry');
    const body = encodeURIComponent(
      `Hello ${campusSupport.centerName || 'Student Support Team'},\n\nI would like to inquire about available student support or counseling sessions.\n\nPreferred day/time: \n`
    );
    openExternalUrl(
      'mailto:' +
        encodeURIComponent(campusSupport.email.trim()) +
        '?subject=' +
        subject +
        '&body=' +
        body,
      `Email app unavailable. Reach out to ${campusSupport.email.trim()}`
    );
  };

  const handleSave = async () => {
    triggerImpactHaptic('light');
    try {
      const saved = await saveCampusSupportConfig(draftSupport);
      setCampusSupport(saved);
      setDraftSupport(saved);
      const configured = isCampusSupportConfigured(saved);
      setIsEditing(!configured);
      triggerSuccessHaptic();
      showBanner(
        configured
          ? 'Campus support details saved locally.'
          : 'Campus support details cleared.'
      );
    } catch {
      showBanner('Could not save campus details. Please try again.');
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

  const campusConfigured = isCampusSupportConfigured(campusSupport);
  const topPadding = Math.max(insets.top + 12, 24);
  const bottomPadding = Math.max(insets.bottom + 24, 36);
  const ctaGradient = isDark
    ? ([COLORS.accentElectricBlue, COLORS.accentElectricBlue] as const)
    : COLORS.breathingGradient;

  return (
    <View style={styles.container}>
      <AmbientBackground />

      <View style={styles.flex}>
        <Animated.View style={[styles.header, { paddingTop: topPadding }, getAnimStyle(animHeader, 10)]}>
          <TouchableOpacity
            onPress={handleClose}
            style={[
              styles.backBtn,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Feather name="arrow-left" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: COLORS.textPrimary }]}>
            Campus Support
          </Text>
          <View style={styles.headerSpacer} />
        </Animated.View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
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
                <Feather name="check-circle" size={16} color={COLORS.accentAmber} />
                <Text style={[styles.bannerText, { color: COLORS.textPrimary }]}>
                  {statusBanner}
                </Text>
              </View>
            )}

            {campusConfigured && !isEditing && (
              <Animated.View
                style={[
                  styles.card,
                  CARD_SHADOW,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                  getAnimStyle(animCard, 14),
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View
                    style={[
                      styles.iconBadge,
                      {
                        backgroundColor: COLORS.accentSoft,
                        borderColor: isDark ? COLORS.accentSoftBorder : 'transparent',
                      },
                    ]}
                  >
                    <Feather name="home" size={20} color={COLORS.primaryAccent} />
                  </View>
                  <View style={styles.cardHeaderText}>
                    <Text style={[styles.cardTitle, { color: COLORS.textPrimary }]}>
                      {campusSupport.centerName}
                    </Text>
                    <Text style={[styles.cardSubtitle, { color: COLORS.textSecondary }]}>
                      {campusSupport.hours || 'Verified institutional support details'}
                    </Text>
                  </View>
                </View>

                <Animated.View style={[styles.actionsGap, getAnimStyle(animActions, 12)]}>
                  {Boolean(campusSupport.phone.trim()) && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        triggerImpactHaptic('light');
                        openExternalUrl(
                          'tel:' + campusSupport.phone.trim(),
                          `Call ${campusSupport.phone.trim()} from your phone app.`
                        );
                      }}
                    >
                      <LinearGradient
                        colors={ctaGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.primaryBtn}
                      >
                        <Feather name="phone-call" size={16} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>
                          Call {campusSupport.phone.trim()}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  )}

                  {Boolean(campusSupport.email.trim()) && (
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { borderColor: COLORS.border }]}
                      onPress={handleRequestAppointmentEmail}
                    >
                      <Feather name="mail" size={16} color={COLORS.primaryAccent} />
                      <Text style={[styles.secondaryBtnText, { color: COLORS.textPrimary }]}>
                        Email {campusSupport.email.trim()}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {Boolean(campusSupport.notes.trim()) && (
                    <View
                      style={[
                        styles.notesBox,
                        {
                          backgroundColor: COLORS.surfaceElevated,
                          borderColor: COLORS.border,
                        },
                      ]}
                    >
                      <Text style={[styles.notesText, { color: COLORS.textSecondary }]}>
                        {campusSupport.notes.trim()}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[styles.editLinkBtn, { borderColor: COLORS.border }]}
                    onPress={() => {
                      setDraftSupport(campusSupport);
                      setIsEditing(true);
                    }}
                  >
                    <Feather name="edit-2" size={14} color={COLORS.textSecondary} />
                    <Text style={[styles.editLinkText, { color: COLORS.textSecondary }]}>
                      Edit Campus Details
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
              </Animated.View>
            )}

            {isEditing && (
              <Animated.View
                style={[
                  styles.card,
                  CARD_SHADOW,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                  getAnimStyle(animCard, 14),
                ]}
              >
                <Text style={[styles.sectionTitle, { color: COLORS.textPrimary }]}>
                  {campusConfigured ? 'Edit Campus Support' : 'Add Campus Support'}
                </Text>
                <Text style={[styles.sectionDesc, { color: COLORS.textSecondary }]}>
                  Save your university or college wellness center’s verified contact details locally on this device.
                </Text>

                <Text style={[styles.inputLabel, { color: COLORS.textSecondary }]}>
                  Center / Office Name
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: COLORS.border,
                      color: COLORS.textPrimary,
                    },
                  ]}
                  placeholder="e.g. Student Wellness Center"
                  placeholderTextColor={COLORS.textMuted}
                  value={draftSupport.centerName}
                  onChangeText={(text) =>
                    setDraftSupport((prev) => ({ ...prev, centerName: text }))
                  }
                />

                <Text style={[styles.inputLabel, { color: COLORS.textSecondary }]}>
                  Support Email
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: COLORS.border,
                      color: COLORS.textPrimary,
                    },
                  ]}
                  placeholder="wellness@university.edu"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={draftSupport.email}
                  onChangeText={(text) =>
                    setDraftSupport((prev) => ({ ...prev, email: text }))
                  }
                />

                <Text style={[styles.inputLabel, { color: COLORS.textSecondary }]}>
                  Phone Number
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: COLORS.border,
                      color: COLORS.textPrimary,
                    },
                  ]}
                  placeholder="+91 ..."
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="phone-pad"
                  value={draftSupport.phone}
                  onChangeText={(text) =>
                    setDraftSupport((prev) => ({ ...prev, phone: text }))
                  }
                />

                <Text style={[styles.inputLabel, { color: COLORS.textSecondary }]}>
                  Location / Notes (Optional)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: COLORS.border,
                      color: COLORS.textPrimary,
                    },
                  ]}
                  placeholder="Building, room, or appointment notes"
                  placeholderTextColor={COLORS.textMuted}
                  value={draftSupport.notes}
                  onChangeText={(text) =>
                    setDraftSupport((prev) => ({ ...prev, notes: text }))
                  }
                />

                <Text style={[styles.inputLabel, { color: COLORS.textSecondary }]}>
                  Office Hours
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: COLORS.border,
                      color: COLORS.textPrimary,
                    },
                  ]}
                  placeholder="Mon–Fri · 9:00 AM – 5:00 PM"
                  placeholderTextColor={COLORS.textMuted}
                  value={draftSupport.hours}
                  onChangeText={(text) =>
                    setDraftSupport((prev) => ({ ...prev, hours: text }))
                  }
                />

                <Animated.View style={[styles.formActions, getAnimStyle(animActions, 12)]}>
                  {campusConfigured && (
                    <TouchableOpacity
                      style={[styles.cancelBtn, { borderColor: COLORS.border }]}
                      onPress={() => {
                        setDraftSupport(campusSupport);
                        setIsEditing(false);
                      }}
                    >
                      <Text style={[styles.cancelBtnText, { color: COLORS.textPrimary }]}>
                        Cancel
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: COLORS.accentElectricBlue }]}
                    onPress={handleSave}
                  >
                    <Text style={styles.saveBtnText}>Save Details</Text>
                  </TouchableOpacity>
                </Animated.View>
              </Animated.View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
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
    fontSize: 20,
    fontFamily: 'Manrope_800ExtraBold',
  },
  headerSpacer: { width: 42 },
  scrollContent: {
    paddingHorizontal: SPACING.md + 4,
    paddingTop: 8,
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Manrope_600SemiBold',
  },
  card: {
    borderRadius: RADIUS.xl,
    padding: 20,
    borderWidth: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 14,
  },
  cardHeaderText: { flex: 1 },
  cardTitle: {
    fontSize: 17,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 3,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
  },
  actionsGap: { gap: 10 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: RADIUS.md,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'Manrope_700Bold',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: 'Manrope_600SemiBold',
  },
  notesBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  notesText: {
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 19,
  },
  editLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginTop: 4,
  },
  editLinkText: {
    fontSize: 13,
    fontFamily: 'Manrope_600SemiBold',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 6,
  },
  sectionDesc: {
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 19,
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 11.5,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    marginBottom: 14,
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
  },
});
