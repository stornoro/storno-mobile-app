import React, { useState, useEffect, useMemo, useRef } from 'react';
import { showToast } from '../../utils/feedback';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { documentSeriesApi } from '../../api/documentSeries';
import { clientApi } from '../../api/clients';
import ClientPickerModal from '../shared/ClientPickerModal';
import ClientRecentDocuments from '../shared/ClientRecentDocuments';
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
import { formatDate } from '../../utils/date';
import { LineItemEditor } from '../invoices/LineItemEditor';
import { LineItemRow, AddLineRow } from '../invoices/LineItemRow';
import { formatAmount, newLineKey, normalizeRate, useLineEditor, type LineItemDraft } from '../invoices/lineItems';
import { StyleSheet, View } from 'react-native';
import type { ProformaInvoice, DocumentSeries, CreateProformaPayload } from '../../types';

type ProformaLine = LineItemDraft;

interface ProformaInvoiceFormProps {
  proforma?: ProformaInvoice;
  /** Document whose client, currency, lines and notes seed a new document. */
  copyOf?: ProformaInvoice;
  initialClient?: { id: string; name: string };
  onSubmit: (payload: CreateProformaPayload) => void;
  isSubmitting: boolean;
}

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

function addDays(d: Date, days: number): Date {
  const result = new Date(d);
  result.setDate(result.getDate() + days);
  return result;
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

export default function ProformaInvoiceForm({ proforma, copyOf, initialClient, onSubmit, isSubmitting }: ProformaInvoiceFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const isEditing = !!proforma;
  const seed = proforma ?? copyOf;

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
  const defaultPaymentTermDays = defaults?.defaultPaymentTermDays ?? 30;
  const defaultUom = defaults?.defaultUnitOfMeasure ?? 'buc';
  const unitsOfMeasure = defaults?.unitsOfMeasure ?? FALLBACK_UOMS;

  function newLine(): ProformaLine {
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
  const [documentSeriesId, setDocumentSeriesId] = useState<string>(proforma?.documentSeries?.id ?? '');
  const [clientId, setClientId] = useState<string>(seed?.client?.id ?? initialClient?.id ?? '');
  const [clientName, setClientName] = useState<string>(seed?.client?.name ?? initialClient?.name ?? '');
  const [issueDate, setIssueDate] = useState<Date>(proforma?.issueDate ? new Date(proforma.issueDate) : new Date());
  const [dueDate, setDueDate] = useState<Date | null>(() => {
    if (proforma?.dueDate) return new Date(proforma.dueDate);
    if (!proforma) return addDays(new Date(), defaultPaymentTermDays);
    return null;
  });
  const [validUntil, setValidUntil] = useState<Date | null>(() => {
    if (proforma?.validUntil) return new Date(proforma.validUntil);
    if (!proforma) return addDays(new Date(), 30);
    return null;
  });
  const [currency, setCurrency] = useState<string>(seed?.currency ?? defaultCurrency);
  const [notes, setNotes] = useState<string>(seed?.notes ?? '');
  const [paymentTerms, setPaymentTerms] = useState<string>(seed?.paymentTerms ?? '');
  const [lines, setLines] = useState<ProformaLine[]>(() => {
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
  const [showDueDatePicker, setShowDueDatePicker] = useState(false);
  const [showValidUntilPicker, setShowValidUntilPicker] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showSeriesPicker, setShowSeriesPicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  // Sync defaults for new proformas
  const defaultsInitialized = useRef(!!proforma);
  useEffect(() => {
    if (!defaultsInitialized.current && defaults && !proforma) {
      setDueDate(addDays(issueDate, defaults.defaultPaymentTermDays));
      if (!copyOf) setCurrency(defaults.defaultCurrency);
      defaultsInitialized.current = true;
    }
  }, [defaults]);

  // Data queries
  const { data: seriesData } = useQuery({
    queryKey: ['document-series', selectedCompanyId],
    queryFn: () => documentSeriesApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
  });

  const filteredSeries = useMemo(() => {
    if (!seriesData) return [];
    return seriesData
      .filter((s) => s.active && s.type === 'proforma')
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

  // Client creation
  const [showClientCreateModal, setShowClientCreateModal] = useState(false);
  const [clientPrefill, setClientPrefill] = useState<Record<string, any> | null>(null);

  // Totals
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

  // Submit
  function handleSubmit() {
    const hasDescription = lines.some((l) => l.description.trim());
    if (!hasDescription) {
      showToast.error(t('validation.required'), t('invoices.lineDescription'));
      return;
    }

    const payload: CreateProformaPayload = {
      documentSeriesId: documentSeriesId || undefined,
      clientId: clientId || undefined,
      issueDate: toDateString(issueDate),
      dueDate: dueDate ? toDateString(dueDate) : undefined,
      validUntil: validUntil ? toDateString(validUntil) : undefined,
      currency,
      notes: notes.trim() || undefined,
      paymentTerms: paymentTerms.trim() || undefined,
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

  function lineTotal(line: ProformaLine): number {
    const net = (parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0) - (parseFloat(line.discount) || 0);
    return net + net * ((parseFloat(line.vatRate) || 0) / 100);
  }

  const unitOptions = unitsOfMeasure.map((u) => ({ value: u.value, label: u.labelKey ? t(u.labelKey) : (u.label ?? u.value) }));
  const seriesOptions = filteredSeries.map((s) => ({ value: s.id, label: s.prefix, subtitle: `${s.type} · #${s.currentNumber + 1}` }));
  const currencyOptions = currencies.map((c) => ({ value: c, label: c }));
  const noSeries = filteredSeries.length === 0 && seriesData !== undefined;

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
            title={t('proformaInvoices.client')}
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
        {clientId ? <ClientRecentDocuments clientId={clientId} /> : null}

        {/* Dates and currency */}
        <Section title={t('invoices.datesAndCurrency')}>
          <ListRow
            title={t('proformaInvoices.issueDate')}
            value={formatDate(toDateString(issueDate))}
            chevron
            onPress={() => setShowIssueDatePicker(true)}
          />
          <ListRow
            title={t('proformaInvoices.dueDate')}
            value={dueDate ? formatDate(toDateString(dueDate)) : '-'}
            chevron
            onPress={() => setShowDueDatePicker(true)}
          />
          <ListRow
            title={t('proformaInvoices.validUntil')}
            value={validUntil ? formatDate(toDateString(validUntil)) : '-'}
            chevron
            onPress={() => setShowValidUntilPicker(true)}
          />
          <ListRow title={t('proformaInvoices.currency')} value={currency} chevron onPress={() => setShowCurrencyPicker(true)} />
        </Section>

        {/* Lines */}
        <Section title={t('proformaInvoices.lines')}>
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
          <KeyValueRow label={t('proformaInvoices.total')} value={`${formatAmount(totals.total)} ${currency}`} tabular strong />
        </Section>

        {/* Notes */}
        <Section title={t('invoices.optionsSection')}>
          <TextField
            variant="row"
            label={t('proformaInvoices.paymentTerms')}
            value={paymentTerms}
            onChangeText={setPaymentTerms}
            placeholder={t('proformaInvoices.paymentTerms')}
          />
          <TextField
            variant="row"
            label={t('proformaInvoices.notes')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('proformaInvoices.notes')}
            multiline
          />
        </Section>
      </FormScreen>

      {/* Date pickers */}
      {showIssueDatePicker && (
        <DatePickerModal
          title={t('proformaInvoices.issueDate')}
          value={issueDate}
          onConfirm={(d) => { setIssueDate(d); setShowIssueDatePicker(false); }}
          onCancel={() => setShowIssueDatePicker(false)}
        />
      )}
      {showDueDatePicker && (
        <DatePickerModal
          title={t('proformaInvoices.dueDate')}
          value={dueDate ?? new Date()}
          onConfirm={(d) => { setDueDate(d); setShowDueDatePicker(false); }}
          onCancel={() => setShowDueDatePicker(false)}
          onClear={() => { setDueDate(null); setShowDueDatePicker(false); }}
        />
      )}
      {showValidUntilPicker && (
        <DatePickerModal
          title={t('proformaInvoices.validUntil')}
          value={validUntil ?? addDays(new Date(), 30)}
          onConfirm={(d) => { setValidUntil(d); setShowValidUntilPicker(false); }}
          onCancel={() => setShowValidUntilPicker(false)}
          onClear={() => { setValidUntil(null); setShowValidUntilPicker(false); }}
        />
      )}

      {/* Client picker modal */}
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

      {/* Client create modal (from registry prefill) */}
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

      {/* Line editor */}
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
    </>
  );
}

const styles = StyleSheet.create({
  noticeWrap: { paddingHorizontal: spacing.smd, paddingBottom: spacing.smd },
});
