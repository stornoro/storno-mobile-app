/**
 * Tests for SaleCompleteSheet — the post-sale summary modal.
 *
 * Covered:
 *  1. Hidden when outcome=null (modal's visible prop is false)
 *  2. Issued outcome: checkmark icon, sale number, total charged, action tiles
 *  3. Queued outcome: cloud icon, queued title, queued subtitle, total — no PDF/email/view tiles
 *  4. "New sale" button → calls onClose
 *  5. "View receipt" tile → calls onView(receipt.id)
 *  6. Email tile → toggles email mode; entering email + tapping send → receiptApi.sendEmail
 *  7. PDF tile → calls FileSystem.downloadAsync then Sharing.shareAsync
 *  8. Reset on close: email mode resets when outcome flips to null
 */

import './setup';

import React from 'react';
import { Modal } from 'react-native';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react-native';

// Mock the receipts API before importing the component
jest.mock('../../../api/receipts', () => ({
  receiptApi: {
    sendEmail: jest.fn().mockResolvedValue({}),
    create: jest.fn(),
    issue: jest.fn(),
  },
}));

// Mock stores used internally
// The store is read both as a hook (useWhiteLabel, through the theme) and through getState()
jest.mock('../../../stores/authStore', () => {
  const state = { token: 'test-token', user: null };
  const useAuthStore = Object.assign(
    jest.fn((selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state)),
    { getState: jest.fn(() => state) },
  );
  return { useAuthStore };
});

jest.mock('../../../stores/companyStore', () => ({
  useCompanyStore: {
    getState: jest.fn(() => ({ selectedCompanyId: 'company-1' })),
  },
}));

// Silence the useHaptic dependency
jest.mock('../../../hooks/useHaptic', () => ({
  triggerHaptic: jest.fn(),
}));

import { SaleCompleteSheet } from '../SaleCompleteSheet';
import { receiptApi } from '../../../api/receipts';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

type IssuedOutcome = { kind: 'issued'; id: string; number: string; total: number };
type QueuedOutcome = { kind: 'queued'; id: string; total: number };

const issuedOutcome: IssuedOutcome = {
  kind: 'issued',
  id: 'receipt-uuid-1',
  number: 'BON-001',
  total: 123.45,
};

const queuedOutcome: QueuedOutcome = {
  kind: 'queued',
  id: 'queue-uuid-1',
  total: 67.89,
};

const defaultProps = {
  currency: 'RON',
  onClose: jest.fn(),
  onView: jest.fn(),
};

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('SaleCompleteSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // 1. Hidden when outcome=null — modal's visible prop is false
  // -------------------------------------------------------------------------
  it('renders a Modal with visible=false when outcome is null', () => {
    render(
      <SaleCompleteSheet
        {...defaultProps}
        outcome={null}
      />,
    );

    const modal = screen.UNSAFE_getByType(Modal);
    expect(modal.props.visible).toBe(false);
  });

  // -------------------------------------------------------------------------
  // 2. Issued outcome: checkmark icon, sale number, total charged, action tiles
  // -------------------------------------------------------------------------
  it('renders checkmark icon, sale number, total, and action tiles for issued outcome', () => {
    render(
      <SaleCompleteSheet
        {...defaultProps}
        outcome={issuedOutcome}
      />,
    );

    // Checkmark icon (mocked as Text with testID "icon-checkmark")
    expect(screen.getByTestId('icon-checkmark')).toBeTruthy();
    // Sale number: i18n key pos.saleNumber with number interpolated → "pos.saleNumber"
    // (the mock returns the key with {{number}} replaced by "BON-001")
    expect(screen.getByText('pos.saleNumber')).toBeTruthy();
    // Total charged: formatMoney(123.45, 'RON') → "123,45 RON"
    expect(screen.getByText('123,45 RON')).toBeTruthy();
    // Action tile labels (i18n keys)
    expect(screen.getByText('pos.printPdf')).toBeTruthy();
    expect(screen.getByText('pos.sendEmail')).toBeTruthy();
    expect(screen.getByText('pos.viewReceipt')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // 3. Queued outcome: cloud icon, queued title, queued subtitle, total — no tiles
  // -------------------------------------------------------------------------
  it('renders cloud icon, queued title, subtitle, total and hides action tiles for queued outcome', () => {
    render(
      <SaleCompleteSheet
        {...defaultProps}
        outcome={queuedOutcome}
      />,
    );

    // Cloud upload icon
    expect(screen.getByTestId('icon-cloud-upload-outline')).toBeTruthy();
    // Queued title i18n key
    expect(screen.getByText('pos.pending.queuedTitle')).toBeTruthy();
    // Queued subtitle i18n key
    expect(screen.getByText('pos.pending.queuedSubtitle')).toBeTruthy();
    // Total: formatMoney(67.89, 'RON') → "67,89 RON"
    expect(screen.getByText('67,89 RON')).toBeTruthy();
    // Action tiles should NOT be present
    expect(screen.queryByText('pos.printPdf')).toBeNull();
    expect(screen.queryByText('pos.viewReceipt')).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 4. "New sale" button → calls onClose
  // -------------------------------------------------------------------------
  it('calls onClose when the New Sale button is pressed', () => {
    const onClose = jest.fn();
    render(
      <SaleCompleteSheet
        {...defaultProps}
        onClose={onClose}
        outcome={issuedOutcome}
      />,
    );

    fireEvent.press(screen.getByText('pos.newSale'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 5. "View receipt" tile → calls onView(receipt.id)
  // -------------------------------------------------------------------------
  it('calls onView with the receipt id when View Receipt tile is pressed', () => {
    const onView = jest.fn();
    render(
      <SaleCompleteSheet
        {...defaultProps}
        onView={onView}
        outcome={issuedOutcome}
      />,
    );

    fireEvent.press(screen.getByText('pos.viewReceipt'));
    expect(onView).toHaveBeenCalledTimes(1);
    expect(onView).toHaveBeenCalledWith('receipt-uuid-1');
  });

  // -------------------------------------------------------------------------
  // 6. Email tile toggles email mode; entering email + tapping send → sendEmail
  // -------------------------------------------------------------------------
  it('toggles email input mode and calls receiptApi.sendEmail with the entered address', async () => {
    render(
      <SaleCompleteSheet
        {...defaultProps}
        outcome={issuedOutcome}
      />,
    );

    // Tap the email tile to enter email mode
    fireEvent.press(screen.getByText('pos.sendEmail'));

    // Email input should now be visible
    const input = screen.getByPlaceholderText('cumparator@email.com');
    expect(input).toBeTruthy();

    // Type an email address
    fireEvent.changeText(input, 'test@example.com');

    // Tap the send button (pos.sendEmail appears again as the primary action label)
    await act(async () => {
      fireEvent.press(screen.getByText('pos.sendEmail'));
    });

    expect(receiptApi.sendEmail).toHaveBeenCalledTimes(1);
    expect(receiptApi.sendEmail).toHaveBeenCalledWith('receipt-uuid-1', { to: 'test@example.com' });
  });

  // -------------------------------------------------------------------------
  // 7. PDF tile → calls FileSystem.downloadAsync then Sharing.shareAsync
  // -------------------------------------------------------------------------
  it('calls downloadAsync and shareAsync when the PDF tile is pressed', async () => {
    const FileSystem = jest.requireMock('expo-file-system/legacy');
    const Sharing = jest.requireMock('expo-sharing');

    render(
      <SaleCompleteSheet
        {...defaultProps}
        outcome={issuedOutcome}
      />,
    );

    await act(async () => {
      fireEvent.press(screen.getByText('pos.printPdf'));
    });

    expect(FileSystem.downloadAsync).toHaveBeenCalledTimes(1);
    // The URL includes the receipt id
    const [url] = FileSystem.downloadAsync.mock.calls[0];
    expect(url).toContain('receipt-uuid-1');

    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 8. Reset on close: email mode resets when outcome flips to null
  // -------------------------------------------------------------------------
  it('resets email mode when outcome becomes null and the sheet is reopened', async () => {
    const { rerender } = render(
      <SaleCompleteSheet
        {...defaultProps}
        outcome={issuedOutcome}
      />,
    );

    // Enter email mode
    fireEvent.press(screen.getByText('pos.sendEmail'));
    // Email input should be visible
    expect(screen.getByPlaceholderText('cumparator@email.com')).toBeTruthy();

    // Close the sheet by setting outcome to null
    await act(async () => {
      rerender(
        <SaleCompleteSheet
          {...defaultProps}
          outcome={null}
        />,
      );
    });

    // Reopen with a fresh issued outcome
    await act(async () => {
      rerender(
        <SaleCompleteSheet
          {...defaultProps}
          outcome={issuedOutcome}
        />,
      );
    });

    // Email mode should have been reset — input should not be visible
    expect(screen.queryByPlaceholderText('cumparator@email.com')).toBeNull();
    // Action tiles should be back
    expect(screen.getByText('pos.sendEmail')).toBeTruthy();
    expect(screen.getByText('pos.printPdf')).toBeTruthy();
  });
});
