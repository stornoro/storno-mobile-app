import React from 'react';
import { useTranslation } from 'react-i18next';

import { PosSheet } from './PosSheet';
import { CartBody, CartHeaderActions } from './CartBody';
import type { CartLine, CartTotals } from './types';

interface CartSheetProps {
  visible: boolean;
  onClose: () => void;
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

export function CartSheet(props: CartSheetProps) {
  const {
    visible,
    onClose,
    cart,
    totals,
    currency,
    onUpdate,
    onRemove,
    onCharge,
    onClear,
    onAddQuick,
    onEditDiscount,
    onEditPrice,
    onBulkDiscount,
  } = props;
  const { t } = useTranslation();

  const empty = cart.length === 0;

  return (
    <PosSheet
      visible={visible}
      onClose={onClose}
      title={t('pos.cart')}
      maxHeight="85%"
      actions={
        <CartHeaderActions
          empty={empty}
          onBulkDiscount={onBulkDiscount}
          onAddQuick={onAddQuick}
          onClear={onClear}
        />
      }
    >
      <CartBody
        cart={cart}
        totals={totals}
        currency={currency}
        onUpdate={onUpdate}
        onRemove={onRemove}
        onCharge={onCharge}
        onEditDiscount={onEditDiscount}
        onEditPrice={onEditPrice}
        linesMaxHeight={360}
      />
    </PosSheet>
  );
}
