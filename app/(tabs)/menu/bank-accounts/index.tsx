import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Switch } from '../../../../src/components/ui/Switch';
import { Stack } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { bankAccountApi } from '../../../../src/api/bankAccounts';
import { invoiceDefaultsApi } from '../../../../src/api/invoiceDefaults';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { FormSheet } from '../../../../src/components/shared/FormSheet';
import { Icon } from '../../../../src/components/ui/Icon';
import {
  Button,
  Chip,
  Fab,
  GroupedItem,
  IconButton,
  ListRow,
  Section,
  SegmentedControl,
  TextField,
  ThemedText,
} from '../../../../src/components/ui';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import type { BankAccount } from '../../../../src/types';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';
import { IbanScannerSheet, type ScannedIban } from '../../../../src/components/shared/IbanScannerSheet';
import { bankNameFromIban } from '../../../../src/utils/iban';
import { formatDate } from '../../../../src/utils/date';
import { formatMoney } from '../../../../src/utils/money';
import DateTimePicker from '@react-native-community/datetimepicker';

const LIST_BOTTOM_INSET = 112;

const FALLBACK_CURRENCIES = ['RON', 'EUR', 'USD'];

export default function BankAccountsScreen() {
  const { colors, commonStyles, isDark } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const currentCompanyModules = useCompanyStore((s) => {
    const c = s.companies.find((c) => c.id === s.selectedCompanyId);
    return c?.enabledModules ?? null;
  });
  const cashRegisterEnabled = currentCompanyModules == null || currentCompanyModules.includes('cash_register');

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [accountType, setAccountType] = useState<'bank' | 'cash'>('bank');
  const [iban, setIban] = useState('');
  const [bankName, setBankName] = useState('');
  const [currency, setCurrency] = useState('RON');
  const [isDefault, setIsDefault] = useState(false);
  const [openingBalance, setOpeningBalance] = useState('');
  const [openingBalanceDate, setOpeningBalanceDate] = useState('');
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);

  function onIbanScanned(result: ScannedIban) {
    setScannerVisible(false);
    setIban(result.iban);
    if (!bankName.trim() && result.bankName) setBankName(result.bankName);
    showToast.success(t('bankAccounts.scan.title'), t('bankAccounts.scan.found', { iban: result.iban }));
  }

  // the bank follows the IBAN's code as soon as it is typed or scanned, when nothing was chosen yet
  function onIbanChange(value: string) {
    setIban(value);
    const bank = bankNameFromIban(value);
    if (bank && !bankName.trim()) setBankName(bank);
  }

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['bankAccounts', selectedCompanyId],
    queryFn: () => bankAccountApi.list().then((r) => r.data.data ?? []),
    enabled: !!selectedCompanyId,
  });

  const { data: defaults } = useQuery({
    queryKey: ['invoiceDefaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const currencies = defaults?.currencies ?? FALLBACK_CURRENCIES;

  const cashAccountExists = (data ?? []).some((a) => a.type === 'cash');

  const createMutation = useMutation({
    mutationFn: (payload: Parameters<typeof bankAccountApi.create>[0]) =>
      bankAccountApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
      setModalVisible(false);
      showToast.success(t('bankAccounts.createSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: Partial<BankAccount> }) =>
      bankAccountApi.update(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
      setModalVisible(false);
      showToast.success(t('bankAccounts.updateSuccess'));
    },
    onError: async (err: any, variables) => {
      const status = err?.response?.status;
      const code = err?.response?.data?.error;
      // Server says the opening balance is locked because cash transactions exist.
      // Confirm with the user, then retry with the override flag.
      if (status === 409 && code === 'opening_balance_locked') {
        const ok = await confirm({
          title: t('bankAccounts.openingBalanceResetConfirm'),
          destructive: true,
          confirmLabel: t('common.confirm'),
        });
        if (ok && variables) {
          updateMutation.mutate({
            uuid: variables.uuid,
            data: { ...(variables.data ?? {}), confirmReset: true } as any,
          });
        }
        return;
      }
      const msg = err?.response?.data?.message ?? code ?? t('common.error');
      showToast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (uuid: string) => bankAccountApi.delete(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
      showToast.success(t('bankAccounts.deleteSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  function openCreate(type: 'bank' | 'cash' = 'bank') {
    setEditing(null);
    setAccountType(type);
    setIban('');
    setBankName('');
    setCurrency(defaults?.defaultCurrency ?? 'RON');
    setIsDefault(false);
    // Cash registers default to a zero opening balance as of today so the account
    // is immediately usable; the value can be 0 but it must be set.
    setOpeningBalance(type === 'cash' ? '0.00' : '');
    setOpeningBalanceDate(new Date().toISOString().slice(0, 10));
    setDatePickerVisible(false);
    setModalVisible(true);
  }

  function openEdit(item: BankAccount) {
    setEditing(item);
    setAccountType(item.type ?? 'bank');
    setIban(item.iban ?? '');
    setBankName(item.bankName ?? '');
    setCurrency(item.currency);
    setIsDefault(item.isDefault);
    setOpeningBalance(item.openingBalance ?? '');
    setOpeningBalanceDate(item.openingBalanceDate ?? '');
    setModalVisible(true);
  }

  function onSave() {
    if (editing) {
      const data: Partial<BankAccount> = {
        bankName: bankName.trim() || null,
        currency,
        isDefault: editing.type === 'cash' ? false : isDefault,
      };
      // Cash accounts: send opening balance whenever both fields are filled.
      // Backend will lock the change with a 409 if cash transactions already exist;
      // the updateMutation onError handler walks the user through a confirm + retry.
      if (editing.type === 'cash' && openingBalance.toString().trim() && openingBalanceDate.trim()) {
        (data as any).openingBalance = Number(openingBalance).toFixed(2);
        (data as any).openingBalanceDate = openingBalanceDate.trim();
      }
      updateMutation.mutate({ uuid: editing.id, data });
    } else if (accountType === 'cash') {
      const payload: Parameters<typeof bankAccountApi.create>[0] = {
        type: 'cash',
        bankName: bankName.trim() || undefined,
        currency,
      };
      if (openingBalance.trim() && openingBalanceDate.trim()) {
        payload.openingBalance = Number(openingBalance).toFixed(2);
        payload.openingBalanceDate = openingBalanceDate.trim();
      }
      createMutation.mutate(payload);
    } else {
      if (!iban.trim()) return;
      createMutation.mutate({
        type: 'bank',
        iban: iban.trim().toUpperCase(),
        bankName: bankName.trim() || undefined,
        currency,
        isDefault,
      });
    }
  }

  async function onDelete(item: BankAccount) {
    if (await confirm({ title: t('bankAccounts.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate(item.id);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const canAddCash = cashRegisterEnabled && !cashAccountExists;

  function openActions(item: BankAccount) {
    showActionSheet({
      title: item.type === 'cash' ? (item.bankName || t('bankAccounts.typeCash')) : (item.iban ?? undefined),
      actions: [
        { label: t('common.edit'), icon: 'create-outline', onPress: () => openEdit(item) },
        { label: t('common.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDelete(item) },
      ],
    });
  }

  function onFabPress() {
    if (!canAddCash) {
      openCreate('bank');
      return;
    }
    showActionSheet({
      actions: [
        { label: t('bankAccounts.addAccount'), icon: 'card-outline', onPress: () => openCreate('bank') },
        { label: t('bankAccounts.addCashAccount'), icon: 'cash-outline', onPress: () => openCreate('cash') },
      ],
    });
  }

  if (isLoading) return <LoadingScreen />;

  const canManage = can(P.SETTINGS_MANAGE);
  const rows = data ?? [];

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
                accessibilityLabel={t('bankAccounts.addAccount')}
                onPress={onFabPress}
              />
            ),
          }}
        />
      ) : null}
      <FlashList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="card-outline" title={t('bankAccounts.noAccounts')} />}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: BankAccount; index: number }) => {
          const actions: ContextMenuAction[] = canManage ? [
            { key: 'edit', title: t('common.edit'), onSelect: () => openEdit(item) },
            { key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => onDelete(item) },
          ] : [];
          return (
            <ContextMenuWrapper actions={actions}>
              <GroupedItem index={index} count={rows.length} onPress={canManage ? () => openEdit(item) : undefined}>
                <View style={styles.info}>
                  <View style={styles.titleRow}>
                    {item.type === 'cash' ? (
                      <>
                        <Icon name="cash-outline" size={16} color={colors.info} />
                        <ThemedText variant="rowTitle" numberOfLines={1} style={styles.titleText}>
                          {item.bankName || t('bankAccounts.typeCash')}
                        </ThemedText>
                      </>
                    ) : (
                      <ThemedText variant="rowTitle" tabular numberOfLines={1} style={styles.titleText}>
                        {item.iban}
                      </ThemedText>
                    )}
                    {item.isDefault && <Icon name="star" size={14} color={colors.warning} />}
                  </View>
                  <ThemedText variant="footnote" numberOfLines={1}>
                    {item.type === 'cash'
                      ? `${t('bankAccounts.typeCash')} · ${item.currency}`
                      : `${item.bankName ?? '-'} · ${item.currency}`}
                  </ThemedText>
                </View>
                {item.type === 'cash' && item.openingBalance ? (
                  <View style={styles.amount}>
                    <ThemedText variant="rowTitle" tabular>
                      {formatMoney(item.openingBalance, item.currency)}
                    </ThemedText>
                    <ThemedText variant="footnote">{t('bankAccounts.openingBalance')}</ThemedText>
                  </View>
                ) : null}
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
        <Fab onPress={onFabPress} accessibilityLabel={t('bankAccounts.addAccount')} />
      )}

      <FormSheet
        visible={modalVisible}
        title={
          editing
            ? t('bankAccounts.editAccount')
            : accountType === 'cash' ? t('bankAccounts.addCashAccount') : t('bankAccounts.addAccount')
        }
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
          {accountType === 'bank' && (
            <View>
              <View style={styles.ibanRow}>
                <TextField
                  style={styles.ibanField}
                  label={t('bankAccounts.iban')}
                  value={iban}
                  onChangeText={onIbanChange}
                  autoCapitalize="characters"
                  editable={!editing}
                  placeholder="RO49..."
                  helper={!editing ? t('bankAccounts.scan.hint') : undefined}
                />
                {!editing && (
                  <IconButton
                    icon="camera-outline"
                    variant="filled"
                    accessibilityLabel={t('bankAccounts.scan.title')}
                    onPress={() => setScannerVisible(true)}
                    style={styles.scanBtn}
                  />
                )}
              </View>
            </View>
          )}

          <TextField
            label={accountType === 'cash' ? t('bankAccounts.cashAccountLabel') : t('bankAccounts.bankName')}
            value={bankName}
            onChangeText={setBankName}
            placeholder={accountType === 'cash' ? t('bankAccounts.cashAccountPlaceholder') : 'Banca Transilvania'}
          />

          <View>
            <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('bankAccounts.currency')}</ThemedText>
            {currencies.length <= 4 ? (
              <SegmentedControl
                accessibilityLabel={t('bankAccounts.currency')}
                options={currencies.map((c) => ({ value: c, label: c }))}
                value={currency}
                onChange={setCurrency}
              />
            ) : (
              <View style={styles.chips}>
                {currencies.map((c) => (
                  <Chip key={c} label={c} selected={currency === c} onPress={() => setCurrency(c)} />
                ))}
              </View>
            )}
          </View>

          {accountType === 'cash' && (
            <>
              <TextField
                label={`${t('bankAccounts.openingBalance')} (${currency})`}
                value={openingBalance}
                onChangeText={setOpeningBalance}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
              <Section footer={t('bankAccounts.openingBalanceHint')}>
                <ListRow
                  title={t('bankAccounts.openingBalanceDate')}
                  value={openingBalanceDate ? formatDate(openingBalanceDate) : t('bankAccounts.pickADate')}
                  trailing={
                    <Icon
                      name={datePickerVisible ? 'chevron-up' : 'calendar-outline'}
                      size={16}
                      color={colors.textTertiary}
                    />
                  }
                  onPress={() => setDatePickerVisible(!datePickerVisible)}
                />
                {datePickerVisible ? (
                  <View style={styles.datePicker}>
                    <DateTimePicker
                      // Clamp into [past, today] so iOS doesn't throw if a stale
                      // openingBalanceDate happens to be in the future.
                      value={(() => {
                        const raw = openingBalanceDate ? new Date(`${openingBalanceDate}T00:00:00`) : new Date();
                        const today = new Date();
                        return raw.getTime() > today.getTime() ? today : raw;
                      })()}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'inline' : 'default'}
                      themeVariant={isDark ? 'dark' : 'light'}
                      accentColor={colors.primary}
                      maximumDate={new Date()}
                      locale="ro"
                      onChange={(_, d) => {
                        if (Platform.OS !== 'ios') setDatePickerVisible(false);
                        if (d) setOpeningBalanceDate(d.toISOString().slice(0, 10));
                      }}
                    />
                  </View>
                ) : null}
              </Section>
            </>
          )}

          {accountType === 'bank' && (
            <Section>
              <ListRow
                title={t('bankAccounts.isDefault')}
                trailing={
                  <Switch
                    value={isDefault}
                    onValueChange={setIsDefault}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                }
              />
            </Section>
          )}
        </View>
      </FormSheet>

      <IbanScannerSheet visible={scannerVisible} onClose={() => setScannerVisible(false)} onFound={onIbanScanned} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, paddingTop: spacing.sm },
  list: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: LIST_BOTTOM_INSET },
  info: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titleText: { flexShrink: 1 },
  amount: { alignItems: 'flex-end' },
  ibanRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  ibanField: { flex: 1 },
  scanBtn: { marginTop: 24 },
  groupLabel: { marginBottom: spacing.sm, marginHorizontal: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  datePicker: { alignItems: 'center', paddingVertical: spacing.sm },
});
