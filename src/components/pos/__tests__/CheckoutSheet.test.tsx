/**
 * Tests for CheckoutSheet – the cashier payment/checkout screen.
 *
 * Covered (17 cases):
 *  1.  Hidden when visible=false
 *  2.  Method picker renders all 4 options when visible
 *  3.  Method picker active state changes on tap
 *  4.  Cash mode: tendered = total → change = 0
 *  5.  Cash mode: tendered < total → insufficient-cash error + Complete disabled
 *  6.  Cash mode: "= total" shortcut populates input
 *  7.  Cash mode: "next 5 RON" shortcut rounds up
 *  8.  Mixed mode: 3 fields render and split total updates live
 *  9.  Mixed mode: mismatch disables Complete and shows error
 * 10.  Online happy path → onComplete({kind:'issued',...})
 * 11.  Online includes idempotencyKey matching /^pos-/ in payload
 * 12.  Offline branch → enqueue called, receiptApi.create NOT called, onComplete({kind:'queued'})
 * 13.  Issue-after-create failure → onComplete still called with draft data
 * 14.  Customer fiscal: ANAF lookup at submit time enriches payload
 * 15.  Customer fiscal: ANAF failure is silent, submission still completes
 * 16.  Cash-register stamp flows through to payload
 * 17.  Reset on open: state reverts to defaults when visible toggles true
 */

import './setup'; // @expo/vector-icons mock — must be first

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { CheckoutSheet } from '../CheckoutSheet';
import type { CartLine, CartTotals } from '../types';

// ---------------------------------------------------------------------------
// Module-level mocks
// ---------------------------------------------------------------------------

jest.mock('../../../api/receipts', () => ({
  receiptApi: {
    create: jest.fn(),
    issue: jest.fn(),
  },
}));

jest.mock('../../../api/clients', () => ({
  clientApi: {
    anafLookup: jest.fn(),
  },
}));

// Override the global NetInfo mock installed by jest.setup.js with a locally
// controlled one that has a deterministic default (connected = true).
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn(() => Promise.resolve({ isConnected: true })) },
  fetch: jest.fn(() => Promise.resolve({ isConnected: true })),
  addEventListener: jest.fn(() => () => {}),
}));

jest.mock('../../../stores/pendingSalesStore', () => ({
  usePendingSalesStore: {
    getState: jest.fn(() => ({ enqueue: jest.fn() })),
  },
}));

// Silence showToast side-effects (haptics + store writes) during tests.
jest.mock('../../../utils/feedback', () => ({
  showToast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  },
  confirm: jest.fn(),
  showActionSheet: jest.fn(),
}));

// ---------------------------------------------------------------------------
// Typed references to mocked modules
// ---------------------------------------------------------------------------

import { receiptApi } from '../../../api/receipts';
import { clientApi } from '../../../api/clients';
import NetInfo from '@react-native-community/netinfo';
import { usePendingSalesStore } from '../../../stores/pendingSalesStore';

const mockReceiptCreate = receiptApi.create as jest.Mock;
const mockReceiptIssue = receiptApi.issue as jest.Mock;
const mockAnafLookup = clientApi.anafLookup as jest.Mock;
const mockNetInfoFetch = NetInfo.fetch as jest.Mock;
const mockGetState = usePendingSalesStore.getState as jest.Mock;

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeCartLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    key: 'line-1',
    description: 'Widget A',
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

const defaultCart: CartLine[] = [makeCartLine()];

function makeTotals(total: number = 20.0): CartTotals {
  return {
    subtotal: 16.81,
    vat: 3.19,
    total,
    itemCount: 2,
    discountTotal: 0,
  };
}

interface RenderOpts {
  visible?: boolean;
  total?: number;
  cart?: CartLine[];
  companyId?: string;
  documentSeriesId?: string;
  cashRegisterName?: string;
  fiscalNumber?: string;
  onClose?: jest.Mock;
  onComplete?: jest.Mock;
}

function buildQc() {
  return new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: { retry: false },
    },
  });
}

function renderSheet(opts: RenderOpts = {}) {
  const {
    visible = true,
    total = 20.0,
    cart = defaultCart,
    companyId,
    documentSeriesId,
    cashRegisterName,
    fiscalNumber,
    onClose = jest.fn(),
    onComplete = jest.fn(),
  } = opts;

  const totals = makeTotals(total);
  const qc = buildQc();

  const result = render(
    <QueryClientProvider client={qc}>
      <CheckoutSheet
        visible={visible}
        onClose={onClose}
        cart={cart}
        totals={totals}
        currency="RON"
        companyId={companyId}
        documentSeriesId={documentSeriesId}
        cashRegisterName={cashRegisterName}
        fiscalNumber={fiscalNumber}
        onComplete={onComplete}
      />
    </QueryClientProvider>,
  );

  return { ...result, qc, onClose, onComplete };
}

/** Finds the "Complete sale" button by locating the button whose
 *  children include the translation key text. */
function getCompleteButton() {
  return screen.getByRole('button', { name: /^pos\.completeSale/ });
}

// ---------------------------------------------------------------------------
// Before each: reset all mocks to sensible defaults (online + APIs succeed)
// ---------------------------------------------------------------------------

beforeEach(() => {
  jest.clearAllMocks();

  // Default: online
  mockNetInfoFetch.mockResolvedValue({ isConnected: true });

  // Default API responses — happy path
  mockReceiptCreate.mockResolvedValue({
    data: { id: 'draft-1', number: 'BON-001', total: '20.00', status: 'draft' },
  });
  mockReceiptIssue.mockResolvedValue({
    data: { id: 'issued-1', number: 'BON-001', total: '20.00', status: 'issued' },
  });

  // Default ANAF response (no lookup unless test overrides)
  mockAnafLookup.mockResolvedValue({
    data: { data: { name: 'ACME SRL', cui: '12345678', isVatPayer: true } },
  });

  // Default pending-sales store
  mockGetState.mockReturnValue({ enqueue: jest.fn() });
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('CheckoutSheet', () => {
  // -------------------------------------------------------------------------
  // 1. Hidden when visible=false
  // -------------------------------------------------------------------------
  it('renders nothing when visible is false', () => {
    renderSheet({ visible: false });
    // Method picker labels must be absent from the tree
    expect(screen.queryByText('pos.cash')).toBeNull();
    expect(screen.queryByText('pos.card')).toBeNull();
    expect(screen.queryByText('pos.mealTicket')).toBeNull();
    expect(screen.queryByText('pos.mixed')).toBeNull();
    expect(screen.queryByText('pos.completeSale')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 2. Method picker renders all 4 options
  // -------------------------------------------------------------------------
  it('renders all 4 payment method buttons when visible', () => {
    renderSheet();
    expect(screen.getByText('pos.cash')).toBeTruthy();
    expect(screen.getByText('pos.card')).toBeTruthy();
    expect(screen.getByText('pos.mealTicket')).toBeTruthy();
    expect(screen.getByText('pos.mixed')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 3. Method picker active state changes on tap
  // -------------------------------------------------------------------------
  it('switches active method when a payment button is tapped', () => {
    renderSheet();

    // Tap "card"
    fireEvent.press(screen.getByText('pos.card'));

    // Card section confirmation: card label shown and cash section gone
    expect(screen.getByText('pos.card')).toBeTruthy();
    expect(screen.queryByText('pos.cashTendered')).toBeNull();

    // Tap "pos.mealTicket"
    fireEvent.press(screen.getByText('pos.mealTicket'));
    // Cash section still absent; no mixed fields either
    expect(screen.queryByText('pos.cashTendered')).toBeNull();
    expect(screen.queryByText('pos.cashAmount')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 4. Cash mode: tendered = total → change = 0
  // -------------------------------------------------------------------------
  it('shows 0.00 RON change when tendered equals the total', () => {
    renderSheet({ total: 20.0 });

    const tenderedInput = screen.getByPlaceholderText('0.00');
    fireEvent.changeText(tenderedInput, '20.00');

    // change = max(0, 20.00 - 20.00) = 0 → "0,00 RON"
    expect(screen.getByText('0,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 5. Cash mode: tendered < total → insufficient-cash warning + Complete disabled
  // -------------------------------------------------------------------------
  it('shows insufficient-cash error and disables Complete when tendered < total', () => {
    renderSheet({ total: 20.0 });

    const tenderedInput = screen.getByPlaceholderText('0.00');
    fireEvent.changeText(tenderedInput, '10.00');

    expect(screen.getByText('pos.insufficientCash')).toBeTruthy();

    const completeBtn = getCompleteButton();
    expect(completeBtn.props.accessibilityState.disabled).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 6. Cash mode: "= total" shortcut populates input
  // -------------------------------------------------------------------------
  it('"= total" shortcut fills the tendered input with the exact total', () => {
    renderSheet({ total: 20.0 });

    // The shortcut label is "= 20,00 RON" (formatMoney output)
    fireEvent.press(screen.getByText('= 20,00 RON'));

    // The input should now display "20.00"
    expect(screen.getByDisplayValue('20.00')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 7. Cash mode: "next 5 RON" shortcut rounds up to next multiple of 5
  // -------------------------------------------------------------------------
  it('"next 5" shortcut rounds 12.50 up to 15.00', () => {
    renderSheet({ total: 12.5 });

    fireEvent.press(screen.getByText('pos.roundUpTo5'));

    // ceil(12.5 / 5) * 5 = 15.00
    expect(screen.getByDisplayValue('15.00')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 8. Mixed mode: 3 fields render and split total updates live
  // -------------------------------------------------------------------------
  it('renders 3 split inputs in mixed mode and updates the payment total live', () => {
    renderSheet({ total: 20.0 });

    fireEvent.press(screen.getByText('pos.mixed'));

    const [cashInput, cardInput, ticketInput] = screen.getAllByPlaceholderText('0.00');

    fireEvent.changeText(cashInput, '10');
    fireEvent.changeText(cardInput, '5');
    fireEvent.changeText(ticketInput, '2');

    // splitTotal = 10 + 5 + 2 = 17.00 → "17,00 RON"
    expect(screen.getByText('17,00 RON')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 9. Mixed mode: mismatch disables Complete and shows error
  // -------------------------------------------------------------------------
  it('disables Complete and shows mismatch error when mixed split does not equal total', () => {
    renderSheet({ total: 20.0 });

    fireEvent.press(screen.getByText('pos.mixed'));

    const [cashInput, cardInput, ticketInput] = screen.getAllByPlaceholderText('0.00');
    fireEvent.changeText(cashInput, '10');
    fireEvent.changeText(cardInput, '5');
    fireEvent.changeText(ticketInput, '2');

    // 10 + 5 + 2 = 17 ≠ 20 → mismatch
    expect(screen.getByText('pos.paymentMismatch')).toBeTruthy();

    const completeBtn = getCompleteButton();
    expect(completeBtn.props.accessibilityState.disabled).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 10. Online happy path → onComplete called with {kind:'issued',...}
  // -------------------------------------------------------------------------
  it('calls onComplete with {kind:"issued"} after a successful create+issue', async () => {
    const onComplete = jest.fn();
    renderSheet({ onComplete });

    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    const outcome = onComplete.mock.calls[0][0];
    expect(outcome.kind).toBe('issued');
    expect(outcome.id).toBe('issued-1');
    expect(outcome.number).toBe('BON-001');
    expect(typeof outcome.total).toBe('number');
  });

  // -------------------------------------------------------------------------
  // 11. Online: payload includes idempotencyKey matching /^pos-/
  // -------------------------------------------------------------------------
  it('includes a non-empty idempotencyKey starting with "pos-" in the create payload', async () => {
    const onComplete = jest.fn();
    renderSheet({ onComplete });

    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    expect(mockReceiptCreate).toHaveBeenCalledTimes(1);
    const payload = mockReceiptCreate.mock.calls[0][0];
    expect(typeof payload.idempotencyKey).toBe('string');
    expect(payload.idempotencyKey).toMatch(/^pos-/);
    expect(payload.idempotencyKey.length).toBeGreaterThan(4);
  });

  // -------------------------------------------------------------------------
  // 12. Offline branch → enqueue called, create NOT called, onComplete queued
  // -------------------------------------------------------------------------
  it('enqueues the sale and returns {kind:"queued"} when offline', async () => {
    const mockEnqueue = jest.fn();
    mockGetState.mockReturnValue({ enqueue: mockEnqueue });
    mockNetInfoFetch.mockResolvedValue({ isConnected: false });

    const onComplete = jest.fn();
    renderSheet({ onComplete, companyId: 'company-1' });

    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    // receiptApi.create must NOT have been called
    expect(mockReceiptCreate).not.toHaveBeenCalled();

    // enqueue must have been called with companyId and key fields
    expect(mockEnqueue).toHaveBeenCalledTimes(1);
    const enqueuedArg = mockEnqueue.mock.calls[0][0];
    expect(enqueuedArg.companyId).toBe('company-1');
    expect(typeof enqueuedArg.id).toBe('string');
    expect(typeof enqueuedArg.totalDisplay).toBe('string');
    expect(typeof enqueuedArg.itemCount).toBe('number');

    const outcome = onComplete.mock.calls[0][0];
    expect(outcome.kind).toBe('queued');
    expect(typeof outcome.id).toBe('string');
    expect(typeof outcome.total).toBe('number');
  });

  // -------------------------------------------------------------------------
  // 13. Issue-after-create failure → onComplete still called with draft data
  // -------------------------------------------------------------------------
  it('still calls onComplete with draft data when receiptApi.issue rejects', async () => {
    mockReceiptIssue.mockRejectedValue(new Error('issue timeout'));

    const onComplete = jest.fn();
    renderSheet({ onComplete });

    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    const outcome = onComplete.mock.calls[0][0];
    expect(outcome.kind).toBe('issued');
    // Falls back to the draft id from create
    expect(outcome.id).toBe('draft-1');
    expect(outcome.number).toBe('BON-001');
  });

  // -------------------------------------------------------------------------
  // 14. Customer fiscal: ANAF lookup at submit time enriches payload
  // -------------------------------------------------------------------------
  it('sends customerName and customerCif from ANAF when CIF typed before submit', async () => {
    mockAnafLookup.mockResolvedValue({
      data: { data: { name: 'ACME SRL', cui: '12345678', isVatPayer: true } },
    });

    const onComplete = jest.fn();
    renderSheet({ onComplete });

    // Open the customer fiscal section
    fireEvent.press(screen.getByText('pos.customerFiscalAdd'));

    // Enable "RO" VAT toggle so the CIF gets the prefix
    fireEvent.press(screen.getByText('RO'));

    // Type a CIF (no name filled → lookup will fire at submit)
    const cifInput = screen.getByPlaceholderText('33832001');
    fireEvent.changeText(cifInput, '12345678');

    // Tap Complete — lookup runs first inside mutationFn
    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    expect(mockReceiptCreate).toHaveBeenCalledTimes(1);
    const payload = mockReceiptCreate.mock.calls[0][0];
    expect(payload.customerName).toBe('ACME SRL');
    // isVatPayer=true → "RO" prefix
    expect(payload.customerCif).toBe('RO12345678');
  });

  // -------------------------------------------------------------------------
  // 15. Customer fiscal: ANAF failure is silent; submission still completes
  // -------------------------------------------------------------------------
  it('proceeds with submission even when ANAF lookup rejects', async () => {
    mockAnafLookup.mockRejectedValue(new Error('ANAF timeout'));

    const onComplete = jest.fn();
    renderSheet({ onComplete });

    // Open customer section and fill only CIF (so lookup attempt fires at submit)
    fireEvent.press(screen.getByText('pos.customerFiscalAdd'));
    const cifInput = screen.getByPlaceholderText('33832001');
    fireEvent.changeText(cifInput, '99999999');

    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    // The outcome must still be issued (the create+issue chain ran)
    const outcome = onComplete.mock.calls[0][0];
    expect(outcome.kind).toBe('issued');

    // No customerName in payload because ANAF failed and user did not type one
    const payload = mockReceiptCreate.mock.calls[0][0];
    expect(payload.customerName).toBeUndefined();
  });

  // -------------------------------------------------------------------------
  // 16. Cash-register stamp flows through to payload
  // -------------------------------------------------------------------------
  it('includes cashRegisterName and fiscalNumber in the create payload', async () => {
    const onComplete = jest.fn();
    renderSheet({
      onComplete,
      cashRegisterName: 'Casa 1',
      fiscalNumber: 'AAAA123',
    });

    fireEvent.press(getCompleteButton());

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    const payload = mockReceiptCreate.mock.calls[0][0];
    expect(payload.cashRegisterName).toBe('Casa 1');
    expect(payload.fiscalNumber).toBe('AAAA123');
  });

  // -------------------------------------------------------------------------
  // 17. Reset on open: state reverts to defaults when visible toggles to true
  // -------------------------------------------------------------------------
  it('resets all state to defaults when visible transitions from false to true', () => {
    const onClose = jest.fn();
    const onComplete = jest.fn();
    const totals = makeTotals(20.0);
    const qc = buildQc();

    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <CheckoutSheet
          visible={false}
          onClose={onClose}
          cart={defaultCart}
          totals={totals}
          currency="RON"
          onComplete={onComplete}
        />
      </QueryClientProvider>,
    );

    // Open the sheet
    rerender(
      <QueryClientProvider client={qc}>
        <CheckoutSheet
          visible={true}
          onClose={onClose}
          cart={defaultCart}
          totals={totals}
          currency="RON"
          onComplete={onComplete}
        />
      </QueryClientProvider>,
    );

    // Cash method should be active (default): cash tendered input is present
    expect(screen.getByPlaceholderText('0.00')).toBeTruthy();
    // Input starts empty (reset)
    expect(screen.getByDisplayValue('')).toBeTruthy();

    // Customer section must be collapsed (default)
    expect(screen.queryByPlaceholderText('33832001')).toBeNull();
  });
});
