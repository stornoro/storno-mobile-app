import React, { useMemo } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useTheme } from '../../hooks/useTheme';
import { spacing, type ThemeColors } from '../../theme';
import { confirm, showToast } from '../../utils/feedback';
import { receiptApi } from '../../api/receipts';
import { usePendingSalesStore, nextRetryDelayMs, type PendingSale } from '../../stores/pendingSalesStore';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { IconButton } from '../ui/IconButton';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { PosSheet } from './PosSheet';

interface PendingSalesSheetProps {
  visible: boolean;
  onClose: () => void;
  companyId?: string;
}

export function PendingSalesSheet({ visible, onClose, companyId }: PendingSalesSheetProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const sales = usePendingSalesStore((s) => s.sales);
  const remove = usePendingSalesStore((s) => s.remove);
  const markSyncing = usePendingSalesStore((s) => s.markSyncing);
  const markFailed = usePendingSalesStore((s) => s.markFailed);

  const filtered = useMemo(
    () => (companyId ? sales.filter((s) => s.companyId === companyId) : sales),
    [sales, companyId],
  );

  const retryMutation = useMutation({
    mutationFn: async (sale: PendingSale) => {
      markSyncing(sale.id);
      const created = (await receiptApi.create(sale.payload)).data;
      try {
        await receiptApi.issue(created.id);
      } catch {
        // draft receipt is acceptable
      }
      return { saleId: sale.id, number: created.number };
    },
    onSuccess: ({ saleId, number }) => {
      remove(saleId);
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('pos.pending.retried'), `#${number}`);
    },
    onError: (err: any, sale) => {
      const message = err?.response?.data?.error ?? err?.message ?? t('error.generic');
      const status = err?.response?.status;
      const kind = typeof status === 'number' && status >= 400 && status < 500 ? 'permanent' : 'transient';
      markFailed(sale.id, String(message), kind);
      showToast.error(t('pos.pending.retryFailed'), String(message));
    },
  });

  async function handleDiscard(sale: PendingSale) {
    const ok = await confirm({
      title: t('pos.pending.discard'),
      message: t('pos.pending.discardConfirm'),
      confirmLabel: t('pos.pending.discard'),
      destructive: true,
    });
    if (ok) remove(sale.id);
  }

  return (
    <PosSheet visible={visible} onClose={onClose} title={t('pos.pending.title')} maxHeight="85%">
      {filtered.length === 0 ? (
        <EmptyState icon="checkmark-circle-outline" title={t('pos.pending.empty')} />
      ) : (
        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          <Section>
            {filtered.map((sale) => (
              <PendingSaleRow
                key={sale.id}
                sale={sale}
                colors={colors}
                syncing={retryMutation.isPending && retryMutation.variables?.id === sale.id}
                onRetry={() => retryMutation.mutate(sale)}
                onDiscard={() => handleDiscard(sale)}
                attemptsLabel={t('pos.pending.attempts', { count: sale.attempts })}
                retryLabel={t('pos.pending.retryNow')}
                discardLabel={t('pos.pending.discard')}
                retryHint={describeRetry(sale, t)}
              />
            ))}
          </Section>
        </ScrollView>
      )}
    </PosSheet>
  );
}

interface PendingSaleRowProps {
  sale: PendingSale;
  colors: ThemeColors;
  syncing: boolean;
  onRetry: () => void;
  onDiscard: () => void;
  attemptsLabel: string;
  retryLabel: string;
  discardLabel: string;
  retryHint: string | null;
}

function describeRetry(
  sale: PendingSale,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string | null {
  if (sale.status !== 'failed') return null;
  if (sale.failureKind === 'permanent') return t('pos.pending.manualRetryOnly');
  const delay = nextRetryDelayMs(sale);
  if (!isFinite(delay)) return t('pos.pending.manualRetryOnly');
  if (delay === 0) return t('pos.pending.retryingShortly');
  const minutes = Math.ceil(delay / 60_000);
  return minutes <= 1
    ? t('pos.pending.retryInUnderMinute')
    : t('pos.pending.retryIn', { minutes });
}

function PendingSaleRow({
  sale,
  colors,
  syncing,
  onRetry,
  onDiscard,
  attemptsLabel,
  retryLabel,
  discardLabel,
  retryHint,
}: PendingSaleRowProps) {
  const ts = new Date(sale.createdAt);
  const dateLabel = ts.toLocaleString('ro-RO', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

  const statusColor =
    sale.status === 'failed'
      ? colors.error
      : sale.status === 'syncing'
        ? colors.warning
        : colors.textSecondary;

  return (
    <View style={styles.row}>
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <ThemedText variant="rowTitle" tabular>{sale.totalDisplay}</ThemedText>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        </View>
        <ThemedText variant="footnote">
          {dateLabel} · {sale.itemCount} {sale.itemCount === 1 ? 'art.' : 'art.'} · {attemptsLabel}
        </ThemedText>
        {sale.lastError && (
          <ThemedText variant="footnote" color="error" numberOfLines={2}>
            {sale.lastError}
          </ThemedText>
        )}
        {retryHint && <ThemedText variant="footnote" color="tertiary">{retryHint}</ThemedText>}
      </View>
      <View style={styles.actions}>
        <Button
          title={retryLabel}
          variant="secondary"
          size="sm"
          icon="refresh"
          loading={syncing}
          onPress={onRetry}
        />
        <IconButton
          icon="trash-outline"
          size={36}
          onPress={onDiscard}
          disabled={syncing}
          accessibilityLabel={discardLabel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 480 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
  },
  info: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
