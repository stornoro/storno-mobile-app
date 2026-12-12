import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View, type AppStateStatus } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../stores/authStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useTheme } from '../hooks/useTheme';
import { spacing } from '../theme';
import { AppLogo } from './ui/AppLogo';
import { Button } from './ui/Button';
import { ThemedText } from './ui/ThemedText';

/**
 * With Face ID / Touch ID turned on in the settings, the app stays covered until the owner
 * confirms: at launch and every time it comes back from the background. Cancelling the prompt
 * leaves the cover in place. The cover also goes up as soon as the app leaves the foreground, so
 * the app switcher snapshot shows no data.
 */
export function BiometricGate() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const biometricEnabled = useSettingsStore((s) => s.biometricEnabled);

  const active = isAuthenticated && biometricEnabled;
  // Settings and the session are loaded before this mounts, so a launch starts locked.
  const [locked, setLocked] = useState(active);
  const [failed, setFailed] = useState(false);
  const prompting = useRef(false);
  const appState = useRef(AppState.currentState);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    const [hardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    // Face ID removed from the phone since it was turned on here: the passcode still guards it
    // through the device fallback, but with no biometrics at all there is nothing to ask.
    if (!hardware || !enrolled) {
      setLocked(false);
      return;
    }
    prompting.current = true;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t('biometric.unlockApp'),
        cancelLabel: t('common.cancel'),
        disableDeviceFallback: false,
      });
      setFailed(!result.success);
      if (result.success) setLocked(false);
    } finally {
      prompting.current = false;
    }
  }, [t]);

  // Signing out or turning the setting off lifts the cover.
  useEffect(() => {
    if (!active) setLocked(false);
  }, [active]);

  // Ask once at launch.
  useEffect(() => {
    if (locked && appState.current === 'active') void unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next: AppStateStatus) => {
      const previous = appState.current;
      appState.current = next;
      if (!active || prompting.current) return;
      // The Face ID sheet itself moves the app to 'inactive' and back, so only a real trip to
      // the background locks again; 'background' covers the screen before the snapshot.
      if (next === 'background') {
        setLocked(true);
        setFailed(false);
      } else if (previous === 'background' && next === 'active') {
        void unlock();
      }
    });
    return () => subscription.remove();
  }, [active, unlock]);

  if (!active || !locked) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: colors.background }]} accessibilityViewIsModal>
      <AppLogo size="lg" />
      <ThemedText variant="h2" style={styles.title}>{t('biometric.lockedTitle')}</ThemedText>
      <ThemedText variant="footnote" style={[styles.hint, { color: colors.textSecondary }]}>
        {failed ? t('biometric.failedHint') : t('biometric.lockedHint')}
      </ThemedText>
      <View style={styles.actions}>
        <Button title={t('biometric.unlock')} icon="scan-outline" onPress={() => void unlock()} />
        <Button title={t('auth.logout')} variant="ghost" onPress={logout} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    zIndex: 1000,
    elevation: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  title: { marginTop: spacing.lg, textAlign: 'center' },
  hint: { marginTop: spacing.sm, textAlign: 'center' },
  actions: { marginTop: spacing.xl, alignSelf: 'stretch', gap: spacing.sm },
});
