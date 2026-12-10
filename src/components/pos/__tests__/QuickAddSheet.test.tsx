/**
 * Tests for QuickAddSheet (free-form cart line entry).
 *
 * Covered:
 *  1. Description + price + qty → Add enabled; onAdd called with correct shape
 *     (discount:0, discountPercent:0 always set)
 *  2. Empty description OR price=0 → Add disabled
 *  3. VAT chip selection updates vatRate and vatCategoryCode in the emitted line
 *  4. Closing (visible→false) resets the form: reopening shows empty fields
 */

import './setup';

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { QuickAddSheet } from '../QuickAddSheet';
import type { VatRateOption } from '../../../api/invoiceDefaults';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const vatRates: VatRateOption[] = [
  { rate: '19', label: '19%', categoryCode: 'S', default: true },
  { rate: '9', label: '9%', categoryCode: 'S', default: false },
  { rate: '5', label: '5%', categoryCode: 'S', default: false },
  { rate: '0', label: '0%', categoryCode: 'Z', default: false },
];

const defaultProps = {
  defaultCurrency: 'RON',
  defaultUnit: 'buc',
  vatRates,
};

/** Find the Add/Submit button by its child text. */
function getSubmitButton() {
  return screen.getByRole('button', { name: 'pos.quickAddSubmit' });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('QuickAddSheet', () => {
  let onClose: jest.Mock;
  let onAdd: jest.Mock;

  beforeEach(() => {
    onClose = jest.fn();
    onAdd = jest.fn();
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Full valid entry → Add enabled, onAdd called with correct CartLine shape
  // -------------------------------------------------------------------------
  it('enables Add and fires onAdd with correct shape when description, price, and qty are set', () => {
    render(
      <QuickAddSheet
        {...defaultProps}
        visible
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    // Fill description
    fireEvent.changeText(
      screen.getByPlaceholderText('pos.quickAddDescription'),
      'My Product',
    );

    // Fill price
    fireEvent.changeText(screen.getByPlaceholderText('0.00'), '29.99');

    // Qty is pre-filled to "1" — leave it or re-type it
    const qtyInput = screen.getByDisplayValue('1');
    fireEvent.changeText(qtyInput, '2');

    // Tap Add
    fireEvent.press(screen.getByText('pos.quickAddSubmit'));

    expect(onAdd).toHaveBeenCalledTimes(1);
    const line = onAdd.mock.calls[0][0];
    expect(line.description).toBe('My Product');
    expect(line.unitPrice).toBeCloseTo(29.99, 2);
    expect(line.quantity).toBe(2);
    expect(line.discount).toBe(0);
    expect(line.discountPercent).toBe(0);
    expect(line.unitOfMeasure).toBe('buc');
    // key is not part of the emitted shape (Omit<CartLine, 'key'>)
    expect(line.key).toBeUndefined();
  });

  // -------------------------------------------------------------------------
  // 2a. Empty description → Add disabled
  // -------------------------------------------------------------------------
  it('disables Add when description is empty', () => {
    render(
      <QuickAddSheet
        {...defaultProps}
        visible
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    // Set price but leave description empty
    fireEvent.changeText(screen.getByPlaceholderText('0.00'), '10');

    // Submit button must be disabled
    const btn = getSubmitButton();
    expect(btn).toBeTruthy();
    expect(btn!.props.accessibilityState.disabled).toBe(true);

    // onAdd must not be called
    expect(onAdd).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 2b. Price = 0 (or not entered) → Add disabled
  // -------------------------------------------------------------------------
  it('disables Add when price is 0', () => {
    render(
      <QuickAddSheet
        {...defaultProps}
        visible
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    // Set description but leave price at 0 / empty
    fireEvent.changeText(
      screen.getByPlaceholderText('pos.quickAddDescription'),
      'Something',
    );

    // Submit button must be disabled — do not press it (disabled buttons bubble
    // to the parent Pressable in RNTL when no event object is supplied)
    const btn = getSubmitButton();
    expect(btn).toBeTruthy();
    expect(btn!.props.accessibilityState.disabled).toBe(true);

    expect(onAdd).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 3. VAT chip selection → correct vatRate and vatCategoryCode in emitted line
  // -------------------------------------------------------------------------
  it('uses the selected VAT chip rate and categoryCode in the emitted line', () => {
    render(
      <QuickAddSheet
        {...defaultProps}
        visible
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    fireEvent.changeText(
      screen.getByPlaceholderText('pos.quickAddDescription'),
      'Zero-rated item',
    );
    fireEvent.changeText(screen.getByPlaceholderText('0.00'), '5');

    // Tap the 0% chip (categoryCode 'Z')
    fireEvent.press(screen.getByText('0%'));

    fireEvent.press(screen.getByText('pos.quickAddSubmit'));

    expect(onAdd).toHaveBeenCalledTimes(1);
    const line = onAdd.mock.calls[0][0];
    expect(line.vatRate).toBe('0');
    expect(line.vatCategoryCode).toBe('Z');
  });

  // -------------------------------------------------------------------------
  // 4. Closing resets the form: reopening shows empty fields
  // -------------------------------------------------------------------------
  it('resets the form fields when the sheet is closed and reopened', () => {
    const { rerender } = render(
      <QuickAddSheet
        {...defaultProps}
        visible
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    // Fill description and price
    fireEvent.changeText(
      screen.getByPlaceholderText('pos.quickAddDescription'),
      'Temporary Product',
    );
    fireEvent.changeText(screen.getByPlaceholderText('0.00'), '50');

    // Sanity: description is filled
    expect(screen.getByDisplayValue('Temporary Product')).toBeTruthy();

    // Close the sheet (visible → false)
    rerender(
      <QuickAddSheet
        {...defaultProps}
        visible={false}
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    // Reopen the sheet (visible → true)
    rerender(
      <QuickAddSheet
        {...defaultProps}
        visible
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    // Description field should now be empty (value === '')
    expect(screen.queryByDisplayValue('Temporary Product')).toBeNull();
    // Price input should be empty (cleared by the useEffect on visibility change)
    expect(screen.queryByDisplayValue('50')).toBeNull();
    // Qty should be reset to '1'
    expect(screen.getByDisplayValue('1')).toBeTruthy();
  });
});
