import client from './client';
import type { VatReport, VatReportParams, VatOssReport, SalesAnalysisReport, BalanceAnalysisReport } from '../types';

export interface CashRegisterEntry {
  kind: 'receipt' | 'payment' | 'movement';
  documentNumber: string;
  documentType: 'chitanta' | 'plata' | 'depunere' | 'ridicare' | 'altele';
  description: string;
  in: string;
  out: string;
  balanceAfter: string;
  sourceId: string;
}

export interface CashRegisterDay {
  date: string;
  opening: string;
  totalIn: string;
  totalOut: string;
  closing: string;
  entries: CashRegisterEntry[];
}

export interface CashRegisterLedger {
  configured: boolean;
  currency?: string;
  openingBalanceDate?: string;
  from?: string;
  to?: string;
  days: CashRegisterDay[];
}

export const reportApi = {
  vatReport: (params: VatReportParams) =>
    client.get<VatReport>('/v1/reports/vat', { params }),

  vatOssReport: (year: number, quarter: number) =>
    client.get<VatOssReport>('/v1/reports/vat/oss', { params: { year, quarter } }),

  salesAnalysis: (dateFrom: string, dateTo: string) =>
    client.get<SalesAnalysisReport>('/v1/reports/sales', { params: { dateFrom, dateTo } }),

  balanceAnalysis: (year: number) =>
    client.get<BalanceAnalysisReport>('/v1/balances/analysis', { params: { year } }),

  balanceUpload: (file: FormData) =>
    client.post('/v1/balances/upload', file, { headers: { 'Content-Type': 'multipart/form-data' } }),

  balanceDelete: (id: string) =>
    client.delete(`/v1/balances/${id}`),

  cashRegisterLedger: (from: string, to: string) =>
    client.get<CashRegisterLedger>('/v1/cash-register/ledger', { params: { from, to } }),

  createCashMovement: (payload: {
    kind: 'deposit' | 'withdrawal' | 'other';
    direction?: 'in' | 'out';
    amount: string;
    movementDate: string;
    description?: string | null;
    documentNumber?: string | null;
  }) =>
    client.post('/v1/cash-register/movements', payload),

  deleteCashMovement: (uuid: string) =>
    client.delete(`/v1/cash-register/movements/${uuid}`),
};
