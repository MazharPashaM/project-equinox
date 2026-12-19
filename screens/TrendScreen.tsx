import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Animated,
  Easing,
  TouchableOpacity,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { RADIUS, useTheme, AmbientBackground } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';
import SpringModal from '../components/SpringModal';
import MoodDonutChart from '../components/MoodDonutChart';
import AnimatedMoodLineChart from '../components/AnimatedMoodLineChart';
import EntryDetailModal from '../components/EntryDetailModal';
import AnimatedCountUp from '../components/AnimatedCountUp';
import { useTour, useTourTarget } from '../context/TourContext';
import { configureSmoothLayout } from '../utils/layoutAnimation';
import { REANIMATED_EASING } from '../utils/motion';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { SkeletonBox, SkeletonText, TrendScreenSkeleton } from '../components/Skeleton';
import {
  AnalyticsPeriod,
  DateFilterKey,
  EquinoxRecord,
  MOOD_SCALE,
  MoodFilterKey,
  buildAnalyticsCacheKey,
  computeMoodDistribution,
  computeMoodOverTime,
  computeMoodOverview,
  computeTagFrequencies,
  filterAndSearchRecords,
  filterByAnalyticsPeriod,
  formatTagDisplay,
  generateWorkingAiSummary,
  groupRecordsHierarchically,
  normalizeRecords,
  sortRecordsNewestFirst,
} from '../utils/insightsAnalytics';
import { loadActiveCheckins, saveActiveCheckins } from '../utils/demoData';
import { getPrivacyConsent } from '../utils/privacyConsent';
import { deleteManagedPhotoFile } from '../utils/photoStorage';
import { useResponsiveLayout } from '../utils/responsive';

const ANALYTICS_PERIODS: { key: AnalyticsPeriod; label: string }[] = [
  { key: '7d', label: '7d' },
  { key: '30d', label: '30d' },
  { key: '90d', label: '90d' },
  { key: 'all', label: 'All' },
];

const DATE_FILTERS: { key: DateFilterKey; label: string }[] = [
  { key: 'all', label: 'All Dates' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
];

const MOOD_FILTERS: { key: MoodFilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: '5', label: 'Excellent' },
  { key: '4', label: 'Good' },
  { key: '3', label: 'Neutral' },
  { key: '2', label: 'Low' },
  { key: '1', label: 'Very Low' },
];

const PeriodPill = ({
  label,
  active,
  onPress,
  activeBg,
  inactiveBg,
  borderColor,
  textColor,
  reduceMotion,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  activeBg: string;
  inactiveBg: string;
  borderColor: string;
  textColor: string;
  reduceMotion: boolean;
}) => {
  const pillScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (reduceMotion) return;
    Animated.spring(pillScale, {
      toValue: 0.94,
      friction: 6.5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    Animated.spring(pillScale, {
      toValue: 1,
      friction: 5.5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: pillScale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.88}
        style={[
          styles.periodBtn,
          {
            backgroundColor: active ? activeBg : inactiveBg,
            borderColor: active ? activeBg : borderColor,
          },
        ]}
      >
        <Text style={[styles.periodBtnText, { color: textColor }]}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const CompactRecordCard = ({
  record,
  isSelected,
  isDimmed = false,
  onPress,
  onLongPress,
  COLORS,
  CARD_SHADOW,
  isDark,
  reduceMotion,
}: {
  record: EquinoxRecord;
  isSelected: boolean;
  isDimmed?: boolean;
  onPress: (rec: EquinoxRecord) => void;
  onLongPress: (rec: EquinoxRecord) => void;
  COLORS: any;
  CARD_SHADOW: any;
  isDark: boolean;
  reduceMotion: boolean;
}) => {
  const pressScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (reduceMotion) return;
    Animated.spring(pressScale, {
      toValue: 0.975,
      friction: 6.5,
      tension: 175,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 5.5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  const isPhoto = record.type === 'photo';
  const hasMood = !isPhoto && typeof record.mood === 'number' && Boolean(MOOD_SCALE[record.mood]);
  const moodMeta = hasMood ? MOOD_SCALE[record.mood as number] : null;
  const isLowMood = hasMood && (record.mood as number) <= 2;

  const formattedTime = record.isValidDate
    ? new Date(record.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const previewTags = [...record.feelings, ...record.activities].slice(0, 3);

  return (
    <Animated.View style={{ opacity: isDimmed ? 0.35 : 1, transform: [{ scale: pressScale }] }}>
      <TouchableOpacity
        activeOpacity={0.86}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={() => onPress(record)}
        onLongPress={() => onLongPress(record)}
        delayLongPress={300}
        accessibilityRole="button"
        accessibilityLabel={
          (isPhoto ? 'Photo Memory' : moodMeta ? moodMeta.label : 'Reflection Entry') +
          (formattedTime ? ' at ' + formattedTime : '') +
          (isLowMood ? ', low mood flagged' : '')
        }
        style={[
          styles.recordCard,
          CARD_SHADOW,
          {
            backgroundColor: isSelected
              ? isDark
                ? '#2B1A2D'
                : '#FFDCE1'
              : isLowMood
                ? isDark
                  ? '#1D192C'
                  : '#FFF2F4'
                : COLORS.surfaceCard,
            borderColor: isSelected
              ? COLORS.statusDanger
              : isLowMood
                ? isDark
                  ? COLORS.statusDanger
                  : 'rgba(230, 57, 70, 0.58)'
                : COLORS.border,
            borderWidth: isSelected ? 2 : isLowMood ? 1.5 : 1,
          },
        ]}
      >
        {isLowMood && (
          <View style={styles.lowMoodFlagRow}>
            <Feather name="alert-circle" size={12} color={COLORS.statusDanger} />
            <Text style={[styles.lowMoodFlagText, { color: COLORS.statusDanger }]}>
              Low Mood Flagged
            </Text>
          </View>
        )}

        <View style={styles.recordTopRow}>
          <View
            style={[
              styles.moodBadge,
              {
                backgroundColor: isPhoto || !moodMeta
                  ? COLORS.accentSoft
                  : isLowMood
                    ? isDark
                      ? 'rgba(255, 116, 125, 0.14)'
                      : 'rgba(230, 57, 70, 0.10)'
                    : isDark
                      ? moodMeta.darkBg
                      : moodMeta.lightBg,
                borderColor:
                  isSelected || isLowMood
                    ? COLORS.statusDanger
                    : isPhoto || !moodMeta
                      ? COLORS.accentSoftBorder
                      : moodMeta.color,
              },
            ]}
          >
            {isPhoto ? (
              <Feather name="image" size={16} color={COLORS.primaryAccent} />
            ) : moodMeta ? (
              <Text style={styles.recordEmoji}>{moodMeta.emoji}</Text>
            ) : (
              <Feather name="edit-3" size={16} color={COLORS.primaryAccent} />
            )}
          </View>

          <View style={styles.recordMainCol}>
            <View style={styles.recordTitleRow}>
              <Text
                style={[styles.recordMoodTitle, { color: COLORS.textPrimary }]}
                numberOfLines={1}
              >
                {isPhoto ? 'Photo Memory' : moodMeta ? moodMeta.label : 'Reflection Entry'}
              </Text>
              {formattedTime ? (
                <Text style={[styles.recordTime, { color: COLORS.textSecondary }]}>
                  {formattedTime}
                </Text>
              ) : null}
            </View>

            {record.title || record.note ? (
              <Text
                style={[styles.recordSnippet, { color: COLORS.textSecondary }]}
                numberOfLines={1}
              >
                {record.title
                  ? record.title + (record.note ? ' — ' + record.note : '')
                  : record.note}
              </Text>
            ) : null}
          </View>

          {isSelected ? (
            <View style={[styles.selectCheck, { backgroundColor: COLORS.statusDanger }]}>
              <Feather name="check" size={12} color="#FFFFFF" />
            </View>
          ) : (
            <Feather
              name="chevron-right"
              size={17}
              color={
                isLowMood
                  ? COLORS.statusDanger
                  : isDark
                    ? COLORS.textMuted
                    : COLORS.primaryAccent
              }
            />
          )}
        </View>

        {previewTags.length > 0 && (
          <View style={styles.recordTagRow}>
            {previewTags.map((tag, idx) => (
              <View
                key={tag + '-' + idx}
                style={[
                  styles.compactTag,
                  { backgroundColor: isDark ? COLORS.surfaceElevated : COLORS.accentSoft },
                ]}
              >
                <Text
                  style={[
                    styles.compactTagText,
                    { color: isDark ? COLORS.textSecondary : COLORS.primaryAccent },
                  ]}
                >
                  {formatTagDisplay(tag)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function TrendScreen() {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, horizontalPadding, contentMaxWidth } = useResponsiveLayout();
  const { isTourActive } = useTour();
  const chartTargetRef = useTourTarget('trend-mood-chart');

  const [allRecords, setAllRecords] = useState<EquinoxRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [analyticsPeriod, setAnalyticsPeriod] = useState<AnalyticsPeriod>('30d');
  const [moodFilter, setMoodFilter] = useState<MoodFilterKey>('all');
  const [dateFilter, setDateFilter] = useState<DateFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [aiBullets, setAiBullets] = useState<string[]>([]);
  const [aiSource, setAiSource] = useState<'remote_ai' | 'local'>('local');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const lastAiKeyRef = useRef<string>('');

  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<string[]>([]);
  const [pendingSingleDelete, setPendingSingleDelete] = useState<EquinoxRecord | null>(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

  const slideAnim = useRef(new Animated.Value(0)).current;
  const animHeader = useRef(new Animated.Value(1)).current;
  const animOverview = useRef(new Animated.Value(1)).current;
  const animAi = useRef(new Animated.Value(1)).current;
  const animChart = useRef(new Animated.Value(1)).current;
  const animRecords = useRef(new Animated.Value(1)).current;

  const datasetShiftAnim = useRef(new Animated.Value(1)).current;
  const chartSweepProgress = useSharedValue(1);
  const [isPinching, setIsPinching] = useState(false);
  const isFirstDatasetRender = useRef(true);
  const chartScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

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

  const loadStorageRecords = useCallback(async () => {
    try {
      const rawList = await loadActiveCheckins();
      setAllRecords(sortRecordsNewestFirst(normalizeRecords(rawList)));
    } catch (error) {
      console.error('Failed to load records:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStorageRecords();

      const entranceAnims = [animHeader, animOverview, animChart, animAi, animRecords];

      if (reduceMotion || isTourActive) {
        slideAnim.setValue(0);
        entranceAnims.forEach((a) => a.setValue(1));
        chartSweepProgress.value = 1;
      } else {
        const startX = globalNavDirection === 'right' ? width * 0.05 : -width * 0.05;
        slideAnim.setValue(startX);
        entranceAnims.forEach((a) => a.setValue(0));
        chartSweepProgress.value = 0;
        chartSweepProgress.value = withTiming(1, {
          duration: 1650,
          easing: REANIMATED_EASING.gentleInOut,
        });

        Animated.parallel([
          Animated.timing(slideAnim, {
            toValue: 0,
            duration: 300,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
            useNativeDriver: true,
          }),
          Animated.stagger(
            60,
            entranceAnims.map((a) =>
              Animated.timing(a, {
                toValue: 1,
                duration: 300,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              })
            )
          ),
        ]).start();
      }

      return () => {
        setSelectedForDelete([]);
        setShowBulkDeleteConfirm(false);
        setPendingSingleDelete(null);
      };
    }, [
      loadStorageRecords,
      reduceMotion,
      isTourActive,
      width,
      slideAnim,
      animHeader,
      animOverview,
      animAi,
      animChart,
      animRecords,
      chartSweepProgress,
    ])
  );

  const overviewStats = useMemo(() => computeMoodOverview(allRecords), [allRecords]);
  const periodRecords = useMemo(
    () => filterByAnalyticsPeriod(allRecords, analyticsPeriod),
    [allRecords, analyticsPeriod]
  );
  const timeSeries = useMemo(() => computeMoodOverTime(periodRecords), [periodRecords]);
  const distribution = useMemo(() => computeMoodDistribution(periodRecords), [periodRecords]);
  const tagFrequencies = useMemo(() => computeTagFrequencies(periodRecords, 4), [periodRecords]);

  useEffect(() => {
    if (isFirstDatasetRender.current) {
      isFirstDatasetRender.current = false;
      datasetShiftAnim.setValue(1);
      return;
    }

    if (reduceMotion) {
      datasetShiftAnim.setValue(1);
      chartSweepProgress.value = 1;
      return;
    }

    chartSweepProgress.value = 0;
    chartSweepProgress.value = withTiming(1, {
      duration: 1650,
      easing: REANIMATED_EASING.gentleInOut,
    });

    datasetShiftAnim.stopAnimation();
    Animated.sequence([
      Animated.timing(datasetShiftAnim, {
        toValue: 0.25,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(datasetShiftAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [analyticsPeriod, allRecords.length, reduceMotion, datasetShiftAnim, chartSweepProgress]);

  const runAiSummary = useCallback(
    async (force = false) => {
      const cacheKey = buildAnalyticsCacheKey(analyticsPeriod, periodRecords);
      if (!force && lastAiKeyRef.current === cacheKey && aiBullets.length > 0) return;

      lastAiKeyRef.current = cacheKey;
      setIsAiLoading(true);
      try {
        const consent = await getPrivacyConsent();
        const res = await generateWorkingAiSummary(
          analyticsPeriod,
          periodRecords,
          allRecords,
          { aiConsentGranted: consent.aiSummaryConsent }
        );
        setAiBullets(res.bullets);
        setAiSource(res.source);
      } finally {
        setIsAiLoading(false);
      }
    },
    [analyticsPeriod, periodRecords, allRecords, aiBullets.length]
  );

  useEffect(() => {
    if (!isLoading) {
      runAiSummary(false);
    }
  }, [isLoading, runAiSummary]);

  const filteredRecords = useMemo(
    () =>
      filterAndSearchRecords(allRecords, {
        moodFilter,
        dateFilter,
        searchQuery,
      }),
    [allRecords, moodFilter, dateFilter, searchQuery]
  );

  const hierarchicalSections = useMemo(
    () => groupRecordsHierarchically(filteredRecords),
    [filteredRecords]
  );

  useEffect(() => {
    if (timeSeries.length === 0) return;
    const frame = requestAnimationFrame(() => {
      chartScrollRef.current?.scrollToEnd({ animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [timeSeries]);

  const activeRecordIndex = useMemo(
    () => (activeRecordId ? filteredRecords.findIndex((r) => r.id === activeRecordId) : -1),
    [activeRecordId, filteredRecords]
  );
  const activeRecord = activeRecordIndex >= 0 ? filteredRecords[activeRecordIndex] : null;

  const chronologicalNumber = useMemo(() => {
    if (!activeRecord) return null;
    const oldestFirst = [...allRecords].sort((a, b) => a.timestamp - b.timestamp);
    const idx = oldestFirst.findIndex((r) => r.id === activeRecord.id);
    return idx >= 0 ? idx + 1 : null;
  }, [activeRecord, allRecords]);

  const persistUpdatedStorage = async (updater: (rawArray: any[]) => any[]) => {
    const current = await loadActiveCheckins();
    const nextArray = updater(Array.isArray(current) ? current : []);
    await saveActiveCheckins(nextArray);
    lastAiKeyRef.current = '';
    setAllRecords(sortRecordsNewestFirst(normalizeRecords(nextArray)));
  };

  const handleSaveEdit = async (updated: EquinoxRecord) => {
    await persistUpdatedStorage((rawArray) =>
      rawArray.map((item, idx) => {
        const matchesId = item?.id && item.id === updated.id;
        const matchesFallback =
          !item?.id && idx === updated.storageIndex && item?.date === updated.date;
        if (!matchesId && !matchesFallback) return item;

        return {
          ...item,
          id: updated.id,
          mood: updated.type === 'mood' ? updated.mood : item.mood,
          title: updated.title,
          note: updated.note,
          activities: updated.activities,
          feelings: updated.feelings,
        };
      })
    );
  };

  const handleSaveReflectionAnswer = async (
    target: EquinoxRecord,
    prompt: string,
    answer: string
  ) => {
    await persistUpdatedStorage((rawArray) =>
      rawArray.map((item, idx) => {
        const matchesId = item?.id && item.id === target.id;
        const matchesFallback =
          !item?.id && idx === target.storageIndex && item?.date === target.date;
        if (!matchesId && !matchesFallback) return item;

        return {
          ...item,
          id: target.id,
          reflectionPrompt: prompt,
          reflectionResponse: answer,
        };
      })
    );
  };

  const handleConfirmSingleDelete = async () => {
    if (!pendingSingleDelete) return;
    const target = pendingSingleDelete;
    setPendingSingleDelete(null);
    if (activeRecordId === target.id) setActiveRecordId(null);

    await deleteManagedPhotoFile(target.imageUri);
    await persistUpdatedStorage((rawArray) =>
      rawArray.filter((item, idx) => {
        const matchesId = item?.id && item.id === target.id;
        const matchesFallback =
          !item?.id && idx === target.storageIndex && item?.date === target.date;
        return !matchesId && !matchesFallback;
      })
    );
  };

  const handleConfirmBulkDelete = async () => {
    const idsToDelete = new Set(selectedForDelete);
    const targetsToDelete = allRecords.filter((r) => idsToDelete.has(r.id));
    setShowBulkDeleteConfirm(false);
    setSelectedForDelete([]);

    await Promise.all(targetsToDelete.map((t) => deleteManagedPhotoFile(t.imageUri)));
    await persistUpdatedStorage((rawArray) =>
      rawArray.filter((item, idx) => {
        const computedId =
          typeof item?.id === 'string' && item.id.trim().length > 0
            ? item.id
            : (item?.date || 'undated') + '__' + idx;
        return !idsToDelete.has(computedId);
      })
    );
  };

  const datasetAnimatedStyle = {
    opacity: datasetShiftAnim,
    transform: [
      {
        translateY: datasetShiftAnim.interpolate({
          inputRange: [0.2, 1],
          outputRange: [6, 0],
        }),
      },
    ],
  };

  const getEntranceStyle = (anim: Animated.Value, distance = 14, withScale = true) => ({
    opacity: anim,
    transform: withScale
      ? [
          {
            translateY: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [distance, 0],
            }),
          },
          {
            scale: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1],
            }),
          },
        ]
      : [
          {
            translateY: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [distance, 0],
            }),
          },
        ],
  });

  const chartViewportWidth = Math.max(200, width - 96);

  const isSelectionMode = selectedForDelete.length > 0;
  const chartLineColor = isDark ? '25, 207, 240' : '8, 126, 245';
  const chartLabelColor = isDark ? '169, 185, 209' : '90, 107, 140';
  const topPadding = Math.max(insets.top + 16, 44);
  const bottomPadding = Math.max(insets.bottom, 16) + 120;

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <AmbientBackground />

        {/* Safe-area top scrim so scrolled content never collides with the status bar */}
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

        {/* Floating top selection action bar (always visible at top of current screen) */}
        {isSelectionMode && (
          <View
            style={[
              styles.floatingSelectionBar,
              CARD_SHADOW,
              {
                top: Math.max(insets.top + 8, 28),
                left: horizontalPadding,
                right: horizontalPadding,
                backgroundColor: COLORS.surfaceCard,
                borderColor: COLORS.border,
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                configureSmoothLayout(reduceMotion, 180);
                setSelectedForDelete([]);
              }}
              style={styles.floatingSelBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Cancel selection"
            >
              <Text style={[styles.selectionAction, { color: COLORS.primaryAccent }]}>
                Cancel
              </Text>
            </TouchableOpacity>

            <Text style={[styles.floatingSelCount, { color: COLORS.textPrimary }]}>
              {selectedForDelete.length} Selected
            </Text>

            <TouchableOpacity
              onPress={() => setShowBulkDeleteConfirm(true)}
              style={[
                styles.floatingDeletePill,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 116, 125, 0.16)'
                    : 'rgba(230, 57, 70, 0.10)',
                  borderColor: COLORS.statusDanger,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${selectedForDelete.length} selected entries`}
            >
              <Feather name="trash-2" size={14} color={COLORS.statusDanger} />
              <Text style={[styles.selectionAction, { color: COLORS.statusDanger }]}>
                Delete
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {isLoading ? (
          <TrendScreenSkeleton topPadding={topPadding} />
        ) : (
          <Animated.ScrollView
            scrollEnabled={!isPinching}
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
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1, transform: [{ translateX: slideAnim }] }}
          >
            {/* Header */}
            <Animated.View
              style={[
                styles.headerRow,
                getEntranceStyle(animHeader, 10),
                isSelectionMode && { opacity: 0.35 },
              ]}
            >
              <Text
                style={[styles.headerTitle, { color: COLORS.textPrimary }]}
                accessibilityRole="header"
                maxFontSizeMultiplier={1.25}
              >
                Insights
              </Text>
            </Animated.View>

          {/* Compact Overview Strip */}
          <Animated.View
            style={[getEntranceStyle(animOverview, 12), isSelectionMode && { opacity: 0.35 }]}
          >
            <Animated.View
              style={[
                styles.overviewCard,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                datasetAnimatedStyle,
              ]}
            >
            <View style={styles.overviewCol}>
              <AnimatedCountUp
                value={overviewStats.totalMoodEntries}
                style={[styles.overviewNum, { color: COLORS.textPrimary }]}
                reduceMotion={reduceMotion}
              />
              <Text style={[styles.overviewLabel, { color: COLORS.primaryAccent }]}>
                Entries
              </Text>
            </View>
            <View style={[styles.overviewDivider, { backgroundColor: COLORS.border }]} />
            <View style={styles.overviewCol}>
              <Text
                style={[styles.overviewNum, { color: COLORS.textPrimary }]}
                numberOfLines={1}
              >
                {overviewStats.mostFrequentMood
                  ? overviewStats.mostFrequentMood.emoji +
                    ' ' +
                    overviewStats.mostFrequentMood.shortLabel
                  : '—'}
              </Text>
              <Text style={[styles.overviewLabel, { color: COLORS.primaryAccent }]}>
                Top Mood
              </Text>
            </View>
            <View style={[styles.overviewDivider, { backgroundColor: COLORS.border }]} />
            <View style={styles.overviewCol}>
              <AnimatedCountUp
                value={overviewStats.currentStreakDays}
                suffix="d"
                style={[styles.overviewNum, { color: COLORS.textPrimary }]}
                reduceMotion={reduceMotion}
              />
              <Text style={[styles.overviewLabel, { color: COLORS.accentAmber }]}>
                Streak
              </Text>
            </View>
            </Animated.View>
          </Animated.View>

          {/* Period Pills + Mood Over Time + Mood Distribution */}
          <Animated.View
            style={[getEntranceStyle(animChart, 12, false), isSelectionMode && { opacity: 0.35 }]}
          >
            <View style={styles.periodRow}>
              {ANALYTICS_PERIODS.map((p) => {
                const active = analyticsPeriod === p.key;
                return (
                  <PeriodPill
                    key={p.key}
                    label={p.label}
                    active={active}
                    onPress={() => {
                      setAnalyticsPeriod(p.key);
                    }}
                    activeBg={COLORS.accentElectricBlue}
                    inactiveBg={COLORS.surfaceCard}
                    borderColor={COLORS.border}
                    textColor={active ? '#FFFFFF' : COLORS.textSecondary}
                    reduceMotion={reduceMotion}
                  />
                );
              })}
            </View>

            <View ref={chartTargetRef} collapsable={false}>
              <Animated.View
                style={[
                  styles.card,
                  CARD_SHADOW,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                  datasetAnimatedStyle,
                ]}
              >
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: COLORS.textPrimary }]}>
                  Mood Over Time
                </Text>
              </View>

              {timeSeries.length === 0 ? (
                <Text style={[styles.emptyCopy, { color: COLORS.textSecondary }]}>
                  No check-ins in this period yet.
                </Text>
              ) : (
                <View style={styles.chartRow}>
                  <View style={styles.fixedYAxis}>
                    {['5', '4', '3', '2', '1'].map((val) => (
                      <Text
                        key={val}
                        style={[
                          styles.yAxisLabel,
                          { color: 'rgba(' + chartLabelColor + ', 0.9)' },
                        ]}
                      >
                        {val}
                      </Text>
                    ))}
                  </View>
                  <AnimatedMoodLineChart
                    points={timeSeries}
                    viewportWidth={chartViewportWidth}
                    height={176}
                    lineColor={'rgb(' + chartLineColor + ')'}
                    dotStrokeColor={COLORS.accentAmber}
                    dotFillColor={COLORS.surfaceCard}
                    gridColor={isDark ? COLORS.border : 'rgba(8, 126, 245, 0.10)'}
                    labelColor={'rgba(' + chartLabelColor + ', 0.9)'}
                    revealProgress={chartSweepProgress}
                    onPinchActiveChange={setIsPinching}
                  />
                </View>
              )}
              </Animated.View>
            </View>

            <Animated.View
              style={[
                styles.card,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                datasetAnimatedStyle,
              ]}
            >
              <Text style={[styles.cardTitle, { color: COLORS.textPrimary, marginBottom: 12 }]}>
                Mood Distribution
              </Text>

              {distribution.total === 0 ? (
                <Text style={[styles.emptyCopy, { color: COLORS.textSecondary }]}>
                  Complete a check-in to see mood breakdown and tags.
                </Text>
              ) : (
                <>
                  <MoodDonutChart slices={distribution.slices} total={distribution.total} />

                  {tagFrequencies.length > 0 && (
                    <View style={[styles.tagsDivider, { borderTopColor: COLORS.border }]}>
                      {tagFrequencies.map((t) => (
                        <View key={t.category + '-' + t.rawTag} style={styles.tagMiniRow}>
                          <Text style={[styles.tagMiniName, { color: COLORS.textPrimary }]}>
                            {t.label}
                          </Text>
                          <Text style={[styles.tagMiniCount, { color: COLORS.textSecondary }]}>
                            {t.count}x
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}
            </Animated.View>
          </Animated.View>

          {/* Pattern Observations */}
          <Animated.View
            style={[getEntranceStyle(animAi, 12), isSelectionMode && { opacity: 0.35 }]}
          >
            <Animated.View
              style={[
                styles.card,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                datasetAnimatedStyle,
              ]}
            >
            <View style={styles.cardHeader}>
              <View style={styles.aiTitleGroup}>
                <Ionicons name="sparkles" size={16} color={COLORS.accentAmber} />
                <Text style={[styles.cardTitle, { color: COLORS.textPrimary }]}>
                  Pattern Observations
                </Text>
                <View style={[styles.sourceTag, { backgroundColor: COLORS.accentSoft }]}>
                  <Text style={[styles.sourceTagText, { color: COLORS.primaryAccent }]}>
                    {aiSource === 'remote_ai' ? 'AI Summary' : 'Local'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => runAiSummary(true)}
                disabled={isAiLoading}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Refresh AI Summary"
              >
                {isAiLoading ? (
                  <SkeletonBox width={18} height={18} borderRadius={9} />
                ) : (
                  <Feather name="refresh-cw" size={15} color={COLORS.textSecondary} />
                )}
              </TouchableOpacity>
            </View>

            {isAiLoading && aiBullets.length === 0 ? (
              <SkeletonText lines={3} widths={['92%', '85%', '72%']} lineHeight={13} gap={8} />
            ) : (
              aiBullets.map((bullet, idx) => (
                <Text
                  key={idx}
                  style={[styles.aiBulletText, { color: COLORS.textSecondary }]}
                >
                  • {bullet}
                </Text>
              ))
            )}
            <Text style={[styles.cardSub, { color: COLORS.textMuted, marginTop: 6, fontSize: 11 }]}>
              Observational only · Not a diagnosis
            </Text>
            </Animated.View>
          </Animated.View>

          {/* Records Section */}
          <Animated.View style={getEntranceStyle(animRecords, 14)}>
            <Text
              style={[
                styles.sectionTitle,
                { color: COLORS.textPrimary },
                isSelectionMode && { opacity: 0.28 },
              ]}
            >
              Your Records
            </Text>

            <View
              style={[
                styles.searchBox,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                isSelectionMode && { opacity: 0.28 },
              ]}
            >
              <Feather name="search" size={15} color={COLORS.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: COLORS.textPrimary }]}
                placeholder="Search notes, titles, or tags..."
                placeholderTextColor={COLORS.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Feather name="x" size={15} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
              style={isSelectionMode ? { opacity: 0.28 } : undefined}
            >
              {MOOD_FILTERS.map((mf) => {
                const active = moodFilter === mf.key;
                return (
                  <TouchableOpacity
                    key={mf.key}
                    onPress={() => {
                      configureSmoothLayout(reduceMotion, 220);
                      setMoodFilter(mf.key);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active
                          ? COLORS.accentElectricBlue
                          : COLORS.surfaceCard,
                        borderColor: active ? COLORS.accentElectricBlue : COLORS.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? '#FFFFFF' : COLORS.textSecondary },
                      ]}
                    >
                      {mf.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
              style={isSelectionMode ? { opacity: 0.28 } : undefined}
            >
              {DATE_FILTERS.map((df) => {
                const active = dateFilter === df.key;
                return (
                  <TouchableOpacity
                    key={df.key}
                    onPress={() => {
                      setDateFilter(df.key);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active
                          ? COLORS.amberSoft
                          : COLORS.surfaceCard,
                        borderColor: active ? COLORS.accentAmber : COLORS.border,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Filter by date: ${df.label}`}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? COLORS.accentAmber : COLORS.textSecondary },
                      ]}
                    >
                      {df.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {hierarchicalSections.length === 0 ? (
              <View
                style={[
                  styles.card,
                  CARD_SHADOW,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                ]}
              >
                <Text style={[styles.emptyCopy, { color: COLORS.textSecondary }]}>
                  Your journey starts here. Complete a check-in or adjust filters to view entries.
                </Text>
              </View>
            ) : (
              hierarchicalSections.map((periodSection) => (
                <View key={periodSection.periodKey} style={styles.periodGroup}>
                  <Text
                    style={[
                      styles.periodHeading,
                      { color: COLORS.primaryAccent },
                      isSelectionMode && { opacity: 0.28 },
                    ]}
                  >
                    {periodSection.periodLabel.toUpperCase()}
                  </Text>

                  {periodSection.dateGroups.map((dg) => (
                    <View key={dg.dateKey} style={styles.dateGroup}>
                      <View
                        style={[
                          styles.dateRowHeader,
                          isSelectionMode && { opacity: 0.28 },
                        ]}
                      >
                        <Text style={[styles.dateTitle, { color: COLORS.textPrimary }]}>
                          {dg.dateHeading}
                        </Text>
                        <Text style={[styles.dateCount, { color: COLORS.textSecondary }]}>
                          {dg.entryCountLabel}
                        </Text>
                      </View>

                      {dg.records.map((rec) => {
                        const recSelected = selectedForDelete.includes(rec.id);
                        return (
                          <CompactRecordCard
                            key={rec.id}
                            record={rec}
                            isSelected={recSelected}
                            isDimmed={isSelectionMode && !recSelected}
                            onPress={(r) =>
                              isSelectionMode
                                ? setSelectedForDelete((prev) =>
                                    prev.includes(r.id)
                                      ? prev.filter((id) => id !== r.id)
                                      : [...prev, r.id]
                                  )
                                : setActiveRecordId(r.id)
                            }
                            onLongPress={(r) => {
                              if (!isSelectionMode) {
                                configureSmoothLayout(reduceMotion, 180);
                                setSelectedForDelete([r.id]);
                              }
                            }}
                            COLORS={COLORS}
                            CARD_SHADOW={CARD_SHADOW}
                            isDark={isDark}
                            reduceMotion={reduceMotion}
                          />
                        );
                      })}
                    </View>
                  ))}
                </View>
              ))
            )}
          </Animated.View>
        </Animated.ScrollView>
      )}

      <EntryDetailModal
        record={activeRecord}
        entryNumber={chronologicalNumber}
        hasPrevious={activeRecordIndex > 0}
        hasNext={activeRecordIndex >= 0 && activeRecordIndex < filteredRecords.length - 1}
        onSelectPrevious={() => {
          if (activeRecordIndex > 0) setActiveRecordId(filteredRecords[activeRecordIndex - 1].id);
        }}
        onSelectNext={() => {
          if (activeRecordIndex >= 0 && activeRecordIndex < filteredRecords.length - 1) {
            setActiveRecordId(filteredRecords[activeRecordIndex + 1].id);
          }
        }}
        onClose={() => setActiveRecordId(null)}
        onSaveEdit={handleSaveEdit}
        onSaveReflectionAnswer={handleSaveReflectionAnswer}
        onRequestDelete={(rec) => setPendingSingleDelete(rec)}
      />

      <SpringModal
        visible={!!pendingSingleDelete}
        onClose={() => setPendingSingleDelete(null)}
        maxWidth={360}
      >
        <Text style={[styles.dialogTitle, { color: COLORS.statusDanger }]}>
          Delete Entry?
        </Text>
        <Text style={[styles.dialogBody, { color: COLORS.textSecondary }]}>
          This entry will be permanently deleted from your device.
        </Text>
        <View style={styles.dialogActions}>
          <TouchableOpacity
            style={[styles.dialogCancelBtn, { borderColor: COLORS.border }]}
            onPress={() => setPendingSingleDelete(null)}
          >
            <Text style={[styles.dialogCancelText, { color: COLORS.textPrimary }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.dialogDeleteBtn,
              {
                borderColor: COLORS.statusDanger,
                backgroundColor: isDark
                  ? 'rgba(255, 116, 125, 0.16)'
                  : 'rgba(230, 57, 70, 0.10)',
              },
            ]}
            onPress={handleConfirmSingleDelete}
          >
            <Text style={[styles.dialogDeleteText, { color: COLORS.statusDanger }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </SpringModal>

      <SpringModal
        visible={showBulkDeleteConfirm}
        onClose={() => setShowBulkDeleteConfirm(false)}
        maxWidth={360}
      >
        <Text style={[styles.dialogTitle, { color: COLORS.statusDanger }]}>
          Delete {selectedForDelete.length} Entries?
        </Text>
        <Text style={[styles.dialogBody, { color: COLORS.textSecondary }]}>
          These selected entries will be permanently deleted from your device.
        </Text>
        <View style={styles.dialogActions}>
          <TouchableOpacity
            style={[styles.dialogCancelBtn, { borderColor: COLORS.border }]}
            onPress={() => setShowBulkDeleteConfirm(false)}
          >
            <Text style={[styles.dialogCancelText, { color: COLORS.textPrimary }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.dialogDeleteBtn,
              {
                borderColor: COLORS.statusDanger,
                backgroundColor: isDark
                  ? 'rgba(255, 116, 125, 0.16)'
                  : 'rgba(230, 57, 70, 0.10)',
              },
            ]}
            onPress={handleConfirmBulkDelete}
          >
            <Text style={[styles.dialogDeleteText, { color: COLORS.statusDanger }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </SpringModal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingHorizontal: 20 },
  headerRow: { marginBottom: 18 },
  headerTitle: { fontSize: 34, fontFamily: 'Manrope_800ExtraBold' },
  floatingSelectionBar: {
    position: 'absolute',
    zIndex: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  floatingSelBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  floatingSelCount: {
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
  },
  floatingDeletePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  selectionAction: { fontSize: 14, fontFamily: 'Manrope_700Bold' },
  overviewCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  overviewCol: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  overviewDivider: { width: 1, height: '65%', alignSelf: 'center' },
  overviewNum: { fontSize: 18, fontFamily: 'Manrope_800ExtraBold', marginBottom: 2 },
  overviewLabel: { fontSize: 11.5, fontFamily: 'Manrope_600SemiBold' },
  card: {
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  aiTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 16, fontFamily: 'Manrope_800ExtraBold' },
  cardSub: { fontSize: 12, fontFamily: 'Manrope_600SemiBold' },
  sourceTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill },
  sourceTagText: { fontSize: 10.5, fontFamily: 'Manrope_700Bold' },
  aiBulletText: { fontSize: 13.5, fontFamily: 'Manrope_500Medium', lineHeight: 20, marginBottom: 4 },
  emptyCopy: { fontSize: 13, fontFamily: 'Manrope_500Medium', textAlign: 'center', paddingVertical: 8 },
  periodRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  periodBtn: {
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  periodBtnText: { fontSize: 12.5, fontFamily: 'Manrope_700Bold' },
  chartRow: { flexDirection: 'row', alignItems: 'center' },
  fixedYAxis: {
    height: 166,
    justifyContent: 'space-between',
    paddingBottom: 24,
    paddingTop: 8,
    paddingRight: 4,
    alignItems: 'flex-end',
  },
  yAxisLabel: { fontSize: 10.5, fontFamily: 'Manrope_600SemiBold' },
  tagsDivider: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tagMiniName: { fontSize: 12.5, fontFamily: 'Manrope_700Bold' },
  tagMiniCount: { fontSize: 12, fontFamily: 'Manrope_600SemiBold' },
  sectionTitle: { fontSize: 18, fontFamily: 'Manrope_800ExtraBold', marginBottom: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    minHeight: 44,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Manrope_500Medium', paddingVertical: 8 },
  filterChipsRow: { gap: 8, marginBottom: 12, paddingRight: 20 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontFamily: 'Manrope_600SemiBold' },
  periodGroup: { marginBottom: 14 },
  periodHeading: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  dateGroup: { marginBottom: 10 },
  dateRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dateTitle: { fontSize: 14.5, fontFamily: 'Manrope_700Bold' },
  dateCount: { fontSize: 11.5, fontFamily: 'Manrope_600SemiBold' },
  recordCard: {
    borderRadius: RADIUS.lg,
    padding: 15,
    marginBottom: 10,
  },
  lowMoodFlagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  lowMoodFlagText: {
    fontSize: 11.5,
    fontFamily: 'Manrope_700Bold',
  },
  recordTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  moodBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordEmoji: { fontSize: 18 },
  recordMainCol: { flex: 1 },
  recordTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  recordMoodTitle: { fontSize: 15, fontFamily: 'Manrope_700Bold', flex: 1 },
  recordTime: { fontSize: 11.5, fontFamily: 'Manrope_600SemiBold' },
  recordSnippet: { fontSize: 12.5, fontFamily: 'Manrope_500Medium', marginTop: 2 },
  selectCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordTagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, paddingLeft: 52 },
  compactTag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  compactTagText: { fontSize: 11, fontFamily: 'Manrope_600SemiBold' },
  dialogTitle: { fontSize: 19, fontFamily: 'Manrope_800ExtraBold', marginBottom: 8, textAlign: 'center' },
  dialogBody: { fontSize: 14, fontFamily: 'Manrope_500Medium', lineHeight: 20, textAlign: 'center', marginBottom: 20 },
  dialogActions: { flexDirection: 'row', gap: 10 },
  dialogCancelBtn: { flex: 1, paddingVertical: 12, borderRadius: RADIUS.md, borderWidth: 1, alignItems: 'center' },
  dialogCancelText: { fontSize: 14, fontFamily: 'Manrope_700Bold' },
  dialogDeleteBtn: { flex: 1, paddingVertical: 12, borderRadius: RADIUS.md, borderWidth: 1, alignItems: 'center' },
  dialogDeleteText: { fontSize: 14, fontFamily: 'Manrope_700Bold' },
});