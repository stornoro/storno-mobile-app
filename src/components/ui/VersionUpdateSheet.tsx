import React, { useCallback, useMemo } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { Icon } from './Icon';
import { Button } from './Button';
import { ThemedText } from './ThemedText';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVersionStore } from '../../stores/versionStore';
import { storage } from '../../utils/storage';
import { STORAGE_KEYS } from '../../utils/constants';
import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

/**
 * Routes between the dismissible bottom-sheet (tier === 'recommended')
 * and the full-screen non-dismissible blocker (tier === 'blocking') so
 * each tier gets the UX it warrants. Anything else (`ok` / `unknown`
 * with `visible` false) renders nothing.
 */
export function VersionUpdateSheet() {
  const tier = useVersionStore((s) => s.tier);
  const visible = useVersionStore((s) => s.visible);

  if (!visible) return null;
  if (tier === 'blocking') return <BlockingUpdateScreen />;
  return <RecommendedUpdateSheet />;
}

/* ─── Recommended (dismissible) ─────────────────────────────────────── */

function RecommendedUpdateSheet() {
  const { colors } = useTheme();
  const styles = useMemo(() => createSheetStyles(colors), [colors]);
  const { t } = useTranslation();
  const { current, latest, storeUrl, message, releaseNotesUrl, hide } = useVersionStore();

  // We're only mounted when the parent sees visible=true, so render at the
  // first (only) snap point straight away. Using a controlled `index` here
  // is more reliable than calling sheetRef.current?.expand() in a useEffect
  // — the imperative call races the dynamic-sizing measurement and the
  // sheet ends up rendering with zero height (only the backdrop visible).
  const handleSheetChanges = useCallback((index: number) => {
    if (index === -1) {
      hide();
    }
  }, [hide]);

  const handleUpdate = useCallback(async () => {
    if (!storeUrl) return;
    try {
      const supported = await Linking.canOpenURL(storeUrl);
      if (supported) {
        await Linking.openURL(storeUrl);
      }
    } catch {
      // Best-effort — if the store URL is misconfigured we don't want to crash.
    }
  }, [storeUrl]);

  const handleReleaseNotes = useCallback(async () => {
    if (!releaseNotesUrl) return;
    try {
      const supported = await Linking.canOpenURL(releaseNotesUrl);
      if (supported) await Linking.openURL(releaseNotesUrl);
    } catch {
      // ignore
    }
  }, [releaseNotesUrl]);

  const handleLater = useCallback(async () => {
    // Persist the suppression so the soft prompt doesn't reappear on every
    // foreground until the user actually updates. The blocker tier is a
    // separate component and never touches this storage key.
    if (latest) {
      await storage.set(STORAGE_KEYS.VERSION_DISMISSED, latest);
    }
    hide();
  }, [latest, hide]);

  return (
    <BottomSheet
      index={0}
      enableDynamicSizing
      enablePanDownToClose
      onChange={handleSheetChanges}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.handleBar}
      backdropComponent={({ style }) => (
        <Pressable style={[style, styles.backdrop]} onPress={() => hide()} />
      )}
    >
      <BottomSheetView style={styles.content}>
        <View style={[styles.iconCircle, { backgroundColor: colors.infoTint }]}>
          <Icon name="rocket" size={28} color={colors.onInfoTint} />
        </View>

        <ThemedText variant="title" style={styles.title}>{t('version.availableTitle')}</ThemedText>
        <ThemedText variant="secondary" style={styles.message}>
          {t('version.availableBody', { current, latest })}
        </ThemedText>

        {message ? <ThemedText variant="bodyMedium" style={styles.serverMessage}>{message}</ThemedText> : null}

        <View style={styles.versionRow}>
          <View style={styles.versionItem}>
            <ThemedText variant="footnote">{t('version.installed')}</ThemedText>
            <ThemedText variant="rowTitle" tabular>{current}</ThemedText>
          </View>
          <View style={styles.versionItem}>
            <ThemedText variant="footnote">{t('version.latest')}</ThemedText>
            <ThemedText variant="rowTitle" tabular color="primary">{latest}</ThemedText>
          </View>
        </View>

        {releaseNotesUrl ? (
          <Button title={t('version.releaseNotes')} variant="ghost" size="sm" onPress={handleReleaseNotes} style={styles.releaseNotesLink} />
        ) : null}

        <View style={styles.buttons}>
          <Button title={t('version.later')} variant="secondary" onPress={handleLater} style={styles.button} />
          <Button title={t('version.update')} onPress={handleUpdate} style={styles.button} />
        </View>
      </BottomSheetView>
    </BottomSheet>
  );
}

/* ─── Blocking (non-dismissible full screen) ────────────────────────── */

function BlockingUpdateScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createBlockingStyles(colors), [colors]);
  const { t } = useTranslation();
  const { current, latest, storeUrl, message, releaseNotesUrl } = useVersionStore();

  const handleUpdate = useCallback(async () => {
    if (!storeUrl) return;
    try {
      const supported = await Linking.canOpenURL(storeUrl);
      if (supported) {
        await Linking.openURL(storeUrl);
      }
    } catch {
      // Best-effort — never crash on a misconfigured store URL.
    }
  }, [storeUrl]);

  const handleReleaseNotes = useCallback(async () => {
    if (!releaseNotesUrl) return;
    try {
      const supported = await Linking.canOpenURL(releaseNotesUrl);
      if (supported) await Linking.openURL(releaseNotesUrl);
    } catch {
      // ignore
    }
  }, [releaseNotesUrl]);

  return (
    <Modal
      visible
      animationType="fade"
      transparent={false}
      // No-op: hardware back must not let the user out of the blocker.
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
          <View style={styles.iconCircle}>
            <Icon name="warning" size={40} color={colors.onErrorTint} />
          </View>

          <ThemedText variant="title" style={styles.title}>{t('version.blockingTitle')}</ThemedText>
          <ThemedText variant="secondary" style={styles.message}>
            {t('version.blockingBody', { current, latest })}
          </ThemedText>

          {message ? <ThemedText variant="bodyMedium" style={styles.serverMessage}>{message}</ThemedText> : null}

          <View style={styles.versionRow}>
            <View style={styles.versionItem}>
              <ThemedText variant="footnote">{t('version.installed')}</ThemedText>
              <ThemedText variant="rowTitle" tabular>{current}</ThemedText>
            </View>
            <View style={styles.versionItem}>
              <ThemedText variant="footnote">{t('version.latest')}</ThemedText>
              <ThemedText variant="rowTitle" tabular color="primary">{latest}</ThemedText>
            </View>
          </View>

          {releaseNotesUrl ? (
            <Button title={t('version.releaseNotes')} variant="ghost" size="sm" onPress={handleReleaseNotes} style={styles.releaseNotesLink} />
          ) : null}

          <Button title={t('version.update')} onPress={handleUpdate} style={styles.confirmBtn} />
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ─── Styles ────────────────────────────────────────────────────────── */

function createSheetStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      backgroundColor: 'rgba(0,0,0,0.4)',
    },
    sheetBackground: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
    },
    handleBar: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.separator,
    },
    content: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingBottom: 34,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    title: {
      textAlign: 'center',
      marginBottom: spacing.xs,
    },
    message: {
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    serverMessage: {
      textAlign: 'center',
      marginBottom: spacing.md,
      paddingHorizontal: spacing.sm,
      fontStyle: 'italic',
    },
    versionRow: {
      flexDirection: 'row',
      gap: spacing.smd,
      width: '100%',
      marginVertical: spacing.sm,
    },
    versionItem: {
      flex: 1,
      backgroundColor: colors.groupedBackground,
      borderRadius: borderRadius.group,
      paddingVertical: spacing.smd,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
    },
    releaseNotesLink: {
      marginTop: spacing.xs,
    },
    buttons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
      width: '100%',
    },
    button: { flex: 1 },
  });
}

function createBlockingStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.groupedBackground,
    },
    scroll: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xl,
    },
    iconCircle: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: colors.errorTint,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    title: {
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
    message: {
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    serverMessage: {
      textAlign: 'center',
      marginBottom: spacing.md,
      paddingHorizontal: spacing.sm,
      fontStyle: 'italic',
    },
    versionRow: {
      flexDirection: 'row',
      gap: spacing.smd,
      width: '100%',
      maxWidth: 360,
      marginVertical: spacing.md,
    },
    versionItem: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: borderRadius.group,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
    },
    releaseNotesLink: {
      marginBottom: spacing.md,
    },
    confirmBtn: {
      width: '100%',
      maxWidth: 360,
      marginTop: spacing.md,
    },
  });
}
