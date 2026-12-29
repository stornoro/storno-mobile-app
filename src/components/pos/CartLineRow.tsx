import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { formatMoney, formatVatRate } from '../../utils/money';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { IconButton } from '../ui/IconButton';
import { ThemedText } from '../ui/ThemedText';
import type { CartLine } from './types';
import { lineGrossAfterDiscount, lineGrossBeforeDiscount } from './types';

interface CartLineRowProps {
  line: CartLine;
  currency: string;
  colors: ThemeColors;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
  onEditDiscount: () => void;
  onEditPrice: () => void;
}

/** One cart line. Meant to sit inside a Section, which draws the separators. */
export function CartLineRow({
  line,
  currency,
  colors,
  onIncrement,
  onDecrement,
  onRemove,
  onEditDiscount,
  onEditPrice,
}: CartLineRowProps) {
  const { t, i18n } = useTranslation();
  const gross = lineGrossBeforeDiscount(line);
  const lineTotal = lineGrossAfterDiscount(line);
  const hasDiscount = line.discount > 0;

  const discountLabel = hasDiscount
    ? line.discountPercent > 0
      ? `−${line.discountPercent}%`
      : `−${formatMoney(line.discount, currency)}`
    : null;

  // SGR managed deposit line: info-only, kept in step with its source products
  // by the cart logic, so it cannot be edited or removed on its own.
  if (line.sgrManaged) {
    return (
      <View style={[styles.row, styles.sgrRow]}>
        <Ionicons name="leaf-outline" size={16} color={colors.success} />
        <View style={styles.flex}>
          <ThemedText variant="bodyMedium" color="success" numberOfLines={1}>{line.description}</ThemedText>
          <ThemedText variant="footnote" tabular>
            {line.quantity} × {formatMoney(line.unitPrice, currency)}
          </ThemedText>
        </View>
        <ThemedText variant="rowTitle" color="success" tabular>{formatMoney(lineTotal, currency)}</ThemedText>
      </View>
    );
  }

  const atMinimum = line.quantity <= 1;

  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <ThemedText variant="rowTitle" numberOfLines={2} style={styles.flex}>
          {line.description}
        </ThemedText>
        <View style={styles.totalCol}>
          <ThemedText variant="rowTitle" tabular>{formatMoney(lineTotal, currency)}</ThemedText>
          {hasDiscount && (
            <ThemedText variant="footnote" tabular style={styles.struck}>{formatMoney(gross, currency)}</ThemedText>
          )}
        </View>
      </View>

      <View style={styles.bottom}>
        <View style={[styles.meta, styles.flex]}>
          <Button
            title={formatMoney(line.unitPrice, currency)}
            variant="ghost"
            size="sm"
            icon="create-outline"
            onPress={onEditPrice}
            style={styles.priceBtn}
          />
          <ThemedText variant="footnote">· {formatVatRate(line.vatRate, i18n.language)} {t('common.vat')}</ThemedText>
          {hasDiscount ? (
            <Chip selected icon="pricetag" label={discountLabel ?? ''} onPress={onEditDiscount} />
          ) : (
            <IconButton
              icon="pricetag-outline"
              size={36}
              onPress={onEditDiscount}
              accessibilityLabel={t('pos.discount.title')}
            />
          )}
        </View>

        <View style={[styles.stepper, { backgroundColor: colors.groupedBackground }]}>
          <IconButton
            icon="remove"
            size={36}
            onPress={onDecrement}
            disabled={atMinimum}
            accessibilityLabel={t('pos.qtyDecrease')}
          />
          <ThemedText variant="rowTitle" tabular style={styles.qty}>{line.quantity}</ThemedText>
          <IconButton
            icon="add"
            size={36}
            onPress={onIncrement}
            accessibilityLabel={t('pos.qtyIncrease')}
          />
        </View>
        <IconButton
          icon="close"
          size={36}
          onPress={onRemove}
          accessibilityLabel={t('pos.removeItem')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  sgrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
  },
  flex: { flex: 1, minWidth: 0 },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.smd,
  },
  totalCol: { alignItems: 'flex-end' },
  struck: { textDecorationLine: 'line-through' },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  priceBtn: { paddingHorizontal: spacing.xs },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.md,
  },
  qty: { minWidth: 24, textAlign: 'center' },
});
