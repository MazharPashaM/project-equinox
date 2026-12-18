import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
} from 'react-native-svg';
import Animated, {
  SharedValue,
  useAnimatedProps,
  useSharedValue,
} from 'react-native-reanimated';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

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
  index: number;
  count: number;
  cy: number;
  padX: number;
  baseStep: number;
  fillColor: string;
  strokeColor: string;
  revealProgress: SharedValue<number>;
  zoomSV: SharedValue<number>;
}

function AnimatedPointDot({
  index,
  count,
  cy,
  padX,
  baseStep,
  fillColor,
  strokeColor,
  revealProgress,
  zoomSV,
}: PointDotProps) {
  const animatedProps = useAnimatedProps(() => {
    const cx = count <= 1 ? padX + baseStep / 2 : padX + index * baseStep * zoomSV.value;
    const xRatio = count > 1 ? index / (count - 1) : 0;
    const startAt = xRatio * 0.82;
    const localT = Math.min(1, Math.max(0, (revealProgress.value - startAt) / 0.18));
    const eased = 1 - Math.pow(1 - localT, 3);
    return {
      cx,
      r: 4.5 * eased,
      strokeWidth: eased > 0.05 ? 2 : 0,
      opacity: eased > 0.02 ? 1 : 0,
    };
  });

  return (
    <AnimatedCircle
      cy={cy}
      fill={fillColor}
      stroke={strokeColor}
      animatedProps={animatedProps}
    />
  );
}

interface GuideLineProps {
  index: number;
  count: number;
  padTop: number;
  plotH: number;
  padX: number;
  baseStep: number;
  gridColor: string;
  zoomSV: SharedValue<number>;
}

function AnimatedGuideLine({
  index,
  count,
  padTop,
  plotH,
  padX,
  baseStep,
  gridColor,
  zoomSV,
}: GuideLineProps) {
  const animatedProps = useAnimatedProps(() => {
    const x = count <= 1 ? padX + baseStep / 2 : padX + index * baseStep * zoomSV.value;
    return {
      x1: x,
      x2: x,
    };
  });

  return (
    <AnimatedLine
      y1={padTop}
      y2={padTop + plotH}
      stroke={gridColor}
      strokeWidth={1}
      animatedProps={animatedProps}
    />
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
  const padBottom = 38;
  const padX = 24;
  const plotH = Math.max(1, height - padTop - padBottom);

  const [settledZoom, setSettledZoom] = useState(1);
  const [isPinching, setIsPinching] = useState(false);
  const zoomSV = useSharedValue(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);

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

  const ys = useMemo(() => {
    return points.map((pt) => {
      const clampedMood = Math.min(5, Math.max(1, pt.averageMood));
      return padTop + ((5 - clampedMood) / 4) * plotH;
    });
  }, [points, plotH]);

  const parsedLabels = useMemo(
    () => points.map((pt) => splitDateTimeLabel(pt.label)),
    [points]
  );

  const lineAnimatedProps = useAnimatedProps(() => {
    if (ys.length <= 1) {
      return {
        d: '',
        strokeDasharray: '1 1',
        strokeDashoffset: 0,
      };
    }

    const step = baseStep * zoomSV.value;
    let d = `M ${padX.toFixed(2)} ${ys[0].toFixed(2)}`;
    let totalLen = 0;

    for (let i = 1; i < ys.length; i++) {
      const prevX = padX + (i - 1) * step;
      const prevY = ys[i - 1];
      const currX = padX + i * step;
      const currY = ys[i];
      totalLen += Math.hypot(currX - prevX, currY - prevY);

      if (ys.length > 2) {
        const ctrlX = (prevX + currX) / 2;
        d += ` C ${ctrlX.toFixed(2)} ${prevY.toFixed(2)}, ${ctrlX.toFixed(2)} ${currY.toFixed(2)}, ${currX.toFixed(2)} ${currY.toFixed(2)}`;
      } else {
        d += ` L ${currX.toFixed(2)} ${currY.toFixed(2)}`;
      }
    }

    const len = Math.max(1, Math.ceil(totalLen * 1.15));
    const dashOffset = len * (1 - Math.min(1, Math.max(0, revealProgress.value)));
    return {
      d,
      strokeDasharray: `${len} ${len}`,
      strokeDashoffset: dashOffset,
    };
  });

  const handleTouchStart = (e: any) => {
    const touches = e.nativeEvent?.touches;
    if (touches && touches.length === 2) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoomSV.value;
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
      zoomSV.value = Math.min(1.8, Math.max(0.32, pinchStartZoomRef.current * ratio));
    }
  };

  const handleTouchEnd = (e: any) => {
    const touches = e.nativeEvent?.touches;
    if (!touches || touches.length < 2) {
      if (pinchStartDistRef.current !== null) {
        pinchStartDistRef.current = null;
        setSettledZoom(zoomSV.value);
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

  return (
    <ScrollView
      horizontal
      scrollEnabled={!isPinching}
      showsHorizontalScrollIndicator={false}
      style={{ flex: 1 }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <View style={{ width: svgWidth, height }}>
        <Svg width={svgWidth} height={height}>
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

          {/* Vertical guide lines (real-time UI-thread X updates) */}
          {points.map((_, idx) => (
            <AnimatedGuideLine
              key={'v-' + idx}
              index={idx}
              count={points.length}
              padTop={padTop}
              plotH={plotH}
              padX={padX}
              baseStep={baseStep}
              gridColor={gridColor}
              zoomSV={zoomSV}
            />
          ))}

          {/* Two-line stacked Date + Time X-axis labels */}
          {parsedLabels.map((lbl, idx) => {
            const showLabel = idx % labelStep === 0 || idx === parsedLabels.length - 1;
            if (!showLabel) return null;
            const x =
              points.length <= 1
                ? padX + baseStep / 2
                : padX + idx * baseStep * settledZoom;
            return (
              <React.Fragment key={'lbl-' + idx}>
                <SvgText
                  x={x}
                  y={height - 20}
                  fill={labelColor}
                  fontSize={10}
                  fontFamily="Manrope_700Bold"
                  textAnchor="middle"
                >
                  {lbl.dateLine}
                </SvgText>
                {lbl.timeLine.length > 0 && (
                  <SvgText
                    x={x}
                    y={height - 7}
                    fill={labelColor}
                    fontSize={9}
                    fontFamily="Manrope_500Medium"
                    textAnchor="middle"
                  >
                    {lbl.timeLine}
                  </SvgText>
                )}
              </React.Fragment>
            );
          })}

          {/* Animated graph line drawing left to right */}
          {points.length > 1 && (
            <AnimatedPath
              fill="none"
              stroke={lineColor}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              animatedProps={lineAnimatedProps}
            />
          )}

          {/* Animated data points scaling small -> original size */}
          {ys.map((cy, idx) => (
            <AnimatedPointDot
              key={'dot-' + idx}
              index={idx}
              count={points.length}
              cy={cy}
              padX={padX}
              baseStep={baseStep}
              fillColor={dotFillColor}
              strokeColor={dotStrokeColor}
              revealProgress={revealProgress}
              zoomSV={zoomSV}
            />
          ))}
        </Svg>
      </View>
    </ScrollView>
  );
}
