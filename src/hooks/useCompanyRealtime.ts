import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { showToast } from '../utils/feedback';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../stores/authStore';
import { useCompanyStore } from '../stores/companyStore';
import { useCentrifugo } from './useCentrifugo';

/**
 * Listens for company-level events on the user's notification channel.
 * Handles: company.removed, company.created, company.restored,
 * company.updated, company.reset.
 */
export function useCompanyRealtime() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const { subscribe } = useCentrifugo();
  const selectedRef = useRef(selectedCompanyId);

  useEffect(() => {
    selectedRef.current = selectedCompanyId;
  }, [selectedCompanyId]);

  useEffect(() => {
    if (!user?.id) return;

    const channel = `notifications:user_${user.id}`;

    subscribe(channel, async (data: any) => {
      const type = data?.type;

      if (type === 'company.removed') {
        const removedId = data.companyId;
        const removedName = data.companyName ?? 'Compania';

        // Refresh the company list — auto-selects first available if current was removed
        await useCompanyStore.getState().fetchCompanies();
        // Invalidate all data queries since company context may have changed
        queryClient.invalidateQueries();

        if (removedId && removedId === selectedRef.current) {
          showToast.info(
            'Companie eliminata',
            `${removedName} a fost eliminata. S-a selectat automat alta companie.`,
          );
          router.replace('/(tabs)' as any);
        }
      } else if (type === 'company.created' || type === 'company.restored') {
        queryClient.invalidateQueries({ queryKey: ['companies'] });
        queryClient.invalidateQueries({ queryKey: ['companies-deleted'] });
      } else if (type === 'company.updated') {
        // The store holds enabledModules and the tab bar, menu and screens follow it.
        useCompanyStore.getState().fetchCompanies().catch(() => {});
        queryClient.invalidateQueries({ queryKey: ['companies'] });
        if (data.companyId) {
          queryClient.invalidateQueries({ queryKey: ['company', data.companyId] });
        }
      } else if (type === 'company.reset') {
        queryClient.invalidateQueries({ queryKey: ['companies'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['syncStatus'] });
      }
    });
  }, [user?.id]);
}
