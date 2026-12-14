import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Modal, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { expiriesApi, vehiclesApi } from '../../../../src/api/vehicles';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { DatePickerModal } from '../../../../src/components/ui/DatePickerModal';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { formatDate } from '../../../../src/utils/date';
import { Button, Chip, KeyValueRow, ListRow, Section, StatusPill, TextField, ThemedText } from '../../../../src/components/ui';
import { expiryTone } from '../../../../src/utils/statusTones';
import { toneTextColor } from '../../../../src/utils/detailStatus';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { ExpiryItem, ExpiryKind, ExpiryRow } from '../../../../src/types';
import { ExpiryRowView, daysLeftText } from './index';

const VEHICLE_KINDS: ExpiryKind[] = ['rca', 'itp', 'rovinieta', 'casco', 'tahograf', 'extinctor', 'trusa_medicala', 'licenta_transport', 'copie_conforma', 'leasing', 'other'];
const DEFAULT_MONTHS: Record<string, number> = { rca: 12, itp: 24, rovinieta: 12, casco: 12, tahograf: 24, extinctor: 12, trusa_medicala: 36, licenta_transport: 120, copie_conforma: 120 };

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addMonths(iso: string, months: number): Date {
  const d = new Date(iso + 'T00:00:00');
  d.setMonth(d.getMonth() + months);
  return d;
}

/** A vehicle with its documents; the renew sheet creates the next item and closes the old one. */
export default function VehicleDetailScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const { commonStyles } = useTheme();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canManage = can(P.SETTINGS_MANAGE);
  const [sheet, setSheet] = useState<{ mode: 'renew'; item: ExpiryItem | ExpiryRow } | { mode: 'add' } | null>(null);

  const detail = useQuery({ queryKey: ['vehicle', uuid], queryFn: () => vehiclesApi.get(uuid!).then((r) => r.data), enabled: !!uuid });
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['vehicle', uuid] });
    queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['expiries-upcoming'] });
  };
  const remove = useMutation({
    mutationFn: (id: string) => expiriesApi.delete(id),
    onSuccess: () => { showToast.success(t('vehicles.deleted')); invalidate(); },
    onError: (e: any) => showToast.error(e?.response?.data?.error ?? t('common.error')),
  });

  if (detail.isLoading && !detail.data) return <LoadingScreen />;
  if (detail.isError || !detail.data) return <ErrorScreen onRetry={detail.refetch} />;

  const { vehicle, expiries, counts, nextExpiry } = detail.data;
  const facts: [string, string | number | null | undefined][] = [
    ['vin', vehicle.vin], ['year', vehicle.year], ['fuel', vehicle.fuel ? t(`vehicles.fuel.${vehicle.fuel}`) : null], ['ownership', t(`vehicles.ownership.${vehicle.ownership}`)], ['driverName', vehicle.driverName],
  ];
  const nextTone = nextExpiry ? expiryTone(nextExpiry.status) : 'neutral';

  const onDelete = async (item: ExpiryItem) => {
    if (await confirm({ title: t('vehicles.confirmDelete', { label: item.label }), destructive: true, confirmLabel: t('common.delete') })) remove.mutate(item.id);
  };

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<PullRefreshControl refreshing={detail.isRefetching} onRefresh={() => detail.refetch()} />}
    >
      <View style={styles.header}>
        {vehicle.make || vehicle.model ? <ThemedText variant="secondary">{[vehicle.make, vehicle.model].filter(Boolean).join(' ')}</ThemedText> : null}
        <ThemedText variant="title">{vehicle.plate}</ThemedText>
        <View style={styles.pills}>
          {nextExpiry ? <StatusPill tone={nextTone} label={daysLeftText(nextExpiry.daysLeft, t)} /> : null}
          {!vehicle.active ? <StatusPill tone="neutral" label={t('vehicles.inactive')} /> : null}
        </View>
        {nextExpiry ? (
          <ThemedText variant="secondary" color={toneTextColor(nextTone)}>
            {t('vehicles.nextExpiry')}: {nextExpiry.label} · {formatDate(nextExpiry.expiresAt)} · {daysLeftText(nextExpiry.daysLeft, t)}
          </ThemedText>
        ) : null}
      </View>

      {canManage ? (
        <Button title={t('vehicles.addExpiry')} icon="add-circle-outline" fullWidth onPress={() => setSheet({ mode: 'add' })} style={styles.mainButton} />
      ) : null}

      {facts.some(([, v]) => v !== null && v !== undefined && v !== '') ? (
        <Section footer={`${t('vehicles.counts.expired', { count: counts.expired })} · ${t('vehicles.counts.due', { count: counts.due })} · ${t('vehicles.counts.ok', { count: counts.ok })}`}>
          {facts.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => (
            <KeyValueRow key={k} label={t(`vehicles.fields.${k}`)} value={String(v)} />
          ))}
        </Section>
      ) : (
        <ThemedText variant="footnote" style={styles.counts}>
          {t('vehicles.counts.expired', { count: counts.expired })} · {t('vehicles.counts.due', { count: counts.due })} · {t('vehicles.counts.ok', { count: counts.ok })}
        </ThemedText>
      )}

      {vehicle.notes ? (
        <Section>
          <View style={styles.textBlock}>
            <ThemedText variant="bodyMedium">{vehicle.notes}</ThemedText>
          </View>
        </Section>
      ) : null}

      <Section title={t('vehicles.expiries')} separatorInset={72}>
        {expiries.length === 0 ? (
          <View style={styles.textBlock}>
            <ThemedText variant="secondary">{t('vehicles.noExpiries')}</ThemedText>
          </View>
        ) : expiries.map((item) => (
          <ExpiryRowView
            key={item.id}
            row={{ ...item, notes: item.notes ?? null }}
            onDelete={canManage ? () => onDelete(item) : undefined}
            onRenew={canManage ? () => setSheet({ mode: 'renew', item }) : undefined}
          />
        ))}
      </Section>

      {sheet ? (
        <ExpirySheet
          mode={sheet.mode}
          item={sheet.mode === 'renew' ? sheet.item : null}
          vehicleId={vehicle.id}
          onClose={() => setSheet(null)}
          onDone={() => { setSheet(null); invalidate(); }}
        />
      ) : null}
    </ScrollView>
  );
}

/** Renew (next item from the old one) or add a document to the vehicle. */
function ExpirySheet({ mode, item, vehicleId, onClose, onDone }: { mode: 'renew' | 'add'; item: ExpiryItem | ExpiryRow | null; vehicleId: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const today = toIso(new Date());
  const [kind, setKind] = useState<ExpiryKind>(item?.kind ?? 'rca');
  const initialBase = item ? (item.expiresAt > today ? item.expiresAt : today) : today;
  const [expiresAt, setExpiresAt] = useState<Date>(item ? addMonths(initialBase, DEFAULT_MONTHS[item.kind] ?? 12) : addMonths(today, 12));
  const [number, setNumber] = useState('');
  const [provider, setProvider] = useState(item?.provider ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);

  const mutation = useMutation({
    mutationFn: async (): Promise<void> => {
      if (mode === 'renew' && item) {
        await expiriesApi.renew(item.id, { expiresAt: toIso(expiresAt), number: number || undefined, provider: provider || undefined });
        return;
      }
      await vehiclesApi.addExpiry(vehicleId, { kind, expiresAt: toIso(expiresAt), number: number || undefined, provider: provider || undefined });
    },
    onSuccess: () => { showToast.success(t(mode === 'renew' ? 'vehicles.renewed' : 'vehicles.added')); onDone(); },
    onError: (e: any) => showToast.error(e?.response?.data?.error ?? t('common.error')),
  });

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.groupedBackground }]} onPress={(e) => e.stopPropagation()}>
          <ThemedText variant="title">{mode === 'renew' ? t('vehicles.renewTitle', { label: item?.label ?? '' }) : t('vehicles.addExpiry')}</ThemedText>
          <ThemedText variant="secondary" style={styles.sheetHint}>{mode === 'renew' ? t('vehicles.renewHint') : t('vehicles.addHint')}</ThemedText>

          {mode === 'add' ? (
            <View style={styles.chips}>
              {VEHICLE_KINDS.map((k) => (
                <Chip
                  key={k}
                  label={t(`vehicles.kinds.${k}`)}
                  selected={kind === k}
                  onPress={() => { setKind(k); setExpiresAt(addMonths(today, DEFAULT_MONTHS[k] ?? 12)); }}
                />
              ))}
            </View>
          ) : null}

          <Section>
            <ListRow
              title={t('vehicles.fields.expiresAt')}
              value={formatDate(toIso(expiresAt))}
              chevron
              onPress={() => setPickerOpen(true)}
            />
          </Section>
          <View style={styles.fields}>
            <TextField label={t('vehicles.fields.number')} value={number} onChangeText={setNumber} placeholder={t('vehicles.fields.numberPlaceholder')} />
            <TextField label={t('vehicles.fields.provider')} value={provider} onChangeText={setProvider} />
          </View>

          <Button
            title={mode === 'renew' ? t('vehicles.renew') : t('common.save')}
            fullWidth
            loading={mutation.isPending}
            onPress={() => mutation.mutate()}
            style={styles.save}
          />
          <Button title={t('common.cancel')} variant="ghost" fullWidth onPress={onClose} />
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
      {pickerOpen ? (
        <DatePickerModal value={expiresAt} minimumDate={new Date(today + 'T00:00:00')} onConfirm={(d) => { setExpiresAt(d); setPickerOpen(false); }} onCancel={() => setPickerOpen(false)} />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.xs, marginBottom: spacing.md, alignItems: 'flex-start' },
  pills: { flexDirection: 'row', gap: spacing.sm },
  mainButton: { marginBottom: spacing.xs },
  counts: { marginTop: spacing.md, marginHorizontal: spacing.md },
  textBlock: { padding: spacing.md },
  flex: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: borderRadius.lg, borderTopRightRadius: borderRadius.lg, padding: spacing.lg, paddingBottom: spacing.xl },
  sheetHint: { marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  fields: { gap: spacing.smd, marginTop: spacing.md },
  save: { marginTop: spacing.lg },
});
