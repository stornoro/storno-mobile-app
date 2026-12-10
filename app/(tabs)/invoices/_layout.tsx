import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';

// Guarantees that deep pushes into this tab (e.g., tapping an invoice from
// the dashboard's "recent invoices" list) always sit on top of `index`, so
// the detail screen has a back target on first visit.
export const unstable_settings = {
  initialRouteName: 'index',
};

export default function InvoicesLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/invoices');
  const { t } = useTranslation();

  return (
    <Stack
      screenOptions={screenOptions}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[uuid]" options={{ title: t('nav.invoiceDetails'), headerBackTitle: t('nav.backToInvoices') }} />
      <Stack.Screen name="new" options={{ title: t('nav.newInvoice'), headerBackTitle: t('nav.backToInvoices') }} />
      <Stack.Screen name="edit" options={{ title: t('nav.editInvoice'), headerBackTitle: t('nav.backToDetails') }} />
      <Stack.Screen name="client-detail" options={{ title: t('menu.clientDetails'), headerBackTitle: t('nav.backToDetails') }} />
      <Stack.Screen name="supplier-detail" options={{ title: t('menu.supplierDetails'), headerBackTitle: t('nav.backToDetails') }} />
      <Stack.Screen name="recurring" options={{ headerShown: false }} />
    </Stack>
  );
}
