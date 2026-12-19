import { trackTrialAction } from './utils/trialTelemetry';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { StatusBar, AppState, Appearance } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { ThemeProvider, useTheme, DARK_COLORS, LIGHT_COLORS } from './theme';
import { AppStartupSkeleton } from './components/Skeleton';
import AnimatedSplashScreen from './components/AnimatedSplashScreen';
import {
  SENSITIVE_STORAGE_KEYS,
  getSensitiveItem,
  getSensitiveJson,
  migrateSensitiveStorageIfNeeded,
} from './utils/secureStorage';
import {
  hasCompletedOnboarding,
  setOnboardingCompleted,
} from './utils/privacyConsent';
import {
  configureNotificationHandler,
  syncNotificationSchedule,
} from './utils/notificationService';

import HomeScreen from './screens/HomeScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import GreetingScreen from './screens/GreetingScreen';
import CheckInScreen from './screens/CheckInScreen';
import TrendScreen from './screens/TrendScreen';
import BreatheScreen from './screens/BreatheScreen';
import QuoteViewerScreen from './screens/QuoteViewerScreen';
import ProfileScreen from './screens/ProfileScreen';
import CounsellorScreen from './screens/CounsellorScreen';
import CampusSupportScreen from './screens/CampusSupportScreen';
import GroundingScreen from './screens/GroundingScreen';
import PrivacyScreen from './screens/PrivacyScreen';
import AdminPanelScreen from './screens/AdminPanelScreen';
import AddPhotoScreen from './screens/AddPhotoScreen';
import CustomTabBar from './components/CustomTabBar';
import { TourProvider, TourStep } from './context/TourContext';
import SpotlightTourOverlay from './components/SpotlightTourOverlay';
import AppUpdateModal from './components/AppUpdateModal';

SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="QuoteViewer" component={QuoteViewerScreen} />
      <Tab.Screen name="Trend" component={TrendScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function NavigationWrapper({ isFirstLaunch }: { isFirstLaunch: boolean }) {
  const { isDark, isThemeLoaded, COLORS } = useTheme();
  const navigationRef = useNavigationContainerRef<any>();

  const handleTourNavigate = useCallback(
    (screen: TourStep['screen']) => {
      if (!navigationRef.isReady()) return;
      if (screen === 'CheckIn') {
        navigationRef.navigate('CheckIn');
      } else {
        navigationRef.navigate('MainTabs', { screen });
      }
    },
    [navigationRef]
  );

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const targetScreen = response.notification.request.content.data?.targetScreen;
      if (!navigationRef.isReady() || typeof targetScreen !== 'string') return;
      if (targetScreen === 'CheckIn' || targetScreen === 'Breathe' || targetScreen === 'Counsellor') {
        navigationRef.navigate(targetScreen);
      } else if (targetScreen === 'QuoteViewer') {
        navigationRef.navigate('MainTabs', { screen: 'QuoteViewer' });
      }
    });
    return () => {
      sub.remove();
    };
  }, [navigationRef]);

  const navigationTheme = useMemo(() => {
    const baseTheme = isDark ? DarkTheme : DefaultTheme;
    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        background: 'transparent',
        card: COLORS.surfaceCard,
        text: COLORS.textPrimary,
        border: COLORS.border,
        primary: COLORS.accentElectricBlue,
      },
    };
  }, [isDark, COLORS]);

  if (!isThemeLoaded) {
    return <AppStartupSkeleton colorsOverride={COLORS} />;
  }

  return (
    <TourProvider onNavigateToScreen={handleTourNavigate}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <NavigationContainer ref={navigationRef} theme={navigationTheme}>
        <Stack.Navigator
          initialRouteName={isFirstLaunch ? 'Onboarding' : 'MainTabs'}
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        >
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          <Stack.Screen name="Greeting" component={GreetingScreen} />
          <Stack.Screen
            name="CheckIn"
            component={CheckInScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen
            name="Breathe"
            component={BreatheScreen}
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="Counsellor"
            component={CounsellorScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="CampusSupport"
            component={CampusSupportScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="Grounding"
            component={GroundingScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="Privacy"
            component={PrivacyScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="AdminPanel"
            component={AdminPanelScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="AddPhoto"
            component={AddPhotoScreen}
            options={{ animation: 'slide_from_bottom' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
      <SpotlightTourOverlay />
      <AppUpdateModal />
    </TourProvider>
  );
}

export default function App() {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean | null>(null);
  const [splashDone, setSplashDone] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    configureNotificationHandler();

    async function checkInitialRoute() {
      try {
        await migrateSensitiveStorageIfNeeded();
        await syncNotificationSchedule();
        trackTrialAction('app_opened');

        const completedFlag = await hasCompletedOnboarding();
        if (completedFlag) {
          setIsFirstLaunch(false);
          return;
        }

        const [savedNickname, savedCheckins] = await Promise.all([
          getSensitiveItem(SENSITIVE_STORAGE_KEYS.NICKNAME),
          getSensitiveJson<unknown[]>(SENSITIVE_STORAGE_KEYS.CHECKINS, []),
        ]);

        const hasNickname = Boolean(savedNickname && savedNickname.trim().length > 0);
        const hasCheckins = Array.isArray(savedCheckins) && savedCheckins.length > 0;

        // Preserve returning legacy users by marking onboarding completed
        if (hasNickname || hasCheckins) {
          await setOnboardingCompleted(true);
          setIsFirstLaunch(false);
        } else {
          setIsFirstLaunch(true);
        }
      } catch (error) {
        console.warn('Error checking initial route:', error);
        setIsFirstLaunch(true);
      }
    }

    checkInitialRoute();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncNotificationSchedule().catch(() => {});
      }
    });

    return () => {
      appStateSub.remove();
    };
  }, []);

  const isAppReady = (fontsLoaded || Boolean(fontError)) && isFirstLaunch !== null;
  const startupColors =
    Appearance.getColorScheme() === 'light' ? LIGHT_COLORS : DARK_COLORS;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {isAppReady ? (
          <NavigationWrapper isFirstLaunch={isFirstLaunch} />
        ) : (
          <AppStartupSkeleton colorsOverride={startupColors} />
        )}
        {!splashDone && (
          <AnimatedSplashScreen
            isReady={isAppReady}
            onFinish={() => setSplashDone(true)}
          />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}