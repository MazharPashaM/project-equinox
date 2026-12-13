import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, AccessibilityInfo } from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme } from '../theme';
import { SkeletonBox } from './Skeleton';

export interface DailyProgressData {
  moodCompletedToday: boolean;
  todayMoodLabel: string | null;
  breathingSessionsToday: number;
  streakDays: number;
  hasAnyHistory: boolean;
  isLoaded: boolean;
}

interface DailyProgressRowProps {
  data: DailyProgressData;
}

export default function DailyProgressRow({ data }: DailyProgressRowProps) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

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

  const targetProgress = !data.isLoaded
    ? 0
    : (data.moodCompletedToday ? 0.5 : 0) +
      (data.breathingSessionsToday > 0 ? 0.5 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progressAnim.setValue(targetProgress);
      return;
    }
    Animated.timing(progressAnim, {
      toValue: targetProgress,
      duration: 480,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [targetProgress, reduceMotion, progressAnim]);

  const moodCountText = !data.isLoaded
    ? '—'
    : data.moodCompletedToday
      ? '1/1'
      : '0/1';

  const breathingCountText = !data.isLoaded
    ? '—'
    : String(data.breathingSessionsToday);

  const streakText = !data.isLoaded
    ? '—'
    : data.streakDays === 1
      ? '1 Day'
      : data.streakDays + ' Days';

  const isOnTrack =
    data.isLoaded &&
    (data.moodCompletedToday || data.breathingSessionsToday > 0 || data.streakDays > 0);

  return (
    <View
      style={[
        styles.containerCard,
        CARD_SHADOW,
        {
          backgroundColor: COLORS.surfaceCard,
          borderColor: COLORS.border,
        },
      ]}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={
        'Your Daily Progress. Mood Check-in ' +
        moodCountText +
        ', Breathing Sessions ' +
        breathingCountText +
        ', Current Streak ' +
        streakText
      }
    >
      {/* Top Card Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Feather name="bar-chart-2" size={17} color={COLORS.accentAmber} />
          <Text
            style={[styles.headerTitle, { color: COLORS.textPrimary }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            Your Daily Progress
          </Text>
        </View>

        {data.isLoaded ? (
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: isOnTrack
                  ? isDark
                    ? 'rgba(25, 207, 240, 0.14)'
                    : 'rgba(8, 126, 245, 0.10)'
                  : COLORS.surfaceElevated,
                borderColor: isOnTrack
                  ? isDark
                    ? 'rgba(25, 207, 240, 0.35)'
                    : 'rgba(8, 126, 245, 0.24)'
                  : COLORS.border,
              },
            ]}
          >
            <Feather
              name={isOnTrack ? 'check-circle' : 'clock'}
              size={12}
              color={isOnTrack ? COLORS.primaryAccent : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.statusPillText,
                { color: isOnTrack ? COLORS.primaryAccent : COLORS.textSecondary },
              ]}
              maxFontSizeMultiplier={1.15}
            >
              {isOnTrack ? 'On Track!' : 'In Progress'}
            </Text>
          </View>
        ) : (
          <SkeletonBox width={82} height={24} borderRadius={RADIUS.pill} />
        )}
      </View>

      {/* 3 Non-Clickable Metric Columns */}
      <View style={styles.metricsRow}>
        {/* 1. Mood Check-in */}
        <View style={styles.metricCol}>
          <Feather
            name="smile"
            size={22}
            color={COLORS.primaryAccent}
            style={styles.metricIcon}
          />
          {data.isLoaded ? (
            <Text
              style={[styles.metricValue, { color: COLORS.textPrimary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {moodCountText}
            </Text>
          ) : (
            <SkeletonBox width={36} height={20} style={{ marginVertical: 3 }} />
          )}
          <Text
            style={[styles.metricLabel, { color: COLORS.textSecondary }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.15}
          >
            Mood Check-in
          </Text>
        </View>

        <View
          style={[
            styles.verticalDivider,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : COLORS.border },
          ]}
        />

        {/* 2. Breathing Sessions */}
        <View style={styles.metricCol}>
          <Feather
            name="wind"
            size={22}
            color={COLORS.accentAmber}
            style={styles.metricIcon}
          />
          {data.isLoaded ? (
            <Text
              style={[styles.metricValue, { color: COLORS.textPrimary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {breathingCountText}
            </Text>
          ) : (
            <SkeletonBox width={28} height={20} style={{ marginVertical: 3 }} />
          )}
          <Text
            style={[styles.metricLabel, { color: COLORS.textSecondary }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.15}
          >
            Breathing Sessions
          </Text>
        </View>

        <View
          style={[
            styles.verticalDivider,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : COLORS.border },
          ]}
        />

        {/* 3. Current Streak */}
        <View style={styles.metricCol}>
          <FontAwesome5
            name="fire"
            size={21}
            color={COLORS.accentAmber}
            style={styles.metricIcon}
          />
          {data.isLoaded ? (
            <Text
              style={[styles.metricValue, { color: COLORS.textPrimary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {streakText}
            </Text>
          ) : (
            <SkeletonBox width={54} height={20} style={{ marginVertical: 3 }} />
          )}
          <Text
            style={[styles.metricLabel, { color: COLORS.textSecondary }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.15}
          >
            Current Streak
          </Text>
        </View>
      </View>

      {/* Subtle animated daily completion bar */}
      <View
        style={[
          styles.progressTrack,
          { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : COLORS.surfaceElevated },
        ]}
      >
        <Animated.View
          style={[
            styles.progressFill,
            {
              backgroundColor: COLORS.primaryAccent,
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  containerCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 10,
    marginBottom: SPACING.md,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    marginHorizontal: 12,
    marginTop: 14,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 6,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_700Bold',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 11,
    fontFamily: 'Manrope_700Bold',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  metricIcon: {
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 3,
  },
  metricLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
  },
  verticalDivider: {
    width: 1,
    height: 56,
  },
});