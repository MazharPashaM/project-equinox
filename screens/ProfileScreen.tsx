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
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather, Ionicons } from '@expo/vector-icons';
import { RADIUS, useTheme, AmbientBackground } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';
import SpringModal from '../components/SpringModal';
import {
  saveTrialFeedback,
  trackTrialAction,
  TrialFeedbackCategory,
  TrialFeedbackScreen,
  TrialFeedbackSeverity,
} from '../utils/trialTelemetry';

const NOTIFS_STORAGE_KEY = 'equinox_notifs_enabled';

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
  const { width } = useWindowDimensions();

  const [nickname, setNickname] = useState('Explorer');
  const [stats, setStats] = useState({ checkins: 0, reflections: 0, positive: 0 });
  const [notifsEnabled, setNotifsEnabled] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState('');

  const [showRestartWarning, setShowRestartWarning] = useState(false);
  const [showEraseWarning, setShowEraseWarning] = useState(false);
  const [showAdvancedSampleModal, setShowAdvancedSampleModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [emergencyVisible, setEmergencyVisible] = useState(false);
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

  const loadData = useCallback(async () => {
    try {
      const [savedNamePair, existingDataPair, notifsPair] = await AsyncStorage.multiGet([
        'equinox_nickname',
        'equinox_checkins',
        NOTIFS_STORAGE_KEY,
      ]);

      const savedName = savedNamePair[1];
      if (savedName) {
        setNickname(savedName);
        setTempName(savedName);
      }

      if (notifsPair[1] !== null) {
        setNotifsEnabled(notifsPair[1] === 'true');
      }

      const existingData = existingDataPair[1];
      if (existingData) {
        const records = JSON.parse(existingData);
        if (Array.isArray(records)) {
          setStats({
            checkins: records.length,
            reflections: records.filter((r: any) => r.note && r.note.trim().length > 0).length,
            positive: records.filter((r: any) => r.mood >= 4 || r.type === 'photo').length,
          });
          return;
        }
      }
      setStats({ checkins: 0, reflections: 0, positive: 0 });
    } catch (error) {
      console.error('Failed to load profile data:', error);
    }
  }, []);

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
            65,
            sectionAnims.map((a) =>
              Animated.spring(a, {
                toValue: 1,
                friction: 9.5,
                tension: 52,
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
        await AsyncStorage.setItem('equinox_nickname', trimmed);
        setNickname(trimmed);
        setTempName(trimmed);
        setIsEditing(false);
        trackTrialAction('profile_name_updated');
      } catch (error) {
        console.error('Failed to save nickname:', error);
      }
    }
  };

  const handleThemeToggle = (e: any) => {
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
    const next = !notifsEnabled;
    setNotifsEnabled(next);
    try {
      await AsyncStorage.setItem(NOTIFS_STORAGE_KEY, String(next));
    } catch (error) {
      console.warn('Could not save notification preference:', error);
    }
    trackTrialAction('notifications_toggled', { enabled: next });
    showNotice(
      'Notifications',
      next ? 'Wellbeing reminders are now enabled.' : 'Notifications have been muted.'
    );
  };

  const handleSendTrialFeedback = async () => {
    const trimmed = feedbackMessage.trim();
    if ((!trimmed && feedbackRating === 0) || isSendingFeedback) return;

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
        'Feedback Sent',
        res.sentRemote
          ? 'Thank you! Your detailed trial feedback was recorded.'
          : 'Saved on your device. Check your connection if it did not sync.'
      );
    } finally {
      setIsSendingFeedback(false);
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
    try {
      await trackTrialAction('app_data_erased');
      await AsyncStorage.clear();
      setShowEraseWarning(false);
      navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
    } catch (error) {
      console.error('Failed to erase app data:', error);
    }
  };

  const appendSampleCheckins = async (newEntries: any[]) => {
    const existingRaw = await AsyncStorage.getItem('equinox_checkins');
    const existingList = existingRaw ? JSON.parse(existingRaw) : [];
    const safeList = Array.isArray(existingList) ? existingList : [];
    const mergedList = [...safeList, ...newEntries];
    await AsyncStorage.setItem('equinox_checkins', JSON.stringify(mergedList));
  };

  const handleLoadEarlyWarningSample = async () => {
    try {
      const sample = [
        {
          nickname,
          mood: 2,
          activities: ['school', 'exams'],
          feelings: ['stressed', 'anxious'],
          title: 'Heavy academic pressure',
          note: 'Feeling overwhelmed by coursework.',
          date: new Date(Date.now() - 172800000).toISOString(),
          type: 'mood',
        },
        {
          nickname,
          mood: 1,
          activities: ['school'],
          feelings: ['down', 'exhausted'],
          title: 'Burnout setting in',
          note: 'Could barely focus in class today.',
          date: new Date(Date.now() - 86400000).toISOString(),
          type: 'mood',
        },
        {
          nickname,
          mood: 2,
          activities: ['school', 'family'],
          feelings: ['stressed'],
          title: 'Consecutive low day',
          note: 'Triggering early alert algorithm for testing.',
          date: new Date().toISOString(),
          type: 'mood',
        },
      ];
      await appendSampleCheckins(sample);
      setShowAdvancedSampleModal(false);
      loadData();
      trackTrialAction('sample_data_loaded', { preset: 'early_warning' });
      showNotice(
        'Sample Added',
        'Early Warning sample entries were added to your existing history.'
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleLoadRichMediaSample = async () => {
    try {
      const sample = Array.from({ length: 10 }).map((_, i) => ({
        nickname,
        mood: (i % 3) + 3,
        activities: ['hobbies', 'exercise', 'music'],
        feelings: ['happy', 'blessed'],
        title: 'Balanced Day #' + (i + 1),
        note: 'Spent time outdoors and practiced mindfulness.',
        date: new Date(Date.now() - i * 86400000).toISOString(),
        type: 'mood',
      }));
      await appendSampleCheckins(sample);
      setShowAdvancedSampleModal(false);
      loadData();
      trackTrialAction('sample_data_loaded', { preset: 'rich_entries' });
      showNotice(
        'Sample Added',
        'Rich sample check-ins were added to your existing history.'
      );
    } catch (e) {
      console.error(e);
    }
  };

  const getSlideStyle = (animValue: Animated.Value) => ({
    opacity: animValue,
    transform: [
      {
        translateY: animValue.interpolate({
          inputRange: [0, 1],
          outputRange: [16, 0],
        }),
      },
      {
        scale: animValue.interpolate({
          inputRange: [0, 1],
          outputRange: [0.985, 1],
        }),
      },
    ],
  });

  const switchRotate = themeSwitchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const switchScale = themeSwitchAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.72, 1],
  });

  const topPadding = Math.max(insets.top + 16, 50);
  const bottomPadding = Math.max(insets.bottom, 16) + 124;

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <AmbientBackground />

      <Animated.ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
        style={{ transform: [{ translateX: animBg }] }}
      >
        <Animated.View style={[styles.headerContainer, getSlideStyle(animHeader)]}>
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
            getSlideStyle(animIdCard),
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

        <Animated.View style={[styles.section, getSlideStyle(animStats)]}>
          <View
            style={[
              styles.statsRow,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityRole="summary"
          >
            <View style={styles.statCol}>
              <Text
                style={[styles.statNum, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.2}
              >
                {stats.checkins}
              </Text>
              <Text
                style={[styles.statLabel, { color: COLORS.primaryAccent }]}
                maxFontSizeMultiplier={1.2}
              >
                Check-ins
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: COLORS.border }]} />
            <View style={styles.statCol}>
              <Text
                style={[styles.statNum, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.2}
              >
                {stats.reflections}
              </Text>
              <Text
                style={[styles.statLabel, { color: COLORS.primaryAccent }]}
                maxFontSizeMultiplier={1.2}
              >
                Reflections
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: COLORS.border }]} />
            <View style={styles.statCol}>
              <Text
                style={[styles.statNum, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.2}
              >
                {stats.positive}
              </Text>
              <Text
                style={[styles.statLabel, { color: COLORS.accentAmber }]}
                maxFontSizeMultiplier={1.2}
              >
                Positive
              </Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View style={[styles.section, getSlideStyle(animToolkit)]}>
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

        <Animated.View style={[styles.section, getSlideStyle(animSettings)]}>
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
                  Notifications
                </Text>
                <Text
                  style={[styles.settingDesc, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Manage your wellbeing reminders.
                </Text>
              </View>
              <Text
                style={[
                  styles.chevronText,
                  { color: notifsEnabled ? COLORS.primaryAccent : COLORS.textMuted },
                ]}
                maxFontSizeMultiplier={1.2}
              >
                {notifsEnabled ? 'On' : 'Off'}
              </Text>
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

        <Animated.View style={[styles.eraseBtnContainer, getSlideStyle(animErase)]}>
          <TouchableOpacity
            onPress={() => setShowAdvancedSampleModal(true)}
            style={styles.bottomLinkTouch}
            accessibilityRole="button"
            accessibilityLabel="Load Advanced Sample Data"
          >
            <Text
              style={[
                styles.eraseText,
                { color: COLORS.primaryAccent, textDecorationLine: 'none' },
              ]}
              maxFontSizeMultiplier={1.2}
            >
              + Load Advanced Sample Data
            </Text>
          </TouchableOpacity>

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
            onPress={() => {
              setShowRestartWarning(false);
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

      <SpringModal visible={showPrivacyModal} onClose={() => setShowPrivacyModal(false)}>
        <Text style={[styles.modalTitle, { color: COLORS.textPrimary }]}>Your Data & Privacy</Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 15 }]}>
          Equinox operates on a strict{' '}
          <Text style={{ fontFamily: 'Manrope_700Bold', color: COLORS.primaryAccent }}>
            Local-First Privacy Architecture
          </Text>
          .
        </Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 10 }]}>
          •{' '}
          <Text style={{ fontFamily: 'Manrope_700Bold', color: COLORS.textPrimary }}>
            What is stored:
          </Text>{' '}
          Your nickname, mood logs, selected activities, tags, journals, and daily breathing counters.
        </Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 20 }]}>
          •{' '}
          <Text style={{ fontFamily: 'Manrope_700Bold', color: COLORS.textPrimary }}>
            Trial Build Notice:
          </Text>{' '}
          This public trial build logs anonymous feature usage events and any feedback you submit to help improve Equinox.
        </Text>
        <TouchableOpacity
          style={[styles.modalBtnFull, { backgroundColor: COLORS.accentElectricBlue }]}
          onPress={() => setShowPrivacyModal(false)}
        >
          <Text style={[styles.modalBtnSaveText, { color: '#FFF' }]}>Got it</Text>
        </TouchableOpacity>
      </SpringModal>

      <SpringModal visible={showEraseWarning} onClose={() => setShowEraseWarning(false)}>
        <Text style={[styles.modalTitle, { color: COLORS.statusDanger }]}>Erase All Data?</Text>
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 20 }]}>
          Are you sure you want to permanently delete ALL app data? This includes your profile, onboarding setup, and all check-in history. This cannot be undone.
        </Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[styles.modalBtnCancel, { borderColor: COLORS.border }]}
            onPress={() => setShowEraseWarning(false)}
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
              },
            ]}
            onPress={handleEraseData}
          >
            <Text style={[styles.modalBtnSaveText, { color: COLORS.statusDanger }]}>Erase Data</Text>
          </TouchableOpacity>
        </View>
      </SpringModal>

      <SpringModal visible={emergencyVisible} onClose={() => setEmergencyVisible(false)}>
        <View style={styles.modalHeaderRow}>
          <Text style={[styles.modalTitle, { color: COLORS.statusDanger, marginBottom: 0 }]}>
            Emergency Contacts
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
        <Text style={[styles.modalDesc, { color: COLORS.textSecondary, marginBottom: 20 }]}>
          Your trusted support, always within reach.
        </Text>

        <TouchableOpacity
          style={[
            styles.helpCard,
            { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border },
          ]}
          onPress={() => dialNumber('18005990019', 'Kiran Mental Health')}
          accessibilityRole="button"
          accessibilityLabel="Call Kiran Mental Health Helpline 1800 599 0019"
        >
          <View style={styles.helpTextCol}>
            <Text style={[styles.helpTitle, { color: COLORS.textPrimary }]}>
              Kiran Mental Health
            </Text>
            <Text style={[styles.helpDesc, { color: COLORS.textSecondary }]}>
              24/7 Toll-Free Support
            </Text>
          </View>
          <View
            style={[
              styles.callBtn,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <Feather name="phone-call" size={16} color={COLORS.statusDanger} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.helpCard,
            {
              backgroundColor: COLORS.surfaceElevated,
              borderColor: COLORS.border,
              marginBottom: 0,
            },
          ]}
          onPress={() => dialNumber('112', 'National Emergency')}
          accessibilityRole="button"
          accessibilityLabel="Call National Emergency 112"
        >
          <View style={styles.helpTextCol}>
            <Text style={[styles.helpTitle, { color: COLORS.textPrimary }]}>
              National Emergency
            </Text>
            <Text style={[styles.helpDesc, { color: COLORS.textSecondary }]}>
              Police & Medical (112)
            </Text>
          </View>
          <View
            style={[
              styles.callBtn,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <Feather name="alert-triangle" size={16} color={COLORS.statusDanger} />
          </View>
        </TouchableOpacity>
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
});