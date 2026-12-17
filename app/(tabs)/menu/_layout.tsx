import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';
import { ModuleGate } from '../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function MenuLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/menu');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="menu">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="companies/index" options={{ title: t('menu.myCompanies'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="companies/[uuid]" options={{ title: t('menu.companyDetails'), headerBackTitle: t('menu.myCompanies') }} />
        <Stack.Screen name="clients/index" options={{ title: t('menu.clients'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="clients/[uuid]" options={{ title: t('menu.clientDetails'), headerBackTitle: t('menu.clients') }} />
        <Stack.Screen name="suppliers/index" options={{ title: t('menu.suppliers'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="suppliers/[uuid]" options={{ title: t('menu.supplierDetails'), headerBackTitle: t('menu.suppliers') }} />
        <Stack.Screen name="products/index" options={{ title: t('menu.products'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="products/[uuid]" options={{ title: t('menu.productDetails'), headerBackTitle: t('menu.products') }} />
        <Stack.Screen name="products/new" options={{ title: t('menu.newProduct'), headerBackTitle: t('menu.products') }} />
        <Stack.Screen name="bank-accounts/index" options={{ title: t('menu.bankAccounts'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="document-series/index" options={{ title: t('menu.documentSeries'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="vat-rates/index" options={{ title: t('menu.vatRates'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="email-templates/index" options={{ title: t('menu.emailTemplates'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="fiscal-calendar" options={{ title: t('menu.fiscalCalendar'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="vehicles/index" options={{ title: t('menu.vehicles'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="vehicles/[uuid]" options={{ title: t('menu.vehicleDetails'), headerBackTitle: t('menu.vehicles') }} />
        <Stack.Screen name="declarations/index" options={{ title: t('menu.declarations'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="declarations/[uuid]" options={{ title: t('menu.declarationDetails'), headerBackTitle: t('menu.declarations') }} />
        <Stack.Screen name="reports/vat" options={{ title: t('menu.vatReport'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="reports/sales" options={{ title: t('menu.salesAnalysis'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="reports/balances" options={{ title: t('reports.balanceAnalysis.title'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="reports/cash-register" options={{ title: t('reports.cashRegister.title'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="settings/index" options={{ title: t('menu.settings'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="settings/notifications" options={{ title: t('settings.notificationPreferences'), headerBackTitle: t('menu.settings') }} />
        <Stack.Screen name="settings/calendar" options={{ title: t('calendarFeed.title'), headerBackTitle: t('menu.settings') }} />
        <Stack.Screen name="settings/webhooks" options={{ title: t('webhooks.title'), headerBackTitle: t('menu.settings') }} />
        <Stack.Screen name="settings/profile" options={{ title: t('menu.profile'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="settings/organization" options={{ title: t('menu.organization'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="team/index" options={{ title: t('menu.team'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="team/invite" options={{ title: t('menu.inviteMember'), headerBackTitle: t('menu.team') }} />
        <Stack.Screen name="team/edit-member" options={{ title: t('menu.editMember'), headerBackTitle: t('menu.team') }} />
        <Stack.Screen name="api-keys/index" options={{ title: t('menu.apiKeys'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="oauth2-apps/index" options={{ title: t('menu.oauth2Apps'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="remote-signing/index" options={{ title: t('remoteSigning.title'), headerBackTitle: t('menu.backToMenu') }} />
        <Stack.Screen name="remote-signing/new" options={{ title: t('remoteSigning.newTitle'), headerBackTitle: t('remoteSigning.title') }} />
        <Stack.Screen name="remote-signing/[id]" options={{ title: t('remoteSigning.requestTitle'), headerBackTitle: t('remoteSigning.title') }} />
        <Stack.Screen name="settings/mfa" options={{ title: '2FA', headerBackTitle: t('menu.settings') }} />
        <Stack.Screen name="settings/passkeys" options={{ title: t('passkeys.title'), headerBackTitle: t('menu.settings') }} />
        <Stack.Screen name="settings/einvoice-config" options={{ title: t('einvoiceConfig.title'), headerBackTitle: t('menu.settings') }} />
        <Stack.Screen name="about" options={{ title: t('menu.about'), headerBackTitle: t('menu.backToMenu') }} />
      </Stack>
    </ModuleGate>
  );
}
