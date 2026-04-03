import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { router, Stack } from 'expo-router';
import React, { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { initDb, seedIfEmpty, generateRecurringTransactions, getSetting } from '@/services/db';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    initDb();
    seedIfEmpty();
    generateRecurringTransactions();
    // Redirect to onboarding if first launch
    if (!getSetting('onboarding_done')) {
      router.replace('/onboarding' as any);
    }
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="pulse" />
        <Stack.Screen name="charts" />
        <Stack.Screen name="vault" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      </Stack>
    </ThemeProvider>
  );
}
