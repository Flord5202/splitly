import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

import {
  DarkPalette,
  LightPalette,
  type PaletteType,
  type ThemeMode,
} from '@/constants/theme';

const THEME_KEY = '@splitbill/theme';

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  palette: PaletteType;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    let mounted = true;

    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === 'dark' || stored === 'light') {
          setModeState(stored);
        }
      })
      .catch((error) => {
        console.error('Ошибка чтения темы', error);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    void AsyncStorage.setItem(THEME_KEY, nextMode).catch((error) => {
      console.error('Ошибка сохранения темы', error);
    });
  }, []);

  const toggle = useCallback(() => {
    setModeState((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      void AsyncStorage.setItem(THEME_KEY, next).catch((error) => {
        console.error('Ошибка сохранения темы', error);
      });
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      palette: mode === 'dark' ? DarkPalette : LightPalette,
      setMode,
      toggle,
    }),
    [mode, setMode, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return theme;
}

type NamedStyles<T> = {
  [P in keyof T]: ViewStyle | TextStyle | ImageStyle;
};

/**
 * Builds a memoized StyleSheet for the active palette.
 * `createStyles` keeps the literal style typing because the object literal is
 * passed straight into StyleSheet.create.
 */
export function useThemedStyles<T extends NamedStyles<T>>(
  createStyles: (palette: PaletteType) => T,
): { palette: PaletteType; styles: T } {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [createStyles, palette]);
  return { palette, styles };
}
