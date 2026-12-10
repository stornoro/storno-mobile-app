import React, { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { invoiceApi } from '../../../src/api/invoices';
import InvoiceForm from '../../../src/components/invoices/InvoiceForm';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import type { CreateInvoicePayload, ValidationResponse } from '../../../src/types';

export default function EditInvoiceScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [validationErrors, setValidationErrors] = useState<ValidationResponse | null>(null);

  const { data: invoice, isLoading, isError, refetch } = useQuery({
    queryKey: ['invoice', uuid],
    queryFn: () => invoiceApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  // Redirect if not editable (cancelled or sent to ANAF)
  useEffect(() => {
    if (invoice && (invoice.status === 'cancelled' || (invoice.anafUploadId && invoice.status !== 'rejected'))) {
      showToast.error(t('invoices.notEditable'));
      router.back();
    }
  }, [invoice]);

  const mutation = useMutation({
    mutationFn: async (payload: CreateInvoicePayload) => {
      const { invoice, validation } = await invoiceApi.update(uuid!, payload).then((r) => r.data);
      return { invoice, validation };
    },
    onSuccess: ({ invoice: updatedInvoice, validation }) => {
      queryClient.invalidateQueries({ queryKey: ['invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });

      if (validation && !validation.valid && validation.errors.length > 0) {
        // Keep form open, show validation errors inline
        setValidationErrors(validation as ValidationResponse);
        showToast.success(t('invoices.updateSuccess'), t('invoices.validationFixHint'));
        return;
      }

      setValidationErrors(null);
      showToast.success(t('invoices.updateSuccess'));
      router.back();
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? err?.response?.data?.detail ?? t('error.generic');
      showToast.error(message);
    },
  });

  function handleCloseWithErrors() {
    router.back();
  }

  if (isLoading) return <LoadingScreen />;
  if (isError || !invoice) return <ErrorScreen onRetry={refetch} />;
  if (invoice.status === 'cancelled' || (invoice.anafUploadId && invoice.status !== 'rejected')) return null;

  return (
    <InvoiceForm
      invoice={invoice}
      onSubmit={(payload) => { setValidationErrors(null); mutation.mutate(payload); }}
      isSubmitting={mutation.isPending}
      validationErrors={validationErrors}
      onCloseWithErrors={handleCloseWithErrors}
    />
  );
}
