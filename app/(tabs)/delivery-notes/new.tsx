import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { deliveryNoteApi } from '../../../src/api/deliveryNotes';
import DeliveryNoteForm from '../../../src/components/delivery-notes/DeliveryNoteForm';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import type { CreateDeliveryNotePayload } from '../../../src/types';

export default function NewDeliveryNoteScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { copyOf, clientId, clientName } = useLocalSearchParams<{ copyOf?: string; clientId?: string; clientName?: string }>();

  const { data: source, isLoading: sourceLoading, isError: sourceError, refetch } = useQuery({
    queryKey: ['delivery-note', copyOf],
    queryFn: () => deliveryNoteApi.detail(copyOf!).then((r) => r.data),
    enabled: !!copyOf,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateDeliveryNotePayload) =>
      deliveryNoteApi.create(payload).then((r) => r.data.deliveryNote),
    onSuccess: (deliveryNote) => {
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      queryClient.invalidateQueries({ queryKey: ['document-series'] });
      showToast.success(t('deliveryNotes.createSuccess'), `#${deliveryNote.number}`);
      router.replace(`/(tabs)/delivery-notes/${deliveryNote.id}`);
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? err?.response?.data?.detail ?? t('error.generic');
      showToast.error(message);
    },
  });

  if (copyOf && sourceLoading) return <LoadingScreen />;
  if (copyOf && (sourceError || !source)) return <ErrorScreen onRetry={refetch} />;

  return (
    <DeliveryNoteForm
      onSubmit={(payload) => mutation.mutate(payload)}
      isSubmitting={mutation.isPending}
      copyOf={copyOf ? source : undefined}
      initialClient={clientId ? { id: clientId, name: clientName ?? '' } : undefined}
    />
  );
}
