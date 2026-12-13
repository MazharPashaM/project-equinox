import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Animated,
  Easing,
  Pressable,
  AccessibilityInfo,
  useWindowDimensions,
} from 'react-native';
import { RADIUS, useTheme } from '../theme';

interface SpringModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: number;
  closeOnBackdropPress?: boolean;
}

export default function SpringModal({
  visible,
  onClose,
  children,
  maxWidth = 380,
  closeOnBackdropPress = true,
}: SpringModalProps) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const [rendered, setRendered] = useState(visible);
  const [reduceMotion, setReduceMotion] = useState(false);

  const anim = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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

  useEffect(() => {
    if (visible) {
      setRendered(true);
      if (reduceMotion) {
        anim.setValue(1);
        return;
      }
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        friction: 9.5,
        tension: 58,
        useNativeDriver: true,
      }).start();
    } else if (rendered) {
      if (reduceMotion) {
        anim.setValue(0);
        setRendered(false);
        return;
      }
      Animated.timing(anim, {
        toValue: 0,
        duration: 200,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [visible, rendered, reduceMotion, anim]);

  const backdropColor = isDark
    ? 'rgba(5, 11, 34, 0.72)'
    : 'rgba(7, 16, 57, 0.34)';

  const boxScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });

  const boxTranslateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      onRequestClose={() => onCloseRef.current()}
    >
      <Animated.View
        style={[
          styles.overlay,
          { backgroundColor: backdropColor, opacity: anim },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (closeOnBackdropPress) onCloseRef.current();
          }}
        />
        <Animated.View
          needsOffscreenAlphaCompositing
          style={[
            styles.box,
            CARD_SHADOW,
            {
              maxWidth: Math.min(maxWidth, width - 32),
              maxHeight: height * 0.86,
              padding: width < 360 ? 18 : 24,
              backgroundColor: COLORS.surfaceCard,
              borderColor: COLORS.border,
              opacity: anim,
              transform: [{ scale: boxScale }, { translateY: boxTranslateY }],
            },
          ]}
        >
          {children}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  box: {
    width: '100%',
    borderRadius: RADIUS.lg,
    padding: 24,
    borderWidth: 1,
  },
});