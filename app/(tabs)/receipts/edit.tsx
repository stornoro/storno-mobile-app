import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { receiptApi } from '../../../src/api/receipts';
import ReceiptForm from '../../../src/components/receipts/ReceiptForm';
import { SkeletonCard } from '../../../src/components/ui/Skeleton';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { commonStyles, spacing } from '../../../src/theme';
import type { CreateReceiptPayload } from '../../../src/types';

export default function EditReceiptScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: receipt, isLoading, isError, refetch } = useQuery({
    queryKey: ['receipt', uuid],
    queryFn: () => receiptApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateReceiptPayload) =>
      receiptApi.update(uuid!, payload).then((r) => r.data),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['receipt', uuid] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      showToast.success(t('receipts.updateSuccess'), `#${updated.number}`);
      router.back();
    },
    onError: (err: any) => {
      const message = err?.response?.data?.error ?? err?.response?.data?.detail ?? t('error.generic');
      showToast.error(message);
    },
  });

  if (isLoading) {
    return (
      <ScrollView style={commonStyles.screen} contentContainerStyle={styles.content}>
        <SkeletonCard lines={4} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={3} />
      </ScrollView>
    );
  }

  if (isError || !receipt) return <ErrorScreen onRetry={refetch} />;

  return (
    <ReceiptForm
      receipt={receipt}
      onSubmit={(payload) => mutation.mutate(payload)}
      isSubmitting={mutation.isPending}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.sm,
    paddingBottom: 40,
  },
});
