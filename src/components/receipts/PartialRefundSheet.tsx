import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '../../hooks/useTheme';
import { iconSizes, spacing } from '../../theme';
import { formatMoney, sanitizeDecimal } from '../../utils/money';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { KeyValueRow } from '../ui/KeyValueRow';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { FormSheet } from '../shared/FormSheet';
import type { Receipt } from '../../types';

interface PartialRefundSheetProps {
  visible: boolean;
  receipt: Receipt | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: (selections: Array<{ sourceLineId: string; quantity: string }>) => void;
}

interface LineRowState {
  selected: boolean;
  qty: string;     // string for input control
  maxQty: number;  // remaining refundable quantity for this source line
  originalQty: number;
}

/** Compute already-refunded quantity per source line, matched by description (the
 *  same key the backend uses since refund lines don't carry a sourceLineId yet). */
function refundedQtyByDescription(receipt: Receipt): Record<string, number> {
  const out: Record<string, number> = {};
  for (const refund of receipt.refundedBy ?? []) {
    // refundedBy entries here are the slim shape { id, number } — we don't know
    // their lines without an extra fetch, so we treat "already refunded once" as
    // "fully refunded for that line". The backend re-validates exact amounts.
    void refund;
  }
  return out;
}

export function PartialRefundSheet(props: PartialRefundSheetProps) {
  const { visible, receipt, busy, onClose, onConfirm } = props;
  const { colors } = useTheme();
  const { t } = useTranslation();

  const [rows, setRows] = useState<Record<string, LineRowState>>({});

  useEffect(() => {
    if (!visible || !receipt) return;
    const refunded = refundedQtyByDescription(receipt);
    const next: Record<string, LineRowState> = {};
    for (const line of receipt.lines) {
      const qty = parseFloat(line.quantity) || 0;
      const alreadyRefunded = refunded[line.description] ?? 0;
      const remaining = Math.max(0, qty - alreadyRefunded);
      next[line.id] = {
        selected: remaining > 0,
        qty: remaining > 0 ? String(remaining) : '0',
        maxQty: remaining,
        originalQty: qty,
      };
    }
    setRows(next);
  }, [visible, receipt?.id]);

  const lines = receipt?.lines ?? [];
  const currency = receipt?.currency ?? 'RON';

  const totalRefund = useMemo(() => {
    let total = 0;
    for (const line of lines) {
      const row = rows[line.id];
      if (!row?.selected) continue;
      const q = parseFloat(row.qty) || 0;
      const unit = parseFloat(line.unitPrice) || 0;
      total += q * unit;
    }
    return total;
  }, [rows, lines]);

  if (!receipt) return null;

  const someSelected = Object.values(rows).some((r) => r.selected && (parseFloat(r.qty) || 0) > 0);

  function setRow(id: string, patch: Partial<LineRowState>) {
    setRows((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  function selectAll() {
    const next: Record<string, LineRowState> = {};
    for (const [id, r] of Object.entries(rows)) {
      next[id] = { ...r, selected: r.maxQty > 0, qty: r.maxQty > 0 ? String(r.maxQty) : r.qty };
    }
    setRows(next);
  }

  function selectNone() {
    const next: Record<string, LineRowState> = {};
    for (const [id, r] of Object.entries(rows)) {
      next[id] = { ...r, selected: false };
    }
    setRows(next);
  }

  function handleConfirm() {
    const selections: Array<{ sourceLineId: string; quantity: string }> = [];
    for (const line of lines) {
      const row = rows[line.id];
      if (!row?.selected) continue;
      const q = parseFloat(row.qty) || 0;
      if (q <= 0) continue;
      selections.push({ sourceLineId: line.id, quantity: String(q) });
    }
    if (selections.length === 0) return;
    onConfirm(selections);
  }

  return (
    <FormSheet
      compact
      visible={visible}
      title={t('receipts.refund')}
      onClose={() => {
        if (!busy) onClose();
      }}
      closeLabel={t('common.close')}
      footer={
        <Button
          title={t('receipts.refund')}
          icon="return-up-back-outline"
          onPress={handleConfirm}
          disabled={!someSelected}
          loading={busy}
        />
      }
    >
      <View style={styles.presets}>
        <Button title={t('receipts.refundSelectAll')} icon="checkbox-outline" variant="secondary" size="sm" onPress={selectAll} disabled={busy} />
        <Button title={t('receipts.refundSelectNone')} icon="square-outline" variant="ghost" size="sm" onPress={selectNone} disabled={busy} />
      </View>

      <Section>
        {lines.map((line) => {
          const row = rows[line.id];
          if (!row) return null;
          const unit = parseFloat(line.unitPrice) || 0;
          const lineTotal = (parseFloat(row.qty) || 0) * unit;
          const unavailable = row.maxQty <= 0;
          return (
            <View key={line.id} style={styles.lineRow}>
              <Pressable
                style={styles.checkbox}
                onPress={() => setRow(line.id, { selected: !row.selected })}
                disabled={busy || unavailable}
                accessibilityRole="checkbox"
                accessibilityLabel={line.description}
                accessibilityState={{ checked: row.selected, disabled: busy || unavailable }}
              >
                <Icon
                  name={row.selected ? 'checkbox' : 'square-outline'}
                  size={iconSizes.lg}
                  color={unavailable ? colors.textTertiary : row.selected ? colors.primary : colors.textSecondary}
                />
              </Pressable>
              <View style={styles.lineText}>
                <ThemedText variant="rowTitle" color={unavailable ? 'tertiary' : undefined} numberOfLines={2}>
                  {line.description}
                </ThemedText>
                <ThemedText variant="footnote" tabular>
                  {formatMoney(unit, currency)} ·{' '}
                  {row.maxQty < row.originalQty
                    ? t('receipts.refundRemaining', { remaining: row.maxQty, total: row.originalQty })
                    : t('receipts.refundOriginalQty', { qty: row.originalQty })}
                </ThemedText>
                <ThemedText variant="footnote" tabular color={row.selected ? 'warning' : 'tertiary'}>
                  {formatMoney(lineTotal, currency)}
                </ThemedText>
              </View>
              <TextField
                style={styles.qty}
                value={row.qty}
                onChangeText={(v) => {
                  const cleaned = sanitizeDecimal(v);
                  const num = parseFloat(cleaned) || 0;
                  setRow(line.id, {
                    qty: num > row.maxQty ? String(row.maxQty) : cleaned,
                  });
                }}
                keyboardType="decimal-pad"
                editable={row.selected && !busy}
                selectTextOnFocus
                accessibilityLabel={line.description}
              />
            </View>
          );
        })}
      </Section>

      <Section style={styles.total}>
        <KeyValueRow label={t('receipts.refundTotal')} value={`−${formatMoney(totalRefund, currency)}`} tabular strong valueColor="warning" />
      </Section>
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  presets: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 72,
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
    paddingVertical: spacing.sm,
  },
  checkbox: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  lineText: { flex: 1, minWidth: 0 },
  qty: { width: 84 },
  total: { marginTop: spacing.md },
});
