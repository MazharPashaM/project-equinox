import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, AccessibilityInfo } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import Reanimated, {
  Easing as ReanimatedEasing,
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { RADIUS, SPACING, useTheme } from '../theme';
import { SkeletonBox } from './Skeleton';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const TRACK_HEIGHT = 10;
const SVG_PAD_Y = 6;
const SVG_HEIGHT = TRACK_HEIGHT + SVG_PAD_Y * 2;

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
  const progressSV = useSharedValue(0);
  const wavePhase = useSharedValue(0);
  const [trackWidth, setTrackWidth] = useState(0);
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
    if (trackWidth <= 0 || !data.isLoaded) return;
    if (reduceMotion) {
      progressSV.value = targetProgress;
      return;
    }
    progressSV.value = withTiming(targetProgress, {
      duration: 820,
      easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
    });
  }, [targetProgress, trackWidth, data.isLoaded, reduceMotion, progressSV]);

  useEffect(() => {
    if (reduceMotion || targetProgress <= 0) {
      cancelAnimation(wavePhase);
      wavePhase.value = 0;
      return;
    }
    wavePhase.value = 0;
    wavePhase.value = withRepeat(
      withTiming(Math.PI * 2, {
        duration: 1600,
        easing: ReanimatedEasing.linear,
      }),
      -1,
      false
    );
    return () => cancelAnimation(wavePhase);
  }, [reduceMotion, targetProgress, wavePhase]);

  const buildWavePath = (fillX: number, phase: number, isReduced: boolean) => {
    'worklet';
    if (fillX <= 1) return 'M 0 0 L 0 0 Z';

    const topY = SVG_PAD_Y;
    const bottomY = SVG_PAD_Y + TRACK_HEIGHT;
    const midY = SVG_PAD_Y + TRACK_HEIGHT / 2;
    const waveAmp = isReduced ? 0 : 0.9;
    const edgeAmp = isReduced ? 0 : 2.6;

    // Gentle traveling surface wave along the top edge
    const steps = 6;
    let d = `M 0 ${topY}`;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = fillX * t;
      const y = topY + Math.sin(phase + t * Math.PI * 2.2) * waveAmp;
      d += ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
    }

    // Fluid vertical sine-wave leading edge
    const crest1X = Math.max(0, fillX + Math.sin(phase) * edgeAmp);
    const crest2X = Math.max(0, fillX - Math.sin(phase + 1.35) * edgeAmp);
    const bottomEdgeX = Math.max(0, fillX + Math.sin(phase + 2.4) * (edgeAmp * 0.65));

    d += ` Q ${crest1X.toFixed(2)} ${(topY + TRACK_HEIGHT * 0.25).toFixed(2)} ${fillX.toFixed(2)} ${midY.toFixed(2)}`;
    d += ` Q ${crest2X.toFixed(2)} ${(topY + TRACK_HEIGHT * 0.75).toFixed(2)} ${bottomEdgeX.toFixed(2)} ${bottomY}`;
    d += ` L 0 ${bottomY} Z`;
    return d;
  };

  const waveAnimatedProps = useAnimatedProps(() => {
    const fillX = trackWidth * progressSV.value;
    return {
      d: buildWavePath(fillX, wavePhase.value, reduceMotion),
    };
  });

  const activeColor = targetProgress >= 1 ? COLORS.accentAmber : COLORS.primaryAccent;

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
    <LinearGradient
      colors={COLORS.cardGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.containerCard,
        CARD_SHADOW,
        {
          borderColor: COLORS.cardGlowBorder,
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

      {/* Wavy luminous 2-milestone daily completion track */}
      <View
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        style={[
          styles.progressTrack,
          { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : COLORS.surfaceElevated },
        ]}
      >
        {trackWidth > 0 && targetProgress > 0 && (
          <Svg
            width={trackWidth}
            height={SVG_HEIGHT}
            style={styles.waveSvg}
            pointerEvents="none"
          >
            {/* Soft outer luminous bloom */}
            <AnimatedPath
              animatedProps={waveAnimatedProps}
              fill={activeColor}
              fillOpacity={0.28}
              stroke={activeColor}
              strokeWidth={5}
              strokeOpacity={0.22}
              strokeLinejoin="round"
            />
            {/* Crisp wavy liquid fill */}
            <AnimatedPath
              animatedProps={waveAnimatedProps}
              fill={activeColor}
            />
          </Svg>
        )}

        {/* 50% midpoint milestone divider */}
        <View
          style={[
            styles.milestoneTick,
            { backgroundColor: COLORS.surfaceCard },
          ]}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  containerCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingTop: 16,
    paddingBottom: 18,
    paddingHorizontal: 10,
    marginBottom: SPACING.md,
  },
  progressTrack: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    marginHorizontal: 12,
    marginTop: 18,
    justifyContent: 'center',
  },
  waveSvg: {
    position: 'absolute',
    top: -SVG_PAD_Y,
    left: 0,
  },
  milestoneTick: {
    position: 'absolute',
    left: '50%',
    width: 2,
    height: TRACK_HEIGHT,
    marginLeft: -1,
    opacity: 0.75,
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