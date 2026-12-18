import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
} from 'react-native-svg';
import Animated, {
  SharedValue,
  useAnimatedProps,
} from 'react-native-reanimated';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface MoodChartPoint {
  label: string;
  averageMood: number;
}

interface AnimatedMoodLineChartProps {
  points: MoodChartPoint[];
  width: number;
  height?: number;
  lineColor: string;
  dotStrokeColor: string;
  dotFillColor: string;
  gridColor: string;
  labelColor: string;
  revealProgress: SharedValue<number>;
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
    // Subtle cubic ease-out pop from 0 -> 4.5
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

export default function AnimatedMoodLineChart({
  points,
  width,
  height = 166,
  lineColor,
  dotStrokeColor,
  dotFillColor,
  gridColor,
  labelColor,
  revealProgress,
}: AnimatedMoodLineChartProps) {
  const padTop = 14;
  const padBottom = 28;
  const padX = 24;
  const plotH = Math.max(1, height - padTop - padBottom);
  const plotW = Math.max(1, width - padX * 2);

  const { coords, pathD, pathLength } = useMemo(() => {
    if (points.length === 0) {
      return { coords: [], pathD: '', pathLength: 1 };
    }

    const mapped = points.map((pt, idx) => {
      const clampedMood = Math.min(5, Math.max(1, pt.averageMood));
      const x =
        points.length === 1
          ? padX + plotW / 2
          : padX + (idx / (points.length - 1)) * plotW;
      const y = padTop + ((5 - clampedMood) / 4) * plotH;
      return { x, y, label: pt.label };
    });

    if (mapped.length === 1) {
      return { coords: mapped, pathD: '', pathLength: 1 };
    }

    let d = `M ${mapped[0].x.toFixed(2)} ${mapped[0].y.toFixed(2)}`;
    let totalLen = 0;

    for (let i = 1; i < mapped.length; i++) {
      const prev = mapped[i - 1];
      const curr = mapped[i];
      const segDist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      totalLen += segDist;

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
    };
  }, [points, plotW, plotH]);

  const lineAnimatedProps = useAnimatedProps(() => {
    const dashOffset = pathLength * (1 - Math.min(1, Math.max(0, revealProgress.value)));
    return {
      strokeDashoffset: dashOffset,
    };
  });

  const gridLevels = [5, 4, 3, 2, 1];
  const pointSpacing = coords.length > 1 ? plotW / (coords.length - 1) : plotW;
  const labelStep = Math.max(1, Math.ceil(54 / Math.max(1, pointSpacing)));

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {/* Stationary horizontal grid lines */}
        {gridLevels.map((lvl) => {
          const y = padTop + ((5 - lvl) / 4) * plotH;
          return (
            <Line
              key={'h-' + lvl}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke={gridColor}
              strokeWidth={1}
            />
          );
        })}

        {/* Stationary vertical guide lines & X-axis labels (auto-thinned when compressed) */}
        {coords.map((pt, idx) => {
          const showLabel = idx % labelStep === 0 || idx === coords.length - 1;
          return (
            <React.Fragment key={'v-' + idx}>
              <Line
                x1={pt.x}
                y1={padTop}
                x2={pt.x}
                y2={padTop + plotH}
                stroke={gridColor}
                strokeWidth={1}
              />
              {showLabel && (
                <SvgText
                  x={pt.x}
                  y={height - 8}
                  fill={labelColor}
                  fontSize={10}
                  fontFamily="Manrope_600SemiBold"
                  textAnchor="middle"
                >
                  {pt.label}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}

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

        {/* Animated data points scaling from small -> original size */}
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
    </View>
  );
}
