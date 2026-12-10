import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { recurringInvoiceApi } from '../../../../src/api/recurringInvoices';
import RecurringInvoiceForm from '../../../../src/components/recurring-invoices/RecurringInvoiceForm';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import type { CreateRecurringInvoicePayload } from '../../../../src/types';

export default function EditRecurringInvoiceScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: ri, isLoading, isError, refetch } = useQuery({
    queryKey: ['recurring-invoice', uuid],
    queryFn: () => recurringInvoiceApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateRecurringInvoicePayload) =>
      recurringInvoiceApi.update(uuid!, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      showToast.success(t('recurringInvoices.updateSuccess'));
      router.back();
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? t('error.generic');
      showToast.error(message);
    },
  });

  if (isLoading) return <LoadingScreen />;
  if (isError || !ri) return <ErrorScreen onRetry={refetch} />;

  return (
    <RecurringInvoiceForm
      recurringInvoice={ri}
      onSubmit={(payload) => mutation.mutate(payload)}
      isSubmitting={mutation.isPending}
    />
  );
}
