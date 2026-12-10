import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { ModuleGate } from '../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function SpvLayout() {
  const screenOptions = useStackScreenOptions('/(tabs)/menu');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="spv">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ title: t('spv.title') }} />
        <Stack.Screen name="[uuid]" options={{ title: t('spv.documentDetails'), headerBackTitle: t('spv.title') }} />
      </Stack>
    </ModuleGate>
  );
}
