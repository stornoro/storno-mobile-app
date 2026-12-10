import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { invoiceApi } from '../../../src/api/invoices';
import { telemetry } from '../../../src/utils/telemetry';
import { INVOICE_EVENTS } from '../../../src/constants/telemetryEvents';
import InvoiceForm from '../../../src/components/invoices/InvoiceForm';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import type { CreateInvoicePayload, ValidationResponse } from '../../../src/types';

export default function NewInvoiceScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { refundOf, copyOf, clientId, clientName } = useLocalSearchParams<{ refundOf?: string; copyOf?: string; clientId?: string; clientName?: string }>();

  const [validationErrors, setValidationErrors] = useState<ValidationResponse | null>(null);
  const [savedInvoiceId, setSavedInvoiceId] = useState<string | null>(null);

  // Fetch parent invoice when creating a refund
  const { data: refundParent } = useQuery({
    queryKey: ['invoice', refundOf],
    queryFn: () => invoiceApi.detail(refundOf!).then((r) => r.data),
    enabled: !!refundOf,
  });

  const { data: copySource, isLoading: copyLoading, isError: copyError, refetch: refetchCopy } = useQuery({
    queryKey: ['invoice', copyOf],
    queryFn: () => invoiceApi.detail(copyOf!).then((r) => r.data),
    enabled: !!copyOf,
  });

  const mutation = useMutation({
    mutationFn: async (payload: CreateInvoicePayload) => {
      const { invoice, validation } = await invoiceApi.create(payload).then((r) => r.data);
      return { invoice, validation };
    },
    onSuccess: ({ invoice, validation }) => {
      telemetry.track(INVOICE_EVENTS.CREATED, { refund: !!refundOf, copy: !!copyOf });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['document-series'] });

      if (validation && !validation.valid && validation.errors.length > 0) {
        // Keep form open, show validation errors inline
        setValidationErrors(validation as ValidationResponse);
        setSavedInvoiceId(invoice.id);
        showToast.success(t('invoices.createSuccess'), t('invoices.validationFixHint'));
        return;
      }

      setValidationErrors(null);
      showToast.success(t('invoices.createSuccess'), `#${invoice.number}`);
      router.replace(`/(tabs)/invoices/${invoice.id}`);
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? err?.response?.data?.detail ?? t('error.generic');
      showToast.error(message);
    },
  });

  function handleCloseWithErrors() {
    if (savedInvoiceId) {
      router.replace(`/(tabs)/invoices/${savedInvoiceId}`);
    }
  }

  if (copyOf && copyLoading) return <LoadingScreen />;
  if (copyOf && (copyError || !copySource)) return <ErrorScreen onRetry={refetchCopy} />;

  return (
    <InvoiceForm
      onSubmit={(payload) => { setValidationErrors(null); mutation.mutate(payload); }}
      isSubmitting={mutation.isPending}
      refundOfInvoice={refundParent ?? undefined}
      copyOfInvoice={copyOf ? copySource : undefined}
      initialClient={clientId ? { id: clientId, name: clientName ?? '' } : undefined}
      validationErrors={validationErrors}
      onCloseWithErrors={handleCloseWithErrors}
    />
  );
}
