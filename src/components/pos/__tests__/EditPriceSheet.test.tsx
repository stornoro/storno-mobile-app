/**
 * Tests for EditPriceSheet (unit-price override for a cart line).
 *
 * Covered:
 *  1. Initial input value equals the original unit price
 *  2. Typing a new price updates the qty×price line total preview
 *  3. Reset button shown only when input differs from original; tapping it
 *     immediately applies the original price via onApply
 *  4. Apply with a valid new price → onApply(line.key, newUnitPrice)
 *  5. Existing discount on the line → "discount will be rescaled" warning shown
 */

import './setup';

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { EditPriceSheet } from '../EditPriceSheet';
import type { CartLine } from '../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeCartLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    key: 'line-xyz',
    description: 'Blue Widget',
    quantity: 3,
    unitPrice: 20.00,
    vatRate: '19',
    vatCategoryCode: 'S',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('EditPriceSheet', () => {
  let onClose: jest.Mock;
  let onApply: jest.Mock;

  beforeEach(() => {
    onClose = jest.fn();
    onApply = jest.fn();
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Initial input value equals original unit price
  // -------------------------------------------------------------------------
  it('pre-populates the price input with the original unit price', () => {
    const line = makeCartLine({ unitPrice: 20.0 });
    render(
      <EditPriceSheet
        visible
        line={line}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    // The TextInput value should equal "20.00" (formatted by toFixed(2))
    expect(screen.getByDisplayValue('20.00')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 2. Typing a new price updates qty × newPrice preview
  //    qty=3, newPrice=25 → preview = 3 × 25 = 75
  // -------------------------------------------------------------------------
  it('updates the line total preview when a new price is typed', () => {
    const line = makeCartLine({ quantity: 3, unitPrice: 20.0 });
    render(
      <EditPriceSheet
        visible
        line={line}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    const input = screen.getByDisplayValue('20.00');
    fireEvent.changeText(input, '25');

    // The line-total label uses the i18n key with {{quantity}} interpolation
    // The mock returns "pos.editPrice.lineTotal" with quantity replaced.
    expect(screen.getByText('pos.editPrice.lineTotal')).toBeTruthy();

    // The preview value should reflect qty(3) × newPrice(25) = 75.00
    // formatMoney uses ro-RO locale: "75,00 RON"
    expect(screen.getByText('75,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 3a. Reset button is NOT shown when value equals original
  // -------------------------------------------------------------------------
  it('does not show Reset button when the input still holds the original price', () => {
    render(
      <EditPriceSheet
        visible
        line={makeCartLine({ unitPrice: 20.0 })}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );
    expect(screen.queryByText('pos.editPrice.reset')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 3b. Reset button appears once the value changes, and tapping it calls
  //     onApply with the original price (immediate-apply behavior)
  // -------------------------------------------------------------------------
  it('shows Reset button after changing the value and tapping it calls onApply with originalPrice', () => {
    const line = makeCartLine({ unitPrice: 20.0 });
    render(
      <EditPriceSheet
        visible
        line={line}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    const input = screen.getByDisplayValue('20.00');
    fireEvent.changeText(input, '30');

    // Reset button should now be visible
    const resetBtn = screen.getByText('pos.editPrice.reset');
    expect(resetBtn).toBeTruthy();

    // Tapping Reset calls onApply with the original price
    fireEvent.press(resetBtn);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith('line-xyz', 20.0);
  });

  // -------------------------------------------------------------------------
  // 4. Apply with valid new price → onApply(key, newUnitPrice)
  // -------------------------------------------------------------------------
  it('calls onApply with the new price when Apply is tapped', () => {
    render(
      <EditPriceSheet
        visible
        line={makeCartLine({ unitPrice: 20.0 })}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    const input = screen.getByDisplayValue('20.00');
    fireEvent.changeText(input, '35.50');

    fireEvent.press(screen.getByText('pos.discount.apply'));

    expect(onApply).toHaveBeenCalledTimes(1);
    const [key, newPrice] = onApply.mock.calls[0];
    expect(key).toBe('line-xyz');
    expect(newPrice).toBeCloseTo(35.5, 2);
  });

  // -------------------------------------------------------------------------
  // 5. Existing discount on the line → rescaled warning rendered
  // -------------------------------------------------------------------------
  it('renders the discount-will-be-rescaled warning when the line has an existing discount', () => {
    const lineWithDiscount = makeCartLine({ discount: 10, discountPercent: 10 });
    render(
      <EditPriceSheet
        visible
        line={lineWithDiscount}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    expect(screen.getByText('pos.editPrice.discountRescaled')).toBeTruthy();
  });
});
