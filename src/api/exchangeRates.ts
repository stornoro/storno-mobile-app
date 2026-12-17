import client from './client';

export interface ExchangeRatesResponse {
  date: string;
  base: string;
  rates: Record<string, number>;
}

export interface ConvertResponse {
  amount: string;
  rate: string;
  from: string;
  to: string;
}

export const exchangeRateApi = {
  /** With `date`, the rates an invoice with that tax date uses; otherwise the latest ones. */
  list: (date?: string) =>
    client.get<ExchangeRatesResponse>('/v1/exchange-rates', { params: date ? { date } : undefined }),

  convert: (amount: number, from: string, to: string) =>
    client.get<ConvertResponse>('/v1/exchange-rates/convert', {
      params: { amount, from, to },
    }),
};
