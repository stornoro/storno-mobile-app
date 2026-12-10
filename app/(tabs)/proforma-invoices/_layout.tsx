import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';
import { ModuleGate } from '../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function ProformaInvoicesLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/proforma-invoices');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="proforma-invoices">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="[uuid]" options={{ title: t('nav.proformaDetails'), headerBackTitle: t('nav.backToProforma') }} />
        <Stack.Screen name="new" options={{ title: t('nav.newProforma'), headerBackTitle: t('nav.backToProforma') }} />
      </Stack>
    </ModuleGate>
  );
}
