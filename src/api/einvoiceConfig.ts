import client from './client';

export interface EInvoiceProviderInfo {
  value: string;
  label: string;
  country: string;
}

export interface EInvoiceConfigItem {
  id: string;
  provider: string;
  enabled: boolean;
  maskedConfig: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export const einvoiceConfigApi = {
  listProviders: () =>
    client.get<EInvoiceProviderInfo[]>('/v1/einvoice/providers'),

  listConfigs: (companyId: string) =>
    client.get<EInvoiceConfigItem[]>(`/v1/companies/${companyId}/einvoice-config`),

  saveConfig: (companyId: string, data: { provider: string; enabled?: boolean; config?: Record<string, unknown> }) =>
    client.post<EInvoiceConfigItem>(`/v1/companies/${companyId}/einvoice-config`, data),

  deleteConfig: (companyId: string, provider: string) =>
    client.delete(`/v1/companies/${companyId}/einvoice-config/${provider}`),

  testConnection: (companyId: string, data: { provider: string; config: Record<string, unknown> }) =>
    client.post<{ success: boolean; error: string | null }>(`/v1/companies/${companyId}/einvoice-config/test`, data),
};
