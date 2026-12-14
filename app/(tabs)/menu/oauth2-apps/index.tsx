import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Stack } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import * as Clipboard from 'expo-clipboard';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { oauth2ClientApi } from '../../../../src/api/oauth2Clients';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';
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
import type { OAuth2Client, OAuth2ClientWithSecret, ApiKeyScope } from '../../../../src/types';

const LIST_BOTTOM_INSET = 112;

export default function OAuth2AppsScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<OAuth2Client | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [clientType, setClientType] = useState<'confidential' | 'public'>('confidential');
  const [redirectUris, setRedirectUris] = useState<string[]>(['']);
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [createdClient, setCreatedClient] = useState<OAuth2ClientWithSecret | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['oauth2Clients'],
    queryFn: () => oauth2ClientApi.list().then((r) => r.data.data ?? []),
  });

  const { data: scopesData } = useQuery({
    queryKey: ['apiKeyScopes'],
    queryFn: () => oauth2ClientApi.getScopes().then((r) => r.data.scopes ?? []),
  });

  const scopes = scopesData ?? [];

  const scopesByCategory: Record<string, ApiKeyScope[]> = {};
  for (const s of scopes) {
    if (!scopesByCategory[s.category]) scopesByCategory[s.category] = [];
    scopesByCategory[s.category].push(s);
  }

  const createMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      clientType: 'confidential' | 'public';
      redirectUris: string[];
      scopes: string[];
      description?: string | null;
      websiteUrl?: string | null;
    }) => oauth2ClientApi.create(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['oauth2Clients'] });
      setCreatedClient(response.data);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ uuid, data }: {
      uuid: string;
      data: {
        name?: string;
        description?: string | null;
        redirectUris?: string[];
        scopes?: string[];
        websiteUrl?: string | null;
      };
    }) => oauth2ClientApi.update(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['oauth2Clients'] });
      setModalVisible(false);
      showToast.success(t('oauth2Apps.updateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (uuid: string) => oauth2ClientApi.revoke(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['oauth2Clients'] });
      showToast.success(t('oauth2Apps.revokeSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const rotateSecretMutation = useMutation({
    mutationFn: (uuid: string) => oauth2ClientApi.rotateSecret(uuid),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['oauth2Clients'] });
      setCreatedClient(response.data);
      setModalVisible(true);
      showToast.success(t('oauth2Apps.rotateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setWebsiteUrl('');
    setClientType('confidential');
    setRedirectUris(['']);
    setSelectedScopes([]);
    setCreatedClient(null);
    setModalVisible(true);
  }

  function openEdit(item: OAuth2Client) {
    setEditing(item);
    setName(item.name);
    setDescription(item.description ?? '');
    setWebsiteUrl(item.websiteUrl ?? '');
    setClientType(item.clientType);
    setRedirectUris(item.redirectUris.length > 0 ? [...item.redirectUris] : ['']);
    setSelectedScopes([...item.scopes]);
    setCreatedClient(null);
    setModalVisible(true);
  }

  function onSave() {
    const validUris = redirectUris.filter((u) => u.trim().length > 0);
    if (editing) {
      updateMutation.mutate({
        uuid: editing.id,
        data: {
          name: name.trim(),
          description: description.trim() || null,
          redirectUris: validUris,
          scopes: selectedScopes,
          websiteUrl: websiteUrl.trim() || null,
        },
      });
    } else {
      if (!name.trim() || selectedScopes.length === 0 || validUris.length === 0) return;
      createMutation.mutate({
        name: name.trim(),
        clientType,
        redirectUris: validUris,
        scopes: selectedScopes,
        description: description.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
      });
    }
  }

  async function onRevoke(item: OAuth2Client) {
    if (await confirm({
      title: t('oauth2Apps.revokeApp'),
      message: t('oauth2Apps.revokeConfirm'),
      confirmLabel: t('oauth2Apps.revokeApp'),
      destructive: true,
    })) {
      revokeMutation.mutate(item.id);
    }
  }

  async function onRotateSecret(item: OAuth2Client) {
    if (await confirm({
      title: t('oauth2Apps.rotateSecret'),
      message: t('oauth2Apps.rotateConfirm'),
      confirmLabel: t('oauth2Apps.rotateSecret'),
    })) {
      setEditing(null);
      rotateSecretMutation.mutate(item.id);
    }
  }

  function toggleScope(value: string) {
    setSelectedScopes((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value]
    );
  }

  function addRedirectUri() {
    setRedirectUris((prev) => [...prev, '']);
  }

  function updateRedirectUri(index: number, value: string) {
    setRedirectUris((prev) => prev.map((u, i) => (i === index ? value : u)));
  }

  function removeRedirectUri(index: number) {
    setRedirectUris((prev) => prev.length > 1 ? prev.filter((_, i) => i !== index) : ['']);
  }

  function getStatusTone(item: OAuth2Client): 'error' | 'warning' | 'success' {
    if (item.revokedAt) return 'error';
    if (!item.isActive) return 'warning';
    return 'success';
  }

  function getStatusLabel(item: OAuth2Client): string {
    if (item.revokedAt) return t('oauth2Apps.revoked');
    if (!item.isActive) return t('oauth2Apps.inactive');
    return t('oauth2Apps.active');
  }

  async function copySecret() {
    if (createdClient?.clientSecret) {
      await Clipboard.setStringAsync(createdClient.clientSecret);
      showToast.success(t('oauth2Apps.secretCopied'));
    }
  }

  async function copyClientId() {
    if (createdClient?.clientId) {
      await Clipboard.setStringAsync(createdClient.clientId);
      showToast.success(t('oauth2Apps.clientIdCopied'));
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  function openActions(item: OAuth2Client) {
    const sheetActions = [
      { label: t('common.edit'), icon: 'create-outline', onPress: () => openEdit(item) },
      ...(item.clientType === 'confidential'
        ? [{ label: t('oauth2Apps.rotateSecret'), icon: 'refresh-outline', onPress: () => onRotateSecret(item) }]
        : []),
      { label: t('oauth2Apps.revokeApp'), icon: 'ban-outline', destructive: true, onPress: () => onRevoke(item) },
    ];
    showActionSheet({ title: item.name, actions: sheetActions });
  }

  if (isLoading) return <LoadingScreen />;

  const canManage = can(P.OAUTH2_APP_MANAGE);
  const rows = data ?? [];
  const formInvalid =
    !name.trim() || selectedScopes.length === 0 || redirectUris.filter((u) => u.trim()).length === 0;
  const copyRow = (label: string, value: string, onCopy: () => void) => (
    <>
      <Section title={label}>
        <View style={styles.tokenBox}>
          <ThemedText variant="bodyMedium" selectable style={styles.mono}>{value}</ThemedText>
        </View>
      </Section>
      <Button title={t('common.copy')} icon="copy-outline" variant="secondary" onPress={onCopy} />
    </>
  );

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
                accessibilityLabel={t('oauth2Apps.createApp')}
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
        ListEmptyComponent={<EmptyState icon="apps-outline" title={t('oauth2Apps.noApps')} />}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: OAuth2Client; index: number }) => {
          const editable = canManage && !item.revokedAt;
          const actions: ContextMenuAction[] = [];
          if (editable) {
            actions.push({ key: 'edit', title: t('common.edit'), onSelect: () => openEdit(item) });
            if (item.clientType === 'confidential') {
              actions.push({ key: 'rotate', title: t('oauth2Apps.rotateSecret'), onSelect: () => onRotateSecret(item) });
            }
            actions.push({ key: 'revoke', title: t('oauth2Apps.revokeApp'), destructive: true, onSelect: () => onRevoke(item) });
          }
          return (
            <ContextMenuWrapper actions={actions}>
              <GroupedItem index={index} count={rows.length} onPress={editable ? () => openEdit(item) : undefined}>
                <View style={styles.info}>
                  <ThemedText variant="rowTitle" numberOfLines={1}>{item.name}</ThemedText>
                  <ThemedText variant="footnote" numberOfLines={1}>
                    {item.clientType === 'confidential' ? t('oauth2Apps.confidential') : t('oauth2Apps.public')}
                    {' · '}
                    {item.scopes.length} {t('oauth2Apps.scopes').toLowerCase()}
                  </ThemedText>
                  <ThemedText variant="footnote" numberOfLines={1} style={styles.mono}>
                    {item.clientId.length > 24 ? item.clientId.substring(0, 24) + '...' : item.clientId}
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
        <Fab onPress={openCreate} accessibilityLabel={t('oauth2Apps.createApp')} />
      )}

      <FormSheet
        visible={modalVisible}
        title={createdClient ? t('oauth2Apps.createSuccess') : editing ? t('oauth2Apps.editApp') : t('oauth2Apps.createApp')}
        onClose={() => setModalVisible(false)}
        footer={
          <Button
            title={createdClient ? t('common.close') : t('common.save')}
            fullWidth
            onPress={createdClient ? () => { setCreatedClient(null); setModalVisible(false); } : onSave}
            disabled={!createdClient && formInvalid}
            loading={isSaving}
          />
        }
      >
        <View style={styles.form}>
          {createdClient ? (
            <>
              <View style={[styles.notice, { backgroundColor: colors.warningTint }]}>
                <Icon name="warning-outline" size={20} color={colors.onWarningTint} />
                <ThemedText variant="bodyMedium" style={[styles.noticeText, { color: colors.onWarningTint }]}>
                  {t('oauth2Apps.secretWarning')}
                </ThemedText>
              </View>
              {copyRow(t('oauth2Apps.clientId'), createdClient.clientId, copyClientId)}
              {createdClient.clientSecret
                ? copyRow(t('oauth2Apps.clientSecret'), createdClient.clientSecret, copySecret)
                : null}
            </>
          ) : (
            <>
              <TextField
                label={t('oauth2Apps.name')}
                value={name}
                onChangeText={setName}
                placeholder="My Integration"
              />
              <TextField
                label={t('oauth2Apps.description')}
                value={description}
                onChangeText={setDescription}
                placeholder="Optional description"
                multiline
                numberOfLines={2}
              />
              <TextField
                label={t('oauth2Apps.websiteUrl')}
                value={websiteUrl}
                onChangeText={setWebsiteUrl}
                placeholder="https://your-app.com"
                autoCapitalize="none"
                keyboardType="url"
              />

              {!editing && (
                <View>
                  <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('oauth2Apps.clientType')}</ThemedText>
                  <SegmentedControl
                    accessibilityLabel={t('oauth2Apps.clientType')}
                    options={[
                      { value: 'confidential', label: t('oauth2Apps.confidential') },
                      { value: 'public', label: t('oauth2Apps.public') },
                    ]}
                    value={clientType}
                    onChange={setClientType}
                  />
                  <ThemedText variant="footnote" style={styles.typeDesc}>
                    {clientType === 'confidential'
                      ? t('oauth2Apps.confidentialDescription')
                      : t('oauth2Apps.publicDescription')}
                  </ThemedText>
                </View>
              )}

              <Section title={t('oauth2Apps.redirectUris')}>
                {redirectUris.map((uri, index) => (
                  <View key={index} style={styles.uriRow}>
                    <TextField
                      style={styles.uriField}
                      value={uri}
                      onChangeText={(val) => updateRedirectUri(index, val)}
                      placeholder={t('oauth2Apps.redirectUriPlaceholder')}
                      accessibilityLabel={t('oauth2Apps.redirectUris')}
                      autoCapitalize="none"
                      keyboardType="url"
                    />
                    <IconButton
                      icon="close-circle-outline"
                      accessibilityLabel={t('common.delete')}
                      onPress={() => removeRedirectUri(index)}
                    />
                  </View>
                ))}
                <ListRow
                  title={t('oauth2Apps.addRedirectUri')}
                  onPress={addRedirectUri}
                  leading={<Icon name="add-circle-outline" size={20} color={colors.primaryText} />}
                  style={styles.addRow}
                />
              </Section>

              <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('oauth2Apps.selectScopes')}</ThemedText>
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
  typeDesc: { marginTop: spacing.sm, marginHorizontal: 2 },
  uriRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.sm, paddingVertical: spacing.xs },
  uriField: { flex: 1 },
  addRow: { minHeight: 48 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.group,
  },
  noticeText: { flex: 1 },
  tokenBox: { padding: spacing.md },
});
