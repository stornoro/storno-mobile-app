import client from './client';

export interface RegistryCompany {
  denumire: string;
  cod_unic: string;
  cod_inmatriculare: string | null;
  adresa: string | null;
  localitate: string | null;
  nume_judet: string | null;
  radiat: boolean;
}

export interface RegistrySearchResponse {
  data: RegistryCompany[];
}

export interface CityOption {
  label: string;
  value: string;
}

export const registryApi = {
  search: (q: string, limit = 20) =>
    client.get<RegistrySearchResponse>('/v1/company-registry/search', {
      params: { q, limit },
    }),

  cities: (county: string, q = '') =>
    client.get<{ data: CityOption[] }>('/v1/company-registry/cities', {
      params: { county, q },
    }),
};
