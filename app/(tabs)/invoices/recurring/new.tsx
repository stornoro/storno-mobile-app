import React from 'react';
import { useRouter } from 'expo-router';
import { showToast } from '../../../../src/utils/feedback';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { recurringInvoiceApi } from '../../../../src/api/recurringInvoices';
import RecurringInvoiceForm from '../../../../src/components/recurring-invoices/RecurringInvoiceForm';
import type { CreateRecurringInvoicePayload } from '../../../../src/types';

export default function NewRecurringInvoiceScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (payload: CreateRecurringInvoicePayload) =>
      recurringInvoiceApi.create(payload).then((r) => r.data),
    onSuccess: (ri) => {
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      showToast.success(t('recurringInvoices.createSuccess'));
      router.replace(`/(tabs)/invoices/recurring/${ri.id}`);
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? t('error.generic');
      showToast.error(message);
    },
  });

  return (
    <RecurringInvoiceForm
      onSubmit={(payload) => mutation.mutate(payload)}
      isSubmitting={mutation.isPending}
    />
  );
}
