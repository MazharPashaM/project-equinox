import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { RADIUS, useTheme } from '../theme';
import SpringModal from './SpringModal';
import { trackTrialAction } from '../utils/trialTelemetry';

export const FIRST_TIME_GUIDE_KEY = 'equinox_first_time_guide_seen_v1';

interface GuideSlide {
  icon: any;
  accentType: 'blue' | 'amber';
  badge: string;
  title: string;
  description: string;
  tip: string;
}

const SLIDES: GuideSlide[] = [
  {
    icon: 'compass',
    accentType: 'blue',
    badge: '1 OF 4 · GETTING STARTED',
    title: 'What You Can Do in Equinox',
    description:
      'Log 4-step mood check-ins, save photo moments, explore mood trends, and use guided breathing exercises whenever you need a reset.',
    tip: 'Your personal reflections and journal notes stay stored locally on your device.',
  },
  {
    icon: 'trending-up',
    accentType: 'amber',
    badge: '2 OF 4 · SAMPLE TRENDS',
    title: 'Load Sample Data to See Trends',
    description:
      'Want to see how the Insights charts and pattern summaries look right away? Open Profile and tap "+ Load Advanced Sample Data".',
    tip: 'Try both the Early Warning preset and Rich Entries preset, then check Insights.',
  },
  {
    icon: 'sliders',
    accentType: 'blue',
    badge: '3 OF 4 · DATA CONTROLS',
    title: 'Manage or Delete a Day’s Entries',
    description:
      'From Profile, you can delete a specific day’s data entries without wiping everything, restart onboarding, or use "Erase all app data" for a full reset.',
    tip: 'Open Profile → Delete a Day’s Entries whenever you want to remove test entries for a single date.',
  },
  {
    icon: 'message-square',
    accentType: 'amber',
    badge: '4 OF 4 · TRIAL FEEDBACK',
    title: 'Please Share Your Feedback',
    description:
      'As you test Equinox, open Profile → Send Trial Feedback to rate your experience, pick a category or screen, and share bugs, UI notes, or ideas.',
    tip: 'Even a quick star rating and one-line note helps improve the next build.',
  },
];

interface FirstTimeGuideModalProps {
  visible: boolean;
  onClose: (completedAll?: boolean) => void;
  onGoToProfile?: () => void;
}

export default function FirstTimeGuideModal({
  visible,
  onClose,
  onGoToProfile,
}: FirstTimeGuideModalProps) {
  const { COLORS, isDark } = useTheme();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (visible) {
      setStep(0);
    }
  }, [visible]);

  const current = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  const markGuideSeen = async (completedAll: boolean) => {
    try {
      await AsyncStorage.setItem(FIRST_TIME_GUIDE_KEY, 'true');
    } catch (error) {
      console.warn('Failed to save guide status:', error);
    }
    trackTrialAction('first_time_guide_closed', {
      stepReached: step + 1,
      completedAll,
    });
    onClose(completedAll);
  };

  const handleNext = async () => {
    if (isLast) {
      await markGuideSeen(true);
    } else {
      setStep((prev) => prev + 1);
    }
  };

  const handleOpenProfileTip = async () => {
    await markGuideSeen(false);
    onGoToProfile?.();
  };

  const iconColor =
    current.accentType === 'amber' ? COLORS.accentAmber : COLORS.primaryAccent;
  const iconBg =
    current.accentType === 'amber' ? COLORS.amberSoft : COLORS.accentSoft;
  const iconBorder =
    current.accentType === 'amber'
      ? isDark
        ? COLORS.amberSoftBorder
        : 'transparent'
      : isDark
        ? COLORS.accentSoftBorder
        : 'transparent';

  return (
    <SpringModal visible={visible} onClose={() => markGuideSeen(false)}>
      <View style={styles.topRow}>
        <Text style={[styles.badgeText, { color: iconColor }]}>{current.badge}</Text>
        <TouchableOpacity
          onPress={() => markGuideSeen(false)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Skip app guide"
        >
          <Text style={[styles.skipText, { color: COLORS.textMuted }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.iconBox,
          { backgroundColor: iconBg, borderColor: iconBorder },
        ]}
      >
        <Feather name={current.icon} size={24} color={iconColor} />
      </View>

      <Text style={[styles.title, { color: COLORS.textPrimary }]}>
        {current.title}
      </Text>

      <Text style={[styles.description, { color: COLORS.textSecondary }]}>
        {current.description}
      </Text>

      <View
        style={[
          styles.tipBox,
          {
            backgroundColor: COLORS.surfaceElevated,
            borderColor: COLORS.border,
          },
        ]}
      >
        <Feather
          name="info"
          size={15}
          color={iconColor}
          style={{ marginTop: 2 }}
        />
        <Text style={[styles.tipText, { color: COLORS.textSecondary }]}>
          {current.tip}
        </Text>
      </View>

      {step >= 1 && onGoToProfile && (
        <TouchableOpacity
          onPress={handleOpenProfileTip}
          style={styles.profileLinkBtn}
          accessibilityRole="button"
        >
          <Text style={[styles.profileLinkText, { color: COLORS.primaryAccent }]}>
            Open Profile now →
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.dotsRow}>
        {SLIDES.map((_, idx) => {
          const active = idx === step;
          return (
            <TouchableOpacity
              key={idx}
              onPress={() => setStep(idx)}
              accessibilityRole="button"
              accessibilityLabel={`Go to guide step ${idx + 1}`}
              style={[
                styles.dot,
                {
                  width: active ? 20 : 7,
                  backgroundColor: active ? COLORS.accentElectricBlue : COLORS.border,
                },
              ]}
            />
          );
        })}
      </View>

      <View style={styles.actionsRow}>
        {step > 0 ? (
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: COLORS.border }]}
            onPress={() => setStep((prev) => prev - 1)}
          >
            <Text style={[styles.secondaryBtnText, { color: COLORS.textPrimary }]}>
              Back
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: COLORS.accentElectricBlue }]}
          onPress={handleNext}
        >
          <Text style={styles.primaryBtnText}>
            {isLast ? 'Got It' : 'Next'}
          </Text>
        </TouchableOpacity>
      </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 10.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1,
  },
  skipText: {
    fontSize: 13,
    fontFamily: 'Manrope_600SemiBold',
  },
  iconBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 21,
    marginBottom: 14,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 10,
  },
  tipText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 18,
  },
  profileLinkBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    marginBottom: 8,
  },
  profileLinkText: {
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    marginBottom: 18,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
  },
  primaryBtn: {
    flex: 1.4,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
  },
});