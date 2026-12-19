import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, {
  Extrapolation,
  interpolate,
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withRepeat,
  withSpring,
  withTiming,
  Easing as ReanimatedEasing,
  cancelAnimation,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { RADIUS, useTheme, AmbientBackground } from '../theme';
import { trackTrialAction } from '../utils/trialTelemetry';
import {
  CalmAudioController,
  SOUNDSCAPES,
  SoundscapeId,
  loadCalmAudioPrefs,
  saveChimesPref,
  saveSoundscapePref,
} from '../utils/calmAudio';
import {
  SENSITIVE_STORAGE_KEYS,
  getSensitiveItem,
  getSensitiveJson,
  setSensitiveItem,
  setSensitiveJson,
} from '../utils/secureStorage';
import { useResponsiveLayout } from '../utils/responsive';
import { configureSmoothLayout } from '../utils/layoutAnimation';
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from '../utils/haptics';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);

const BREATHE_CYCLES = [
  { label: '1 min', seconds: 60 },
  { label: '2 min', seconds: 120 },
  { label: '3 min', seconds: 180 },
];

const FOCUS_CYCLES = [
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
  { label: '15 min', seconds: 900 },
];

const PHASES = [
  { name: 'Inhale', duration: 4, instruction: 'Breathe in slowly through your nose...' },
  { name: 'Hold', duration: 4, instruction: 'Hold gently and soften your shoulders...' },
  { name: 'Exhale', duration: 4, instruction: 'Release slowly through your mouth...' },
  { name: 'Rest', duration: 4, instruction: 'Rest quietly before the next breath...' },
];

const CYCLE_TOTAL = PHASES.reduce((sum, p) => sum + p.duration, 0);
const DAILY_BREATHE_KEY = 'equinox_daily_breathe_count';

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
};

const BOX_PATH =
  'M 52 18 L 158 18 A 34 34 0 0 1 192 52 L 192 158 A 34 34 0 0 1 158 192 L 52 192 A 34 34 0 0 1 18 158 L 18 52 A 34 34 0 0 1 52 18 Z';
const BOX_PERIMETER = 638;

export default function BreatheScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height, contentMaxWidth, horizontalPadding } = useResponsiveLayout();
  const circleSize = Math.min(220, Math.round(width * 0.56), Math.round(height * 0.29));

  const [sessionMode, setSessionMode] = useState<'breathing' | 'focus'>('breathing');
  const [selectedSeconds, setSelectedSeconds] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [stage, setStage] = useState<'setup' | 'active' | 'completed'>('setup');
  const [isRunning, setIsRunning] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [soundscape, setSoundscape] = useState<SoundscapeId>('rain');
  const [chimesEnabled, setChimesEnabled] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [segmentWidth, setSegmentWidth] = useState(0);
  const audioRef = useRef<CalmAudioController | null>(null);
  const timeLeftRef = useRef(60);
  timeLeftRef.current = timeLeft;
  const selectedSecondsRef = useRef(60);
  selectedSecondsRef.current = selectedSeconds;

  const [pathLength] = useState(BOX_PERIMETER);
  const progress = useSharedValue(0);
  const phaseIndexValue = useSharedValue(0);
  const circleScale = useSharedValue(1);
  const focusPulse = useSharedValue(0);
  const modeProgress = useSharedValue(0);
  const segmentWidthSV = useSharedValue(0);

  const screenEntrance = useRef(new Animated.Value(1)).current;
  const stageOpacity = useRef(new Animated.Value(1)).current;
  const stageTranslateY = useRef(new Animated.Value(0)).current;
  const stageTransitioningRef = useRef(false);
  const setupHeaderAnim = useRef(new Animated.Value(1)).current;
  const setupCardAnim = useRef(new Animated.Value(1)).current;
  const setupCtaAnim = useRef(new Animated.Value(1)).current;
  const instructionFade = useRef(new Animated.Value(1)).current;
  const completionOpacity = useRef(new Animated.Value(0)).current;
  const completionTitleAnim = useRef(new Animated.Value(0)).current;
  const completionSubAnim = useRef(new Animated.Value(0)).current;
  const completionBtnAnims = useRef(new Animated.Value(0)).current;
  const completedSessionRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    loadCalmAudioPrefs()
      .then((prefs) => {
        if (!mounted) return;
        setSoundscape(prefs.soundscape);
        setChimesEnabled(prefs.chimesEnabled);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      audioRef.current?.dispose();
    };
  }, []);

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new CalmAudioController();
    }
    return audioRef.current;
  }, []);

  useFocusEffect(
    useCallback(() => {
      trackTrialAction('breathe_screen_opened', {
        presetSeconds: selectedSecondsRef.current,
      });

      if (reduceMotion) {
        screenEntrance.setValue(1);
        setupHeaderAnim.setValue(1);
        setupCardAnim.setValue(1);
        setupCtaAnim.setValue(1);
        return;
      }

      screenEntrance.setValue(0);
      setupHeaderAnim.setValue(0);
      setupCardAnim.setValue(0);
      setupCtaAnim.setValue(0);
      Animated.parallel([
        Animated.spring(screenEntrance, {
          toValue: 1,
          friction: 9,
          tension: 50,
          useNativeDriver: true,
        }),
        Animated.stagger(85, [
          Animated.spring(setupHeaderAnim, { toValue: 1, friction: 8.5, tension: 65, useNativeDriver: true }),
          Animated.spring(setupCardAnim, { toValue: 1, friction: 8.5, tension: 65, useNativeDriver: true }),
          Animated.spring(setupCtaAnim, { toValue: 1, friction: 8.5, tension: 65, useNativeDriver: true }),
        ]),
      ]).start();

      return () => {
        audioRef.current?.dispose();
      };
    }, [reduceMotion, screenEntrance, setupHeaderAnim, setupCardAnim, setupCtaAnim])
  );

  const elapsed = selectedSeconds - timeLeft;
  const cyclePos = elapsed % CYCLE_TOTAL;
  let currentPhaseIndex = 0;
  let acc = 0;
  for (let i = 0; i < PHASES.length; i++) {
    if (cyclePos >= acc && cyclePos < acc + PHASES[i].duration) {
      currentPhaseIndex = i;
      break;
    }
    acc += PHASES[i].duration;
  }
  const activePhase = PHASES[currentPhaseIndex];

  // Mindful Focus continuous animation (independent of 4-second breathing phases)
  useEffect(() => {
    if (sessionMode !== 'focus') return;
    if (!isRunning) {
      cancelAnimation(progress);
      cancelAnimation(focusPulse);
      focusPulse.value = withTiming(0, {
        duration: 320,
        easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
      });
      return;
    }

    phaseIndexValue.value = 0;
    progress.value = withTiming(1, {
      duration: Math.max(1000, timeLeftRef.current * 1000),
      easing: ReanimatedEasing.linear,
    });
    if (!reduceMotion) {
      focusPulse.value = 0;
      focusPulse.value = withRepeat(
        withTiming(1, {
          duration: 6000,
          easing: ReanimatedEasing.linear,
        }),
        -1,
        false
      );
    } else {
      focusPulse.value = 0.25;
    }
  }, [isRunning, sessionMode, reduceMotion, progress, focusPulse, phaseIndexValue]);

  // Box Breathing phase-synced animation
  useEffect(() => {
    if (sessionMode !== 'breathing') return;
    if (!isRunning) {
      cancelAnimation(progress);
      cancelAnimation(circleScale);
      circleScale.value = withTiming(1, {
        duration: 240,
        easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
      });
      return;
    }

    triggerImpactHaptic('light');
    if (chimesEnabled && !isMuted) {
      if (currentPhaseIndex === 0) {
        getAudio().playPhaseChime('inhale');
      } else if (currentPhaseIndex === 2) {
        getAudio().playPhaseChime('exhale');
      }
    }
    if (!reduceMotion) {
      instructionFade.setValue(0.35);
      Animated.timing(instructionFade, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }).start();
    }
    phaseIndexValue.value = currentPhaseIndex;
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: activePhase.duration * 1000,
      easing: ReanimatedEasing.linear,
    });

    if (reduceMotion) {
      circleScale.value = 1;
      return;
    }

    if (currentPhaseIndex === 0) {
      circleScale.value = withTiming(1.16, {
        duration: activePhase.duration * 1000,
        easing: ReanimatedEasing.inOut(ReanimatedEasing.sin),
      });
    } else if (currentPhaseIndex === 2) {
      circleScale.value = withTiming(0.92, {
        duration: activePhase.duration * 1000,
        easing: ReanimatedEasing.inOut(ReanimatedEasing.sin),
      });
    } else {
      circleScale.value = withTiming(currentPhaseIndex === 1 ? 1.16 : 0.92, {
        duration: 240,
        easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
      });
    }
  }, [
    isRunning,
    sessionMode,
    currentPhaseIndex,
    activePhase.duration,
    reduceMotion,
    chimesEnabled,
    isMuted,
    getAudio,
    progress,
    phaseIndexValue,
    circleScale,
    focusPulse,
    instructionFade,
  ]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsRunning(false);
          configureSmoothLayout(reduceMotion, 240);
          setStage('completed');
          if (!completedSessionRef.current) {
            completedSessionRef.current = true;
            triggerSuccessHaptic();
            const todayKey = getLocalDateKey();
            getSensitiveJson<Record<string, number>>(SENSITIVE_STORAGE_KEYS.BREATHE_HISTORY, {})
              .then((history) => {
                const safeHistory = history && typeof history === 'object' ? history : {};
                const prevToday = Number(safeHistory[todayKey]) || 0;
                return setSensitiveJson(SENSITIVE_STORAGE_KEYS.BREATHE_HISTORY, {
                  ...safeHistory,
                  [todayKey]: prevToday + 1,
                });
              })
              .catch(() => {});
            getSensitiveItem(DAILY_BREATHE_KEY)
              .then((raw) => {
                const count = raw ? parseInt(raw, 10) || 0 : 0;
                return setSensitiveItem(DAILY_BREATHE_KEY, String(count + 1));
              })
              .catch(() => {});
            trackTrialAction('breathe_completed', { durationSeconds: selectedSeconds });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, selectedSeconds, reduceMotion]);

  useEffect(() => {
    if (stage !== 'completed') return;
    getAudio().stopAmbient();
    if (reduceMotion) {
      completionOpacity.setValue(1);
      completionTitleAnim.setValue(1);
      completionSubAnim.setValue(1);
      completionBtnAnims.setValue(1);
      return;
    }

    completionOpacity.setValue(0);
    completionTitleAnim.setValue(0);
    completionSubAnim.setValue(0);
    completionBtnAnims.setValue(0);

    Animated.timing(completionOpacity, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    Animated.stagger(90, [
      Animated.spring(completionTitleAnim, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.spring(completionSubAnim, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.spring(completionBtnAnims, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, [
    stage,
    reduceMotion,
    getAudio,
    completionOpacity,
    completionTitleAnim,
    completionSubAnim,
    completionBtnAnims,
  ]);

  const progressAnimatedProps = useAnimatedProps(() => {
    const totalProgress =
      sessionMode === 'focus'
        ? progress.value
        : (phaseIndexValue.value + progress.value) / PHASES.length;
    return {
      strokeDashoffset: pathLength * (1 - Math.min(1, Math.max(0, totalProgress))),
    };
  });

  const focusRadius = 86;
  const focusCircumference = 2 * Math.PI * focusRadius;

  const focusProgressProps = useAnimatedProps(() => {
    return {
      strokeDashoffset: focusCircumference * (1 - Math.min(1, Math.max(0, progress.value))),
    };
  });

  const focusOuterRippleStyle = useAnimatedStyle(() => {
    const wave = 0.5 - 0.5 * Math.cos(focusPulse.value * Math.PI * 2);
    const scale = 0.92 + wave * 0.22;
    const opacity = 0.22 + wave * 0.24;
    return { opacity, transform: [{ scale }] };
  });

  const focusMidRippleStyle = useAnimatedStyle(() => {
    const wave = 0.5 - 0.5 * Math.cos(focusPulse.value * Math.PI * 2 - 0.6);
    const scale = 0.95 + wave * 0.14;
    const opacity = 0.32 + wave * 0.26;
    return { opacity, transform: [{ scale }] };
  });

  const focusCoreStyle = useAnimatedStyle(() => {
    const wave = 0.5 - 0.5 * Math.cos(focusPulse.value * Math.PI * 2);
    const scale = 0.97 + wave * 0.07;
    return { transform: [{ scale }] };
  });

  const segmentPillStyle = useAnimatedStyle(() => {
    const half = Math.max(0, (segmentWidthSV.value - 8) / 2);
    const stretch = 1 + Math.sin(modeProgress.value * Math.PI) * 0.08;
    return {
      width: half,
      transform: [{ translateX: modeProgress.value * half }, { scaleX: stretch }],
    };
  });

  const windIconStyle = useAnimatedStyle(() => {
    const rot = interpolate(modeProgress.value, [0, 1], [0, -28], Extrapolation.CLAMP);
    return {
      opacity: interpolate(modeProgress.value, [0, 0.7], [1, 0], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(modeProgress.value, [0, 1], [1, 0.55], Extrapolation.CLAMP) },
        { rotate: `${rot}deg` },
      ],
    };
  });

  const headphonesIconStyle = useAnimatedStyle(() => {
    const rot = interpolate(modeProgress.value, [0, 1], [28, 0], Extrapolation.CLAMP);
    return {
      opacity: interpolate(modeProgress.value, [0.3, 1], [0, 1], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(modeProgress.value, [0, 1], [0.55, 1], Extrapolation.CLAMP) },
        { rotate: `${rot}deg` },
      ],
    };
  });

  const breathingLayerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(modeProgress.value, [0, 0.65], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(modeProgress.value, [0, 1], [0, -18], Extrapolation.CLAMP) }],
  }));

  const focusLayerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(modeProgress.value, [0.35, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(modeProgress.value, [0, 1], [18, 0], Extrapolation.CLAMP) }],
  }));

  const chimeSlotStyle = useAnimatedStyle(() => ({
    opacity: interpolate(modeProgress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(modeProgress.value, [0, 0.6], [1, 0.92], Extrapolation.CLAMP) }],
  }));

  const circleAnimatedStyle = useAnimatedStyle(() => {
    const floatY = interpolate(circleScale.value, [0.92, 1.16], [2, -6], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: floatY }, { scale: circleScale.value }],
    };
  });

  const boxFrameAnimatedStyle = useAnimatedStyle(() => {
    const boxScale = interpolate(circleScale.value, [0.92, 1.16], [0.985, 1.035], Extrapolation.CLAMP);
    return {
      transform: [{ scale: boxScale }],
    };
  });

  const groundShadowStyle = useAnimatedStyle(() => {
    const shadowScale = interpolate(circleScale.value, [0.92, 1.16], [1.05, 0.82], Extrapolation.CLAMP);
    const shadowOpacity = interpolate(circleScale.value, [0.92, 1.16], [0.34, 0.16], Extrapolation.CLAMP);
    return {
      opacity: shadowOpacity,
      transform: [{ scaleX: shadowScale }],
    };
  });

  const handleSelectMode = (nextMode: 'breathing' | 'focus') => {
    if (nextMode === sessionMode) return;
    const toRight = nextMode === 'focus';
    const defaultSecs = toRight ? FOCUS_CYCLES[0].seconds : BREATHE_CYCLES[0].seconds;

    setSessionMode(nextMode);
    setSelectedSeconds(defaultSecs);
    setTimeLeft(defaultSecs);
    if (toRight && soundscape === 'silent') {
      setSoundscape('focus');
      saveSoundscapePref('focus');
    }

    if (reduceMotion) {
      modeProgress.value = toRight ? 1 : 0;
      return;
    }

    modeProgress.value = withSpring(toRight ? 1 : 0, {
      damping: 20,
      stiffness: 190,
      mass: 0.85,
    });
  };

  const handleSelectSoundscape = (id: SoundscapeId) => {
    triggerSelectionHaptic();
    setSoundscape(id);
    saveSoundscapePref(id);
  };

  const handleToggleChimes = () => {
    const next = !chimesEnabled;
    setChimesEnabled(next);
    saveChimesPref(next);
  };

  const handleToggleMute = () => {
    triggerSelectionHaptic();
    const next = !isMuted;
    setIsMuted(next);
    getAudio().setMuted(next);
  };

  const handleSelectDuration = (secs: number) => {
    completedSessionRef.current = false;
    setIsRunning(false);
    setSelectedSeconds(secs);
    setTimeLeft(secs);
    trackTrialAction('breathe_duration_selected', { durationSeconds: secs });
  };

  const transitionToStage = useCallback(
    (
      nextStage: 'setup' | 'active' | 'completed',
      beforeSwap?: () => void,
      fadeOutMs = 320,
      fadeInMs = 420
    ) => {
      if (stageTransitioningRef.current) return;
      if (reduceMotion) {
        beforeSwap?.();
        stageOpacity.setValue(1);
        stageTranslateY.setValue(0);
        setStage(nextStage);
        return;
      }

      stageTransitioningRef.current = true;
      Animated.parallel([
        Animated.timing(stageOpacity, {
          toValue: 0,
          duration: fadeOutMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(stageTranslateY, {
          toValue: 12,
          duration: fadeOutMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        beforeSwap?.();
        setStage(nextStage);
        stageTranslateY.setValue(-10);
        Animated.parallel([
          Animated.timing(stageOpacity, {
            toValue: 1,
            duration: fadeInMs,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(stageTranslateY, {
            toValue: 0,
            duration: fadeInMs,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start(() => {
          stageTransitioningRef.current = false;
        });
      });
    },
    [reduceMotion, stageOpacity, stageTranslateY]
  );

  const handleStartSession = () => {
    triggerImpactHaptic('light');
    completedSessionRef.current = false;
    setTimeLeft(selectedSeconds);
    progress.value = 0;
    phaseIndexValue.value = 0;
    getAudio().setMuted(isMuted);
    getAudio().startAmbient(soundscape);
    trackTrialAction('breathe_started', { durationSeconds: selectedSeconds });
    transitionToStage(
      'active',
      () => {
        setIsRunning(true);
      },
      220,
      360
    );
  };

  const handleTogglePause = () => {
    triggerImpactHaptic('light');
    const nextRunning = !isRunning;
    setIsRunning(nextRunning);
    if (nextRunning) {
      getAudio().startAmbient(soundscape);
    } else {
      getAudio().pauseAmbient();
    }
    trackTrialAction(nextRunning ? 'breathe_resumed' : 'breathe_paused', {
      durationSeconds: selectedSeconds,
      remainingSeconds: timeLeft,
    });
  };

  const handleEndSession = () => {
    triggerImpactHaptic('light');
    setIsRunning(false);
    getAudio().stopAmbient();
    completedSessionRef.current = false;
    trackTrialAction('breathe_ended_early', {
      durationSeconds: selectedSeconds,
      remainingSeconds: timeLeft,
    });
    transitionToStage(
      'setup',
      () => {
        progress.value = 0;
        phaseIndexValue.value = 0;
        setTimeLeft(selectedSeconds);
      },
      360,
      460
    );
  };

  const handlePracticeAgain = () => {
    triggerImpactHaptic('light');
    completedSessionRef.current = false;
    trackTrialAction('breathe_restarted', { durationSeconds: selectedSeconds });
    transitionToStage(
      'setup',
      () => {
        progress.value = 0;
        phaseIndexValue.value = 0;
        setTimeLeft(selectedSeconds);
      },
      320,
      440
    );
  };

  const handleReturnHome = () => {
    triggerImpactHaptic('light');
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  const getCompletionAnimStyle = (anim: Animated.Value, distance = 20) => ({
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

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return String(m) + ':' + (s < 10 ? '0' : '') + String(s);
  };

  const activePhaseColor =
    sessionMode === 'focus'
      ? COLORS.primaryAccent
      : currentPhaseIndex === 1 || currentPhaseIndex === 3
        ? COLORS.accentAmber
        : COLORS.primaryAccent;

  const topPadding = Math.max(insets.top + 16, 48);
  const bottomPadding = Math.max(insets.bottom + 24, 36);

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <AmbientBackground />

      <Animated.View
        style={[
          styles.content,
          {
            paddingTop: topPadding,
            paddingBottom: bottomPadding,
            paddingHorizontal: horizontalPadding,
            maxWidth: contentMaxWidth,
            width: '100%',
            alignSelf: 'center',
            opacity: Animated.multiply(screenEntrance, stageOpacity),
            transform: [
              {
                translateY: Animated.add(
                  screenEntrance.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                  stageTranslateY
                ),
              },
            ],
          },
        ]}
      >
        {stage === 'setup' && (
          <>
            <Animated.View style={[styles.headerRow, getCompletionAnimStyle(setupHeaderAnim, 14)]}>
              <TouchableOpacity
                onPress={() => navigation.goBack()}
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
                Calm Space
              </Text>
              <View style={{ width: 42 }} />
            </Animated.View>

            <Animated.View style={[styles.setupCenter, getCompletionAnimStyle(setupCardAnim, 18)]}>
              <View
                onLayout={(e) => {
                  const w = e.nativeEvent.layout.width;
                  if (w > 0 && w !== segmentWidth) {
                    setSegmentWidth(w);
                    segmentWidthSV.value = w;
                  }
                }}
                style={[
                  styles.modeSegmentWrap,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                ]}
              >
                {segmentWidth > 0 && (
                  <Reanimated.View
                    pointerEvents="none"
                    style={[
                      styles.modeSegmentIndicator,
                      { backgroundColor: COLORS.accentElectricBlue },
                      segmentPillStyle,
                    ]}
                  />
                )}
                {([
                  { id: 'breathing', label: 'Breathing' },
                  { id: 'focus', label: 'Mindful Focus' },
                ] as const).map((m) => {
                  const active = sessionMode === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => handleSelectMode(m.id)}
                      style={styles.modeSegmentBtn}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[
                          styles.modeSegmentText,
                          { color: active ? '#FFFFFF' : COLORS.textSecondary },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Anchored Orb with in-place icon morph */}
              <View
                style={[
                  styles.setupOrbBadge,
                  CARD_SHADOW,
                  {
                    backgroundColor: COLORS.amberSoft,
                    borderColor: COLORS.amberSoftBorder,
                  },
                ]}
              >
                <Reanimated.View style={[styles.morphIconCenter, windIconStyle]}>
                  <Feather name="wind" size={30} color={COLORS.accentAmber} />
                </Reanimated.View>
                <Reanimated.View style={[styles.morphIconCenter, headphonesIconStyle]}>
                  <Feather name="headphones" size={30} color={COLORS.accentAmber} />
                </Reanimated.View>
              </View>

              {/* Simultaneous cross-slide layers for title, subtitle, and duration pills */}
              <View style={styles.modeMorphStage}>
                <Reanimated.View
                  pointerEvents={sessionMode === 'breathing' ? 'auto' : 'none'}
                  style={[styles.modeMorphLayer, breathingLayerStyle]}
                >
                  <Text style={[styles.setupTitle, { color: COLORS.textPrimary }]}>
                    Choose your duration
                  </Text>
                  <Text style={[styles.setupSubtitle, { color: COLORS.textSecondary }]}>
                    Follow the 4-second rhythm: Inhale, Hold, Exhale, and Rest.
                  </Text>
                  <View style={styles.presetRow}>
                    {BREATHE_CYCLES.map((c) => {
                      const active = sessionMode === 'breathing' && selectedSeconds === c.seconds;
                      return (
                        <TouchableOpacity
                          key={c.seconds}
                          onPress={() => handleSelectDuration(c.seconds)}
                          style={[
                            styles.presetPill,
                            {
                              backgroundColor: active
                                ? COLORS.accentElectricBlue
                                : COLORS.surfaceCard,
                              borderColor: active ? COLORS.accentElectricBlue : COLORS.border,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              { color: active ? '#FFFFFF' : COLORS.textSecondary },
                            ]}
                          >
                            {c.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </Reanimated.View>

                <Reanimated.View
                  pointerEvents={sessionMode === 'focus' ? 'auto' : 'none'}
                  style={[styles.modeMorphOverlay, focusLayerStyle]}
                >
                  <Text style={[styles.setupTitle, { color: COLORS.textPrimary }]}>
                    Settle into focus
                  </Text>
                  <Text style={[styles.setupSubtitle, { color: COLORS.textSecondary }]}>
                    Calming ambient sound with a gentle focus timer.
                  </Text>
                  <View style={styles.presetRow}>
                    {FOCUS_CYCLES.map((c) => {
                      const active = sessionMode === 'focus' && selectedSeconds === c.seconds;
                      return (
                        <TouchableOpacity
                          key={c.seconds}
                          onPress={() => handleSelectDuration(c.seconds)}
                          style={[
                            styles.presetPill,
                            {
                              backgroundColor: active
                                ? COLORS.accentElectricBlue
                                : COLORS.surfaceCard,
                              borderColor: active ? COLORS.accentElectricBlue : COLORS.border,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              { color: active ? '#FFFFFF' : COLORS.textSecondary },
                            ]}
                          >
                            {c.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </Reanimated.View>
              </View>

              {/* Anchored shared Soundscape row */}
              <Text style={[styles.soundSectionLabel, { color: COLORS.textSecondary }]}>
                SOUNDSCAPE
              </Text>
              <View style={styles.soundscapeRow}>
                {SOUNDSCAPES.map((s) => {
                  const active = soundscape === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => handleSelectSoundscape(s.id)}
                      style={[
                        styles.soundChip,
                        {
                          backgroundColor: active ? COLORS.amberSoft : COLORS.surfaceCard,
                          borderColor: active ? COLORS.accentAmber : COLORS.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={s.label + ' soundscape'}
                    >
                      <Feather
                        name={s.icon}
                        size={13}
                        color={active ? COLORS.accentAmber : COLORS.textSecondary}
                      />
                      <Text
                        style={[
                          styles.soundChipText,
                          { color: active ? COLORS.accentAmber : COLORS.textSecondary },
                        ]}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Fixed-height slot so Chimes fades smoothly without shifting layout */}
              <View
                style={styles.chimeSlotContainer}
                pointerEvents={sessionMode === 'breathing' ? 'auto' : 'none'}
              >
                <Reanimated.View style={chimeSlotStyle}>
                  <TouchableOpacity
                    onPress={handleToggleChimes}
                    style={[
                      styles.chimeTogglePill,
                      {
                        backgroundColor: chimesEnabled ? COLORS.accentSoft : COLORS.surfaceCard,
                        borderColor: chimesEnabled ? COLORS.primaryAccent : COLORS.border,
                      },
                    ]}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: chimesEnabled }}
                  >
                    <Feather
                      name="bell"
                      size={13}
                      color={chimesEnabled ? COLORS.primaryAccent : COLORS.textSecondary}
                    />
                    <Text
                      style={[
                        styles.chimeToggleText,
                        { color: chimesEnabled ? COLORS.primaryAccent : COLORS.textSecondary },
                      ]}
                    >
                      Inhale / Exhale Chimes: {chimesEnabled ? 'On' : 'Off'}
                    </Text>
                  </TouchableOpacity>
                </Reanimated.View>
              </View>
            </Animated.View>

            <Animated.View style={getCompletionAnimStyle(setupCtaAnim, 18)}>
              <TouchableOpacity
                onPress={handleStartSession}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: COLORS.accentElectricBlue },
                ]}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={
                  sessionMode === 'focus' ? 'Start focus session' : 'Start breathing session'
                }
              >
                <Feather name="play" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  {sessionMode === 'focus' ? 'Start Focus' : 'Start Breathing'}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </>
        )}

        {stage === 'active' && (
          <>
            <View style={styles.activeTopRow}>
              <View style={{ width: 38 }} />
              <Text style={[styles.activeBadgeText, { color: COLORS.textSecondary }]}>
                {sessionMode === 'focus' ? 'MINDFUL FOCUS' : 'CALM SPACE'} ·{' '}
                {Math.round(selectedSeconds / 60)} MIN
              </Text>
              <TouchableOpacity
                onPress={handleToggleMute}
                style={[
                  styles.muteBtn,
                  { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isMuted ? 'Unmute audio' : 'Mute audio'}
              >
                <Feather
                  name={isMuted || soundscape === 'silent' ? 'volume-x' : 'volume-2'}
                  size={16}
                  color={isMuted || soundscape === 'silent' ? COLORS.textMuted : COLORS.accentAmber}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.centerStage}>
              {sessionMode === 'focus' ? (
                <View
                  style={[
                    styles.boxStage,
                    { width: circleSize, height: circleSize },
                  ]}
                >
                  {/* Steady circular progress ring */}
                  <Svg
                    width={circleSize}
                    height={circleSize}
                    viewBox="0 0 210 210"
                    style={styles.svgOverlay}
                  >
                    <Circle
                      cx={105}
                      cy={105}
                      r={focusRadius}
                      fill="none"
                      stroke={isDark ? 'rgba(25, 207, 240, 0.14)' : 'rgba(8, 126, 245, 0.10)'}
                      strokeWidth={10}
                    />
                    <AnimatedCircle
                      cx={105}
                      cy={105}
                      r={focusRadius}
                      fill="none"
                      stroke={COLORS.primaryAccent}
                      strokeWidth={10}
                      strokeLinecap="round"
                      strokeDasharray={focusCircumference}
                      transform="rotate(-90 105 105)"
                      animatedProps={focusProgressProps}
                    />
                  </Svg>

                  {/* Concentric calming ripple rings */}
                  <Reanimated.View
                    style={[
                      styles.focusRippleRing,
                      {
                        width: Math.round(circleSize * 0.64),
                        height: Math.round(circleSize * 0.64),
                        borderRadius: Math.round(circleSize * 0.32),
                        backgroundColor: isDark
                          ? 'rgba(25, 207, 240, 0.10)'
                          : 'rgba(8, 126, 245, 0.08)',
                        borderColor: isDark
                          ? 'rgba(25, 207, 240, 0.25)'
                          : 'rgba(8, 126, 245, 0.18)',
                      },
                      focusOuterRippleStyle,
                    ]}
                  />
                  <Reanimated.View
                    style={[
                      styles.focusRippleRing,
                      {
                        width: Math.round(circleSize * 0.46),
                        height: Math.round(circleSize * 0.46),
                        borderRadius: Math.round(circleSize * 0.23),
                        backgroundColor: isDark
                          ? 'rgba(252, 163, 17, 0.12)'
                          : 'rgba(252, 163, 17, 0.14)',
                        borderColor: isDark
                          ? 'rgba(252, 163, 17, 0.28)'
                          : 'rgba(252, 163, 17, 0.28)',
                      },
                      focusMidRippleStyle,
                    ]}
                  />
                  <Reanimated.View
                    style={[
                      styles.focusCoreOrb,
                      {
                        backgroundColor: COLORS.surfaceCard,
                        borderColor: COLORS.amberSoftBorder,
                      },
                      focusCoreStyle,
                    ]}
                  >
                    <Feather name="headphones" size={24} color={COLORS.accentAmber} />
                  </Reanimated.View>
                </View>
              ) : (
                <>
                  {/* Rounded-Square Box Breathing Frame + 3D Calm Orb */}
                  <Reanimated.View
                    style={[
                      styles.boxStage,
                      { width: circleSize, height: circleSize },
                      boxFrameAnimatedStyle,
                    ]}
                  >
                    <Svg
                      width={circleSize}
                      height={circleSize}
                      viewBox="0 0 210 210"
                      style={styles.svgOverlay}
                    >
                      {/* Track */}
                      <Path
                        d={BOX_PATH}
                        fill="none"
                        stroke={isDark ? 'rgba(25, 207, 240, 0.16)' : 'rgba(15, 35, 82, 0.08)'}
                        strokeWidth={13}
                        strokeLinejoin="round"
                      />
                      {/* Soft luminous outer glow on active trace */}
                      <AnimatedPath
                        d={BOX_PATH}
                        fill="none"
                        stroke={activePhaseColor}
                        strokeOpacity={0.22}
                        strokeWidth={20}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={pathLength}
                        animatedProps={progressAnimatedProps}
                      />
                      {/* Crisp clockwise progress trace */}
                      <AnimatedPath
                        d={BOX_PATH}
                        fill="none"
                        stroke={activePhaseColor}
                        strokeWidth={13}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={pathLength}
                        animatedProps={progressAnimatedProps}
                      />
                    </Svg>

                    {/* Centered 3D-shaded breathing orb with calm closed-eye smile */}
                    <Reanimated.View
                      style={[
                        styles.orbWrap,
                        {
                          width: Math.round(circleSize * 0.56),
                          height: Math.round(circleSize * 0.56),
                        },
                        circleAnimatedStyle,
                      ]}
                    >
                      <Svg width="100%" height="100%" viewBox="0 0 120 120">
                        <Circle
                          cx={60}
                          cy={60}
                          r={54}
                          fill={isDark ? '#173668' : '#FFFFFF'}
                          stroke={isDark ? 'rgba(25, 207, 240, 0.28)' : 'rgba(8, 126, 245, 0.16)'}
                          strokeWidth={2}
                        />
                        {/* Lower-right crescent 3D shadow */}
                        <Path
                          d="M 101 25 A 54 54 0 0 1 25 101 A 50 50 0 0 0 101 25 Z"
                          fill={isDark ? 'rgba(5, 13, 38, 0.45)' : 'rgba(8, 126, 245, 0.12)'}
                        />
                        {/* Calm closed eyes */}
                        <Path
                          d="M 38 44 Q 44 50 50 44"
                          fill="none"
                          stroke={isDark ? '#19CFF0' : '#087EF5'}
                          strokeWidth={3}
                          strokeLinecap="round"
                        />
                        <Path
                          d="M 70 44 Q 76 50 82 44"
                          fill="none"
                          stroke={isDark ? '#19CFF0' : '#087EF5'}
                          strokeWidth={3}
                          strokeLinecap="round"
                        />
                        {/* Gentle serene smile */}
                        <Path
                          d="M 52 57 Q 60 62 68 57"
                          fill="none"
                          stroke={isDark ? '#FFFFFF' : '#101E42'}
                          strokeWidth={2.6}
                          strokeLinecap="round"
                        />
                      </Svg>
                    </Reanimated.View>
                  </Reanimated.View>

                  {/* Dynamic ground shadow reacting to orb lift */}
                  <Reanimated.View
                    style={[
                      styles.groundShadow,
                      {
                        width: Math.round(circleSize * 0.5),
                        backgroundColor: isDark ? '#03081B' : 'rgba(15, 35, 82, 0.14)',
                      },
                      groundShadowStyle,
                    ]}
                  />
                </>
              )}

              <Text style={[styles.phaseName, { color: activePhaseColor }]}>
                {sessionMode === 'focus' ? 'Focus & Calm' : activePhase.name}
              </Text>
              <Text style={[styles.clockText, { color: COLORS.textPrimary }]}>
                {formatClock(timeLeft)}
              </Text>

              <Animated.Text
                style={[
                  styles.instructionText,
                  { color: COLORS.textSecondary, opacity: instructionFade },
                ]}
              >
                {sessionMode === 'focus'
                  ? 'Stay present with the ambient soundscape.'
                  : activePhase.instruction}
              </Animated.Text>
            </View>

            <View style={styles.activeControlsRow}>
              <TouchableOpacity
                onPress={handleTogglePause}
                style={[
                  styles.controlBtn,
                  { backgroundColor: COLORS.accentElectricBlue },
                ]}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={isRunning ? 'Pause session' : 'Resume session'}
              >
                <Feather name={isRunning ? 'pause' : 'play'} size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  {isRunning ? 'Pause' : 'Resume'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleEndSession}
                style={[
                  styles.controlBtn,
                  styles.endBtn,
                  {
                    backgroundColor: COLORS.surfaceCard,
                    borderColor: COLORS.border,
                  },
                ]}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="End breathing session"
              >
                <Feather name="square" size={16} color={COLORS.textPrimary} />
                <Text style={[styles.endBtnText, { color: COLORS.textPrimary }]}>
                  End Session
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {stage === 'completed' && (
          <Animated.View style={[styles.thankYouArea, { opacity: completionOpacity }]}>
            <View style={styles.thankYouCenter}>
              <View
                style={[
                  styles.completionBadge,
                  CARD_SHADOW,
                  {
                    backgroundColor: COLORS.amberSoft,
                    borderColor: COLORS.amberSoftBorder,
                  },
                ]}
              >
                <Feather name="check" size={32} color={COLORS.accentAmber} />
              </View>

              <Animated.Text
                style={[
                  styles.thankYouTitle,
                  { color: COLORS.textPrimary },
                  getCompletionAnimStyle(completionTitleAnim, 20),
                ]}
                accessibilityRole="header"
                maxFontSizeMultiplier={1.25}
              >
                {sessionMode === 'focus' ? 'Focus session complete!' : 'Breathing completed!'}
              </Animated.Text>

              <Animated.Text
                style={[
                  styles.thankYouSubtitle,
                  { color: COLORS.textSecondary },
                  getCompletionAnimStyle(completionSubAnim, 20),
                ]}
                maxFontSizeMultiplier={1.25}
              >
                Nice work taking a calm pause. Your session has been added to today’s progress.
              </Animated.Text>
            </View>

            <Animated.View
              style={[styles.thankYouActions, getCompletionAnimStyle(completionBtnAnims, 28)]}
            >
              <TouchableOpacity
                onPress={handleReturnHome}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: COLORS.accentElectricBlue },
                ]}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Return to Home screen"
              >
                <Feather name="home" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Return to Home</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handlePracticeAgain}
                style={[
                  styles.secondaryBtn,
                  {
                    backgroundColor: COLORS.surfaceCard,
                    borderColor: COLORS.border,
                  },
                ]}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Practice again"
              >
                <Feather name="rotate-ccw" size={16} color={COLORS.textPrimary} />
                <Text style={[styles.endBtnText, { color: COLORS.textPrimary }]}>
                  Practice Again
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        )}
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, justifyContent: 'space-between' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 20, fontFamily: 'Manrope_800ExtraBold' },
  presetRow: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 28 },
  setupCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  setupOrbBadge: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  setupTitle: {
    fontSize: 24,
    fontFamily: 'Manrope_800ExtraBold',
    textAlign: 'center',
    marginBottom: 10,
  },
  setupSubtitle: {
    fontSize: 14.5,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  activeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  activeBadgeText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
    letterSpacing: 1.2,
  },
  activeControlsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  controlBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
  },
  endBtn: {
    borderWidth: 1,
  },
  endBtnText: {
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
  },
  thankYouArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  thankYouCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  completionBadge: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  thankYouTitle: {
    fontSize: 26,
    fontFamily: 'Manrope_800ExtraBold',
    textAlign: 'center',
    marginBottom: 10,
  },
  thankYouSubtitle: {
    fontSize: 14.5,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 12,
  },
  thankYouActions: {
    gap: 12,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  presetPill: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: { fontSize: 13.5, fontFamily: 'Manrope_700Bold' },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  boxStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  orbWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  groundShadow: {
    height: 12,
    borderRadius: 99,
    marginBottom: 22,
  },
  svgOverlay: { position: 'absolute', top: 0, left: 0 },
  phaseName: {
    fontSize: 13,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  clockText: { fontSize: 36, fontFamily: 'Manrope_800ExtraBold', marginBottom: 10 },
  instructionText: {
    fontSize: 14.5,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    lineHeight: 22,
    minHeight: 44,
    paddingHorizontal: 14,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15.5, fontFamily: 'Manrope_700Bold' },
  modeSegmentWrap: {
    flexDirection: 'row',
    position: 'relative',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    padding: 4,
    marginBottom: 20,
    width: '100%',
    maxWidth: 280,
  },
  modeSegmentIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: RADIUS.pill,
  },
  modeSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    zIndex: 1,
  },
  modeSegmentText: {
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  morphIconCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeMorphStage: {
    width: '100%',
    position: 'relative',
    alignItems: 'center',
  },
  modeMorphLayer: {
    width: '100%',
    alignItems: 'center',
  },
  modeMorphOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  chimeSlotContainer: {
    height: 48,
    marginTop: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  focusRippleRing: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  focusCoreOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  soundSectionLabel: {
    fontSize: 10.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.1,
    marginTop: 22,
    marginBottom: 10,
  },
  soundscapeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  soundChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  soundChipText: {
    fontSize: 12.5,
    fontFamily: 'Manrope_700Bold',
  },
  chimeTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    marginTop: 14,
  },
  chimeToggleText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  muteBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});