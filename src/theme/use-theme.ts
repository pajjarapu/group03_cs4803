import { useColorScheme } from '@/hooks/use-color-scheme';

import { useAppearance } from './appearance';
import { Colors, Fonts, Radius, Spacing } from './tokens';

export function useTheme() {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const appearance = useAppearance();
  const scheme = appearance === 'system' ? system : appearance;

  return {
    scheme,
    colors: Colors[scheme],
    fonts: Fonts,
    radius: Radius,
    spacing: Spacing,
    isDark: scheme === 'dark',
    appearance,
  };
}

export type Theme = ReturnType<typeof useTheme>;
