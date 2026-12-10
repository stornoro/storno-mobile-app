import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';
import { ModuleGate } from '../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function DeliveryNotesLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/delivery-notes');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="delivery-notes">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="[uuid]" options={{ title: t('nav.deliveryNoteDetails'), headerBackTitle: t('nav.backToDeliveryNotes') }} />
        <Stack.Screen name="new" options={{ title: t('nav.newDeliveryNote'), headerBackTitle: t('nav.backToDeliveryNotes') }} />
        <Stack.Screen name="edit" options={{ title: t('nav.editDeliveryNote'), headerBackTitle: t('nav.backToDetails') }} />
      </Stack>
    </ModuleGate>
  );
}
