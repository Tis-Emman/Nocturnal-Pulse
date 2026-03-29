import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import React, { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { initDb, seedIfEmpty, generateRecurringTransactions } from '@/services/db';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    initDb();
    seedIfEmpty();
    generateRecurringTransactions();
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="pulse" />
        <Stack.Screen name="charts" />
        <Stack.Screen name="vault" />
      </Stack>
    </ThemeProvider>
  );
}
