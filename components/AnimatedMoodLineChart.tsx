import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import Animated, {
  SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface MoodChartPoint {
  label: string;
  averageMood: number;
}

interface AnimatedMoodLineChartProps {
  points: MoodChartPoint[];
  viewportWidth: number;
  height?: number;
  lineColor: string;
  dotStrokeColor: string;
  dotFillColor: string;
  gridColor: string;
  labelColor: string;
  revealProgress: SharedValue<number>;
  onPinchActiveChange?: (pinching: boolean) => void;
}

interface PointDotProps {
  cx: number;
  cy: number;
  xRatio: number;
  fillColor: string;
  strokeColor: string;
  revealProgress: SharedValue<number>;
}

function AnimatedPointDot({
  cx,
  cy,
  xRatio,
  fillColor,
  strokeColor,
  revealProgress,
}: PointDotProps) {
  const animatedProps = useAnimatedProps(() => {
    const startAt = xRatio * 0.82;
    const localT = Math.min(1, Math.max(0, (revealProgress.value - startAt) / 0.18));
    const eased = 1 - Math.pow(1 - localT, 3);
    return {
      r: 4.5 * eased,
      strokeWidth: eased > 0.05 ? 2 : 0,
      opacity: eased > 0.02 ? 1 : 0,
    };
  });

  return (
    <AnimatedCircle
      cx={cx}
      cy={cy}
      fill={fillColor}
      stroke={strokeColor}
      animatedProps={animatedProps}
    />
  );
}

interface PointLabelProps {
  ptX: number;
  dateLine: string;
  timeLine: string;
  labelColor: string;
  zoomSV: SharedValue<number>;
  settledZoomSV: SharedValue<number>;
  pinchAnchorContentXSV: SharedValue<number>;
}

function AnimatedPointLabel({
  ptX,
  dateLine,
  timeLine,
  labelColor,
  zoomSV,
  settledZoomSV,
  pinchAnchorContentXSV,
}: PointLabelProps) {
  const animStyle = useAnimatedStyle(() => {
    const scale = zoomSV.value / Math.max(0.01, settledZoomSV.value);
    const anchor = pinchAnchorContentXSV.value;
    const visualX = anchor + scale * (ptX - anchor);
    return {
      transform: [{ translateX: visualX - ptX }],
    };
  });

  return (
    <Animated.View style={[styles.labelSlot, { left: ptX - 34 }, animStyle]}>
      <Text style={[styles.dateText, { color: labelColor }]} numberOfLines={1}>
        {dateLine}
      </Text>
      {timeLine.length > 0 && (
        <Text style={[styles.timeText, { color: labelColor }]} numberOfLines={1}>
          {timeLine}
        </Text>
      )}
    </Animated.View>
  );
}

function splitDateTimeLabel(raw: string): { dateLine: string; timeLine: string } {
  const match = raw.trim().match(/^([A-Za-z]+\s+\d+)\s+(.+)$/);
  if (match) {
    return { dateLine: match[1], timeLine: match[2] };
  }
  return { dateLine: raw, timeLine: '' };
}

export default function AnimatedMoodLineChart({
  points,
  viewportWidth,
  height = 176,
  lineColor,
  dotStrokeColor,
  dotFillColor,
  gridColor,
  labelColor,
  revealProgress,
  onPinchActiveChange,
}: AnimatedMoodLineChartProps) {
  const padTop = 14;
  const labelBandH = 34;
  const padBottom = 6;
  const padX = 38;
  const svgHeight = Math.max(80, height - labelBandH);
  const plotH = Math.max(1, svgHeight - padTop - padBottom);

  const isFocused = useIsFocused();
  const [settledZoom, setSettledZoom] = useState(1);
  const [isPinching, setIsPinching] = useState(false);
  const zoomSV = useSharedValue(1);
  const settledZoomSV = useSharedValue(1);
  const pinchAnchorContentXSV = useSharedValue(0);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollOffsetRef = useRef(0);
  const prevPointsRef = useRef(points);
  const pendingScrollToEndRef = useRef(true);
  if (prevPointsRef.current !== points) {
    prevPointsRef.current = points;
    pendingScrollToEndRef.current = true;
  }
  const pendingPinchScrollXRef = useRef<number | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const pinchAnchorViewportXRef = useRef(viewportWidth / 2);
  const pinchAnchorContentXRef = useRef(0);

  const baseStep = useMemo(() => {
    if (points.length <= 1) return Math.max(1, viewportWidth - padX * 2);
    return Math.max(76, (viewportWidth - padX * 2) / (points.length - 1));
  }, [points.length, viewportWidth]);

  const svgWidth = useMemo(() => {
    if (points.length <= 1) return viewportWidth;
    return Math.max(
      viewportWidth,
      Math.round(padX * 2 + (points.length - 1) * baseStep * settledZoom)
    );
  }, [points.length, viewportWidth, baseStep, settledZoom]);

  const svgWidthRef = useRef(svgWidth);
  svgWidthRef.current = svgWidth;
  const viewportWidthRef = useRef(viewportWidth);
  viewportWidthRef.current = viewportWidth;

  // Keep settledZoomSV synchronized with React's committed svgWidth to prevent release flash
  useLayoutEffect(() => {
    settledZoomSV.value = settledZoom;
  }, [settledZoom, settledZoomSV]);

  // Reset zoom to 1x and scroll to latest data ONLY when returning to Trend or changing period/points
  useEffect(() => {
    if (!isFocused) return;
    pendingPinchScrollXRef.current = null;
    pendingScrollToEndRef.current = true;
    zoomSV.value = 1;
    settledZoomSV.value = 1;
    pinchAnchorContentXSV.value = 0;
    setSettledZoom(1);
    const timer = setTimeout(() => {
      if (pendingScrollToEndRef.current) {
        pendingScrollToEndRef.current = false;
        const targetX = Math.max(0, svgWidthRef.current - viewportWidthRef.current);
        scrollRef.current?.scrollTo({ x: targetX, animated: false });
        scrollOffsetRef.current = targetX;
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [points, isFocused, zoomSV, settledZoomSV, pinchAnchorContentXSV]);

  const { coords, pathD, pathLength, parsedLabels } = useMemo(() => {
    if (points.length === 0) {
      return { coords: [], pathD: '', pathLength: 1, parsedLabels: [] };
    }

    const step = baseStep * settledZoom;
    const mapped = points.map((pt, idx) => {
      const clampedMood = Math.min(5, Math.max(1, pt.averageMood));
      const x =
        points.length === 1
          ? padX + (svgWidth - padX * 2) / 2
          : padX + idx * step;
      const y = padTop + ((5 - clampedMood) / 4) * plotH;
      return { x, y };
    });

    const labels = points.map((pt) => splitDateTimeLabel(pt.label));

    if (mapped.length === 1) {
      return { coords: mapped, pathD: '', pathLength: 1, parsedLabels: labels };
    }

    let d = `M ${mapped[0].x.toFixed(2)} ${mapped[0].y.toFixed(2)}`;
    let totalLen = 0;

    for (let i = 1; i < mapped.length; i++) {
      const prev = mapped[i - 1];
      const curr = mapped[i];
      totalLen += Math.hypot(curr.x - prev.x, curr.y - prev.y);

      if (mapped.length > 2) {
        const ctrlX = (prev.x + curr.x) / 2;
        d += ` C ${ctrlX.toFixed(2)} ${prev.y.toFixed(2)}, ${ctrlX.toFixed(2)} ${curr.y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
      } else {
        d += ` L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
      }
    }

    return {
      coords: mapped,
      pathD: d,
      pathLength: Math.max(1, Math.ceil(totalLen * 1.15)),
      parsedLabels: labels,
    };
  }, [points, baseStep, settledZoom, svgWidth, plotH]);

  const lineAnimatedProps = useAnimatedProps(() => {
    const dashOffset = pathLength * (1 - Math.min(1, Math.max(0, revealProgress.value)));
    return {
      strokeDashoffset: dashOffset,
    };
  });

  // Pure GPU matrix transform anchored at pinch focal point (zero scroll jump)
  const chartPinchStyle = useAnimatedStyle(() => {
    const scale = zoomSV.value / Math.max(0.01, settledZoomSV.value);
    const tx =
      ((scale - 1) * svgWidth) / 2 - (scale - 1) * pinchAnchorContentXSV.value;
    return {
      transform: [{ translateX: tx }, { scaleX: scale }],
    };
  });

  const handleTouchStart = (e: any) => {
    const touches = e.nativeEvent?.touches;
    if (touches && touches.length === 2) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoomSV.value;

      const focalViewportX = viewportWidth / 2;
      const maxScroll = Math.max(0, svgWidth - viewportWidth);
      const currentScroll = Math.min(maxScroll, Math.max(0, scrollOffsetRef.current));
      const anchorContentX = Math.min(svgWidth, Math.max(0, currentScroll + focalViewportX));

      pinchAnchorViewportXRef.current = focalViewportX;
      pinchAnchorContentXRef.current = anchorContentX;
      pinchAnchorContentXSV.value = anchorContentX;

      setIsPinching(true);
      onPinchActiveChange?.(true);
    }
  };

  const handleTouchMove = (e: any) => {
    const touches = e.nativeEvent?.touches;
    if (touches && touches.length === 2 && pinchStartDistRef.current) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(1, pinchStartDistRef.current);
      zoomSV.value = Math.min(1.8, Math.max(0.4, pinchStartZoomRef.current * ratio));
    }
  };

  const handleTouchEnd = (e: any) => {
    const touches = e.nativeEvent?.touches;
    if (!touches || touches.length < 2) {
      if (pinchStartDistRef.current !== null) {
        pinchStartDistRef.current = null;
        const finalZoom = zoomSV.value;
        const newSvgWidth =
          points.length <= 1
            ? viewportWidth
            : Math.max(
                viewportWidth,
                Math.round(padX * 2 + (points.length - 1) * baseStep * finalZoom)
              );
        const scale = finalZoom / Math.max(0.01, settledZoom);
        const rawScrollX =
          pinchAnchorContentXRef.current * scale - pinchAnchorViewportXRef.current;
        const clampedScrollX = Math.min(
          Math.max(0, newSvgWidth - viewportWidth),
          Math.max(0, rawScrollX)
        );
        pendingScrollToEndRef.current = false;
        pendingPinchScrollXRef.current = clampedScrollX;
        setSettledZoom(finalZoom);
      }
      if (isPinching) {
        setIsPinching(false);
        onPinchActiveChange?.(false);
      }
    }
  };

  const gridLevels = [5, 4, 3, 2, 1];
  const currentStep = baseStep * settledZoom;
  const labelStep = Math.max(1, Math.ceil(68 / Math.max(1, currentStep)));

  let lastShownIdx = -labelStep;
  const labelVisibility = parsedLabels.map((_, idx) => {
    if (idx === parsedLabels.length - 1) {
      return idx - lastShownIdx >= Math.max(1, Math.floor(labelStep * 0.65));
    }
    if (idx % labelStep === 0) {
      lastShownIdx = idx;
      return true;
    }
    return false;
  });

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      scrollEnabled={!isPinching}
      showsHorizontalScrollIndicator={false}
      style={{ flex: 1 }}
      scrollEventThrottle={16}
      onScroll={(e) => {
        scrollOffsetRef.current = e.nativeEvent.contentOffset.x;
      }}
      onContentSizeChange={(contentWidth) => {
        if (pendingPinchScrollXRef.current !== null) {
          const targetX = pendingPinchScrollXRef.current;
          pendingPinchScrollXRef.current = null;
          scrollRef.current?.scrollTo({ x: targetX, animated: false });
          scrollOffsetRef.current = targetX;
        } else if (pendingScrollToEndRef.current) {
          pendingScrollToEndRef.current = false;
          const targetX = Math.max(0, contentWidth - viewportWidth);
          scrollRef.current?.scrollTo({ x: targetX, animated: false });
          scrollOffsetRef.current = targetX;
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <View style={{ width: svgWidth, height }}>
        <Animated.View style={[{ width: svgWidth, height: svgHeight }, chartPinchStyle]}>
          <Svg width={svgWidth} height={svgHeight}>
            {/* Stationary horizontal grid lines */}
            {gridLevels.map((lvl) => {
              const y = padTop + ((5 - lvl) / 4) * plotH;
              return (
                <Line
                  key={'h-' + lvl}
                  x1={padX}
                  y1={y}
                  x2={svgWidth - padX}
                  y2={y}
                  stroke={gridColor}
                  strokeWidth={1}
                />
              );
            })}

            {/* Vertical guide lines */}
            {coords.map((pt, idx) => (
              <Line
                key={'v-' + idx}
                x1={pt.x}
                y1={padTop}
                x2={pt.x}
                y2={padTop + plotH}
                stroke={gridColor}
                strokeWidth={1}
              />
            ))}

            {/* Animated graph line drawing left to right */}
            {pathD.length > 0 && (
              <AnimatedPath
                d={pathD}
                fill="none"
                stroke={lineColor}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`${pathLength} ${pathLength}`}
                animatedProps={lineAnimatedProps}
              />
            )}

            {/* Animated data points scaling small -> original size */}
            {coords.map((pt, idx) => (
              <AnimatedPointDot
                key={'dot-' + idx}
                cx={pt.x}
                cy={pt.y}
                xRatio={coords.length > 1 ? idx / (coords.length - 1) : 0}
                fillColor={dotFillColor}
                strokeColor={dotStrokeColor}
                revealProgress={revealProgress}
              />
            ))}
          </Svg>
        </Animated.View>

        {/* Unstretched, point-locked two-line Date + Time X-axis labels */}
        <View style={[styles.labelBand, { width: svgWidth, height: labelBandH }]}>
          {coords.map((pt, idx) => {
            const lbl = parsedLabels[idx];
            if (!labelVisibility[idx] || !lbl) return null;
            return (
              <AnimatedPointLabel
                key={'lbl-' + idx}
                ptX={pt.x}
                dateLine={lbl.dateLine}
                timeLine={lbl.timeLine}
                labelColor={labelColor}
                zoomSV={zoomSV}
                settledZoomSV={settledZoomSV}
                pinchAnchorContentXSV={pinchAnchorContentXSV}
              />
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  labelBand: {
    position: 'relative',
    overflow: 'visible',
  },
  labelSlot: {
    position: 'absolute',
    top: 2,
    width: 68,
    alignItems: 'center',
  },
  dateText: {
    fontSize: 10,
    fontFamily: 'Manrope_700Bold',
    textAlign: 'center',
  },
  timeText: {
    fontSize: 9,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    marginTop: 1,
  },
});
