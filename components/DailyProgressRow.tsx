import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, AccessibilityInfo } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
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
import AnimatedCountUp from './AnimatedCountUp';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const TRACK_HEIGHT = 12;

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
  const isFocused = useIsFocused();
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
    if (!isFocused || trackWidth <= 0 || !data.isLoaded) return;
    if (reduceMotion) {
      progressSV.value = targetProgress;
      return;
    }
    progressSV.value = 0;
    progressSV.value = withTiming(targetProgress, {
      duration: 850,
      easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
    });
  }, [isFocused, targetProgress, trackWidth, data.isLoaded, reduceMotion, progressSV]);

  useEffect(() => {
    if (!isFocused || reduceMotion || targetProgress <= 0) {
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
  }, [isFocused, reduceMotion, targetProgress, wavePhase]);

  const waveAnimatedProps = useAnimatedProps(() => {
    const fillX = trackWidth * progressSV.value;
    if (fillX <= 1) return { d: 'M 0 0 L 0 0 Z' };

    const phase = wavePhase.value;
    const waveAmp = reduceMotion ? 0 : 2.1;
    const baseTopY = reduceMotion ? 0 : waveAmp;
    const edgeAmp = reduceMotion ? 0 : 3.2;

    const q1x = fillX * 0.2;
    const q2x = fillX * 0.45;
    const q3x = fillX * 0.7;
    const q4x = fillX * 0.88;
    const y1 = baseTopY + Math.sin(phase + 0.6) * waveAmp;
    const y2 = baseTopY + Math.sin(phase + 2.2) * waveAmp;
    const y3 = baseTopY + Math.sin(phase + 3.8) * waveAmp;
    const y4 = baseTopY + Math.sin(phase + 5.1) * waveAmp;

    const crest1X = Math.max(0, fillX + Math.sin(phase) * edgeAmp);
    const crest2X = Math.max(0, fillX - Math.sin(phase + 1.45) * edgeAmp);
    const bottomEdgeX = Math.max(0, fillX + Math.sin(phase + 2.5) * (edgeAmp * 0.65));

    return {
      d:
        `M 0 ${baseTopY.toFixed(2)}` +
        ` Q ${q1x.toFixed(2)} ${y1.toFixed(2)} ${q2x.toFixed(2)} ${y2.toFixed(2)}` +
        ` Q ${q3x.toFixed(2)} ${y3.toFixed(2)} ${q4x.toFixed(2)} ${y4.toFixed(2)}` +
        ` L ${fillX.toFixed(2)} ${baseTopY.toFixed(2)}` +
        ` Q ${crest1X.toFixed(2)} ${(TRACK_HEIGHT * 0.25).toFixed(2)} ${fillX.toFixed(2)} ${(TRACK_HEIGHT / 2).toFixed(2)}` +
        ` Q ${crest2X.toFixed(2)} ${(TRACK_HEIGHT * 0.75).toFixed(2)} ${bottomEdgeX.toFixed(2)} ${TRACK_HEIGHT}` +
        ` L 0 ${TRACK_HEIGHT} Z`,
    };
  });

  const secondaryWaveProps = useAnimatedProps(() => {
    const fillX = trackWidth * progressSV.value;
    if (fillX <= 1) return { d: 'M 0 0 L 0 0 Z' };

    const phase = wavePhase.value + 2.1;
    const waveAmp = reduceMotion ? 0 : 2.1 * 1.15;
    const baseTopY = reduceMotion ? 0 : waveAmp;
    const edgeAmp = reduceMotion ? 0 : 3.2 * 1.15;

    const q1x = fillX * 0.2;
    const q2x = fillX * 0.45;
    const q3x = fillX * 0.7;
    const q4x = fillX * 0.88;
    const y1 = baseTopY + Math.sin(phase + 0.6) * waveAmp;
    const y2 = baseTopY + Math.sin(phase + 2.2) * waveAmp;
    const y3 = baseTopY + Math.sin(phase + 3.8) * waveAmp;
    const y4 = baseTopY + Math.sin(phase + 5.1) * waveAmp;

    const crest1X = Math.max(0, fillX + Math.sin(phase) * edgeAmp);
    const crest2X = Math.max(0, fillX - Math.sin(phase + 1.45) * edgeAmp);
    const bottomEdgeX = Math.max(0, fillX + Math.sin(phase + 2.5) * (edgeAmp * 0.65));

    return {
      d:
        `M 0 ${baseTopY.toFixed(2)}` +
        ` Q ${q1x.toFixed(2)} ${y1.toFixed(2)} ${q2x.toFixed(2)} ${y2.toFixed(2)}` +
        ` Q ${q3x.toFixed(2)} ${y3.toFixed(2)} ${q4x.toFixed(2)} ${y4.toFixed(2)}` +
        ` L ${fillX.toFixed(2)} ${baseTopY.toFixed(2)}` +
        ` Q ${crest1X.toFixed(2)} ${(TRACK_HEIGHT * 0.25).toFixed(2)} ${fillX.toFixed(2)} ${(TRACK_HEIGHT / 2).toFixed(2)}` +
        ` Q ${crest2X.toFixed(2)} ${(TRACK_HEIGHT * 0.75).toFixed(2)} ${bottomEdgeX.toFixed(2)} ${TRACK_HEIGHT}` +
        ` L 0 ${TRACK_HEIGHT} Z`,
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
            <AnimatedCountUp
              value={data.breathingSessionsToday}
              style={[styles.metricValue, { color: COLORS.textPrimary }]}
              reduceMotion={reduceMotion}
              maxFontSizeMultiplier={1.2}
            />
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
            <AnimatedCountUp
              value={data.streakDays}
              suffix={data.streakDays === 1 ? ' Day' : ' Days'}
              style={[styles.metricValue, { color: COLORS.textPrimary }]}
              reduceMotion={reduceMotion}
              maxFontSizeMultiplier={1.2}
            />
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
      <View style={styles.trackWrapper}>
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
              height={TRACK_HEIGHT}
              style={styles.waveSvg}
              pointerEvents="none"
            >
              {/* Secondary translucent wave crest */}
              <AnimatedPath
                animatedProps={secondaryWaveProps}
                fill={activeColor}
                fillOpacity={0.38}
              />
              {/* Crisp wavy liquid fill */}
              <AnimatedPath
                animatedProps={waveAnimatedProps}
                fill={activeColor}
              />
            </Svg>
          )}
        </View>

        {/* Redesigned 50% milestone step node */}
        <View
          style={[
            styles.stepNode,
            {
              backgroundColor:
                targetProgress >= 0.5
                  ? activeColor
                  : isDark
                    ? '#16284F'
                    : COLORS.surfaceCard,
              borderColor: COLORS.surfaceCard,
            },
          ]}
        >
          {targetProgress >= 0.5 && (
            <Feather name="check" size={9} color="#FFFFFF" />
          )}
        </View>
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
  trackWrapper: {
    marginHorizontal: 12,
    marginTop: 18,
    justifyContent: 'center',
  },
  progressTrack: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  waveSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  stepNode: {
    position: 'absolute',
    left: '50%',
    width: 16,
    height: 16,
    borderRadius: 8,
    marginLeft: -8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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