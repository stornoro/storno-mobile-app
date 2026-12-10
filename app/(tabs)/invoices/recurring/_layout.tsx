import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../../src/hooks/useTheme';
import { ModuleGate } from '../../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function RecurringInvoicesLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/invoices/recurring');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="invoices">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ title: t('menu.recurringInvoices'), headerBackTitle: t('nav.backToInvoices') }} />
        <Stack.Screen name="[uuid]" options={{ title: t('nav.recurringInvoiceDetails'), headerBackTitle: t('nav.backToRecurring') }} />
        <Stack.Screen name="new" options={{ title: t('nav.newRecurringInvoice'), headerBackTitle: t('nav.backToRecurring') }} />
        <Stack.Screen name="edit" options={{ title: t('nav.editRecurringInvoice'), headerBackTitle: t('nav.backToDetails') }} />
      </Stack>
    </ModuleGate>
  );
}
