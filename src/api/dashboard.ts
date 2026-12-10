import client from './client';
import type { DashboardStats } from '../types';

export interface CashRegisterBalance {
  configured: boolean;
  cashAccountId?: string;
  currency?: string;
  openingBalance?: string;
  openingBalanceDate?: string;
  cashReceipts?: string;
  cashPayments?: string;
  currentBalance?: string;
}

export const dashboardApi = {
  stats: (params?: { dateFrom?: string; dateTo?: string }) =>
    client.get<DashboardStats>('/v1/dashboard/stats', { params }),
  cashRegisterBalance: () =>
    client.get<CashRegisterBalance>('/v1/cash-register/balance'),
};
