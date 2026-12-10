import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';
import { ModuleGate } from '../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function ReceiptsLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/receipts');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="receipts">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="[uuid]" options={{ title: t('nav.receiptDetails'), headerBackTitle: t('nav.backToReceipts') }} />
        <Stack.Screen name="new" options={{ title: t('nav.newReceipt'), headerBackTitle: t('nav.backToReceipts') }} />
        <Stack.Screen name="edit" options={{ title: t('nav.editReceipt'), headerBackTitle: t('nav.backToDetails') }} />
      </Stack>
    </ModuleGate>
  );
}
