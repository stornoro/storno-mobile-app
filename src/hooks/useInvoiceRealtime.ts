import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useCompanyStore } from '../stores/companyStore';
import { useCentrifugo } from './useCentrifugo';

/**
 * The queries each kind of server event makes stale. The server says what changed in `type`
 * (`invoice.changed`, `proforma.changed`, `sync.completed`...); the prefix picks the group.
 * Keys are matched by prefix, so `['invoice']` covers every open invoice detail.
 */
const QUERIES_BY_KIND: Array<[prefix: string, keys: string[]]> = [
  ['proforma.', ['proforma-invoices', 'proforma-invoice']],
  ['receipt.', ['receipts', 'receipt', 'cash-register-balance', 'cashRegisterLedger', 'dashboard']],
  ['delivery_note.', ['delivery-notes', 'delivery-note']],
  ['recurring_invoice.', ['recurring-invoices', 'recurring-invoice']],
  ['client.', ['clients', 'client']],
];

/** Invoices, their payments and emails, ANAF answers, syncs: everything else on the channel. */
const INVOICE_QUERIES = [
  'invoices', 'invoice', 'invoice-payments', 'invoice-events', 'client-invoices', 'supplier-invoices',
  'rejectedInvoices', 'efacturaMessages', 'dashboard', 'syncStatus', 'clients', 'products', 'suppliers',
];

export function queriesForEvent(type: unknown): string[] {
  if (typeof type === 'string') {
    for (const [prefix, keys] of QUERIES_BY_KIND) {
      if (type.startsWith(prefix)) return keys;
    }
  }
  return INVOICE_QUERIES;
}

const ALL_QUERIES = [...new Set([...INVOICE_QUERIES, ...QUERIES_BY_KIND.flatMap(([, keys]) => keys)])];

export function useInvoiceRealtime() {
  const queryClient = useQueryClient();
  const companyId = useCompanyStore((s) => s.selectedCompanyId);
  const { subscribe } = useCentrifugo();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!companyId) return;

    const channel = `invoices:company_${companyId}`;

    const schedule = (keys: string[]) => {
      keys.forEach((key) => pendingRef.current.add(key));
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const stale = [...pendingRef.current];
        pendingRef.current.clear();
        stale.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      }, 500);
    };

    const off = subscribe(channel, (data: any) => schedule(queriesForEvent(data?.type)));

    // The socket is closed while the app is in the background: whatever changed meanwhile
    // was missed, so everything is refetched when the app comes back.
    let previous = AppState.currentState;
    const appState = AppState.addEventListener('change', (next) => {
      if (previous.match(/inactive|background/) && next === 'active') {
        schedule(ALL_QUERIES);
      }
      previous = next;
    });

    return () => {
      off();
      appState.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
      pendingRef.current.clear();
    };
  }, [companyId]);
}
