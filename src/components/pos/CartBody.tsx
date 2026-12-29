import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius } from '../../theme';
import { formatMoney } from '../../utils/money';
import { triggerHaptic } from '../../hooks/useHaptic';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { IconButton } from '../ui/IconButton';
import { KeyValueRow } from '../ui/KeyValueRow';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { CartLineRow } from './CartLineRow';
import { rescaleDiscount, type CartLine, type CartTotals } from './types';

export interface CartBodyProps {
  cart: CartLine[];
  totals: CartTotals;
  currency: string;
  onUpdate: (key: string, patch: Partial<CartLine>) => void;
  onRemove: (key: string) => void;
  onCharge: () => void;
  /** Cap on the lines list, for the phone sheet. The tablet panel fills its column instead. */
  linesMaxHeight?: number;
}

interface CartHeaderActionsProps {
  empty: boolean;
  onBulkDiscount: () => void;
  onAddQuick: () => void;
  onClear: () => void;
}

/** Bulk discount, quick add and clear, shared by the phone sheet and the tablet panel. */
export function CartHeaderActions({ empty, onBulkDiscount, onAddQuick, onClear }: CartHeaderActionsProps) {
  const { t } = useTranslation();
  return (
    <>
      {!empty && (
        <IconButton
          icon="pricetags-outline"
          variant="filled"
          size={36}
          onPress={onBulkDiscount}
          accessibilityLabel={t('pos.bulkDiscount.title')}
        />
      )}
      <IconButton
        icon="flash-outline"
        variant="filled"
        size={36}
        onPress={onAddQuick}
        accessibilityLabel={t('pos.quickAdd')}
      />
      {!empty && (
        <IconButton
          icon="trash-outline"
          variant="filled"
          size={36}
          onPress={onClear}
          accessibilityLabel={t('pos.cartClear')}
        />
      )}
    </>
  );
}

interface CartBodyInternalProps extends CartBodyProps {
  onEditDiscount: (line: CartLine) => void;
  onEditPrice: (line: CartLine) => void;
  /** Lines list grows to fill the container. */
  fill?: boolean;
}

/** Cart lines, totals and the charge button. */
export function CartBody(props: CartBodyInternalProps) {
  const { cart, totals, currency, onUpdate, onRemove, onCharge, onEditDiscount, onEditPrice, linesMaxHeight, fill } = props;
  const { colors } = useTheme();
  const { t } = useTranslation();
  const empty = cart.length === 0;

  return (
    <View style={fill ? styles.fill : undefined}>
      {empty ? (
        <View style={fill ? styles.fill : undefined}>
          <EmptyState icon="cart-outline" title={t('pos.cartEmpty')} description={t('pos.cartEmptyHint')} />
        </View>
      ) : (
        <ScrollView
          style={[fill ? styles.fill : null, linesMaxHeight ? { maxHeight: linesMaxHeight } : null]}
          contentContainerStyle={styles.lines}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Section>
            {cart.map((line) => (
              <CartLineRow
                key={line.key}
                line={line}
                currency={currency}
                colors={colors}
                onIncrement={() => {
                  triggerHaptic('selection');
                  const next = rescaleDiscount({ ...line, quantity: line.quantity + 1 });
                  onUpdate(line.key, { quantity: next.quantity, discount: next.discount });
                }}
                onDecrement={() => {
                  triggerHaptic('selection');
                  if (line.quantity <= 1) {
                    onRemove(line.key);
                    return;
                  }
                  const next = rescaleDiscount({ ...line, quantity: line.quantity - 1 });
                  onUpdate(line.key, { quantity: next.quantity, discount: next.discount });
                }}
                onRemove={() => onRemove(line.key)}
                onEditDiscount={() => onEditDiscount(line)}
                onEditPrice={() => onEditPrice(line)}
              />
            ))}
          </Section>
        </ScrollView>
      )}

      <Section style={styles.totals} footer={t('pos.pricesIncludeVat')}>
        <KeyValueRow label={t('common.subtotal')} value={formatMoney(totals.subtotal, currency)} tabular />
        <KeyValueRow label={t('common.vat')} value={formatMoney(totals.vat, currency)} tabular />
        {totals.discountTotal > 0 && (
          <KeyValueRow
            label={t('pos.discount.label')}
            value={`−${formatMoney(totals.discountTotal, currency)}`}
            valueColor="primary"
            tabular
          />
        )}
      </Section>

      <View style={[styles.totalCard, { backgroundColor: colors.primaryTint }]}>
        <ThemedText variant="rowTitle" style={{ color: colors.onPrimaryTint }}>{t('common.total')}</ThemedText>
        <ThemedText variant="title" tabular style={{ color: colors.onPrimaryTint }}>
          {formatMoney(totals.total, currency)}
        </ThemedText>
      </View>

      <Button
        title={empty ? t('pos.charge') : t('pos.chargeAmount', { amount: formatMoney(totals.total, currency) })}
        icon={empty ? undefined : 'arrow-forward'}
        disabled={empty}
        onPress={onCharge}
        fullWidth
        style={styles.charge}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lines: { paddingBottom: spacing.xs },
  totals: { marginTop: spacing.xs },
  totalCard: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
    borderRadius: borderRadius.group,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  charge: { marginTop: spacing.smd },
});
