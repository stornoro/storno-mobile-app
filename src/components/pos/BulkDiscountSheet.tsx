import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing } from '../../theme';
import { formatMoney, sanitizeDecimal } from '../../utils/money';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { KeyValueRow } from '../ui/KeyValueRow';
import { Section } from '../ui/Section';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ThemedText } from '../ui/ThemedText';
import { AmountField } from './AmountField';
import { PosSheet } from './PosSheet';
import type { BulkDiscountKind } from './types';

const PERCENT_PRESETS = [5, 10, 15, 20];

interface BulkDiscountResult {
  kind: BulkDiscountKind;
  value: number;
}

interface BulkDiscountSheetProps {
  visible: boolean;
  totalGross: number;
  hasExistingDiscount: boolean;
  currency: string;
  onClose: () => void;
  onApply: (result: BulkDiscountResult) => void;
  onClear: () => void;
}

export function BulkDiscountSheet(props: BulkDiscountSheetProps) {
  const { visible, totalGross, hasExistingDiscount, currency, onClose, onApply, onClear } = props;
  const { t } = useTranslation();

  const [kind, setKind] = useState<BulkDiscountKind>('percent');
  const [percentValue, setPercentValue] = useState<string>('');
  const [fixedValue, setFixedValue] = useState<string>('');

  useEffect(() => {
    if (!visible) return;
    setKind('percent');
    setPercentValue('');
    setFixedValue('');
  }, [visible]);

  const computedDiscount = (() => {
    if (kind === 'percent') {
      const pct = parseFloat(percentValue) || 0;
      return Math.min(totalGross, totalGross * (pct / 100));
    }
    return Math.min(totalGross, parseFloat(fixedValue) || 0);
  })();

  const finalGross = Math.max(0, totalGross - computedDiscount);
  const isInvalid = computedDiscount < 0
    || (kind === 'percent' && (parseFloat(percentValue) || 0) > 100)
    || (kind === 'fixed' && (parseFloat(fixedValue) || 0) > totalGross);

  const hasValue = (kind === 'percent' && (parseFloat(percentValue) || 0) > 0)
    || (kind === 'fixed' && (parseFloat(fixedValue) || 0) > 0);
  const canApply = !isInvalid && hasValue;

  function handleApply() {
    if (!canApply) return;
    onApply({
      kind,
      value: kind === 'percent' ? parseFloat(percentValue) || 0 : parseFloat(fixedValue) || 0,
    });
  }

  return (
    <PosSheet visible={visible} onClose={onClose} title={t('pos.bulkDiscount.title')} keyboard>
      <ThemedText variant="secondary" style={styles.lead}>
        {t('pos.bulkDiscount.subtitle')}
      </ThemedText>

      <Section>
        <KeyValueRow label={t('pos.bulkDiscount.cartTotal')} value={formatMoney(totalGross, currency)} tabular />
      </Section>

      <SegmentedControl<BulkDiscountKind>
        style={styles.segmented}
        value={kind}
        onChange={setKind}
        options={[
          { value: 'percent', label: t('pos.discount.percent') },
          { value: 'fixed', label: t('pos.discount.fixed') },
        ]}
      />

      {kind === 'percent' ? (
        <>
          <AmountField
            suffix="%"
            value={percentValue}
            onChangeText={(v) => setPercentValue(sanitizeDecimal(v))}
            placeholder="0"
            keyboardType="decimal-pad"
            autoFocus
          />
          <View style={styles.presetRow}>
            {PERCENT_PRESETS.map((p) => (
              <Chip
                key={p}
                label={`${p}%`}
                selected={percentValue === String(p)}
                onPress={() => setPercentValue(String(p))}
              />
            ))}
          </View>
        </>
      ) : (
        <>
          <AmountField
            suffix={currency}
            value={fixedValue}
            onChangeText={(v) => setFixedValue(sanitizeDecimal(v))}
            placeholder="0.00"
            keyboardType="decimal-pad"
            autoFocus
          />
          <ThemedText variant="footnote" style={styles.note}>{t('pos.bulkDiscount.distributionHint')}</ThemedText>
        </>
      )}

      <Section style={styles.preview}>
        <KeyValueRow
          label={t('pos.discount.discountAmount')}
          value={`−${formatMoney(computedDiscount, currency)}`}
          valueColor="primary"
          tabular
        />
        <KeyValueRow label={t('pos.bulkDiscount.cartFinal')} value={formatMoney(finalGross, currency)} tabular strong />
      </Section>
      {isInvalid && (
        <ThemedText variant="footnote" color="error" style={styles.note}>{t('pos.discount.invalid')}</ThemedText>
      )}
      {hasExistingDiscount && (
        <ThemedText variant="footnote" color="warning" style={styles.note}>
          {t('pos.bulkDiscount.overrideWarning')}
        </ThemedText>
      )}

      <View style={styles.actions}>
        <Button title={t('pos.discount.apply')} onPress={handleApply} disabled={!canApply} fullWidth />
        {hasExistingDiscount && (
          <Button
            title={t('pos.bulkDiscount.clearAll')}
            icon="trash-outline"
            variant="ghost"
            tone="destructive"
            onPress={onClear}
            fullWidth
          />
        )}
      </View>
    </PosSheet>
  );
}

const styles = StyleSheet.create({
  lead: { marginBottom: spacing.smd },
  segmented: { marginVertical: spacing.smd },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.smd,
  },
  preview: { marginTop: spacing.md },
  note: { marginTop: spacing.sm, marginHorizontal: spacing.md },
  actions: { marginTop: spacing.md, gap: spacing.xs },
});
