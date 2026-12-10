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
import { lineGrossBeforeDiscount, type CartLine } from './types';

const PERCENT_PRESETS = [5, 10, 15, 20];
type DiscountKind = 'percent' | 'fixed';

interface DiscountResult {
  discount: number;
  discountPercent: number;
}

interface DiscountSheetProps {
  visible: boolean;
  line: CartLine | null;
  currency: string;
  onClose: () => void;
  onApply: (key: string, result: DiscountResult) => void;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function DiscountSheet(props: DiscountSheetProps) {
  const { visible, line, currency, onClose, onApply } = props;
  const { t } = useTranslation();

  const [kind, setKind] = useState<DiscountKind>('percent');
  const [percentValue, setPercentValue] = useState<string>('');
  const [fixedValue, setFixedValue] = useState<string>('');

  // Hydrate from existing line discount when opened
  useEffect(() => {
    if (!visible || !line) return;
    if (line.discountPercent > 0) {
      setKind('percent');
      setPercentValue(String(line.discountPercent));
      setFixedValue('');
    } else if (line.discount > 0) {
      setKind('fixed');
      setFixedValue(line.discount.toFixed(2));
      setPercentValue('');
    } else {
      setKind('percent');
      setPercentValue('');
      setFixedValue('');
    }
  }, [visible, line?.key]);

  if (!line) return null;

  const gross = lineGrossBeforeDiscount(line);

  const computedDiscount = (() => {
    if (kind === 'percent') {
      const pct = parseFloat(percentValue) || 0;
      return Math.min(gross, round2(gross * (pct / 100)));
    }
    return Math.min(gross, parseFloat(fixedValue) || 0);
  })();

  const finalGross = Math.max(0, gross - computedDiscount);
  const isInvalid = computedDiscount < 0
    || (kind === 'percent' && (parseFloat(percentValue) || 0) > 100)
    || (kind === 'fixed' && (parseFloat(fixedValue) || 0) > gross);

  const canApply = !isInvalid && computedDiscount >= 0;
  const hasExisting = line.discount > 0;
  const lineKey = line.key;

  function handleApply() {
    if (!canApply) return;
    if (kind === 'percent') {
      onApply(lineKey, {
        discount: computedDiscount,
        discountPercent: parseFloat(percentValue) || 0,
      });
    } else {
      onApply(lineKey, {
        discount: computedDiscount,
        discountPercent: 0,
      });
    }
  }

  function handleRemove() {
    onApply(lineKey, { discount: 0, discountPercent: 0 });
  }

  return (
    <PosSheet visible={visible} onClose={onClose} title={t('pos.discount.title')} keyboard>
      <ThemedText variant="secondary" numberOfLines={2} style={styles.lead}>
        {line.description}
      </ThemedText>

      <Section>
        <KeyValueRow label={t('pos.discount.lineGross')} value={formatMoney(gross, currency)} tabular />
      </Section>

      <SegmentedControl<DiscountKind>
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
        <AmountField
          suffix={currency}
          value={fixedValue}
          onChangeText={(v) => setFixedValue(sanitizeDecimal(v))}
          placeholder="0.00"
          keyboardType="decimal-pad"
          autoFocus
        />
      )}

      {/* Outcome preview */}
      <Section style={styles.preview}>
        <KeyValueRow
          label={t('pos.discount.discountAmount')}
          value={`−${formatMoney(computedDiscount, currency)}`}
          valueColor="primary"
          tabular
        />
        <KeyValueRow label={t('pos.discount.lineFinal')} value={formatMoney(finalGross, currency)} tabular strong />
      </Section>
      {isInvalid && (
        <ThemedText variant="footnote" color="error" style={styles.note}>{t('pos.discount.invalid')}</ThemedText>
      )}

      <View style={styles.actions}>
        <Button title={t('pos.discount.apply')} onPress={handleApply} disabled={!canApply} fullWidth />
        {hasExisting && (
          <Button
            title={t('pos.discount.remove')}
            icon="trash-outline"
            variant="ghost"
            tone="destructive"
            onPress={handleRemove}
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
