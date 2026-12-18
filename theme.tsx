import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import {
  View,
  Dimensions,
  Appearance,
  StyleSheet,
  Image,
  LayoutChangeEvent,
  ViewStyle,
  AccessibilityInfo,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { captureScreen } from 'react-native-view-shot';
import MaskedView from '@react-native-masked-view/masked-view';
import Svg, { Path, Defs, RadialGradient, Stop, Rect } from 'react-native-svg';

const SCREEN = Dimensions.get('screen');
const AnimatedPath = Animated.createAnimatedComponent(Path);

const SafeMaskedView = MaskedView as unknown as React.ComponentType<{
  style?: any;
  maskElement: React.ReactElement;
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
  children?: React.ReactNode;
}>;

export interface ThemeColors {
  backgroundPrimary: string;
  backgroundSecondary: string;
  backgroundGradient: readonly [string, string];
  surfaceCard: string;
  surfaceElevated: string;
  cardGradient: readonly [string, string];
  cardGlowBorder: string;
  accentElectricBlue: string;
  accentCyan: string;
  accentAmber: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  statusDanger: string;
  primaryAccent: string;
  accentSoft: string;
  accentSoftBorder: string;
  amberSoft: string;
  amberSoftBorder: string;
  cardShadowColor: string;
  insightsGradient: readonly [string, string];
  breathingGradient: readonly [string, string];
  breathingBorder: string;
  breathingOnSurface: string;
  breathingSubOnSurface: string;
  breathingIconBg: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabActiveTint: string;
  tabActiveBg: string;
  tabActiveBorder: string;
  tabInactiveTint: string;
  fabGradient: readonly [string, string];
  fabIconColor: string;
  fabShadowColor: string;
  ambientBlobPrimary: string;
  ambientBlobSecondary: string;
}

export const DARK_COLORS: ThemeColors = {
  backgroundPrimary: '#071039',
  backgroundSecondary: '#0A1C38',
  backgroundGradient: ['#071039', '#0A1C38'],
  surfaceCard: '#0E1F42',
  surfaceElevated: '#182E58',
  cardGradient: ['#152C5B', '#0C1B3B'],
  cardGlowBorder: 'rgba(25, 207, 240, 0.28)',
  accentElectricBlue: '#087EF5',
  accentCyan: '#19CFF0',
  accentAmber: '#FCA311',
  textPrimary: '#FFFFFF',
  textSecondary: '#A9B9D1',
  textMuted: '#6E82A6',
  border: 'rgba(25, 207, 240, 0.22)',
  statusDanger: '#FF747D',
  primaryAccent: '#19CFF0',
  accentSoft: 'rgba(25, 207, 240, 0.14)',
  accentSoftBorder: 'rgba(25, 207, 240, 0.30)',
  amberSoft: 'rgba(252, 163, 17, 0.14)',
  amberSoftBorder: 'rgba(252, 163, 17, 0.28)',
  cardShadowColor: '#000000',
  insightsGradient: ['#112340', '#112340'],
  breathingGradient: ['rgba(8, 126, 245, 0.28)', 'rgba(17, 35, 64, 0.98)'],
  breathingBorder: 'rgba(25, 207, 240, 0.32)',
  breathingOnSurface: '#FFFFFF',
  breathingSubOnSurface: '#A9B9D1',
  breathingIconBg: 'rgba(25, 207, 240, 0.16)',
  tabBarBg: '#0D1B38',
  tabBarBorder: '#1E3150',
  tabActiveTint: '#FCA311',
  tabActiveBg: 'rgba(252, 163, 17, 0.14)',
  tabActiveBorder: 'rgba(252, 163, 17, 0.42)',
  tabInactiveTint: '#9EB1CF',
  fabGradient: ['#FFB534', '#FCA311'],
  fabIconColor: '#071039',
  fabShadowColor: '#FCA311',
  ambientBlobPrimary: '#19CFF0',
  ambientBlobSecondary: '#087EF5',
};

export const LIGHT_COLORS: ThemeColors = {
  backgroundPrimary: '#F2F6FC',
  backgroundSecondary: '#FFFFFF',
  backgroundGradient: ['#F2F6FC', '#E9EFF9'],
  surfaceCard: '#FFFFFF',
  surfaceElevated: '#EFF4FB',
  cardGradient: ['#FFFFFF', '#FAFCFF'],
  cardGlowBorder: 'rgba(8, 126, 245, 0.14)',
  accentElectricBlue: '#087EF5',
  accentCyan: '#0CAAC9',
  accentAmber: '#E88D08',
  textPrimary: '#0B1533',
  textSecondary: '#4B5D7E',
  textMuted: '#7C8EA9',
  border: 'rgba(15, 35, 82, 0.08)',
  statusDanger: '#E63946',
  primaryAccent: '#087EF5',
  accentSoft: '#EAF3FF',
  accentSoftBorder: 'rgba(8, 126, 245, 0.16)',
  amberSoft: '#FFF5E5',
  amberSoftBorder: 'rgba(232, 141, 8, 0.24)',
  cardShadowColor: '#0F1E42',
  insightsGradient: ['#FFFFFF', '#F5F9FF'],
  breathingGradient: ['#19B5F5', '#087EF5'],
  breathingBorder: 'rgba(255, 255, 255, 0.35)',
  breathingOnSurface: '#FFFFFF',
  breathingSubOnSurface: 'rgba(255, 255, 255, 0.88)',
  breathingIconBg: 'rgba(255, 255, 255, 0.22)',
  tabBarBg: 'rgba(255, 255, 255, 0.96)',
  tabBarBorder: 'rgba(15, 35, 82, 0.08)',
  tabActiveTint: '#087EF5',
  tabActiveBg: '#EAF3FF',
  tabActiveBorder: 'rgba(8, 126, 245, 0.28)',
  tabInactiveTint: '#4B5D7E',
  fabGradient: ['#19B5F5', '#087EF5'],
  fabIconColor: '#FFFFFF',
  fabShadowColor: '#087EF5',
  ambientBlobPrimary: '#087EF5',
  ambientBlobSecondary: '#19CFF0',
};

export const COLORS = DARK_COLORS;
export const RADIUS = { sm: 8, md: 16, lg: 24, xl: 32, pill: 999 };
export const SPACING = { sm: 8, md: 16, lg: 24, xl: 32 };
export const TYPOGRAPHY = {
  eyebrow: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.2,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Manrope_800ExtraBold',
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_700Bold',
  },
  body: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 21,
  },
  caption: {
    fontSize: 12,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 18,
  },
} as const;
export const SHADOWS = {
  subtle: {
    shadowColor: '#0F1E42',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  glowAmber: {
    shadowColor: '#FCA311',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 4,
  },
  glowCyan: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 5,
  },
};

const DARK_CARD_SHADOW: ViewStyle = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.24,
  shadowRadius: 14,
  elevation: 4,
};

const LIGHT_CARD_SHADOW: ViewStyle = {
  shadowColor: '#0F1E42',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.06,
  shadowRadius: 14,
  elevation: 2,
};

export const USE_RIBBON_MESH_BACKGROUND = true;

export const AmbientBackground: React.FC = () => {
  const { COLORS: activeColors, isDark } = useTheme();

  // Root ThemeProvider renders the single shared RibbonMeshBackground when enabled
  if (USE_RIBBON_MESH_BACKGROUND) {
    return null;
  }

  const topOpacity = isDark ? '0.12' : '0.14';
  const midOpacity = isDark ? '0.07' : '0.09';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="eqTopGlow" cx="92%" cy="6%" rx="55%" ry="32%" fx="92%" fy="6%">
            <Stop offset="0%" stopColor={activeColors.ambientBlobPrimary} stopOpacity={topOpacity} />
            <Stop
              offset="65%"
              stopColor={activeColors.ambientBlobSecondary}
              stopOpacity={isDark ? '0.03' : '0.04'}
            />
            <Stop offset="100%" stopColor={activeColors.ambientBlobPrimary} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="eqLeftGlow" cx="6%" cy="54%" rx="48%" ry="28%" fx="6%" fy="54%">
            <Stop offset="0%" stopColor={activeColors.ambientBlobSecondary} stopOpacity={midOpacity} />
            <Stop offset="100%" stopColor={activeColors.ambientBlobSecondary} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#eqTopGlow)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#eqLeftGlow)" />
      </Svg>
    </View>
  );
};

type ThemeContextType = {
  isDark: boolean;
  isThemeLoaded: boolean;
  COLORS: ThemeColors;
  CARD_SHADOW: ViewStyle;
  toggleTheme: (x?: number, y?: number) => void;
};

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  isThemeLoaded: false,
  COLORS: DARK_COLORS,
  CARD_SHADOW: DARK_CARD_SHADOW,
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [isDark, setIsDark] = useState(() => Appearance.getColorScheme() !== 'light');
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [snapshotUri, setSnapshotUri] = useState<string | null>(null);
  const [animType, setAnimType] = useState<'expand' | 'collapse'>('expand');
  const [containerSize, setContainerSize] = useState({
    width: SCREEN.width,
    height: SCREEN.height,
  });

  const isAnimatingRef = useRef(false);
  const startTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const progress = useSharedValue(0);
  const circleX = useSharedValue(0);
  const circleY = useSharedValue(0);
  const maxRadius = useSharedValue(0);
  const viewWidth = useSharedValue(SCREEN.width);
  const viewHeight = useSharedValue(SCREEN.height);

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const stored = await AsyncStorage.getItem('equinox_theme');
        if (stored) setIsDark(stored === 'dark');
        else setIsDark(Appearance.getColorScheme() !== 'light');
      } catch (e) {
        console.warn('Could not load saved theme:', e);
      } finally {
        setIsThemeLoaded(true);
      }
    };
    loadTheme();

    return () => {
      if (startTimerRef.current) clearTimeout(startTimerRef.current);
    };
  }, []);

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width > 0 && height > 0) {
        setContainerSize({ width, height });
        viewWidth.value = width;
        viewHeight.value = height;
      }
    },
    [viewHeight, viewWidth]
  );

  const finishAnimation = useCallback(() => {
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
    isAnimatingRef.current = false;
    setIsAnimating(false);
    setSnapshotUri(null);
  }, []);

  const toggleTheme = useCallback(
    async (x?: number, y?: number) => {
      if (isAnimatingRef.current) return;

      const w = containerSize.width;
      const h = containerSize.height;
      const originX = typeof x === 'number' ? x : w - 42;
      const originY = typeof y === 'number' ? y : 82;
      const nextIsDark = !isDark;
      const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (reduceMotion) {
        setIsDark(nextIsDark);
        AsyncStorage.setItem('equinox_theme', nextIsDark ? 'dark' : 'light').catch(() => {});
        return;
      }

      let uri: string | null = null;
      try {
        uri = await captureScreen({ format: 'jpg', quality: 0.75 });
      } catch (e) {
        console.warn('Screen capture failed, falling back to instant switch:', e);
        setIsDark(nextIsDark);
        AsyncStorage.setItem('equinox_theme', nextIsDark ? 'dark' : 'light').catch(() => {});
        return;
      }

      isAnimatingRef.current = true;
      const type: 'expand' | 'collapse' = nextIsDark ? 'collapse' : 'expand';
      setAnimType(type);

      const maxR =
        Math.max(
          Math.sqrt(originX * originX + originY * originY),
          Math.sqrt((w - originX) ** 2 + originY ** 2),
          Math.sqrt(originX ** 2 + (h - originY) ** 2),
          Math.sqrt((w - originX) ** 2 + (h - originY) ** 2)
        ) + 24;

      circleX.value = originX;
      circleY.value = originY;
      maxRadius.value = maxR;
      // Set initial mask state before mounting the overlay so the old theme stays 100% covered
      progress.value = type === 'expand' ? 0 : 1;

      setSnapshotUri(uri);
      setIsAnimating(true);
      AsyncStorage.setItem('equinox_theme', nextIsDark ? 'dark' : 'light').catch(() => {});

      if (startTimerRef.current) clearTimeout(startTimerRef.current);
      startTimerRef.current = setTimeout(() => {
        setIsDark(nextIsDark);

        requestAnimationFrame(() => {
          progress.value = withTiming(
            type === 'expand' ? 1 : 0,
            {
              duration: 750,
              easing: Easing.bezier(0.25, 0.1, 0.25, 1),
            },
            (finished) => {
              if (finished) runOnJS(finishAnimation)();
            }
          );
        });
      }, 50);
    },
    [
      isDark,
      containerSize.width,
      containerSize.height,
      circleX,
      circleY,
      maxRadius,
      progress,
      finishAnimation,
    ]
  );

  // Expanding cutout hole for Dark -> Light
  const invertedMaskProps = useAnimatedProps(() => {
    const r = progress.value * maxRadius.value;
    const cx = circleX.value;
    const cy = circleY.value;
    const w = viewWidth.value;
    const h = viewHeight.value;

    const hole =
      r <= 0.1
        ? ''
        : 'M ' +
          (cx - r) +
          ', ' +
          cy +
          ' a ' +
          r +
          ',' +
          r +
          ' 0 1,0 ' +
          r * 2 +
          ',0 a ' +
          r +
          ',' +
          r +
          ' 0 1,0 -' +
          r * 2 +
          ',0';

    return {
      d: 'M 0,0 H ' + w + ' V ' + h + ' H 0 Z ' + hole,
    };
  });

  // Shrinking circle for Light -> Dark
  const standardMaskStyle = useAnimatedStyle(() => {
    const r = progress.value * maxRadius.value;
    return {
      position: 'absolute',
      left: circleX.value - r,
      top: circleY.value - r,
      width: r * 2,
      height: r * 2,
      borderRadius: r,
      backgroundColor: 'black',
    };
  });

  const activeColors = isDark ? DARK_COLORS : LIGHT_COLORS;
  const cardShadow = isDark ? DARK_CARD_SHADOW : LIGHT_CARD_SHADOW;

  const contextValue = useMemo(
    () => ({ isDark, isThemeLoaded, COLORS: activeColors, CARD_SHADOW: cardShadow, toggleTheme }),
    [isDark, isThemeLoaded, activeColors, cardShadow, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      <View
        onLayout={handleLayout}
        style={{ flex: 1, backgroundColor: activeColors.backgroundPrimary }}
      >
        {USE_RIBBON_MESH_BACKGROUND &&
          React.createElement(require('./components/RibbonMeshBackground').default)}
        {/* Main App Content */}
        <View style={{ flex: 1 }}>{children}</View>

        {/* Transition Overlay */}
        {isAnimating && snapshotUri && (
          <SafeMaskedView
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: containerSize.width,
              height: containerSize.height,
              zIndex: 9999,
            }}
            pointerEvents="none"
            maskElement={
              <View
                style={{
                  width: containerSize.width,
                  height: containerSize.height,
                  backgroundColor: 'transparent',
                }}
              >
                {animType === 'expand' ? (
                  <Svg
                    width={containerSize.width}
                    height={containerSize.height}
                    style={StyleSheet.absoluteFill}
                  >
                    <AnimatedPath
                      animatedProps={invertedMaskProps}
                      fill="black"
                      fillRule="evenodd"
                    />
                  </Svg>
                ) : (
                  <Animated.View style={standardMaskStyle} />
                )}
              </View>
            }
          >
            <Image
              source={{ uri: snapshotUri }}
              style={{ width: containerSize.width, height: containerSize.height }}
              resizeMode="cover"
            />
          </SafeMaskedView>
        )}
      </View>
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);