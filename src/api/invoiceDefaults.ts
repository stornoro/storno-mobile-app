import client from './client';

export interface VatRateOption {
  rate: string;
  label: string;
  categoryCode: string;
  default: boolean;
}

export interface UnitOfMeasureOption {
  value: string;
  label?: string;
  labelKey?: string;
  code: string;
}

export interface DocumentSeriesTypeOption {
  value: string;
  label: string;
}

export interface PaymentMethodOption {
  value: string;
  label: string;
}

export interface CountyOption {
  code: string;
  label: string;
}

export interface CountryOption {
  code: string;
  label: string;
}

export interface InvoiceDefaultsResponse {
  vatRates: VatRateOption[];
  currencies: string[];
  defaultCurrency: string;
  defaultPaymentTermDays: number;
  defaultUnitOfMeasure: string;
  unitsOfMeasure: UnitOfMeasureOption[];
  documentSeriesTypes: DocumentSeriesTypeOption[];
  paymentMethods: PaymentMethodOption[];
  exchangeRates: Record<string, number>;
  exchangeRateDate: string | null;
  isVatPayer: boolean;
  reverseCharge?: boolean;
  ossApplicable?: boolean;
  ossVatRate?: { rate: string; label: string; categoryCode: string } | null;
  countries: CountryOption[];
  counties: CountyOption[];
}

export const invoiceDefaultsApi = {
  get: () =>
    client.get<InvoiceDefaultsResponse>('/v1/invoice-defaults'),
  getForClient: (clientId: string) =>
    client.get<InvoiceDefaultsResponse>('/v1/invoice-defaults', { params: { clientId } }),
};
