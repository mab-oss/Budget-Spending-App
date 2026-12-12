/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { BackgroundThemes, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/store/auth-context';

export function useTheme() {
  const scheme = useColorScheme();
  const mode = scheme === 'dark' ? 'dark' : 'light';
  const { theme } = useAuth();

  // Only the background colors change with the picked theme.
  return { ...Colors[mode], ...BackgroundThemes[theme][mode] };
}
