import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Image,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';
import PressableCard from '../components/PressableCard';
import DailyProgressRow, { DailyProgressData } from '../components/DailyProgressRow';
import FirstTimeGuideModal, { FIRST_TIME_GUIDE_KEY } from '../components/FirstTimeGuideModal';
import {
  evaluateDateAwareMoodAlert,
  getMoodAlertHistory,
} from '../utils/moodAlerts';
import { SENSITIVE_STORAGE_KEYS, getSensitiveJson } from '../utils/secureStorage';
import { loadActiveCheckins } from '../utils/demoData';
import { useResponsiveLayout } from '../utils/responsive';

const QUOTES = [
  'Peace comes from within. Do not seek it without.',
  "You don't have to control your thoughts. You just have to stop letting them control you.",
  'Breathe in deep, and let go of what you cannot change.',
  'Every moment is a fresh beginning.',
  'Smile, breathe, and go slowly.',
];

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];
const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];
const MOOD_LABELS = [
  'Mentally Exhausted',
  'Feeling Low',
  'Just Okay',
  'Pretty Good',
  'Feeling Great',
];

const getLocalDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
};

const getUtcDateKey = (date: Date): string => date.toISOString().split('T')[0];

const computeActivityStreak = (activeDateKeys: Set<string>, referenceDate: Date): number => {
  if (activeDateKeys.size === 0) return 0;

  const cursor = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (!activeDateKeys.has(getLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDateKeys.has(getLocalDateKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeDateKeys.has(getLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

const buildWeekDays = (referenceDate: Date) => {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const date = referenceDate.getDate();
  const dayOfWeek = referenceDate.getDay();
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const todayKey = getLocalDateKey(referenceDate);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(year, month, date + offsetToMonday + i);
    const key = getLocalDateKey(d);
    return {
      key,
      dayLabel: SHORT_DAYS[d.getDay()],
      dayNum: d.getDate(),
      isToday: key === todayKey,
      fullLabel: FULL_DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(),
    };
  });
};

const LotusWatermark = ({
  color,
  pulseAnim,
}: {
  color: string;
  pulseAnim: Animated.Value;
}) => (
  <Animated.View
    pointerEvents="none"
    style={[
      styles.lotusWatermark,
      {
        opacity: pulseAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.65, 1],
        }),
        transform: [
          {
            scale: pulseAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1.05],
            }),
          },
        ],
      },
    ]}
  >
    <Svg width={72} height={44} viewBox="0 0 68 42">
      <Path
        d="M34 6 C28 15, 27 25, 34 36 C41 25, 40 15, 34 6 Z"
        fill={color}
        opacity={0.22}
      />
      <Path
        d="M34 36 C22 33, 13 24, 11 12 C21 15, 29 23, 34 36 Z"
        fill={color}
        opacity={0.16}
      />
      <Path
        d="M34 36 C46 33, 55 24, 57 12 C47 15, 39 23, 34 36 Z"
        fill={color}
        opacity={0.16}
      />
      <Path
        d="M34 37 C19 37, 8 31, 4 22 C14 23, 25 28, 34 37 Z"
        fill={color}
        opacity={0.12}
      />
      <Path
        d="M34 37 C49 37, 60 31, 64 22 C54 23, 43 28, 34 37 Z"
        fill={color}
        opacity={0.12}
      />
    </Svg>
  </Animated.View>
);

export default function HomeScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, horizontalPadding, contentMaxWidth } = useResponsiveLayout();

  const [showFirstTimeGuide, setShowFirstTimeGuide] = useState(false);
  const [dailyQuote, setDailyQuote] = useState(QUOTES[0]);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [reduceMotion, setReduceMotion] = useState(false);
  const [needsGentleSupport, setNeedsGentleSupport] = useState(false);
  const [progressData, setProgressData] = useState<DailyProgressData>({
    moodCompletedToday: false,
    todayMoodLabel: null,
    breathingSessionsToday: 0,
    streakDays: 0,
    hasAnyHistory: false,
    isLoaded: false,
  });

  const slideAnim = useRef(new Animated.Value(0)).current;
  const animHeader = useRef(new Animated.Value(1)).current;
  const animCalendar = useRef(new Animated.Value(1)).current;
  const animQuote = useRef(new Animated.Value(1)).current;
  const animCheckIn = useRef(new Animated.Value(1)).current;
  const animProgress = useRef(new Animated.Value(1)).current;
  const animFeatures = useRef(new Animated.Value(1)).current;
  const themeSwitchAnim = useRef(new Animated.Value(isDark ? 1 : 0)).current;
  const lotusPulseAnim = useRef(new Animated.Value(0.5)).current;
  const todayCapsuleScale = useRef(new Animated.Value(1)).current;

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
    let active = true;
    AsyncStorage.getItem(FIRST_TIME_GUIDE_KEY)
      .then((seen) => {
        if (active && !seen) {
          setShowFirstTimeGuide(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    themeSwitchAnim.setValue(isDark ? 1 : 0);
  }, [isDark, themeSwitchAnim]);

  useEffect(() => {
    if (reduceMotion) {
      lotusPulseAnim.setValue(0.75);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(lotusPulseAnim, {
          toValue: 1,
          duration: 2400,
          useNativeDriver: true,
        }),
        Animated.timing(lotusPulseAnim, {
          toValue: 0,
          duration: 2400,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => loop.stop();
  }, [lotusPulseAnim, reduceMotion]);

  const loadDashboardData = useCallback(async (now: Date) => {
    try {
      const todayKey = getLocalDateKey(now);
      const utcTodayKey = getUtcDateKey(now);
      const todayDateStr = now.toDateString();

      const [
        storedQuoteDate,
        storedQuoteText,
      ] = await AsyncStorage.multiGet([
        'equinox_quote_date',
        'equinox_quote_text',
      ]);

      const [parsedCheckins, parsedHistory] = await Promise.all([
        loadActiveCheckins(),
        getSensitiveJson<Record<string, number>>(SENSITIVE_STORAGE_KEYS.BREATHE_HISTORY, {}),
      ]);

      const quoteDate = storedQuoteDate[1];
      const quoteText = storedQuoteText[1];
      if (quoteDate === todayDateStr && quoteText) {
        setDailyQuote(quoteText);
      } else {
        const newQuote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        setDailyQuote(newQuote);
        await AsyncStorage.multiSet([
          ['equinox_quote_date', todayDateStr],
          ['equinox_quote_text', newQuote],
        ]);
      }

      const activeDateKeys = new Set<string>();
      let moodCompletedToday = false;
      let todayMoodLabel: string | null = null;
      let hasAnyHistory = false;

      if (Array.isArray(parsedCheckins) && parsedCheckins.length > 0) {
        hasAnyHistory = true;
        const moodRecords = parsedCheckins.filter(
          (r: any) => r && r.type !== 'photo' && r.date
        );

        moodRecords.forEach((record: any) => {
          const parsedDate = new Date(record.date);
          if (!isNaN(parsedDate.getTime())) {
            const key = getLocalDateKey(parsedDate);
            activeDateKeys.add(key);
            if (key === todayKey) {
              moodCompletedToday = true;
              if (typeof record.mood === 'number' && record.mood >= 1 && record.mood <= 5) {
                todayMoodLabel = MOOD_LABELS[record.mood - 1];
              }
            }
          }
        });
      }

      let breathingSessionsToday = 0;
      if (parsedHistory && typeof parsedHistory === 'object') {
        Object.entries(parsedHistory).forEach(([dateKey, count]) => {
          const numericCount = Number(count) || 0;
          if (numericCount > 0) {
            hasAnyHistory = true;
            activeDateKeys.add(dateKey);
          }
        });

        const localCount = Number(parsedHistory[todayKey]) || 0;
        const utcCount =
          utcTodayKey !== todayKey ? Number(parsedHistory[utcTodayKey]) || 0 : 0;
        breathingSessionsToday = Math.max(localCount, utcCount);
      }

      const streakDays = computeActivityStreak(activeDateKeys, now);

      const alertHistory = await getMoodAlertHistory();
      const moodEval = evaluateDateAwareMoodAlert(parsedCheckins, alertHistory, now);
      setNeedsGentleSupport(moodEval.lowDaysCount >= 3);

      setProgressData({
        moodCompletedToday,
        todayMoodLabel,
        breathingSessionsToday,
        streakDays,
        hasAnyHistory,
        isLoaded: true,
      });
    } catch (error) {
      console.error('Failed to load Home dashboard data:', error);
      setProgressData((prev) => ({ ...prev, isLoaded: true }));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const now = new Date();
      setCurrentDate(now);
      loadDashboardData(now);

      if (reduceMotion) {
        slideAnim.setValue(0);
        todayCapsuleScale.setValue(1);
        [animHeader, animCalendar, animQuote, animCheckIn, animProgress, animFeatures].forEach(
          (a) => a.setValue(1)
        );
        return;
      }

      const startX = globalNavDirection === 'right' ? width * 0.08 : -width * 0.08;
      slideAnim.setValue(startX);
      todayCapsuleScale.setValue(0.88);
      [animHeader, animCalendar, animQuote, animCheckIn, animProgress, animFeatures].forEach(
        (a) => a.setValue(0)
      );

      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8.5,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.stagger(42, [
          Animated.spring(animHeader, { toValue: 1, friction: 8, tension: 85, useNativeDriver: true }),
          Animated.spring(animCalendar, { toValue: 1, friction: 8, tension: 85, useNativeDriver: true }),
          Animated.spring(animQuote, { toValue: 1, friction: 8, tension: 85, useNativeDriver: true }),
          Animated.spring(animCheckIn, { toValue: 1, friction: 8, tension: 85, useNativeDriver: true }),
          Animated.spring(animProgress, { toValue: 1, friction: 8, tension: 85, useNativeDriver: true }),
          Animated.spring(animFeatures, { toValue: 1, friction: 8, tension: 85, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(90),
          Animated.spring(todayCapsuleScale, {
            toValue: 1,
            friction: 7,
            tension: 110,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }, [
      loadDashboardData,
      reduceMotion,
      width,
      slideAnim,
      todayCapsuleScale,
      animHeader,
      animCalendar,
      animQuote,
      animCheckIn,
      animProgress,
      animFeatures,
    ])
  );

  const handleThemeToggle = (e: any) => {
    const { pageX, pageY } = e.nativeEvent;
    toggleTheme(pageX, pageY);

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

  const formattedFullDate = useMemo(
    () =>
      FULL_DAYS[currentDate.getDay()] +
      ', ' +
      MONTHS[currentDate.getMonth()] +
      ' ' +
      currentDate.getDate(),
    [currentDate]
  );

  const weekDays = useMemo(() => buildWeekDays(currentDate), [currentDate]);

  const switchRotate = themeSwitchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const switchScale = themeSwitchAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.72, 1],
  });

  const getEntranceStyle = (anim: Animated.Value, distance = 12) => ({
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
  const bottomPadding = Math.max(insets.bottom, 12) + 118;

  return (
    <>
      <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
        <AmbientBackground />

        <Animated.ScrollView
          style={[styles.scrollView, { transform: [{ translateX: slideAnim }] }]}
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
          <Animated.View style={[styles.topHeader, getEntranceStyle(animHeader, 8)]}>
            <View style={[styles.logoShadowWrap, !isDark && styles.logoShadowLight]}>
              <Image
                source={require('../assets/Equinox Logo.png')}
                style={styles.headerLogo}
                resizeMode="contain"
                accessibilityLabel="Equinox logo"
              />
            </View>

            <TouchableOpacity
              onPress={handleThemeToggle}
              style={[
                styles.themeBtn,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
              ]}
              activeOpacity={0.78}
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

          <Animated.View style={[styles.calendarSection, getEntranceStyle(animCalendar, 10)]}>
            <View style={styles.dateHeaderCenter}>
              <Text
                style={[styles.todayText, { color: COLORS.textPrimary }]}
                accessibilityRole="header"
                maxFontSizeMultiplier={1.3}
              >
                Today
              </Text>
              <Text
                style={[
                  styles.fullDateText,
                  { color: isDark ? COLORS.accentAmber : COLORS.primaryAccent },
                ]}
                maxFontSizeMultiplier={1.25}
              >
                {formattedFullDate}
              </Text>
            </View>

            <View
              style={styles.weekStrip}
              accessibilityRole="summary"
              accessibilityLabel={'Current week calendar. Today is ' + formattedFullDate}
            >
              {weekDays.map((day) => {
                const DayWrapper = day.isToday ? Animated.View : View;
                const capsuleAnimStyle = day.isToday
                  ? { transform: [{ scale: todayCapsuleScale }] }
                  : undefined;

                return (
                  <DayWrapper
                    key={day.key}
                    accessible
                    accessibilityLabel={day.isToday ? 'Today, ' + day.fullLabel : day.fullLabel}
                    style={[
                      styles.dayCol,
                      day.isToday && [
                        styles.todayCapsule,
                        isDark ? styles.todayCapsuleDark : styles.todayCapsuleLight,
                      ],
                      capsuleAnimStyle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayLabel,
                        { color: day.isToday ? COLORS.textPrimary : COLORS.textSecondary },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.15}
                    >
                      {day.dayLabel}
                    </Text>
                    <Text
                      style={[
                        styles.dayNum,
                        {
                          color: day.isToday ? COLORS.primaryAccent : COLORS.textPrimary,
                          fontFamily: day.isToday ? 'Manrope_800ExtraBold' : 'Manrope_700Bold',
                        },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.15}
                    >
                      {day.dayNum}
                    </Text>
                  </DayWrapper>
                );
              })}
            </View>
          </Animated.View>

          <Animated.View style={[styles.sectionGap, getEntranceStyle(animQuote, 12)]}>
            <LinearGradient
              colors={COLORS.cardGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.quoteCard,
                CARD_SHADOW,
                { borderColor: COLORS.cardGlowBorder },
              ]}
              accessible
              accessibilityLabel={'Daily mindfulness quote: ' + dailyQuote}
            >
              <LotusWatermark
                color={isDark ? COLORS.accentCyan : COLORS.primaryAccent}
                pulseAnim={lotusPulseAnim}
              />

              <View style={styles.quoteTopRow}>
                <Feather name="message-square" size={14} color={COLORS.accentAmber} />
                <Text
                  style={[styles.quoteTag, { color: COLORS.primaryAccent }]}
                  maxFontSizeMultiplier={1.2}
                >
                  DAILY MINDFULNESS
                </Text>
              </View>

              <Text
                style={[styles.quoteText, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.35}
              >
                “{dailyQuote}”
              </Text>
            </LinearGradient>
          </Animated.View>

          <Animated.View style={getEntranceStyle(animProgress, 12)}>
            <DailyProgressRow data={progressData} />
          </Animated.View>

          {progressData.isLoaded && !progressData.moodCompletedToday && (
            <Animated.View style={[styles.sectionGap, getEntranceStyle(animCheckIn, 14)]}>
              <PressableCard
                onPress={() => navigation.navigate('CheckIn')}
                reduceMotion={reduceMotion}
                accessibilityLabel="Daily Mood Check-in. Track your emotional state and triggers."
                accessibilityHint="Opens the daily mood check-in flow"
              >
                <LinearGradient
                  colors={
                    isDark
                      ? (['#0E2952', '#0A1C38'] as const)
                      : (['#FFFFFF', '#EEF5FF'] as const)
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.primaryCard,
                    CARD_SHADOW,
                    isDark ? styles.primaryCardGlowDark : styles.primaryCardGlowLight,
                  ]}
                >
                  <View style={styles.primaryCardRow}>
                    <View
                      style={[
                        styles.primaryIconContainer,
                        {
                          backgroundColor: COLORS.accentSoft,
                          borderColor: COLORS.accentSoftBorder,
                        },
                      ]}
                    >
                      <Feather name="smile" size={24} color={COLORS.primaryAccent} />
                    </View>

                    <View style={styles.primaryTextCol}>
                      <Text
                        style={[styles.primaryTitle, { color: COLORS.textPrimary }]}
                        maxFontSizeMultiplier={1.25}
                      >
                        Daily Mood Check-in
                      </Text>
                      <Text
                        style={[styles.primaryDesc, { color: COLORS.textSecondary }]}
                        maxFontSizeMultiplier={1.25}
                      >
                        Track your emotional state and triggers
                      </Text>
                    </View>

                    <Feather
                      name="chevron-right"
                      size={22}
                      color={isDark ? COLORS.textPrimary : COLORS.primaryAccent}
                    />
                  </View>
                </LinearGradient>
              </PressableCard>
            </Animated.View>
          )}

          {progressData.isLoaded && progressData.moodCompletedToday && (
            <Animated.View style={[styles.sectionGap, getEntranceStyle(animCheckIn, 14)]}>
              <PressableCard
                onPress={() => navigation.navigate('Trend')}
                reduceMotion={reduceMotion}
                accessibilityLabel="Today’s Check-in Complete. View your mood insights."
                accessibilityHint="Opens the Trends and Insights tab"
              >
                <LinearGradient
                  colors={COLORS.cardGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.primaryCard,
                    CARD_SHADOW,
                    { borderColor: COLORS.cardGlowBorder },
                  ]}
                >
                  <View style={styles.primaryCardRow}>
                    <View
                      style={[
                        styles.primaryIconContainer,
                        {
                          backgroundColor: COLORS.accentSoft,
                          borderColor: COLORS.accentSoftBorder,
                        },
                      ]}
                    >
                      <Feather name="trending-up" size={22} color={COLORS.primaryAccent} />
                    </View>

                    <View style={styles.primaryTextCol}>
                      <Text
                        style={[styles.primaryTitle, { color: COLORS.textPrimary }]}
                        maxFontSizeMultiplier={1.25}
                      >
                        View Today’s Insights
                      </Text>
                      <Text
                        style={[styles.primaryDesc, { color: COLORS.textSecondary }]}
                        maxFontSizeMultiplier={1.25}
                      >
                        {progressData.todayMoodLabel
                          ? `Logged "${progressData.todayMoodLabel}" today · Explore patterns`
                          : 'Today’s check-in is saved · Explore patterns'}
                      </Text>
                    </View>

                    <Feather
                      name="chevron-right"
                      size={22}
                      color={isDark ? COLORS.textPrimary : COLORS.primaryAccent}
                    />
                  </View>
                </LinearGradient>
              </PressableCard>
            </Animated.View>
          )}

          {progressData.isLoaded && needsGentleSupport && (
            <Animated.View style={[styles.sectionGap, getEntranceStyle(animCheckIn, 14)]}>
              <PressableCard
                onPress={() => navigation.navigate('Counsellor')}
                reduceMotion={reduceMotion}
                accessibilityLabel="Support & Coping Tools. Take a breathing break or view support helplines."
              >
                <LinearGradient
                  colors={COLORS.cardGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.primaryCard,
                    CARD_SHADOW,
                    { borderColor: COLORS.amberSoftBorder },
                  ]}
                >
                  <View style={styles.primaryCardRow}>
                    <View
                      style={[
                        styles.primaryIconContainer,
                        {
                          backgroundColor: COLORS.amberSoft,
                          borderColor: COLORS.amberSoftBorder,
                        },
                      ]}
                    >
                      <Feather name="heart" size={22} color={COLORS.accentAmber} />
                    </View>

                    <View style={styles.primaryTextCol}>
                      <Text
                        style={[styles.primaryTitle, { color: COLORS.textPrimary }]}
                        maxFontSizeMultiplier={1.25}
                      >
                        Gentle Support & Coping
                      </Text>
                      <Text
                        style={[styles.primaryDesc, { color: COLORS.textSecondary }]}
                        maxFontSizeMultiplier={1.25}
                      >
                        You’ve had a few heavier days · Tap for support resources
                      </Text>
                    </View>

                    <Feather
                      name="chevron-right"
                      size={22}
                      color={COLORS.accentAmber}
                    />
                  </View>
                </LinearGradient>
              </PressableCard>
            </Animated.View>
          )}

          <Animated.View style={[styles.featureGrid, getEntranceStyle(animFeatures, 16)]}>
            <PressableCard
              onPress={() => navigation.navigate('Trend')}
              reduceMotion={reduceMotion}
              style={styles.featureCardWrapper}
              accessibilityLabel="Insights. Weekly Progress."
              accessibilityHint="Opens mood analytics and history"
            >
              <LinearGradient
                colors={COLORS.insightsGradient}
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={[
                  styles.featureCard,
                  CARD_SHADOW,
                  { borderColor: COLORS.border },
                ]}
              >
                <View style={styles.featureTopRow}>
                  <Feather name="bar-chart-2" size={22} color={COLORS.accentAmber} />
                  <Text
                    style={[styles.featureTitle, { color: COLORS.textPrimary }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    Insights
                  </Text>
                </View>

                <View style={styles.featureBottomRow}>
                  <Text
                    style={[styles.featureSubtitle, { color: COLORS.textSecondary }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    Weekly Progress
                  </Text>
                  <Feather
                    name="chevron-right"
                    size={18}
                    color={isDark ? COLORS.textSecondary : COLORS.primaryAccent}
                  />
                </View>
              </LinearGradient>
            </PressableCard>

            <PressableCard
              onPress={() => navigation.navigate('Breathe')}
              reduceMotion={reduceMotion}
              style={styles.featureCardWrapper}
              accessibilityLabel="Breathing. 60 Sec."
              accessibilityHint="Starts a guided breathing session"
            >
              <LinearGradient
                colors={
                  isDark
                    ? (['#11274D', '#0C1D3B'] as const)
                    : COLORS.breathingGradient
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.featureCard,
                  isDark ? CARD_SHADOW : styles.breathingShadowLight,
                  {
                    borderColor: isDark ? COLORS.border : COLORS.breathingBorder,
                  },
                ]}
              >
                <View style={styles.featureTopRow}>
                  <Feather
                    name="wind"
                    size={22}
                    color={isDark ? COLORS.accentAmber : '#FFFFFF'}
                  />
                  <Text
                    style={[
                      styles.featureTitle,
                      { color: isDark ? COLORS.textPrimary : '#FFFFFF' },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    Breathing
                  </Text>
                </View>

                <View style={styles.featureBottomRow}>
                  <Text
                    style={[
                      styles.breathingDurationText,
                      { color: isDark ? COLORS.textPrimary : '#FFFFFF' },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    60 Sec
                  </Text>
                  <Feather
                    name="chevron-right"
                    size={18}
                    color={isDark ? COLORS.textSecondary : '#FFFFFF'}
                  />
                </View>
              </LinearGradient>
            </PressableCard>
          </Animated.View>
        </Animated.ScrollView>
      </LinearGradient>

      <FirstTimeGuideModal
        visible={showFirstTimeGuide}
        onClose={() => setShowFirstTimeGuide(false)}
        onGoToProfile={() => navigation.navigate('Profile')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: SPACING.md + 4,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  logoShadowWrap: {
    borderRadius: 13,
  },
  logoShadowLight: {
    shadowColor: '#071039',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5,
  },
  headerLogo: {
    width: 44,
    height: 44,
    borderRadius: 13,
  },
  themeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  calendarSection: {
    marginBottom: 16,
  },
  dateHeaderCenter: {
    alignItems: 'center',
    marginBottom: 12,
  },
  todayText: {
    fontSize: 28,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 3,
  },
  fullDateText: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  weekStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    minHeight: 62,
  },
  todayCapsule: {
    borderWidth: 1.5,
  },
  todayCapsuleDark: {
    backgroundColor: 'rgba(25, 207, 240, 0.10)',
    borderColor: '#19CFF0',
    shadowColor: '#19CFF0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  todayCapsuleLight: {
    backgroundColor: '#EAF3FF',
    borderColor: '#087EF5',
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 3,
  },
  dayLabel: {
    fontSize: 11,
    fontFamily: 'Manrope_600SemiBold',
    marginBottom: 5,
  },
  dayNum: {
    fontSize: 16,
  },
  sectionGap: {
    marginBottom: 16,
  },
  quoteCard: {
    borderRadius: RADIUS.lg,
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  lotusWatermark: {
    position: 'absolute',
    right: 12,
    bottom: 6,
  },
  quoteTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  quoteTag: {
    fontSize: 10,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
  },
  quoteText: {
    fontSize: 16,
    fontFamily: 'Manrope_600SemiBold',
    lineHeight: 24,
    fontStyle: 'italic',
    paddingRight: 28,
  },
  primaryCard: {
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1.5,
  },
  primaryCardGlowDark: {
    borderColor: 'rgba(25, 207, 240, 0.55)',
    shadowColor: '#19CFF0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 7,
  },
  primaryCardGlowLight: {
    borderColor: 'rgba(8, 126, 245, 0.35)',
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  primaryCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  primaryIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  primaryTextCol: {
    flex: 1,
    justifyContent: 'center',
  },
  primaryTitle: {
    fontSize: 17,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 3,
  },
  primaryDesc: {
    fontSize: 12,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 17,
  },
  featureGrid: {
    flexDirection: 'row',
    gap: 14,
  },
  featureCardWrapper: {
    flex: 1,
  },
  featureCard: {
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    paddingHorizontal: 16,
    minHeight: 112,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  breathingShadowLight: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 8,
  },
  featureTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
  },
  featureBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 6,
  },
  featureSubtitle: {
    fontSize: 12,
    fontFamily: 'Manrope_500Medium',
    flex: 1,
  },
  breathingDurationText: {
    fontSize: 15,
    fontFamily: 'Manrope_800ExtraBold',
  },
});