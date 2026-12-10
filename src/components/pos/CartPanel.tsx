import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius } from '../../theme';
import { ThemedText } from '../ui/ThemedText';
import { CartBody, CartHeaderActions } from './CartBody';
import type { CartLine, CartTotals } from './types';

interface CartPanelProps {
  cart: CartLine[];
  totals: CartTotals;
  currency: string;
  onUpdate: (key: string, patch: Partial<CartLine>) => void;
  onRemove: (key: string) => void;
  onCharge: () => void;
  onClear: () => void;
  onAddQuick: () => void;
  onEditDiscount: (line: CartLine) => void;
  onEditPrice: (line: CartLine) => void;
  onBulkDiscount: () => void;
}

export function CartPanel(props: CartPanelProps) {
  const { cart, totals, onClear, onAddQuick, onBulkDiscount } = props;
  const { colors } = useTheme();
  const { t } = useTranslation();

  const empty = cart.length === 0;

  return (
    <View style={[styles.panel, { backgroundColor: colors.groupedBackground }]}>
      <View style={styles.headerRow}>
        <View style={styles.flex}>
          <ThemedText variant="sectionTitle" accessibilityRole="header">{t('pos.cart')}</ThemedText>
          {!empty && (
            <ThemedText variant="footnote">
              {totals.itemCount === 1
                ? t('pos.cartItem', { count: 1 })
                : t('pos.cartItem_other', { count: totals.itemCount })}
            </ThemedText>
          )}
        </View>
        <View style={styles.headerActions}>
          <CartHeaderActions
            empty={empty}
            onBulkDiscount={onBulkDiscount}
            onAddQuick={onAddQuick}
            onClear={onClear}
          />
        </View>
      </View>

      <CartBody
        cart={cart}
        totals={totals}
        currency={props.currency}
        onUpdate={props.onUpdate}
        onRemove={props.onRemove}
        onCharge={props.onCharge}
        onEditDiscount={props.onEditDiscount}
        onEditPrice={props.onEditPrice}
        fill
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
  },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
