import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing } from '../../theme';
import { formatMoney, sanitizeDecimal } from '../../utils/money';
import { Button } from '../ui/Button';
import { KeyValueRow } from '../ui/KeyValueRow';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { AmountField } from './AmountField';
import { PosSheet } from './PosSheet';
import type { CartLine } from './types';

interface EditPriceSheetProps {
  visible: boolean;
  line: CartLine | null;
  currency: string;
  onClose: () => void;
  onApply: (key: string, newUnitPrice: number) => void;
}

export function EditPriceSheet(props: EditPriceSheetProps) {
  const { visible, line, currency, onClose, onApply } = props;
  const { t } = useTranslation();

  const [value, setValue] = useState<string>('');

  useEffect(() => {
    if (!visible || !line) return;
    setValue(line.unitPrice.toFixed(2));
  }, [visible, line?.key]);

  if (!line) return null;

  const lineKey = line.key;
  const originalPrice = line.unitPrice;
  const parsed = parseFloat(value);
  const newPrice = isNaN(parsed) ? 0 : parsed;
  const newLineTotal = newPrice * line.quantity;
  const isInvalid = newPrice < 0;
  const canApply = !isInvalid && value.trim().length > 0;

  function handleApply() {
    if (!canApply) return;
    onApply(lineKey, newPrice);
  }

  function handleReset() {
    onApply(lineKey, originalPrice);
  }

  return (
    <PosSheet visible={visible} onClose={onClose} title={t('pos.editPrice.title')} keyboard>
      <ThemedText variant="secondary" numberOfLines={2} style={styles.lead}>
        {line.description}
      </ThemedText>

      <Section>
        <KeyValueRow label={t('pos.editPrice.original')} value={formatMoney(originalPrice, currency)} tabular />
      </Section>

      <ThemedText variant="groupLabel" style={styles.fieldLabel}>{t('pos.editPrice.newPrice')}</ThemedText>
      <AmountField
        suffix={currency}
        accessibilityLabel={t('pos.editPrice.newPrice')}
        value={value}
        onChangeText={(v) => setValue(sanitizeDecimal(v))}
        placeholder="0.00"
        keyboardType="decimal-pad"
        autoFocus
        selectTextOnFocus
      />

      <Section style={styles.preview}>
        <KeyValueRow
          label={t('pos.editPrice.lineTotal', { quantity: line.quantity })}
          value={formatMoney(newLineTotal, currency)}
          tabular
          strong
        />
      </Section>
      {line.discount > 0 && (
        <ThemedText variant="footnote" color="warning" style={styles.note}>
          {t('pos.editPrice.discountRescaled')}
        </ThemedText>
      )}
      {isInvalid && (
        <ThemedText variant="footnote" color="error" style={styles.note}>{t('pos.editPrice.invalid')}</ThemedText>
      )}

      <View style={styles.actions}>
        <Button title={t('pos.discount.apply')} onPress={handleApply} disabled={!canApply} fullWidth />
        {Math.abs(newPrice - originalPrice) > 0.0001 && (
          <Button
            title={t('pos.editPrice.reset')}
            icon="refresh-outline"
            variant="ghost"
            onPress={handleReset}
            fullWidth
          />
        )}
      </View>
    </PosSheet>
  );
}

const styles = StyleSheet.create({
  lead: { marginBottom: spacing.smd },
  fieldLabel: { marginTop: spacing.md, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  preview: { marginTop: spacing.md },
  note: { marginTop: spacing.sm, marginHorizontal: spacing.md },
  actions: { marginTop: spacing.md, gap: spacing.xs },
});
