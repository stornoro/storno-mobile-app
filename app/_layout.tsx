import React, { useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import * as LocalAuthentication from 'expo-local-authentication';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { initSentry, Sentry } from '../src/utils/sentry';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { useAuthStore } from '../src/stores/authStore';
import { useCompanyStore } from '../src/stores/companyStore';
import { useSettingsStore } from '../src/stores/settingsStore';
import { useCartStore } from '../src/stores/cartStore';
import { usePendingSalesStore } from '../src/stores/pendingSalesStore';
import { usePendingSalesDrainer } from '../src/hooks/usePendingSalesDrainer';
import { queryClient } from '../src/api/queryClient';
import { LoadingScreen } from '../src/components/ui/LoadingScreen';
import { ToastContainer } from '../src/components/ui/Toast';
import { ConfirmDialogRoot } from '../src/components/ui/ConfirmDialog';
import { PromptDialogRoot } from '../src/components/ui/PromptDialog';
import { ActionSheetRoot } from '../src/components/ui/ActionSheet';
import { OfflineBanner } from '../src/components/ui/OfflineBanner';
import { useTheme } from '../src/hooks/useTheme';
import { usePushNotifications } from '../src/hooks/usePushNotifications';
import { useVersionCheck } from '../src/hooks/useVersionCheck';
import { VersionUpdateSheet } from '../src/components/ui/VersionUpdateSheet';
import { telemetry } from '../src/utils/telemetry';
import '../src/i18n';

initSentry();

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const mfaPending = useAuthStore((s) => s.mfaPending);
  const user = useAuthStore((s) => s.user);
  const init = useAuthStore((s) => s.init);
  const companyInit = useCompanyStore((s) => s.init);
  const settingsInit = useSettingsStore((s) => s.init);
  const cartLoad = useCartStore((s) => s.load);
  const pendingSalesLoad = usePendingSalesStore((s) => s.load);
  const segments = useSegments();
  const router = useRouter();

  // Drains queued offline sales when connectivity returns
  usePendingSalesDrainer();

  useEffect(() => {
    settingsInit().then(() => init());
    void cartLoad();
    void pendingSalesLoad();
  }, [settingsInit, init, cartLoad, pendingSalesLoad]);

  useEffect(() => {
    if (isAuthenticated) {
      companyInit();
    }
  }, [isAuthenticated, companyInit]);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      telemetry.identify(user.id);
    } else if (!isAuthenticated) {
      telemetry.reset();
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup && !mfaPending) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, mfaPending, segments, router]);

  usePushNotifications();
  useVersionCheck();

  if (isLoading) {
    return <LoadingScreen message={t('common.loading')} />;
  }

  return <>{children}</>;
}

function BiometricLock() {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const biometricEnabled = useSettingsStore((s) => s.biometricEnabled);
  const appState = useRef(AppState.currentState);
  const isLocked = useRef(false);

  const promptBiometric = useCallback(async () => {
    if (!isAuthenticated || !biometricEnabled || isLocked.current) return;

    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!compatible || !enrolled) return;

    isLocked.current = true;
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: t('biometric.unlockApp'),
      cancelLabel: t('common.cancel'),
      disableDeviceFallback: false,
    });

    isLocked.current = false;

    if (!result.success) {
      // User cancelled — we don't force logout, they can retry next time
    }
  }, [isAuthenticated, biometricEnabled]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      // Only prompt on real background→active. Face ID's own UI causes
      // active→inactive→active; if we treated 'inactive' as backgrounded we'd
      // re-trigger the prompt and loop forever after the first auth.
      if (appState.current === 'background' && nextState === 'active') {
        promptBiometric();
      }
      appState.current = nextState;
    });

    return () => subscription.remove();
  }, [promptBiometric]);

  return null;
}

function RootLayout() {
  const { isDark } = useTheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* preload={false}: the keyboard warm-up (a hidden UITextField that becomes and resigns
          first responder at startup) deadlocked the main thread on iOS 26 (Sentry STORNO-MOBILE-7). */}
      <KeyboardProvider preload={false}>
        <BottomSheetModalProvider>
          <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
              <AuthGuard>
                <BiometricLock />
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(auth)" />
                  <Stack.Screen name="(tabs)" />
                </Stack>
                <ToastContainer />
                <ConfirmDialogRoot />
                <PromptDialogRoot />
                <ActionSheetRoot />
                <VersionUpdateSheet />
                <OfflineBanner />
              </AuthGuard>
            </QueryClientProvider>
          </ErrorBoundary>
        </BottomSheetModalProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
