import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Modal, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { Switch } from '../../../../src/components/ui/Switch';
import { Stack } from 'expo-router';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { Icon } from '../../../../src/components/ui/Icon';
import { Button, Fab, IconButton, ListRow, Section, StatusPill, TextField, ThemedText, type StatusTone } from '../../../../src/components/ui';
import { useTranslation } from 'react-i18next';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { webhooksApi } from '../../../../src/api/webhooks';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import type { WebhookEndpoint, WebhookEvent, WebhookDelivery } from '../../../../src/types';

export default function WebhooksScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([]);
  const [availableEvents, setAvailableEvents] = useState<WebhookEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Create/Edit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookEndpoint | null>(null);
  const [formUrl, setFormUrl] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formEvents, setFormEvents] = useState<string[]>([]);
  const [formIsActive, setFormIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  // Delivery log
  const [deliveryModalVisible, setDeliveryModalVisible] = useState(false);
  const [deliveryWebhookId, setDeliveryWebhookId] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [deliveryLoading, setDeliveryLoading] = useState(false);

  const fetchWebhooks = useCallback(async () => {
    try {
      const { data } = await webhooksApi.list();
      setWebhooks(data.data);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    try {
      const { data } = await webhooksApi.listEvents();
      setAvailableEvents(data.data);
    } catch {
      // silently fail
    }
  }, []);

  useEffect(() => {
    fetchWebhooks();
    fetchEvents();
  }, [fetchWebhooks, fetchEvents]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchWebhooks();
  };

  const openCreate = () => {
    setEditingWebhook(null);
    setFormUrl('');
    setFormDescription('');
    setFormEvents([]);
    setFormIsActive(true);
    setModalVisible(true);
  };

  const openEdit = (webhook: WebhookEndpoint) => {
    setEditingWebhook(webhook);
    setFormUrl(webhook.url);
    setFormDescription(webhook.description || '');
    setFormEvents([...webhook.events]);
    setFormIsActive(webhook.isActive);
    setModalVisible(true);
  };

  const toggleEvent = (event: string) => {
    setFormEvents(prev =>
      prev.includes(event) ? prev.filter(e => e !== event) : [...prev, event],
    );
  };

  const onSave = async () => {
    if (!formUrl.trim() || formEvents.length === 0) return;
    setSaving(true);
    try {
      if (editingWebhook) {
        await webhooksApi.update(editingWebhook.id, {
          url: formUrl,
          description: formDescription || null,
          events: formEvents,
          isActive: formIsActive,
        });
        showToast.success(t('webhooks.title'), t('webhooks.updateSuccess'));
      } else {
        const { data } = await webhooksApi.create({
          url: formUrl,
          description: formDescription || undefined,
          events: formEvents,
          isActive: formIsActive,
        });
        showToast.success(
          t('webhooks.createSuccess'),
          `${t('webhooks.secretLabel')}: ${data.data.secret}\n\n${t('webhooks.secretWarning')}`,
        );
      }
      setModalVisible(false);
      fetchWebhooks();
    } catch {
      showToast.error(t('common.error'), t('webhooks.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (webhook: WebhookEndpoint) => {
    if (await confirm({
      title: t('webhooks.deleteWebhook'),
      message: t('webhooks.deleteConfirm'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await webhooksApi.delete(webhook.id);
        fetchWebhooks();
      } catch {
        showToast.error(t('common.error'), t('webhooks.deleteError'));
      }
    }
  };

  const onTest = async (webhook: WebhookEndpoint) => {
    setTesting(webhook.id);
    try {
      const { data } = await webhooksApi.test(webhook.id);
      if (data.success) {
        showToast.success(t('webhooks.test'), t('webhooks.testSuccess', { status: data.statusCode, duration: data.durationMs }));
      } else {
        showToast.error(t('webhooks.test'), data.error || t('webhooks.testFailed', { error: `HTTP ${data.statusCode}` }));
      }
    } catch {
      showToast.error(t('common.error'), t('webhooks.testError'));
    } finally {
      setTesting(null);
    }
  };

  const onRegenerateSecret = async (webhook: WebhookEndpoint) => {
    if (await confirm({
      title: t('webhooks.regenerateSecret'),
      message: t('webhooks.regenerateConfirm'),
      confirmLabel: t('webhooks.regenerateSecret'),
      destructive: false,
    })) {
      try {
        const { data } = await webhooksApi.regenerateSecret(webhook.id);
        showToast.success(t('webhooks.newSecret'), `${data.secret}\n\n${t('webhooks.copySecretNow')}`);
        fetchWebhooks();
      } catch {
        showToast.error(t('common.error'), t('webhooks.regenerateError'));
      }
    }
  };

  const openDeliveries = async (webhook: WebhookEndpoint) => {
    setDeliveryWebhookId(webhook.id);
    setDeliveryModalVisible(true);
    setDeliveryLoading(true);
    try {
      const { data } = await webhooksApi.listDeliveries(webhook.id);
      setDeliveries(data.data);
    } catch {
      setDeliveries([]);
    } finally {
      setDeliveryLoading(false);
    }
  };

  const statusTone = (status: string): StatusTone => {
    switch (status) {
      case 'success': return 'success';
      case 'failed': return 'error';
      case 'retrying': return 'warning';
      default: return 'info';
    }
  };

  const statusLabel = (status: string) => {
    const key = `webhooks.deliveryStatus.${status}`;
    const translated = t(key);
    return translated !== key ? translated : status;
  };

  // Group events by category
  const eventsByCategory = availableEvents.reduce<Record<string, WebhookEvent[]>>((acc, event) => {
    if (!acc[event.category]) acc[event.category] = [];
    acc[event.category].push(event);
    return acc;
  }, {});

  const categoryLabels: Record<string, string> = {
    invoice: t('webhooks.categoryLabels.invoice'),
    company: t('webhooks.categoryLabels.company'),
    sync: t('webhooks.categoryLabels.sync'),
    payment: t('webhooks.categoryLabels.payment'),
    anaf: t('webhooks.categoryLabels.anaf'),
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.groupedBackground }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const canManage = can(P.WEBHOOK_MANAGE);

  const openActions = (webhook: WebhookEndpoint) => {
    showActionSheet({
      title: webhook.url,
      actions: [
        { label: t('webhooks.edit'), icon: 'pencil-outline', onPress: () => openEdit(webhook) },
        { label: t('webhooks.regenerateSecret'), icon: 'refresh-outline', onPress: () => onRegenerateSecret(webhook) },
        { label: t('webhooks.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDelete(webhook) },
      ],
    });
  };

  const renderWebhookItem = ({ item }: { item: WebhookEndpoint }) => (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.cardTop}>
        <ListRow
          title={item.url}
          subtitle={[item.description, t('webhooks.eventCount', { count: item.events.length })].filter(Boolean).join(' · ')}
          trailing={<StatusPill tone={item.isActive ? 'success' : 'neutral'} label={item.isActive ? t('webhooks.active') : t('webhooks.inactive')} />}
          style={styles.flex}
        />
        {canManage ? (
          <IconButton
            icon="ellipsis-horizontal"
            accessibilityLabel={t('webhooks.moreActions')}
            onPress={() => openActions(item)}
            style={styles.more}
          />
        ) : null}
      </View>
      <View style={[styles.actionRow, { borderTopColor: colors.separator }]}>
        <Button
          title={t('webhooks.test')}
          icon="play-outline"
          variant="secondary"
          size="sm"
          loading={testing === item.id}
          onPress={() => onTest(item)}
          style={styles.flex}
        />
        <Button
          title={t('webhooks.deliveries')}
          icon="list-outline"
          variant="secondary"
          size="sm"
          onPress={() => openDeliveries(item)}
          style={styles.flex}
        />
      </View>
    </View>
  );

  const renderDeliveryItem = ({ item }: { item: WebhookDelivery }) => (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <ListRow
        title={item.eventType}
        subtitle={`${new Date(item.triggeredAt).toLocaleString()} · ${item.durationMs ? `${item.durationMs}ms` : '-'} · #${item.attempt}${item.responseStatusCode ? ` · HTTP ${item.responseStatusCode}` : ''}`}
        trailing={<StatusPill tone={statusTone(item.status)} label={statusLabel(item.status)} />}
      />
      {item.errorMessage ? (
        <ThemedText variant="footnote" color="error" style={styles.errorText}>{item.errorMessage}</ThemedText>
      ) : null}
    </View>
  );

  const canSave = !!formUrl.trim() && formEvents.length > 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      {canManage && Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <IconButton variant="header" size={36} icon="add" accessibilityLabel={t('webhooks.addWebhook')} onPress={openCreate} />
            ),
          }}
        />
      ) : null}
      <FlashList
        data={webhooks}
        keyExtractor={item => item.id}
        renderItem={renderWebhookItem}
        contentContainerStyle={styles.list}
        refreshControl={<PullRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={[styles.center, styles.empty]}>
            <Icon name="code-slash-outline" size={48} color={colors.textTertiary} />
            <ThemedText variant="body" color="tertiary" style={styles.emptyText}>
              {t('webhooks.noWebhooks')}
            </ThemedText>
          </View>
        }
      />

      {canManage && Platform.OS !== 'ios' ? (
        <Fab onPress={openCreate} accessibilityLabel={t('webhooks.addWebhook')} />
      ) : null}

      {/* Create/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisible(false)}>
        <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
          <View style={styles.modalHeader}>
            <Button title={t('common.cancel')} variant="ghost" size="sm" onPress={() => setModalVisible(false)} />
            <ThemedText variant="rowTitle" numberOfLines={1} style={styles.modalTitle}>
              {editingWebhook ? t('webhooks.editWebhook') : t('webhooks.newWebhook')}
            </ThemedText>
            <Button title={t('common.save')} size="sm" loading={saving} disabled={!canSave} onPress={onSave} />
          </View>

          <KeyboardAwareScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled" bottomOffset={20}>
            <TextField
              label="URL"
              value={formUrl}
              onChangeText={setFormUrl}
              placeholder="https://example.com/webhook"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TextField
              label={t('webhooks.fieldDescription')}
              value={formDescription}
              onChangeText={setFormDescription}
              placeholder="Ex: ERP sincronizare facturi"
            />

            <Section>
              <ListRow
                title={t('webhooks.active')}
                trailing={<Switch value={formIsActive} onValueChange={setFormIsActive} trackColor={{ false: colors.border, true: colors.primary }} />}
              />
            </Section>

            {Object.entries(eventsByCategory).map(([category, events], idx) => (
              <Section key={category} title={`${idx === 0 ? `${t('webhooks.events')}: ` : ''}${categoryLabels[category] || category}`}>
                {events.map(event => {
                  const checked = formEvents.includes(event.event);
                  return (
                    <ListRow
                      key={event.event}
                      title={event.description}
                      subtitle={event.event}
                      leading={<Icon name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? colors.primary : colors.textTertiary} />}
                      onPress={() => toggleEvent(event.event)}
                    />
                  );
                })}
              </Section>
            ))}
          </KeyboardAwareScrollView>
        </View>
      </Modal>

      {/* Delivery Log Modal */}
      <Modal visible={deliveryModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDeliveryModalVisible(false)}>
        <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
          <View style={styles.modalHeader}>
            <Button title={t('common.close')} variant="ghost" size="sm" onPress={() => setDeliveryModalVisible(false)} />
            <ThemedText variant="rowTitle" numberOfLines={1} style={styles.modalTitle}>{t('webhooks.deliveryLog')}</ThemedText>
            <View style={styles.headerSpacer} />
          </View>

          {deliveryLoading ? (
            <View style={[styles.center, styles.flex]}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <FlashList
              data={deliveries}
              keyExtractor={item => item.id}
              renderItem={renderDeliveryItem}
              contentContainerStyle={{ padding: spacing.md }}
              ListEmptyComponent={
                <View style={[styles.center, styles.empty]}>
                  <ThemedText variant="body" color="tertiary">{t('webhooks.noDeliveries')}</ThemedText>
                </View>
              }
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  list: { padding: spacing.md, paddingBottom: 112 },
  card: { borderRadius: borderRadius.group, overflow: 'hidden', marginBottom: spacing.smd },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  more: { marginRight: spacing.xs },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.smd,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  errorText: { paddingHorizontal: spacing.md, paddingBottom: spacing.smd },
  empty: { paddingVertical: spacing.xl * 2 },
  emptyText: { marginTop: spacing.sm },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
  },
  modalTitle: { flex: 1, textAlign: 'center' },
  headerSpacer: { width: 64 },
  formContent: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl * 2 },
});
