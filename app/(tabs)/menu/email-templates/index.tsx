import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Switch } from '../../../../src/components/ui/Switch';
import { Stack } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { emailTemplateApi } from '../../../../src/api/emailTemplates';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';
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
  TextField,
  ThemedText,
} from '../../../../src/components/ui';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import type { EmailTemplate } from '../../../../src/types';

const LIST_BOTTOM_INSET = 112;

export default function EmailTemplatesScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [showVariables, setShowVariables] = useState(false);

  const { data: response, isLoading, refetch } = useQuery({
    queryKey: ['emailTemplates', selectedCompanyId],
    queryFn: () => emailTemplateApi.list().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const data = response?.data ?? [];
  const templateVariables = response?.availableVariables ?? [];

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; subject: string; body: string; isDefault?: boolean }) =>
      emailTemplateApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
      setModalVisible(false);
      showToast.success(t('emailTemplates.createSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: Partial<EmailTemplate> }) =>
      emailTemplateApi.update(uuid, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
      setModalVisible(false);
      showToast.success(t('emailTemplates.updateSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (uuid: string) => emailTemplateApi.delete(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailTemplates'] });
      showToast.success(t('emailTemplates.deleteSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(msg);
    },
  });

  function openCreate() {
    setEditing(null);
    setName('');
    setSubject('');
    setBody('');
    setIsDefault(false);
    setShowVariables(false);
    setModalVisible(true);
  }

  function openEdit(item: EmailTemplate) {
    setEditing(item);
    setName(item.name);
    setSubject(item.subject);
    setBody(item.body);
    setIsDefault(item.isDefault);
    setShowVariables(false);
    setModalVisible(true);
  }

  function onSave() {
    if (editing) {
      updateMutation.mutate({
        uuid: editing.id,
        data: {
          name: name.trim(),
          subject: subject.trim(),
          body: body.trim(),
          isDefault,
        },
      });
    } else {
      if (!name.trim() || !subject.trim()) return;
      createMutation.mutate({
        name: name.trim(),
        subject: subject.trim(),
        body: body.trim(),
        isDefault,
      });
    }
  }

  async function onDelete(item: EmailTemplate) {
    if (await confirm({ title: t('emailTemplates.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate(item.id);
    }
  }

  function openActions(item: EmailTemplate) {
    showActionSheet({
      title: item.name,
      actions: [
        { label: t('common.edit'), icon: 'create-outline', onPress: () => openEdit(item) },
        { label: t('common.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDelete(item) },
      ],
    });
  }

  function insertVariable(variable: string) {
    setBody((prev) => prev + variable);
    setShowVariables(false);
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  if (isLoading) return <LoadingScreen />;

  const canManage = can(P.EMAIL_TEMPLATE_MANAGE);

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
                accessibilityLabel={t('emailTemplates.addTemplate')}
                onPress={openCreate}
              />
            ),
          }}
        />
      ) : null}
      <FlashList
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="mail-outline" title={t('emailTemplates.noTemplates')} />}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={refetch} />}
        renderItem={({ item, index }: { item: EmailTemplate; index: number }) => {
          const actions: ContextMenuAction[] = canManage
            ? [
                { key: 'edit', title: t('common.edit'), onSelect: () => openEdit(item) },
                { key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => onDelete(item) },
              ]
            : [];
          return (
            <ContextMenuWrapper actions={actions}>
              <GroupedItem index={index} count={data.length} onPress={canManage ? () => openEdit(item) : undefined}>
                <View style={styles.info}>
                  <View style={styles.titleRow}>
                    <ThemedText variant="rowTitle" numberOfLines={1} style={styles.titleText}>{item.name}</ThemedText>
                    {item.isDefault && <Icon name="star" size={14} color={colors.warning} />}
                  </View>
                  <ThemedText variant="footnote" numberOfLines={1}>{item.subject}</ThemedText>
                </View>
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
        <Fab onPress={openCreate} accessibilityLabel={t('emailTemplates.addTemplate')} />
      )}

      <FormSheet
        visible={modalVisible}
        title={editing ? t('emailTemplates.editTemplate') : t('emailTemplates.addTemplate')}
        onClose={() => setModalVisible(false)}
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
            label={t('emailTemplates.name')}
            value={name}
            onChangeText={setName}
            placeholder={t('emailTemplates.namePlaceholder')}
          />
          <TextField
            label={t('emailTemplates.subject')}
            value={subject}
            onChangeText={setSubject}
            placeholder={t('emailTemplates.subjectPlaceholder')}
          />

          <View style={styles.bodyHeader}>
            <ThemedText variant="groupLabel">{t('emailTemplates.body')}</ThemedText>
            <Button
              title={t('emailTemplates.variables')}
              variant="ghost"
              size="sm"
              onPress={() => setShowVariables(!showVariables)}
            />
          </View>
          {showVariables && (
            <View style={styles.variables}>
              {templateVariables.map((v) => (
                <Chip key={v} label={v} onPress={() => insertVariable(v)} />
              ))}
            </View>
          )}
          <TextField
            value={body}
            onChangeText={setBody}
            multiline
            numberOfLines={8}
            accessibilityLabel={t('emailTemplates.body')}
          />

          <Section>
            <ListRow
              title={t('emailTemplates.isDefault')}
              trailing={
                <Switch
                  value={isDefault}
                  onValueChange={setIsDefault}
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
  bodyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 2 },
  variables: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
