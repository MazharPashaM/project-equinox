import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { G, Circle } from 'react-native-svg';
import { MoodDistributionSlice } from '../utils/insightsAnalytics';
import { useTheme } from '../theme';

interface MoodDonutChartProps {
  slices: MoodDistributionSlice[];
  total: number;
}

export default function MoodDonutChart({ slices, total }: MoodDonutChartProps) {
  const { COLORS, isDark } = useTheme();
  const { width } = useWindowDimensions();

  const isCompact = width < 360;
  const size = isCompact ? 112 : width >= 600 ? 140 : 128;
  const strokeWidth = isCompact ? 16 : 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const nonZeroSlices = slices.filter((s) => s.count > 0);
  let cumulativePercent = 0;

  return (
    <View style={[styles.container, { gap: isCompact ? 12 : 16 }]}>
      <View style={[styles.chartWrap, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox={'0 0 ' + size + ' ' + size}>
          <G rotation="-90" origin={center + ', ' + center}>
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={isDark ? COLORS.surfaceElevated : 'rgba(8, 126, 245, 0.10)'}
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {total > 0 &&
              nonZeroSlices.map((slice) => {
                const fraction = slice.count / total;
                const arcLength = fraction * circumference;
                const strokeDasharray =
                  Math.max(arcLength - (nonZeroSlices.length > 1 ? 2 : 0), 1) +
                  ' ' +
                  circumference;
                const strokeDashoffset = -cumulativePercent * circumference;
                cumulativePercent += fraction;

                return (
                  <Circle
                    key={slice.mood.value}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={slice.mood.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="butt"
                    fill="transparent"
                  />
                );
              })}
          </G>
        </Svg>

        <View style={styles.centerOverlay} pointerEvents="none">
          <Text
            style={[styles.centerValue, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.15}
          >
            {total}
          </Text>
          <Text
            style={[styles.centerLabel, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.15}
          >
            {total === 1 ? 'Entry' : 'Entries'}
          </Text>
        </View>
      </View>

      <View style={styles.legendCol}>
        {slices.map((slice) => (
          <View
            key={slice.mood.value}
            style={styles.legendRow}
            accessible
            accessibilityLabel={
              slice.mood.label + ': ' + slice.count + ', ' + slice.percentage + '%'
            }
          >
            <View style={[styles.legendDot, { backgroundColor: slice.mood.color }]} />
            <Text
              style={[styles.legendName, { color: COLORS.textPrimary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {slice.mood.shortLabel}
            </Text>
            <Text
              style={[styles.legendCount, { color: COLORS.textSecondary }]}
              maxFontSizeMultiplier={1.15}
            >
              {slice.count} ({slice.percentage}%)
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  chartWrap: {
    width: 128,
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerValue: {
    fontSize: 22,
    fontFamily: 'Manrope_800ExtraBold',
  },
  centerLabel: {
    fontSize: 10,
    fontFamily: 'Manrope_600SemiBold',
  },
  legendCol: {
    flex: 1,
    gap: 7,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginRight: 8,
  },
  legendName: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Manrope_600SemiBold',
  },
  legendCount: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
});