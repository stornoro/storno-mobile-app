import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator, Modal, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Switch } from '../../../../src/components/ui/Switch';
import { Stack } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { Icon } from '../../../../src/components/ui/Icon';
import { Button, Fab, IconButton, ListRow, Section, SegmentedControl, StatusPill, TextField, ThemedText, KeyValueRow } from '../../../../src/components/ui';
import { useTranslation } from 'react-i18next';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { einvoiceConfigApi } from '../../../../src/api/einvoiceConfig';
import type { EInvoiceProviderInfo, EInvoiceConfigItem } from '../../../../src/api/einvoiceConfig';
import { useCompanyStore } from '../../../../src/stores/companyStore';

const PROVIDER_FIELDS: Record<string, { key: string; labelKey: string; type: 'text' | 'password' | 'url' }[]> = {
  xrechnung: [
    { key: 'clientId', labelKey: 'einvoiceConfig.fields.clientId', type: 'text' },
    { key: 'clientSecret', labelKey: 'einvoiceConfig.fields.clientSecret', type: 'password' },
  ],
  ksef: [
    { key: 'authToken', labelKey: 'einvoiceConfig.fields.authToken', type: 'password' },
    { key: 'nip', labelKey: 'einvoiceConfig.fields.nip', type: 'text' },
  ],
  facturx: [
    { key: 'clientId', labelKey: 'einvoiceConfig.fields.clientId', type: 'text' },
    { key: 'clientSecret', labelKey: 'einvoiceConfig.fields.clientSecret', type: 'password' },
    { key: 'siret', labelKey: 'einvoiceConfig.fields.siret', type: 'text' },
  ],
};

export default function EInvoiceConfigScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const companyId = useCompanyStore((s) => s.selectedCompanyId);
  const company = useCompanyStore((s) => s.currentCompany());

  const [configs, setConfigs] = useState<EInvoiceConfigItem[]>([]);
  const [providers, setProviders] = useState<EInvoiceProviderInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<EInvoiceConfigItem | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [formEnabled, setFormEnabled] = useState(true);
  const [formFields, setFormFields] = useState<Record<string, string>>({});
  const [sdiMode, setSdiMode] = useState<'direct' | 'intermediary'>('intermediary');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string | null } | null>(null);

  const fetchData = useCallback(async () => {
    if (!companyId) return;
    try {
      const [configsRes, providersRes] = await Promise.all([
        einvoiceConfigApi.listConfigs(companyId),
        einvoiceConfigApi.listProviders(),
      ]);
      setConfigs(configsRes.data);
      setProviders(providersRes.data);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [companyId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const getProviderLabel = (value: string) =>
    providers.find((p) => p.value === value)?.label || value;

  const isRecommended = (providerValue: string) => {
    const provider = providers.find((p) => p.value === providerValue);
    return provider?.country === company?.country;
  };

  const openAdd = () => {
    setEditingConfig(null);
    setSelectedProvider(null);
    setFormEnabled(true);
    setFormFields({});
    setSdiMode('intermediary');
    setTestResult(null);
    setModalVisible(true);
  };

  const openEdit = (cfg: EInvoiceConfigItem) => {
    setEditingConfig(cfg);
    setSelectedProvider(cfg.provider);
    setFormEnabled(cfg.enabled);
    setFormFields({});
    setSdiMode(cfg.maskedConfig?.apiEndpoint ? 'intermediary' : 'direct');
    setTestResult(null);
    setModalVisible(true);
  };

  const updateField = (key: string, value: string) => {
    setFormFields((prev) => ({ ...prev, [key]: value }));
  };

  const buildConfigPayload = (): Record<string, unknown> => {
    if (!selectedProvider) return {};
    const config: Record<string, unknown> = {};

    if (selectedProvider === 'sdi') {
      if (sdiMode === 'direct') {
        if (formFields.certPassword) config.certPassword = formFields.certPassword;
      } else {
        if (formFields.apiEndpoint) config.apiEndpoint = formFields.apiEndpoint;
        if (formFields.apiKey) config.apiKey = formFields.apiKey;
      }
    } else {
      const fields = PROVIDER_FIELDS[selectedProvider] || [];
      for (const f of fields) {
        if (formFields[f.key]) config[f.key] = formFields[f.key];
      }
    }

    return config;
  };

  const canSave = (): boolean => {
    if (!selectedProvider || selectedProvider === 'anaf') return false;
    const isEditing = !!editingConfig;

    if (selectedProvider === 'sdi') {
      if (sdiMode === 'direct') {
        return isEditing || !!formFields.certPassword?.trim();
      }
      return (isEditing || !!formFields.apiKey?.trim()) && !!formFields.apiEndpoint?.trim();
    }

    const fields = PROVIDER_FIELDS[selectedProvider] || [];
    return fields.every((f) => {
      if (f.type === 'password' && isEditing) return true;
      return !!formFields[f.key]?.trim();
    });
  };

  const onTest = async () => {
    if (!companyId || !selectedProvider) return;
    setTesting(true);
    setTestResult(null);
    try {
      const config = buildConfigPayload();
      const { data } = await einvoiceConfigApi.testConnection(companyId, {
        provider: selectedProvider,
        config,
      });
      setTestResult(data);
    } catch (err: any) {
      setTestResult({ success: false, error: err?.response?.data?.error || t('einvoiceConfig.testError') });
    } finally {
      setTesting(false);
    }
  };

  const onSave = async () => {
    if (!companyId || !selectedProvider) return;
    setSaving(true);
    try {
      const config = buildConfigPayload();
      await einvoiceConfigApi.saveConfig(companyId, {
        provider: selectedProvider,
        enabled: formEnabled,
        config,
      });
      showToast.success(t('einvoiceConfig.title'), t('einvoiceConfig.saveSuccess'));
      setModalVisible(false);
      fetchData();
    } catch {
      showToast.error(t('common.error'), t('einvoiceConfig.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (provider: string) => {
    if (!companyId) return;
    if (
      await confirm({
        title: t('einvoiceConfig.deleteConfirmTitle'),
        message: t('einvoiceConfig.deleteConfirm'),
        confirmLabel: t('common.delete'),
        destructive: true,
      })
    ) {
      try {
        await einvoiceConfigApi.deleteConfig(companyId, provider);
        showToast.success(t('einvoiceConfig.title'), t('einvoiceConfig.deleteSuccess'));
        fetchData();
      } catch {
        showToast.error(t('common.error'), t('einvoiceConfig.deleteError'));
      }
    }
  };

  // Available providers that haven't been configured yet (for the add modal)
  const availableProviders = providers.filter(
    (p) => !configs.some((c) => c.provider === p.value),
  );

  if (loading) {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.groupedBackground }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const saveEnabled = canSave();
  const credentialPlaceholder = editingConfig ? t('einvoiceConfig.credentialsUnchanged') : '';

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      {Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <IconButton variant="header" size={36} icon="add" accessibilityLabel={t('einvoiceConfig.addProvider')} onPress={openAdd} />
            ),
          }}
        />
      ) : null}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<PullRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <ThemedText variant="secondary" style={styles.description}>{t('einvoiceConfig.description')}</ThemedText>

        {configs.map((cfg) => (
          <View key={cfg.provider} style={[styles.card, { backgroundColor: colors.surface }]}>
            <ListRow
              title={getProviderLabel(cfg.provider)}
              subtitle={`${t('einvoiceConfig.lastUpdated')}: ${new Date(cfg.updatedAt).toLocaleDateString()}`}
              trailing={
                <StatusPill
                  tone={cfg.enabled ? 'success' : 'neutral'}
                  label={cfg.enabled ? t('einvoiceConfig.enabled') : t('einvoiceConfig.disabled')}
                />
              }
            />
            {Object.entries(cfg.maskedConfig).map(([key, value]) => (
              <KeyValueRow key={key} label={key} value={String(value)} />
            ))}
            <View style={[styles.actionRow, { borderTopColor: colors.separator }]}>
              <Button title={t('common.edit')} icon="pencil-outline" variant="secondary" size="sm" onPress={() => openEdit(cfg)} style={styles.flex} />
              <Button title={t('common.delete')} icon="trash-outline" variant="destructiveTinted" size="sm" onPress={() => onDelete(cfg.provider)} style={styles.flex} />
            </View>
          </View>
        ))}

        {configs.length === 0 && (
          <View style={[styles.center, styles.empty]}>
            <Icon name="document-text-outline" size={48} color={colors.textTertiary} />
            <ThemedText variant="body" color="tertiary" style={styles.emptyTitle}>
              {t('einvoiceConfig.noConfigs')}
            </ThemedText>
            <ThemedText variant="footnote" style={styles.emptyText}>
              {t('einvoiceConfig.noConfigsDescription')}
            </ThemedText>
          </View>
        )}
      </ScrollView>

      {Platform.OS !== 'ios' ? (
        <Fab onPress={openAdd} accessibilityLabel={t('einvoiceConfig.addProvider')} />
      ) : null}

      {/* Create/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
          <View style={styles.modalHeader}>
            <Button title={t('common.cancel')} variant="ghost" size="sm" onPress={() => setModalVisible(false)} />
            <ThemedText variant="rowTitle" numberOfLines={1} style={styles.modalTitle}>
              {editingConfig ? t('einvoiceConfig.editProvider') : t('einvoiceConfig.addProvider')}
            </ThemedText>
            <Button title={t('common.save')} size="sm" loading={saving} disabled={!saveEnabled} onPress={onSave} />
          </View>

          <KeyboardAwareScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled" bottomOffset={20}>
            {!editingConfig && (
              <Section title={t('einvoiceConfig.provider')}>
                {availableProviders.map((p) => {
                  const selected = selectedProvider === p.value;
                  return (
                    <ListRow
                      key={p.value}
                      title={p.label}
                      subtitle={isRecommended(p.value) ? t('einvoiceConfig.recommended') : undefined}
                      trailing={<Icon name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? colors.primary : colors.textTertiary} />}
                      onPress={() => {
                        setSelectedProvider(p.value);
                        setFormFields({});
                        setTestResult(null);
                      }}
                    />
                  );
                })}
              </Section>
            )}

            {editingConfig && (
              <Section>
                <ListRow title={getProviderLabel(editingConfig.provider)} />
              </Section>
            )}

            {selectedProvider === 'anaf' && (
              <View style={[styles.infoCard, { backgroundColor: colors.infoTint }]}>
                <Icon name="information-circle-outline" size={20} color={colors.onInfoTint} />
                <View style={styles.flex}>
                  <ThemedText variant="rowTitle" style={{ color: colors.onInfoTint }}>{t('einvoiceConfig.anafInfo')}</ThemedText>
                  <ThemedText variant="secondary" style={[styles.infoText, { color: colors.onInfoTint }]}>
                    {t('einvoiceConfig.anafDescription')}
                  </ThemedText>
                </View>
              </View>
            )}

            {selectedProvider && selectedProvider !== 'anaf' && (
              <>
                {selectedProvider === 'sdi' && (
                  <>
                    <View style={styles.block}>
                      <ThemedText variant="groupLabel" style={[styles.label, { color: colors.onGroupedSecondary }]}>
                        {t('einvoiceConfig.fields.sdiMode')}
                      </ThemedText>
                      <SegmentedControl
                        options={[
                          { value: 'direct', label: t('einvoiceConfig.fields.sdiDirect') },
                          { value: 'intermediary', label: t('einvoiceConfig.fields.sdiIntermediary') },
                        ]}
                        value={sdiMode}
                        onChange={setSdiMode}
                        accessibilityLabel={t('einvoiceConfig.fields.sdiMode')}
                      />
                    </View>

                    {sdiMode === 'direct' && (
                      <TextField
                        label={t('einvoiceConfig.fields.certPassword')}
                        value={formFields.certPassword || ''}
                        onChangeText={(v) => updateField('certPassword', v)}
                        secureToggle
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder={credentialPlaceholder}
                      />
                    )}
                    {sdiMode === 'intermediary' && (
                      <>
                        <TextField
                          label={t('einvoiceConfig.fields.apiEndpoint')}
                          value={formFields.apiEndpoint || ''}
                          onChangeText={(v) => updateField('apiEndpoint', v)}
                          placeholder="https://api.provider.com"
                          keyboardType="url"
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                        <TextField
                          label={t('einvoiceConfig.fields.apiKey')}
                          value={formFields.apiKey || ''}
                          onChangeText={(v) => updateField('apiKey', v)}
                          secureToggle
                          autoCapitalize="none"
                          autoCorrect={false}
                          placeholder={credentialPlaceholder}
                        />
                      </>
                    )}
                  </>
                )}

                {selectedProvider !== 'sdi' &&
                  (PROVIDER_FIELDS[selectedProvider] || []).map((field) => (
                    <TextField
                      key={field.key}
                      label={t(field.labelKey)}
                      value={formFields[field.key] || ''}
                      onChangeText={(v) => updateField(field.key, v)}
                      secureToggle={field.type === 'password'}
                      keyboardType={field.type === 'url' ? 'url' : 'default'}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder={field.type === 'password' && editingConfig ? t('einvoiceConfig.credentialsUnchanged') : ''}
                    />
                  ))}

                <Section>
                  <ListRow
                    title={t('einvoiceConfig.enabledToggle')}
                    trailing={<Switch value={formEnabled} onValueChange={setFormEnabled} trackColor={{ false: colors.border, true: colors.primary }} />}
                  />
                </Section>

                {testResult && (
                  <View style={[styles.infoCard, { backgroundColor: testResult.success ? colors.successTint : colors.errorTint }]}>
                    <Icon
                      name={testResult.success ? 'checkmark-circle' : 'close-circle'}
                      size={20}
                      color={testResult.success ? colors.onSuccessTint : colors.onErrorTint}
                    />
                    <ThemedText
                      variant="secondary"
                      color={testResult.success ? 'success' : 'error'}
                      style={styles.flex}
                    >
                      {testResult.success ? t('einvoiceConfig.testSuccess') : testResult.error || t('einvoiceConfig.testError')}
                    </ThemedText>
                  </View>
                )}

                <Button
                  title={testing ? t('einvoiceConfig.testing') : t('einvoiceConfig.testConnection')}
                  icon="flash-outline"
                  variant="secondary"
                  loading={testing}
                  disabled={!saveEnabled}
                  onPress={onTest}
                  fullWidth
                />
              </>
            )}
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: 112 },
  description: { marginHorizontal: spacing.xs },
  card: { borderRadius: borderRadius.group, overflow: 'hidden' },
  actionRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.smd, borderTopWidth: StyleSheet.hairlineWidth },
  empty: { paddingVertical: spacing.xl * 2 },
  emptyTitle: { marginTop: spacing.sm, textAlign: 'center' },
  emptyText: { marginTop: spacing.xs, textAlign: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.sm },
  modalTitle: { flex: 1, textAlign: 'center' },
  formContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  block: { gap: spacing.sm },
  label: { marginHorizontal: spacing.xs },
  infoCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: borderRadius.input },
  infoText: { marginTop: spacing.xs },
});
