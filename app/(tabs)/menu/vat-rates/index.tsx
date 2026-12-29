import React, {useState } from 'react';
import { View, StyleSheet, Modal, Pressable, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Switch } from '../../../../src/components/ui/Switch';
import { Stack } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { vatRateApi } from '../../../../src/api/vatRates';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { spacing, borderRadius } from '../../../../src/theme';
import { Button, IconButton, Fab, ListRow, Section, SegmentedControl, StatusPill, TextField, ThemedText } from '../../../../src/components/ui';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { formatVatRate } from '../../../../src/utils/money';
import type { VatRate } from '../../../../src/types';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';

const CATEGORY_CODES = ['S', 'Z', 'E', 'AE'];

export default function VatRatesScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<VatRate | null>(null);
  const [rate, setRate] = useState('');
  const [label, setLabel] = useState('');
  const [categoryCode, setCategoryCode] = useState('S');
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['vatRates', selectedCompanyId],
    queryFn: () => vatRateApi.list().then((r) => r.data.data ?? []),
    enabled: !!selectedCompanyId,
  });

  const createMutation = useMutation({
    mutationFn: (payload: { rate: string; label: string; categoryCode: string; isDefault?: boolean; isActive?: boolean }) =>
      vatRateApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vatRates'] });
      queryClient.invalidateQueries({ queryKey: ['invoiceDefaults'] });
      setModalVisible(false);
      showToast.success(t('vatRates.createSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: Partial<VatRate> }) =>
      vatRateApi.update(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vatRates'] });
      queryClient.invalidateQueries({ queryKey: ['invoiceDefaults'] });
      setModalVisible(false);
      showToast.success(t('vatRates.updateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (uuid: string) => vatRateApi.delete(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vatRates'] });
      queryClient.invalidateQueries({ queryKey: ['invoiceDefaults'] });
      showToast.success(t('vatRates.deleteSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  function openCreate() {
    setEditing(null);
    setRate('');
    setLabel('');
    setCategoryCode('S');
    setIsDefault(false);
    setIsActive(true);
    setModalVisible(true);
  }

  function openEdit(item: VatRate) {
    setEditing(item);
    setRate(item.rate);
    setLabel(item.label);
    setCategoryCode(item.categoryCode);
    setIsDefault(item.isDefault);
    setIsActive(item.isActive);
    setModalVisible(true);
  }

  function onSave() {
    if (editing) {
      updateMutation.mutate({
        uuid: editing.id,
        data: {
          rate: rate.trim(),
          label: label.trim(),
          categoryCode,
          isDefault,
          isActive,
        },
      });
    } else {
      if (!rate.trim() || !label.trim()) return;
      createMutation.mutate({
        rate: rate.trim(),
        label: label.trim(),
        categoryCode,
        isDefault,
        isActive,
      });
    }
  }

  async function onDelete(item: VatRate) {
    if (await confirm({ title: t('vatRates.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate(item.id);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const categoryLabelFor = (code: string) => `${code} - ${t(`vatCategoryCodes.${code}.label`, { defaultValue: code })}`;

  function openActions(item: VatRate) {
    showActionSheet({
      title: `${formatVatRate(item.rate, i18n.language)} - ${item.label}`,
      actions: [
        { label: t('common.edit'), icon: 'create-outline', onPress: () => openEdit(item) },
        { label: t('common.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDelete(item) },
      ],
    });
  }

  if (isLoading) return <LoadingScreen />;

  const canManage = can(P.SETTINGS_MANAGE);
  const rows = data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      {canManage && Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <IconButton variant="header" size={36} icon="add" accessibilityLabel={t('vatRates.addRate')} onPress={openCreate} />
            ),
          }}
        />
      ) : null}
      <FlashList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="calculator-outline" title={t('vatRates.noRates')} />}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: VatRate; index: number }) => {
          const actions: ContextMenuAction[] = canManage ? [
            { key: 'edit', title: t('common.edit'), onSelect: () => openEdit(item) },
            { key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => onDelete(item) },
          ] : [];
          const first = index === 0;
          const last = index === rows.length - 1;
          return (
            <ContextMenuWrapper actions={actions}>
              <View
                style={[
                  styles.rowWrap,
                  { backgroundColor: colors.surface },
                  first && styles.first,
                  last && styles.last,
                  !last && { borderBottomColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <ListRow
                  title={`${formatVatRate(item.rate, i18n.language)} - ${item.label}`}
                  subtitle={`${t('vatRates.categoryCode')}: ${item.categoryCode}`}
                  onPress={() => canManage && openEdit(item)}
                  style={styles.rowFlex}
                  trailing={
                    <View style={styles.trailing}>
                      {item.isDefault ? <StatusPill tone="info" label={t('vatRates.isDefault')} /> : null}
                      {!item.isActive ? <StatusPill tone="neutral" label={t('vatRates.inactive')} /> : null}
                    </View>
                  }
                />
                {canManage ? (
                  <IconButton
                    icon="ellipsis-horizontal"
                    accessibilityLabel={t('common.moreActions')}
                    onPress={() => openActions(item)}
                    style={styles.more}
                  />
                ) : null}
              </View>
            </ContextMenuWrapper>
          );
        }}
      />

      {canManage && Platform.OS !== 'ios' ? (
        <Fab onPress={openCreate} accessibilityLabel={t('vatRates.addRate')} />
      ) : null}

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav}>
          <Pressable style={styles.overlay} onPress={() => setModalVisible(false)} />
          <View style={[styles.sheet, { backgroundColor: colors.groupedBackground }]}>
            <View style={styles.sheetHeader}>
              <Button title={t('common.cancel')} variant="ghost" size="sm" onPress={() => setModalVisible(false)} />
              <ThemedText variant="rowTitle" numberOfLines={1} style={styles.sheetTitle}>
                {editing ? t('vatRates.editRate') : t('vatRates.addRate')}
              </ThemedText>
              <View style={styles.headerSpacer} />
            </View>
            <ScrollView style={styles.scroll} bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>
              <TextField
                label={`${t('vatRates.rate')} (%)`}
                value={rate}
                onChangeText={setRate}
                keyboardType="decimal-pad"
                placeholder="21"
              />
              <TextField label={t('vatRates.label')} value={label} onChangeText={setLabel} placeholder="Standard" />
              <View>
                <ThemedText variant="footnote" style={styles.fieldLabel}>{t('vatRates.categoryCode')}</ThemedText>
                <SegmentedControl
                  options={CATEGORY_CODES.map((c) => ({ value: c, label: c }))}
                  value={categoryCode}
                  onChange={setCategoryCode}
                  accessibilityLabel={t('vatRates.categoryCode')}
                />
                <ThemedText variant="footnote" style={styles.fieldLabel}>{categoryLabelFor(categoryCode)}</ThemedText>
              </View>
              <Section>
                <ListRow
                  title={t('vatRates.isDefault')}
                  trailing={<Switch value={isDefault} onValueChange={setIsDefault} trackColor={{ false: colors.border, true: colors.primary }} />}
                />
                <ListRow
                  title={t('vatRates.isActive')}
                  trailing={<Switch value={isActive} onValueChange={setIsActive} trackColor={{ false: colors.border, true: colors.primary }} />}
                />
              </Section>
            </ScrollView>
            <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.separator, paddingBottom: Math.max(insets.bottom, spacing.smd) }]}>
              <Button title={t('common.save')} loading={isSaving} onPress={onSave} fullWidth />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: spacing.md, paddingBottom: 112 },
  rowWrap: { flexDirection: 'row', alignItems: 'center' },
  rowFlex: { flex: 1 },
  first: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
  last: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
  trailing: { flexDirection: 'row', gap: spacing.xs },
  more: { marginRight: spacing.xs },
  kav: { flex: 1, justifyContent: 'flex-end' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: borderRadius.xl, borderTopRightRadius: borderRadius.xl, overflow: 'hidden' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  sheetTitle: { flex: 1, textAlign: 'center' },
  headerSpacer: { width: 84 },
  scroll: { flexGrow: 0 },
  sheetContent: { padding: spacing.md, gap: spacing.md },
  fieldLabel: { marginHorizontal: 2, marginTop: 6 },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.smd, borderTopWidth: StyleSheet.hairlineWidth },
});
