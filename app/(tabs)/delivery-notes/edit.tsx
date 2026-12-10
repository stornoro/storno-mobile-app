import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { showToast } from '../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { deliveryNoteApi } from '../../../src/api/deliveryNotes';
import DeliveryNoteForm from '../../../src/components/delivery-notes/DeliveryNoteForm';
import { SkeletonCard } from '../../../src/components/ui/Skeleton';
import { ErrorScreen } from '../../../src/components/ui/ErrorScreen';
import { commonStyles, spacing } from '../../../src/theme';
import type { CreateDeliveryNotePayload } from '../../../src/types';

export default function EditDeliveryNoteScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: deliveryNote, isLoading, isError, refetch } = useQuery({
    queryKey: ['delivery-note', uuid],
    queryFn: () => deliveryNoteApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateDeliveryNotePayload) =>
      deliveryNoteApi.update(uuid!, payload).then((r) => r.data.deliveryNote),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['delivery-note', uuid] });
      queryClient.invalidateQueries({ queryKey: ['delivery-notes'] });
      showToast.success(t('deliveryNotes.updateSuccess'), `#${updated.number}`);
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

  if (isError || !deliveryNote) return <ErrorScreen onRetry={refetch} />;

  return (
    <DeliveryNoteForm
      deliveryNote={deliveryNote}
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
