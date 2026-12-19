import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Modal,
  Pressable,
  Image,
  TextInput,
  LayoutChangeEvent,
  AccessibilityInfo,
  useWindowDimensions,
  Platform,
} from 'react-native';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
  SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { loadActiveCheckins, saveActiveCheckins } from '../utils/demoData';
import {
  generateStableRecordId,
  persistPhotoToAppStorage,
} from '../utils/photoStorage';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SHADOWS, useTheme } from '../theme';
import { useTour, useTourTarget } from '../context/TourContext';

const PADDING_HORIZONTAL = 18;
const FAB_SIZE = 58;
const GAP = 14;
const PILL_HEIGHT = 68;

export let globalNavDirection = 'right';

interface TabButtonProps {
  routeKey: string;
  routeName: string;
  index: number;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  isFocused: boolean;
  activeIndex: SharedValue<number>;
  activeTint: string;
  inactiveTint: string;
  onPress: () => void;
}

const TabButton: React.FC<TabButtonProps> = ({
  routeName,
  index,
  icon,
  label,
  isFocused,
  activeIndex,
  activeTint,
  inactiveTint,
  onPress,
}) => {
  const targetRef = useTourTarget(`tab-${routeName}`);
  const animatedContentStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      activeIndex.value,
      [index - 1, index, index + 1],
      [0.96, 1.16, 0.96],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ scale }],
    };
  });

  return (
    <View ref={targetRef} collapsable={false} style={styles.tabItem}>
      <TouchableOpacity
        onPress={onPress}
        style={styles.tabTouch}
        activeOpacity={0.8}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={label + ' tab'}
      >
        <Reanimated.View style={[styles.tabContent, animatedContentStyle]}>
          <Feather
            name={icon}
            size={19}
            color={isFocused ? activeTint : inactiveTint}
            style={styles.tabIcon}
          />
          <Text
            style={[
              styles.tabLabel,
              {
                color: isFocused ? activeTint : inactiveTint,
                fontFamily: isFocused ? 'Manrope_800ExtraBold' : 'Manrope_600SemiBold',
              },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {label}
          </Text>
        </Reanimated.View>
      </TouchableOpacity>
    </View>
  );
};

export default function CustomTabBar({ state, navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { isStepActive, completeTourStep } = useTour();
  const fabTargetRef = useTourTarget('tab-fab');

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoDesc, setPhotoDesc] = useState('');
  const [pillWidth, setPillWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  // UI-thread Reanimated values for silky 60/120fps tab indicator
  const activeIndex = useSharedValue(state.index);
  const fromIndex = useSharedValue(state.index);
  const toIndex = useSharedValue(state.index);
  const tabWidthSV = useSharedValue(0);
  const indicatorOpacitySV = useSharedValue(1);

  // FAB & Quick-Log Menu animation
  const fabAnim = useRef(new Animated.Value(0)).current;

  const routeCount = Math.max(state.routes.length, 1);
  const tabWidth = pillWidth > 0 ? pillWidth / routeCount : 0;

  useEffect(() => {
    tabWidthSV.value = tabWidth;
  }, [tabWidth, tabWidthSV]);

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
    fromIndex.value = activeIndex.value;
    toIndex.value = state.index;

    if (reduceMotion) {
      activeIndex.value = state.index;
      return;
    }

    activeIndex.value = withSpring(state.index, {
      damping: 18,
      stiffness: 210,
      mass: 0.72,
    });
  }, [state.index, reduceMotion, activeIndex, fromIndex, toIndex]);

  useEffect(() => {
    if (reduceMotion) {
      indicatorOpacitySV.value = isMenuOpen ? 0 : 1;
      return;
    }
    indicatorOpacitySV.value = withTiming(isMenuOpen ? 0 : 1, { duration: 150 });
  }, [isMenuOpen, reduceMotion, indicatorOpacitySV]);

  const handlePillLayout = (e: LayoutChangeEvent) => {
    const measuredWidth = e.nativeEvent.layout.width;
    if (measuredWidth > 0 && measuredWidth !== pillWidth) {
      setPillWidth(measuredWidth);
    }
  };

  // Smooth UI-thread translation + single continuous squeeze/squash morph arc
  const slidingContainerStyle = useAnimatedStyle(() => {
    return {
      opacity: indicatorOpacitySV.value,
      transform: [{ translateX: activeIndex.value * tabWidthSV.value }],
    };
  });

  const indicatorMorphStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return {
        transform: [{ scaleX: 1.15 }, { scaleY: 1.15 }],
      };
    }

    const travel = Math.abs(toIndex.value - fromIndex.value);
    const progress =
      travel > 0.001
        ? Math.min(Math.max(Math.abs(activeIndex.value - fromIndex.value) / travel, 0), 1)
        : 1;

    // 0 at start, 1 at exact midpoint of the glide, 0 on arrival
    const morph = Math.sin(progress * Math.PI);
    const scaleX = 1.15 + morph * 0.42;
    const scaleY = 1.15 - morph * 0.22;

    return {
      transform: [{ scaleX }, { scaleY }],
    };
  });

  const toggleMenu = () => {
    if (isMenuOpen) {
      closeMenu();
    } else {
      setModalVisible(true);
      setIsMenuOpen(true);
      if (reduceMotion) {
        fabAnim.setValue(1);
      } else {
        fabAnim.stopAnimation();
        Animated.spring(fabAnim, {
          toValue: 1,
          useNativeDriver: true,
          friction: 7,
          tension: 70,
        }).start();
      }
    }
  };

  const closeMenu = (callback?: () => void) => {
    setIsMenuOpen(false);
    if (callback) callback();
    if (reduceMotion) {
      fabAnim.setValue(0);
      setModalVisible(false);
    } else {
      fabAnim.stopAnimation();
      Animated.spring(fabAnim, {
        toValue: 0,
        useNativeDriver: true,
        friction: 8,
        tension: 70,
      }).start(({ finished }) => {
        if (finished) setModalVisible(false);
      });
    }
  };

  const handleAddPhoto = async () => {
    closeMenu();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const savePhotoLog = async () => {
    if (!photoUri) return;
    try {
      const persistentUri = await persistPhotoToAppStorage(photoUri);
      const newRecord = {
        id: generateStableRecordId('photo'),
        type: 'photo',
        date: new Date().toISOString(),
        imageUri: persistentUri,
        note: photoDesc.trim(),
      };
      const checkinsArray = await loadActiveCheckins();
      checkinsArray.push(newRecord);
      await saveActiveCheckins(checkinsArray);
      setPhotoUri(null);
      setPhotoDesc('');
      navigation.navigate('Trend');
    } catch (error) {
      console.error('Failed to save photo log:', error);
    }
  };

  const pillOpacity = fabAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const pillScale = fabAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] });
  const fabRotate = fabAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] });
  const menuScale = fabAnim.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1] });
  const menuTranslateY = fabAnim.interpolate({ inputRange: [0, 1], outputRange: [80, 0] });
  const menuTranslateX = fabAnim.interpolate({ inputRange: [0, 1], outputRange: [44, 0] });
  const backdropOpacity = fabAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const row1Opacity = fabAnim.interpolate({ inputRange: [0.15, 0.85], outputRange: [0, 1], extrapolate: 'clamp' });
  const row1TranslateY = fabAnim.interpolate({ inputRange: [0.15, 0.85], outputRange: [8, 0], extrapolate: 'clamp' });
  const row2Opacity = fabAnim.interpolate({ inputRange: [0.3, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const row2TranslateY = fabAnim.interpolate({ inputRange: [0.3, 1], outputRange: [8, 0], extrapolate: 'clamp' });

  const bottomOffset = Math.max(insets.bottom, 12) + 8;

  const getTabMeta = (routeName: string): { icon: keyof typeof Feather.glyphMap; label: string } => {
    switch (routeName) {
      case 'Home':
        return { icon: 'home', label: 'Home' };
      case 'QuoteViewer':
        return { icon: 'message-circle', label: 'Quotes' };
      case 'Trend':
        return { icon: 'trending-up', label: 'Trend' };
      case 'Profile':
      default:
        return { icon: 'layers', label: 'Profile' };
    }
  };

  return (
    <View style={[styles.container, { bottom: bottomOffset }]} pointerEvents="box-none">
      {/* Subtle bottom gradient fade behind the floating tab bar */}
      <LinearGradient
        colors={['transparent', COLORS.backgroundGradient[1]]}
        style={{
          position: 'absolute',
          left: -PADDING_HORIZONTAL,
          right: -PADDING_HORIZONTAL,
          bottom: -bottomOffset,
          height: bottomOffset + PILL_HEIGHT + 28,
        }}
        pointerEvents="none"
      />

      {/* Quick Action Menu Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="none"
        onRequestClose={() => closeMenu()}
      >
        <View style={styles.modalRoot}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: backdropOpacity,
                backgroundColor: isDark
                  ? 'rgba(5, 11, 36, 0.72)'
                  : 'rgba(7, 16, 57, 0.36)',
              },
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => closeMenu()}
              accessibilityRole="button"
              accessibilityLabel="Close quick actions menu"
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.actionMenuContainer,
              {
                width: Math.min(264, width - 36),
                marginBottom: bottomOffset + PILL_HEIGHT + 14,
                opacity: fabAnim,
                transform: [
                  { translateY: menuTranslateY },
                  { translateX: menuTranslateX },
                  { scale: menuScale },
                ],
              },
            ]}
          >
            <View
              style={[
                styles.actionMenuCard,
                CARD_SHADOW,
                {
                  backgroundColor: COLORS.surfaceCard,
                  borderColor: COLORS.border,
                },
              ]}
            >
              <Text
                style={[styles.actionMenuHeader, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.2}
              >
                QUICK LOG
              </Text>

              <Animated.View
                style={{
                  opacity: row1Opacity,
                  transform: [{ translateY: row1TranslateY }],
                }}
              >
                <TouchableOpacity
                  style={[
                    styles.actionMenuRow,
                    {
                      backgroundColor: COLORS.accentSoft,
                      borderColor: COLORS.accentSoftBorder,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={() => closeMenu(() => navigation.navigate('CheckIn'))}
                  accessibilityRole="button"
                  accessibilityLabel="Log Mood Check-in"
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      {
                        backgroundColor: isDark ? 'rgba(25, 207, 240, 0.16)' : '#FFFFFF',
                      },
                    ]}
                  >
                    <Feather name="smile" size={18} color={COLORS.primaryAccent} />
                  </View>
                  <View style={styles.actionTextCol}>
                    <Text
                      style={[styles.actionTitle, { color: COLORS.textPrimary }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      Mood Check-in
                    </Text>
                    <Text
                      style={[styles.actionSubtitle, { color: COLORS.textSecondary }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      Record feelings & triggers
                    </Text>
                  </View>
                </TouchableOpacity>
              </Animated.View>

              <Animated.View
                style={{
                  opacity: row2Opacity,
                  transform: [{ translateY: row2TranslateY }],
                }}
              >
                <TouchableOpacity
                  style={[
                    styles.actionMenuRow,
                    {
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: COLORS.border,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={handleAddPhoto}
                  accessibilityRole="button"
                  accessibilityLabel="Add Photo Memory"
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      {
                        backgroundColor: isDark ? COLORS.amberSoft : '#FFFFFF',
                      },
                    ]}
                  >
                    <Feather name="image" size={18} color={COLORS.accentAmber} />
                  </View>
                  <View style={styles.actionTextCol}>
                    <Text
                      style={[styles.actionTitle, { color: COLORS.textPrimary }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      Photo Memory
                    </Text>
                    <Text
                      style={[styles.actionSubtitle, { color: COLORS.textSecondary }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      Attach an image to timeline
                    </Text>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            </View>
          </Animated.View>

          {/* Crisp interactive close FAB aligned at + button position */}
          <TouchableOpacity
            onPress={() => {
              triggerImpactHaptic('light');
              closeMenu();
            }}
            activeOpacity={0.88}
            style={[
              styles.fabShadow,
              {
                position: 'absolute',
                right: PADDING_HORIZONTAL,
                bottom:
                  (Platform.OS === 'android'
                    ? bottomOffset - insets.bottom
                    : bottomOffset) +
                  (PILL_HEIGHT - FAB_SIZE) / 2,
                shadowColor: COLORS.cardShadowColor,
                shadowOpacity: 0.22,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Close quick log menu"
          >
            <LinearGradient
              colors={[COLORS.surfaceCard, COLORS.surfaceElevated] as const}
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={[styles.fabButton, { borderColor: COLORS.border }]}
            >
              <Animated.View style={{ transform: [{ rotate: fabRotate }] }}>
                <Feather name="plus" size={26} color={COLORS.textPrimary} />
              </Animated.View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Photo Logging Modal */}
      <Modal
        visible={!!photoUri}
        transparent
        animationType="slide"
        onRequestClose={() => setPhotoUri(null)}
      >
        <View
          style={[
            styles.photoModalOverlay,
            {
              backgroundColor: isDark
                ? 'rgba(7, 16, 57, 0.92)'
                : 'rgba(247, 250, 255, 0.94)',
            },
          ]}
        >
          <View
            style={[
              styles.photoFormBox,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
          >
            <Image source={{ uri: photoUri || '' }} style={styles.previewImage} />
            <TextInput
              style={[
                styles.photoInput,
                {
                  backgroundColor: COLORS.surfaceElevated,
                  color: COLORS.textPrimary,
                  borderColor: COLORS.border,
                },
              ]}
              placeholder="Write a brief note about this moment..."
              placeholderTextColor={COLORS.textMuted}
              value={photoDesc}
              onChangeText={setPhotoDesc}
              multiline
              autoFocus
            />
            <View style={styles.photoActions}>
              <TouchableOpacity
                onPress={() => setPhotoUri(null)}
                style={styles.cancelBtn}
                accessibilityRole="button"
                accessibilityLabel="Cancel photo log"
              >
                <Text style={[styles.cancelText, { color: COLORS.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: COLORS.accentElectricBlue }]}
                onPress={savePhotoLog}
                accessibilityRole="button"
                accessibilityLabel="Save photo memory"
              >
                <Text style={styles.saveBtnText}>Save Memory</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Main Bottom Bar Row */}
      <View style={styles.navRow} accessibilityRole="tablist">
        <Animated.View
          onLayout={handlePillLayout}
          style={[
            styles.pillContainer,
            CARD_SHADOW,
            {
              backgroundColor: COLORS.tabBarBg,
              borderColor: COLORS.tabBarBorder,
              opacity: pillOpacity,
              transform: [{ scale: pillScale }],
              ...(isMenuOpen ? { elevation: 0, shadowOpacity: 0 } : {}),
            },
          ]}
        >
          {tabWidth > 0 && (
            <Reanimated.View
              pointerEvents="none"
              style={[
                styles.slidingIndicator,
                { width: tabWidth },
                slidingContainerStyle,
              ]}
            >
              <Reanimated.View
                style={[
                  styles.indicatorInner,
                  isDark ? SHADOWS.glowAmber : styles.indicatorShadowLight,
                  {
                    backgroundColor: COLORS.tabActiveBg,
                    borderColor: COLORS.tabActiveBorder,
                    ...(isMenuOpen ? { elevation: 0, shadowOpacity: 0 } : {}),
                  },
                  indicatorMorphStyle,
                ]}
              />
            </Reanimated.View>
          )}

          {state.routes.map((route: any, index: number) => {
            const isFocused = state.index === index;
            const { icon, label } = getTabMeta(route.name);

            const onPress = () => {
              triggerSelectionHaptic();
              globalNavDirection = index > state.index ? 'right' : 'left';
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
              if (route.name === 'QuoteViewer' && isStepActive('tab_quotes')) {
                completeTourStep('tab_quotes');
              } else if (route.name === 'Trend' && isStepActive('tab_trend')) {
                completeTourStep('tab_trend');
              } else if (route.name === 'Trend' && isStepActive('whats_new_trend_tab')) {
                completeTourStep('whats_new_trend_tab');
              } else if (route.name === 'Profile' && isStepActive('tab_profile')) {
                completeTourStep('tab_profile');
              } else if (route.name === 'Profile' && isStepActive('whats_new_profile_tab')) {
                completeTourStep('whats_new_profile_tab');
              } else if (route.name === 'Home' && isStepActive('whats_new_home_tab')) {
                completeTourStep('whats_new_home_tab');
              }
            };

            return (
              <TabButton
                key={route.key}
                routeKey={route.key}
                routeName={route.name}
                index={index}
                icon={icon}
                label={label}
                isFocused={isFocused}
                activeIndex={activeIndex}
                activeTint={COLORS.tabActiveTint}
                inactiveTint={COLORS.tabInactiveTint}
                onPress={onPress}
              />
            );
          })}
        </Animated.View>

        <View ref={fabTargetRef} collapsable={false}>
          <TouchableOpacity
            onPress={() => {
              triggerImpactHaptic('light');
              if (isStepActive('tab_fab')) {
                completeTourStep('tab_fab');
                return;
              }
              toggleMenu();
            }}
            activeOpacity={0.88}
            style={[
              styles.fabShadow,
              {
                opacity: modalVisible ? 0 : 1,
                shadowColor: isMenuOpen ? COLORS.cardShadowColor : COLORS.fabShadowColor,
                shadowOpacity: isMenuOpen ? 0.16 : isDark ? 0.34 : 0.36,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isMenuOpen ? 'Close quick log menu' : 'Open quick log menu'}
            accessibilityState={{ expanded: isMenuOpen }}
          >
            <LinearGradient
              colors={
                isMenuOpen
                  ? ([COLORS.surfaceCard, COLORS.surfaceElevated] as const)
                  : COLORS.fabGradient
              }
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={[
                styles.fabButton,
                {
                  borderColor: isMenuOpen ? COLORS.border : 'rgba(255, 255, 255, 0.32)',
                },
              ]}
            >
              <Animated.View style={{ transform: [{ rotate: fabRotate }] }}>
                <Feather
                  name="plus"
                  size={26}
                  color={isMenuOpen ? COLORS.textPrimary : COLORS.fabIconColor}
                />
              </Animated.View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: PADDING_HORIZONTAL,
    right: PADDING_HORIZONTAL,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
  },
  pillContainer: {
    flex: 1,
    height: PILL_HEIGHT,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  slidingIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  indicatorInner: {
    width: '72%',
    height: '72%',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  indicatorShadowLight: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 2,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    minHeight: 48,
    zIndex: 2,
  },
  tabTouch: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    marginBottom: 3,
  },
  tabLabel: {
    fontSize: 9,
    letterSpacing: 0.2,
  },
  fabShadow: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 9,
  },
  fabButton: {
    flex: 1,
    borderRadius: FAB_SIZE / 2,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingHorizontal: PADDING_HORIZONTAL,
  },
  actionMenuContainer: {
    width: 248,
  },
  actionMenuCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  actionMenuHeader: {
    fontSize: 10,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.2,
    paddingHorizontal: 4,
    marginBottom: 2,
  },
  actionMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    minHeight: 56,
    gap: 12,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: { flex: 1 },
  actionTitle: {
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 1,
  },
  actionSubtitle: {
    fontSize: 11,
    fontFamily: 'Manrope_500Medium',
  },
  photoModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  photoFormBox: {
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
  },
  previewImage: {
    width: '100%',
    height: 260,
    borderRadius: RADIUS.md,
    marginBottom: 14,
  },
  photoInput: {
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    height: 96,
    textAlignVertical: 'top',
    fontFamily: 'Manrope_500Medium',
    marginBottom: 18,
  },
  photoActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
  },
  saveBtn: {
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: RADIUS.pill,
    minHeight: 44,
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 14,
  },
});