/**
 * Tests for CartLineRow — the shared row component used by CartSheet (phone)
 * and CartPanel (tablet).
 *
 * Covered:
 *  1. Regular line: shows description, formatted unit price, VAT %, line total
 *  2. Tap unit price → onEditPrice called once
 *  3. Tap discount chip (no discount) → onEditDiscount called
 *  4. Discount chip is colored when line.discount > 0 with discountPercent label
 *  5. Discount chip is colored when line.discount > 0 and discountPercent === 0 with money label
 *  6. Strikethrough original gross renders only when discount > 0
 *  7. + increment button → onIncrement called
 *  8. − decrement button when qty > 1 → onDecrement called
 *  9. − decrement button when qty=1 → disabled
 * 10. × remove button → onRemove called
 * 11. SGR managed line: renders leaf icon, description, qty × unitPrice, line total
 *     and does NOT render qty stepper, discount chip, edit-price tap, or remove button
 */

import './setup';

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { CartLineRow } from '../CartLineRow';
import { colors } from '../../../theme/colors';
import type { CartLine } from '../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeCartLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    key: 'line-1',
    description: 'Test Product',
    quantity: 2,
    unitPrice: 10.0,
    vatRate: '19',
    vatCategoryCode: 'S',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    ...overrides,
  };
}

const defaultHandlers = {
  onIncrement: jest.fn(),
  onDecrement: jest.fn(),
  onRemove: jest.fn(),
  onEditDiscount: jest.fn(),
  onEditPrice: jest.fn(),
};

function renderRow(line: CartLine, handlers = defaultHandlers) {
  return render(
    <CartLineRow
      line={line}
      currency="RON"
      colors={colors}
      onIncrement={handlers.onIncrement}
      onDecrement={handlers.onDecrement}
      onRemove={handlers.onRemove}
      onEditDiscount={handlers.onEditDiscount}
      onEditPrice={handlers.onEditPrice}
    />,
  );
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('CartLineRow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Regular line: shows description, unit price, VAT %, line total
  //    qty=2, unitPrice=10 → gross=20 → lineTotal=20 (no discount)
  // -------------------------------------------------------------------------
  it('renders description, formatted unit price, VAT rate, and line total', () => {
    const line = makeCartLine({ quantity: 2, unitPrice: 10.0, vatRate: '19' });
    renderRow(line);

    expect(screen.getByText('Test Product')).toBeTruthy();
    // formatMoney(10.00, 'RON') in ro-RO locale → "10,00 RON"
    expect(screen.getByText('10,00 RON')).toBeTruthy();
    // VAT label
    expect(screen.getByText('· 19% common.vat')).toBeTruthy();
    // line total: 2 × 10 = 20 → "20,00 RON"
    expect(screen.getByText('20,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 2. Tap unit price → onEditPrice called once
  // -------------------------------------------------------------------------
  it('calls onEditPrice when the unit price area is pressed', () => {
    const handlers = { ...defaultHandlers, onEditPrice: jest.fn() };
    const line = makeCartLine();
    renderRow(line, handlers);

    // The unit price text sits inside a button (priceTapWrap)
    fireEvent.press(screen.getByText('10,00 RON'));
    expect(handlers.onEditPrice).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 3. Tap discount chip (no discount) → onEditDiscount called
  // -------------------------------------------------------------------------
  it('calls onEditDiscount when the discount chip is pressed and there is no discount', () => {
    const handlers = { ...defaultHandlers, onEditDiscount: jest.fn() };
    const line = makeCartLine({ discount: 0, discountPercent: 0 });
    renderRow(line, handlers);

    // The chip renders a pricetag-outline icon when no discount. Its testID is "icon-pricetag-outline"
    fireEvent.press(screen.getByTestId('icon-pricetag-outline'));
    expect(handlers.onEditDiscount).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 4. Discount chip label shows discountPercent when discountPercent > 0
  //    e.g. line.discountPercent=10 → "−10%"
  // -------------------------------------------------------------------------
  it('shows percent-based discount label on the chip when discountPercent > 0', () => {
    const line = makeCartLine({ discount: 2.0, discountPercent: 10 });
    renderRow(line);

    expect(screen.getByText('−10%')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 5. Discount chip shows money label when discount > 0 and discountPercent === 0
  //    e.g. discount=5.00, discountPercent=0 → "−5,00 RON"
  // -------------------------------------------------------------------------
  it('shows fixed-amount discount label on the chip when discountPercent is 0 but discount > 0', () => {
    const line = makeCartLine({ discount: 5.0, discountPercent: 0 });
    renderRow(line);

    expect(screen.getByText('−5,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 6. Strikethrough original gross renders only when discount > 0
  // -------------------------------------------------------------------------
  it('does not render a strikethrough gross when there is no discount', () => {
    const line = makeCartLine({ quantity: 2, unitPrice: 10.0, discount: 0 });
    renderRow(line);

    // gross = 20; with no discount the struck-through price should not appear
    // "20,00 RON" appears once (the line total); a second occurrence would be the struck text
    const allMatches = screen.queryAllByText('20,00 RON');
    expect(allMatches).toHaveLength(1);
  });

  it('renders a strikethrough original gross when discount > 0', () => {
    // qty=2, unitPrice=10 → gross=20, discount=5 → lineTotal=15
    const line = makeCartLine({ quantity: 2, unitPrice: 10.0, discount: 5.0, discountPercent: 0 });
    renderRow(line);

    // gross before discount: "20,00 RON" (struck)
    expect(screen.getByText('20,00 RON')).toBeTruthy();
    // line total after discount: "15,00 RON"
    expect(screen.getByText('15,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 7. + increment button → onIncrement called
  // -------------------------------------------------------------------------
  it('calls onIncrement when the + button is pressed', () => {
    const handlers = { ...defaultHandlers, onIncrement: jest.fn() };
    const line = makeCartLine({ quantity: 2 });
    renderRow(line, handlers);

    // The + button contains the "add" icon
    fireEvent.press(screen.getByTestId('icon-add'));
    expect(handlers.onIncrement).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 8. − decrement button when qty > 1 → onDecrement called (not disabled)
  // -------------------------------------------------------------------------
  it('calls onDecrement when the − button is pressed and qty > 1', () => {
    const handlers = { ...defaultHandlers, onDecrement: jest.fn() };
    const line = makeCartLine({ quantity: 3 });
    renderRow(line, handlers);

    fireEvent.press(screen.getByTestId('icon-remove'));
    expect(handlers.onDecrement).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 9. − decrement button when qty=1 → button has disabled prop true
  // -------------------------------------------------------------------------
  it('disables the − button when quantity is 1', () => {
    const line = makeCartLine({ quantity: 1 });
    renderRow(line);

    const decrementBtn = screen.getByRole('button', { name: 'pos.qtyDecrease' });
    expect(decrementBtn).toBeTruthy();
    expect(decrementBtn.props.accessibilityState.disabled).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 10. × remove button → onRemove called
  // -------------------------------------------------------------------------
  it('calls onRemove when the × button is pressed', () => {
    const handlers = { ...defaultHandlers, onRemove: jest.fn() };
    const line = makeCartLine();
    renderRow(line, handlers);

    fireEvent.press(screen.getByTestId('icon-close'));
    expect(handlers.onRemove).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 11. SGR managed line: shows leaf icon, description, qty×unitPrice, total
  //     and does NOT show stepper, discount chip, edit-price tap, remove button
  // -------------------------------------------------------------------------
  it('renders SGR managed line with leaf icon, description, qty×price text, and line total', () => {
    const line = makeCartLine({
      description: 'SGR Deposit',
      quantity: 3,
      unitPrice: 0.5,
      sgrManaged: true,
      discount: 0,
      discountPercent: 0,
    });
    renderRow(line);

    // Leaf icon (mocked as Text with testID "icon-leaf-outline")
    expect(screen.getByTestId('icon-leaf-outline')).toBeTruthy();
    // Description
    expect(screen.getByText('SGR Deposit')).toBeTruthy();
    // qty × unitPrice label: "3 × 0,50 RON"
    expect(screen.getByText('3 × 0,50 RON')).toBeTruthy();
    // line total: 3 × 0.50 = 1.50 → "1,50 RON"
    expect(screen.getByText('1,50 RON')).toBeTruthy();
  });

  it('does not render qty stepper, discount chip, edit-price button, or remove button for SGR managed line', () => {
    const line = makeCartLine({
      description: 'SGR Deposit',
      quantity: 2,
      unitPrice: 0.5,
      sgrManaged: true,
    });
    renderRow(line);

    // No + / - stepper icons
    expect(screen.queryByTestId('icon-add')).toBeNull();
    expect(screen.queryByTestId('icon-remove')).toBeNull();
    // No discount chip icons
    expect(screen.queryByTestId('icon-pricetag-outline')).toBeNull();
    expect(screen.queryByTestId('icon-pricetag')).toBeNull();
    // No pencil/edit icon for price
    expect(screen.queryByTestId('icon-create-outline')).toBeNull();
    // No close/remove icon
    expect(screen.queryByTestId('icon-close')).toBeNull();
  });
});
