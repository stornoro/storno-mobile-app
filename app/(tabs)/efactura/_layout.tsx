import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '../../../src/hooks/useStackScreenOptions';
import { useTheme } from '../../../src/hooks/useTheme';
import { ModuleGate } from '../../../src/components/shared/ModuleGate';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function EFacturaLayout() {
  const { colors, isDark } = useTheme();
  const screenOptions = useStackScreenOptions('/(tabs)/efactura');
  const { t } = useTranslation();

  return (
    <ModuleGate tab="efactura">
      <Stack
        screenOptions={screenOptions}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="messages" options={{ title: t('efactura.messages'), headerBackTitle: 'e-Factura' }} />
        <Stack.Screen name="anaf-token" options={{ title: t('anaf.manageTokens'), headerBackTitle: 'e-Factura' }} />
      </Stack>
    </ModuleGate>
  );
}
