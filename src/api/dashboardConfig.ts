import client from './client';

export interface WidgetConfigItem {
  id: string;
  position: number;
  visible: boolean;
}

export interface DashboardConfigResponse {
  widgets: WidgetConfigItem[];
}

export interface CatalogWidget {
  id: string;
  name_key: string;
  description_key: string;
  size: 'sm' | 'md' | 'lg' | 'xl';
  category: string;
}

export interface CatalogResponse {
  widgets: CatalogWidget[];
}

export interface TopClientRevenue {
  id: string;
  name: string;
  amount: string;
  invoiceCount: number;
}

export interface TopClientsRevenueResponse {
  currency: string;
  clients: TopClientRevenue[];
}

export interface TopProductRevenue {
  id: string;
  name: string;
  amount: string;
  quantity: number;
}

export interface TopProductsRevenueResponse {
  currency: string;
  products: TopProductRevenue[];
}

export interface TopOutstandingClient {
  id: string;
  name: string;
  amount: string;
  invoiceCount: number;
}

export interface TopOutstandingClientsResponse {
  currency: string;
  clients: TopOutstandingClient[];
}

export const dashboardConfigApi = {
  getConfig: () =>
    client.get<DashboardConfigResponse>('/v1/dashboard/config'),

  saveConfig: (widgets: WidgetConfigItem[]) =>
    client.put<DashboardConfigResponse>('/v1/dashboard/config', { widgets }),

  getCatalog: () =>
    client.get<CatalogResponse>('/v1/dashboard/widgets/catalog'),

  getTopClientsRevenue: (params?: { dateFrom?: string; dateTo?: string; limit?: number }) =>
    client.get<TopClientsRevenueResponse>('/v1/dashboard/top-clients-revenue', { params }),

  getTopProductsRevenue: (params?: { dateFrom?: string; dateTo?: string; limit?: number }) =>
    client.get<TopProductsRevenueResponse>('/v1/dashboard/top-products-revenue', { params }),

  getTopOutstandingClients: (params?: { limit?: number }) =>
    client.get<TopOutstandingClientsResponse>('/v1/dashboard/top-outstanding-clients', { params }),
};
