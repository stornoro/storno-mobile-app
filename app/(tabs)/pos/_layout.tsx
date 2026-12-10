import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../../src/hooks/useModules';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { P } from '../../../src/utils/permissions';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function PosLayout() {
  const { colors } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/pos');
  const { can } = usePermissions();
  const { isModuleEnabled } = useModules();
  const isIndividual = useCompanyStore((s) => !!s.currentCompany()?.isIndividual);

  // Same rule as the tab bar: a deep link or a stale route must not open the
  // POS when its tab is hidden for the active company.
  if (!can(P.INVOICE_CREATE) || !isModuleEnabled(MODULE_KEYS.POS) || !isModuleEnabled(MODULE_KEYS.RECEIPTS) || isIndividual) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack
      screenOptions={screenOptions}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
