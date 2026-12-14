import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Stack } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import * as Clipboard from 'expo-clipboard';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiKeyApi } from '../../../../src/api/apiKeys';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { FormSheet } from '../../../../src/components/shared/FormSheet';
import { Icon } from '../../../../src/components/ui/Icon';
import {
  Button,
  Fab,
  GroupedItem,
  IconButton,
  ListRow,
  Section,
  SegmentedControl,
  TextField,
  ThemedText,
} from '../../../../src/components/ui';
import { borderRadius, spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { formatDate } from '../../../../src/utils/date';
import type { ApiKey, ApiKeyScope } from '../../../../src/types';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';

const LIST_BOTTOM_INSET = 112;

const EXPIRY_OPTIONS = [
  { key: '30days', days: 30 },
  { key: '90days', days: 90 },
  { key: '1year', days: 365 },
  { key: 'never', days: 0 },
] as const;

export default function ApiKeysScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<ApiKey | null>(null);
  const [name, setName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [selectedExpiry, setSelectedExpiry] = useState<string>('90days');
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['apiKeys'],
    queryFn: () => apiKeyApi.list().then((r) => r.data.data ?? []),
  });

  const { data: scopesData } = useQuery({
    queryKey: ['apiKeyScopes'],
    queryFn: () => apiKeyApi.getScopes().then((r) => r.data.scopes ?? []),
  });

  const scopes = scopesData ?? [];

  // Group scopes by category
  const scopesByCategory: Record<string, ApiKeyScope[]> = {};
  for (const s of scopes) {
    if (!scopesByCategory[s.category]) scopesByCategory[s.category] = [];
    scopesByCategory[s.category].push(s);
  }

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; scopes: string[]; expiresAt?: string | null }) =>
      apiKeyApi.create(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] });
      const token = response.data?.token;
      if (token) {
        setCreatedToken(token);
      } else {
        setModalVisible(false);
        showToast.success(t('apiKeys.createSuccess'));
      }
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: { name?: string; scopes?: string[] } }) =>
      apiKeyApi.update(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] });
      setModalVisible(false);
      showToast.success(t('apiKeys.updateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (uuid: string) => apiKeyApi.revoke(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] });
      showToast.success(t('apiKeys.revokeSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const rotateMutation = useMutation({
    mutationFn: (uuid: string) => apiKeyApi.rotate(uuid),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] });
      const token = response.data?.token;
      if (token) {
        setCreatedToken(token);
        setModalVisible(true);
      }
      showToast.success(t('apiKeys.rotateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  function getExpiresAt(option: string): string | null {
    const match = EXPIRY_OPTIONS.find((o) => o.key === option);
    if (!match || match.days === 0) return null;
    return new Date(Date.now() + match.days * 24 * 60 * 60 * 1000).toISOString();
  }

  function openCreate() {
    setEditing(null);
    setName('');
    setSelectedScopes([]);
    setSelectedExpiry('90days');
    setCreatedToken(null);
    setModalVisible(true);
  }

  function openEdit(item: ApiKey) {
    setEditing(item);
    setName(item.name);
    setSelectedScopes([...item.scopes]);
    setSelectedExpiry('never');
    setCreatedToken(null);
    setModalVisible(true);
  }

  function onSave() {
    if (editing) {
      updateMutation.mutate({
        uuid: editing.id,
        data: { name: name.trim(), scopes: selectedScopes },
      });
    } else {
      if (!name.trim() || selectedScopes.length === 0) return;
      createMutation.mutate({
        name: name.trim(),
        scopes: selectedScopes,
        expiresAt: getExpiresAt(selectedExpiry),
      });
    }
  }

  async function onRevoke(item: ApiKey) {
    if (await confirm({ title: t('apiKeys.revokeKey'), message: t('apiKeys.revokeConfirm'), confirmLabel: t('apiKeys.revokeKey'), destructive: true })) {
      revokeMutation.mutate(item.id);
    }
  }

  async function onRotate(item: ApiKey) {
    if (await confirm({ title: t('apiKeys.rotateKey'), message: t('apiKeys.rotateConfirm'), confirmLabel: t('apiKeys.rotateKey') })) {
      rotateMutation.mutate(item.id);
    }
  }

  function openActions(item: ApiKey) {
    showActionSheet({
      title: item.name,
      actions: [
        { label: t('common.edit'), icon: 'create-outline', onPress: () => openEdit(item) },
        { label: t('apiKeys.rotateKey'), icon: 'refresh-outline', onPress: () => onRotate(item) },
        { label: t('apiKeys.revokeKey'), icon: 'ban-outline', destructive: true, onPress: () => onRevoke(item) },
      ],
    });
  }

  function toggleScope(value: string) {
    setSelectedScopes((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value]
    );
  }

  function getStatusTone(item: ApiKey): 'error' | 'warning' | 'success' {
    if (item.revokedAt) return 'error';
    if (item.expireAt && new Date(item.expireAt) < new Date()) return 'warning';
    return 'success';
  }

  function getStatusLabel(item: ApiKey): string {
    if (item.revokedAt) return t('apiKeys.revoked');
    if (item.expireAt && new Date(item.expireAt) < new Date()) return t('apiKeys.expired');
    return t('apiKeys.active');
  }

  async function copyToken() {
    if (createdToken) {
      await Clipboard.setStringAsync(createdToken);
      showToast.success(t('apiKeys.tokenCopied'));
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  if (isLoading) return <LoadingScreen />;

  const canManage = can(P.API_KEY_MANAGE);
  const rows = data ?? [];
  const formInvalid = !name.trim() || selectedScopes.length === 0;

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
                accessibilityLabel={t('apiKeys.createKey')}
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
        ListEmptyComponent={<EmptyState icon="key-outline" title={t('apiKeys.noKeys')} />}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: ApiKey; index: number }) => {
          const editable = canManage && !item.revokedAt;
          const actions: ContextMenuAction[] = editable ? [
            { key: 'edit', title: t('common.edit'), onSelect: () => openEdit(item) },
            { key: 'rotate', title: t('apiKeys.rotateKey'), onSelect: () => onRotate(item) },
            { key: 'revoke', title: t('apiKeys.revokeKey'), destructive: true, onSelect: () => onRevoke(item) },
          ] : [];
          return (
            <ContextMenuWrapper actions={actions}>
              <GroupedItem index={index} count={rows.length} onPress={editable ? () => openEdit(item) : undefined}>
                <View style={styles.info}>
                  <ThemedText variant="rowTitle" numberOfLines={1}>{item.name}</ThemedText>
                  <ThemedText variant="footnote" numberOfLines={1} style={styles.mono}>
                    {item.tokenPrefix}...
                  </ThemedText>
                  <ThemedText variant="footnote" numberOfLines={1}>
                    {item.scopes.length} {t('apiKeys.scopes').toLowerCase()}
                    {item.lastUsedAt ? ` · ${t('apiKeys.lastUsedAt')}: ${formatDate(item.lastUsedAt)}` : ''}
                  </ThemedText>
                </View>
                <ThemedText variant="footnote" color={getStatusTone(item)} style={styles.status}>
                  {getStatusLabel(item)}
                </ThemedText>
                {editable && (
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
        <Fab onPress={openCreate} accessibilityLabel={t('apiKeys.createKey')} />
      )}

      <FormSheet
        visible={modalVisible}
        title={createdToken ? t('apiKeys.createSuccess') : editing ? t('apiKeys.editKey') : t('apiKeys.createKey')}
        onClose={() => setModalVisible(false)}
        footer={
          <Button
            title={createdToken ? t('common.close') : t('common.save')}
            fullWidth
            onPress={createdToken ? () => setModalVisible(false) : onSave}
            disabled={!createdToken && formInvalid}
            loading={isSaving}
          />
        }
      >
        <View style={styles.form}>
          {createdToken ? (
            <>
              <View style={[styles.notice, { backgroundColor: colors.warningTint }]}>
                <Icon name="warning-outline" size={20} color={colors.onWarningTint} />
                <ThemedText variant="bodyMedium" style={[styles.noticeText, { color: colors.onWarningTint }]}>
                  {t('apiKeys.tokenWarning')}
                </ThemedText>
              </View>
              <Section>
                <View style={styles.tokenBox}>
                  <ThemedText variant="bodyMedium" selectable style={styles.mono}>
                    {createdToken}
                  </ThemedText>
                </View>
              </Section>
              <Button title={t('common.copy')} icon="copy-outline" variant="secondary" onPress={copyToken} />
            </>
          ) : (
            <>
              <TextField
                label={t('apiKeys.name')}
                value={name}
                onChangeText={setName}
                placeholder="Integrare ERP"
              />

              {!editing && (
                <View>
                  <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('apiKeys.expiresAt')}</ThemedText>
                  <SegmentedControl
                    accessibilityLabel={t('apiKeys.expiresAt')}
                    options={EXPIRY_OPTIONS.map((o) => ({ value: o.key, label: t(`apiKeys.expiryOptions.${o.key}`) }))}
                    value={selectedExpiry}
                    onChange={setSelectedExpiry}
                  />
                  {selectedExpiry === 'never' && (
                    <View style={[styles.notice, styles.noticeGap, { backgroundColor: colors.warningTint }]}>
                      <Icon name="warning-outline" size={20} color={colors.onWarningTint} />
                      <ThemedText variant="bodyMedium" style={[styles.noticeText, { color: colors.onWarningTint }]}>
                        {t('apiKeys.noExpiryWarning')}
                      </ThemedText>
                    </View>
                  )}
                </View>
              )}

              <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('apiKeys.selectScopes')}</ThemedText>
              {Object.entries(scopesByCategory).map(([category, categoryScopes]) => (
                <Section key={category} title={category}>
                  {categoryScopes.map((scope) => (
                    <ListRow
                      key={scope.value}
                      title={scope.value}
                      onPress={() => toggleScope(scope.value)}
                      accessibilityLabel={scope.value}
                      trailing={
                        <Icon
                          name={selectedScopes.includes(scope.value) ? 'checkmark-circle' : 'ellipse-outline'}
                          size={22}
                          color={selectedScopes.includes(scope.value) ? colors.primary : colors.textTertiary}
                        />
                      }
                    />
                  ))}
                </Section>
              ))}
            </>
          )}
        </View>
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, paddingTop: spacing.sm },
  list: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: LIST_BOTTOM_INSET },
  info: { flex: 1, minWidth: 0, gap: 2 },
  mono: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  status: { flexShrink: 0 },
  groupLabel: { marginBottom: spacing.sm, marginHorizontal: 2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.group,
  },
  noticeGap: { marginTop: spacing.sm },
  noticeText: { flex: 1 },
  tokenBox: { padding: spacing.md },
});
