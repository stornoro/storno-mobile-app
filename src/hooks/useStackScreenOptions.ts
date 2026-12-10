import React, { useMemo } from 'react';
import type { Href } from 'expo-router';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useTheme } from './useTheme';
import { HeaderBackButton } from '../components/ui/HeaderBackButton';

/**
 * The header options every tab stack shares: theme colours and our own back button
 * (see HeaderBackButton) in place of the native one. `root` is where the back button
 * goes when the screen has nothing underneath it (a push notification or deep link
 * landed straight on it).
 */
export function useStackScreenOptions(root: Href): NativeStackNavigationOptions {
  const { colors } = useTheme();

  return useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.groupedBackground },
      headerShadowVisible: false,
      contentStyle: { backgroundColor: colors.groupedBackground },
      headerTintColor: colors.text,
      headerTitleStyle: { fontSize: 17, fontWeight: '600', color: colors.text },
      headerBackVisible: false,
      headerLeft: ({ canGoBack, label }: { canGoBack?: boolean; label?: string }) =>
        React.createElement(HeaderBackButton, { root, label: canGoBack ? label : undefined }),
    }),
    [colors.groupedBackground, colors.text, root],
  );
}
