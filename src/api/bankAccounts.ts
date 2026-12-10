import client from './client';
import type { BankAccount } from '../types';

export const bankAccountApi = {
  list: () =>
    client.get<{ data: BankAccount[] }>('/v1/bank-accounts'),

  create: (data: {
    iban?: string;
    bankName?: string;
    currency: string;
    isDefault?: boolean;
    type?: 'bank' | 'cash';
    openingBalance?: string;
    openingBalanceDate?: string;
  }) =>
    client.post<BankAccount>('/v1/bank-accounts', data),

  update: (uuid: string, data: Partial<BankAccount>) =>
    client.patch<BankAccount>(`/v1/bank-accounts/${uuid}`, data),

  delete: (uuid: string) =>
    client.delete(`/v1/bank-accounts/${uuid}`),
};
