/**
 * Tests for BulkDiscountSheet (cart-wide discount picker).
 *
 * Covered:
 *  1. Apply 10% → onApply({kind:'percent', value:10})
 *  2. Fixed amount > totalGross → isInvalid, Apply disabled (rejected)
 *  3. hasExistingDiscount=true → override warning text + "Remove all" button;
 *     tapping "Remove all" calls onClear()
 *  4. hasExistingDiscount=false → no warning, no Remove all button
 *  5. Value 0 (no input) → Apply disabled
 */

import './setup';

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { BulkDiscountSheet } from '../BulkDiscountSheet';

// ---------------------------------------------------------------------------
// Helper: find Apply button
// ---------------------------------------------------------------------------

function getApplyButton() {
  return screen.getByRole('button', { name: 'pos.discount.apply' });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('BulkDiscountSheet', () => {
  let onClose: jest.Mock;
  let onApply: jest.Mock;
  let onClear: jest.Mock;

  const defaultProps = {
    visible: true,
    totalGross: 100,
    hasExistingDiscount: false,
    currency: 'RON',
  };

  beforeEach(() => {
    onClose = jest.fn();
    onApply = jest.fn();
    onClear = jest.fn();
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Apply 10% percent
  // -------------------------------------------------------------------------
  it('calls onApply with {kind:"percent", value:10} when 10% is entered', () => {
    render(
      <BulkDiscountSheet
        {...defaultProps}
        onClose={onClose}
        onApply={onApply}
        onClear={onClear}
      />,
    );

    // Tap the 10% preset chip
    fireEvent.press(screen.getByText('10%'));

    // Tap Apply
    fireEvent.press(screen.getByText('pos.discount.apply'));

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith({ kind: 'percent', value: 10 });
  });

  // -------------------------------------------------------------------------
  // 2. Fixed amount > totalGross → Apply disabled (component marks it invalid)
  //    totalGross = 100, typed value = 150
  // -------------------------------------------------------------------------
  it('disables Apply when fixed amount exceeds totalGross', () => {
    render(
      <BulkDiscountSheet
        {...defaultProps}
        onClose={onClose}
        onApply={onApply}
        onClear={onClear}
      />,
    );

    // Switch to Fixed mode
    fireEvent.press(screen.getByText('pos.discount.fixed'));

    // Type a value exceeding totalGross (100)
    const input = screen.getByPlaceholderText('0.00');
    fireEvent.changeText(input, '150');

    // Error hint must be visible
    expect(screen.getByText('pos.discount.invalid')).toBeTruthy();

    // Apply must be disabled
    const applyBtn = getApplyButton();
    expect(applyBtn).toBeTruthy();
    expect(applyBtn!.props.accessibilityState.disabled).toBe(true);

    // onApply must not be called
    expect(onApply).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 3. hasExistingDiscount=true → warning text + "Remove all" button
  // -------------------------------------------------------------------------
  it('shows override warning and Remove all button when hasExistingDiscount is true', () => {
    render(
      <BulkDiscountSheet
        {...defaultProps}
        hasExistingDiscount
        onClose={onClose}
        onApply={onApply}
        onClear={onClear}
      />,
    );

    expect(screen.getByText('pos.bulkDiscount.overrideWarning')).toBeTruthy();
    expect(screen.getByText('pos.bulkDiscount.clearAll')).toBeTruthy();

    // Tapping Remove all calls onClear
    fireEvent.press(screen.getByText('pos.bulkDiscount.clearAll'));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 4. hasExistingDiscount=false → no warning, no Remove all
  // -------------------------------------------------------------------------
  it('hides override warning and Remove all button when hasExistingDiscount is false', () => {
    render(
      <BulkDiscountSheet
        {...defaultProps}
        hasExistingDiscount={false}
        onClose={onClose}
        onApply={onApply}
        onClear={onClear}
      />,
    );

    expect(screen.queryByText('pos.bulkDiscount.overrideWarning')).toBeNull();
    expect(screen.queryByText('pos.bulkDiscount.clearAll')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 5. No value entered (value 0) → Apply disabled
  // -------------------------------------------------------------------------
  it('disables Apply when no value has been entered', () => {
    render(
      <BulkDiscountSheet
        {...defaultProps}
        onClose={onClose}
        onApply={onApply}
        onClear={onClear}
      />,
    );

    // The percent input starts empty; no preset has been tapped
    const applyBtn = getApplyButton();
    expect(applyBtn).toBeTruthy();
    expect(applyBtn!.props.accessibilityState.disabled).toBe(true);

    expect(onApply).not.toHaveBeenCalled();
  });
});
