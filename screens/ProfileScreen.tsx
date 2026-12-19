import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Animated,
  Linking,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { RADIUS, useTheme, AmbientBackground } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';
import SpringModal from '../components/SpringModal';
import { useTour } from '../context/TourContext';
import TrustedContactsSection from '../components/TrustedContactsSection';
import AnimatedSwitch from '../components/AnimatedSwitch';
import AnimatedCountUp from '../components/AnimatedCountUp';
import {
  saveTrialFeedback,
  trackTrialAction,
  TrialFeedbackCategory,
  TrialFeedbackScreen,
  TrialFeedbackSeverity,
} from '../utils/trialTelemetry';
import {
  SENSITIVE_STORAGE_KEYS,
  eraseAllUserData,
  getSensitiveItem,
  setSensitiveItem,
} from '../utils/secureStorage';
import {
  getPrivacyConsent,
  setOnboardingCompleted,
  setPrivacyConsent,
} from '../utils/privacyConsent';
import {
  formatReminderTime,
  getNotificationPreferences,
  setDailyRemindersEnabled,
  setReminderTime,
  setWellbeingPromptsEnabled,
} from '../utils/notificationService';
import {
  exitDemoMode,
  isDemoModeActive,
  isDemoToolsAllowed,
  loadActiveCheckins,
  loadDemoPreset,
  saveActiveCheckins,
} from '../utils/demoData';
import { deleteManagedPhotoFile } from '../utils/photoStorage';
import {
  CustomEmergencyContact,
  NON_CLINICAL_DISCLAIMER,
  VERIFIED_NATIONAL_HELPLINES,
  getCustomEmergencyContacts,
} from '../utils/supportConfig';
import { useResponsiveLayout } from '../utils/responsive';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

interface DayEntryGroup {
  dateKey: string;
  label: string;
  count: number;
}

const getLocalDateKeyFromValue = (rawDate: any): string | null => {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDisplayDateKey = (dateKey: string): string => {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateKey;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const TactilePress = ({
  children,
  onPress,
  style,
  reduceMotion = false,
  scaleTo = 0.975,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityState,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: any;
  reduceMotion?: boolean;
  scaleTo?: number;
  accessibilityRole?: any;
  accessibilityLabel?: string;
  accessibilityState?: any;
}) => {
  const pressAnim = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    if (reduceMotion) return;
    Animated.spring(pressAnim, {
      toValue: scaleTo,
      friction: 6.5,
      tension: 165,
      useNativeDriver: true,
    }).start();
  };

  const onPressOut = () => {
    if (reduceMotion) return;
    Animated.spring(pressAnim, {
      toValue: 1,
      friction: 5.5,
      tension: 135,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: pressAnim }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={0.85}
        style={style}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
};

const GlassIcon = ({
  name,
  color,
  bgColor,
  borderColor,
  size = 20,
  isSolid = false,
}: {
  name: any;
  color: string;
  bgColor: string;
  borderColor: string;
  size?: number;
  isSolid?: boolean;
}) => (
  <View
    style={[
      styles.glassIconContainer,
      {
        backgroundColor: bgColor,
        borderColor,
      },
    ]}
  >
    {isSolid ? (
      <Ionicons name={name} size={size} color={color} />
    ) : (
      <Feather name={name} size={size} color={color} />
    )}
  </View>
);

export default function ProfileScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, horizontalPadding, contentMaxWidth } = useResponsiveLayout();
  const { startTour } = useTour();

  const [nickname, setNickname] = useState('Explorer');
  const [stats, setStats] = useState({ checkins: 0, reflections: 0, positive: 0 });
  const [dayGroups, setDayGroups] = useState<DayEntryGroup[]>([]);
  const [selectedDayToDelete, setSelectedDayToDelete] = useState<DayEntryGroup | null>(null);
  const [showDeleteDayModal, setShowDeleteDayModal] = useState(false);
  const [notifsEnabled, setNotifsEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(20);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [draftHour12, setDraftHour12] = useState(8);
  const [draftMinute, setDraftMinute] = useState(0);
  const [draftPeriod, setDraftPeriod] = useState<'AM' | 'PM'>('PM');
  const [wellbeingPromptsEnabled, setWellbeingPromptsEnabledState] = useState(true);
  const [telemetryConsent, setTelemetryConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState('');

  const [showRestartWarning, setShowRestartWarning] = useState(false);
  const [showEraseWarning, setShowEraseWarning] = useState(false);
  const [showAdvancedSampleModal, setShowAdvancedSampleModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [emergencyVisible, setEmergencyVisible] = useState(false);
  const [trustedContacts, setTrustedContacts] = useState<CustomEmergencyContact[]>([]);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState<number>(0);
  const [feedbackCategory, setFeedbackCategory] =
    useState<TrialFeedbackCategory>('Feature Idea');
  const [feedbackScreen, setFeedbackScreen] =
    useState<TrialFeedbackScreen>('General');
  const [feedbackSeverity, setFeedbackSeverity] =
    useState<TrialFeedbackSeverity>('Minor');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [popupNotice, setPopupNotice] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({ visible: false, title: '', message: '' });

  const animBg = useRef(new Animated.Value(0)).current;
  const animHeader = useRef(new Animated.Value(1)).current;
  const animIdCard = useRef(new Animated.Value(1)).current;
  const animStats = useRef(new Animated.Value(1)).current;
  const animToolkit = useRef(new Animated.Value(1)).current;
  const animSettings = useRef(new Animated.Value(1)).current;
  const animErase = useRef(new Animated.Value(1)).current;
  const themeSwitchAnim = useRef(new Animated.Value(isDark ? 1 : 0)).current;

  const showNotice = (title: string, message: string) => {
    setPopupNotice({ visible: true, title, message });
  };

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(enabled)
    );
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    themeSwitchAnim.setValue(isDark ? 1 : 0);
  }, [isDark, themeSwitchAnim]);

  const applyCheckinRecordsState = useCallback((records: any[]) => {
    if (!Array.isArray(records) || records.length === 0) {
      setStats({ checkins: 0, reflections: 0, positive: 0 });
      setDayGroups([]);
      return;
    }

    setStats({
      checkins: records.length,
      reflections: records.filter((r: any) => r && r.note && r.note.trim().length > 0).length,
      positive: records.filter((r: any) => r && (r.mood >= 4 || r.type === 'photo')).length,
    });

    const countsByDay = new Map<string, number>();
    records.forEach((record: any) => {
      const key = getLocalDateKeyFromValue(record?.date) || 'Unknown Date';
      countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    });

    const grouped: DayEntryGroup[] = Array.from(countsByDay.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, count]) => ({
        dateKey,
        label: dateKey === 'Unknown Date' ? 'Undated Entries' : formatDisplayDateKey(dateKey),
        count,
      }));

    setDayGroups(grouped);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [savedName, records, notifPrefs, consent, demo, savedContacts] = await Promise.all([
        getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME),
        loadActiveCheckins(),
        getNotificationPreferences(),
        getPrivacyConsent(),
        isDemoModeActive(),
        getCustomEmergencyContacts(),
      ]);

      if (savedName) {
        setNickname(savedName);
        setTempName(savedName);
      }

      setNotifsEnabled(notifPrefs.dailyRemindersEnabled);
      setReminderHour(notifPrefs.reminderHour);
      setReminderMinute(notifPrefs.reminderMinute);
      setWellbeingPromptsEnabledState(notifPrefs.wellbeingPromptsEnabled);
      setTelemetryConsent(consent.telemetryConsent);
      setAiConsent(consent.aiSummaryConsent);
      setDemoMode(demo);
      setTrustedContacts(savedContacts);

      applyCheckinRecordsState(Array.isArray(records) ? records : []);
    } catch (error) {
      console.error('Failed to load profile data:', error);
    }
  }, [applyCheckinRecordsState]);

  useFocusEffect(
    useCallback(() => {
      loadData();

      const sectionAnims = [
        animHeader,
        animIdCard,
        animStats,
        animToolkit,
        animSettings,
        animErase,
      ];

      if (reduceMotion) {
        animBg.setValue(0);
        sectionAnims.forEach((a) => a.setValue(1));
      } else {
        const startX = globalNavDirection === 'right' ? width * 0.08 : -width * 0.08;
        sectionAnims.forEach((a) => a.setValue(0));
        animBg.setValue(startX);

        Animated.parallel([
          Animated.spring(animBg, {
            toValue: 0,
            friction: 9.5,
            tension: 48,
            useNativeDriver: true,
          }),
          Animated.stagger(
            80,
            sectionAnims.map((a) =>
              Animated.spring(a, {
                toValue: 1,
                friction: 8.5,
                tension: 65,
                useNativeDriver: true,
              })
            )
          ),
        ]).start();
      }

      return () => {
        setEmergencyVisible(false);
        setIsEditing(false);
        setShowRestartWarning(false);
        setShowEraseWarning(false);
        setShowAdvancedSampleModal(false);
        setShowPrivacyModal(false);
        setShowTimeModal(false);
        setShowDeleteDayModal(false);
        setSelectedDayToDelete(null);
        setShowFeedbackModal(false);
        setPopupNotice((prev) => ({ ...prev, visible: false }));
      };
    }, [
      loadData,
      reduceMotion,
      width,
      animBg,
      animHeader,
      animIdCard,
      animStats,
      animToolkit,
      animSettings,
      animErase,
    ])
  );

  const handleSaveName = async () => {
    const trimmed = tempName.trim();
    if (trimmed) {
      try {
        await setSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME, trimmed);
        setNickname(trimmed);
        setTempName(trimmed);
        setIsEditing(false);
        trackTrialAction('profile_name_updated');
      } catch (error) {
        console.error('Failed to save nickname:', error);
        showNotice('Save Failed', 'Could not update your nickname. Please try again.');
      }
    }
  };

  const handleThemeToggle = (e: any) => {
    triggerSelectionHaptic();
    const { pageX, pageY } = e.nativeEvent;
    const nextTheme = isDark ? 'light' : 'dark';
    toggleTheme(pageX, pageY);
    trackTrialAction('theme_toggled', { theme: nextTheme });

    if (!reduceMotion) {
      Animated.sequence([
        Animated.timing(themeSwitchAnim, { toValue: 0.5, duration: 120, useNativeDriver: true }),
        Animated.timing(themeSwitchAnim, {
          toValue: isDark ? 0 : 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  };

  const handleNotifs = async () => {
    triggerSelectionHaptic();
    const next = !notifsEnabled;
    const result = await setDailyRemindersEnabled(next);
    setNotifsEnabled(result.prefs.dailyRemindersEnabled);
    trackTrialAction('notifications_toggled', { enabled: result.prefs.dailyRemindersEnabled });

    if (!result.permissionGranted) {
      showNotice(
        'Permission Needed',
        result.errorMessage || 'Notification permission was denied in system settings.'
      );
      return;
    }

    if (result.errorMessage) {
      showNotice('Notifications', result.errorMessage);
      return;
    }
  };

  const openTimePicker = () => {
    triggerSelectionHaptic();
    const period: 'AM' | 'PM' = reminderHour >= 12 ? 'PM' : 'AM';
    const hour12 = reminderHour % 12 === 0 ? 12 : reminderHour % 12;
    const snappedMin = (Math.round(reminderMinute / 15) * 15) % 60;
    setDraftHour12(hour12);
    setDraftMinute(snappedMin);
    setDraftPeriod(period);
    setShowTimeModal(true);
  };

  const handleSaveReminderTime = async () => {
    triggerSelectionHaptic();
    const hour24 = (draftHour12 % 12) + (draftPeriod === 'PM' ? 12 : 0);
    const result = await setReminderTime(hour24, draftMinute);
    setReminderHour(result.prefs.reminderHour);
    setReminderMinute(result.prefs.reminderMinute);
    setShowTimeModal(false);
    trackTrialAction('notification_time_updated', {
      hour: result.prefs.reminderHour,
      minute: result.prefs.reminderMinute,
    });
    if (result.errorMessage) {
      showNotice('Notifications', result.errorMessage);
    }
  };

  const handleToggleWellbeingPrompts = async () => {
    triggerSelectionHaptic();
    const next = !wellbeingPromptsEnabled;
    const updated = await setWellbeingPromptsEnabled(next);
    setWellbeingPromptsEnabledState(updated.wellbeingPromptsEnabled);
  };

  const handleToggleTelemetryConsent = async () => {
    triggerSelectionHaptic();
    const next = !telemetryConsent;
    const updated = await setPrivacyConsent({ telemetryConsent: next });
    setTelemetryConsent(updated.telemetryConsent);
  };

  const handleToggleAiConsent = async () => {
    triggerSelectionHaptic();
    const next = !aiConsent;
    const updated = await setPrivacyConsent({ aiSummaryConsent: next });
    setAiConsent(updated.aiSummaryConsent);
  };

  const handleDeleteDayEntries = async (dayGroup: DayEntryGroup) => {
    try {
      const safeList = await loadActiveCheckins();

      const toDelete = safeList.filter((record: any) => {
        const recordDayKey = getLocalDateKeyFromValue(record?.date) || 'Unknown Date';
        return recordDayKey === dayGroup.dateKey;
      });
      await Promise.all(toDelete.map((r: any) => deleteManagedPhotoFile(r?.imageUri)));

      const remaining = safeList.filter((record: any) => {
        const recordDayKey = getLocalDateKeyFromValue(record?.date) || 'Unknown Date';
        return recordDayKey !== dayGroup.dateKey;
      });

      await saveActiveCheckins(remaining);
      applyCheckinRecordsState(remaining);
      setSelectedDayToDelete(null);
      setShowDeleteDayModal(false);
      await trackTrialAction('day_entries_deleted', {
        deletedCount: dayGroup.count,
      });

      showNotice(
        'Day Entries Deleted',
        `Removed ${dayGroup.count} ${dayGroup.count === 1 ? 'entry' : 'entries'} for ${dayGroup.label}.`
      );
    } catch (error) {
      console.error('Failed to delete day entries:', error);
      showNotice('Error', 'Could not delete entries for that day. Please try again.');
    }
  };

  const handleSendTrialFeedback = async () => {
    const trimmed = feedbackMessage.trim();
    if ((trimmed.length < 3 && feedbackRating === 0) || isSendingFeedback) {
      if (trimmed.length < 3 && feedbackRating === 0) {
        showNotice(
          'Add Details',
          'Please select a star rating or write at least 3 characters before sending.'
        );
      }
      return;
    }

    setIsSendingFeedback(true);
    try {
      const res = await saveTrialFeedback({
        rating: feedbackRating,
        category: feedbackCategory,
        screen: feedbackScreen,
        severity: feedbackCategory === 'Bug' ? feedbackSeverity : undefined,
        theme: isDark ? 'dark' : 'light',
        message: trimmed || '(Rating only)',
      });
      await trackTrialAction('feedback_submitted', {
        rating: feedbackRating,
        category: feedbackCategory,
        screen: feedbackScreen,
        sentRemote: res.sentRemote,
      });

      setFeedbackRating(0);
      setFeedbackCategory('Feature Idea');
      setFeedbackScreen('General');
      setFeedbackSeverity('Minor');
      setFeedbackMessage('');
      setShowFeedbackModal(false);

      showNotice(
        res.sentRemote ? 'Feedback Submitted' : 'Saved Locally Only',
        res.sentRemote
          ? `Thank you! Your feedback was saved on this device and submitted remotely (${res.totalStored} stored locally).`
          : `Your feedback was saved locally on this device (${res.totalStored} stored), but could not be sent remotely${res.remoteError ? ': ' + res.remoteError : '.'}`
      );
    } catch (err: any) {
      showNotice(
        'Feedback Not Sent',
        err?.message || 'Could not save feedback right now. Please try again.'
      );
    } finally {
      setIsSendingFeedback(false);
      triggerSuccessHaptic();
    }
  };

  const dialNumber = async (phoneNumber: string, label: string) => {
    const url = 'tel:' + phoneNumber;
    trackTrialAction('emergency_dial_tapped', { label });
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showNotice(label, 'Dial ' + phoneNumber + ' from your phone app.');
      }
    } catch {
      showNotice(label, 'Dial ' + phoneNumber + ' from your phone app.');
    }
  };

  const handleEraseData = async () => {
    if (isErasing) return;
    setIsErasing(true);
    try {
      const result = await eraseAllUserData();
      if (!result.success) {
        setShowEraseWarning(false);
        showNotice(
          'Deletion Incomplete',
          `Some items could not be removed (${result.failedSteps.join(', ')}). Please try again.`
        );
        return;
      }
      setShowEraseWarning(false);
      navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
    } catch (error) {
      console.error('Failed to erase app data:', error);
      setShowEraseWarning(false);
      showNotice('Deletion Failed', 'Could not erase all local data. Please try again.');
    } finally {
      setIsErasing(false);
    }
  };

  const handleLoadEarlyWarningSample = async () => {
    try {
      await loadDemoPreset('early_warning', nickname);
      setShowAdvancedSampleModal(false);
      await loadData();
      showNotice(
        'Demo Mode Active',
        'Isolated sample entries loaded for testing. Your real user records are untouched.'
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleLoadRichMediaSample = async () => {
    try {
      await loadDemoPreset('rich_entries', nickname);
      setShowAdvancedSampleModal(false);
      await loadData();
      showNotice(
        'Demo Mode Active',
        'Isolated rich sample entries loaded for testing. Your real user records are untouched.'
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleExitDemoMode = async () => {
    await exitDemoMode();
    await loadData();
    showNotice('Demo Mode Exited', 'Returned to your real local records.');
  };

  const switchRotate = themeSwitchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const switchScale = themeSwitchAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.72, 1],
  });

  const getEntranceStyle = (anim: Animated.Value, distance = 16) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.94, 1],
        }),
      },
    ],
  });

  const topPadding = Math.max(insets.top + 16, 50);
  const bottomPadding = Math.max(insets.bottom, 16) + 124;

  return (
      <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
        <AmbientBackground />

        {/* Safe-area top scrim */}
        <LinearGradient
          colors={[COLORS.backgroundGradient[0], 'transparent']}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top + 14,
            zIndex: 10,
          }}
          pointerEvents="none"
        />

        <Animated.ScrollView
          style={{ flex: 1, transform: [{ translateX: animBg }] }}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: topPadding,
              paddingBottom: bottomPadding,
              paddingHorizontal: horizontalPadding,
              maxWidth: contentMaxWidth,
              width: '100%',
              alignSelf: 'center',
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.headerContainer, getEntranceStyle(animHeader, 10)]}>
          <View style={styles.headerTextCol}>
            <Text
              style={[styles.title, { color: COLORS.textPrimary }]}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.25}
            >
              Profile
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleThemeToggle}
            style={[
              styles.smallAvatar,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <Animated.View
              style={{ transform: [{ rotate: switchRotate }, { scale: switchScale }] }}
            >
              <Feather
                name={isDark ? 'moon' : 'sun'}
                size={20}
                color={isDark ? COLORS.accentAmber : COLORS.primaryAccent}
              />
            </Animated.View>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View
          style={[
            styles.idCard,
            CARD_SHADOW,
            { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            getEntranceStyle(animIdCard, 12),
          ]}
        >
          <View style={styles.idCardLeft}>
            <View
              style={[
                styles.idAvatarWrapper,
                {
                  backgroundColor: COLORS.accentSoft,
                  borderColor: isDark ? COLORS.border : 'transparent',
                },
              ]}
            >
              <Text style={[styles.idAvatarInitials, { color: COLORS.primaryAccent }]}>
                {nickname.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.idName, { color: COLORS.textPrimary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.25}
              >
                {nickname}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.editBtn,
              { backgroundColor: isDark ? COLORS.surfaceElevated : COLORS.accentSoft },
            ]}
            onPress={() => {
              setTempName(nickname);
              setIsEditing(true);
            }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Edit profile name"
          >
            <Feather
              name="edit-2"
              size={16}
              color={isDark ? COLORS.textPrimary : COLORS.primaryAccent}
            />
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={[styles.section, getEntranceStyle(animStats, 12)]}>
          <View
            style={[
              styles.statsRow,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityRole="summary"
          >
            <View style={styles.statCol}>
              <AnimatedCountUp
                value={stats.checkins}
                style={[styles.statNum, { color: COLORS.textPrimary }]}
                reduceMotion={reduceMotion}
                maxFontSizeMultiplier={1.2}
              />
              <Text
                style={[styles.statLabel, { color: COLORS.primaryAccent }]}
                maxFontSizeMultiplier={1.2}
              >
                Check-ins
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: COLORS.border }]} />
            <View style={styles.statCol}>
              <AnimatedCountUp
                value={stats.reflections}
                style={[styles.statNum, { color: COLORS.textPrimary }]}
                reduceMotion={reduceMotion}
                maxFontSizeMultiplier={1.2}
              />
              <Text
                style={[styles.statLabel, { color: COLORS.primaryAccent }]}
                maxFontSizeMultiplier={1.2}
              >
                Reflections
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: COLORS.border }]} />
            <View style={styles.statCol}>
              <AnimatedCountUp
                value={stats.positive}
                style={[styles.statNum, { color: COLORS.textPrimary }]}
                reduceMotion={reduceMotion}
                maxFontSizeMultiplier={1.2}
              />
              <Text
                style={[styles.statLabel, { color: COLORS.accentAmber }]}
                maxFontSizeMultiplier={1.2}
              >
                Positive
              </Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View style={[styles.section, getEntranceStyle(animToolkit, 14)]}>
          <Text
            style={[styles.sectionTitle, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.25}
          >
            Your Wellbeing Toolkit
          </Text>

          <TactilePress
            reduceMotion={reduceMotion}
            onPress={() => navigation.navigate('Breathe')}
            style={[
              styles.toolkitCard,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityLabel="Breathing Exercises. Take a moment, slow down, and find your balance."
          >
            <GlassIcon
              name="wind"
              color={COLORS.primaryAccent}
              bgColor={COLORS.accentSoft}
              borderColor={isDark ? COLORS.accentSoftBorder : 'transparent'}
              size={22}
            />
            <View style={styles.toolkitTextCol}>
              <Text
                style={[styles.toolkitTitle, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.25}
              >
                Breathing Exercises
              </Text>
              <Text
                style={[styles.toolkitDesc, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.25}
              >
                Take a moment. Slow down. Find your balance.
              </Text>
            </View>
          </TactilePress>

          <TactilePress
            reduceMotion={reduceMotion}
            onPress={() => {
              setEmergencyVisible(true);
              trackTrialAction('emergency_contacts_opened');
            }}
            style={[
              styles.toolkitCard,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityLabel="Emergency Contacts. Your trusted support, always within reach."
          >
            <GlassIcon
              name="phone"
              color={COLORS.accentAmber}
              bgColor={COLORS.amberSoft}
              borderColor={isDark ? COLORS.amberSoftBorder : 'transparent'}
              size={22}
            />
            <View style={styles.toolkitTextCol}>
              <Text
                style={[styles.toolkitTitle, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.25}
              >
                Emergency Contacts
              </Text>
              <Text
                style={[styles.toolkitDesc, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.25}
              >
                Your trusted support, always within reach.
              </Text>
            </View>
          </TactilePress>

          <TactilePress
            reduceMotion={reduceMotion}
            onPress={() => setShowFeedbackModal(true)}
            style={[
              styles.toolkitCard,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityLabel="Send Trial Feedback. Share bugs, UI thoughts, or ideas."
          >
            <GlassIcon
              name="message-square"
              color={COLORS.primaryAccent}
              bgColor={COLORS.accentSoft}
              borderColor={isDark ? COLORS.accentSoftBorder : 'transparent'}
              size={22}
            />
            <View style={styles.toolkitTextCol}>
              <Text
                style={[styles.toolkitTitle, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.25}
              >
                Send Trial Feedback
              </Text>
              <Text
                style={[styles.toolkitDesc, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.25}
              >
                Share bugs, UI thoughts, or feature ideas for this trial.
              </Text>
            </View>
          </TactilePress>
        </Animated.View>

        <Animated.View style={[styles.section, getEntranceStyle(animSettings, 14)]}>
          <Text
            style={[styles.sectionTitle, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.25}
          >
            Personal Settings
          </Text>
          <View
            style={[
              styles.settingsGroup,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={handleNotifs}
              accessibilityRole="switch"
              accessibilityState={{ checked: notifsEnabled }}
              accessibilityLabel={'Notifications, currently ' + (notifsEnabled ? 'On' : 'Off')}
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Daily Check-In Reminders
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  {notifsEnabled
                    ? '6 AM, 1 PM, 7 PM, 10 PM + ' + formatReminderTime(reminderHour, reminderMinute)
                    : 'Off · 4 daily + custom (' + formatReminderTime(reminderHour, reminderMinute) + ')'}
                </Text>
              </View>
              <AnimatedSwitch value={notifsEnabled} reduceMotion={reduceMotion} />
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={openTimePicker}
              accessibilityRole="button"
              accessibilityLabel={'Reminder time, currently ' + formatReminderTime(reminderHour, reminderMinute)}
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Reminder Time
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Adjust daily reminder schedule (15-min steps).
                </Text>
              </View>
              <View
                style={[
                  styles.timePillBadge,
                  {
                    backgroundColor: COLORS.amberSoft,
                    borderColor: COLORS.amberSoftBorder,
                  },
                ]}
              >
                <Feather name="clock" size={13} color={COLORS.accentAmber} />
                <Text style={[styles.timePillText, { color: COLORS.accentAmber }]}>
                  {formatReminderTime(reminderHour, reminderMinute)}
                </Text>
              </View>
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={handleToggleWellbeingPrompts}
              accessibilityRole="switch"
              accessibilityState={{ checked: wellbeingPromptsEnabled }}
              accessibilityLabel={'Supportive Wellbeing Prompts, currently ' + (wellbeingPromptsEnabled ? 'On' : 'Off')}
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Wellbeing Support Prompts
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Gentle support resources after multiple low days.
                </Text>
              </View>
              <AnimatedSwitch value={wellbeingPromptsEnabled} reduceMotion={reduceMotion} />
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => startTour('first_time')}
              accessibilityLabel="First-Time App Guide"
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  First-Time App Guide
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Interactive spotlight walkthrough of Equinox’s core tabs.
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={isDark ? COLORS.textMuted : COLORS.primaryAccent}
              />
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => startTour('whats_new')}
              accessibilityLabel="Explore What’s New"
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Explore What’s New (Preview)
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Test the interactive guide for Quote sharing, chart zoom, and Breathing.
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={COLORS.accentAmber}
              />
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => {
                setSelectedDayToDelete(null);
                setShowDeleteDayModal(true);
              }}
              accessibilityLabel="Delete a Day's Entries"
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Delete a Day’s Entries
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  {dayGroups.length > 0
                    ? `Remove check-ins for a specific date (${dayGroups.length} active ${dayGroups.length === 1 ? 'day' : 'days'}).`
                    : 'No saved check-in days to remove yet.'}
                </Text>
              </View>
              <Feather
                name="trash-2"
                size={19}
                color={dayGroups.length > 0 ? COLORS.statusDanger : COLORS.textMuted}
              />
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[
                styles.settingRowGrouped,
                { borderBottomColor: isDark ? COLORS.backgroundPrimary : COLORS.border },
              ]}
              onPress={() => setShowPrivacyModal(true)}
              accessibilityLabel="Privacy and Data"
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Privacy & Data
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Your personal space stays personal.
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={isDark ? COLORS.textMuted : COLORS.primaryAccent}
              />
            </TactilePress>

            <TactilePress
              reduceMotion={reduceMotion}
              scaleTo={0.985}
              style={[styles.settingRowGrouped, { borderBottomWidth: 0 }]}
              onPress={() => setShowRestartWarning(true)}
              accessibilityLabel="Restart Onboarding Setup"
            >
              <View style={styles.settingTextCol}>
                <Text
                  style={[styles.settingTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Restart Onboarding Setup
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Want to personalise Equinox again? Start fresh.
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={isDark ? COLORS.textMuted : COLORS.primaryAccent}
              />
            </TactilePress>
          </View>
        </Animated.View>

        <Animated.View style={[styles.eraseBtnContainer, getEntranceStyle(animErase, 14)]}>
          {isDemoToolsAllowed() && (
            <TouchableOpacity
              onPress={() => (demoMode ? handleExitDemoMode() : setShowAdvancedSampleModal(true))}
              style={styles.bottomLinkTouch}
              accessibilityRole="button"
              accessibilityLabel={demoMode ? 'Exit Demo Mode' : 'Load Demo Sample Data'}
            >
              <Text
                style={[
                  styles.eraseText,
                  { color: demoMode ? COLORS.accentAmber : COLORS.primaryAccent, textDecorationLine: 'none' },
                ]}
                maxFontSizeMultiplier={1.2}
              >
                {demoMode ? 'Exit Demo Mode (Return to Real Data)' : '+ Load Demo Sample Data (Dev)'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => setShowEraseWarning(true)}
            style={styles.bottomLinkTouch}
            accessibilityRole="button"
            accessibilityLabel="Erase all app data"
          >
            <Text
              style={[styles.eraseText, { color: COLORS.statusDanger }]}
              maxFontSizeMultiplier={1.2}
            >
              Erase all app data
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.ScrollView>

      <SpringModal
        visible={showDeleteDayModal}
        onClose={() => {
          setShowDeleteDayModal(false);
          setSelectedDayToDelete(null);
        }}
      >
        <Text style={[styles.modalTitle, { color: COLORS.textPrimary, marginBottom: 4 }]}>
          Delete a Day’s Entries
        </Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 14 }]}>
          {selectedDayToDelete
            ? `Permanently remove ${selectedDayToDelete.count} ${
                selectedDayToDelete.count === 1 ? 'entry' : 'entries'
              } recorded on ${selectedDayToDelete.label}?`
            : 'Choose a date to remove all check-ins and reflections logged on that day.'}
        </Text>

        {selectedDayToDelete ? (
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
              onPress={() => setSelectedDayToDelete(null)}
            >
              <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modalBtnSave,
                {
                  backgroundColor: 'rgba(255, 116, 125, 0.15)',
                  borderWidth: 1,
                  borderColor: COLORS.statusDanger,
                },
              ]}
              onPress={() => handleDeleteDayEntries(selectedDayToDelete)}
            >
              <Text style={[styles.modalBtnSaveText, { color: COLORS.statusDanger }]}>
                Delete Day
              </Text>
            </TouchableOpacity>
          </View>
        ) : dayGroups.length === 0 ? (
          <View
            style={[
              styles.emptyDayBox,
              {
                backgroundColor: COLORS.surfaceElevated,
                borderColor: COLORS.border,
              },
            ]}
          >
            <Text style={[styles.modalDesc, { color: COLORS.textSecondary, textAlign: 'center' }]}>
              No check-in entries found yet. Load sample data or complete a check-in to test this.
            </Text>
          </View>
        ) : (
          <ScrollView
            style={{ maxHeight: 260, marginBottom: 14 }}
            showsVerticalScrollIndicator={false}
          >
            {dayGroups.map((group) => (
              <TouchableOpacity
                key={group.dateKey}
                onPress={() => setSelectedDayToDelete(group)}
                style={[
                  styles.dayRowItem,
                  {
                    backgroundColor: COLORS.surfaceElevated,
                    borderColor: COLORS.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Select ${group.label}, ${group.count} entries`}
              >
                <View>
                  <Text style={[styles.dayRowTitle, { color: COLORS.textPrimary }]}>
                    {group.label}
                  </Text>
                  <Text style={[styles.dayRowSub, { color: COLORS.textSecondary }]}>
                    {group.count} {group.count === 1 ? 'entry' : 'entries'}
                  </Text>
                </View>
                <Feather name="trash-2" size={18} color={COLORS.statusDanger} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {!selectedDayToDelete && (
          <TouchableOpacity
            style={[styles.modalBtnFull, { borderColor: COLORS.border, borderWidth: 1 }]}
            onPress={() => {
              setShowDeleteDayModal(false);
              setSelectedDayToDelete(null);
            }}
          >
            <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>Close</Text>
          </TouchableOpacity>
        )}
      </SpringModal>

      <SpringModal visible={isEditing} onClose={() => setIsEditing(false)}>
        <Text style={[styles.modalTitle, { color: COLORS.textPrimary }]}>Edit Profile Name</Text>
        <TextInput
          style={[
            styles.modalInput,
            {
              backgroundColor: isDark ? COLORS.backgroundPrimary : COLORS.surfaceElevated,
              color: COLORS.textPrimary,
              borderColor: COLORS.border,
            },
          ]}
          value={tempName}
          onChangeText={setTempName}
          autoFocus
          maxLength={28}
          selectionColor={COLORS.accentElectricBlue}
          accessibilityLabel="Profile nickname input"
        />
        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
            onPress={() => setIsEditing(false)}
          >
            <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalBtnSave, { backgroundColor: COLORS.accentElectricBlue }]}
            onPress={handleSaveName}
          >
            <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>Save</Text>
          </TouchableOpacity>
        </View>
      </SpringModal>

      <SpringModal visible={showFeedbackModal} onClose={() => setShowFeedbackModal(false)}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 490 }}
        >
          <Text style={[styles.modalTitle, { color: COLORS.textPrimary, marginBottom: 4 }]}>
            Send Trial Feedback
          </Text>
          <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 16 }]}>
            Help us polish Equinox before public release.
          </Text>

          <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
            OVERALL EXPERIENCE
          </Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= feedbackRating;
              return (
                <TouchableOpacity
                  key={star}
                  onPress={() => setFeedbackRating(star)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={'Rate ' + star + ' out of 5'}
                >
                  <Ionicons
                    name={filled ? 'star' : 'star-outline'}
                    size={28}
                    color={filled ? COLORS.accentAmber : COLORS.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
            FEEDBACK TYPE
          </Text>
          <View style={styles.feedbackChipRow}>
            {(['Bug', 'UI / Layout', 'Feature Idea', 'Other'] as TrialFeedbackCategory[]).map(
              (cat) => {
                const active = feedbackCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setFeedbackCategory(cat)}
                    style={[
                      styles.feedbackChip,
                      {
                        backgroundColor: active
                          ? COLORS.accentElectricBlue
                          : COLORS.surfaceElevated,
                        borderColor: active ? COLORS.accentElectricBlue : COLORS.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackChipText,
                        { color: active ? '#FFFFFF' : COLORS.textSecondary },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              }
            )}
          </View>

          {feedbackCategory === 'Bug' && (
            <>
              <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
                HOW SEVERE IS IT?
              </Text>
              <View style={styles.feedbackChipRow}>
                {(['Minor', 'Annoying', 'Blocker'] as TrialFeedbackSeverity[]).map((sev) => {
                  const active = feedbackSeverity === sev;
                  return (
                    <TouchableOpacity
                      key={sev}
                      onPress={() => setFeedbackSeverity(sev)}
                      style={[
                        styles.feedbackChip,
                        {
                          backgroundColor: active
                            ? COLORS.statusDanger
                            : COLORS.surfaceElevated,
                          borderColor: active ? COLORS.statusDanger : COLORS.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.feedbackChipText,
                          { color: active ? '#FFFFFF' : COLORS.textSecondary },
                        ]}
                      >
                        {sev}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
            WHICH SCREEN?
          </Text>
          <View style={styles.feedbackChipRow}>
            {(
              ['General', 'Home', 'Check-In', 'Insights', 'Breathe', 'Profile'] as TrialFeedbackScreen[]
            ).map((scr) => {
              const active = feedbackScreen === scr;
              return (
                <TouchableOpacity
                  key={scr}
                  onPress={() => setFeedbackScreen(scr)}
                  style={[
                    styles.feedbackChip,
                    {
                      backgroundColor: active
                        ? COLORS.accentSoft
                        : COLORS.surfaceElevated,
                      borderColor: active ? COLORS.primaryAccent : COLORS.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackChipText,
                      { color: active ? COLORS.primaryAccent : COLORS.textSecondary },
                    ]}
                  >
                    {scr}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
            DETAILS
          </Text>
          <TextInput
            style={[
              styles.modalInput,
              {
                backgroundColor: isDark ? COLORS.backgroundPrimary : COLORS.surfaceElevated,
                color: COLORS.textPrimary,
                borderColor: COLORS.border,
                minHeight: 92,
                textAlignVertical: 'top',
                marginTop: 0,
                marginBottom: 8,
              },
            ]}
            placeholder={
              feedbackCategory === 'Bug'
                ? 'What happened, and what did you expect?'
                : feedbackCategory === 'UI / Layout'
                  ? 'Which element looked misaligned or hard to read?'
                  : 'Share your idea or thoughts...'
            }
            placeholderTextColor={COLORS.textMuted}
            value={feedbackMessage}
            onChangeText={setFeedbackMessage}
            multiline
            maxLength={500}
            selectionColor={COLORS.accentElectricBlue}
          />

          <Text style={[styles.feedbackAutoNote, { color: COLORS.textMuted }]}>
            Theme & screen size are attached automatically to help diagnose layout issues.
          </Text>

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
              onPress={() => setShowFeedbackModal(false)}
            >
              <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modalBtnSave,
                {
                  backgroundColor: COLORS.accentElectricBlue,
                  opacity:
                    (feedbackMessage.trim().length === 0 && feedbackRating === 0) ||
                    isSendingFeedback
                      ? 0.55
                      : 1,
                },
              ]}
              disabled={
                (feedbackMessage.trim().length === 0 && feedbackRating === 0) ||
                isSendingFeedback
              }
              onPress={handleSendTrialFeedback}
            >
              <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>
                {isSendingFeedback ? 'Sending...' : 'Send'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SpringModal>

      <SpringModal visible={showRestartWarning} onClose={() => setShowRestartWarning(false)}>
        <Text style={[styles.modalTitle, { color: COLORS.textPrimary }]}>Restart Setup?</Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 20 }]}>
          This will reset your onboarding preferences. Your saved mood history and reflections will NOT be deleted.
        </Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
            onPress={() => setShowRestartWarning(false)}
          >
            <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalBtnSave, { backgroundColor: COLORS.accentElectricBlue }]}
            onPress={async () => {
              setShowRestartWarning(false);
              await setOnboardingCompleted(false);
              navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
            }}
          >
            <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>Restart</Text>
          </TouchableOpacity>
        </View>
      </SpringModal>

      <SpringModal
        visible={showAdvancedSampleModal}
        onClose={() => setShowAdvancedSampleModal(false)}
      >
        <Text style={[styles.modalTitle, { color: COLORS.textPrimary, marginBottom: 15 }]}>
          Load Sample Data
        </Text>

        <TouchableOpacity
          style={[
            styles.modalBtnFull,
            { backgroundColor: COLORS.statusDanger, marginBottom: 10 },
          ]}
          onPress={handleLoadEarlyWarningSample}
        >
          <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>
            Test Early Warning (3 Low Days)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.modalBtnFull,
            { backgroundColor: COLORS.accentElectricBlue, marginBottom: 18 },
          ]}
          onPress={handleLoadRichMediaSample}
        >
          <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>
            Test Rich Entries (Titles & Tags)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowAdvancedSampleModal(false)}
          style={{ paddingVertical: 8 }}
        >
          <Text
            style={{
              color: COLORS.textSecondary,
              textAlign: 'center',
              fontFamily: 'Manrope_700Bold',
            }}
          >
            Cancel
          </Text>
        </TouchableOpacity>
      </SpringModal>

      <SpringModal visible={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} maxWidth={380}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.modalTitle, { color: COLORS.textPrimary }]}>Privacy & Consent</Text>
          <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 12 }]}>
            Equinox encrypts your nickname, mood check-ins, notes, and feedback locally on your device. Private journal notes are never uploaded by default.
          </Text>
          <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 14, fontSize: 12 }]}>
            External providers: Quotes tab uses ZenQuotes & Picsum when online; optional trial telemetry/feedback uses the configured trial webhook; optional AI summaries only run if a proxy endpoint is configured and you opt in.
          </Text>

          <TouchableOpacity
            onPress={handleToggleTelemetryConsent}
            style={[
              styles.dayRowItem,
              {
                backgroundColor: COLORS.surfaceElevated,
                borderColor: telemetryConsent ? COLORS.primaryAccent : COLORS.border,
              },
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: telemetryConsent }}
            accessibilityLabel="Optional trial telemetry consent"
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.dayRowTitle, { color: COLORS.textPrimary }]}>
                Optional Trial Telemetry
              </Text>
              <Text style={[styles.dayRowSub, { color: COLORS.textSecondary }]}>
                Anonymous feature counts only (no notes or nicknames). Turning off deletes your trial ID.
              </Text>
            </View>
            <AnimatedSwitch value={telemetryConsent} reduceMotion={reduceMotion} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleToggleAiConsent}
            style={[
              styles.dayRowItem,
              {
                backgroundColor: COLORS.surfaceElevated,
                borderColor: aiConsent ? COLORS.primaryAccent : COLORS.border,
                marginBottom: 16,
              },
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: aiConsent }}
            accessibilityLabel="Optional external AI summaries consent"
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.dayRowTitle, { color: COLORS.textPrimary }]}>
                Optional External AI Summaries
              </Text>
              <Text style={[styles.dayRowSub, { color: COLORS.textSecondary }]}>
                Off by default (uses local pattern observations). Sends only aggregate mood/tag counts when enabled.
              </Text>
            </View>
            <AnimatedSwitch value={aiConsent} reduceMotion={reduceMotion} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modalBtnFull, { backgroundColor: COLORS.accentElectricBlue }]}
            onPress={() => setShowPrivacyModal(false)}
          >
            <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </SpringModal>

      <SpringModal visible={showEraseWarning} onClose={() => setShowEraseWarning(false)}>
        <Text style={[styles.modalTitle, { color: COLORS.statusDanger }]}>Delete My Data?</Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 20 }]}>
          This permanently deletes your nickname, mood records, notes, saved photo files, local feedback, trial identifiers, encryption keys, and scheduled reminders from this device.{'\n\n'}
          Note: Any feedback or telemetry events you previously chose to send to external trial servers cannot be automatically deleted from remote logs.
        </Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
            onPress={() => setShowEraseWarning(false)}
            disabled={isErasing}
          >
            <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modalBtnSave,
              {
                backgroundColor: 'rgba(255, 116, 125, 0.15)',
                borderWidth: 1,
                borderColor: COLORS.statusDanger,
                opacity: isErasing ? 0.6 : 1,
              },
            ]}
            disabled={isErasing}
            onPress={handleEraseData}
          >
            <Text style={[styles.modalBtnSaveText, { color: COLORS.statusDanger }]}>
              {isErasing ? 'Deleting...' : 'Delete All'}
            </Text>
          </TouchableOpacity>
        </View>
      </SpringModal>

      <SpringModal visible={emergencyVisible} onClose={() => setEmergencyVisible(false)} maxWidth={380}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.modalHeaderRow}>
            <Text style={[styles.modalTitle, { color: COLORS.statusDanger, marginBottom: 0 }]}>
              Emergency & Support Helplines
            </Text>
            <TouchableOpacity
              onPress={() => setEmergencyVisible(false)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close emergency contacts"
            >
              <Feather name="x" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 14 }]}>
            {NON_CLINICAL_DISCLAIMER}
          </Text>

          <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
            MY TRUSTED CONTACTS
          </Text>
          <View style={{ marginBottom: 16 }}>
            <TrustedContactsSection
              contacts={trustedContacts}
              onContactsChange={setTrustedContacts}
              onDial={dialNumber}
              onNotice={showNotice}
            />
          </View>

          <Text style={[styles.feedbackLabel, { color: COLORS.textSecondary }]}>
            NATIONAL HELPLINES
          </Text>
          {VERIFIED_NATIONAL_HELPLINES.map((helpline, idx) => (
            <TouchableOpacity
              key={helpline.id}
              style={[
                styles.helpCard,
                {
                  backgroundColor: COLORS.surfaceElevated,
                  borderColor: COLORS.border,
                  marginBottom: idx === VERIFIED_NATIONAL_HELPLINES.length - 1 ? 0 : 12,
                },
              ]}
              onPress={() => dialNumber(helpline.number, helpline.name)}
              accessibilityRole="button"
              accessibilityLabel={`Call ${helpline.name} ${helpline.displayNumber}`}
            >
              <View style={styles.helpTextCol}>
                <Text style={[styles.helpTitle, { color: COLORS.textPrimary }]}>
                  {helpline.name} ({helpline.displayNumber})
                </Text>
                <Text style={[styles.helpDesc, { color: COLORS.textSecondary }]}>
                  {helpline.description}
                </Text>
              </View>
              <View
                style={[
                  styles.callBtn,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                ]}
              >
                <Feather
                  name={helpline.isEmergency ? 'alert-triangle' : 'phone-call'}
                  size={16}
                  color={COLORS.statusDanger}
                />
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SpringModal>

      <SpringModal
        visible={showTimeModal}
        onClose={() => setShowTimeModal(false)}
      >
        <Text style={[styles.modalTitle, { color: COLORS.textPrimary }]}>
          Reminder Time
        </Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 14 }]}>
          Pick when Equinox sends your daily mood, breathing, or quote reminder.
        </Text>

        <View
          style={[
            styles.timePreviewBox,
            {
              backgroundColor: COLORS.amberSoft,
              borderColor: COLORS.amberSoftBorder,
            },
          ]}
        >
          <Feather name="bell" size={16} color={COLORS.accentAmber} />
          <Text style={[styles.timePreviewText, { color: COLORS.accentAmber }]}>
            {formatReminderTime(
              (draftHour12 % 12) + (draftPeriod === 'PM' ? 12 : 0),
              draftMinute
            )}
          </Text>
        </View>

        <View style={styles.presetTimeRow}>
          {[
            { label: '9:00 AM', hour12: 9, minute: 0, period: 'AM' as const },
            { label: '1:00 PM', hour12: 1, minute: 0, period: 'PM' as const },
            { label: '8:00 PM', hour12: 8, minute: 0, period: 'PM' as const },
            { label: '9:30 PM', hour12: 9, minute: 30, period: 'PM' as const },
          ].map((preset) => {
            const active =
              draftHour12 === preset.hour12 &&
              draftMinute === preset.minute &&
              draftPeriod === preset.period;
            return (
              <TouchableOpacity
                key={preset.label}
                onPress={() => {
                  triggerSelectionHaptic();
                  setDraftHour12(preset.hour12);
                  setDraftMinute(preset.minute);
                  setDraftPeriod(preset.period);
                }}
                style={[
                  styles.presetTimeChip,
                  {
                    backgroundColor: active ? COLORS.accentSoft : COLORS.surfaceElevated,
                    borderColor: active ? COLORS.primaryAccent : COLORS.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetTimeChipText,
                    { color: active ? COLORS.primaryAccent : COLORS.textSecondary },
                  ]}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.timeStepperSection}>
          <View style={styles.timeControlCol}>
            <Text style={[styles.timeControlLabel, { color: COLORS.textSecondary }]}>
              Hour
            </Text>
            <View style={styles.hourStepperRow}>
              <TouchableOpacity
                onPress={() => {
                  triggerSelectionHaptic();
                  setDraftHour12((prev) => (prev === 1 ? 12 : prev - 1));
                }}
                style={[
                  styles.stepperBtn,
                  { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border },
                ]}
                accessibilityLabel="Decrease hour"
              >
                <Feather name="minus" size={16} color={COLORS.textPrimary} />
              </TouchableOpacity>
              <Text style={[styles.stepperValue, { color: COLORS.textPrimary }]}>
                {draftHour12}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  triggerSelectionHaptic();
                  setDraftHour12((prev) => (prev === 12 ? 1 : prev + 1));
                }}
                style={[
                  styles.stepperBtn,
                  { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border },
                ]}
                accessibilityLabel="Increase hour"
              >
                <Feather name="plus" size={16} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.timeControlCol}>
            <Text style={[styles.timeControlLabel, { color: COLORS.textSecondary }]}>
              AM / PM
            </Text>
            <View style={styles.periodToggleRow}>
              {(['AM', 'PM'] as const).map((period) => {
                const active = draftPeriod === period;
                return (
                  <TouchableOpacity
                    key={period}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setDraftPeriod(period);
                    }}
                    style={[
                      styles.periodBtn,
                      {
                        backgroundColor: active
                          ? COLORS.accentElectricBlue
                          : COLORS.surfaceElevated,
                        borderColor: active ? COLORS.accentElectricBlue : COLORS.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.periodBtnText,
                        { color: active ? '#FFFFFF' : COLORS.textPrimary },
                      ]}
                    >
                      {period}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        <Text style={[styles.timeControlLabel, { color: COLORS.textSecondary, marginBottom: 8 }]}>
          Minute (15-min steps)
        </Text>
        <View style={styles.minuteGrid}>
          {[0, 15, 30, 45].map((minVal) => {
            const active = draftMinute === minVal;
            return (
              <TouchableOpacity
                key={minVal}
                onPress={() => {
                  triggerSelectionHaptic();
                  setDraftMinute(minVal);
                }}
                style={[
                  styles.minutePill,
                  {
                    backgroundColor: active
                      ? COLORS.accentElectricBlue
                      : COLORS.surfaceElevated,
                    borderColor: active ? COLORS.accentElectricBlue : COLORS.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.minutePillText,
                    { color: active ? '#FFFFFF' : COLORS.textPrimary },
                  ]}
                >
                  :{String(minVal).padStart(2, '0')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
            onPress={() => setShowTimeModal(false)}
          >
            <Text style={[styles.modalBtnCancelText, { color: COLORS.textPrimary }]}>
              Cancel
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalBtnSave, { backgroundColor: COLORS.accentElectricBlue }]}
            onPress={handleSaveReminderTime}
          >
            <Text style={[styles.modalBtnSaveText, { color: '#FFFFFF' }]}>
              Save Time
            </Text>
          </TouchableOpacity>
        </View>
      </SpringModal>

      <SpringModal
        visible={popupNotice.visible}
        onClose={() => setPopupNotice((prev) => ({ ...prev, visible: false }))}
      >
        <Text style={[styles.modalTitle, { color: COLORS.primaryAccent }]}>
          {popupNotice.title}
        </Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 20 }]}>
          {popupNotice.message}
        </Text>
        <TouchableOpacity
          style={[styles.modalBtnFull, { backgroundColor: COLORS.accentElectricBlue }]}
          onPress={() => setPopupNotice((prev) => ({ ...prev, visible: false }))}
        >
          <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>Got it</Text>
        </TouchableOpacity>
      </SpringModal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  headerTextCol: { flex: 1, paddingRight: 20 },
  title: { fontSize: 36, fontFamily: 'Manrope_800ExtraBold', marginBottom: 4 },
  smallAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  idCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginBottom: 32,
  },
  idCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 15, flex: 1, paddingRight: 10 },
  idAvatarWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  idAvatarInitials: { fontSize: 22, fontFamily: 'Manrope_800ExtraBold' },
  idName: { fontSize: 22, fontFamily: 'Manrope_800ExtraBold' },
  editBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 18, fontFamily: 'Manrope_800ExtraBold', marginBottom: 15 },
  statsRow: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    paddingVertical: 20,
    borderWidth: 1,
  },
  statCol: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statDivider: { width: 1, height: '60%', alignSelf: 'center' },
  statNum: { fontSize: 28, fontFamily: 'Manrope_800ExtraBold', marginBottom: 2 },
  statLabel: { fontSize: 12, fontFamily: 'Manrope_600SemiBold' },
  toolkitCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 15,
    alignItems: 'center',
    borderWidth: 1,
  },
  glassIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
    borderWidth: 1,
  },
  toolkitTextCol: { flex: 1 },
  toolkitTitle: { fontSize: 16, fontFamily: 'Manrope_700Bold', marginBottom: 2 },
  toolkitDesc: { fontSize: 13, fontFamily: 'Manrope_500Medium', lineHeight: 20 },
  settingsGroup: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRowGrouped: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  settingTextCol: { flex: 1, paddingRight: 15 },
  settingTitle: { fontSize: 16, fontFamily: 'Manrope_700Bold', marginBottom: 2 },
  settingDesc: { fontSize: 13, fontFamily: 'Manrope_500Medium', lineHeight: 20 },
  chevronText: { fontSize: 14, fontFamily: 'Manrope_700Bold' },
  dayRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  dayRowTitle: {
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 2,
  },
  dayRowSub: {
    fontSize: 12,
    fontFamily: 'Manrope_500Medium',
  },
  emptyDayBox: {
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  eraseBtnContainer: { marginTop: 10, alignItems: 'center', gap: 10 },
  bottomLinkTouch: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  eraseText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    textDecorationLine: 'underline',
  },
  feedbackLabel: {
    fontSize: 10.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1,
    marginBottom: 8,
  },
  starRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  feedbackAutoNote: {
    fontSize: 11,
    fontFamily: 'Manrope_500Medium',
    marginBottom: 16,
    lineHeight: 16,
  },
  feedbackChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  feedbackChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  feedbackChipText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: { fontSize: 20, fontFamily: 'Manrope_800ExtraBold', marginBottom: 10 },
  modalDesc: { fontSize: 14, fontFamily: 'Manrope_500Medium', lineHeight: 22 },
  modalInput: {
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: RADIUS.md,
    fontSize: 16,
    fontFamily: 'Manrope_600SemiBold',
    borderWidth: 1,
    marginBottom: 25,
    marginTop: 15,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 15 },
  modalBtnCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  modalBtnCancelText: { fontFamily: 'Manrope_700Bold', fontSize: 15 },
  modalBtnSave: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  modalBtnFull: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  modalBtnSaveText: { fontFamily: 'Manrope_700Bold', fontSize: 15 },
  helpCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    padding: 18,
    marginBottom: 15,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  helpTextCol: { flex: 1, paddingRight: 15 },
  helpTitle: { fontFamily: 'Manrope_700Bold', fontSize: 16, marginBottom: 4 },
  helpDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13 },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  timePillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  timePillText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  timePreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  timePreviewText: {
    fontSize: 22,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.4,
  },
  presetTimeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  presetTimeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  presetTimeChipText: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
  },
  timeStepperSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  timeControlCol: {
    flex: 1,
  },
  timeControlLabel: {
    fontSize: 11,
    fontFamily: 'Manrope_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  hourStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperValue: {
    fontSize: 18,
    fontFamily: 'Manrope_800ExtraBold',
    minWidth: 28,
    textAlign: 'center',
  },
  periodToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  periodBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodBtnText: {
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  minuteGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  minutePill: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  minutePillText: {
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
});