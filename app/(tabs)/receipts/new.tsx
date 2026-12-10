import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { receiptApi } from '../../../src/api/receipts';
import ReceiptForm from '../../../src/components/receipts/ReceiptForm';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import type { CreateReceiptPayload } from '../../../src/types';

export default function NewReceiptScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { copyOf, clientId, clientName } = useLocalSearchParams<{ copyOf?: string; clientId?: string; clientName?: string }>();

  const { data: source, isLoading: sourceLoading, isError: sourceError, refetch } = useQuery({
    queryKey: ['receipt', copyOf],
    queryFn: () => receiptApi.detail(copyOf!).then((r) => r.data),
    enabled: !!copyOf,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateReceiptPayload) => receiptApi.create(payload).then((r) => r.data),
    onSuccess: (receipt) => {
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      queryClient.invalidateQueries({ queryKey: ['document-series'] });
      showToast.success(t('receipts.createSuccess'), `#${receipt.number}`);
      router.replace(`/(tabs)/receipts/${receipt.id}`);
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? err?.response?.data?.detail ?? t('error.generic');
      showToast.error(message);
    },
  });

  if (copyOf && sourceLoading) return <LoadingScreen />;
  if (copyOf && (sourceError || !source)) return <ErrorScreen onRetry={refetch} />;

  return (
    <ReceiptForm
      onSubmit={(payload) => mutation.mutate(payload)}
      isSubmitting={mutation.isPending}
      copyOf={copyOf ? source : undefined}
      initialClient={clientId ? { id: clientId, name: clientName ?? '' } : undefined}
    />
  );
}
