/**
 * Tests for DiscountSheet (per-line discount picker).
 *
 * Covered:
 *  1. Hidden when visible=false
 *  2. Apply percent via 10% preset → onApply({discount, discountPercent:10})
 *  3. Apply fixed amount → onApply({discount, discountPercent:0})
 *  4. Validation: percent > 100 → Apply button disabled (error hint shown)
 *  5. Remove button absent when no existing discount; present when discount > 0,
 *     tapping it calls onApply with zeros
 */

import './setup';

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { DiscountSheet } from '../DiscountSheet';
import type { CartLine } from '../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeCartLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    key: 'line-abc',
    description: 'Test Widget',
    quantity: 2,
    unitPrice: 50, // gross = 100
    vatRate: '19',
    vatCategoryCode: 'S',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    ...overrides,
  };
}

/** Return the Apply button by finding the parent of the Apply text. */
function getApplyButton() {
  return screen.getByRole('button', { name: 'pos.discount.apply' });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('DiscountSheet', () => {
  let onClose: jest.Mock;
  let onApply: jest.Mock;

  beforeEach(() => {
    onClose = jest.fn();
    onApply = jest.fn();
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Hidden when visible=false
  // -------------------------------------------------------------------------
  it('renders nothing when visible is false', () => {
    render(
      <DiscountSheet
        visible={false}
        line={makeCartLine()}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );
    expect(screen.queryByText('pos.discount.title')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 2. Apply 10% preset
  //    gross = 2 × 50 = 100  →  discount = 100 × 0.10 = 10
  // -------------------------------------------------------------------------
  it('applies 10% preset and calls onApply with correct discount and discountPercent', () => {
    render(
      <DiscountSheet
        visible
        line={makeCartLine()}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    // Tap the 10% preset chip
    fireEvent.press(screen.getByText('10%'));

    // Tap Apply
    fireEvent.press(screen.getByText('pos.discount.apply'));

    expect(onApply).toHaveBeenCalledTimes(1);
    const [key, result] = onApply.mock.calls[0];
    expect(key).toBe('line-abc');
    expect(result.discountPercent).toBe(10);
    expect(result.discount).toBeCloseTo(10, 2);
  });

  // -------------------------------------------------------------------------
  // 3. Apply fixed amount
  //    Switch to Fixed, type 15.50 → discountPercent must be 0
  // -------------------------------------------------------------------------
  it('applies a typed fixed discount and calls onApply with discountPercent 0', () => {
    render(
      <DiscountSheet
        visible
        line={makeCartLine()}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    // Switch to Fixed mode by pressing the "fixed" kind button
    fireEvent.press(screen.getByText('pos.discount.fixed'));

    // Type a fixed value into the input (placeholder "0.00" appears in Fixed mode)
    const input = screen.getByPlaceholderText('0.00');
    fireEvent.changeText(input, '15.50');

    // Tap Apply
    fireEvent.press(screen.getByText('pos.discount.apply'));

    expect(onApply).toHaveBeenCalledTimes(1);
    const [key, result] = onApply.mock.calls[0];
    expect(key).toBe('line-abc');
    expect(result.discountPercent).toBe(0);
    expect(result.discount).toBeCloseTo(15.5, 2);
  });

  // -------------------------------------------------------------------------
  // 4. Validation: percent > 100 → error hint visible, Apply disabled
  // -------------------------------------------------------------------------
  it('shows error hint and disables Apply when percent exceeds 100', () => {
    render(
      <DiscountSheet
        visible
        line={makeCartLine()}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    // Type 120% into the percent input
    const input = screen.getByPlaceholderText('0');
    fireEvent.changeText(input, '120');

    // The error hint must appear
    expect(screen.getByText('pos.discount.invalid')).toBeTruthy();

    // The Apply button must be disabled
    const applyBtn = getApplyButton();
    expect(applyBtn).toBeTruthy();
    expect(applyBtn!.props.accessibilityState.disabled).toBe(true);

    // onApply must not be called
    expect(onApply).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 5a. Remove button is absent when no existing discount
  // -------------------------------------------------------------------------
  it('does not render Remove button when existing discount is 0', () => {
    render(
      <DiscountSheet
        visible
        line={makeCartLine({ discount: 0 })}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );
    expect(screen.queryByText('pos.discount.remove')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 5b. Remove button present when discount > 0; tap resets discount to zeros
  // -------------------------------------------------------------------------
  it('shows Remove button when existing discount > 0 and tapping it resets discount', () => {
    const lineWithDiscount = makeCartLine({ discount: 10, discountPercent: 10 });

    render(
      <DiscountSheet
        visible
        line={lineWithDiscount}
        currency="RON"
        onClose={onClose}
        onApply={onApply}
      />,
    );

    const removeBtn = screen.getByText('pos.discount.remove');
    expect(removeBtn).toBeTruthy();

    fireEvent.press(removeBtn);

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith('line-abc', { discount: 0, discountPercent: 0 });
  });
});
