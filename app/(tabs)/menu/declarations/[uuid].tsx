import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { declarationApi } from '../../../../src/api/declarations';
import { RelatedCard } from '../../../../src/components/shared/RelatedCard';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { formatDateTime } from '../../../../src/utils/date';
import { formatMoney } from '../../../../src/utils/money';
import { KeyValueRow, Section, StatusPill, ThemedText, type TextColor } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { declarationTone } from '../../../../src/utils/statusTones';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { DeclarationWarning } from '../../../../src/types';
import { declarationPeriodLabel, declarationStatusLabel } from './index';

/** XML plumbing that the populators keep inside `rows` but that means nothing to the reader. */
const SKIP_ROW_KEYS = new Set(['xmlns', 'xmlns:xsi', 'xsi:schemaLocation', 'uploadedXml']);

type Scalar = string | number | boolean;
const isScalar = (v: unknown): v is Scalar => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
const isMoneyLike = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v));

/** Read-only view of one tax return: header, warnings, totals, non-zero rows, ANAF index. */
export default function DeclarationDetailScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t, i18n } = useTranslation();
  const { colors, commonStyles } = useTheme();
  const locale = i18n.language?.startsWith('ro') ? 'ro-RO' : 'en-GB';

  const detail = useQuery({ queryKey: ['declaration', uuid], queryFn: () => declarationApi.detail(uuid!).then((r) => r.data), enabled: !!uuid });

  if (detail.isLoading && !detail.data) return <LoadingScreen />;
  if (detail.isError || !detail.data) return <ErrorScreen onRetry={detail.refetch} />;

  const d = detail.data;
  const data = (d.data ?? {}) as Record<string, unknown>;
  const warnings = Array.isArray(data.warnings) ? (data.warnings as DeclarationWarning[]) : [];
  const totals = data.totals && typeof data.totals === 'object' ? (data.totals as Record<string, unknown>) : null;
  const rows = data.rows && typeof data.rows === 'object' ? (data.rows as Record<string, unknown>) : null;
  const nonZeroRows = Object.entries(rows ?? {}).filter(([k, v]) => !SKIP_ROW_KEYS.has(k) && isScalar(v) && v !== '' && !(isMoneyLike(v) && Number(v) === 0));

  // D394 keeps sales/purchases as {taxableBase, vatAmount}; D300 keeps collected/deductible/net; other types flat scalars.
  const totalEntries: { key: string; label: string; value: string; vat?: string; color?: TextColor }[] = [];
  if (totals) {
    for (const [key, value] of Object.entries(totals)) {
      const labelKey = `declarations.${key}`;
      const label = t(labelKey) === labelKey ? key : t(labelKey);
      if (value && typeof value === 'object') {
        const obj = value as Record<string, unknown>;
        const base = obj.taxableBase ?? obj.base ?? obj.amount ?? obj.net; // D406 keeps {net, vat, gross}
        const vat = obj.vatAmount ?? obj.vat;
        if (isScalar(base) || isScalar(vat)) {
          totalEntries.push({ key, label, value: isScalar(base) ? formatMoney(String(base)) : '—', vat: isScalar(vat) ? formatMoney(String(vat)) : undefined });
        }
        continue;
      }
      if (!isScalar(value)) continue;
      const entry = { key, label, value: isMoneyLike(value) ? formatMoney(String(value)) : String(value) } as (typeof totalEntries)[number];
      if (key === 'net' && isMoneyLike(value)) {
        const positive = Number(value) >= 0;
        entry.label = `${label} (${positive ? t('declarations.toPay') : t('declarations.toRecover')})`;
        entry.color = positive ? 'error' : 'success';
      }
      totalEntries.push(entry);
    }
  }

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<PullRefreshControl refreshing={detail.isRefetching} onRefresh={() => detail.refetch()} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <ThemedText variant="secondary">
          {t('declarations.period')}: {t(`declarations.periodTypes.${d.periodType}`, { defaultValue: d.periodType })}
        </ThemedText>
        <ThemedText variant="title">{d.type.toUpperCase()}</ThemedText>
        <ThemedText variant="bodyLarge">{declarationPeriodLabel(d, locale, t)}</ThemedText>
        <StatusPill tone={declarationTone(d.status)} label={declarationStatusLabel(d.status, t)} />
      </View>

      {/* Error from ANAF / validator */}
      {d.errorMessage ? (
        <View style={[styles.alert, { backgroundColor: colors.errorTint }]}>
          <ThemedText variant="rowTitle" color="error">{t('declarations.errorMessage')}</ThemedText>
          <ThemedText variant="bodyMedium" color="error" selectable>{d.errorMessage}</ThemedText>
        </View>
      ) : null}

      {/* Missing prerequisites the validator will refuse without */}
      {warnings.map((w, i) => (
        <View key={`${w.code}-${i}`} style={[styles.alert, { backgroundColor: colors.warningTint }]}>
          <View style={styles.alertTitle}>
            <Icon name="warning-outline" size={15} color={colors.onWarningTint} />
            <ThemedText variant="rowTitle" color="warning">{t('declarations.warningsTitle')}</ThemedText>
          </View>
          <ThemedText variant="bodyMedium" color="warning">{w.message}</ThemedText>
        </View>
      ))}

      {(d.submittedAt || d.acceptedAt || d.anafUploadId || d.status === 'accepted') ? (
        <Section>
          {d.submittedAt ? <KeyValueRow label={t('declarations.submittedAt')} value={formatDateTime(d.submittedAt)} /> : null}
          {d.acceptedAt ? <KeyValueRow label={t('declarations.acceptedAt')} value={formatDateTime(d.acceptedAt)} /> : null}
          {d.anafUploadId ? <KeyValueRow label={t('declarations.anafUploadId')} value={d.anafUploadId} /> : null}
          {d.status === 'accepted' ? <KeyValueRow label={t('declarations.recipisa')} value={t('declarations.recipisaOnWeb')} /> : null}
        </Section>
      ) : null}

      {/* Totals */}
      {totalEntries.length ? (
        <Section title={t('declarations.totals')}>
          {totalEntries.flatMap((e) => [
            <KeyValueRow key={e.key} label={e.label} value={e.value} tabular strong valueColor={e.color} />,
            ...(e.vat ? [<KeyValueRow key={`${e.key}-vat`} label={t('declarations.vatAmount')} value={e.vat} tabular />] : []),
          ])}
        </Section>
      ) : null}

      {/* Rows: every non-zero value the populator produced, in the declaration's own field names */}
      <Section title={t('declarations.rows')}>
        {nonZeroRows.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText variant="secondary">{t('declarations.noData')}</ThemedText>
          </View>
        ) : nonZeroRows.map(([key, value]) => (
          <KeyValueRow key={key} label={key} value={isMoneyLike(value) ? formatMoney(String(value)) : String(value)} tabular />
        ))}
      </Section>

      <View style={styles.noteLine}>
        <Icon name="information-circle-outline" size={14} color={colors.textTertiary} />
        <ThemedText variant="footnote" color="tertiary" style={styles.noteText}>{t('declarations.readOnlyNote')}</ThemedText>
      </View>

      <View style={styles.related}>
        <RelatedCard type="declaration" id={d.id} exclude={['declarations']} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.xs, marginBottom: spacing.md, alignItems: 'flex-start' },
  alert: { borderRadius: borderRadius.group, padding: spacing.md, gap: spacing.xs, marginBottom: spacing.md },
  alertTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  empty: { padding: spacing.md },
  noteLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md, paddingHorizontal: spacing.md },
  noteText: { flex: 1 },
  related: { marginHorizontal: -spacing.md, marginTop: spacing.md },
});
