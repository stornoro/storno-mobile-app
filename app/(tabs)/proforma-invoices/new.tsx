import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { proformaInvoiceApi } from '../../../src/api/proformaInvoices';
import ProformaInvoiceForm from '../../../src/components/proforma-invoices/ProformaInvoiceForm';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import type { CreateProformaPayload } from '../../../src/types';

export default function NewProformaScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { copyOf, clientId, clientName } = useLocalSearchParams<{ copyOf?: string; clientId?: string; clientName?: string }>();

  const { data: source, isLoading: sourceLoading, isError: sourceError, refetch } = useQuery({
    queryKey: ['proforma-invoice', copyOf],
    queryFn: () => proformaInvoiceApi.detail(copyOf!).then((r) => r.data),
    enabled: !!copyOf,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateProformaPayload) => proformaInvoiceApi.create(payload).then((r) => r.data),
    onSuccess: (proforma) => {
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['document-series'] });
      showToast.success(t('proformaInvoices.createSuccess'), `#${proforma.number}`);
      router.replace(`/(tabs)/proforma-invoices/${proforma.id}`);
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? err?.response?.data?.detail ?? t('error.generic');
      showToast.error(message);
    },
  });

  if (copyOf && sourceLoading) return <LoadingScreen />;
  if (copyOf && (sourceError || !source)) return <ErrorScreen onRetry={refetch} />;

  return (
    <ProformaInvoiceForm
      onSubmit={(payload) => mutation.mutate(payload)}
      isSubmitting={mutation.isPending}
      copyOf={copyOf ? source : undefined}
      initialClient={clientId ? { id: clientId, name: clientName ?? '' } : undefined}
    />
  );
}
