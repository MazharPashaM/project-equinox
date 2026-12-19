import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Animated,
  Image,
  useWindowDimensions,
  AccessibilityInfo,
  Pressable,
  Share,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { captureRef } from 'react-native-view-shot';
import { RADIUS, SHADOWS, useTheme } from '../theme';
import { QuoteViewerSkeleton } from '../components/Skeleton';
import { globalNavDirection } from '../components/CustomTabBar';
import { useTour, useTourTarget } from '../context/TourContext';

const DAILY_QUOTES_READ_KEY = 'equinox_daily_quotes_read';

const toUnicodeBold = (text: string): string =>
  Array.from(text)
    .map((char) => {
      const code = char.codePointAt(0);
      if (code === undefined) return char;
      if (code >= 0x41 && code <= 0x5a) return String.fromCodePoint(code + 0x1d3bf);
      if (code >= 0x61 && code <= 0x7a) return String.fromCodePoint(code + 0x1d3b9);
      if (code >= 0x30 && code <= 0x39) return String.fromCodePoint(code + 0x1d79e);
      return char;
    })
    .join('');

const formatShareMessage = (quote: string, author: string): string =>
  `${toUnicodeBold(quote)}\n~ ${author}\n\nShared from Equinox app`;

const getLocalDateKey = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
};

const FALLBACK_QUOTES = [
  {
    id: 'fb-1',
    quote: 'Peace comes from within. Do not seek it without.',
    author: 'Buddha',
    image: 'https://picsum.photos/seed/buddha/800/1200',
  },
  {
    id: 'fb-2',
    quote: 'Every moment is a fresh beginning.',
    author: 'T.S. Eliot',
    image: 'https://picsum.photos/seed/tseliot/800/1200',
  },
  {
    id: 'fb-3',
    quote: 'Act as if what you do makes a difference. It does.',
    author: 'William James',
    image: 'https://picsum.photos/seed/james/800/1200',
  },
];

export default function QuoteViewerScreen() {
  const { COLORS, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { isTourActive, isStepActive, completeTourStep } = useTour();
  const shareTargetRef = useTourTarget('quote-share-btn');

  const [quotes, setQuotes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [listHeight, setListHeight] = useState(height);
  const [dailyReadCount, setDailyReadCount] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [activeQuoteIndex, setActiveQuoteIndex] = useState(0);
  const [shareMenuVisible, setShareMenuVisible] = useState(false);
  const [isCapturingCard, setIsCapturingCard] = useState(false);

  const flatListRef = useRef<FlatList>(null);
  const shareCardRef = useRef<React.ComponentRef<typeof View>>(null);
  const quotesCountRef = useRef(0);
  const seenQuoteIdsRef = useRef<Set<string>>(new Set());
  const currentDayKeyRef = useRef<string>(getLocalDateKey());

  const screenSlide = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const quoteMarkScale = useRef(new Animated.Value(1)).current;
  const textTranslate = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(1)).current;

  const pillTranslateY = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const pillOpacity = useRef(new Animated.Value(1)).current;
  const shareBtnScale = useRef(new Animated.Value(1)).current;
  const menuAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    quotesCountRef.current = quotes.length;
  }, [quotes.length]);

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

  const loadDailyCounter = useCallback(async (todayKey: string) => {
    try {
      currentDayKeyRef.current = todayKey;
      const stored = await AsyncStorage.getItem(DAILY_QUOTES_READ_KEY);

      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.date === todayKey) {
          const savedIds: string[] = Array.isArray(parsed.seenIds) ? parsed.seenIds : [];
          seenQuoteIdsRef.current = new Set(savedIds);
          setDailyReadCount(parsed.count ?? savedIds.length);
          return;
        }
      }

      seenQuoteIdsRef.current = new Set();
      setDailyReadCount(0);
      await AsyncStorage.setItem(
        DAILY_QUOTES_READ_KEY,
        JSON.stringify({ date: todayKey, count: 0, seenIds: [] })
      );
    } catch (e) {
      console.error('Error loading daily quote counter:', e);
    }
  }, []);

  const fetchDailyQuotes = useCallback(async (todayKey: string) => {
    try {
      const cachedData = await AsyncStorage.getItem('equinox_daily_quotes');

      if (cachedData) {
        const parsedCache = JSON.parse(cachedData);
        if (parsedCache.date === todayKey && parsedCache.data.length > 0) {
          setQuotes(parsedCache.data);
          setIsLoading(false);
          return;
        }
      }

      const response = await fetch('https://zenquotes.io/api/quotes');
      const data = await response.json();

      if (data && Array.isArray(data) && data.length > 0) {
        const mappedQuotes = data.map((item: any, index: number) => ({
          id: todayKey + '-' + index,
          quote: item.q,
          author: item.a,
          image: 'https://picsum.photos/seed/' + todayKey + index + '/800/1200',
        }));

        setQuotes(mappedQuotes);
        await AsyncStorage.setItem(
          'equinox_daily_quotes',
          JSON.stringify({ date: todayKey, data: mappedQuotes })
        );
      } else {
        setQuotes(FALLBACK_QUOTES);
      }
    } catch (error) {
      console.warn('Failed to fetch web quotes, using offline fallback.', error);
      setQuotes(FALLBACK_QUOTES);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const todayKey = getLocalDateKey();
      loadDailyCounter(todayKey).then(() => fetchDailyQuotes(todayKey));

      if (flatListRef.current && quotesCountRef.current > 0) {
        flatListRef.current.scrollToOffset({ offset: 0, animated: false });
      }
      setActiveQuoteIndex(0);
      setShareMenuVisible(false);
      menuAnim.setValue(0);

      if (reduceMotion || isTourActive) {
        screenSlide.setValue(0);
        screenOpacity.setValue(1);
        quoteMarkScale.setValue(1);
        textTranslate.setValue(0);
        textOpacity.setValue(1);
        pillTranslateY.setValue(0);
        pillScale.setValue(1);
        pillOpacity.setValue(1);
        return;
      }

      const startX = globalNavDirection === 'right' ? width * 0.08 : -width * 0.08;
      screenSlide.setValue(startX);
      screenOpacity.setValue(0);
      quoteMarkScale.setValue(0);
      textTranslate.setValue(16);
      textOpacity.setValue(0);
      pillTranslateY.setValue(34);
      pillScale.setValue(0.78);
      pillOpacity.setValue(0);

      Animated.parallel([
        Animated.spring(screenSlide, {
          toValue: 0,
          friction: 9,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.timing(screenOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.stagger(110, [
          Animated.spring(quoteMarkScale, { toValue: 1, friction: 6, useNativeDriver: true }),
          Animated.parallel([
            Animated.timing(textOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
            Animated.spring(textTranslate, { toValue: 0, friction: 7, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(pillOpacity, { toValue: 1, duration: 240, useNativeDriver: true }),
            Animated.spring(pillTranslateY, {
              toValue: 0,
              friction: 5.5,
              tension: 68,
              useNativeDriver: true,
            }),
            Animated.spring(pillScale, {
              toValue: 1,
              friction: 5,
              tension: 70,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]).start();
    }, [
      loadDailyCounter,
      fetchDailyQuotes,
      reduceMotion,
      isTourActive,
      width,
      screenSlide,
      screenOpacity,
      quoteMarkScale,
      textTranslate,
      textOpacity,
      pillTranslateY,
      pillScale,
      pillOpacity,
      menuAnim,
    ])
  );

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const todayKey = getLocalDateKey();

      if (currentDayKeyRef.current !== todayKey) {
        currentDayKeyRef.current = todayKey;
        seenQuoteIdsRef.current = new Set();
        setDailyReadCount(0);
      }

      const currentId = viewableItems[0].item.id;
      if (typeof viewableItems[0].index === 'number') {
        setActiveQuoteIndex(viewableItems[0].index);
      }

      if (!seenQuoteIdsRef.current.has(currentId)) {
        seenQuoteIdsRef.current.add(currentId);
        const updatedSeenIds = Array.from(seenQuoteIdsRef.current);
        const newCount = updatedSeenIds.length;

        setDailyReadCount(newCount);
        AsyncStorage.setItem(
          DAILY_QUOTES_READ_KEY,
          JSON.stringify({ date: todayKey, count: newCount, seenIds: updatedSeenIds })
        ).catch((e) => console.error(e));
      }
    }
  }).current;

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;

  const topOverlayPadding = Math.max(insets.top + 16, 36);
  const shareButtonTop = topOverlayPadding + 4;
  const pillBottomOffset = Math.max(insets.bottom, 12) + 88;
  const activeQuote = quotes[activeQuoteIndex] ?? quotes[0];

  const openShareMenu = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setShareMenuVisible(true);
    if (reduceMotion) {
      menuAnim.setValue(1);
      return;
    }
    menuAnim.setValue(0);
    Animated.spring(menuAnim, {
      toValue: 1,
      friction: 8.5,
      tension: 85,
      useNativeDriver: true,
    }).start();
  };

  const closeShareMenu = (onClosed?: () => void) => {
    if (!shareMenuVisible) {
      onClosed?.();
      return;
    }
    if (reduceMotion) {
      menuAnim.setValue(0);
      setShareMenuVisible(false);
      onClosed?.();
      return;
    }
    Animated.timing(menuAnim, {
      toValue: 0,
      duration: 160,
      useNativeDriver: true,
    }).start(() => {
      setShareMenuVisible(false);
      onClosed?.();
    });
  };

  const handleSharePressIn = () => {
    if (reduceMotion) return;
    Animated.spring(shareBtnScale, {
      toValue: 0.92,
      friction: 8,
      tension: 120,
      useNativeDriver: true,
    }).start();
  };

  const handleSharePressOut = () => {
    if (reduceMotion) return;
    Animated.spring(shareBtnScale, {
      toValue: 1,
      friction: 7,
      tension: 90,
      useNativeDriver: true,
    }).start();
  };

  const handleShareText = () => {
    if (!activeQuote) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const message = formatShareMessage(activeQuote.quote, activeQuote.author);
    closeShareMenu(() => {
      Share.share({ message }).catch((err) => {
        console.warn('Share text failed:', err);
      });
    });
  };

  const handleShareCard = async () => {
    if (!activeQuote || !shareCardRef.current || isCapturingCard) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsCapturingCard(true);
    try {
      const message = formatShareMessage(activeQuote.quote, activeQuote.author);
      try {
        await Clipboard.setStringAsync(message);
      } catch (clipErr) {
        console.warn('Clipboard copy failed:', clipErr);
      }

      const uri = await captureRef(shareCardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });

      const sharingAvailable = await Sharing.isAvailableAsync();
      closeShareMenu(async () => {
        try {
          if (sharingAvailable) {
            await Sharing.shareAsync(uri, {
              mimeType: 'image/png',
              dialogTitle: 'Share Quote Card',
            });
          } else {
            await Share.share({ message });
          }
        } catch (shareErr) {
          console.warn('Share card failed:', shareErr);
        }
      });
    } catch (error) {
      console.warn('Capture quote card failed:', error);
      Alert.alert('Share Unavailable', 'Could not create the quote image right now.');
    } finally {
      setIsCapturingCard(false);
    }
  };

  const renderQuote = ({ item }: { item: any }) => (
    <View
      style={{ width, height: listHeight }}
      accessible
      accessibilityLabel={'Quote: ' + item.quote + ', by ' + item.author}
    >
      <Image source={{ uri: item.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />

      <View
        style={[
          styles.overlay,
          {
            paddingTop: topOverlayPadding,
            paddingBottom: pillBottomOffset + 56,
            backgroundColor: isDark
              ? 'rgba(7, 16, 57, 0.52)'
              : 'rgba(244, 248, 255, 0.78)',
          },
        ]}
      >
        <View style={styles.topRow}>
          <Text
            style={[
              styles.creditText,
              { color: isDark ? 'rgba(255, 255, 255, 0.65)' : COLORS.textSecondary },
            ]}
            maxFontSizeMultiplier={1.2}
          >
            Photography via Picsum
          </Text>
        </View>

        <View style={styles.centerContent}>
          <View style={styles.quoteBlockWrapper}>
            <Animated.View
              style={[styles.quoteMarkContainer, { transform: [{ scale: quoteMarkScale }] }]}
            >
              <Text style={[styles.quoteMark, { color: COLORS.accentAmber }]}>“</Text>
            </Animated.View>

            <Animated.View
              style={{ opacity: textOpacity, transform: [{ translateY: textTranslate }] }}
            >
              <Text
                style={[styles.quoteText, { color: isDark ? '#FFFFFF' : COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.3}
              >
                {item.quote}
              </Text>
              <Text
                style={[styles.authorText, { color: COLORS.primaryAccent }]}
                maxFontSizeMultiplier={1.2}
              >
                — {item.author.toUpperCase()} —
              </Text>
            </Animated.View>
          </View>
        </View>
      </View>
    </View>
  );

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: COLORS.backgroundPrimary,
          opacity: screenOpacity,
          transform: [{ translateX: screenSlide }],
        },
      ]}
    >
      {isLoading ? (
        <QuoteViewerSkeleton topPadding={Math.max(insets.top + 16, 48)} />
      ) : (
        <>
          <FlatList
            ref={flatListRef}
            data={quotes}
            keyExtractor={(item) => item.id}
            renderItem={renderQuote}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            bounces={false}
            removeClippedSubviews={false}
            initialNumToRender={4}
            windowSize={7}
            onLayout={(e) => setListHeight(e.nativeEvent.layout.height)}
            getItemLayout={(_, index) => ({
              length: listHeight,
              offset: listHeight * index,
              index,
            })}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
          />

          <LinearGradient
            colors={['transparent', COLORS.backgroundPrimary]}
            style={styles.bottomGradientMask}
            pointerEvents="none"
          />

          <Animated.View
            pointerEvents="none"
            accessibilityRole="text"
            accessibilityLabel={'Quotes read today: ' + dailyReadCount}
            style={[
              styles.floatingPillShadow,
              {
                bottom: pillBottomOffset,
                shadowColor: isDark ? '#000000' : COLORS.cardShadowColor,
                shadowOpacity: isDark ? 0.35 : 0.14,
                opacity: pillOpacity,
                transform: [{ translateY: pillTranslateY }, { scale: pillScale }],
              },
            ]}
          >
            <BlurView
              intensity={isDark ? 38 : 60}
              tint={isDark ? 'dark' : 'light'}
              style={[
                styles.floatingPillBlur,
                {
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.22)'
                    : 'rgba(255, 255, 255, 0.85)',
                },
              ]}
            >
              <LinearGradient
                colors={
                  isDark
                    ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.04)']
                    : ['rgba(255, 255, 255, 0.85)', 'rgba(238, 244, 255, 0.58)']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.floatingPillGlassContent}
              >
                <View
                  style={[
                    styles.pillIconBadge,
                    { backgroundColor: COLORS.amberSoft },
                  ]}
                >
                  <Feather name="book-open" size={13} color={COLORS.accentAmber} />
                </View>

                <Text
                  style={[
                    styles.pillLabel,
                    { color: isDark ? 'rgba(255, 255, 255, 0.85)' : COLORS.textSecondary },
                  ]}
                  maxFontSizeMultiplier={1.15}
                >
                  Quotes Today
                </Text>

                <View
                  style={[
                    styles.pillDivider,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255, 255, 255, 0.22)'
                        : 'rgba(8, 126, 245, 0.16)',
                    },
                  ]}
                />

                <Text
                  style={[
                    styles.pillCount,
                    { color: COLORS.accentAmber },
                  ]}
                  maxFontSizeMultiplier={1.15}
                >
                  {dailyReadCount}
                </Text>
              </LinearGradient>
            </BlurView>
          </Animated.View>

          {activeQuote && (
            <Animated.View
              style={[
                styles.shareButtonWrapper,
                {
                  top: shareButtonTop,
                  shadowColor: isDark ? '#000000' : COLORS.cardShadowColor,
                  shadowOpacity: isDark ? 0.35 : 0.14,
                  opacity: pillOpacity,
                  transform: [
                    { translateY: pillTranslateY },
                    { scale: Animated.multiply(pillScale, shareBtnScale) },
                  ],
                },
              ]}
            >
              <View ref={shareTargetRef} collapsable={false}>
                <Pressable
                  onPress={() => {
                    if (isStepActive('whats_new_share')) {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      completeTourStep('whats_new_share');
                      return;
                    }
                    if (shareMenuVisible) closeShareMenu();
                    else openShareMenu();
                  }}
                  onPressIn={handleSharePressIn}
                  onPressOut={handleSharePressOut}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Share quote"
                  accessibilityState={{ expanded: shareMenuVisible }}
                >
                  <BlurView
                    intensity={isDark ? 38 : 60}
                    tint={isDark ? 'dark' : 'light'}
                    style={[
                      styles.shareButtonBlur,
                      {
                        borderColor: isDark
                          ? 'rgba(255, 255, 255, 0.22)'
                          : 'rgba(255, 255, 255, 0.85)',
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={
                        isDark
                          ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.04)']
                          : ['rgba(255, 255, 255, 0.85)', 'rgba(238, 244, 255, 0.58)']
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.shareButtonGlassContent}
                    >
                      <Feather
                        name={shareMenuVisible ? 'x' : 'share-2'}
                        size={16}
                        color={COLORS.accentAmber}
                        style={shareMenuVisible ? undefined : { marginLeft: -1 }}
                      />
                    </LinearGradient>
                  </BlurView>
                </Pressable>
              </View>
            </Animated.View>
          )}

          {shareMenuVisible && (
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={() => closeShareMenu()}
                accessibilityLabel="Close share menu"
              />
              <Animated.View
                style={[
                  styles.shareMenuShadow,
                  {
                    top: shareButtonTop + 48,
                    shadowColor: isDark ? '#000000' : COLORS.cardShadowColor,
                    shadowOpacity: isDark ? 0.42 : 0.16,
                    opacity: menuAnim,
                    transform: [
                      {
                        translateY: menuAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-8, 0],
                        }),
                      },
                      {
                        scale: menuAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.94, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <BlurView
                  intensity={isDark ? 48 : 70}
                  tint={isDark ? 'dark' : 'light'}
                  style={[
                    styles.shareMenuBlur,
                    {
                      borderColor: isDark
                        ? 'rgba(255, 255, 255, 0.22)'
                        : 'rgba(255, 255, 255, 0.9)',
                    },
                  ]}
                >
                  <LinearGradient
                    colors={
                      isDark
                        ? ['rgba(20, 32, 82, 0.86)', 'rgba(10, 19, 58, 0.78)']
                        : ['rgba(255, 255, 255, 0.92)', 'rgba(238, 244, 255, 0.82)']
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.shareMenuGlassContent}
                  >
                    <Pressable
                      onPress={handleShareCard}
                      disabled={isCapturingCard}
                      style={({ pressed }) => [
                        styles.shareMenuItem,
                        pressed && {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(8, 126, 245, 0.06)',
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Share quote card image"
                    >
                      <View
                        style={[
                          styles.shareMenuIconBadge,
                          { backgroundColor: COLORS.amberSoft },
                        ]}
                      >
                        {isCapturingCard ? (
                          <ActivityIndicator size="small" color={COLORS.accentAmber} />
                        ) : (
                          <Feather name="image" size={14} color={COLORS.accentAmber} />
                        )}
                      </View>
                      <View style={styles.shareMenuTextCol}>
                        <Text
                          style={[
                            styles.shareMenuTitle,
                            { color: isDark ? '#FFFFFF' : COLORS.textPrimary },
                          ]}
                        >
                          {isCapturingCard ? 'Preparing Card…' : 'Share Quote Card'}
                        </Text>
                        <Text
                          style={[
                            styles.shareMenuSubtitle,
                            {
                              color: isDark
                                ? 'rgba(255, 255, 255, 0.65)'
                                : COLORS.textSecondary,
                            },
                          ]}
                        >
                          Image + copies bold text
                        </Text>
                      </View>
                    </Pressable>

                    <View
                      style={[
                        styles.shareMenuDivider,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.12)'
                            : 'rgba(8, 126, 245, 0.12)',
                        },
                      ]}
                    />

                    <Pressable
                      onPress={handleShareText}
                      style={({ pressed }) => [
                        styles.shareMenuItem,
                        pressed && {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(8, 126, 245, 0.06)',
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Share quote as text"
                    >
                      <View
                        style={[
                          styles.shareMenuIconBadge,
                          {
                            backgroundColor: isDark
                              ? 'rgba(8, 126, 245, 0.2)'
                              : 'rgba(8, 126, 245, 0.12)',
                          },
                        ]}
                      >
                        <Feather name="type" size={14} color={COLORS.primaryAccent} />
                      </View>
                      <View style={styles.shareMenuTextCol}>
                        <Text
                          style={[
                            styles.shareMenuTitle,
                            { color: isDark ? '#FFFFFF' : COLORS.textPrimary },
                          ]}
                        >
                          Share Quote Text
                        </Text>
                        <Text
                          style={[
                            styles.shareMenuSubtitle,
                            {
                              color: isDark
                                ? 'rgba(255, 255, 255, 0.65)'
                                : COLORS.textSecondary,
                            },
                          ]}
                        >
                          Unicode bold + author
                        </Text>
                      </View>
                    </Pressable>
                  </LinearGradient>
                </BlurView>
              </Animated.View>
            </View>
          )}

          {activeQuote && (
            <View
              ref={shareCardRef}
              collapsable={false}
              pointerEvents="none"
              style={styles.offscreenShareCard}
            >
              <Image
                source={{ uri: activeQuote.image }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              <View
                style={[
                  styles.offscreenShareOverlay,
                  {
                    backgroundColor: isDark
                      ? 'rgba(7, 16, 57, 0.56)'
                      : 'rgba(244, 248, 255, 0.78)',
                  },
                ]}
              >
                <Image
                  source={require('../assets/Equinox Logo.png')}
                  style={styles.shareCardLogo}
                  resizeMode="contain"
                />

                <View style={styles.shareCardBody}>
                  <Text style={[styles.shareCardQuoteMark, { color: COLORS.accentAmber }]}>
                    “
                  </Text>
                  <Text
                    style={[
                      styles.shareCardQuoteText,
                      { color: isDark ? '#FFFFFF' : COLORS.textPrimary },
                    ]}
                    numberOfLines={4}
                    adjustsFontSizeToFit
                  >
                    {activeQuote.quote}
                  </Text>
                  <Text style={[styles.shareCardAuthorText, { color: COLORS.primaryAccent }]}>
                    — {activeQuote.author.toUpperCase()} —
                  </Text>
                </View>

                <Text
                  style={[
                    styles.shareCardFooterText,
                    {
                      color: isDark
                        ? 'rgba(255, 255, 255, 0.62)'
                        : 'rgba(15, 23, 42, 0.55)',
                    },
                  ]}
                >
                  Shared from Equinox
                </Text>
              </View>
            </View>
          )}
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  overlay: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 28 },
  topRow: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    height: 40,
    marginTop: 4,
  },
  creditText: {
    fontSize: 11,
    fontFamily: 'Manrope_600SemiBold',
    textDecorationLine: 'underline',
  },
  centerContent: { flex: 1, justifyContent: 'center' },
  quoteBlockWrapper: { width: '100%', paddingHorizontal: 8 },
  quoteMarkContainer: { marginBottom: -32, marginLeft: -8 },
  quoteMark: {
    fontSize: 72,
    fontFamily: 'Manrope_800ExtraBold',
    color: 'rgba(252, 163, 17, 0.72)',
    ...SHADOWS.glowAmber,
  },
  quoteText: {
    fontSize: 25,
    fontFamily: 'Manrope_700Bold',
    lineHeight: 35,
    textAlign: 'left',
    marginBottom: 22,
    zIndex: 1,
  },
  authorText: {
    fontSize: 13,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.8,
    textAlign: 'left',
  },
  bottomGradientMask: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 150 },
  floatingPillShadow: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: RADIUS.pill,
    zIndex: 20,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 10,
  },
  floatingPillBlur: {
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
    borderWidth: 1,
  },
  floatingPillGlassContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 16,
  },
  pillIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },
  pillLabel: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
    letterSpacing: 0.3,
  },
  pillDivider: {
    width: 1,
    height: 14,
    marginHorizontal: 10,
  },
  pillCount: {
    fontSize: 14,
    fontFamily: 'Manrope_800ExtraBold',
  },
  shareButtonWrapper: {
    position: 'absolute',
    left: 28,
    borderRadius: 20,
    zIndex: 25,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 10,
  },
  shareButtonBlur: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  shareButtonGlassContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareMenuShadow: {
    position: 'absolute',
    left: 28,
    width: 224,
    borderRadius: RADIUS.lg,
    zIndex: 30,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 22,
    elevation: 14,
  },
  shareMenuBlur: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  shareMenuGlassContent: {
    paddingVertical: 6,
  },
  shareMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  shareMenuIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  shareMenuTextCol: {
    flex: 1,
  },
  shareMenuTitle: {
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  shareMenuSubtitle: {
    fontSize: 11,
    fontFamily: 'Manrope_500Medium',
    marginTop: 1,
  },
  shareMenuDivider: {
    height: 1,
    marginHorizontal: 12,
  },
  offscreenShareCard: {
    position: 'absolute',
    left: -9999,
    top: 0,
    width: 360,
    height: 196,
    overflow: 'hidden',
  },
  offscreenShareOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 10,
  },
  shareCardLogo: {
    position: 'absolute',
    top: 14,
    right: 22,
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  shareCardBody: {
    flex: 1,
    justifyContent: 'center',
  },
  shareCardQuoteMark: {
    fontSize: 46,
    lineHeight: 46,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: -10,
    marginLeft: -2,
  },
  shareCardQuoteText: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 10,
  },
  shareCardAuthorText: {
    fontSize: 11.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.5,
  },
  shareCardFooterText: {
    fontSize: 9.5,
    fontFamily: 'Manrope_600SemiBold',
    letterSpacing: 0.4,
    textAlign: 'right',
  },
});