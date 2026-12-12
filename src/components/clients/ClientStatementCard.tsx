import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { clientApi } from '../../api/clients';
import { formatDate } from '../../utils/date';
import { formatMoney } from '../../utils/money';
import { confirm, showToast } from '../../utils/feedback';
import { extractApiError } from '../../utils/translateApiError';
import { usePermissions } from '../../hooks/usePermissions';
import { P } from '../../utils/permissions';
import { spacing } from '../../theme';
import { Icon } from '../ui/Icon';
import { KeyValueRow } from '../ui/KeyValueRow';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { useTheme } from '../../hooks/useTheme';
import type { AgingBand } from '../../types';

const BANDS: AgingBand[] = ['current', 'days1_30', 'days31_60', 'days61_90', 'days91_120', 'days121_180', 'over180'];

interface Props {
  clientId: string;
  clientEmail: string | null;
  /** Opens the client form; with it, a missing address gets a row that leads straight there. */
  onAddEmail?: () => void;
}

/**
 * Situatie facturi: the client's unpaid invoices with aging bands, and a button that e-mails the
 * statement (PDF attached) to the client's address. Filing-grade numbers come from the server.
 */
export function ClientStatementCard({ clientId, clientEmail, onAddEmail }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { can } = usePermissions();
  const [sending, setSending] = useState(false);

  const statement = useQuery({
    queryKey: ['client-statement', clientId],
    queryFn: () => clientApi.statement(clientId).then((r) => r.data),
    enabled: !!clientId,
  });

  const s = statement.data;
  const hasBalance = !!s && Number(s.balance) > 0;
  const email = (clientEmail ?? s?.client.email ?? '').trim();
  const canSend = can(P.INVOICE_SEND) && hasBalance && email.length > 0 && !sending;

  async function handleSend() {
    if (!canSend) return;
    const ok = await confirm({
      title: t('clients.statement.sendConfirmTitle'),
      message: t('clients.statement.sendConfirmMessage', { email }),
      confirmLabel: t('clients.statement.sendEmail'),
    });
    if (!ok) return;
    setSending(true);
    try {
      await clientApi.emailStatement(clientId, { to: email });
      showToast.success(t('clients.statement.sent', { email }));
    } catch (err: any) {
      showToast.error(t('clients.statement.sendError'), extractApiError(err));
    } finally {
      setSending(false);
    }
  }

  const sendRow = can(P.INVOICE_SEND) ? (
    <ListRow
      title={t('clients.statement.sendEmail')}
      leading={sending
        ? <ActivityIndicator size="small" color={colors.primary} />
        : <Icon name="mail-outline" size={20} color={colors.primaryText} />}
      chevron
      disabled={!canSend}
      onPress={handleSend}
      accessibilityLabel={t('clients.statement.sendEmail')}
    />
  ) : null;
  const noEmail = can(P.INVOICE_SEND) && s && hasBalance && !email;

  if (statement.isLoading && !s) {
    return (
      <Section title={t('clients.statement.title')}>
        <View style={{ paddingVertical: spacing.md }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </Section>
    );
  }

  if (statement.isError || !s) {
    return (
      <Section title={t('clients.statement.title')}>
        <ListRow
          title={`${t('clients.statement.loadError')} · ${t('common.retry')}`}
          destructive
          onPress={() => statement.refetch()}
        />
      </Section>
    );
  }

  const hasCredits = Number(s.totals.credits) !== 0;
  const otherCurrencies = Object.entries(s.otherCurrencies ?? {});

  return (
    <>
      <Section
        title={t('clients.statement.title')}
        footer={noEmail && !onAddEmail ? t('clients.statement.noEmail') : undefined}
      >
        <KeyValueRow
          label={t('clients.statement.asOf')}
          value={`${formatDate(s.asOf)} · ${t('clients.statement.unpaidCount', { count: s.totals.count })}`}
        />
        <KeyValueRow label={t('clients.statement.balance')} value={formatMoney(s.balance, s.currency)} tabular strong />
        <KeyValueRow
          label={t('clients.statement.overdue')}
          value={formatMoney(s.totals.overdue, s.currency)}
          tabular
          valueColor={Number(s.totals.overdue) > 0 ? 'error' : undefined}
        />
        {hasCredits ? (
          <KeyValueRow
            label={t('clients.statement.credits')}
            value={formatMoney(s.totals.credits, s.currency)}
            tabular
            valueColor="success"
          />
        ) : null}
        {sendRow}
        {noEmail && onAddEmail ? (
          <ListRow
            title={t('clients.statement.addEmail')}
            subtitle={t('clients.statement.noEmailShort')}
            leading={<Icon name="person-add-outline" size={20} color={colors.primaryText} />}
            chevron
            onPress={onAddEmail}
          />
        ) : null}
      </Section>

      <Section title={t('clients.statement.aging')}>
        {BANDS.map((band) => {
          const b = s.aging[band] ?? { amount: '0.00', count: 0 };
          const hot = band !== 'current' && Number(b.amount) > 0;
          return (
            <KeyValueRow
              key={band}
              label={`${t(`clients.statement.bands.${band}`)} (${b.count})`}
              value={formatMoney(b.amount, s.currency)}
              tabular
              valueColor={hot ? 'error' : undefined}
            />
          );
        })}
      </Section>

      <Section
        title={t('clients.statement.unpaidInvoices')}
        footer={otherCurrencies.length
          ? `${t('clients.statement.otherCurrencies')}: ${otherCurrencies.map(([cur, info]) => `${formatMoney(info.outstanding, cur)} (${info.count})`).join(' · ')}`
          : undefined}
      >
        {s.invoices.length === 0 ? (
          <ListRow title={t('clients.statement.noUnpaid')} />
        ) : s.invoices.map((inv) => (
          <ListRow
            key={inv.id}
            title={`#${inv.number ?? '—'}`}
            subtitle={`${t('clients.statement.dueOn')} ${formatDate(inv.dueDate)}${inv.daysOverdue > 0 ? ` · ${t('clients.statement.daysOverdue', { count: inv.daysOverdue })}` : ''}`}
            trailing={(
              <View style={{ alignItems: 'flex-end' }}>
                <ThemedText
                  variant="rowTitle"
                  tabular
                  color={inv.daysOverdue > 0 ? 'error' : Number(inv.outstanding) < 0 ? 'success' : undefined}
                >
                  {formatMoney(inv.outstanding, inv.currency)}
                </ThemedText>
                <ThemedText variant="footnote">{t('clients.statement.outstanding')}</ThemedText>
              </View>
            )}
            chevron
            onPress={() => router.push(`/(tabs)/invoices/${inv.id}` as any)}
          />
        ))}
      </Section>
    </>
  );
}
