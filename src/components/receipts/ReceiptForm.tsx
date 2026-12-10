import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Switch } from '../ui/Switch';
import { showToast } from '../../utils/feedback';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { documentSeriesApi } from '../../api/documentSeries';
import { clientApi } from '../../api/clients';
import ClientPickerModal from '../shared/ClientPickerModal';
import { ClientFormModal } from '../clients/ClientFormModal';
import { FormScreen } from '../shared/FormScreen';
import { FormNotice } from '../shared/FormNotice';
import { PickerSheet } from '../shared/PickerSheet';
import { Button } from '../ui/Button';
import { DatePickerModal } from '../ui/DatePickerModal';
import { KeyValueRow } from '../ui/KeyValueRow';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { invoiceDefaultsApi, type VatRateOption, type UnitOfMeasureOption } from '../../api/invoiceDefaults';
import { useCompanyStore } from '../../stores/companyStore';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { decimalInput, sanitizeDecimal } from '../../utils/money';
import { formatDate } from '../../utils/date';
import { LineItemEditor } from '../invoices/LineItemEditor';
import { LineItemRow, AddLineRow } from '../invoices/LineItemRow';
import { formatAmount, newLineKey, normalizeRate, useLineEditor, type LineItemDraft } from '../invoices/lineItems';
import type { Receipt, CreateReceiptPayload } from '../../types';

type ReceiptFormLine = LineItemDraft;

interface ReceiptFormProps {
  receipt?: Receipt;
  /** Document whose client, currency, lines and notes seed a new document. */
  copyOf?: Receipt;
  initialClient?: { id: string; name: string };
  onSubmit: (payload: CreateReceiptPayload) => void;
  isSubmitting: boolean;
}

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

const FALLBACK_VAT_RATES: VatRateOption[] = [
  { rate: '21', label: 'vat.standard21', categoryCode: 'S', default: true },
  { rate: '9', label: 'vat.reduced9', categoryCode: 'S', default: false },
  { rate: '5', label: 'vat.reduced5', categoryCode: 'S', default: false },
  { rate: '0', label: 'vat.exempt0', categoryCode: 'Z', default: false },
];

const FALLBACK_UOMS: UnitOfMeasureOption[] = [
  { value: 'buc', labelKey: 'units.buc', code: 'H87' },
  { value: 'kg', labelKey: 'units.kg', code: 'KGM' },
  { value: 'l', labelKey: 'units.l', code: 'LTR' },
  { value: 'm', labelKey: 'units.m', code: 'MTR' },
  { value: 'ora', labelKey: 'units.ora', code: 'HUR' },
  { value: 'zi', labelKey: 'units.zi', code: 'DAY' },
  { value: 'luna', labelKey: 'units.luna', code: 'MON' },
  { value: 'set', labelKey: 'units.set', code: 'SET' },
  { value: 'pachet', labelKey: 'units.pachet', code: 'XPK' },
  { value: 'cutie', labelKey: 'units.cutie', code: 'XBX' },
  { value: 'pereche', labelKey: 'units.pereche', code: 'PR' },
  { value: 'g', labelKey: 'units.g', code: 'GRM' },
  { value: 't', labelKey: 'units.t', code: 'TNE' },
  { value: 'ml', labelKey: 'units.ml', code: 'MLT' },
  { value: 'cm', labelKey: 'units.cm', code: 'CMT' },
  { value: 'km', labelKey: 'units.km', code: 'KMT' },
  { value: 'mp', labelKey: 'units.mp', code: 'MTK' },
  { value: 'mc', labelKey: 'units.mc', code: 'MTQ' },
  { value: 'min', labelKey: 'units.min', code: 'MIN' },
  { value: 'sapt', labelKey: 'units.sapt', code: 'WEE' },
  { value: 'an', labelKey: 'units.an', code: 'ANN' },
  { value: 'kwh', labelKey: 'units.kwh', code: 'KWH' },
  { value: 'serv', labelKey: 'units.serv', code: 'E48' },
  { value: 'proc', labelKey: 'units.proc', code: 'P1' },
];

const PAYMENT_METHODS = ['cash', 'card', 'mixed', 'other'];

export default function ReceiptForm({ receipt, copyOf, initialClient, onSubmit, isSubmitting }: ReceiptFormProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const isEditing = !!receipt;
  const seed = receipt ?? copyOf;

  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
    staleTime: 5 * 60 * 1000,
  });

  const vatRates = defaults?.vatRates ?? FALLBACK_VAT_RATES;
  const defaultVatRate = vatRates.find((v) => v.default) ?? vatRates[0];
  const currencies = defaults?.currencies ?? ['RON', 'EUR', 'USD'];
  const defaultCurrency = defaults?.defaultCurrency ?? 'RON';
  const defaultUom = defaults?.defaultUnitOfMeasure ?? 'buc';
  const unitsOfMeasure = defaults?.unitsOfMeasure ?? FALLBACK_UOMS;

  function newLine(): ReceiptFormLine {
    return {
      key: Date.now().toString() + Math.random().toString(36).slice(2),
      description: '',
      quantity: '1',
      unitPrice: '',
      vatRate: defaultVatRate?.rate ?? '21',
      vatCategoryCode: defaultVatRate?.categoryCode ?? 'S',
      unitOfMeasure: defaultUom,
      discount: '0',
      discountPercent: '0',
    };
  }

  // Form state
  const [documentSeriesId, setDocumentSeriesId] = useState<string>(receipt?.documentSeries?.id ?? '');
  const [clientId, setClientId] = useState<string>(seed?.client?.id ?? initialClient?.id ?? '');
  const [clientName, setClientName] = useState<string>(seed?.client?.name ?? initialClient?.name ?? '');
  const [issueDate, setIssueDate] = useState<Date>(receipt?.issueDate ? new Date(receipt.issueDate) : new Date());
  const [currency, setCurrency] = useState<string>(seed?.currency ?? defaultCurrency);
  const [notes, setNotes] = useState<string>(seed?.notes ?? '');
  const [paymentMethod, setPaymentMethod] = useState<string>(receipt?.paymentMethod ?? '');
  const [cashPayment, setCashPayment] = useState<string>(receipt?.cashPayment ?? '');
  const [cardPayment, setCardPayment] = useState<string>(receipt?.cardPayment ?? '');
  const [otherPayment, setOtherPayment] = useState<string>(receipt?.otherPayment ?? '');
  const [cashRegisterName, setCashRegisterName] = useState<string>(receipt?.cashRegisterName ?? '');
  const [fiscalNumber, setFiscalNumber] = useState<string>(receipt?.fiscalNumber ?? '');
  const [customerName, setCustomerName] = useState<string>(seed?.customerName ?? '');
  const initialCif = seed?.customerCif ?? '';
  const initialCifMatch = initialCif.match(/^RO(\d+)$/i);
  const [customerCif, setCustomerCif] = useState<string>(initialCifMatch ? initialCifMatch[1] : initialCif);
  const [customerIsVatPayer, setCustomerIsVatPayer] = useState<boolean>(!!initialCifMatch);
  const [anafLooking, setAnafLooking] = useState(false);
  const [anafLookupResult, setAnafLookupResult] = useState<'success' | 'error' | null>(null);
  const lastLookedUpCifRef = React.useRef('');
  const [lines, setLines] = useState<ReceiptFormLine[]>(() => {
    if (seed?.lines?.length) {
      return seed.lines.map((l) => ({
        key: copyOf ? `${l.id ?? newLineKey()}-copy` : (l.id ?? newLineKey()),
        description: l.description ?? '',
        quantity: l.quantity ?? '1',
        unitPrice: l.unitPrice ?? '',
        vatRate: normalizeRate(l.vatRate) || (defaultVatRate?.rate ?? '21'),
        vatCategoryCode: l.vatCategoryCode ?? defaultVatRate?.categoryCode ?? 'S',
        unitOfMeasure: l.unitOfMeasure ?? defaultUom,
        discount: l.discount ?? '0',
        discountPercent: l.discountPercent ?? '0',
      }));
    }
    return [newLine()];
  });

  // UI state
  const [showIssueDatePicker, setShowIssueDatePicker] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showSeriesPicker, setShowSeriesPicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showPaymentMethodPicker, setShowPaymentMethodPicker] = useState(false);

  const defaultsInitialized = useRef(!!receipt);
  useEffect(() => {
    if (!defaultsInitialized.current && defaults && !receipt) {
      if (!copyOf) setCurrency(defaults.defaultCurrency);
      defaultsInitialized.current = true;
    }
  }, [defaults]);

  const { data: seriesData } = useQuery({
    queryKey: ['document-series', selectedCompanyId],
    queryFn: () => documentSeriesApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
  });

  const filteredSeries = useMemo(() => {
    if (!seriesData) return [];
    return seriesData
      .filter((s) => s.active && s.type === 'receipt')
      .sort((a, b) => {
        const sourceOrder = (src: string) => src === 'efactura' ? 0 : src === 'default' ? 1 : 2;
        return sourceOrder(a.source) - sourceOrder(b.source);
      });
  }, [seriesData]);

  useEffect(() => {
    if (!isEditing && filteredSeries.length > 0 && !documentSeriesId) {
      setDocumentSeriesId(filteredSeries[0].id);
    }
  }, [filteredSeries, isEditing, documentSeriesId]);

  const [showClientCreateModal, setShowClientCreateModal] = useState(false);
  const [clientPrefill, setClientPrefill] = useState<Record<string, any> | null>(null);

  const totals = useMemo(() => {
    let subtotal = 0;
    let vatTotal = 0;
    for (const line of lines) {
      const qty = parseFloat(line.quantity) || 0;
      const price = parseFloat(line.unitPrice) || 0;
      const disc = parseFloat(line.discount) || 0;
      const lineNet = qty * price - disc;
      const vat = parseFloat(line.vatRate) || 0;
      const lineVat = lineNet * (vat / 100);
      subtotal += lineNet;
      vatTotal += lineVat;
    }
    return { subtotal, vatTotal, total: subtotal + vatTotal };
  }, [lines]);

  const lineEditor = useLineEditor(lines, setLines, newLine);

  function combinedCustomerCif(): string {
    const digits = customerCif.replace(/\s+/g, '').replace(/^RO/i, '');
    if (!digits) return '';
    return customerIsVatPayer ? `RO${digits}` : digits;
  }

  async function lookupCustomerAnaf() {
    const digits = customerCif.replace(/\s+/g, '').replace(/^RO/i, '');
    if (!digits || digits.length < 2 || digits === lastLookedUpCifRef.current) return;
    if (customerName.trim().length > 0) return;
    // RN: skip if offline. NetInfo is overkill here — clientApi will surface a network error.
    setAnafLooking(true);
    setAnafLookupResult(null);
    lastLookedUpCifRef.current = digits;
    try {
      const res = await clientApi.anafLookup(digits);
      const d = res?.data?.data;
      if (d) {
        if (d.name && !customerName) setCustomerName(d.name);
        if (d.cui) setCustomerCif(d.cui);
        if (typeof d.isVatPayer === 'boolean') setCustomerIsVatPayer(d.isVatPayer);
        setAnafLookupResult('success');
      }
    } catch {
      setAnafLookupResult('error');
    } finally {
      setAnafLooking(false);
    }
  }

  function handleSubmit() {
    const hasDescription = lines.some((l) => l.description.trim());
    if (!hasDescription) {
      showToast.error(t('validation.required'), t('invoices.lineDescription'));
      return;
    }

    const payload: CreateReceiptPayload = {
      documentSeriesId: documentSeriesId || undefined,
      clientId: clientId || undefined,
      issueDate: toDateString(issueDate),
      currency,
      notes: notes.trim() || undefined,
      paymentMethod: paymentMethod || undefined,
      cashPayment: cashPayment.trim() || undefined,
      cardPayment: cardPayment.trim() || undefined,
      otherPayment: otherPayment.trim() || undefined,
      cashRegisterName: cashRegisterName.trim() || undefined,
      fiscalNumber: fiscalNumber.trim() || undefined,
      customerName: customerName.trim() || undefined,
      customerCif: combinedCustomerCif() || undefined,
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity || '1',
        unitOfMeasure: l.unitOfMeasure || defaultUom,
        unitPrice: l.unitPrice || '0',
        vatRate: l.vatRate,
        vatCategoryCode: l.vatCategoryCode,
        discount: l.discount || '0',
        discountPercent: l.discountPercent || '0',
      })),
    };

    onSubmit(payload);
  }

  const selectedSeries = filteredSeries.find((s) => s.id === documentSeriesId);

  function lineTotal(line: ReceiptFormLine): number {
    const net = (parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0) - (parseFloat(line.discount) || 0);
    return net + net * ((parseFloat(line.vatRate) || 0) / 100);
  }

  const unitOptions = unitsOfMeasure.map((u) => ({ value: u.value, label: u.labelKey ? t(u.labelKey) : (u.label ?? u.value) }));
  const seriesOptions = filteredSeries.map((s) => ({ value: s.id, label: s.prefix, subtitle: `${s.type} · #${s.currentNumber + 1}` }));
  const currencyOptions = currencies.map((c) => ({ value: c, label: c }));
  const paymentOptions = PAYMENT_METHODS.map((m) => ({ value: m, label: t(`receipts.paymentMethods.${m}`, { defaultValue: m }) }));
  const noSeries = filteredSeries.length === 0 && seriesData !== undefined;
  const cifHelper = anafLooking
    ? t('common.loading')
    : anafLookupResult === 'success'
      ? t('clients.anafLookupSuccess')
      : undefined;
  const cifError = anafLookupResult === 'error' ? t('clients.anafLookupError') : undefined;

  return (
    <>
      <FormScreen
        footer={
          <Button
            title={`${t('common.save')} · ${formatAmount(totals.total)} ${currency}`}
            icon="checkmark-circle-outline"
            loading={isSubmitting}
            onPress={handleSubmit}
            accessibilityLabel={t('common.save')}
          />
        }
      >
        {/* Client and series */}
        <Section title={t('invoices.clientAndSeries')}>
          <ListRow
            title={t('receipts.client')}
            value={clientName || t('invoices.selectClient')}
            chevron
            onPress={() => setShowClientPicker(true)}
          />
          {!isEditing ? (
            noSeries ? (
              <View style={styles.noticeWrap}>
                <FormNotice tone="warning" text={t('invoices.noSeries')} onPress={() => router.push('/(tabs)/menu/document-series')} />
              </View>
            ) : (
              <ListRow
                title={t('invoices.selectSeries')}
                value={selectedSeries ? selectedSeries.prefix : t('invoices.selectSeries')}
                subtitle={selectedSeries ? `${t('invoices.nextNumber')}: ${selectedSeries.nextNumber}` : undefined}
                chevron
                onPress={() => setShowSeriesPicker(true)}
              />
            )
          ) : null}
        </Section>

        {/* Date and currency */}
        <Section title={t('invoices.datesAndCurrency')}>
          <ListRow
            title={t('receipts.issueDate')}
            value={formatDate(toDateString(issueDate))}
            chevron
            onPress={() => setShowIssueDatePicker(true)}
          />
          <ListRow title={t('receipts.currency')} value={currency} chevron onPress={() => setShowCurrencyPicker(true)} />
        </Section>

        {/* Lines */}
        <Section title={t('receipts.lines')}>
          {lines.map((line) => (
            <LineItemRow
              key={line.key}
              description={line.description}
              quantity={line.quantity}
              unitOfMeasure={line.unitOfMeasure}
              unitPrice={line.unitPrice}
              vatRate={line.vatRate}
              total={lineTotal(line)}
              onPress={() => lineEditor.open(line.key)}
            />
          ))}
          <AddLineRow onPress={lineEditor.add} />
        </Section>

        {/* Totals */}
        <Section title={t('invoices.totalsSection')}>
          <KeyValueRow label={t('common.subtotal')} value={`${formatAmount(totals.subtotal)} ${currency}`} tabular />
          <KeyValueRow label={t('common.vat')} value={`${formatAmount(totals.vatTotal)} ${currency}`} tabular />
          <KeyValueRow label={t('receipts.total')} value={`${formatAmount(totals.total)} ${currency}`} tabular strong />
        </Section>

        {/* Payment info */}
        <Section title={t('receipts.paymentInfo')}>
          <ListRow
            title={t('receipts.paymentMethod')}
            value={paymentMethod ? t(`receipts.paymentMethods.${paymentMethod}`, { defaultValue: paymentMethod }) : t('receipts.selectPaymentMethod')}
            chevron
            onPress={() => setShowPaymentMethodPicker(true)}
          />
          <TextField
            variant="row"
            label={t('receipts.cashPayment')}
            value={decimalInput(cashPayment)}
            onChangeText={(v) => setCashPayment(sanitizeDecimal(v))}
            placeholder="0,00"
            keyboardType="decimal-pad"
          />
          <TextField
            variant="row"
            label={t('receipts.cardPayment')}
            value={decimalInput(cardPayment)}
            onChangeText={(v) => setCardPayment(sanitizeDecimal(v))}
            placeholder="0,00"
            keyboardType="decimal-pad"
          />
          <TextField
            variant="row"
            label={t('receipts.otherPayment')}
            value={decimalInput(otherPayment)}
            onChangeText={(v) => setOtherPayment(sanitizeDecimal(v))}
            placeholder="0,00"
            keyboardType="decimal-pad"
          />
          <TextField
            variant="row"
            label={t('receipts.cashRegisterName')}
            value={cashRegisterName}
            onChangeText={setCashRegisterName}
            placeholder={t('receipts.cashRegisterName')}
          />
          <TextField
            variant="row"
            label={t('receipts.fiscalNumber')}
            value={fiscalNumber}
            onChangeText={setFiscalNumber}
            placeholder={t('receipts.fiscalNumber')}
          />
        </Section>

        {/* Customer */}
        <Section title={t('receipts.customerCif')}>
          <ListRow
            title="RO"
            trailing={
              <Switch
                value={customerIsVatPayer}
                onValueChange={setCustomerIsVatPayer}
                trackColor={{ true: colors.primary }}
                accessibilityLabel="RO"
              />
            }
          />
          <TextField
            variant="row"
            label={t('receipts.customerCif')}
            value={customerCif}
            onChangeText={(v) => { setCustomerCif(v); setAnafLookupResult(null); }}
            onBlur={lookupCustomerAnaf}
            placeholder="33832001"
            keyboardType="numeric"
            helper={cifHelper}
            error={cifError}
          />
          <TextField
            variant="row"
            label={t('receipts.customerName')}
            value={customerName}
            onChangeText={setCustomerName}
            placeholder={t('receipts.customerName')}
          />
        </Section>

        {/* Notes */}
        <Section title={t('common.notes')}>
          <TextField
            variant="row"
            label={t('receipts.notes')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('receipts.notes')}
            multiline
          />
        </Section>
      </FormScreen>

      {showIssueDatePicker && (
        <DatePickerModal
          title={t('receipts.issueDate')}
          value={issueDate}
          onConfirm={(d) => { setIssueDate(d); setShowIssueDatePicker(false); }}
          onCancel={() => setShowIssueDatePicker(false)}
        />
      )}

      <ClientPickerModal
        visible={showClientPicker}
        onClose={() => setShowClientPicker(false)}
        onSelect={(c) => { setClientId(c.id); setClientName(c.name); setShowClientPicker(false); }}
        onPrefillCreate={(prefill) => {
          setClientPrefill(prefill);
          setShowClientCreateModal(true);
        }}
        onCreate={() => {
          setClientPrefill(null);
          setShowClientCreateModal(true);
        }}
      />

      <ClientFormModal
        visible={showClientCreateModal}
        prefill={clientPrefill}
        onClose={() => { setShowClientCreateModal(false); setClientPrefill(null); }}
        onSave={async (payload: Record<string, any>) => {
          const res = await clientApi.create(payload);
          const created = res.data.client;
          setClientId(created.id);
          setClientName(created.name);
          setShowClientCreateModal(false);
          setClientPrefill(null);
        }}
      />

      <LineItemEditor
        line={lineEditor.editingLine}
        position={lineEditor.editingIndex + 1}
        currency={currency}
        vatRates={vatRates}
        units={unitOptions}
        canDelete={lines.length > 1}
        totalOf={lineTotal}
        onSave={lineEditor.save}
        onCancel={lineEditor.cancel}
        onDelete={lineEditor.remove}
      />

      <PickerSheet
        visible={showSeriesPicker}
        title={t('invoices.selectSeries')}
        options={seriesOptions}
        selected={documentSeriesId}
        emptyLabel={t('invoices.noSeries')}
        onClose={() => setShowSeriesPicker(false)}
        onSelect={(id) => { setDocumentSeriesId(id); setShowSeriesPicker(false); }}
      />
      <PickerSheet
        visible={showCurrencyPicker}
        title={t('common.currency')}
        options={currencyOptions}
        selected={currency}
        onClose={() => setShowCurrencyPicker(false)}
        onSelect={(c) => { setCurrency(c); setShowCurrencyPicker(false); }}
      />
      <PickerSheet
        visible={showPaymentMethodPicker}
        title={t('receipts.paymentMethod')}
        options={paymentOptions}
        selected={paymentMethod}
        onClose={() => setShowPaymentMethodPicker(false)}
        onSelect={(m) => { setPaymentMethod(m); setShowPaymentMethodPicker(false); }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  noticeWrap: { paddingHorizontal: spacing.smd, paddingBottom: spacing.smd },
});
