jest.mock('../useCentrifugo', () => ({ useCentrifugo: () => ({ subscribe: jest.fn(() => jest.fn()) }) }));
jest.mock('../../stores/companyStore', () => ({ useCompanyStore: jest.fn() }));

import { queriesForEvent } from '../useInvoiceRealtime';

describe('queriesForEvent', () => {
  it('refreshes the open invoice, its payments and its events on invoice events', () => {
    for (const type of ['invoice.changed', 'invoice.submitted', 'invoice.validated', 'sync.completed', undefined]) {
      const keys = queriesForEvent(type);
      expect(keys).toEqual(expect.arrayContaining(['invoices', 'invoice', 'invoice-payments', 'invoice-events', 'dashboard']));
    }
  });

  it('keeps other documents to their own queries', () => {
    expect(queriesForEvent('proforma.changed')).toEqual(['proforma-invoices', 'proforma-invoice']);
    expect(queriesForEvent('delivery_note.changed')).toEqual(['delivery-notes', 'delivery-note']);
    expect(queriesForEvent('recurring_invoice.changed')).toEqual(['recurring-invoices', 'recurring-invoice']);
    expect(queriesForEvent('client.changed')).toEqual(['clients', 'client']);
    expect(queriesForEvent('receipt.changed')).toEqual(expect.arrayContaining(['receipts', 'receipt']));
    expect(queriesForEvent('proforma.changed')).not.toContain('invoices');
  });
});
