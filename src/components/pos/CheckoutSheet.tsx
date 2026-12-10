import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';

import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius } from '../../theme';
import { formatMoney, sanitizeDecimal } from '../../utils/money';
import { showToast } from '../../utils/feedback';
import { receiptApi } from '../../api/receipts';
import { clientApi } from '../../api/clients';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { KeyValueRow } from '../ui/KeyValueRow';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { PosSheet } from './PosSheet';
import { usePendingSalesStore } from '../../stores/pendingSalesStore';
import type { CartLine, CartTotals } from './types';
import type { CreateReceiptPayload, InvoiceLinePayload } from '../../types';

type PaymentMethod = 'cash' | 'card' | 'meal_ticket' | 'mixed';

export type SaleOutcome =
  | { kind: 'issued'; id: string; number: string; total: number }
  | { kind: 'queued'; id: string; total: number };

interface CheckoutSheetProps {
  visible: boolean;
  onClose: () => void;
  cart: CartLine[];
  totals: CartTotals;
  currency: string;
  companyId?: string;
  documentSeriesId?: string;
  /** Stamped onto the receipt so cash-register reports can attribute the sale. */
  cashRegisterName?: string;
  /** Optional serial / IBAN of the cash account, recorded as fiscal identifier. */
  fiscalNumber?: string;
  onComplete: (outcome: SaleOutcome) => void;
}

function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

function lineToPayload(line: CartLine): InvoiceLinePayload {
  return {
    description: line.description,
    quantity: String(line.quantity),
    unitOfMeasure: line.unitOfMeasure,
    unitPrice: line.unitPrice.toFixed(4),
    vatRate: line.vatRate,
    vatCategoryCode: line.vatCategoryCode,
    discount: line.discount.toFixed(2),
    discountPercent: line.discountPercent.toFixed(2),
    vatIncluded: true,
  };
}

export function CheckoutSheet(props: CheckoutSheetProps) {
  const {
    visible,
    onClose,
    cart,
    totals,
    currency,
    companyId,
    documentSeriesId,
    cashRegisterName,
    fiscalNumber,
    onComplete,
  } = props;
  const { colors } = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [cashSplit, setCashSplit] = useState<string>('');
  const [cardSplit, setCardSplit] = useState<string>('');
  const [ticketSplit, setTicketSplit] = useState<string>('');

  // Optional customer fiscal info (B2B receipts)
  const [customerOpen, setCustomerOpen] = useState(false);
  const [customerCif, setCustomerCif] = useState('');
  const [customerIsVatPayer, setCustomerIsVatPayer] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [anafLooking, setAnafLooking] = useState(false);
  const lastLookedUpCifRef = React.useRef('');

  // Reset on open
  useEffect(() => {
    if (!visible) return;
    setMethod('cash');
    setCashTendered('');
    setCashSplit('');
    setCardSplit('');
    setTicketSplit('');
    setCustomerOpen(false);
    setCustomerCif('');
    setCustomerIsVatPayer(false);
    setCustomerName('');
    setAnafLooking(false);
    lastLookedUpCifRef.current = '';
  }, [visible]);

  function combinedCustomerCif(): string {
    const digits = customerCif.replace(/\s+/g, '').replace(/^RO/i, '');
    if (!digits) return '';
    return customerIsVatPayer ? `RO${digits}` : digits;
  }

  async function lookupCustomerAnaf() {
    const digits = customerCif.replace(/\s+/g, '').replace(/^RO/i, '');
    if (!digits || digits.length < 2 || digits === lastLookedUpCifRef.current) return;
    if (customerName.trim().length > 0) return;
    setAnafLooking(true);
    lastLookedUpCifRef.current = digits;
    try {
      const res = await clientApi.anafLookup(digits);
      const d = res?.data?.data;
      if (d) {
        if (d.name && !customerName) setCustomerName(d.name);
        if (d.cui) setCustomerCif(d.cui);
        if (typeof d.isVatPayer === 'boolean') setCustomerIsVatPayer(d.isVatPayer);
      }
    } catch {
      // Silent — user can fill manually.
    } finally {
      setAnafLooking(false);
    }
  }

  const cashTenderedNum = parseFloat(cashTendered) || 0;
  const change = method === 'cash' ? Math.max(0, cashTenderedNum - totals.total) : 0;
  const cashShort = method === 'cash' && cashTenderedNum > 0 && cashTenderedNum < totals.total;

  const cashSplitNum = parseFloat(cashSplit) || 0;
  const cardSplitNum = parseFloat(cardSplit) || 0;
  const ticketSplitNum = parseFloat(ticketSplit) || 0;
  const splitTotal = cashSplitNum + cardSplitNum + ticketSplitNum;
  const splitMismatch = method === 'mixed' && Math.abs(splitTotal - totals.total) > 0.005;

  const buildPayload = (): CreateReceiptPayload => ({
    documentSeriesId,
    issueDate: toDateString(new Date()),
    currency,
    paymentMethod: method,
    cashPayment:
      method === 'cash'
        ? totals.total.toFixed(2)
        : method === 'mixed'
          ? cashSplitNum.toFixed(2)
          : undefined,
    cardPayment:
      method === 'card'
        ? totals.total.toFixed(2)
        : method === 'mixed'
          ? cardSplitNum.toFixed(2)
          : undefined,
    otherPayment:
      method === 'meal_ticket'
        ? totals.total.toFixed(2)
        : method === 'mixed'
          ? ticketSplitNum.toFixed(2)
          : undefined,
    customerName: customerName.trim() || undefined,
    customerCif: combinedCustomerCif() || undefined,
    cashRegisterName: cashRegisterName?.trim() || undefined,
    fiscalNumber: fiscalNumber?.trim() || undefined,
    // Stable across the online attempt and any subsequent retry from the
    // pending-sales drainer; backend dedups on this so duplicates are impossible.
    idempotencyKey: `pos-${genId()}`,
    lines: cart.map(lineToPayload),
  });

  const createMutation = useMutation({
    mutationFn: async (): Promise<SaleOutcome> => {
      // If a CIF was typed but the name is still empty (user tapped Finalizeaza
      // before the blur-driven ANAF lookup ran), try once now so the receipt
      // carries both pieces of info.
      const digits = customerCif.replace(/\s+/g, '').replace(/^RO/i, '');
      let resolvedName = customerName.trim();
      let resolvedCif = combinedCustomerCif();
      if (digits.length >= 2 && !resolvedName && digits !== lastLookedUpCifRef.current) {
        try {
          const res = await clientApi.anafLookup(digits);
          const d = res?.data?.data;
          if (d?.name) {
            resolvedName = d.name;
            setCustomerName(d.name);
          }
          if (d?.cui) {
            const isVat = typeof d.isVatPayer === 'boolean' ? d.isVatPayer : customerIsVatPayer;
            resolvedCif = isVat ? `RO${d.cui}` : d.cui;
            setCustomerCif(d.cui);
            if (typeof d.isVatPayer === 'boolean') setCustomerIsVatPayer(d.isVatPayer);
          }
        } catch {
          // Silent — submit with whatever the user typed.
        }
        lastLookedUpCifRef.current = digits;
      }

      const payload: CreateReceiptPayload = {
        ...buildPayload(),
        customerName: resolvedName || undefined,
        customerCif: resolvedCif || undefined,
      };

      // Pre-flight network check: if offline, enqueue without calling the API.
      const net = await NetInfo.fetch();
      if (!net.isConnected) {
        if (!companyId) {
          throw new Error('No company selected');
        }
        const localId = genId();
        usePendingSalesStore.getState().enqueue({
          id: localId,
          companyId,
          payload,
          totalDisplay: formatMoney(totals.total, currency),
          itemCount: totals.itemCount,
          createdAt: new Date().toISOString(),
        });
        return { kind: 'queued', id: localId, total: totals.total };
      }

      const created = (await receiptApi.create(payload)).data;
      try {
        const issued = (await receiptApi.issue(created.id)).data;
        return {
          kind: 'issued',
          id: issued.id,
          number: issued.number,
          total: parseFloat(issued.total) || totals.total,
        };
      } catch {
        showToast.warning(t('pos.issueError'));
        return {
          kind: 'issued',
          id: created.id,
          number: created.number,
          total: parseFloat(created.total) || totals.total,
        };
      }
    },
    onSuccess: (outcome) => {
      if (outcome.kind === 'issued') {
        queryClient.invalidateQueries({ queryKey: ['receipts'] });
        queryClient.invalidateQueries({ queryKey: ['document-series'] });
      }
      onComplete(outcome);
    },
    onError: (err: any) => {
      // If the request was sent but the response is unclear (timeout, 5xx), the
      // receipt may or may not have been created. Don't auto-queue — show an
      // ambiguous-error message and let the cashier check the receipts list.
      const isNoResponse = err?.response == null && err?.message;
      const message = err?.response?.data?.error
        ?? err?.response?.data?.detail
        ?? (isNoResponse ? t('pos.pending.ambiguousError') : t('error.generic'));
      showToast.error(message);
    },
  });

  const canComplete = (() => {
    if (createMutation.isPending) return false;
    if (cart.length === 0) return false;
    if (method === 'cash') return !cashShort;
    if (method === 'mixed') return !splitMismatch && cashSplitNum >= 0 && cardSplitNum >= 0 && ticketSplitNum >= 0;
    return true;
  })();

  function fillCashExact() {
    setCashTendered(totals.total.toFixed(2));
  }

  function fillCashRound() {
    const next = Math.ceil(totals.total / 5) * 5;
    setCashTendered(next.toFixed(2));
  }

  const methodOptions: { value: PaymentMethod; label: string }[] = [
    { value: 'cash', label: t('pos.cash') },
    { value: 'card', label: t('pos.card') },
    { value: 'meal_ticket', label: t('pos.mealTicket') },
    { value: 'mixed', label: t('pos.mixed') },
  ];

  const customerTitle = customerOpen
    ? t('pos.customerFiscalHide')
    : (customerCif || customerName ? t('pos.customerFiscalShow') : t('pos.customerFiscalAdd'));

  return (
    <PosSheet visible={visible} onClose={onClose} title={t('pos.checkoutTitle')} keyboard maxHeight="92%">
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Total */}
        <View style={[styles.totalCard, { backgroundColor: colors.primaryTint }]}>
          <ThemedText variant="rowTitle" style={{ color: colors.onPrimaryTint }}>{t('common.total')}</ThemedText>
          <ThemedText variant="largeTitle" tabular style={{ color: colors.onPrimaryTint }}>
            {formatMoney(totals.total, currency)}
          </ThemedText>
        </View>

        {/* Method picker */}
        <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('pos.paymentMethod')}</ThemedText>
        <SegmentedControl<PaymentMethod>
          options={methodOptions}
          value={method}
          onChange={setMethod}
          accessibilityLabel={t('pos.paymentMethod')}
        />

        {/* Cash */}
        {method === 'cash' && (
          <View style={styles.block}>
            <TextField
              label={t('pos.cashTendered')}
              value={cashTendered}
              onChangeText={(v) => setCashTendered(sanitizeDecimal(v))}
              placeholder="0.00"
              keyboardType="decimal-pad"
              autoFocus
            />
            <View style={styles.chipRow}>
              <Chip label={`= ${formatMoney(totals.total, currency)}`} onPress={fillCashExact} />
              <Chip label={`${t('common.next')} 5`} onPress={fillCashRound} />
            </View>

            {cashShort ? (
              <ThemedText variant="footnote" color="error" style={styles.note}>{t('pos.insufficientCash')}</ThemedText>
            ) : (
              <Section style={styles.feedback}>
                <KeyValueRow label={t('pos.change')} value={formatMoney(change, currency)} valueColor="success" tabular strong />
              </Section>
            )}
          </View>
        )}

        {/* Mixed */}
        {method === 'mixed' && (
          <View style={styles.block}>
            <TextField
              label={t('pos.cashAmount')}
              value={cashSplit}
              onChangeText={(v) => setCashSplit(sanitizeDecimal(v))}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <TextField
              style={styles.fieldGap}
              label={t('pos.cardAmount')}
              value={cardSplit}
              onChangeText={(v) => setCardSplit(sanitizeDecimal(v))}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <TextField
              style={styles.fieldGap}
              label={t('pos.ticketAmount')}
              value={ticketSplit}
              onChangeText={(v) => setTicketSplit(sanitizeDecimal(v))}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <Section style={styles.feedback}>
              <KeyValueRow
                label={t('pos.paymentTotal')}
                value={formatMoney(splitTotal, currency)}
                valueColor={splitMismatch ? 'error' : undefined}
                tabular
                strong
              />
            </Section>
            {splitMismatch && (
              <ThemedText variant="footnote" color="error" style={styles.note}>{t('pos.paymentMismatch')}</ThemedText>
            )}
          </View>
        )}

        {method === 'card' && (
          <ThemedText variant="secondary" style={[styles.block, styles.note]}>
            {formatMoney(totals.total, currency)} · {t('pos.card')}
          </ThemedText>
        )}

        {/* Optional fiscal customer (B2B). Collapsed by default, tap to expand. */}
        <Section style={styles.block}>
          <ListRow
            title={customerTitle}
            leading={<Icon name="business-outline" size={20} color={colors.textSecondary} />}
            value={!!combinedCustomerCif() && !customerOpen ? combinedCustomerCif() : undefined}
            trailing={
              <Icon
                name={customerOpen ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textTertiary}
              />
            }
            onPress={() => setCustomerOpen((v) => !v)}
          />
        </Section>

        {customerOpen && (
          <View style={styles.customerBlock}>
            <View style={styles.cifRow}>
              <Chip
                label="RO"
                selected={customerIsVatPayer}
                onPress={() => setCustomerIsVatPayer((v) => !v)}
              />
              <TextField
                style={styles.cifField}
                label={t('receipts.customerCif')}
                value={customerCif}
                onChangeText={setCustomerCif}
                onBlur={lookupCustomerAnaf}
                placeholder="33832001"
                keyboardType="numeric"
              />
              {anafLooking ? <ActivityIndicator size="small" color={colors.primary} /> : null}
            </View>
            <TextField
              style={styles.fieldGap}
              label={t('receipts.customerName')}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder={t('receipts.customerName')}
            />
          </View>
        )}
      </ScrollView>

      {/* Submit */}
      <Button
        title={`${t('pos.completeSale')} · ${formatMoney(totals.total, currency)}`}
        icon="checkmark"
        loading={createMutation.isPending}
        disabled={!canComplete}
        onPress={() => createMutation.mutate()}
        fullWidth
        style={styles.submit}
      />
    </PosSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  totalCard: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
    borderRadius: borderRadius.group,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupLabel: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  block: { marginTop: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.smd },
  feedback: { marginTop: spacing.smd },
  note: { marginTop: spacing.sm, marginHorizontal: spacing.md },
  fieldGap: { marginTop: spacing.smd },
  customerBlock: { marginTop: spacing.smd },
  cifRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  cifField: { flex: 1 },
  submit: { marginTop: spacing.md },
});
