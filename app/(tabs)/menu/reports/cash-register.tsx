import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Modal, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reportApi, type CashRegisterDay, type CashRegisterEntry } from '../../../../src/api/reports';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { Button, Fab, IconButton, KeyValueRow, Section, SegmentedControl, TextField, ThemedText } from '../../../../src/components/ui';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { confirm, showToast, showActionSheet } from '../../../../src/utils/feedback';
import { formatDate } from '../../../../src/utils/date';
import { formatMoney } from '../../../../src/utils/money';

const TAB_BAR_INSET = 112;

function startOfMonthIso(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function shiftMonth(iso: string, delta: number): string {
  const [y, m] = iso.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return d.toISOString().slice(0, 10);
}

export default function CashRegisterReportScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  const [from, setFrom] = useState(startOfMonthIso());
  const [to, setTo] = useState(todayIso());

  const queryClient = useQueryClient();
  const { data: ledger, isLoading } = useQuery({
    queryKey: ['cashRegisterLedger', selectedCompanyId, from, to],
    queryFn: () => reportApi.cashRegisterLedger(from, to).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  // ── Add movement modal state ────────────────────────────────────
  const [movementModalVisible, setMovementModalVisible] = useState(false);
  const [mKind, setMKind] = useState<'deposit' | 'withdrawal' | 'other'>('deposit');
  const [mDirection, setMDirection] = useState<'in' | 'out'>('out');
  const [mAmount, setMAmount] = useState('');
  const [mDate, setMDate] = useState(todayIso());
  const [mDocNumber, setMDocNumber] = useState('');
  const [mDescription, setMDescription] = useState('');

  const createMovement = useMutation({
    mutationFn: (payload: any) => reportApi.createCashMovement(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashRegisterLedger'] });
      queryClient.invalidateQueries({ queryKey: ['cash-register-balance'] });
      setMovementModalVisible(false);
      showToast.success(t('reports.cashRegister.movementAdded'));
    },
    onError: (err: any) => {
      showToast.error(err?.response?.data?.error ?? t('error.generic'));
    },
  });

  const deleteMovement = useMutation({
    mutationFn: (uuid: string) => reportApi.deleteCashMovement(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashRegisterLedger'] });
      queryClient.invalidateQueries({ queryKey: ['cash-register-balance'] });
      showToast.success(t('reports.cashRegister.movementDeleted'));
    },
    onError: (err: any) => {
      showToast.error(err?.response?.data?.error ?? t('error.generic'));
    },
  });

  function openAddMovement() {
    setMKind('deposit');
    setMDirection('out');
    setMAmount('');
    setMDate(todayIso());
    setMDocNumber('');
    setMDescription('');
    setMovementModalVisible(true);
  }

  function submitMovement() {
    if (!mAmount || Number(mAmount) <= 0) return;
    const payload: any = {
      kind: mKind,
      amount: Number(mAmount).toFixed(2),
      movementDate: mDate,
      description: mDescription || null,
      documentNumber: mDocNumber || null,
    };
    if (mKind === 'other') payload.direction = mDirection;
    createMovement.mutate(payload);
  }

  async function onDeleteEntry(entry: CashRegisterEntry) {
    if (entry.kind !== 'movement') return;
    const ok = await confirm({
      title: t('reports.cashRegister.confirmDelete'),
      destructive: true,
      confirmLabel: t('common.delete'),
    });
    if (ok) deleteMovement.mutate(entry.sourceId);
  }

  if (isLoading) return <LoadingScreen />;

  if (ledger && !ledger.configured) {
    return (
      <View style={[commonStyles.screen, styles.notConfigured]}>
        <Section>
          <View style={styles.notConfiguredBody}>
            <ThemedText variant="title">{t('reports.cashRegister.notConfigured')}</ThemedText>
            <ThemedText variant="secondary">{t('reports.cashRegister.notConfiguredDesc')}</ThemedText>
            <Button
              title={t('reports.cashRegister.goToSettings')}
              onPress={() => router.push('/(tabs)/menu/bank-accounts')}
              style={styles.cta}
            />
          </View>
        </Section>
      </View>
    );
  }

  const totalIn = (ledger?.days ?? []).reduce((s, d) => s + Number(d.totalIn || 0), 0).toFixed(2);
  const totalOut = (ledger?.days ?? []).reduce((s, d) => s + Number(d.totalOut || 0), 0).toFixed(2);
  const periodOpening = ledger?.days?.[0]?.opening ?? '0';
  const periodClosing = ledger?.days?.[ledger.days.length - 1]?.closing ?? '0';
  const canSave = !!mAmount && Number(mAmount) > 0 && !createMovement.isPending;
  const cur = ledger?.currency || undefined;

  return (
    <View style={styles.flex}>
      {Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <IconButton
                variant="header"
                size={36}
                icon="add"
                accessibilityLabel={t('reports.cashRegister.addMovement')}
                onPress={openAddMovement}
              />
            ),
          }}
        />
      ) : null}
      <ScrollView
        style={commonStyles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_INSET }]}
      >
        <View style={[styles.hero, { backgroundColor: colors.surface }]}>
          <View style={styles.periodRow}>
            <IconButton
              icon="chevron-back"
              accessibilityLabel={t('reports.cashRegister.previousMonth')}
              onPress={() => { setFrom(shiftMonth(from, -1)); setTo(shiftMonth(to, -1)); }}
            />
            <ThemedText variant="rowTitle" tabular style={styles.periodText}>
              {formatDate(from)} → {formatDate(to)}
            </ThemedText>
            <IconButton
              icon="chevron-forward"
              accessibilityLabel={t('reports.cashRegister.nextMonth')}
              onPress={() => { setFrom(shiftMonth(from, 1)); setTo(shiftMonth(to, 1)); }}
            />
          </View>
          <ThemedText variant="groupLabel">{t('reports.cashRegister.closingPeriod')}</ThemedText>
          <ThemedText variant="largeTitle" tabular adjustsFontSizeToFit numberOfLines={1}>
            {formatMoney(periodClosing, cur)}
          </ThemedText>
        </View>

        <Section>
          <KeyValueRow tabular label={t('reports.cashRegister.openingPeriod')} value={formatMoney(periodOpening, cur)} />
          <KeyValueRow tabular label={t('reports.cashRegister.periodIn')} value={`+${formatMoney(totalIn, cur)}`} />
          <KeyValueRow tabular label={t('reports.cashRegister.periodOut')} value={`−${formatMoney(totalOut, cur)}`} />
          <KeyValueRow tabular strong label={t('reports.cashRegister.closingPeriod')} value={formatMoney(periodClosing, cur)} />
        </Section>

        {!ledger?.days?.length ? (
          <EmptyState icon="cash-outline" title={t('reports.cashRegister.noEntries')} />
        ) : (
          ledger.days.map((day) => (
            <DayGroup key={day.date} day={day} currency={cur} onDeleteEntry={onDeleteEntry} />
          ))
        )}
      </ScrollView>

      {Platform.OS !== 'ios' ? (
        <Fab onPress={openAddMovement} accessibilityLabel={t('reports.cashRegister.addMovement')} />
      ) : null}

      <Modal visible={movementModalVisible} transparent animationType="slide" onRequestClose={() => setMovementModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav}>
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setMovementModalVisible(false)}
            accessibilityLabel={t('common.cancel')}
          />
          <View style={[styles.modalSheet, { backgroundColor: colors.groupedBackground }]}>
            <View style={styles.sheetHeader}>
              <Button
                title={t('common.cancel')}
                variant="ghost"
                size="sm"
                onPress={() => setMovementModalVisible(false)}
              />
              <ThemedText variant="rowTitle" numberOfLines={1} style={styles.sheetTitle}>
                {t('reports.cashRegister.addMovement')}
              </ThemedText>
              <View style={styles.sheetSide} />
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" style={styles.sheetScroll} contentContainerStyle={styles.sheetBody}>
              <Section title={t('reports.cashRegister.col.type')}>
                <View style={styles.pad}>
                  <SegmentedControl
                    value={mKind}
                    onChange={setMKind}
                    options={[
                      { value: 'deposit', label: t('reports.cashRegister.docType.depunere') },
                      { value: 'withdrawal', label: t('reports.cashRegister.docType.ridicare') },
                      { value: 'other', label: t('reports.cashRegister.docType.altele') },
                    ]}
                  />
                </View>
              </Section>

              {mKind === 'other' ? (
                <Section title={t('reports.cashRegister.direction')}>
                  <View style={styles.pad}>
                    <SegmentedControl
                      value={mDirection}
                      onChange={setMDirection}
                      options={[
                        { value: 'in', label: `+ ${t('reports.cashRegister.col.in')}` },
                        { value: 'out', label: `− ${t('reports.cashRegister.col.out')}` },
                      ]}
                    />
                  </View>
                </Section>
              ) : null}

              <View style={styles.fields}>
                <TextField
                  label={`${t('reports.cashRegister.amount')} (${ledger?.currency ?? ''})`}
                  value={mAmount}
                  onChangeText={setMAmount}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                />
                <TextField
                  label={t('reports.cashRegister.movementDate')}
                  value={mDate}
                  onChangeText={setMDate}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                />
                <TextField
                  label={t('reports.cashRegister.col.docNumber')}
                  value={mDocNumber}
                  onChangeText={setMDocNumber}
                  placeholder={t('reports.cashRegister.docNumberPlaceholder')}
                />
                <TextField
                  label={t('reports.cashRegister.col.description')}
                  value={mDescription}
                  onChangeText={setMDescription}
                  multiline
                />
              </View>
            </ScrollView>

            <View
              style={[
                styles.footer,
                { backgroundColor: colors.surface, borderTopColor: colors.separator, paddingBottom: Math.max(insets.bottom, spacing.smd) },
              ]}
            >
              <Button
                title={t('common.save')}
                onPress={submitMovement}
                disabled={!canSave}
                loading={createMovement.isPending}
                fullWidth
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function DayGroup({ day, currency, onDeleteEntry }: {
  day: CashRegisterDay;
  currency?: string;
  onDeleteEntry: (entry: CashRegisterEntry) => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <Section title={`${formatDate(day.date)} · ${formatMoney(day.closing, currency)}`}>
      {day.entries.length === 0 ? (
        <View style={styles.entry}>
          <ThemedText variant="footnote">{t('reports.cashRegister.noEntries')}</ThemedText>
        </View>
      ) : (
        day.entries.map((entry, idx) => {
          const incoming = Number(entry.in) > 0;
          const isMovement = entry.kind === 'movement';
          return (
            <Pressable
              key={`${entry.kind}-${entry.sourceId}-${idx}`}
              style={({ pressed }) => [styles.entry, pressed && isMovement && { backgroundColor: colors.surfaceVariant }]}
              disabled={!isMovement}
              onLongPress={() => onDeleteEntry(entry)}
            >
              <View style={styles.entryText}>
                <ThemedText variant="rowTitle" numberOfLines={1}>{entry.description}</ThemedText>
                <ThemedText variant="footnote" numberOfLines={1}>
                  {t(`reports.cashRegister.docType.${entry.documentType}`)} · {entry.documentNumber}
                </ThemedText>
              </View>
              <ThemedText variant="rowTitle" tabular color={incoming ? 'success' : 'error'}>
                {incoming ? '+' : '−'}{formatMoney(incoming ? entry.in : entry.out, currency)}
              </ThemedText>
              {isMovement ? (
                <IconButton
                  icon="ellipsis-horizontal"
                  size={36}
                  accessibilityLabel={t('common.moreActions')}
                  onPress={() => showActionSheet({
                    title: entry.description || entry.documentNumber,
                    actions: [{ label: t('common.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDeleteEntry(entry) }],
                  })}
                />
              ) : null}
            </Pressable>
          );
        })
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.sm },
  notConfigured: { padding: spacing.md },
  notConfiguredBody: { padding: spacing.md, gap: spacing.sm },
  cta: { marginTop: spacing.sm },
  hero: { borderRadius: borderRadius.group, padding: spacing.md, gap: spacing.xs },
  periodRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  periodText: { flex: 1, textAlign: 'center' },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.smd,
  },
  entryText: { flex: 1, minWidth: 0 },
  kav: { flex: 1, justifyContent: 'flex-end' },
  modalOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  sheetTitle: { flex: 1, textAlign: 'center' },
  sheetSide: { width: 80 },
  sheetScroll: { flexShrink: 1 },
  sheetBody: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  pad: { padding: spacing.smd },
  fields: { gap: spacing.smd, marginTop: spacing.sm },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.smd,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
