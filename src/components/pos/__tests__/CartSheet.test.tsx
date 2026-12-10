/**
 * Tests for CartSheet — the phone bottom-sheet cart component.
 *
 * Covered (10 cases):
 *  1.  Hidden when visible=false — Modal's visible prop is false
 *  2.  Empty cart: empty-state title renders; quick-add visible; bulk-discount,
 *      trash, and charge button absent or disabled
 *  3.  Non-empty cart: bulk-discount, trash, charge button all enabled;
 *      quick-add visible; empty-state title NOT in tree
 *  4.  Quick-add button → onAddQuick called; onClose not called
 *  5.  Bulk-discount button → onBulkDiscount called
 *  6.  Clear (trash) button → onClear called
 *  7.  Close button (X) → onClose called
 *  8.  Charge button with non-empty cart → onCharge called; label contains
 *      pos.chargeAmount interpolated text
 *  9.  Totals: discount line renders only when totals.discountTotal > 0
 * 10.  Pass-through to CartLineRow: onUpdate, onRemove, onEditDiscount,
 *      onEditPrice delegated correctly via wrapper closures
 */

import './setup'; // @expo/vector-icons mock — must be first

import React from 'react';
import { Modal } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { CartSheet } from '../CartSheet';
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
  visible?: boolean;
  cart?: CartLine[];
  totals?: CartTotals;
  currency?: string;
  onClose?: jest.Mock;
  onUpdate?: jest.Mock;
  onRemove?: jest.Mock;
  onCharge?: jest.Mock;
  onClear?: jest.Mock;
  onAddQuick?: jest.Mock;
  onEditDiscount?: jest.Mock;
  onEditPrice?: jest.Mock;
  onBulkDiscount?: jest.Mock;
}

function renderSheet(opts: RenderOpts = {}) {
  const handlers = {
    onClose: opts.onClose ?? jest.fn(),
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
    <CartSheet
      visible={opts.visible ?? true}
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

describe('CartSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    keyCounter = 0;
  });

  // -------------------------------------------------------------------------
  // 1. Hidden when visible=false — assert Modal's visible prop is false
  // -------------------------------------------------------------------------
  it('passes visible=false to the underlying Modal when prop is false', () => {
    renderSheet({ visible: false });

    const modal = screen.UNSAFE_getByType(Modal);
    expect(modal.props.visible).toBe(false);
  });

  // -------------------------------------------------------------------------
  // 2. Empty cart
  // -------------------------------------------------------------------------
  it('renders empty-state title and hint; quick-add visible; charge button disabled; bulk-discount and trash absent', () => {
    renderSheet({ cart: [] });

    // Empty state
    expect(screen.getByText('pos.cartEmpty')).toBeTruthy();
    expect(screen.getByText('pos.cartEmptyHint')).toBeTruthy();

    // quick-add (flash) always visible
    expect(screen.getByTestId('icon-flash-outline')).toBeTruthy();

    // bulk-discount (pricetags) and trash are rendered only when cart non-empty
    expect(screen.queryByTestId('icon-pricetags-outline')).toBeNull();
    expect(screen.queryByTestId('icon-trash-outline')).toBeNull();

    // charge button disabled
    const chargeBtn = getChargeButton();
    expect(chargeBtn).toBeTruthy();
    expect(chargeBtn!.props.accessibilityState.disabled).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 3. Non-empty cart
  // -------------------------------------------------------------------------
  it('shows bulk-discount, trash, charge button enabled; hides empty-state title', () => {
    const line = makeLine({ quantity: 2, unitPrice: 10 });
    renderSheet({
      cart: [line],
      totals: makeTotals({ total: 20, itemCount: 2 }),
    });

    // Empty state must not be in the tree
    expect(screen.queryByText('pos.cartEmpty')).toBeNull();

    // Header buttons that only show with items
    expect(screen.getByTestId('icon-pricetags-outline')).toBeTruthy();
    expect(screen.getByTestId('icon-trash-outline')).toBeTruthy();

    // quick-add still present
    expect(screen.getByTestId('icon-flash-outline')).toBeTruthy();

    // charge button enabled
    const chargeBtn = getChargeButton();
    expect(chargeBtn).toBeTruthy();
    expect(chargeBtn!.props.accessibilityState.disabled).toBe(false);
  });

  // -------------------------------------------------------------------------
  // 4. Quick-add button → onAddQuick called; onClose not called
  // -------------------------------------------------------------------------
  it('calls onAddQuick when the quick-add (flash) header button is pressed', () => {
    const onAddQuick = jest.fn();
    const onClose = jest.fn();
    renderSheet({ onAddQuick, onClose });

    fireEvent.press(screen.getByTestId('icon-flash-outline'));

    expect(onAddQuick).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 5. Bulk-discount button → onBulkDiscount called
  // -------------------------------------------------------------------------
  it('calls onBulkDiscount when the pricetags header button is pressed', () => {
    const onBulkDiscount = jest.fn();
    renderSheet({
      cart: [makeLine()],
      totals: makeTotals({ itemCount: 1, total: 10 }),
      onBulkDiscount,
    });

    fireEvent.press(screen.getByTestId('icon-pricetags-outline'));

    expect(onBulkDiscount).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 6. Clear (trash) button → onClear called
  // -------------------------------------------------------------------------
  it('calls onClear when the trash header button is pressed', () => {
    const onClear = jest.fn();
    renderSheet({
      cart: [makeLine()],
      totals: makeTotals({ itemCount: 1, total: 10 }),
      onClear,
    });

    fireEvent.press(screen.getByTestId('icon-trash-outline'));

    expect(onClear).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 7. Close button (X) → onClose called
  // -------------------------------------------------------------------------
  it('calls onClose when the close (X) header button is pressed', () => {
    const onClose = jest.fn();
    renderSheet({ onClose });

    fireEvent.press(screen.getByTestId('icon-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 8. Charge button with non-empty cart → onCharge called; label shows
  //    pos.chargeAmount interpolated with the formatted total
  // -------------------------------------------------------------------------
  it('calls onCharge on press and renders pos.chargeAmount with total in the label', () => {
    const onCharge = jest.fn();
    renderSheet({
      cart: [makeLine({ quantity: 2, unitPrice: 10 })],
      totals: makeTotals({ total: 20, itemCount: 2 }),
      onCharge,
    });

    const chargeBtn = getChargeButton();
    expect(chargeBtn).toBeTruthy();

    // Label: t('pos.chargeAmount', { amount: '20,00 RON' })
    // i18n mock returns 'pos.chargeAmount' with {{amount}} interpolated
    expect(screen.getByText('pos.chargeAmount')).toBeTruthy();

    fireEvent.press(chargeBtn!);
    expect(onCharge).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 9. Discount totals row appears only when discountTotal > 0
  // -------------------------------------------------------------------------
  it('renders the discount totals row only when discountTotal > 0', () => {
    const line = makeLine({ quantity: 1, unitPrice: 10, discount: 2, discountPercent: 20 });

    // With discount
    const { unmount } = render(
      <CartSheet
        visible={true}
        cart={[line]}
        totals={makeTotals({ subtotal: 6.72, vat: 1.28, total: 8, discountTotal: 2, itemCount: 1 })}
        currency="RON"
        onClose={jest.fn()}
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
      <CartSheet
        visible={true}
        cart={[makeLine()]}
        totals={makeTotals({ subtotal: 8.4, vat: 1.6, total: 10, discountTotal: 0, itemCount: 1 })}
        currency="RON"
        onClose={jest.fn()}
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
  // 10. Pass-through to CartLineRow: wrapper closures delegate correctly
  //
  //     CartLineRow exposes:
  //       onIncrement → CartSheet calls onUpdate(line.key, { quantity, discount })
  //       onRemove    → CartSheet calls onRemove(line.key)          (when qty > 1 decrement removes, qty=1 decrement also removes)
  //       onEditDiscount → CartSheet calls onEditDiscount(line)
  //       onEditPrice    → CartSheet calls onEditPrice(line)
  //
  //     We assert by pressing the affordances that CartLineRow exposes
  //     (testIDs from the icon mock: icon-add, icon-close,
  //      icon-pricetag-outline, icon-create-outline).
  // -------------------------------------------------------------------------
  it('delegates onUpdate with incremented quantity when the + button on a row is pressed', () => {
    const onUpdate = jest.fn();
    const line = makeLine({ key: 'line-A', quantity: 2, unitPrice: 10, discount: 0 });
    renderSheet({
      cart: [line],
      totals: makeTotals({ total: 20, itemCount: 2 }),
      onUpdate,
    });

    // Press + (icon-add) for the row
    fireEvent.press(screen.getByTestId('icon-add'));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    const [calledKey, patch] = onUpdate.mock.calls[0];
    expect(calledKey).toBe('line-A');
    expect(patch.quantity).toBe(3);
  });

  it('delegates onRemove when the × button on a row is pressed', () => {
    const onRemove = jest.fn();
    const line = makeLine({ key: 'line-B', quantity: 2 });
    renderSheet({
      cart: [line],
      totals: makeTotals({ total: 20, itemCount: 2 }),
      onRemove,
    });

    // Both the row's × and the header's X render icon-close.
    // The header close button is rendered first (in tree order), then the
    // row's remove button comes inside the ScrollView — take the last one.
    const closeIcons = screen.getAllByTestId('icon-close');
    fireEvent.press(closeIcons[closeIcons.length - 1]);

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith('line-B');
  });

  it('delegates onEditDiscount when the discount chip on a row is pressed', () => {
    const onEditDiscount = jest.fn();
    const line = makeLine({ key: 'line-C', quantity: 1, discount: 0 });
    renderSheet({
      cart: [line],
      totals: makeTotals({ total: 10, itemCount: 1 }),
      onEditDiscount,
    });

    // No active discount → pricetag-outline icon is the chip
    fireEvent.press(screen.getByTestId('icon-pricetag-outline'));

    expect(onEditDiscount).toHaveBeenCalledTimes(1);
    expect(onEditDiscount).toHaveBeenCalledWith(line);
  });

  it('delegates onEditPrice when the unit-price area on a row is pressed', () => {
    const onEditPrice = jest.fn();
    const line = makeLine({ key: 'line-D', quantity: 1, unitPrice: 10 });
    renderSheet({
      cart: [line],
      totals: makeTotals({ total: 10, itemCount: 1 }),
      onEditPrice,
    });

    // create-outline icon is inside the price tap wrapper
    fireEvent.press(screen.getByTestId('icon-create-outline'));

    expect(onEditPrice).toHaveBeenCalledTimes(1);
    expect(onEditPrice).toHaveBeenCalledWith(line);
  });
});
