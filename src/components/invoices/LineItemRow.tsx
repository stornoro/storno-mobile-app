import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { ThemedText } from '../ui/ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { formatAmount } from './lineItems';
import { formatQuantity } from '../../utils/money';

export interface LineItemRowProps {
  description: string;
  quantity: string;
  unitOfMeasure: string;
  unitPrice: string;
  vatRate: string;
  /** Line total, already worked out by the form (its rules differ per document). */
  total: number;
  onPress: () => void;
}

/** One document line as a grouped row: title, "qty × price · VAT" and the line total on the right. */
export function LineItemRow({ description, quantity, unitOfMeasure, unitPrice, vatRate, total, onPress }: LineItemRowProps) {
  const { t } = useTranslation();
  const price = parseFloat(unitPrice) || 0;
  const rate = parseFloat(vatRate);
  const subtitle = `${formatQuantity(quantity)} ${unitOfMeasure} × ${formatAmount(price)} · ${t('common.vat')} ${isNaN(rate) ? 0 : rate}%`;

  return (
    <ListRow
      title={description.trim() || t('invoices.lineDescription')}
      subtitle={subtitle}
      trailing={
        <ThemedText variant="rowTitle" tabular>
          {formatAmount(total)}
        </ThemedText>
      }
      onPress={onPress}
      accessibilityLabel={`${description.trim() || t('invoices.lineDescription')}, ${subtitle}, ${formatAmount(total)}`}
    />
  );
}

/** The "add line" row at the end of a lines section: plus icon, primary colour. */
export function AddLineRow({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('invoices.addLine')}
      style={({ pressed }) => [styles.add, pressed && { backgroundColor: colors.surfaceVariant }]}
    >
      <Icon name="add" size={iconSizes.lg} color={colors.primaryText} />
      <ThemedText variant="rowTitle" color="primary">
        {t('invoices.addLine')}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
});
