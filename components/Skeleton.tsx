import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  ViewStyle,
  DimensionValue,
  AccessibilityInfo,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { RADIUS, SPACING, ThemeColors, useTheme } from '../theme';

interface SkeletonBoxProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
  colorsOverride?: ThemeColors;
}

export function SkeletonBox({
  width = '100%',
  height,
  borderRadius = RADIUS.sm,
  style,
  colorsOverride,
}: SkeletonBoxProps) {
  const { COLORS } = useTheme();
  const activeColors = colorsOverride || COLORS;
  const pulse = useRef(new Animated.Value(0.55)).current;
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

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(0.75);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: activeColors.surfaceElevated,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

interface SkeletonTextProps {
  lines?: number;
  widths?: DimensionValue[];
  lineHeight?: number;
  gap?: number;
  colorsOverride?: ThemeColors;
}

export function SkeletonText({
  lines = 3,
  widths = ['95%', '86%', '68%'],
  lineHeight = 14,
  gap = 10,
  colorsOverride,
}: SkeletonTextProps) {
  return (
    <View style={{ gap }}>
      {Array.from({ length: lines }).map((_, idx) => (
        <SkeletonBox
          key={idx}
          width={widths[idx % widths.length]}
          height={lineHeight}
          borderRadius={6}
          colorsOverride={colorsOverride}
        />
      ))}
    </View>
  );
}

export function AppStartupSkeleton({ colorsOverride }: { colorsOverride?: ThemeColors }) {
  const { COLORS } = useTheme();
  const activeColors = colorsOverride || COLORS;

  return (
    <LinearGradient colors={activeColors.backgroundGradient} style={styles.screen}>
      <View style={styles.startupPad}>
        <View style={styles.rowBetween}>
          <View style={{ gap: 8 }}>
            <SkeletonBox width={110} height={14} colorsOverride={activeColors} />
            <SkeletonBox width={190} height={28} borderRadius={10} colorsOverride={activeColors} />
          </View>
          <SkeletonBox width={46} height={46} borderRadius={23} colorsOverride={activeColors} />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: activeColors.surfaceCard, borderColor: activeColors.border },
          ]}
        >
          <SkeletonText lines={2} widths={['88%', '64%']} lineHeight={16} colorsOverride={activeColors} />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: activeColors.surfaceCard, borderColor: activeColors.border, paddingVertical: 22 },
          ]}
        >
          <SkeletonBox width={140} height={16} style={{ marginBottom: 12 }} colorsOverride={activeColors} />
          <SkeletonBox width="100%" height={48} borderRadius={RADIUS.pill} colorsOverride={activeColors} />
        </View>

        <View style={styles.rowGap}>
          <View
            style={[
              styles.card,
              styles.flex1,
              { backgroundColor: activeColors.surfaceCard, borderColor: activeColors.border },
            ]}
          >
            <SkeletonBox width={40} height={40} borderRadius={12} style={{ marginBottom: 12 }} colorsOverride={activeColors} />
            <SkeletonBox width="70%" height={14} colorsOverride={activeColors} />
          </View>
          <View
            style={[
              styles.card,
              styles.flex1,
              { backgroundColor: activeColors.surfaceCard, borderColor: activeColors.border },
            ]}
          >
            <SkeletonBox width={40} height={40} borderRadius={12} style={{ marginBottom: 12 }} colorsOverride={activeColors} />
            <SkeletonBox width="70%" height={14} colorsOverride={activeColors} />
          </View>
        </View>
      </View>

      <View
        style={[
          styles.tabBarSkeleton,
          { backgroundColor: activeColors.tabBarBg, borderColor: activeColors.tabBarBorder },
        ]}
      >
        <SkeletonBox width={44} height={32} borderRadius={16} colorsOverride={activeColors} />
        <SkeletonBox width={44} height={32} borderRadius={16} colorsOverride={activeColors} />
        <SkeletonBox width={44} height={32} borderRadius={16} colorsOverride={activeColors} />
        <SkeletonBox width={44} height={32} borderRadius={16} colorsOverride={activeColors} />
      </View>
    </LinearGradient>
  );
}

export function TrendScreenSkeleton({ topPadding }: { topPadding: number }) {
  const { COLORS } = useTheme();

  return (
    <View style={[styles.trendPad, { paddingTop: topPadding }]}>
      <View style={styles.rowBetween}>
        <SkeletonBox width={150} height={32} borderRadius={10} />
        <SkeletonBox width={80} height={24} borderRadius={12} />
      </View>

      {/* Overview 3-column card */}
      <View
        style={[
          styles.card,
          styles.rowBetween,
          { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
        ]}
      >
        <View style={styles.centerCol}>
          <SkeletonBox width={42} height={24} style={{ marginBottom: 6 }} />
          <SkeletonBox width={54} height={11} />
        </View>
        <View style={styles.centerCol}>
          <SkeletonBox width={68} height={24} style={{ marginBottom: 6 }} />
          <SkeletonBox width={58} height={11} />
        </View>
        <View style={styles.centerCol}>
          <SkeletonBox width={36} height={24} style={{ marginBottom: 6 }} />
          <SkeletonBox width={44} height={11} />
        </View>
      </View>

      {/* Pattern Observations card */}
      <View
        style={[
          styles.card,
          { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
        ]}
      >
        <View style={[styles.rowBetween, { marginBottom: 14 }]}>
          <SkeletonBox width={155} height={18} />
          <SkeletonBox width={48} height={20} borderRadius={10} />
        </View>
        <SkeletonText lines={3} widths={['92%', '84%', '74%']} lineHeight={13} />
      </View>

      {/* Period Pills */}
      <View style={styles.rowGap}>
        <SkeletonBox width="23%" height={36} borderRadius={RADIUS.pill} />
        <SkeletonBox width="23%" height={36} borderRadius={RADIUS.pill} />
        <SkeletonBox width="23%" height={36} borderRadius={RADIUS.pill} />
        <SkeletonBox width="23%" height={36} borderRadius={RADIUS.pill} />
      </View>

      {/* Chart card */}
      <View
        style={[
          styles.card,
          { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
        ]}
      >
        <SkeletonBox width={130} height={18} style={{ marginBottom: 16 }} />
        <SkeletonBox width="100%" height={150} borderRadius={RADIUS.md} />
      </View>

      {/* Entry cards */}
      {[0, 1].map((idx) => (
        <View
          key={idx}
          style={[
            styles.card,
            styles.rowGap,
            { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border, alignItems: 'center' },
          ]}
        >
          <SkeletonBox width={42} height={42} borderRadius={14} />
          <View style={[styles.flex1, { gap: 8 }]}>
            <SkeletonBox width="55%" height={15} />
            <SkeletonBox width="80%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function QuoteViewerSkeleton({ topPadding }: { topPadding: number }) {
  const { COLORS } = useTheme();

  return (
    <View style={[styles.quoteContainer, { paddingTop: topPadding }]}>
      <View style={styles.quoteTopRow}>
        <SkeletonBox width={118} height={32} borderRadius={RADIUS.pill} />
        <SkeletonBox width={40} height={40} borderRadius={20} />
      </View>

      <View style={styles.quoteCenter}>
        <View
          style={[
            styles.card,
            {
              width: '100%',
              backgroundColor: COLORS.surfaceCard,
              borderColor: COLORS.border,
              paddingVertical: 28,
              paddingHorizontal: 22,
              gap: 14,
            },
          ]}
        >
          <SkeletonBox width={34} height={34} borderRadius={17} style={{ alignSelf: 'center', marginBottom: 6 }} />
          <SkeletonText lines={3} widths={['96%', '88%', '70%']} lineHeight={18} gap={12} />
          <SkeletonBox width={110} height={14} style={{ alignSelf: 'center', marginTop: 10 }} />
        </View>
      </View>

      <View style={styles.quoteBottomHint}>
        <SkeletonBox width={140} height={14} borderRadius={7} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'space-between',
  },
  startupPad: {
    paddingTop: 58,
    paddingHorizontal: SPACING.md + 4,
    gap: 18,
  },
  trendPad: {
    paddingHorizontal: 20,
    gap: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowGap: {
    flexDirection: 'row',
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  centerCol: {
    flex: 1,
    alignItems: 'center',
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 18,
  },
  tabBarSkeleton: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 22,
    height: 62,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  quoteContainer: {
    flex: 1,
    paddingHorizontal: 22,
    paddingBottom: 110,
    justifyContent: 'space-between',
  },
  quoteTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quoteCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quoteBottomHint: {
    alignItems: 'center',
  },
});
