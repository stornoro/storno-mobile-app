import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Switch } from '../../../../src/components/ui/Switch';
import { Stack } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { documentSeriesApi } from '../../../../src/api/documentSeries';
import { invoiceDefaultsApi, type DocumentSeriesTypeOption } from '../../../../src/api/invoiceDefaults';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import {
  Button,
  Fab,
  GroupedItem,
  IconButton,
  KeyValueRow,
  ListRow,
  Section,
  StatusPill,
  TextField,
  ThemedText,
} from '../../../../src/components/ui';
import { FormSheet } from '../../../../src/components/shared/FormSheet';
import { Icon } from '../../../../src/components/ui/Icon';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import type { DocumentSeries } from '../../../../src/types';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';

const LIST_BOTTOM_INSET = 112;

const TYPE_LABEL_KEYS: Record<string, string> = {
  invoice: 'documentSeries.typeInvoice',
  proforma: 'documentSeries.typeProforma',
  credit_note: 'documentSeries.typeCreditNote',
  delivery_note: 'documentSeries.typeDeliveryNote',
  receipt: 'documentSeries.typeReceipt',
};
const FALLBACK_TYPE_VALUES = ['invoice', 'proforma', 'credit_note', 'delivery_note'];

export default function DocumentSeriesScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<DocumentSeries | null>(null);
  const [prefix, setPrefix] = useState('');
  const [type, setType] = useState('invoice');
  const [currentNumber, setCurrentNumber] = useState('1');
  const [active, setActive] = useState(true);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['document-series', selectedCompanyId],
    queryFn: () => documentSeriesApi.list().then((r) => r.data.data ?? []),
    enabled: !!selectedCompanyId,
  });

  const { data: defaults } = useQuery({
    queryKey: ['invoiceDefaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const typeLabel = (value: string, serverLabel?: string) =>
    TYPE_LABEL_KEYS[value] ? t(TYPE_LABEL_KEYS[value]) : (serverLabel ?? value);
  const seriesTypes: DocumentSeriesTypeOption[] = (
    defaults?.documentSeriesTypes ?? FALLBACK_TYPE_VALUES.map((value) => ({ value, label: value }))
  ).map((o) => ({ ...o, label: typeLabel(o.value, o.label) }));

  const createMutation = useMutation({
    mutationFn: (payload: { prefix: string; type: string; currentNumber: number; active: boolean }) =>
      documentSeriesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-series'] });
      setModalVisible(false);
      showToast.success(t('documentSeries.createSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: Partial<DocumentSeries> }) =>
      documentSeriesApi.update(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-series'] });
      setModalVisible(false);
      showToast.success(t('documentSeries.updateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (uuid: string) => documentSeriesApi.delete(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-series'] });
      showToast.success(t('documentSeries.deleteSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  function openCreate() {
    setEditing(null);
    setPrefix('');
    setType('invoice');
    setCurrentNumber('1');
    setActive(true);
    setModalVisible(true);
  }

  function openEdit(item: DocumentSeries) {
    setEditing(item);
    setPrefix(item.prefix);
    setType(item.type);
    setCurrentNumber(String(item.currentNumber));
    setActive(item.active);
    setModalVisible(true);
  }

  function onSave() {
    if (editing) {
      updateMutation.mutate({
        uuid: editing.id,
        data: {
          currentNumber: parseInt(currentNumber, 10) || 0,
          active,
        },
      });
    } else {
      if (!prefix.trim()) return;
      createMutation.mutate({
        prefix: prefix.trim().toUpperCase(),
        type,
        currentNumber: parseInt(currentNumber, 10) || 0,
        active,
      });
    }
  }

  async function onDelete(item: DocumentSeries) {
    if (await confirm({ title: t('documentSeries.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate(item.id);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const selectedTypeLabel = typeLabel(type, seriesTypes.find((st) => st.value === type)?.label);

  function openActions(item: DocumentSeries) {
    showActionSheet({
      title: item.prefix,
      actions: [
        { label: t('common.edit'), icon: 'create-outline', onPress: () => openEdit(item) },
        { label: t('common.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDelete(item) },
      ],
    });
  }

  if (isLoading) return <LoadingScreen />;

  const canManage = can(P.SERIES_MANAGE);
  const rows = data ?? [];
  const typeOptionsForPicker = seriesTypes;

  return (
    <View style={commonStyles.screen}>
      {canManage && Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <IconButton
                icon="add"
                variant="header"
                size={36}
                accessibilityLabel={t('documentSeries.addSeries')}
                onPress={openCreate}
              />
            ),
          }}
        />
      ) : null}
      <FlashList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="list-outline" title={t('documentSeries.noSeries')} />}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: DocumentSeries; index: number }) => {
          const actions: ContextMenuAction[] = canManage ? [
            { key: 'edit', title: t('common.edit'), onSelect: () => openEdit(item) },
            { key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => onDelete(item) },
          ] : [];
          return (
            <ContextMenuWrapper actions={actions}>
              <GroupedItem index={index} count={rows.length} onPress={canManage ? () => openEdit(item) : undefined}>
                <View style={styles.info}>
                  <View style={styles.titleRow}>
                    <ThemedText variant="rowTitle" numberOfLines={1} style={styles.titleText}>{item.prefix}</ThemedText>
                    {item.source !== 'manual' && (
                      <StatusPill tone="info" label={item.source === 'efactura' ? 'e-Factura' : item.source} />
                    )}
                  </View>
                  <ThemedText variant="footnote" tabular numberOfLines={1}>
                    {typeLabel(item.type)} · {t('documentSeries.currentNumber')}: {item.currentNumber}
                  </ThemedText>
                  <ThemedText variant="footnote" color="primary" tabular numberOfLines={1}>
                    {t('documentSeries.nextNumber')}: {item.nextNumber}
                  </ThemedText>
                </View>
                <ThemedText variant="footnote" color={item.active ? 'success' : 'secondary'}>
                  {item.active ? t('documentSeries.active') : t('documentSeries.inactive')}
                </ThemedText>
                {canManage && (
                  <IconButton
                    icon="ellipsis-horizontal"
                    size={36}
                    accessibilityLabel={t('common.moreActions')}
                    onPress={() => openActions(item)}
                  />
                )}
              </GroupedItem>
            </ContextMenuWrapper>
          );
        }}
      />

      {canManage && Platform.OS === 'android' && (
        <Fab onPress={openCreate} accessibilityLabel={t('documentSeries.addSeries')} />
      )}

      <FormSheet
        visible={modalVisible}
        title={editing ? t('documentSeries.editSeries') : t('documentSeries.addSeries')}
        onClose={() => setModalVisible(false)}
        compact
        footer={
          <Button
            title={t('common.save')}
            fullWidth
            onPress={onSave}
            loading={isSaving}
          />
        }
      >
        <View style={styles.form}>
          <TextField
            label={t('documentSeries.prefix')}
            value={prefix}
            onChangeText={setPrefix}
            autoCapitalize="characters"
            editable={!editing}
            placeholder="FACT"
          />

          {editing ? (
            <Section>
              <KeyValueRow label={t('documentSeries.type')} value={selectedTypeLabel} />
            </Section>
          ) : (
            <Section title={t('documentSeries.type')}>
              {typeOptionsForPicker.map((st) => (
                <ListRow
                  key={st.value}
                  title={st.label}
                  onPress={() => setType(st.value)}
                  trailing={type === st.value ? <Icon name="checkmark" size={20} color={colors.primary} /> : undefined}
                />
              ))}
            </Section>
          )}

          <TextField
            label={t('documentSeries.currentNumber')}
            value={currentNumber}
            onChangeText={setCurrentNumber}
            keyboardType="number-pad"
          />

          <Section>
            <ListRow
              title={t('documentSeries.active')}
              trailing={
                <Switch
                  value={active}
                  onValueChange={setActive}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              }
            />
          </Section>
        </View>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, paddingTop: spacing.sm },
  list: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: LIST_BOTTOM_INSET },
  info: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titleText: { flexShrink: 1 },
});
