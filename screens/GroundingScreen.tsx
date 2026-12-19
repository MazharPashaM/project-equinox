import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  AccessibilityInfo,
  BackHandler,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SPACING, useTheme, AmbientBackground } from '../theme';
import { triggerImpactHaptic, triggerSuccessHaptic } from '../utils/haptics';

const GROUNDING_STEPS = [
  {
    count: 5,
    sense: 'SEE',
    icon: 'eye' as const,
    prompt: 'Name 5 things you can see around you right now.',
    hint: 'Notice colors, light, or small shapes nearby.',
  },
  {
    count: 4,
    sense: 'TOUCH',
    icon: 'hand' as const,
    prompt: 'Notice 4 things you can physically feel.',
    hint: 'Your feet on the floor, fabric, or the cool air.',
  },
  {
    count: 3,
    sense: 'HEAR',
    icon: 'volume-2' as const,
    prompt: 'Listen for 3 distinct sounds.',
    hint: 'Distant traffic, a fan, or your own breathing.',
  },
  {
    count: 2,
    sense: 'SMELL',
    icon: 'wind' as const,
    prompt: 'Notice 2 scents in the air.',
    hint: 'Fresh air, coffee, or soap on your hands.',
  },
  {
    count: 1,
    sense: 'TASTE',
    icon: 'smile' as const,
    prompt: 'Focus on 1 thing you can taste or appreciate.',
    hint: 'Take one slow breath in and out.',
  },
];

export default function GroundingScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW } = useTheme();
  const insets = useSafeAreaInsets();

  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const animHeader = useRef(new Animated.Value(0)).current;
  const animProgress = useRef(new Animated.Value(0)).current;
  const animCardEnter = useRef(new Animated.Value(0)).current;
  const animFooter = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);

  const cardFade = useRef(new Animated.Value(1)).current;
  const cardSlide = useRef(new Animated.Value(0)).current;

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

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return true;
    const allAnims = [animHeader, animProgress, animCardEnter, animFooter];
    if (reduceMotion) {
      navigation.goBack();
      return true;
    }
    isClosingRef.current = true;
    Animated.stagger(
      36,
      [...allAnims].reverse().map((anim) =>
        Animated.timing(anim, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        })
      )
    ).start(() => {
      isClosingRef.current = false;
      navigation.goBack();
    });
    return true;
  }, [reduceMotion, navigation, animHeader, animProgress, animCardEnter, animFooter]);

  useFocusEffect(
    useCallback(() => {
      isClosingRef.current = false;
      const allAnims = [animHeader, animProgress, animCardEnter, animFooter];
      if (reduceMotion) {
        allAnims.forEach((a) => a.setValue(1));
      } else {
        allAnims.forEach((a) => a.setValue(0));
        Animated.stagger(
          58,
          allAnims.map((anim) =>
            Animated.timing(anim, {
              toValue: 1,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            })
          )
        ).start();
      }
      const backSub = BackHandler.addEventListener('hardwareBackPress', handleClose);
      return () => backSub.remove();
    }, [reduceMotion, handleClose, animHeader, animProgress, animCardEnter, animFooter])
  );

  const getEnterStyle = (anim: Animated.Value, distance = 14) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  });

  const current = GROUNDING_STEPS[stepIndex];
  const topPadding = Math.max(insets.top + 12, 24);
  const bottomPadding = Math.max(insets.bottom + 24, 36);

  const handleNext = () => {
    triggerImpactHaptic('light');
    if (reduceMotion) {
      if (stepIndex + 1 >= GROUNDING_STEPS.length) {
        triggerSuccessHaptic();
        setCompleted(true);
      } else {
        setStepIndex((prev) => prev + 1);
      }
      return;
    }

    Animated.parallel([
      Animated.timing(cardFade, {
        toValue: 0,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardSlide, {
        toValue: -16,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (stepIndex + 1 >= GROUNDING_STEPS.length) {
        triggerSuccessHaptic();
        setCompleted(true);
      } else {
        setStepIndex((prev) => prev + 1);
      }
      cardSlide.setValue(18);
      Animated.parallel([
        Animated.timing(cardFade, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardSlide, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  return (
    <View style={styles.container}>
      <AmbientBackground />

      <View
        style={[
          styles.inner,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
      >
        <Animated.View style={[styles.header, getEnterStyle(animHeader, 10)]}>
          <TouchableOpacity
            onPress={handleClose}
            style={[
              styles.backBtn,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Feather name="arrow-left" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: COLORS.textPrimary }]}>
            5-4-3-2-1 Grounding
          </Text>
          <View style={styles.headerSpacer} />
        </Animated.View>

        <Animated.View style={[styles.progressRow, getEnterStyle(animProgress, 10)]}>
          {GROUNDING_STEPS.map((s, idx) => {
            const active = !completed && idx === stepIndex;
            const done = completed || idx < stepIndex;
            return (
              <View
                key={s.count}
                style={[
                  styles.progressBar,
                  {
                    backgroundColor: done
                      ? COLORS.accentAmber
                      : active
                        ? COLORS.primaryAccent
                        : COLORS.border,
                  },
                ]}
              />
            );
          })}
        </Animated.View>

        <Animated.View
          style={[
            styles.centerWrap,
            getEnterStyle(animCardEnter, 16),
            {
              opacity: Animated.multiply(animCardEnter, cardFade),
              transform: [
                {
                  translateY: Animated.add(
                    animCardEnter.interpolate({
                      inputRange: [0, 1],
                      outputRange: [16, 0],
                    }),
                    cardSlide
                  ),
                },
              ],
            },
          ]}
        >
          {completed ? (
            <View style={styles.doneCenter}>
              <View
                style={[
                  styles.countCircle,
                  {
                    backgroundColor: COLORS.amberSoft,
                    borderColor: COLORS.amberSoftBorder,
                  },
                ]}
              >
                <Feather name="check" size={32} color={COLORS.accentAmber} />
              </View>
              <Text style={[styles.promptText, { color: COLORS.textPrimary }]}>
                You’re grounded in the present.
              </Text>
              <Text style={[styles.hintText, { color: COLORS.textSecondary }]}>
                Take your time. You can return to Support or start a Calm Session whenever you’d like.
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.stepCard,
                CARD_SHADOW,
                { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
              ]}
            >
              <View
                style={[
                  styles.countCircle,
                  {
                    backgroundColor: COLORS.amberSoft,
                    borderColor: COLORS.amberSoftBorder,
                  },
                ]}
              >
                <Text style={[styles.countNumber, { color: COLORS.accentAmber }]}>
                  {current.count}
                </Text>
              </View>

              <Text style={[styles.senseEyebrow, { color: COLORS.primaryAccent }]}>
                {current.count} THINGS TO {current.sense}
              </Text>
              <Text style={[styles.promptText, { color: COLORS.textPrimary }]}>
                {current.prompt}
              </Text>
              <Text style={[styles.hintText, { color: COLORS.textSecondary }]}>
                {current.hint}
              </Text>
            </View>
          )}
        </Animated.View>

        <Animated.View style={[styles.footer, getEnterStyle(animFooter, 14)]}>
          {completed ? (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: COLORS.accentElectricBlue }]}
              onPress={handleClose}
            >
              <Text style={styles.primaryBtnText}>Back to Support</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: COLORS.accentElectricBlue }]}
              onPress={handleNext}
            >
              <Text style={styles.primaryBtnText}>
                {stepIndex + 1 === GROUNDING_STEPS.length ? 'Finish Grounding' : 'Next Sense'}
              </Text>
              <Feather name="arrow-right" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    paddingHorizontal: SPACING.md + 4,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontFamily: 'Manrope_800ExtraBold',
  },
  headerSpacer: { width: 42 },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  stepCard: {
    borderRadius: RADIUS.xl,
    padding: 26,
    borderWidth: 1,
    alignItems: 'center',
  },
  doneCenter: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  countCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  countNumber: {
    fontSize: 30,
    fontFamily: 'Manrope_800ExtraBold',
  },
  senseEyebrow: {
    fontSize: 11.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  promptText: {
    fontSize: 21,
    fontFamily: 'Manrope_800ExtraBold',
    textAlign: 'center',
    lineHeight: 29,
    marginBottom: 10,
  },
  hintText: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    lineHeight: 21,
  },
  footer: {
    paddingTop: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontFamily: 'Manrope_700Bold',
  },
});
