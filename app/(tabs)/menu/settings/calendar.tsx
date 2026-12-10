import React from 'react';
import { View, ScrollView, StyleSheet, Platform, Linking } from 'react-native';
import { Switch } from '../../../../src/components/ui/Switch';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as Clipboard from 'expo-clipboard';
import { calendarFeedApi } from '../../../../src/api/calendarFeed';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { spacing } from '../../../../src/theme';
import { Button, ListRow, Section, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { CalendarFeed } from '../../../../src/types';

/**
 * Calendar subscription: the expiries (RCA, ITP, rovinietă, contracts, certificates) and the fiscal
 * deadlines show up in the phone's calendar with alarms and follow every renewal by themselves.
 * On iPhone the webcal link opens the native "Subscribe" sheet; on Android the subscription is
 * added in Google Calendar, which then syncs to the phone.
 */
export default function CalendarSubscriptionScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const feed = useQuery({ queryKey: ['calendar-feed'], queryFn: () => calendarFeedApi.get().then((r) => r.data) });
  const setFeed = (data: CalendarFeed) => queryClient.setQueryData(['calendar-feed'], data);
  const onError = (e: any) => showToast.error(e?.response?.data?.error ?? t('common.error'));

  const enable = useMutation({ mutationFn: (regenerate: boolean) => calendarFeedApi.enable(regenerate).then((r) => r.data), onSuccess: setFeed, onError });
  const update = useMutation({ mutationFn: (data: { includeExpiries?: boolean; includeFiscal?: boolean }) => calendarFeedApi.update(data).then((r) => r.data), onSuccess: setFeed, onError });
  const disable = useMutation({
    mutationFn: () => calendarFeedApi.disable().then(() => ({ enabled: false, canSeeExpiries: feed.data?.canSeeExpiries ?? false, canSeeFiscal: feed.data?.canSeeFiscal ?? false })),
    onSuccess: (data) => { setFeed(data); showToast.success(t('calendarFeed.disabled')); },
    onError,
  });
  const busy = enable.isPending || update.isPending || disable.isPending;

  if (feed.isLoading && !feed.data) return <LoadingScreen />;
  if (feed.isError || !feed.data) return <ErrorScreen onRetry={feed.refetch} />;
  const data = feed.data;

  const open = async (url?: string) => {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      showToast.error(t('calendarFeed.openFailed'));
    }
  };
  const copy = async () => {
    if (!data.url) return;
    await Clipboard.setStringAsync(data.url);
    showToast.success(t('calendarFeed.copied'));
  };
  const regenerate = async () => {
    if (await confirm({ title: t('calendarFeed.regenerate'), message: t('calendarFeed.confirmRegenerate'), confirmLabel: t('calendarFeed.regenerate') })) {
      enable.mutate(true, { onSuccess: () => showToast.success(t('calendarFeed.regenerated')) });
    }
  };
  const turnOff = async () => {
    if (await confirm({ title: t('calendarFeed.disable'), message: t('calendarFeed.confirmDisable'), confirmLabel: t('calendarFeed.disable'), destructive: true })) {
      disable.mutate();
    }
  };

  const isIos = Platform.OS === 'ios';

  return (
    <ScrollView
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={[styles.hero, { backgroundColor: colors.surface }]}>
        <View style={[styles.heroIcon, { backgroundColor: colors.primaryTint }]}>
          <Icon name="calendar-outline" size={26} color={colors.onPrimaryTint} />
        </View>
        <ThemedText variant="title">{t('calendarFeed.title')}</ThemedText>
        <ThemedText variant="secondary">{t('calendarFeed.intro')}</ThemedText>
        {!data.enabled ? (
          <Button
            title={t('calendarFeed.enable')}
            icon="add-circle-outline"
            loading={busy}
            onPress={() => enable.mutate(false, { onSuccess: () => showToast.success(t('calendarFeed.enabled')) })}
          />
        ) : null}
      </View>

      {data.enabled ? (
        <>
          <ThemedText variant="groupLabel" accessibilityRole="header" style={[styles.label, { color: colors.onGroupedSecondary }]}>
            {t('calendarFeed.addTo')}
          </ThemedText>
          <View style={[styles.panel, { backgroundColor: colors.surface }]}>
            <Button
              title={isIos ? t('calendarFeed.addToIphone') : t('calendarFeed.addToGoogle')}
              icon={isIos ? 'logo-apple' : 'logo-google'}
              onPress={() => open(isIos ? data.webcalUrl : data.googleCalendarUrl)}
            />
            <ThemedText variant="footnote">{isIos ? t('calendarFeed.iphoneHint') : t('calendarFeed.androidHint')}</ThemedText>
            <View style={styles.secondaryRow}>
              {isIos ? (
                <Button title="Google" size="sm" variant="secondary" icon="logo-google" onPress={() => open(data.googleCalendarUrl)} />
              ) : null}
              <Button title="Outlook" size="sm" variant="secondary" icon="mail-outline" onPress={() => open(data.outlookUrl)} />
              <Button title={t('calendarFeed.copy')} size="sm" variant="secondary" icon="copy-outline" onPress={copy} />
            </View>
            <ThemedText variant="footnote" color="tertiary">{t('calendarFeed.linkHelp')}</ThemedText>
          </View>

          <Section
            title={t('calendarFeed.contents')}
            footer={`${t('calendarFeed.refreshNote')}${data.lastFetchedAt ? `\n${t('calendarFeed.lastFetched', { date: new Date(data.lastFetchedAt).toLocaleString() })}` : ''}`}
          >
            <ListRow
              title={t('calendarFeed.includeExpiries')}
              titleLines={3}
              trailing={
                <Switch
                  value={!!data.includeExpiries}
                  disabled={busy || !data.canSeeExpiries}
                  onValueChange={(v) => update.mutate({ includeExpiries: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              }
            />
            <ListRow
              title={t('calendarFeed.includeFiscal')}
              titleLines={3}
              trailing={
                <Switch
                  value={!!data.includeFiscal}
                  disabled={busy || !data.canSeeFiscal}
                  onValueChange={(v) => update.mutate({ includeFiscal: v })}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              }
            />
          </Section>

          <Section style={styles.actions}>
            <ListRow
              leading={<Icon name="refresh-outline" size={20} color={colors.textSecondary} />}
              title={t('calendarFeed.regenerate')}
              disabled={busy}
              onPress={regenerate}
            />
          </Section>
          <Section style={styles.actions}>
            <ListRow
              leading={<Icon name="close-circle-outline" size={20} color={colors.onErrorTint} />}
              title={t('calendarFeed.disable')}
              destructive
              disabled={busy}
              onPress={turnOff}
            />
          </Section>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 112 },
  hero: { borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  heroIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  panel: { borderRadius: 14, padding: spacing.md, gap: spacing.smd },
  secondaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { marginTop: spacing.md },
});
