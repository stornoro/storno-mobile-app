import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { recurringInvoiceApi } from '../../../../src/api/recurringInvoices';
import { RelatedCard } from '../../../../src/components/shared/RelatedCard';
import { ActionButton } from '../../../../src/components/ui/ActionButton';
import { Button } from '../../../../src/components/ui/Button';
import { KeyValueRow } from '../../../../src/components/ui/KeyValueRow';
import { Section } from '../../../../src/components/ui/Section';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import {
  DetailHeader,
  DetailScreen,
  LineItemsSection,
  MainActionRow,
  SECTION_GAP,
  type MainAction,
} from '../../../../src/components/shared/DetailBlocks';
import { formatDate } from '../../../../src/utils/date';
import { formatMoney } from '../../../../src/utils/money';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../../../src/hooks/useModules';
import { P } from '../../../../src/utils/permissions';

const DAY_OF_WEEK: Record<number, string> = {
  1: 'Luni', 2: 'Marti', 3: 'Miercuri', 4: 'Joi',
  5: 'Vineri', 6: 'Sambata', 7: 'Duminica',
};

const MONTH_NAMES: Record<number, string> = {
  1: 'Ianuarie', 2: 'Februarie', 3: 'Martie', 4: 'Aprilie',
  5: 'Mai', 6: 'Iunie', 7: 'Iulie', 8: 'August',
  9: 'Septembrie', 10: 'Octombrie', 11: 'Noiembrie', 12: 'Decembrie',
};

export default function RecurringInvoiceDetailScreen() {
  const { colors, commonStyles } = useTheme();
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const { isModuleEnabled } = useModules();

  const { data: ri, isLoading, isRefetching, isError, refetch } = useQuery({
    queryKey: ['recurring-invoice', uuid],
    queryFn: () => recurringInvoiceApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const toggleMutation = useMutation({
    mutationFn: () => recurringInvoiceApi.toggle(uuid!).then((r) => r.data),
    onSuccess: (updated) => {
      queryClient.setQueryData(['recurring-invoice', uuid], updated);
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      showToast.success(updated.isActive ? t('recurringInvoices.activated') : t('recurringInvoices.deactivated'));
    },
    onError: () => showToast.error(t('recurringInvoices.toggleError')),
  });

  const issueNowMutation = useMutation({
    mutationFn: () => recurringInvoiceApi.issueNow(uuid!).then((r) => r.data),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['recurring-invoice', uuid] });
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['proforma-invoices'] });
      const isProforma = (result as { documentType?: string }).documentType === 'proforma';
      const viewPath = isProforma
        ? `/(tabs)/proforma-invoices/${result.invoiceId}`
        : `/(tabs)/invoices/${result.invoiceId}`;
      showToast.success(t('recurringInvoices.issueNow'), t('recurringInvoices.issueNowSuccess', { number: result.invoiceNumber }));
      // The new proforma has no screen when the proforma module is off.
      if (!isProforma || isModuleEnabled(MODULE_KEYS.PROFORMA_INVOICES)) router.push(viewPath as any);
    },
    onError: () => showToast.error(t('recurringInvoices.issueNowError')),
  });

  const onIssueNow = async () => {
    if (await confirm({ title: t('recurringInvoices.issueNow'), message: t('recurringInvoices.issueNowDescription'), confirmLabel: t('recurringInvoices.issueNow'), destructive: false })) {
      issueNowMutation.mutate();
    }
  };

  const deleteMutation = useMutation({
    mutationFn: () => recurringInvoiceApi.delete(uuid!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      showToast.success(t('recurringInvoices.deleteSuccess'));
      router.back();
    },
    onError: () => showToast.error(t('error.generic')),
  });

  const onToggle = async () => {
    const deactivating = !!ri?.isActive;
    const label = t(deactivating ? 'recurringInvoices.deactivate' : 'recurringInvoices.activate');
    if (await confirm({ title: label, message: t(deactivating ? 'recurringInvoices.deactivateConfirm' : 'recurringInvoices.activateConfirm'), confirmLabel: label, destructive: false })) {
      toggleMutation.mutate();
    }
  };

  const onDelete = async () => {
    if (await confirm({ title: t('common.delete'), message: t('recurringInvoices.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) {
      deleteMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <View style={commonStyles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError || !ri) {
    return (
      <View style={commonStyles.center}>
        <ThemedText variant="bodyLarge">{t('error.generic')}</ThemedText>
        <Button title={t('common.retry')} variant="ghost" onPress={() => refetch()} style={{ marginTop: spacing.md }} />
      </View>
    );
  }

  const canManage = can(P.RECURRING_INVOICE_MANAGE);
  const estimated = !!ri.estimatedTotal && ri.estimatedTotal !== ri.total;
  const frequencyLabel = t(`recurringInvoices.frequencies.${ri.frequency}`, { defaultValue: ri.frequency });
  const approx = (flag: unknown) => (flag ? '~' : '');

  const mainActions: MainAction[] = canManage
    ? [
        { title: t('recurringInvoices.issueNow'), icon: 'document-text-outline', onPress: onIssueNow, loading: issueNowMutation.isPending },
        {
          title: t('common.edit'),
          icon: 'create-outline',
          onPress: () => router.push({ pathname: '/(tabs)/invoices/recurring/edit', params: { uuid: uuid! } }),
        },
      ]
    : [];

  return (
    <DetailScreen refreshing={isRefetching} onRefresh={refetch}>
      <DetailHeader
        eyebrow={frequencyLabel}
        title={ri.clientName || ri.reference || t('recurringInvoices.title')}
        amount={ri.estimatedTotal || ri.total}
        amountPrefix={estimated ? '~' : undefined}
        currency={ri.currency}
        pills={[
          ri.isActive
            ? { tone: 'success', label: t('common.active') }
            : { tone: 'neutral', label: t('common.inactive') },
        ]}
        meta={`${t('recurringInvoices.nextIssuanceDate')}: ${formatDate(ri.nextIssuanceDate)}`}
      />

      <MainActionRow actions={mainActions} />

      <Section
        title={t('detail.amounts')}
        footer={estimated ? t('recurringInvoices.estimatedTotalInfo') : undefined}
      >
        <KeyValueRow
          label={t('invoices.subtotal')}
          value={`${approx(ri.estimatedSubtotal)}${formatMoney(ri.estimatedSubtotal || ri.subtotal, ri.currency)}`}
          tabular
        />
        <KeyValueRow
          label={t('common.vat')}
          value={`${approx(ri.estimatedVatTotal)}${formatMoney(ri.estimatedVatTotal || ri.vatTotal, ri.currency)}`}
          tabular
        />
        <KeyValueRow
          label={t('common.total')}
          value={`${approx(estimated)}${formatMoney(ri.estimatedTotal || ri.total, ri.currency)}`}
          tabular
          strong
        />
      </Section>

      <Section title={t('recurringInvoices.schedule')}>
        <KeyValueRow label={t('recurringInvoices.frequency')} value={frequencyLabel} />
        <KeyValueRow
          label={t('recurringInvoices.frequencyDay')}
          value={ri.frequency === 'weekly' ? DAY_OF_WEEK[ri.frequencyDay] || String(ri.frequencyDay) : String(ri.frequencyDay)}
        />
        {ri.frequency === 'yearly' && ri.frequencyMonth ? (
          <KeyValueRow label={t('recurringInvoices.frequencyMonth')} value={MONTH_NAMES[ri.frequencyMonth] || String(ri.frequencyMonth)} />
        ) : null}
        <KeyValueRow label={t('recurringInvoices.nextIssuanceDate')} value={formatDate(ri.nextIssuanceDate)} tabular />
        {ri.stopDate ? <KeyValueRow label={t('recurringInvoices.stopDate')} value={formatDate(ri.stopDate)} tabular /> : null}
        {ri.dueDateType ? (
          <KeyValueRow
            label={t('recurringInvoices.dueDateType')}
            value={
              ri.dueDateType === 'days'
                ? `${ri.dueDateDays} ${t('common.days')}`
                : `${t('recurringInvoices.dueDateFixedDay')}: ${ri.dueDateFixedDay}`
            }
          />
        ) : null}
      </Section>

      {ri.lastIssuedAt ? (
        <Section style={SECTION_GAP}>
          <KeyValueRow label={t('recurringInvoices.lastIssuedAt')} value={formatDate(ri.lastIssuedAt)} tabular />
          {ri.lastInvoiceNumber ? (
            <KeyValueRow label={t('recurringInvoices.lastInvoiceNumber')} value={ri.lastInvoiceNumber} />
          ) : null}
        </Section>
      ) : null}

      <Section title={t('common.details')}>
        <KeyValueRow label={t('common.type')} value={t(`documentType.${ri.documentType}`)} />
        <KeyValueRow label={t('common.currency')} value={ri.currency} />
        {ri.paymentTerms ? <KeyValueRow label={t('invoices.paymentTerms')} value={ri.paymentTerms} /> : null}
      </Section>

      <LineItemsSection
        title={t('invoices.lines')}
        lines={ri.lines.map((l) => ({ ...l, currency: l.referenceCurrency }))}
        currency={ri.currency}
        vatLabel={t('common.vat')}
      />

      {ri.notes ? (
        <Section title={t('common.notes')}>
          <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.smd }}>
            <ThemedText variant="bodyLarge">{ri.notes}</ThemedText>
          </View>
        </Section>
      ) : null}

      <RelatedCard type="recurring_invoice" id={uuid!} exclude={['clients']} />

      {canManage ? (
        <Section title={t('common.actions')}>
          <ActionButton
            icon={ri.isActive ? 'pause' : 'play'}
            label={ri.isActive ? t('recurringInvoices.deactivate') : t('recurringInvoices.activate')}
            onPress={onToggle}
            loading={toggleMutation.isPending}
          />
        </Section>
      ) : null}

      {canManage ? (
        <Section style={SECTION_GAP}>
          <ActionButton
            icon="trash-outline"
            label={t('common.delete')}
            onPress={onDelete}
            loading={deleteMutation.isPending}
            variant="destructive"
          />
        </Section>
      ) : null}
    </DetailScreen>
  );
}
