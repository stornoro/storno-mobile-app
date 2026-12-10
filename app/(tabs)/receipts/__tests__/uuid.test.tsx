/**
 * Receipt detail screen — refund interaction tests.
 *
 * Covers:
 *  1.  Refund button visible: status=issued, no refundOf, permission granted
 *  2.  Refund button hidden: status=draft
 *  3.  Refund button hidden: receipt is itself a refund (refundOf != null)
 *  4.  Refund button visible even when receipt has been partially refunded once
 *  5.  "Refund of" linkage: refundOf card renders with parent number; tap → replace
 *  6.  "Refunded by" linkage: one row per entry; tapping each calls replace
 *  7.  Tap Refund → PartialRefundSheet becomes visible
 *  8.  Confirm refund → receiptApi.refund called with correct payload
 *  9.  Refund success → router.replace + showToast.success
 *  10. Refund failure → showToast.error with the server error string
 *
 * Path note: jest.mock paths use @src/* aliases (mapped to <rootDir>/src/* in
 * jest.config.js) because Jest mis-resolves relative paths from files that live
 * inside directories whose names contain parentheses, e.g. app/(tabs)/…
 */

import './setup'; // @expo/vector-icons mock — must be first

import React from 'react';
import { render, screen, fireEvent, waitFor, act, configure } from '@testing-library/react-native';

// The refund flow resolves through a mutation and a sheet: under a loaded parallel run the
// default 1 s of waitFor is sometimes not enough.
configure({ asyncUtilTimeout: 5000 });
jest.setTimeout(15000);
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

// Re-mock @gorhom/bottom-sheet with __esModule:true so the default import
// resolves to the BottomSheet class rather than the whole module object.
// The global jest.setup.js calls require('@gorhom/bottom-sheet/mock') which
// produces a CJS object with a "default" key; without __esModule:true Babel's
// interop helper hands the entire object to `import BottomSheet from ...`
// instead of the .default property.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const { ScrollView, TextInput, FlatList } = require('react-native');

  class BottomSheet extends React.Component<any, any> {
    expand() {}
    collapse() {}
    close() {}
    snapToIndex() {}
    forceClose() {}
    render() {
      return this.props.children ?? null;
    }
  }

  return {
    __esModule: true,
    default: BottomSheet,
    BottomSheetScrollView: ScrollView,
    BottomSheetTextInput: TextInput,
    BottomSheetFlatList: FlatList,
    BottomSheetSectionList: FlatList,
    useBottomSheet: () => ({
      expand: () => {},
      collapse: () => {},
      close: () => {},
      snapToIndex: () => {},
    }),
  };
});

jest.mock('@src/api/receipts', () => ({
  receiptApi: {
    detail: jest.fn(),
    refund: jest.fn(),
    issue: jest.fn(),
    cancel: jest.fn(),
    restore: jest.fn(),
    convert: jest.fn(),
    delete: jest.fn(),
    sendEmail: jest.fn(),
    fetchEmailDefaults: jest.fn(),
    fetchEmailLogs: jest.fn(),
  },
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ uuid: 'r-1' }),
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: jest.fn(),
  }),
}));

jest.mock('@src/utils/feedback', () => ({
  showToast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
  confirm: jest.fn().mockResolvedValue(true),
}));

jest.mock('@src/hooks/usePermissions', () => ({
  usePermissions: () => ({ can: mockCan }),
}));

// Stub PartialRefundSheet: renders a visible container + a Confirm button that
// immediately fires onConfirm with a fixed single-line selection.
jest.mock('@src/components/receipts/PartialRefundSheet', () => {
  const React = require('react');
  const { View, Text, TouchableOpacity } = require('react-native');
  return {
    PartialRefundSheet: (props: {
      visible: boolean;
      onClose: () => void;
      onConfirm: (sels: Array<{ sourceLineId: string; quantity: string }>) => void;
      busy: boolean;
    }) => {
      if (!props.visible) return null;
      return React.createElement(
        View,
        { testID: 'partial-refund-sheet' },
        React.createElement(Text, null, 'receipts.refund'),
        React.createElement(
          TouchableOpacity,
          {
            testID: 'confirm-refund-btn',
            onPress: () => props.onConfirm([{ sourceLineId: 'L', quantity: '1' }]),
          },
          React.createElement(Text, null, 'Confirm'),
        ),
      );
    },
  };
});

// Stub stores used for PDF download (not under test)
jest.mock('@src/stores/authStore', () => ({
  useAuthStore: Object.assign(
    (selector: (s: { user: null }) => unknown) => selector({ user: null }),
    { getState: () => ({ token: null }) },
  ),
}));

jest.mock('@src/stores/companyStore', () => ({
  useCompanyStore: Object.assign(
    (selector: (s: { selectedCompanyId: null }) => unknown) =>
      selector({ selectedCompanyId: null }),
    { getState: () => ({ selectedCompanyId: null }) },
  ),
}));

jest.mock('@src/utils/constants', () => ({
  getApiBaseUrl: () => 'https://api.example.com',
  STORAGE_KEYS: {},
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { receiptApi } from '@src/api/receipts';
import { showToast } from '@src/utils/feedback';
import ReceiptDetailScreen from '@app/(tabs)/receipts/[uuid]';
import type { Receipt, ReceiptLine } from '@src/types';

// ---------------------------------------------------------------------------
// Shared mutable refs used by mock factories declared above
// ---------------------------------------------------------------------------

const mockReplace = jest.fn();
let mockCan = jest.fn().mockReturnValue(true);

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeReceiptLine(over: Partial<ReceiptLine> & Pick<ReceiptLine, 'id'>): ReceiptLine {
  return {
    position: 1,
    description: 'Product A',
    quantity: '2',
    unitOfMeasure: 'buc',
    unitPrice: '50.00',
    vatRate: '19',
    vatCategoryCode: 'S',
    vatAmount: '15.97',
    lineTotal: '100.00',
    discount: '0',
    discountPercent: '0',
    ...over,
  };
}

function makeReceipt(over: Partial<Receipt> = {}): Receipt {
  return {
    id: 'r-1',
    number: 'BON-001',
    status: 'issued',
    currency: 'RON',
    issueDate: '2026-04-25',
    subtotal: '84.03',
    vatTotal: '15.97',
    total: '100.00',
    discount: '0',
    notes: null,
    mentions: null,
    internalNote: null,
    projectReference: null,
    issuerName: null,
    issuerId: null,
    salesAgent: null,
    exchangeRate: null,
    paymentMethod: 'cash',
    cashPayment: '100.00',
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
    issuedAt: '2026-04-25T10:00:00Z',
    cancelledAt: null,
    clientName: null,
    createdAt: '2026-04-25T10:00:00Z',
    updatedAt: null,
    lines: [makeReceiptLine({ id: 'L', description: 'Product A' })],
    ...over,
  };
}

function buildQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderScreen(qc: QueryClient) {
  return render(
    <QueryClientProvider client={qc}>
      <ReceiptDetailScreen />
    </QueryClientProvider>,
  );
}

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  jest.clearAllMocks();
  mockReplace.mockReset();
  mockCan = jest.fn().mockReturnValue(true);
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ReceiptDetailScreen — refund interactions', () => {
  // -------------------------------------------------------------------------
  // 1. Refund button visible: issued + no refundOf + permission granted
  // -------------------------------------------------------------------------
  it('shows the Refund action button for an issued receipt with permission', () => {
    const qc = buildQueryClient();
    qc.setQueryData(['receipt', 'r-1'], makeReceipt({ status: 'issued', refundOf: null }));

    renderScreen(qc);

    expect(screen.getByText('receipts.refund')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 2. Refund button hidden when status=draft
  // -------------------------------------------------------------------------
  it('hides the Refund action button when status is draft', () => {
    const qc = buildQueryClient();
    qc.setQueryData(['receipt', 'r-1'], makeReceipt({ status: 'draft', refundOf: null }));

    renderScreen(qc);

    expect(screen.queryByText('receipts.refund')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 3. Refund button hidden when receipt is itself a refund
  // -------------------------------------------------------------------------
  it('hides the Refund action button when the receipt is itself a refund (refundOf != null)', () => {
    const qc = buildQueryClient();
    qc.setQueryData(
      ['receipt', 'r-1'],
      makeReceipt({ status: 'issued', refundOf: { id: 'p-1', number: 'BON-100' } }),
    );

    renderScreen(qc);

    expect(screen.queryByText('receipts.refund')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 4. Refund button visible even when receipt has been partially refunded
  // -------------------------------------------------------------------------
  it('shows the Refund button even when refundedBy is non-empty (partial-refund loosened check)', () => {
    const qc = buildQueryClient();
    qc.setQueryData(
      ['receipt', 'r-1'],
      makeReceipt({
        status: 'issued',
        refundOf: null,
        refundedBy: [{ id: 'r-2', number: 'BON-2' }],
      }),
    );

    renderScreen(qc);

    expect(screen.getByText('receipts.refund')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 5. "Refund of" linkage card — renders parent number; tapping calls replace
  // -------------------------------------------------------------------------
  it('renders "refundOf" link card with parent number and navigates on tap', () => {
    const qc = buildQueryClient();
    qc.setQueryData(
      ['receipt', 'r-1'],
      makeReceipt({ status: 'issued', refundOf: { id: 'p-1', number: 'BON-1' } }),
    );

    renderScreen(qc);

    expect(screen.getByText('#BON-1')).toBeTruthy();
    expect(screen.getByText('receipts.refundOf')).toBeTruthy();

    fireEvent.press(screen.getByText('#BON-1'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/receipts/p-1');
  });

  // -------------------------------------------------------------------------
  // 6. "Refunded by" linkage — one row per entry; tapping each calls replace
  // -------------------------------------------------------------------------
  it('renders one row per refundedBy entry and navigates on tap', () => {
    const qc = buildQueryClient();
    qc.setQueryData(
      ['receipt', 'r-1'],
      makeReceipt({
        status: 'issued',
        refundOf: null,
        refundedBy: [
          { id: 'rA', number: 'BON-A' },
          { id: 'rB', number: 'BON-B' },
        ],
      }),
    );

    renderScreen(qc);

    expect(screen.getByText('#BON-A')).toBeTruthy();
    expect(screen.getByText('#BON-B')).toBeTruthy();

    fireEvent.press(screen.getByText('#BON-A'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/receipts/rA');

    fireEvent.press(screen.getByText('#BON-B'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/receipts/rB');
  });

  // -------------------------------------------------------------------------
  // 7. Tap Refund action → PartialRefundSheet becomes visible
  // -------------------------------------------------------------------------
  it('opens PartialRefundSheet when the Refund action button is pressed', async () => {
    const qc = buildQueryClient();
    qc.setQueryData(['receipt', 'r-1'], makeReceipt({ status: 'issued', refundOf: null }));

    renderScreen(qc);

    expect(screen.queryByTestId('partial-refund-sheet')).toBeNull();

    fireEvent.press(screen.getByText('receipts.refund'));

    await waitFor(() => {
      expect(screen.getByTestId('partial-refund-sheet')).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------------
  // 8. Confirm refund → receiptApi.refund called with correct payload
  // -------------------------------------------------------------------------
  it('calls receiptApi.refund with the selections returned by PartialRefundSheet', async () => {
    const qc = buildQueryClient();
    qc.setQueryData(['receipt', 'r-1'], makeReceipt({ status: 'issued', refundOf: null }));

    (receiptApi.refund as jest.Mock).mockResolvedValue({
      data: { id: 'new-r', number: 'BON-9', total: '-100' },
    });

    renderScreen(qc);

    fireEvent.press(screen.getByText('receipts.refund'));
    await waitFor(() => screen.getByTestId('confirm-refund-btn'));

    await act(async () => {
      fireEvent.press(screen.getByTestId('confirm-refund-btn'));
    });

    await waitFor(() => {
      expect(receiptApi.refund).toHaveBeenCalledWith('r-1', {
        lineSelections: [{ sourceLineId: 'L', quantity: '1' }],
      });
    });
  });

  // -------------------------------------------------------------------------
  // 9. Refund success → router.replace + showToast.success
  // -------------------------------------------------------------------------
  it('calls router.replace and showToast.success after a successful refund', async () => {
    const qc = buildQueryClient();
    qc.setQueryData(['receipt', 'r-1'], makeReceipt({ status: 'issued', refundOf: null }));

    (receiptApi.refund as jest.Mock).mockResolvedValue({
      data: { id: 'new-r', number: 'BON-9', total: '-100' },
    });

    renderScreen(qc);

    fireEvent.press(screen.getByText('receipts.refund'));
    await waitFor(() => screen.getByTestId('confirm-refund-btn'));

    await act(async () => {
      fireEvent.press(screen.getByTestId('confirm-refund-btn'));
    });

    await waitFor(() => {
      expect(showToast.success).toHaveBeenCalledWith('receipts.refundSuccess', '#BON-9');
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)/receipts/new-r');
    });
  });

  // -------------------------------------------------------------------------
  // 10. Refund failure → showToast.error with server error string
  // -------------------------------------------------------------------------
  it('shows the server error message via showToast.error when the refund API fails', async () => {
    const qc = buildQueryClient();
    qc.setQueryData(['receipt', 'r-1'], makeReceipt({ status: 'issued', refundOf: null }));

    const serverErrorMessage = 'Receipt has already been refunded.';
    (receiptApi.refund as jest.Mock).mockRejectedValue({
      response: { data: { error: serverErrorMessage } },
    });

    renderScreen(qc);

    fireEvent.press(screen.getByText('receipts.refund'));
    await waitFor(() => screen.getByTestId('confirm-refund-btn'));

    await act(async () => {
      fireEvent.press(screen.getByTestId('confirm-refund-btn'));
    });

    await waitFor(() => {
      expect(showToast.error).toHaveBeenCalledWith(serverErrorMessage);
    });

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
