import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import Svg, { Defs, Mask, Rect } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RADIUS, useTheme } from '../theme';
import { useTour } from '../context/TourContext';

export default function SpotlightTourOverlay() {
  const { activeStep, targetRect, advanceTour, skipTour } = useTour();
  const { COLORS, isDark } = useTheme();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [reduceMotion, setReduceMotion] = useState(false);
  const [overlaySize, setOverlaySize] = useState({ width: screenW, height: screenH });
  const [overlayOrigin, setOverlayOrigin] = useState({ x: 0, y: 0 });
  const overlayRef = useRef<React.ComponentRef<typeof View>>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) =>
      setReduceMotion(enabled)
    );
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!activeStep || !targetRect) {
      fadeAnim.setValue(0);
      return;
    }

    overlayRef.current?.measureInWindow((ox: number, oy: number) => {
      setOverlayOrigin((prev) =>
        Math.abs(prev.x - ox) > 0.5 || Math.abs(prev.y - oy) > 0.5 ? { x: ox, y: oy } : prev
      );
    });

    if (reduceMotion) {
      fadeAnim.setValue(1);
      return;
    }

    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [activeStep, targetRect, reduceMotion, fadeAnim]);

  useEffect(() => {
    if (!activeStep || !targetRect || reduceMotion) {
      pulseAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 950,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 950,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [activeStep, targetRect, reduceMotion, pulseAnim]);

  if (!activeStep || !targetRect) {
    return null;
  }

  const canvasW = overlaySize.width || screenW;
  const canvasH = overlaySize.height || screenH;
  const pad = activeStep.padding;
  const cutoutX = Math.max(0, targetRect.x - overlayOrigin.x - pad);
  const cutoutY = Math.max(0, targetRect.y - overlayOrigin.y - pad);
  const cutoutW = Math.min(canvasW - cutoutX, targetRect.width + pad * 2);
  const cutoutH = Math.min(canvasH - cutoutY, targetRect.height + pad * 2);
  const cutoutRadius =
    activeStep.shape === 'circle'
      ? Math.max(cutoutW, cutoutH) / 2
      : 18;

  const placeAbove = cutoutY > canvasH * 0.45;
  const cardWidth = Math.min(316, canvasW - 36);
  const idealLeft = cutoutX + cutoutW / 2 - cardWidth / 2;
  const cardLeft = Math.max(18, Math.min(canvasW - cardWidth - 18, idealLeft));

  const cardPositionStyle = placeAbove
    ? { bottom: Math.max(insets.bottom + 16, canvasH - cutoutY + 14) }
    : { top: Math.min(canvasH - 220, cutoutY + cutoutH + 14) };

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.055],
  });
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 0.45],
  });

  return (
    <Animated.View
      ref={overlayRef}
      collapsable={false}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w > 0 && h > 0) {
          setOverlaySize({ width: w, height: h });
        }
        overlayRef.current?.measureInWindow((ox: number, oy: number) => {
          setOverlayOrigin({ x: ox, y: oy });
        });
      }}
      style={[styles.overlayRoot, { opacity: fadeAnim }]}
      pointerEvents="box-none"
    >
      {/* Dimmed spotlight mask */}
      <Svg width={canvasW} height={canvasH} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Mask id="tourSpotlightMask">
            <Rect x="0" y="0" width={canvasW} height={canvasH} fill="white" />
            <Rect
              x={cutoutX}
              y={cutoutY}
              width={cutoutW}
              height={cutoutH}
              rx={cutoutRadius}
              ry={cutoutRadius}
              fill="black"
            />
          </Mask>
        </Defs>
        <Rect
          x="0"
          y="0"
          width={canvasW}
          height={canvasH}
          fill={isDark ? 'rgba(4, 10, 32, 0.78)' : 'rgba(7, 16, 57, 0.62)'}
          mask="url(#tourSpotlightMask)"
        />
      </Svg>

      {/* 4 touch blockers around the cutout so touches inside pass straight to the real button */}
      <Pressable
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: cutoutY }}
        onPress={() => {}}
      />
      <Pressable
        style={{
          position: 'absolute',
          top: cutoutY + cutoutH,
          left: 0,
          right: 0,
          bottom: 0,
        }}
        onPress={() => {}}
      />
      <Pressable
        style={{
          position: 'absolute',
          top: cutoutY,
          left: 0,
          width: cutoutX,
          height: cutoutH,
        }}
        onPress={() => {}}
      />
      <Pressable
        style={{
          position: 'absolute',
          top: cutoutY,
          left: cutoutX + cutoutW,
          right: 0,
          height: cutoutH,
        }}
        onPress={() => {}}
      />

      {/* For non-button overview cards, tapping the highlighted card also advances */}
      {!activeStep.requiresTargetPress && (
        <Pressable
          style={{
            position: 'absolute',
            top: cutoutY,
            left: cutoutX,
            width: cutoutW,
            height: cutoutH,
          }}
          onPress={advanceTour}
          accessibilityRole="button"
          accessibilityLabel={activeStep.actionHint}
        />
      )}

      {/* Pulsing highlight ring */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.highlightRing,
          {
            top: cutoutY - 2,
            left: cutoutX - 2,
            width: cutoutW + 4,
            height: cutoutH + 4,
            borderRadius: cutoutRadius + 2,
            borderColor: COLORS.accentAmber,
            opacity: reduceMotion ? 0.9 : pulseOpacity,
            transform: [{ scale: reduceMotion ? 1 : pulseScale }],
          },
        ]}
      />

      {/* Floating Glass Coach-Mark Card */}
      <View
        style={[
          styles.cardShadow,
          cardPositionStyle,
          {
            left: cardLeft,
            width: cardWidth,
            shadowColor: isDark ? '#000000' : COLORS.cardShadowColor,
          },
        ]}
      >
        <BlurView
          intensity={isDark ? 52 : 76}
          tint={isDark ? 'dark' : 'light'}
          style={[
            styles.cardBlur,
            {
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.24)'
                : 'rgba(255, 255, 255, 0.92)',
            },
          ]}
        >
          <LinearGradient
            colors={
              isDark
                ? ['rgba(20, 32, 82, 0.92)', 'rgba(10, 19, 58, 0.86)']
                : ['rgba(255, 255, 255, 0.95)', 'rgba(238, 244, 255, 0.88)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardContent}
          >
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.badgeText, { color: COLORS.accentAmber }]}>
                {activeStep.badge}
              </Text>
              <Pressable
                onPress={skipTour}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Skip tour"
              >
                <Text
                  style={[
                    styles.skipText,
                    { color: isDark ? 'rgba(255, 255, 255, 0.65)' : COLORS.textMuted },
                  ]}
                >
                  Skip
                </Text>
              </Pressable>
            </View>

            <Text
              style={[
                styles.titleText,
                { color: isDark ? '#FFFFFF' : COLORS.textPrimary },
              ]}
            >
              {activeStep.title}
            </Text>

            <Text
              style={[
                styles.descText,
                { color: isDark ? 'rgba(255, 255, 255, 0.78)' : COLORS.textSecondary },
              ]}
            >
              {activeStep.description}
            </Text>

            {activeStep.requiresTargetPress ? (
              <View
                style={[
                  styles.hintPill,
                  {
                    backgroundColor: COLORS.amberSoft,
                    borderColor: COLORS.amberSoftBorder,
                  },
                ]}
              >
                <Feather name="navigation" size={13} color={COLORS.accentAmber} />
                <Text style={[styles.hintPillText, { color: COLORS.accentAmber }]}>
                  {activeStep.actionHint}
                </Text>
              </View>
            ) : (
              <View style={styles.actionFooter}>
                <Text
                  style={[
                    styles.tapCardNote,
                    { color: isDark ? 'rgba(255, 255, 255, 0.6)' : COLORS.textMuted },
                  ]}
                >
                  {activeStep.actionHint}
                </Text>
                <Pressable
                  onPress={advanceTour}
                  style={({ pressed }) => [
                    styles.continueBtn,
                    {
                      backgroundColor: COLORS.accentAmber,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Continue tour"
                >
                  <Text style={styles.continueBtnText}>Continue</Text>
                  <Feather name="arrow-right" size={14} color="#071039" />
                </Pressable>
              </View>
            )}
          </LinearGradient>
        </BlurView>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 9999,
  },
  highlightRing: {
    position: 'absolute',
    borderWidth: 2,
  },
  cardShadow: {
    position: 'absolute',
    borderRadius: RADIUS.lg,
    zIndex: 10000,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.34,
    shadowRadius: 24,
    elevation: 18,
  },
  cardBlur: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cardContent: {
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.1,
  },
  skipText: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
  },
  titleText: {
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 5,
  },
  descText: {
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 19,
    marginBottom: 12,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  hintPillText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  actionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tapCardNote: {
    fontSize: 11,
    fontFamily: 'Manrope_600SemiBold',
    flex: 1,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  continueBtnText: {
    fontSize: 12,
    fontFamily: 'Manrope_800ExtraBold',
    color: '#071039',
  },
});
