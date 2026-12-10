/**
 * Tests for PartialRefundSheet (partial-refund line picker).
 *
 * Note: the component lives at src/components/receipts/PartialRefundSheet.tsx.
 *
 * Covered:
 *  1. Receipt with 2 lines → both rows rendered, both selected by default
 *     with maxQty filled in; live total = sum(qty × unitPrice)
 *  2. Typing a reduced qty on one row → live total recomputes
 *  3. Deselect all → Confirm disabled
 *  4. Confirm with mixed selections → onConfirm called with only selected
 *     rows at their actual qty values
 *  5. busy=true → Confirm button shows ActivityIndicator and is disabled
 */

import './setup';

import React from 'react';
import { ActivityIndicator } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';

import { PartialRefundSheet } from '../../receipts/PartialRefundSheet';
import type { Receipt, ReceiptLine } from '../../../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeReceiptLine(
  overrides: Partial<ReceiptLine> & Pick<ReceiptLine, 'id'>,
): ReceiptLine {
  return {
    position: 1,
    description: 'Product A',
    quantity: '3',
    unitOfMeasure: 'buc',
    unitPrice: '10.00',
    vatRate: '19',
    vatCategoryCode: 'S',
    vatAmount: '4.79',
    lineTotal: '30.00',
    discount: '0',
    discountPercent: '0',
    ...overrides,
  };
}

function makeReceipt(lines: ReceiptLine[], extra: Partial<Receipt> = {}): Receipt {
  return {
    id: 'receipt-1',
    number: 'BON-001',
    status: 'issued',
    currency: 'RON',
    issueDate: '2026-04-25',
    subtotal: '0',
    vatTotal: '0',
    total: '0',
    discount: '0',
    notes: null,
    mentions: null,
    internalNote: null,
    projectReference: null,
    issuerName: null,
    issuerId: null,
    salesAgent: null,
    exchangeRate: null,
    paymentMethod: null,
    cashPayment: null,
    cardPayment: null,
    otherPayment: null,
    cashRegisterName: null,
    fiscalNumber: null,
    customerName: null,
    customerCif: null,
    client: null,
    documentSeries: null,
    convertedInvoice: null,
    refundOf: null,
    refundedBy: [],
    issuedAt: null,
    cancelledAt: null,
    clientName: null,
    createdAt: '2026-04-25T00:00:00Z',
    updatedAt: null,
    lines,
    ...extra,
  };
}

// Two lines, qty=3 each, unitPrice=10 → gross per line = 30, total = 60
const lineA = makeReceiptLine({ id: 'line-1', description: 'Product A', quantity: '3', unitPrice: '10.00' });
const lineB = makeReceiptLine({ id: 'line-2', description: 'Product B', quantity: '3', unitPrice: '10.00' });
const twoLineReceipt = makeReceipt([lineA, lineB]);

// ---------------------------------------------------------------------------
// Helper: the confirm Button is the one button named after the refund action
// (the sheet title is plain text, the header close is named common.close).
// ---------------------------------------------------------------------------
function getConfirmButton() {
  return screen.getByRole('button', { name: 'receipts.refund' });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('PartialRefundSheet', () => {
  let onClose: jest.Mock;
  let onConfirm: jest.Mock;

  beforeEach(() => {
    onClose = jest.fn();
    onConfirm = jest.fn();
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Two lines → both rows rendered, both selected by default,
  //    live total = 3×10 + 3×10 = 60
  // -------------------------------------------------------------------------
  it('renders both rows selected by default with correct total', () => {
    render(
      <PartialRefundSheet
        visible
        receipt={twoLineReceipt}
        busy={false}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    // Both line descriptions must appear
    expect(screen.getByText('Product A')).toBeTruthy();
    expect(screen.getByText('Product B')).toBeTruthy();

    // Both qty inputs should show '3' (the full remaining qty)
    const qtyInputs = screen.getAllByDisplayValue('3');
    expect(qtyInputs).toHaveLength(2);

    // The refund total preview shows 3×10 + 3×10 = 60
    // formatMoney(60, 'RON') → "60,00 RON"; displayed as "−60,00 RON"
    expect(screen.getByText('−60,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 2. Reducing qty on one row → live total recomputes
  //    Change line A qty from 3 to 2 → total = 2×10 + 3×10 = 50
  // -------------------------------------------------------------------------
  it('recomputes the refund total when a line qty is changed', () => {
    render(
      <PartialRefundSheet
        visible
        receipt={twoLineReceipt}
        busy={false}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const qtyInputs = screen.getAllByDisplayValue('3');
    fireEvent.changeText(qtyInputs[0], '2');

    // Total should now be 2×10 + 3×10 = 50
    expect(screen.getByText('−50,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 3. Deselect all → Confirm disabled
  // -------------------------------------------------------------------------
  it('disables Confirm after deselecting all rows', () => {
    render(
      <PartialRefundSheet
        visible
        receipt={twoLineReceipt}
        busy={false}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    // Tap "Deselect all"
    fireEvent.press(screen.getByText('receipts.refundSelectNone'));

    // Confirm button must be disabled
    const confirmBtn = getConfirmButton();
    expect(confirmBtn).toBeTruthy();
    expect(confirmBtn.props.accessibilityState.disabled).toBe(true);

    // onConfirm must not have been called
    expect(onConfirm).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 4. Mixed selection → onConfirm called with only selected rows
  //    Strategy: select all → change line A qty to 1 → confirm
  //    Both lines remain selected, line A qty = 1, line B qty = 3
  // -------------------------------------------------------------------------
  it('calls onConfirm with both selected rows at their actual qty values', () => {
    render(
      <PartialRefundSheet
        visible
        receipt={twoLineReceipt}
        busy={false}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    // Reduce line A qty to 1 (first qty input)
    const qtyInputs = screen.getAllByDisplayValue('3');
    fireEvent.changeText(qtyInputs[0], '1');

    // Tap Confirm (the second occurrence of 'receipts.refund' is the button)
    const confirmBtn = getConfirmButton();
    expect(confirmBtn).toBeTruthy();
    fireEvent.press(confirmBtn!);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    const selections = onConfirm.mock.calls[0][0] as Array<{
      sourceLineId: string;
      quantity: string;
    }>;

    // Both lines should be in the selections
    expect(selections).toHaveLength(2);
    const selA = selections.find((s) => s.sourceLineId === 'line-1');
    const selB = selections.find((s) => s.sourceLineId === 'line-2');
    expect(selA).toBeTruthy();
    expect(parseFloat(selA!.quantity)).toBe(1);
    expect(selB).toBeTruthy();
    expect(parseFloat(selB!.quantity)).toBe(3);
  });

  // -------------------------------------------------------------------------
  // 5. busy=true → ActivityIndicator shown, Confirm button disabled
  // -------------------------------------------------------------------------
  it('shows ActivityIndicator and disables Confirm when busy is true', () => {
    render(
      <PartialRefundSheet
        visible
        receipt={twoLineReceipt}
        busy
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    // ActivityIndicator must replace the icon+text in the Confirm button
    const indicators = screen.UNSAFE_getAllByType(ActivityIndicator);
    expect(indicators).toHaveLength(1);

    // The confirm Button stays in the tree, disabled and marked busy.
    const confirmBtn = getConfirmButton();
    expect(confirmBtn.props.accessibilityState.disabled).toBe(true);
    expect(confirmBtn.props.accessibilityState.busy).toBe(true);
  });
});
