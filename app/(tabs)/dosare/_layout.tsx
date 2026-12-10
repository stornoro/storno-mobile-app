import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';

export const unstable_settings = { initialRouteName: 'index' };

export default function DosareLayout() {
  const screenOptions = useStackScreenOptions('/(tabs)/menu');
  const { t } = useTranslation();

  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: t('dosare.title') }} />
      <Stack.Screen name="[uuid]" options={{ title: t('dosare.detail'), headerBackTitle: t('dosare.title') }} />
    </Stack>
  );
}
