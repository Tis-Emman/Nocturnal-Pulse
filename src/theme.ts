import { useColorScheme } from 'react-native';

export const LightColors = {
  primary:                '#006a33',
  primaryCard:            '#006a33',   // hero card backgrounds — stays dark green always
  primaryContainer:       '#3fff8b',
  primaryContainerAlpha:  '#3fff8b28',
  surface:                '#f5f6f7',
  surfaceLowest:          '#ffffff',
  surfaceLow:             '#eff1f2',
  surfaceHigh:            '#e0e3e4',
  surfaceHighest:         '#dadddf',
  onSurface:              '#2c2f30',
  onSurfaceVariant:       '#595c5d',
  outline:                '#757778',
  outlineVariant:         '#abadae',
  danger:                 '#b31b25',
  dangerBg:               '#fff0f0',
  isDark:                 false,
};

export const DarkColors: typeof LightColors = {
  primary:                '#22c55e',   // brighter green for visibility on dark backgrounds
  primaryCard:            '#006a33',   // keep brand green for hero cards
  primaryContainer:       '#14532d',
  primaryContainerAlpha:  '#22c55e1a',
  surface:                '#0f1112',
  surfaceLowest:          '#1a1d1f',
  surfaceLow:             '#222628',
  surfaceHigh:            '#2d3133',
  surfaceHighest:         '#353a3c',
  onSurface:              '#e1e3e4',
  onSurfaceVariant:       '#a9acad',
  outline:                '#8a8d8e',
  outlineVariant:         '#3c3f41',
  danger:                 '#f87171',
  dangerBg:               '#2d1515',
  isDark:                 true,
};

export type AppColors = typeof LightColors;

export function useTheme(): AppColors {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DarkColors : LightColors;
}
