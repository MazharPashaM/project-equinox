import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanResponder,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Easing,
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme, RADIUS, SPACING, AmbientBackground } from '../theme';
import SpringModal from '../components/SpringModal';
import { useTour, useTourTarget } from '../context/TourContext';
import { trackTrialAction } from '../utils/trialTelemetry';
import { SENSITIVE_STORAGE_KEYS, getSensitiveItem } from '../utils/secureStorage';
import { loadActiveCheckins, saveActiveCheckins } from '../utils/demoData';
import {
  evaluateDateAwareMoodAlert,
  getMoodAlertHistory,
  recordMoodAlertTriggered,
} from '../utils/moodAlerts';
import {
  getNotificationPreferences,
  sendWellbeingSupportNotificationIfAllowed,
} from '../utils/notificationService';
import { generateStableRecordId } from '../utils/photoStorage';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { configureSmoothLayout } from '../utils/layoutAnimation';

const MOODS = [
  { label: 'BAD', value: 1, color: '#1D59BB' },
  { label: 'NOT BAD', value: 2, color: '#3B82F6' },
  { label: 'NEUTRAL', value: 3, color: '#087EF5' },
  { label: 'GOOD', value: 4, color: '#F59E0B' },
  { label: 'EXCELLENT', value: 5, color: '#FCA311' },
];

const ACTIVITIES = [
  { id: 'work', label: 'Work', icon: 'briefcase' },
  { id: 'family', label: 'Family', icon: 'home' },
  { id: 'friends', label: 'Friends', icon: 'users' },
  { id: 'school', label: 'School', icon: 'book' },
  { id: 'relationship', label: 'Partner', icon: 'heart' },
  { id: 'traveling', label: 'Travel', icon: 'navigation' },
  { id: 'food', label: 'Food', icon: 'coffee' },
  { id: 'exercise', label: 'Exercise', icon: 'activity' },
  { id: 'health', label: 'Health', icon: 'plus-circle' },
  { id: 'hobbies', label: 'Hobbies', icon: 'feather' },
  { id: 'gaming', label: 'Gaming', icon: 'monitor' },
  { id: 'weather', label: 'Weather', icon: 'cloud' },
  { id: 'sleep', label: 'Sleep', icon: 'moon' },
  { id: 'shopping', label: 'Shopping', icon: 'shopping-bag' },
  { id: 'music', label: 'Music', icon: 'headphones' },
] as const;

const FEELINGS = [
  { id: 'happy', label: 'Happy', icon: 'smile' },
  { id: 'blessed', label: 'Blessed', icon: 'sun' },
  { id: 'good', label: 'Good', icon: 'thumbs-up' },
  { id: 'lucky', label: 'Lucky', icon: 'star' },
  { id: 'confused', label: 'Confused', icon: 'help-circle' },
  { id: 'bored', label: 'Bored', icon: 'meh' },
  { id: 'awkward', label: 'Awkward', icon: 'frown' },
  { id: 'stressed', label: 'Stressed', icon: 'zap' },
  { id: 'angry', label: 'Angry', icon: 'alert-octagon' },
  { id: 'anxious', label: 'Anxious', icon: 'wind' },
  { id: 'down', label: 'Down', icon: 'cloud-drizzle' },
  { id: 'other', label: 'Other', icon: 'more-horizontal' },
] as const;

const MAX_GRID_ITEMS = Math.max(ACTIVITIES.length, FEELINGS.length);

const SelectableGridTile = ({
  item,
  index,
  active,
  onToggle,
  entryAnim,
  reduceMotion,
  COLORS,
  CARD_SHADOW,
  isDark,
  accentTone = 'cyan',
}: {
  item: { id: string; label: string; icon: string };
  index: number;
  active: boolean;
  onToggle: (id: string) => void;
  entryAnim: Animated.Value;
  reduceMotion: boolean;
  COLORS: any;
  CARD_SHADOW: any;
  isDark: boolean;
  accentTone?: 'cyan' | 'amber';
}) => {
  const accentColor = accentTone === 'amber' ? COLORS.accentAmber : COLORS.primaryAccent;
  const accentSoftBg = accentTone === 'amber' ? COLORS.amberSoft : COLORS.accentSoft;
  const accentSoftBorder =
    accentTone === 'amber' ? COLORS.amberSoftBorder : COLORS.accentSoftBorder;
  const pressScale = useRef(new Animated.Value(1)).current;
  const selectPop = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      selectPop.setValue(active ? 1 : 0);
      return;
    }
    Animated.spring(selectPop, {
      toValue: active ? 1 : 0,
      friction: 5.5,
      tension: 150,
      useNativeDriver: true,
    }).start();
  }, [active, reduceMotion, selectPop]);

  const handlePressIn = () => {
    if (reduceMotion) return;
    Animated.spring(pressScale, {
      toValue: 0.94,
      friction: 6.5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 5.5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  const entryScale = entryAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });

  return (
    <Animated.View
      key={item.id + '-' + index}
      style={[
        styles.gridItemWrapper,
        {
          opacity: entryAnim,
          transform: [{ scale: Animated.multiply(entryScale, pressScale) }],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.85}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={() => onToggle(item.id)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: active }}
        accessibilityLabel={item.label}
        style={[
          styles.gridItem,
          CARD_SHADOW,
          {
            backgroundColor: active
              ? isDark
                ? COLORS.surfaceElevated
                : COLORS.accentSoft
              : COLORS.surfaceCard,
            borderColor: active ? accentColor : COLORS.border,
            borderWidth: active ? 1.5 : 1,
          },
        ]}
      >
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: active
                ? isDark
                  ? accentSoftBg
                  : '#FFFFFF'
                : isDark
                  ? 'rgba(255, 255, 255, 0.06)'
                  : COLORS.surfaceElevated,
              borderColor: active ? accentSoftBorder : 'transparent',
            },
          ]}
        >
          <Feather
            name={item.icon as any}
            size={18}
            color={active ? accentColor : COLORS.textSecondary}
          />
        </View>
        <Text
          style={[
            styles.gridLabel,
            {
              color: active
                ? isDark
                  ? COLORS.textPrimary
                  : accentColor
                : COLORS.textSecondary,
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.15}
        >
          {item.label}
        </Text>

        {active && (
          <Animated.View
            style={[
              styles.selectedIndicator,
              {
                backgroundColor: accentColor,
                transform: [
                  {
                    scale: selectPop.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.3, 1],
                    }),
                  },
                ],
              },
            ]}
          />
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function CheckInScreen({ navigation, route }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const sliderWidth = Math.min(Math.max(screenWidth - 96, 220), 300);
  const { isTourActive } = useTour();
  const moodTargetRef = useTourTarget('checkin-mood');

  const isInitial = route?.params?.isInitial || false;

  const [nickname, setNickname] = useState('Explorer');
  const [currentStep, setCurrentStep] = useState(1);
  const stepProgressAnim = useRef(new Animated.Value(0.25)).current;
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);
  const [selectedFeelings, setSelectedFeelings] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [currentMoodIndex, setCurrentMoodIndex] = useState(2);
  const [showCounselorModal, setShowCounselorModal] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const sliderAnim = useRef(new Animated.Value(sliderWidth / 2)).current;
  const sliderVal = useRef(sliderWidth / 2);
  const dragStart = useRef(sliderWidth / 2);

  const stepOpacity = useRef(new Animated.Value(1)).current;
  const stepTranslateX = useRef(new Animated.Value(0)).current;
  const faceScale = useRef(new Animated.Value(1)).current;
  const faceTranslateY = useRef(new Animated.Value(0)).current;
  const faceFloat = useRef(new Animated.Value(0)).current;
  const faceBlink = useRef(new Animated.Value(1)).current;

  const gridItemAnims = useRef(
    Array.from({ length: MAX_GRID_ITEMS }, () => new Animated.Value(1))
  ).current;
  const completionOpacity = useRef(new Animated.Value(0)).current;
  const completionTitleAnim = useRef(new Animated.Value(0)).current;
  const completionSubAnim = useRef(new Animated.Value(0)).current;
  const completionBtnAnims = useRef(new Animated.Value(0)).current;

  const screenSlideAnim = useRef(new Animated.Value(0)).current;
  const entryBack = useRef(new Animated.Value(1)).current;
  const entryGreeting = useRef(new Animated.Value(1)).current;
  const entryFace = useRef(new Animated.Value(1)).current;
  const entryContent = useRef(new Animated.Value(1)).current;
  const entryBottom = useRef(new Animated.Value(1)).current;
  const transitionLocked = useRef(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(enabled)
    );
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    const target = (currentMoodIndex / 4) * sliderWidth;
    sliderVal.current = target;
    sliderAnim.setValue(target);
  }, [sliderWidth]);

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion || isTourActive) {
        screenSlideAnim.setValue(0);
        [entryBack, entryGreeting, entryFace, entryContent, entryBottom].forEach((a) =>
          a.setValue(1)
        );
        return () => {
          transitionLocked.current = false;
        };
      }

      screenSlideAnim.setValue(24);
      [entryBack, entryGreeting, entryFace, entryContent, entryBottom].forEach((a) =>
        a.setValue(0)
      );

      Animated.parallel([
        Animated.timing(screenSlideAnim, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.stagger(75, [
          Animated.spring(entryBack, { toValue: 1, friction: 8.5, tension: 70, useNativeDriver: true }),
          Animated.spring(entryGreeting, { toValue: 1, friction: 8.5, tension: 70, useNativeDriver: true }),
          Animated.spring(entryFace, { toValue: 1, friction: 8.5, tension: 70, useNativeDriver: true }),
          Animated.spring(entryContent, { toValue: 1, friction: 8.5, tension: 70, useNativeDriver: true }),
          Animated.spring(entryBottom, { toValue: 1, friction: 8.5, tension: 70, useNativeDriver: true }),
        ]),
      ]).start();

      return () => {
        screenSlideAnim.stopAnimation();
        transitionLocked.current = false;
      };
    }, [
      reduceMotion,
      isTourActive,
      screenSlideAnim,
      entryBack,
      entryGreeting,
      entryFace,
      entryContent,
      entryBottom,
    ])
  );

  useEffect(() => {
    const loadData = async () => {
      try {
        const savedName = await getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME);
        if (savedName) setNickname(savedName);
      } catch (error) {
        console.warn('Could not load initialization data:', error);
      }
    };
    loadData();

    const listener = sliderAnim.addListener(({ value }) => {
      sliderVal.current = value;
      const computedIndex = Math.min(4, Math.max(0, Math.round((value / sliderWidth) * 4)));
      setCurrentMoodIndex(computedIndex);
    });

    return () => sliderAnim.removeListener(listener);
  }, [sliderAnim, sliderWidth]);

  useEffect(() => {
    if (reduceMotion) {
      faceFloat.setValue(0);
      faceBlink.setValue(1);
      return;
    }

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(faceFloat, { toValue: -3, duration: 1500, useNativeDriver: true }),
        Animated.timing(faceFloat, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    );

    let blinkTimeout: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const blinkOnce = () => {
      if (cancelled) return;
      Animated.sequence([
        Animated.timing(faceBlink, { toValue: 0.08, duration: 85, useNativeDriver: true }),
        Animated.timing(faceBlink, { toValue: 1, duration: 110, useNativeDriver: true }),
      ]).start(() => {
        if (!cancelled) blinkTimeout = setTimeout(blinkOnce, 2600 + Math.random() * 900);
      });
    };

    floatLoop.start();
    blinkTimeout = setTimeout(blinkOnce, 1800);

    return () => {
      cancelled = true;
      floatLoop.stop();
      if (blinkTimeout) clearTimeout(blinkTimeout);
    };
  }, [faceFloat, faceBlink, reduceMotion]);

  const clamp = useCallback(
    (value: number) => Math.max(0, Math.min(sliderWidth, value)),
    [sliderWidth]
  );

  const moveSliderTo = useCallback(
    (value: number) => {
      const target = clamp(value);
      if (reduceMotion) {
        sliderAnim.setValue(target);
        return;
      }
      Animated.spring(sliderAnim, {
        toValue: target,
        useNativeDriver: false,
        friction: 7,
        tension: 55,
      }).start();
    },
    [clamp, reduceMotion, sliderAnim]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragStart.current = sliderVal.current;
        },
        onPanResponderMove: (_, gesture) => {
          sliderAnim.setValue(clamp(dragStart.current + gesture.dx));
        },
        onPanResponderRelease: () => {
          const step = sliderWidth / 4;
          const snapped = Math.round(sliderVal.current / step) * step;
          triggerSelectionHaptic();
          moveSliderTo(snapped);
        },
      }),
    [sliderWidth, sliderAnim, clamp, moveSliderTo]
  );

  const moodOverlay = sliderAnim.interpolate({
    inputRange: [0, sliderWidth / 4, sliderWidth / 2, (sliderWidth * 3) / 4, sliderWidth],
    outputRange: MOODS.map((m) => m.color),
    extrapolate: 'clamp',
  });

  const eyeScaleY = sliderAnim.interpolate({
    inputRange: [0, sliderWidth / 2, sliderWidth],
    outputRange: [0.45, 1, 0.84],
    extrapolate: 'clamp',
  });
  const eyeScaleX = sliderAnim.interpolate({
    inputRange: [0, sliderWidth / 2, sliderWidth],
    outputRange: [0.68, 1, 0.84],
    extrapolate: 'clamp',
  });
  const mouthScale = sliderAnim.interpolate({
    inputRange: [0, sliderWidth / 2, sliderWidth],
    outputRange: [-0.9, 0.25, 1],
    extrapolate: 'clamp',
  });

  const toggleSelection = useCallback(
    (id: string, setList: React.Dispatch<React.SetStateAction<string[]>>) => {
      triggerSelectionHaptic();
      setList((previous) => {
        if (previous.includes(id)) return previous.filter((item) => item !== id);
        if (previous.length < 10) return [...previous, id];
        return previous;
      });
    },
    []
  );

  const triggerGridAnimation = () => {
    if (reduceMotion) {
      gridItemAnims.forEach((anim) => anim.setValue(1));
      return;
    }
    gridItemAnims.forEach((anim) => anim.setValue(0));
    Animated.stagger(
      25,
      gridItemAnims.map((anim) =>
        Animated.spring(anim, { toValue: 1, friction: 7, tension: 75, useNativeDriver: true })
      )
    ).start();
  };

  const animateStepTransition = (nextStep: number, direction: 'forward' | 'backward') => {
    if (transitionLocked.current || nextStep < 1 || nextStep > 4) return;

    if (reduceMotion) {
      faceScale.setValue(nextStep === 1 ? 1 : 0.72);
      faceTranslateY.setValue(0);
      stepOpacity.setValue(1);
      stepTranslateX.setValue(0);
      setCurrentStep(nextStep);
      return;
    }

    transitionLocked.current = true;
    const offset = direction === 'forward' ? -18 : 18;
    const incomingOffset = direction === 'forward' ? 18 : -18;

    stepOpacity.stopAnimation();
    stepTranslateX.stopAnimation();
    faceScale.stopAnimation();
    faceTranslateY.stopAnimation();

    Animated.parallel([
      Animated.timing(stepOpacity, { toValue: 0, duration: 90, useNativeDriver: true }),
      Animated.timing(stepTranslateX, { toValue: offset, duration: 110, useNativeDriver: true }),
      Animated.timing(faceScale, {
        toValue: nextStep === 1 ? 1 : 0.72,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(faceTranslateY, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished) {
        transitionLocked.current = false;
        return;
      }

      stepOpacity.setValue(0);
      stepTranslateX.setValue(incomingOffset);
      configureSmoothLayout(reduceMotion, 220);
      setCurrentStep(nextStep);

      const targetProgress = Math.min(1, Math.max(0.25, nextStep / 4));
      if (reduceMotion) {
        stepProgressAnim.setValue(targetProgress);
      } else {
        Animated.spring(stepProgressAnim, {
          toValue: targetProgress,
          friction: 9,
          tension: 75,
          useNativeDriver: true,
        }).start();
      }

      if (nextStep === 2 || nextStep === 3) triggerGridAnimation();

      requestAnimationFrame(() => {
        Animated.parallel([
          Animated.timing(stepOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
          Animated.spring(stepTranslateX, {
            toValue: 0,
            friction: 8,
            tension: 65,
            useNativeDriver: true,
          }),
        ]).start(() => {
          transitionLocked.current = false;
        });
      });
    });
  };

  const nextStep = () => {
    if (currentStep >= 4 || transitionLocked.current) return;
    animateStepTransition(currentStep + 1, 'forward');
  };

  const checkLowMoodAlerts = async (allCheckins: any[]) => {
    try {
      const prefs = await getNotificationPreferences();
      if (!prefs.wellbeingPromptsEnabled) return;

      const history = await getMoodAlertHistory();
      const evaluation = evaluateDateAwareMoodAlert(allCheckins, history);
      if (!evaluation.shouldAlert) return;

      await recordMoodAlertTriggered();
      await sendWellbeingSupportNotificationIfAllowed();
      setShowCounselorModal(true);
    } catch (alertError) {
      console.warn('Could not evaluate wellbeing prompt:', alertError);
    }
  };

  const saveCheckIn = async () => {
    if (isSaving) return;
    setIsSaving(true);

    const clampedVal = clamp(sliderVal.current);
    const activeMood = Math.round((clampedVal / sliderWidth) * 4) + 1;

    try {
      const newRecord = {
        id: generateStableRecordId('chk'),
        type: 'mood',
        nickname,
        mood: activeMood,
        activities: selectedActivities,
        feelings: selectedFeelings,
        title: title.trim(),
        note: note.trim(),
        date: new Date().toISOString(),
      };
      const checkinsArray = await loadActiveCheckins();
      checkinsArray.push(newRecord);

      await saveActiveCheckins(checkinsArray);

      trackTrialAction('checkin_completed', {
        mood: activeMood,
        hasNote: note.trim().length > 0,
        hasTitle: title.trim().length > 0,
        activityCount: selectedActivities.length,
        feelingCount: selectedFeelings.length,
      });

      await checkLowMoodAlerts(checkinsArray);
      triggerSuccessHaptic();
      setCurrentStep(5);

      if (reduceMotion) {
        completionOpacity.setValue(1);
        completionTitleAnim.setValue(1);
        completionSubAnim.setValue(1);
        completionBtnAnims.setValue(1);
      } else {
        completionOpacity.setValue(0);
        completionTitleAnim.setValue(0);
        completionSubAnim.setValue(0);
        completionBtnAnims.setValue(0);

        Animated.timing(completionOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();

        Animated.stagger(70, [
          Animated.spring(completionTitleAnim, {
            toValue: 1,
            friction: 8,
            tension: 55,
            useNativeDriver: true,
          }),
          Animated.spring(completionSubAnim, {
            toValue: 1,
            friction: 8,
            tension: 55,
            useNativeDriver: true,
          }),
          Animated.spring(completionBtnAnims, {
            toValue: 1,
            friction: 8,
            tension: 55,
            useNativeDriver: true,
          }),
        ]).start();
      }
    } catch (error) {
      console.error('Unable to save check-in:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExit = () => {
    if (transitionLocked.current) return;
    if (currentStep > 1 && currentStep < 5) {
      animateStepTransition(currentStep - 1, 'backward');
      return;
    }
    if (isInitial || currentStep === 5) {
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    } else {
      navigation.goBack();
    }
  };

  const handleTrendNavigation = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Trend' } }],
    });
  };

  const handleBreatheNavigation = () => {
    if (isInitial) {
      navigation.reset({
        index: 1,
        routes: [{ name: 'MainTabs' }, { name: 'Breathe' }],
      });
    } else {
      navigation.replace('Breathe');
    }
  };

  const getEntranceStyle = (animation: Animated.Value, translateY = 16) => ({
    opacity: animation.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [
      {
        translateY: animation.interpolate({
          inputRange: [0, 1],
          outputRange: [translateY, 0],
          extrapolate: 'clamp',
        }),
      },
      {
        scale: animation.interpolate({
          inputRange: [0, 1],
          outputRange: [0.94, 1],
          extrapolate: 'clamp',
        }),
      },
    ],
  });

  const getBouncyStyle = (animation: Animated.Value, translateY = 24) => ({
    opacity: animation.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [
      {
        translateY: animation.interpolate({
          inputRange: [0, 1],
          outputRange: [translateY, 0],
        }),
      },
    ],
  });

  const moodColor = MOODS[currentMoodIndex]?.color || MOODS[2].color;
  const topOffset = Math.max(insets.top + 10, 22);
  const bottomOffset = Math.max(insets.bottom + 12, 20);
  const ctaGradient = isDark
    ? ([COLORS.accentElectricBlue, COLORS.accentElectricBlue] as const)
    : COLORS.breathingGradient;

  const renderGrid = (
    data: readonly { id: string; label: string; icon: string }[],
    selected: string[],
    setSelected: React.Dispatch<React.SetStateAction<string[]>>,
    accentTone: 'cyan' | 'amber' = 'cyan'
  ) => (
    <ScrollView
      style={styles.gridScrollView}
      contentContainerStyle={styles.gridContainer}
      showsVerticalScrollIndicator={false}
    >
      {data.map((item, index) => (
        <SelectableGridTile
          key={item.id}
          item={item}
          index={index}
          active={selected.includes(item.id)}
          onToggle={(id) => toggleSelection(id, setSelected)}
          entryAnim={gridItemAnims[index]}
          reduceMotion={reduceMotion}
          COLORS={COLORS}
          CARD_SHADOW={CARD_SHADOW}
          isDark={isDark}
          accentTone={accentTone}
        />
      ))}
    </ScrollView>
  );

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: COLORS.backgroundPrimary, transform: [{ translateX: screenSlideAnim }] },
      ]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <LinearGradient colors={COLORS.backgroundGradient} style={StyleSheet.absoluteFill} />
      <AmbientBackground />
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: moodOverlay, opacity: isDark ? 0.11 : 0.08 },
        ]}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexFull}
      >
        <Animated.View
          style={[styles.headerBar, { paddingTop: topOffset }, getEntranceStyle(entryBack, 8)]}
        >
          <TouchableOpacity
            onPress={handleExit}
            activeOpacity={0.75}
            style={[
              styles.backBtn,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              currentStep === 5
                ? 'Close check-in'
                : currentStep > 1
                  ? 'Go to previous step'
                  : 'Cancel check-in'
            }
          >
            <Feather
              name={currentStep === 5 ? 'x' : 'arrow-left'}
              size={20}
              color={COLORS.textPrimary}
            />
          </TouchableOpacity>

          {currentStep < 5 ? (
            <View style={styles.stepProgressRow} accessibilityLabel={'Step ' + currentStep + ' of 4'}>
              {[1, 2, 3, 4].map((step) => {
                const segProgress = stepProgressAnim.interpolate({
                  inputRange: [(step - 1) * 0.25, step * 0.25],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                });
                return (
                  <View
                    key={step}
                    style={[
                      styles.stepSegment,
                      {
                        overflow: 'hidden',
                        backgroundColor: isDark
                          ? COLORS.border
                          : 'rgba(15, 35, 82, 0.08)',
                      },
                    ]}
                  >
                    <Animated.View
                      style={{
                        flex: 1,
                        borderRadius: 99,
                        backgroundColor: COLORS.primaryAccent,
                        opacity: segProgress,
                        transform: [{ scaleX: segProgress }],
                      }}
                    />
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          <View style={styles.headerSpacer} />
        </Animated.View>

        <View style={styles.mainWrapper}>
          {currentStep === 1 && (
            <View style={styles.greetingSlot}>
              <Animated.View
                style={[
                  styles.headerTitleContainer,
                  getEntranceStyle(entryGreeting, 10),
                  { opacity: Animated.multiply(entryGreeting, stepOpacity) },
                ]}
              >
                <Text
                  style={[styles.greetingText, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Hey, {nickname}.
                </Text>
                <Text
                  style={[styles.headerTitle, { color: COLORS.textPrimary }]}
                  accessibilityRole="header"
                  maxFontSizeMultiplier={1.25}
                >
                  How are you feeling?
                </Text>
              </Animated.View>
            </View>
          )}

          {currentStep !== 5 && (
            <Animated.View style={getEntranceStyle(entryFace, 12)}>
              <Animated.View
                style={[
                  currentStep === 1 ? styles.faceContainerStep1 : styles.faceContainerCompact,
                  {
                    transform: [
                      { scale: faceScale },
                      { translateY: Animated.add(faceTranslateY, faceFloat) },
                    ],
                  },
                ]}
              >
                <View style={styles.eyesRow}>
                  <Animated.View style={{ transform: [{ scaleY: faceBlink }] }}>
                    <Animated.View
                      style={[
                        styles.eye,
                        {
                          backgroundColor: COLORS.textPrimary,
                          transform: [{ scaleX: eyeScaleX }, { scaleY: eyeScaleY }],
                        },
                      ]}
                    />
                  </Animated.View>
                  <Animated.View style={{ transform: [{ scaleY: faceBlink }] }}>
                    <Animated.View
                      style={[
                        styles.eye,
                        {
                          backgroundColor: COLORS.textPrimary,
                          transform: [{ scaleX: eyeScaleX }, { scaleY: eyeScaleY }],
                        },
                      ]}
                    />
                  </Animated.View>
                </View>
                <Animated.View
                  style={[
                    styles.mouth,
                    { borderColor: COLORS.textPrimary, transform: [{ scaleY: mouthScale }] },
                  ]}
                />
              </Animated.View>
            </Animated.View>
          )}

          {currentStep < 5 && (
            <Animated.View style={[styles.flexFull, getEntranceStyle(entryContent, 14)]}>
              <Animated.View
                style={[
                  styles.stepArea,
                  { opacity: stepOpacity, transform: [{ translateX: stepTranslateX }] },
                ]}
              >
                {currentStep === 1 && (
                  <View style={styles.stepContentMood}>
                    <View style={styles.textContainer}>
                      <Text
                        style={[
                          styles.massiveText,
                          {
                            color: isDark ? MOODS[currentMoodIndex].color : COLORS.textPrimary,
                          },
                        ]}
                        accessibilityLiveRegion="polite"
                        maxFontSizeMultiplier={1.2}
                      >
                        {MOODS[currentMoodIndex].label}
                      </Text>
                    </View>

                    <View ref={moodTargetRef} collapsable={false} style={styles.sliderWrapper}>
                      <View style={[styles.trackContainer, { width: sliderWidth }]}>
                        <View
                          style={[
                            styles.sliderTrack,
                            {
                              backgroundColor: isDark
                                ? COLORS.border
                                : 'rgba(8, 126, 245, 0.16)',
                            },
                          ]}
                        />

                        {MOODS.map((mood, index) => {
                          const position = index * (sliderWidth / 4);
                          return (
                            <TouchableOpacity
                              key={mood.label}
                              style={[styles.trackDotHitbox, { left: position - 22 }]}
                              onPress={() => moveSliderTo(position)}
                              accessibilityRole="button"
                              accessibilityLabel={'Set mood to ' + mood.label}
                            >
                              <View style={[styles.trackDot, { backgroundColor: mood.color }]} />
                            </TouchableOpacity>
                          );
                        })}

                        <Animated.View
                          {...panResponder.panHandlers}
                          style={[
                            styles.sliderThumb,
                            {
                              backgroundColor: moodOverlay,
                              borderColor: COLORS.surfaceCard,
                              shadowColor: moodColor,
                              transform: [{ translateX: sliderAnim }],
                            },
                          ]}
                        />
                      </View>

                      <View style={[styles.sliderLabels, { width: sliderWidth }]}>
                        <Text
                          style={[styles.sliderEdgeLabel, { color: COLORS.textSecondary }]}
                          maxFontSizeMultiplier={1.2}
                        >
                          Not good
                        </Text>
                        <Text
                          style={[styles.sliderEdgeLabel, { color: COLORS.textSecondary }]}
                          maxFontSizeMultiplier={1.2}
                        >
                          Very good
                        </Text>
                      </View>
                    </View>
                  </View>
                )}

                {currentStep === 2 && (
                  <View style={styles.stepContentGrid}>
                    <Text
                      style={[styles.stepTitle, { color: COLORS.textPrimary }]}
                      maxFontSizeMultiplier={1.25}
                    >
                      What’s shaping your day?
                    </Text>
                    <Text
                      style={[styles.stepSubtitle, { color: COLORS.primaryAccent }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      SELECT UP TO 10 ACTIVITIES ({selectedActivities.length}/10)
                    </Text>
                    {renderGrid(ACTIVITIES, selectedActivities, setSelectedActivities)}
                  </View>
                )}

                {currentStep === 3 && (
                  <View style={styles.stepContentGrid}>
                    <Text
                      style={[styles.stepTitle, { color: COLORS.textPrimary }]}
                      maxFontSizeMultiplier={1.25}
                    >
                      How are you feeling about it?
                    </Text>
                    <Text
                      style={[styles.stepSubtitle, { color: COLORS.accentAmber }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      SELECT UP TO 10 FEELINGS ({selectedFeelings.length}/10)
                    </Text>
                    {renderGrid(FEELINGS, selectedFeelings, setSelectedFeelings, 'amber')}
                  </View>
                )}

                {currentStep === 4 && (
                  <ScrollView
                    style={styles.stepContentNotes}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 24 }}
                  >
                    <Text
                      style={[styles.stepTitle, { color: COLORS.textPrimary }]}
                      maxFontSizeMultiplier={1.25}
                    >
                      Anything you’d like to share?
                    </Text>
                    <Text
                      style={[styles.stepSubtitle, { color: COLORS.primaryAccent }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      YOUR PRIVATE LOCAL JOURNAL
                    </Text>

                    {(selectedActivities.length > 0 || selectedFeelings.length > 0) && (
                      <View style={styles.summaryChips}>
                        {[...selectedActivities, ...selectedFeelings].map((item) => (
                          <View
                            key={item}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: isDark
                                  ? COLORS.surfaceCard
                                  : COLORS.accentSoft,
                                borderColor: isDark
                                  ? COLORS.border
                                  : 'transparent',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                {
                                  color: isDark
                                    ? COLORS.textSecondary
                                    : COLORS.primaryAccent,
                                },
                              ]}
                            >
                              {item}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <TextInput
                      style={[
                        styles.titleInput,
                        { color: COLORS.textPrimary, borderBottomColor: COLORS.border },
                      ]}
                      placeholder="Give your day a title (optional)..."
                      placeholderTextColor={COLORS.textMuted}
                      value={title}
                      onChangeText={setTitle}
                      selectionColor={COLORS.primaryAccent}
                      accessibilityLabel="Reflection title"
                    />
                    <TextInput
                      style={[
                        styles.noteInput,
                        CARD_SHADOW,
                        {
                          color: COLORS.textPrimary,
                          backgroundColor: COLORS.surfaceCard,
                          borderColor: COLORS.border,
                        },
                      ]}
                      placeholder="Write whatever is on your mind..."
                      placeholderTextColor={COLORS.textMuted}
                      value={note}
                      onChangeText={setNote}
                      multiline
                      textAlignVertical="top"
                      selectionColor={COLORS.primaryAccent}
                      accessibilityLabel="Reflection note"
                    />
                  </ScrollView>
                )}
              </Animated.View>
            </Animated.View>
          )}

          {currentStep < 5 && (
            <Animated.View
              style={[
                styles.bottomBar,
                { paddingBottom: bottomOffset },
                getEntranceStyle(entryBottom, 12),
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isSaving}
                style={styles.fullWidthBtn}
                onPress={currentStep === 4 ? saveCheckIn : nextStep}
                accessibilityRole="button"
                accessibilityLabel={
                  currentStep === 4 ? 'Complete and save check-in' : 'Continue to next step'
                }
              >
                <LinearGradient
                  colors={ctaGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.continueBtnBig, styles.ctaShadow]}
                >
                  <Text style={styles.continueBtnBigText} maxFontSizeMultiplier={1.2}>
                    {isSaving
                      ? 'SAVING...'
                      : currentStep === 4
                        ? 'COMPLETE CHECK-IN'
                        : 'CONTINUE'}
                  </Text>
                  {!isSaving && (
                    <Feather
                      name="arrow-right"
                      size={18}
                      color="#FFFFFF"
                      style={styles.buttonArrow}
                    />
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          )}

          {currentStep === 5 && (
            <Animated.View
              style={[
                styles.thankYouArea,
                { opacity: completionOpacity, paddingBottom: bottomOffset + 12 },
              ]}
            >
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
                    getBouncyStyle(completionTitleAnim, 20),
                  ]}
                  accessibilityRole="header"
                  maxFontSizeMultiplier={1.25}
                >
                  Check-in saved!
                </Animated.Text>

                <Animated.Text
                  style={[
                    styles.thankYouSubtitle,
                    { color: COLORS.textSecondary },
                    getBouncyStyle(completionSubAnim, 20),
                  ]}
                  maxFontSizeMultiplier={1.25}
                >
                  Your reflection is stored privately on this device. Explore your mood trends or take a short breathing reset.
                </Animated.Text>
              </View>

              <Animated.View
                style={[styles.thankYouActions, getBouncyStyle(completionBtnAnims, 30)]}
              >
                <TouchableOpacity
                  style={styles.fullWidthBtn}
                  onPress={handleTrendNavigation}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="See Trend Chart"
                >
                  <LinearGradient
                    colors={ctaGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.actionPillPrimary, styles.ctaShadow]}
                  >
                    <Text style={styles.actionPillPrimaryText} maxFontSizeMultiplier={1.2}>
                      See Trend Chart
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.actionPillSecondary,
                    CARD_SHADOW,
                    { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
                  ]}
                  onPress={handleBreatheNavigation}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Start Breathing Exercise"
                >
                  <Text
                    style={[styles.actionPillSecondaryText, { color: COLORS.textPrimary }]}
                    maxFontSizeMultiplier={1.2}
                  >
                    Breathing Exercise
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            </Animated.View>
          )}
        </View>
      </KeyboardAvoidingView>

      <SpringModal
        visible={showCounselorModal}
        onClose={() => setShowCounselorModal(false)}
      >
        <View style={styles.modalCenter}>
          <View style={[styles.modalIconWrap, { backgroundColor: COLORS.accentSoft }]}>
            <Feather name="heart" size={24} color={COLORS.primaryAccent} />
          </View>
          <Text
            style={[styles.modalTitle, { color: COLORS.textPrimary }]}
            maxFontSizeMultiplier={1.25}
          >
            We’re here for you
          </Text>
          <Text
            style={[styles.modalText, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.25}
          >
            You’ve logged a few heavier days over the past week. You don’t have to carry everything alone—taking a quiet breathing break or reaching out to someone you trust or a support helpline can help. (This is a gentle check-in prompt, not a medical assessment.)
          </Text>
          <TouchableOpacity
            style={styles.fullWidthBtn}
            onPress={() => {
              setShowCounselorModal(false);
              handleBreatheNavigation();
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Do a Breathing Exercise"
          >
            <LinearGradient
              colors={ctaGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalPrimaryBtn}
            >
              <Text style={styles.modalPrimaryBtnText} maxFontSizeMultiplier={1.2}>
                Do a Breathing Exercise
              </Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.modalDismissBtn}
            onPress={() => setShowCounselorModal(false)}
            accessibilityRole="button"
            accessibilityLabel="Dismiss support suggestion"
          >
            <Text
              style={[styles.modalDismissText, { color: COLORS.textSecondary }]}
              maxFontSizeMultiplier={1.2}
            >
              Maybe Later
            </Text>
          </TouchableOpacity>
        </View>
      </SpringModal>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flexFull: { flex: 1, width: '100%' },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md + 4,
    paddingBottom: 6,
    zIndex: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  stepProgressRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: 20,
    maxWidth: 180,
  },
  stepSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  headerSpacer: { width: 44 },
  mainWrapper: { flex: 1 },
  greetingSlot: {
    minHeight: 58,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  headerTitleContainer: { width: '100%', alignItems: 'center' },
  greetingText: { fontSize: 15, fontFamily: 'Manrope_600SemiBold', marginBottom: 2 },
  headerTitle: { fontSize: 25, fontFamily: 'Manrope_800ExtraBold', textAlign: 'center' },
  faceContainerStep1: {
    alignItems: 'center',
    height: 112,
    justifyContent: 'center',
    zIndex: 2,
    marginTop: 4,
  },
  faceContainerCompact: {
    alignItems: 'center',
    height: 74,
    justifyContent: 'center',
    zIndex: 2,
    marginTop: 0,
  },
  eyesRow: { flexDirection: 'row', gap: 28, alignItems: 'center', marginBottom: 10 },
  eye: { height: 54, width: 54, borderRadius: 27 },
  mouth: {
    width: 64,
    height: 30,
    borderBottomWidth: 7,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
  },
  stepArea: { flex: 1, width: '100%' },
  stepContentMood: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 16 },
  textContainer: { justifyContent: 'center', alignItems: 'center', width: '100%', marginBottom: 28 },
  massiveText: { fontSize: 34, fontFamily: 'Manrope_800ExtraBold', letterSpacing: 1.5 },
  sliderWrapper: { alignItems: 'center', justifyContent: 'center', width: '100%' },
  trackContainer: { height: 48, justifyContent: 'center' },
  sliderTrack: { width: '100%', height: 4, borderRadius: 4, position: 'absolute' },
  trackDotHitbox: {
    position: 'absolute',
    top: 2,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackDot: { width: 9, height: 9, borderRadius: 5 },
  sliderThumb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    position: 'absolute',
    left: -18,
    borderWidth: 3,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  sliderLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  sliderEdgeLabel: { fontSize: 12, fontFamily: 'Manrope_600SemiBold' },
  stepContentGrid: { flex: 1, paddingHorizontal: 18, paddingTop: 2 },
  stepTitle: { fontSize: 19, fontFamily: 'Manrope_700Bold', textAlign: 'center', marginBottom: 4 },
  stepSubtitle: {
    fontSize: 10,
    fontFamily: 'Manrope_800ExtraBold',
    textAlign: 'center',
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  gridScrollView: { flex: 1 },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  gridItemWrapper: { width: '31.8%', height: 84, marginBottom: 8 },
  gridItem: {
    flex: 1,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
    borderWidth: 1,
  },
  gridLabel: { fontSize: 11, fontFamily: 'Manrope_600SemiBold', textAlign: 'center' },
  selectedIndicator: { position: 'absolute', width: 7, height: 7, borderRadius: 3.5, top: 7, right: 7 },
  stepContentNotes: { flex: 1, paddingHorizontal: 22, paddingTop: 4 },
  summaryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginVertical: 12 },
  chip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: RADIUS.pill, borderWidth: 1 },
  chipText: { fontSize: 12, fontFamily: 'Manrope_600SemiBold' },
  titleInput: {
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  noteInput: {
    fontSize: 14.5,
    fontFamily: 'Manrope_500Medium',
    minHeight: 132,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    lineHeight: 21,
  },
  bottomBar: {
    paddingHorizontal: 22,
    paddingTop: 10,
    alignItems: 'center',
  },
  fullWidthBtn: { width: '100%' },
  ctaShadow: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 8,
  },
  continueBtnBig: {
    width: '100%',
    minHeight: 52,
    paddingVertical: 15,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  continueBtnBigText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1,
  },
  buttonArrow: { position: 'absolute', right: 22 },
  thankYouArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 26,
  },
  thankYouCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  thankYouTitle: {
    fontSize: 26,
    fontFamily: 'Manrope_800ExtraBold',
    textAlign: 'center',
    marginBottom: 12,
  },
  thankYouSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: 'Manrope_500Medium',
    maxWidth: 300,
  },
  thankYouActions: { width: '100%', gap: 12 },
  actionPillPrimary: {
    width: '100%',
    minHeight: 54,
    paddingVertical: 16,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillPrimaryText: { color: '#FFFFFF', fontSize: 15, fontFamily: 'Manrope_800ExtraBold' },
  actionPillSecondary: {
    width: '100%',
    minHeight: 54,
    paddingVertical: 16,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  actionPillSecondaryText: { fontSize: 15, fontFamily: 'Manrope_700Bold' },
  modalCenter: {
    width: '100%',
    alignItems: 'center',
  },
  modalIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },
  modalPrimaryBtn: {
    width: '100%',
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalPrimaryBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: 'Manrope_700Bold' },
  modalDismissBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
  modalDismissText: { fontSize: 13, fontFamily: 'Manrope_600SemiBold' },
});