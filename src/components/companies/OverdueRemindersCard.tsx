import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Switch } from '../ui/Switch';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { companyApi } from '../../api/companies';
import { useCompanyStore } from '../../stores/companyStore';
import { Button, IconButton, ListRow, Section, TextField, ThemedText } from '../ui';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { extractApiError } from '../../utils/translateApiError';
import { showToast, confirm } from '../../utils/feedback';
import {
  MAX_REMINDER_STEPS,
  parseReminderDays,
  validateReminderSteps,
  type OverdueReminderStep,
} from '../../utils/overdueReminders';
import type { Company } from '../../types';

interface Row {
  key: number;
  days: string;
  subject: string | null;
  body: string | null;
}

const DEFAULT_STEPS: OverdueReminderStep[] = [3, 7, 14].map((days) => ({ days, subject: null, body: null }));

function toRows(steps: OverdueReminderStep[] | undefined): Row[] {
  return (steps?.length ? steps : DEFAULT_STEPS).map((s, i) => ({
    key: i,
    days: String(s.days),
    subject: s.subject,
    body: s.body,
  }));
}

export function OverdueRemindersCard({ company, editable }: { company: Company; editable: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [rows, setRows] = useState<Row[]>(() => toRows(company.overdueReminderSteps));
  const [nextKey, setNextKey] = useState(100);

  // Follow the server copy after a save, a reset or a refetch.
  useEffect(() => {
    setRows(toRows(company.overdueReminderSteps));
  }, [company.overdueReminderSteps]);

  const enabled = !!company.overdueRemindersEnabled;
  const errorCode = validateReminderSteps(rows);
  const dirty = JSON.stringify(rows.map((r) => [r.days.trim(), r.subject, r.body]))
    !== JSON.stringify(toRows(company.overdueReminderSteps).map((r) => [r.days.trim(), r.subject, r.body]));

  const onSaved = () => {
    queryClient.invalidateQueries({ queryKey: ['company', company.id] });
    queryClient.invalidateQueries({ queryKey: ['companies'] });
    useCompanyStore.getState().fetchCompanies();
  };

  const mutation = useMutation({
    mutationFn: (data: Parameters<typeof companyApi.update>[1]) => companyApi.update(company.id, data),
    onSuccess: () => {
      onSaved();
      showToast.success(t('companies.overdueReminders.saved'));
    },
    onError: (err: any) => showToast.error(extractApiError(err) || t('error.generic')),
  });

  function save() {
    if (errorCode) return;
    mutation.mutate({
      overdueReminderSteps: rows
        .map((r) => ({ days: parseReminderDays(r.days) as number, subject: r.subject, body: r.body }))
        .sort((a, b) => a.days - b.days),
    });
  }

  async function reset() {
    if (await confirm({
      title: t('companies.overdueReminders.resetSteps'),
      message: t('companies.overdueReminders.resetConfirm'),
      confirmLabel: t('common.confirm'),
    })) {
      mutation.mutate({ overdueReminderSteps: null });
    }
  }

  const [backlogBusy, setBacklogBusy] = useState(false);

  // Count first, mail only after the user has seen how many clients it reaches.
  async function sendBacklog() {
    setBacklogBusy(true);
    try {
      const { data: preview } = await companyApi.overdueReminderBacklog(company.id, true);
      if (!preview.clients) {
        showToast.success(t('companies.overdueReminders.backlogEmpty'));
        return;
      }
      const ok = await confirm({
        title: t('companies.overdueReminders.backlogTitle'),
        message: t('companies.overdueReminders.backlogConfirm', { clients: preview.clients, invoices: preview.invoices }),
        confirmLabel: t('companies.overdueReminders.backlogSend'),
      });
      if (!ok) return;
      const { data: result } = await companyApi.overdueReminderBacklog(company.id, false);
      const message = t('companies.overdueReminders.backlogDone', { sent: result.sent, failed: result.failed });
      if (result.failed > 0) showToast.error(message);
      else showToast.success(message);
    } catch (err: any) {
      showToast.error(extractApiError(err) || t('error.generic'));
    } finally {
      setBacklogBusy(false);
    }
  }

  function setDays(key: number, days: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, days: days.replace(/[^0-9]/g, '') } : r)));
  }

  function addStep() {
    if (rows.length >= MAX_REMINDER_STEPS) return;
    const used = new Set(rows.map((r) => parseReminderDays(r.days)));
    let days = 1;
    const last = Math.max(0, ...rows.map((r) => parseReminderDays(r.days) ?? 0));
    days = Math.min(365, last + 7);
    while (used.has(days) && days > 1) days -= 1;
    setRows((prev) => [...prev, { key: nextKey, days: String(days), subject: null, body: null }]);
    setNextKey((k) => k + 1);
  }

  function removeStep(key: number) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  return (
    <View style={styles.wrap}>
      <Section title={t('companies.overdueReminders.title')} footer={t('companies.overdueReminders.hint')}>
        <ListRow
          title={t('companies.overdueReminders.enable')}
          titleLines={3}
          trailing={
            <Switch
              value={enabled}
              disabled={!editable || mutation.isPending}
              onValueChange={(v) => mutation.mutate({ overdueRemindersEnabled: v })}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('companies.overdueReminders.enable')}
            />
          }
        />
      </Section>

      {enabled && (
        <>
          <Section
            title={t('companies.overdueReminders.steps')}
            footer={editable && errorCode ? undefined : t('companies.overdueReminders.textsHint')}
          >
            {rows.map((r) => (
              <View key={r.key} style={styles.stepRow}>
                <TextField
                  style={styles.daysInput}
                  value={r.days}
                  onChangeText={(v) => setDays(r.key, v)}
                  keyboardType="number-pad"
                  maxLength={3}
                  editable={editable}
                  accessibilityLabel={t('companies.overdueReminders.daysAfterDue')}
                />
                <ThemedText variant="bodyLarge" style={styles.stepText}>{t('companies.overdueReminders.daysAfterDue')}</ThemedText>
                {editable && rows.length > 1 && (
                  <IconButton
                    icon="close-circle-outline"
                    size={36}
                    accessibilityLabel={t('common.delete')}
                    onPress={() => removeStep(r.key)}
                  />
                )}
              </View>
            ))}
          </Section>

          {editable && errorCode ? (
            <ThemedText variant="footnote" color="error" style={styles.error}>
              {t(`companies.overdueReminders.errors.${errorCode}`)}
            </ThemedText>
          ) : null}

          {editable && (
            <View style={styles.actions}>
              {rows.length < MAX_REMINDER_STEPS && (
                <Button title={t('companies.overdueReminders.addStep')} icon="add-circle-outline" variant="ghost" size="md" onPress={addStep} />
              )}
              <Button
                title={t('companies.overdueReminders.resetSteps')}
                icon="refresh-outline"
                variant="ghost"
                size="md"
                onPress={reset}
                disabled={mutation.isPending}
              />
            </View>
          )}

          {editable && (
            <Section footer={t('companies.overdueReminders.backlogHint')}>
              <View style={styles.backlogRow}>
                <Button
                  title={t('companies.overdueReminders.backlogButton')}
                  icon="mail-unread-outline"
                  variant="secondary"
                  loading={backlogBusy}
                  onPress={sendBacklog}
                  fullWidth
                />
              </View>
            </Section>
          )}

          {editable && (
            <Button
              title={t('common.save')}
              onPress={save}
              disabled={!dirty || !!errorCode}
              loading={mutation.isPending}
              fullWidth
              style={styles.save}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  daysInput: { width: 72 },
  stepText: { flex: 1 },
  error: { marginTop: spacing.sm, marginHorizontal: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  backlogRow: { padding: spacing.sm },
  save: { marginTop: spacing.md },
});
