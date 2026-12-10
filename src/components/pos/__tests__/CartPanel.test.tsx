/**
 * Tests for CartPanel — the tablet always-visible inline cart component.
 *
 * Covered (9 cases):
 *  1.  Empty state: empty-state icon + title rendered; bulk-discount and trash
 *      NOT rendered; quick-add IS rendered
 *  2.  Non-empty: bulk-discount visible; trash visible; charge enabled;
 *      item-count caption renders
 *  3.  Quick-add button → onAddQuick called
 *  4.  Bulk-discount button → onBulkDiscount called
 *  5.  Clear (trash) button → onClear called
 *  6.  Charge button with non-empty cart → onCharge called
 *  7.  Discount totals row appears only when totals.discountTotal > 0
 *  8.  Singular / plural item count label (pos.cartItem vs pos.cartItem_other)
 *  9.  Charge button label: pos.charge when empty; pos.chargeAmount when
 *      non-empty (with formatted total interpolated)
 */

import './setup'; // @expo/vector-icons mock — must be first

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { CartPanel } from '../CartPanel';
import type { CartLine, CartTotals } from '../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

let keyCounter = 0;

function makeLine(over: Partial<CartLine> = {}): CartLine {
  keyCounter += 1;
  return {
    key: 'l-' + keyCounter,
    description: 'Test',
    quantity: 1,
    unitPrice: 10,
    vatRate: '19',
    vatCategoryCode: 'S',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    ...over,
  };
}

function makeTotals(over: Partial<CartTotals> = {}): CartTotals {
  return { subtotal: 0, vat: 0, total: 0, itemCount: 0, discountTotal: 0, ...over };
}

// ---------------------------------------------------------------------------
// Render helper
// ---------------------------------------------------------------------------

interface RenderOpts {
  cart?: CartLine[];
  totals?: CartTotals;
  currency?: string;
  onUpdate?: jest.Mock;
  onRemove?: jest.Mock;
  onCharge?: jest.Mock;
  onClear?: jest.Mock;
  onAddQuick?: jest.Mock;
  onEditDiscount?: jest.Mock;
  onEditPrice?: jest.Mock;
  onBulkDiscount?: jest.Mock;
}

function renderPanel(opts: RenderOpts = {}) {
  const handlers = {
    onUpdate: opts.onUpdate ?? jest.fn(),
    onRemove: opts.onRemove ?? jest.fn(),
    onCharge: opts.onCharge ?? jest.fn(),
    onClear: opts.onClear ?? jest.fn(),
    onAddQuick: opts.onAddQuick ?? jest.fn(),
    onEditDiscount: opts.onEditDiscount ?? jest.fn(),
    onEditPrice: opts.onEditPrice ?? jest.fn(),
    onBulkDiscount: opts.onBulkDiscount ?? jest.fn(),
  };

  render(
    <CartPanel
      cart={opts.cart ?? []}
      totals={opts.totals ?? makeTotals()}
      currency={opts.currency ?? 'RON'}
      {...handlers}
    />,
  );

  return { handlers };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getChargeButton() {
  return screen.getByRole('button', { name: /^pos\.charge/ });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('CartPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    keyCounter = 0;
  });

  // -------------------------------------------------------------------------
  // 1. Empty state
  // -------------------------------------------------------------------------
  it('renders empty-state icon and title; quick-add visible; bulk-discount and trash absent', () => {
    renderPanel({ cart: [] });

    // Empty-state
    expect(screen.getByTestId('icon-cart-outline')).toBeTruthy();
    expect(screen.getByText('pos.cartEmpty')).toBeTruthy();
    expect(screen.getByText('pos.cartEmptyHint')).toBeTruthy();

    // quick-add always visible
    expect(screen.getByTestId('icon-flash-outline')).toBeTruthy();

    // bulk-discount and trash only when cart non-empty
    expect(screen.queryByTestId('icon-pricetags-outline')).toBeNull();
    expect(screen.queryByTestId('icon-trash-outline')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 2. Non-empty cart
  // -------------------------------------------------------------------------
  it('shows bulk-discount and trash; enables charge button; renders item-count caption', () => {
    const line = makeLine({ quantity: 2, unitPrice: 10 });
    renderPanel({
      cart: [line],
      totals: makeTotals({ total: 20, itemCount: 2 }),
    });

    // Empty state must not appear
    expect(screen.queryByText('pos.cartEmpty')).toBeNull();

    // Header buttons that only appear with items
    expect(screen.getByTestId('icon-pricetags-outline')).toBeTruthy();
    expect(screen.getByTestId('icon-trash-outline')).toBeTruthy();

    // quick-add still visible
    expect(screen.getByTestId('icon-flash-outline')).toBeTruthy();

    // Charge button enabled
    const chargeBtn = getChargeButton();
    expect(chargeBtn).toBeTruthy();
    expect(chargeBtn!.props.accessibilityState.disabled).toBe(false);

    // Item-count caption (plural because itemCount=2)
    expect(screen.getByText('pos.cartItem_other')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 3. Quick-add button → onAddQuick called
  // -------------------------------------------------------------------------
  it('calls onAddQuick when the quick-add (flash) header button is pressed', () => {
    const onAddQuick = jest.fn();
    renderPanel({ onAddQuick });

    fireEvent.press(screen.getByTestId('icon-flash-outline'));

    expect(onAddQuick).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 4. Bulk-discount button → onBulkDiscount called
  // -------------------------------------------------------------------------
  it('calls onBulkDiscount when the pricetags header button is pressed', () => {
    const onBulkDiscount = jest.fn();
    renderPanel({
      cart: [makeLine()],
      totals: makeTotals({ itemCount: 1, total: 10 }),
      onBulkDiscount,
    });

    fireEvent.press(screen.getByTestId('icon-pricetags-outline'));

    expect(onBulkDiscount).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 5. Clear (trash) button → onClear called
  // -------------------------------------------------------------------------
  it('calls onClear when the trash header button is pressed', () => {
    const onClear = jest.fn();
    renderPanel({
      cart: [makeLine()],
      totals: makeTotals({ itemCount: 1, total: 10 }),
      onClear,
    });

    fireEvent.press(screen.getByTestId('icon-trash-outline'));

    expect(onClear).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 6. Charge button with non-empty cart → onCharge called
  // -------------------------------------------------------------------------
  it('calls onCharge when the charge button is pressed with a non-empty cart', () => {
    const onCharge = jest.fn();
    renderPanel({
      cart: [makeLine({ quantity: 1, unitPrice: 10 })],
      totals: makeTotals({ total: 10, itemCount: 1 }),
      onCharge,
    });

    const chargeBtn = getChargeButton();
    expect(chargeBtn).toBeTruthy();
    fireEvent.press(chargeBtn!);

    expect(onCharge).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 7. Discount totals row appears only when discountTotal > 0
  // -------------------------------------------------------------------------
  it('renders the discount totals row only when discountTotal > 0', () => {
    const lineWithDiscount = makeLine({ quantity: 1, unitPrice: 10, discount: 2, discountPercent: 20 });

    // With discount
    const { unmount } = render(
      <CartPanel
        cart={[lineWithDiscount]}
        totals={makeTotals({ subtotal: 6.72, vat: 1.28, total: 8, discountTotal: 2, itemCount: 1 })}
        currency="RON"
        onUpdate={jest.fn()}
        onRemove={jest.fn()}
        onCharge={jest.fn()}
        onClear={jest.fn()}
        onAddQuick={jest.fn()}
        onEditDiscount={jest.fn()}
        onEditPrice={jest.fn()}
        onBulkDiscount={jest.fn()}
      />,
    );

    expect(screen.getByText('pos.discount.label')).toBeTruthy();
    unmount();

    // Without discount
    render(
      <CartPanel
        cart={[makeLine()]}
        totals={makeTotals({ subtotal: 8.4, vat: 1.6, total: 10, discountTotal: 0, itemCount: 1 })}
        currency="RON"
        onUpdate={jest.fn()}
        onRemove={jest.fn()}
        onCharge={jest.fn()}
        onClear={jest.fn()}
        onAddQuick={jest.fn()}
        onEditDiscount={jest.fn()}
        onEditPrice={jest.fn()}
        onBulkDiscount={jest.fn()}
      />,
    );

    expect(screen.queryByText('pos.discount.label')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 8. Singular / plural item-count caption
  // -------------------------------------------------------------------------
  it('uses pos.cartItem (singular) when itemCount=1 and pos.cartItem_other when itemCount>1', () => {
    // Singular — itemCount=1
    const { unmount } = render(
      <CartPanel
        cart={[makeLine({ quantity: 1, unitPrice: 10 })]}
        totals={makeTotals({ total: 10, itemCount: 1 })}
        currency="RON"
        onUpdate={jest.fn()}
        onRemove={jest.fn()}
        onCharge={jest.fn()}
        onClear={jest.fn()}
        onAddQuick={jest.fn()}
        onEditDiscount={jest.fn()}
        onEditPrice={jest.fn()}
        onBulkDiscount={jest.fn()}
      />,
    );

    // The source code uses t('pos.cartItem', { count: 1 }) for singular
    // The i18n mock returns 'pos.cartItem' with {{count}} interpolated → 'pos.cartItem'
    expect(screen.getByText('pos.cartItem')).toBeTruthy();
    expect(screen.queryByText('pos.cartItem_other')).toBeNull();
    unmount();

    // Plural — itemCount=3
    render(
      <CartPanel
        cart={[makeLine({ quantity: 3, unitPrice: 10 })]}
        totals={makeTotals({ total: 30, itemCount: 3 })}
        currency="RON"
        onUpdate={jest.fn()}
        onRemove={jest.fn()}
        onCharge={jest.fn()}
        onClear={jest.fn()}
        onAddQuick={jest.fn()}
        onEditDiscount={jest.fn()}
        onEditPrice={jest.fn()}
        onBulkDiscount={jest.fn()}
      />,
    );

    expect(screen.queryByText('pos.cartItem')).toBeNull();
    expect(screen.getByText('pos.cartItem_other')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 9. Charge button label: pos.charge when empty; pos.chargeAmount when non-empty
  // -------------------------------------------------------------------------
  it('shows pos.charge label when cart is empty and pos.chargeAmount when non-empty', () => {
    // Empty cart → pos.charge
    const { unmount } = render(
      <CartPanel
        cart={[]}
        totals={makeTotals()}
        currency="RON"
        onUpdate={jest.fn()}
        onRemove={jest.fn()}
        onCharge={jest.fn()}
        onClear={jest.fn()}
        onAddQuick={jest.fn()}
        onEditDiscount={jest.fn()}
        onEditPrice={jest.fn()}
        onBulkDiscount={jest.fn()}
      />,
    );

    expect(screen.getByText('pos.charge')).toBeTruthy();
    expect(screen.queryByText('pos.chargeAmount')).toBeNull();
    unmount();

    // Non-empty cart → pos.chargeAmount (i18n mock returns key with {{amount}} replaced)
    render(
      <CartPanel
        cart={[makeLine({ quantity: 2, unitPrice: 10 })]}
        totals={makeTotals({ total: 20, itemCount: 2 })}
        currency="RON"
        onUpdate={jest.fn()}
        onRemove={jest.fn()}
        onCharge={jest.fn()}
        onClear={jest.fn()}
        onAddQuick={jest.fn()}
        onEditDiscount={jest.fn()}
        onEditPrice={jest.fn()}
        onBulkDiscount={jest.fn()}
      />,
    );

    expect(screen.queryByText('pos.charge')).toBeNull();
    expect(screen.getByText('pos.chargeAmount')).toBeTruthy();
  });
});
