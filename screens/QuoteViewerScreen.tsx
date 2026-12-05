import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Animated,
  Image,
  ActivityIndicator,
  useWindowDimensions,
  AccessibilityInfo,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import { RADIUS, SHADOWS, useTheme } from '../theme';
import { globalNavDirection } from '../components/CustomTabBar';

const DAILY_QUOTES_READ_KEY = 'equinox_daily_quotes_read';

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

  const [quotes, setQuotes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [listHeight, setListHeight] = useState(height);
  const [dailyReadCount, setDailyReadCount] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const flatListRef = useRef<FlatList>(null);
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

      if (reduceMotion) {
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
      width,
      screenSlide,
      screenOpacity,
      quoteMarkScale,
      textTranslate,
      textOpacity,
      pillTranslateY,
      pillScale,
      pillOpacity,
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
  const pillBottomOffset = Math.max(insets.bottom, 12) + 88;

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
              : 'rgba(247, 250, 255, 0.72)',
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
              <Text style={styles.quoteMark}>“</Text>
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
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={COLORS.primaryAccent} />
        </View>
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
                    { backgroundColor: COLORS.accentSoft },
                  ]}
                >
                  <Feather name="book-open" size={13} color={COLORS.primaryAccent} />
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
                    { color: isDark ? '#FFFFFF' : COLORS.textPrimary },
                  ]}
                  maxFontSizeMultiplier={1.15}
                >
                  {dailyReadCount}
                </Text>
              </LinearGradient>
            </BlurView>
          </Animated.View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  overlay: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 28 },
  topRow: { alignItems: 'flex-end', marginTop: 6 },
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
});