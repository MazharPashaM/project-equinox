import { trackTrialAction } from './utils/trialTelemetry';
import React, { useState, useEffect, useMemo } from 'react';
import { View, ActivityIndicator, StatusBar } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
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
import { ThemeProvider, useTheme } from './theme';

import HomeScreen from './screens/HomeScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import GreetingScreen from './screens/GreetingScreen';
import CheckInScreen from './screens/CheckInScreen';
import TrendScreen from './screens/TrendScreen';
import BreatheScreen from './screens/BreatheScreen';
import QuoteViewerScreen from './screens/QuoteViewerScreen';
import ProfileScreen from './screens/ProfileScreen';
import CounsellorScreen from './screens/CounsellorScreen';
import AddPhotoScreen from './screens/AddPhotoScreen';
import CustomTabBar from './components/CustomTabBar';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="QuoteViewer" component={QuoteViewerScreen} />
      <Tab.Screen name="Trend" component={TrendScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function NavigationWrapper({ isFirstLaunch }: { isFirstLaunch: boolean }) {
  const { isDark, COLORS } = useTheme();

  const navigationTheme = useMemo(() => {
    const baseTheme = isDark ? DarkTheme : DefaultTheme;
    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        background: COLORS.backgroundPrimary,
        card: COLORS.surfaceCard,
        text: COLORS.textPrimary,
        border: COLORS.border,
        primary: COLORS.accentElectricBlue,
      },
    };
  }, [isDark, COLORS]);

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <NavigationContainer theme={navigationTheme}>
        <Stack.Navigator
          initialRouteName={isFirstLaunch ? 'Onboarding' : 'MainTabs'}
          screenOptions={{
            headerShown: false,
            animation: 'fade',
          }}
        >
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          <Stack.Screen name="Greeting" component={GreetingScreen} />
          <Stack.Screen name="CheckIn" component={CheckInScreen} />
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="Breathe" component={BreatheScreen} />
          <Stack.Screen name="Counsellor" component={CounsellorScreen} />
          <Stack.Screen name="AddPhoto" component={AddPhotoScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}

export default function App() {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean | null>(null);

  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    async function checkInitialRoute() {
      trackTrialAction('app_opened');
      try {
        const [nicknamePair, checkinsPair] = await AsyncStorage.multiGet([
          'equinox_nickname',
          'equinox_checkins',
        ]);

        const hasNickname = Boolean(nicknamePair[1] && nicknamePair[1].trim().length > 0);
        let hasCheckins = false;

        if (checkinsPair[1]) {
          const parsed = JSON.parse(checkinsPair[1]);
          hasCheckins = Array.isArray(parsed) && parsed.length > 0;
        }

        // Treat user as returning if they completed onboarding OR already have saved logs
        setIsFirstLaunch(!(hasNickname || hasCheckins));
      } catch (error) {
        console.warn('Error checking initial route:', error);
        setIsFirstLaunch(false);
      }
    }

    checkInitialRoute();
  }, []);

  if ((!fontsLoaded && !fontError) || isFirstLaunch === null) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#071039',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="small" color="#19CFF0" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NavigationWrapper isFirstLaunch={isFirstLaunch} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}