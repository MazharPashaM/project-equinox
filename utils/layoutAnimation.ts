import { LayoutAnimation, Platform, UIManager } from 'react-native';

let layoutAnimEnabled = false;

export function ensureLayoutAnimationEnabled() {
  if (
    !layoutAnimEnabled &&
    Platform.OS === 'android' &&
    UIManager.setLayoutAnimationEnabledExperimental
  ) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
    layoutAnimEnabled = true;
  }
}

/**
 * Triggers a smooth, non-bouncy layout morph for card expansions/collapses
 * and filter state changes. No-op when reduced motion is enabled.
 */
export function configureSmoothLayout(reduceMotion = false, durationMs = 240) {
  if (reduceMotion) return;
  ensureLayoutAnimationEnabled();
  LayoutAnimation.configureNext({
    duration: durationMs,
    create: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
    update: {
      type: LayoutAnimation.Types.easeInEaseOut,
    },
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  });
}
