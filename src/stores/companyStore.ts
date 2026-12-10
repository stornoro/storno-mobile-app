import { create } from 'zustand';
import { storage } from '../utils/storage';
import { STORAGE_KEYS } from '../utils/constants';
import { companyApi } from '../api/companies';
import { queryClient } from '../api/queryClient';
import { telemetry } from '../utils/telemetry';
import { ACCOUNT_EVENTS } from '../constants/telemetryEvents';
import type { Company } from '../types';

interface CompanyState {
  companies: Company[];
  selectedCompanyId: string | null;
  isLoading: boolean;
  /** Time of the last successful company fetch, 0 before the first one. */
  lastFetchedAt: number;

  init: () => Promise<void>;
  fetchCompanies: () => Promise<void>;
  /** Refetch only when the last successful fetch is older than `minIntervalMs`. */
  refreshCompanies: (minIntervalMs?: number) => Promise<void>;
  selectCompany: (id: string) => void;
  currentCompany: () => Company | undefined;
}

/** Company data (modules, permissions) is refetched at most this often by the soft triggers. */
export const COMPANY_REFRESH_MIN_MS = 30_000;

export const useCompanyStore = create<CompanyState>((set, get) => ({
  companies: [],
  selectedCompanyId: null,
  isLoading: true,
  lastFetchedAt: 0,

  init: async () => {
    try {
      const savedId = await storage.get(STORAGE_KEYS.SELECTED_COMPANY_ID);
      if (savedId) {
        set({ selectedCompanyId: savedId });
      }
      await get().fetchCompanies();
    } catch {
      set({ isLoading: false });
    }
  },

  fetchCompanies: async () => {
    try {
      const response = await companyApi.list();
      const companies: Company[] = response.data.data ?? [];
      const { selectedCompanyId } = get();

      // If no company selected or selected company not in list, pick first
      let activeId = selectedCompanyId;
      if (!activeId || !companies.find((c) => c.id === activeId)) {
        activeId = companies[0]?.id ?? null;
        if (activeId) {
          await storage.set(STORAGE_KEYS.SELECTED_COMPANY_ID, activeId);
        }
      }

      set({
        companies,
        selectedCompanyId: activeId,
        isLoading: false,
        lastFetchedAt: Date.now(),
      });
    } catch {
      set({ isLoading: false });
    }
  },

  refreshCompanies: async (minIntervalMs = COMPANY_REFRESH_MIN_MS) => {
    if (Date.now() - get().lastFetchedAt < minIntervalMs) return;
    await get().fetchCompanies();
  },

  selectCompany: (id: string) => {
    const prev = get().selectedCompanyId;
    // fire and forget: the selection lives in the store, the keystore copy only survives a restart
    void storage.set(STORAGE_KEYS.SELECTED_COMPANY_ID, id).catch(() => {});
    set({ selectedCompanyId: id });

    if (prev && prev !== id) {
      telemetry.track(ACCOUNT_EVENTS.COMPANY_SWITCHED);
      // Clear all company-scoped query caches so stale data is never shown
      queryClient.removeQueries({ queryKey: ['invoices'] });
      queryClient.removeQueries({ queryKey: ['dashboard'] });
      queryClient.removeQueries({ queryKey: ['clients'] });
      queryClient.removeQueries({ queryKey: ['products'] });
      queryClient.removeQueries({ queryKey: ['suppliers'] });
      queryClient.removeQueries({ queryKey: ['syncStatus'] });
      queryClient.removeQueries({ queryKey: ['anafStatus'] });
      queryClient.removeQueries({ queryKey: ['efacturaMessages'] });
      queryClient.removeQueries({ queryKey: ['bankAccounts'] });
      queryClient.removeQueries({ queryKey: ['document-series'] });
      queryClient.removeQueries({ queryKey: ['vatRates'] });
      queryClient.removeQueries({ queryKey: ['emailTemplates'] });
      queryClient.removeQueries({ queryKey: ['vatReport'] });
      queryClient.removeQueries({ queryKey: ['vatOssReport'] });
    }
  },

  currentCompany: () => {
    const { companies, selectedCompanyId } = get();
    return companies.find((c) => c.id === selectedCompanyId);
  },
}));
