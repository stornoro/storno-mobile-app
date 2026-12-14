import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../src/components/ui/PullRefreshControl';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dosareApi } from '../../../src/api/dosare';
import { RelatedCard } from '../../../src/components/shared/RelatedCard';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { formatDate } from '../../../src/utils/date';
import { formatMoney } from '../../../src/utils/money';
import { KeyValueRow, ListRow, Section, StatusPill, ThemedText } from '../../../src/components/ui';
import { Icon } from '../../../src/components/ui/Icon';
import { deadlineDaysTone, dosarStatusTone, paymentStateTone } from '../../../src/utils/statusTones';
import { toneTextColor } from '../../../src/utils/detailStatus';
import { spacing } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { useModules, MODULE_KEYS } from '../../../src/hooks/useModules';
import type { DosarBillingInvoice } from '../../../src/types';

const SUBJECT_KEYS = ['numar', 'data', 'adresa', 'chirias', 'chiriasCif', 'chirie', 'moneda', 'deLa', 'panaLa', 'dataIncetare', 'an'] as const;

export default function DosarDetailScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, commonStyles } = useTheme();
  const { isModuleEnabled } = useModules();

  const detail = useQuery({ queryKey: ['dosar', uuid], queryFn: () => dosareApi.get(uuid!).then((r) => r.data), enabled: !!uuid });
  const isRental = detail.data?.dosar.type === 'rental_contract';
  const billing = useQuery({ queryKey: ['dosar-billing', uuid], queryFn: () => dosareApi.billing(uuid!).then((r) => r.data), enabled: !!uuid && isRental });

  if (detail.isLoading && !detail.data) return <LoadingScreen />;
  if (detail.isError || !detail.data) return <ErrorScreen onRetry={detail.refetch} />;

  const { dosar, counts, timeline, files } = detail.data;
  const days = dosar.daysToDeadline;
  const subject = SUBJECT_KEYS.filter((k) => dosar.subject?.[k] !== undefined && dosar.subject?.[k] !== null && dosar.subject?.[k] !== '')
    .map((k) => ({ key: k, label: t(`dosare.subject.${k}`), value: k === 'chirie' ? formatMoney(dosar.subject[k], dosar.subject.moneda || 'RON') : String(dosar.subject[k]) }))
    .filter((e) => e.key !== 'moneda');
  const b = billing.data;
  // Recurring templates belong to the recurring invoices module.
  const recurringRows = b && isModuleEnabled(MODULE_KEYS.RECURRING_INVOICES) ? b.recurring : [];
  const totals = (m: Record<string, number> | undefined) => Object.entries(m ?? {}).map(([c, v]) => formatMoney(v, c)).join(' · ') || '—';

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<PullRefreshControl refreshing={detail.isRefetching} onRefresh={() => { detail.refetch(); billing.refetch(); }} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <ThemedText variant="secondary">{t(`dosare.types.${dosar.type}`)}</ThemedText>
        <ThemedText variant="title">{dosar.title}</ThemedText>
        <StatusPill tone={dosarStatusTone(dosar.status)} label={t(`dosare.statuses.${dosar.status}`)} />
        {dosar.deadlineAt ? (
          <ThemedText variant="secondary" color={toneTextColor(deadlineDaysTone(days))}>
            {dosar.deadlineLabel ?? t('dosare.deadline')} · {formatDate(dosar.deadlineAt)}{days !== null ? ` · ${days < 0 ? t('dosare.overdue', { days: -days }) : t('dosare.daysLeft', { days })}` : ''}
          </ThemedText>
        ) : null}
      </View>

      {dosar.nextStep ? (
        <Section title={t('dosare.nextStep')}>
          <View style={styles.textBlock}>
            <ThemedText variant="bodyLarge">{dosar.nextStep}</ThemedText>
          </View>
        </Section>
      ) : null}

      {subject.length ? (
        <Section>
          {subject.map((e) => <KeyValueRow key={e.key} label={e.label} value={e.value} />)}
        </Section>
      ) : null}

      {(dosar.client || dosar.supplier) ? (
        <Section separatorInset={60}>
          {dosar.client ? (
            <ListRow
              title={dosar.client.name ?? ''}
              subtitle={t('dosare.client')}
              leading={<Icon name="person-outline" size={22} color={colors.primaryText} />}
              chevron
              onPress={() => router.push(`/(tabs)/menu/clients/${dosar.client!.id}` as any)}
              accessibilityLabel={`${t('dosare.client')}: ${dosar.client.name}`}
            />
          ) : null}
          {dosar.supplier ? (
            <ListRow
              title={dosar.supplier.name ?? ''}
              subtitle={t('dosare.supplier')}
              leading={<Icon name="cube-outline" size={22} color={colors.primaryText} />}
              chevron
              onPress={() => router.push(`/(tabs)/menu/suppliers/${dosar.supplier!.id}` as any)}
              accessibilityLabel={`${t('dosare.supplier')}: ${dosar.supplier.name}`}
            />
          ) : null}
        </Section>
      ) : null}

      <ThemedText variant="footnote" style={styles.counts}>
        {t('dosare.counts', { ...counts })}{files.length ? ` · ${t('dosare.files', { count: files.length })}` : ''}
      </ThemedText>
      <ThemedText variant="footnote" color="tertiary" style={styles.countsNote}>{t('dosare.fileOnWeb')}</ThemedText>

      {/* Billing with the tenant */}
      {b ? (
        <>
          <Section title={t('dosare.billing.title')} footer={b.tenant.name ?? b.tenant.cif}>
            <KeyValueRow label={t('dosare.billing.invoiced')} value={totals(b.totals.invoiced)} tabular />
            <KeyValueRow label={t('dosare.billing.paid')} value={totals(b.totals.paid)} tabular valueColor="success" />
            <KeyValueRow label={t('dosare.billing.unpaid')} value={totals(b.totals.unpaid)} tabular valueColor={Object.keys(b.totals.unpaid).length ? 'warning' : undefined} />
            <KeyValueRow label={t('dosare.billing.overdue')} value={totals(b.totals.overdue)} tabular valueColor={Object.keys(b.totals.overdue).length ? 'error' : undefined} />
          </Section>
          {recurringRows.length > 0 || b.issued.length > 0 ? (
            <Section separatorInset={60}>
              {recurringRows.map((r) => (
                <ListRow
                  key={r.id}
                  title={`${r.reference ?? t('dosare.billing.recurring')} · ${formatMoney(r.total, r.currency)}`}
                  subtitle={r.active ? t('dosare.billing.nextIssue', { date: formatDate(r.nextIssuanceDate) }) : t('dosare.billing.paused')}
                  leading={<Icon name="repeat-outline" size={20} color={r.active ? colors.success : colors.textTertiary} />}
                  chevron
                  onPress={() => router.push(`/(tabs)/invoices/recurring/${r.id}` as any)}
                />
              ))}
              {b.issued.slice(0, 12).map((inv) => <InvoiceRow key={inv.id} inv={inv} onPress={() => router.push(`/(tabs)/invoices/${inv.id}` as any)} />)}
            </Section>
          ) : (
            <ThemedText variant="footnote" style={styles.counts}>{t('dosare.billing.none')}</ThemedText>
          )}
        </>
      ) : null}

      {/* Timeline */}
      <Section title={t('dosare.timeline')} separatorInset={60}>
        {timeline.length === 0 ? (
          <View style={styles.textBlock}>
            <ThemedText variant="secondary">{t('dosare.noEvents')}</ThemedText>
          </View>
        ) : timeline.map((ev) => (
          <ListRow
            key={ev.kind + ev.id + ev.date}
            title={ev.title}
            subtitle={`${formatDate(ev.date)} · ${ev.status}`}
            leading={<Icon name={ev.kind === 'declaration' ? 'business-outline' : ev.kind === 'request' ? 'send-outline' : 'file-tray-full-outline'} size={20} color={colors.textSecondary} />}
          />
        ))}
      </Section>

      {dosar.notes ? (
        <Section title={t('dosare.notes')}>
          <View style={styles.textBlock}>
            <ThemedText variant="bodyLarge">{dosar.notes}</ThemedText>
          </View>
        </Section>
      ) : null}

      <View style={styles.related}>
        <RelatedCard type="dosar" id={dosar.id} exclude={['declarations', 'spvRequests', 'spvDocuments', 'invoices', 'recurringInvoices']} />
      </View>
    </ScrollView>
  );
}

function InvoiceRow({ inv, onPress }: { inv: DosarBillingInvoice; onPress: () => void }) {
  const { t } = useTranslation();
  const state = inv.paymentState ?? 'unpaid';
  return (
    <ListRow
      title={`${inv.number ?? '—'} · ${formatMoney(inv.total, inv.currency)}`}
      subtitle={`${formatDate(inv.issueDate)}${inv.dueDate ? ` · ${t('dosare.billing.due')} ${formatDate(inv.dueDate)}` : ''}`}
      trailing={
        <ThemedText variant="footnote" color={toneTextColor(paymentStateTone(state))} style={styles.state}>
          {t(`dosare.billing.state.${state}`)}{inv.balance > 0 ? ` · ${formatMoney(inv.balance, inv.currency)}` : ''}
        </ThemedText>
      }
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.xs, marginBottom: spacing.md, alignItems: 'flex-start' },
  textBlock: { padding: spacing.md },
  counts: { marginTop: spacing.md, marginHorizontal: spacing.md },
  countsNote: { marginTop: 2, marginHorizontal: spacing.md },
  state: { textAlign: 'right', maxWidth: '45%' },
  related: { marginHorizontal: -spacing.md, marginTop: spacing.md },
});
