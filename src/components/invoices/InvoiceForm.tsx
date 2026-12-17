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
import ClientRecentDocuments from '../shared/ClientRecentDocuments';
import { FormScreen } from '../shared/FormScreen';
import { FormNotice } from '../shared/FormNotice';
import { FormModal } from '../shared/FormModal';
import { PickerSheet } from '../shared/PickerSheet';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { DatePickerModal } from '../ui/DatePickerModal';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { KeyValueRow } from '../ui/KeyValueRow';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { exchangeRateApi } from '../../api/exchangeRates';
import { invoiceDefaultsApi, type VatRateOption, type UnitOfMeasureOption } from '../../api/invoiceDefaults';
import { useCompanyStore } from '../../stores/companyStore';
import { spacing, borderRadius, iconSizes } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { sanitizeDecimal } from '../../utils/money';
import { formatDate } from '../../utils/date';
import { DocumentType } from '../../types/enums';
import { ClientFormModal } from '../clients/ClientFormModal';
import { LineItemEditor } from './LineItemEditor';
import { LineItemRow, AddLineRow } from './LineItemRow';
import { formatAmount, normalizeRate, useLineEditor, type LineItemDraft } from './lineItems';
import type { Invoice, Client, DocumentSeries, CreateInvoicePayload, ValidationResponse } from '../../types';

// --- Types ---

type InvoiceLine = LineItemDraft & { vatIncluded: boolean };

interface InvoiceFormProps {
  invoice?: Invoice;
  onSubmit: (payload: CreateInvoicePayload) => void;
  isSubmitting: boolean;
  refundOfInvoice?: Invoice;
  /** Invoice whose client, currency, lines and notes seed a new invoice. */
  copyOfInvoice?: Invoice;
  initialClient?: { id: string; name: string };
  validationErrors?: ValidationResponse | null;
  onCloseWithErrors?: () => void;
}

// --- Helpers ---

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

function addDays(d: Date, days: number): Date {
  const result = new Date(d);
  result.setDate(result.getDate() + days);
  return result;
}

const INVOICE_TYPE_CODES = [
  { value: 'standard', labelKey: 'invoiceTypeCodes.standard' },
  { value: 'reverse_charge', labelKey: 'invoiceTypeCodes.reverse_charge' },
  { value: 'exempt_with_deduction', labelKey: 'invoiceTypeCodes.exempt_with_deduction' },
  { value: 'services_art_311', labelKey: 'invoiceTypeCodes.services_art_311' },
  { value: 'sales_art_312', labelKey: 'invoiceTypeCodes.sales_art_312' },
  { value: 'non_taxable', labelKey: 'invoiceTypeCodes.non_taxable' },
  { value: 'special_regime_art_314_315', labelKey: 'invoiceTypeCodes.special_regime_art_314_315' },
  { value: 'non_transfer', labelKey: 'invoiceTypeCodes.non_transfer' },
  { value: 'simplified', labelKey: 'invoiceTypeCodes.simplified' },
  { value: 'services_art_278', labelKey: 'invoiceTypeCodes.services_art_278' },
  { value: 'exempt_art_294_ab', labelKey: 'invoiceTypeCodes.exempt_art_294_ab' },
  { value: 'exempt_art_294_cd', labelKey: 'invoiceTypeCodes.exempt_art_294_cd' },
  { value: 'self_billing', labelKey: 'invoiceTypeCodes.self_billing' },
];

// Fallback VAT rates in case backend is unavailable
const FALLBACK_VAT_RATES: VatRateOption[] = [
  { rate: '21', label: 'vat.standard21', categoryCode: 'S', default: true },
  { rate: '9', label: 'vat.reduced9', categoryCode: 'S', default: false },
  { rate: '5', label: 'vat.reduced5', categoryCode: 'S', default: false },
  { rate: '0', label: 'vat.exempt0', categoryCode: 'Z', default: false },
];

// Fallback UOM in case backend is unavailable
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

// --- Main Component ---

export default function InvoiceForm({ invoice, onSubmit, isSubmitting, refundOfInvoice, copyOfInvoice, initialClient, validationErrors, onCloseWithErrors }: InvoiceFormProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const isEditing = !!invoice;
  const seed = invoice ?? copyOfInvoice;

  // Fetch invoice defaults from backend (VAT rates, currencies, exchange rates)
  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
    staleTime: 5 * 60 * 1000, // 5 min — rates don't change intra-day
  });

  const vatRates = defaults?.vatRates ?? FALLBACK_VAT_RATES;
  const defaultVatRate = vatRates.find((v) => v.default) ?? vatRates[0];
  const currencies = defaults?.currencies ?? ['RON', 'EUR', 'USD'];
  const defaultCurrency = defaults?.defaultCurrency ?? 'RON';
  const defaultPaymentTermDays = defaults?.defaultPaymentTermDays ?? 30;
  const defaultUom = defaults?.defaultUnitOfMeasure ?? 'buc';
  const unitsOfMeasure = defaults?.unitsOfMeasure ?? FALLBACK_UOMS;
  const exchangeRates = defaults?.exchangeRates ?? {};

  function newLine(): InvoiceLine {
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
      vatIncluded: false,
    };
  }

  // Form state
  const [documentType, setDocumentType] = useState<string>(invoice?.documentType ?? DocumentType.INVOICE);
  const [invoiceTypeCode, setInvoiceTypeCode] = useState<string>(seed?.invoiceTypeCode ?? 'standard');
  const [documentSeriesId, setDocumentSeriesId] = useState<string>(invoice?.documentSeries?.id ?? '');
  const [parentDocumentId, setParentDocumentId] = useState<string>('');
  const [clientId, setClientId] = useState<string>(seed?.client?.id ?? initialClient?.id ?? '');
  const [clientName, setClientName] = useState<string>(seed?.client?.name ?? initialClient?.name ?? '');
  const [clientEmail, setClientEmail] = useState<string>(seed?.client?.email ?? '');
  const [manualClient, setManualClient] = useState<boolean>(!!(seed && !seed.client?.id && (seed.receiverCif || seed.receiverName)));
  const [receiverCif, setReceiverCif] = useState<string>(seed?.receiverCif ?? '');
  const [receiverName, setReceiverName] = useState<string>(seed?.receiverName ?? '');
  const [issueDate, setIssueDate] = useState<Date>(invoice?.issueDate ? new Date(invoice.issueDate) : new Date());
  const [dueDate, setDueDate] = useState<Date | null>(() => {
    if (invoice?.dueDate) return new Date(invoice.dueDate);
    // Smart default: 30 days from today for new invoices
    if (!invoice) return addDays(new Date(), defaultPaymentTermDays);
    return null;
  });
  const [currency, setCurrency] = useState<string>(seed?.currency ?? defaultCurrency);
  // The rate the backend will store: kept from the saved invoice until its currency or date
  // changes, taken from the original on a refund, otherwise the last BNR rate before the issue date
  const rateSource = refundOfInvoice && !invoice ? refundOfInvoice : invoice;
  const keepsSourceRate = !!rateSource && rateSource.currency === currency
    && (rateSource === refundOfInvoice || rateSource.issueDate?.split('T')[0] === toDateString(issueDate));
  const fixedRate = keepsSourceRate ? Number(rateSource?.exchangeRate) || 0 : 0;
  const rateDate = (keepsSourceRate && rateSource?.issueDate?.split('T')[0]) || toDateString(issueDate);
  const { data: datedRates } = useQuery({
    queryKey: ['exchange-rates', rateDate],
    queryFn: () => exchangeRateApi.list(rateDate).then((r) => r.data),
    enabled: currency !== 'RON' && !fixedRate,
    staleTime: Infinity,
  });
  const invoiceRate = currency === 'RON' ? 0 : fixedRate || datedRates?.rates[currency] || 0;
  const [notes, setNotes] = useState<string>(seed?.notes ?? '');
  const [paymentTerms, setPaymentTerms] = useState<string>(seed?.paymentTerms ?? '');
  const [deliveryLocation, setDeliveryLocation] = useState<string>(invoice?.deliveryLocation ?? '');
  const [projectReference, setProjectReference] = useState<string>(invoice?.projectReference ?? '');
  const [vatIncluded, setVatIncluded] = useState<boolean>(() => seed?.lines?.some(l => l.vatIncluded) ?? false);
  const [lines, setLines] = useState<InvoiceLine[]>(() => {
    if (seed?.lines?.length) {
      return seed.lines.map((l) => ({
        key: copyOfInvoice ? `${l.id}-copy` : l.id,
        description: l.description ?? '',
        quantity: l.quantity ?? '1',
        unitPrice: l.unitPrice ?? '',
        vatRate: normalizeRate(l.vatRate),
        vatCategoryCode: l.vatCategoryCode,
        unitOfMeasure: l.unitOfMeasure || defaultUom,
        discount: l.discount ?? '0',
        discountPercent: l.discountPercent ?? '0',
        vatIncluded: l.vatIncluded ?? false,
      }));
    }
    return [newLine()];
  });

  // Currency conversion state
  const [showCurrencyConverter, setShowCurrencyConverter] = useState(false);
  const [convertFromCurrency, setConvertFromCurrency] = useState('EUR');
  const [convertAmount, setConvertAmount] = useState('');

  const [sendEmailOnIssue, setSendEmailOnIssue] = useState<boolean>(!!invoice?.scheduledEmailAt);

  // UI state
  const [showIssueDatePicker, setShowIssueDatePicker] = useState(false);
  const [showDueDatePicker, setShowDueDatePicker] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showClientCreateModal, setShowClientCreateModal] = useState(false);
  const [clientPrefill, setClientPrefill] = useState<Record<string, any> | null>(null);
  const [showSeriesPicker, setShowSeriesPicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showInvoiceTypePicker, setShowInvoiceTypePicker] = useState(false);
  const [reverseChargeActive, setReverseChargeActive] = useState(false);
  const [ossActive, setOssActive] = useState(false);
  const [ossVatRateInfo, setOssVatRateInfo] = useState<{ rate: string; label: string; categoryCode: string } | null>(null);

  // Sync due date when defaults load (only for new invoices, only once)
  const dueDateInitialized = useRef(!!invoice);
  useEffect(() => {
    if (!dueDateInitialized.current && defaults && !invoice) {
      setDueDate(addDays(issueDate, defaults.defaultPaymentTermDays));
      if (!copyOfInvoice) setCurrency(defaults.defaultCurrency);
      dueDateInitialized.current = true;
    }
  }, [defaults]);

  // Pre-fill from parent invoice for refund
  // Uses standard invoice (code 380) per Romanian e-Factura best practice
  const refundApplied = useRef(false);
  useEffect(() => {
    if (!refundOfInvoice || invoice) return;

    // Apply general fields only once
    if (!refundApplied.current) {
      refundApplied.current = true;
      setParentDocumentId(refundOfInvoice.id);
      setCurrency(refundOfInvoice.currency);
      setNotes(t('invoices.refundNotes', {
        number: refundOfInvoice.number,
        date: refundOfInvoice.issueDate?.split('T')[0] ?? '',
      }));
      setPaymentTerms(refundOfInvoice.paymentTerms ?? '');
      setDeliveryLocation(refundOfInvoice.deliveryLocation ?? '');
      setProjectReference(refundOfInvoice.projectReference ?? '');
      // Refund: negate quantities (minus on quantity, price stays positive)
      setVatIncluded((refundOfInvoice.lines ?? []).some(l => l.vatIncluded));
      if ((refundOfInvoice.lines ?? []).length > 0) {
        setLines((refundOfInvoice.lines ?? []).map((l) => {
          const qty = parseFloat(l.quantity) || 0;
          return {
            key: Date.now().toString() + Math.random().toString(36).slice(2),
            description: l.description,
            quantity: String(-Math.abs(qty)),
            unitPrice: l.unitPrice,
            vatRate: normalizeRate(l.vatRate),
            vatCategoryCode: l.vatCategoryCode,
            unitOfMeasure: l.unitOfMeasure,
            discount: l.discount,
            discountPercent: l.discountPercent,
            vatIncluded: l.vatIncluded ?? false,
          };
        }));
      }
    }

    // Always set client when available (handles stale cache → fresh data from API)
    if (refundOfInvoice.client?.id) {
      setClientId(refundOfInvoice.client.id);
      setClientName(refundOfInvoice.client.name ?? '');
    }
  }, [refundOfInvoice]);

  // Update due date when issue date changes (maintain the same interval)
  function handleIssueDateChange(newDate: Date) {
    if (dueDate && !isEditing) {
      const daysDiff = Math.round((dueDate.getTime() - issueDate.getTime()) / (1000 * 60 * 60 * 24));
      setDueDate(addDays(newDate, daysDiff > 0 ? daysDiff : defaultPaymentTermDays));
    }
    setIssueDate(newDate);
  }

  // Data queries
  const { data: seriesData } = useQuery({
    queryKey: ['document-series', selectedCompanyId],
    queryFn: () => documentSeriesApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
  });

  // Filter and sort series
  const filteredSeries = useMemo(() => {
    if (!seriesData) return [];
    return seriesData
      .filter((s) => s.active && s.type === documentType)
      .sort((a, b) => {
        const sourceOrder = (src: string) => src === 'efactura' ? 0 : src === 'default' ? 1 : 2;
        return sourceOrder(a.source) - sourceOrder(b.source);
      });
  }, [seriesData, documentType]);

  // Auto-select first series on create
  useEffect(() => {
    if (!isEditing && filteredSeries.length > 0 && !documentSeriesId) {
      setDocumentSeriesId(filteredSeries[0].id);
    }
  }, [filteredSeries, isEditing, documentSeriesId]);

  // Computed totals
  const totals = useMemo(() => {
    let subtotal = 0;
    let vatTotal = 0;
    for (const line of lines) {
      const qty = parseFloat(line.quantity) || 0;
      const price = parseFloat(line.unitPrice) || 0;
      const vatRate = parseFloat(line.vatRate) || 0;
      const gross = qty * price;
      if (line.vatIncluded) {
        const net = gross / (1 + vatRate / 100);
        subtotal += net;
        vatTotal += gross - net;
      } else {
        subtotal += gross;
        vatTotal += gross * (vatRate / 100);
      }
    }
    return {
      subtotal,
      vatTotal,
      total: subtotal + vatTotal,
    };
  }, [lines]);

  // Currency conversion computed
  const convertedAmount = useMemo(() => {
    const amt = parseFloat(convertAmount);
    if (!amt || amt <= 0 || currency !== 'RON') return null;
    const rate = exchangeRates[convertFromCurrency];
    if (!rate) return null;
    return {
      amount: amt * rate,
      rate,
    };
  }, [convertAmount, convertFromCurrency, currency, exchangeRates]);

  // Line helpers
  function buildNewLine(): InvoiceLine {
    const line = newLine();
    line.vatIncluded = vatIncluded;
    if (reverseChargeActive) {
      line.vatCategoryCode = 'AE';
      line.vatRate = '0';
    } else if (ossActive && ossVatRateInfo) {
      line.vatRate = ossVatRateInfo.rate;
    }
    return line;
  }

  const lineEditor = useLineEditor(lines, setLines, buildNewLine);

  async function checkClientVatRules(client: Client) {
    if (isEditing) return;

    // Reset both flags
    if (reverseChargeActive) {
      setReverseChargeActive(false);
      setLines((prev) => prev.map(l =>
        l.vatCategoryCode === 'AE'
          ? { ...l, vatCategoryCode: defaultVatRate?.categoryCode ?? 'S', vatRate: defaultVatRate?.rate ?? '21' }
          : l
      ));
    }
    if (ossActive) {
      setOssActive(false);
      setOssVatRateInfo(null);
      setLines((prev) => prev.map(l =>
        l.vatCategoryCode === 'S'
          ? { ...l, vatRate: defaultVatRate?.rate ?? '21' }
          : l
      ));
    }

    if (client.country === 'RO') return;

    try {
      const res = await invoiceDefaultsApi.getForClient(client.id);
      if (res.data?.reverseCharge) {
        setReverseChargeActive(true);
        setLines((prev) => prev.map(l =>
          l.vatCategoryCode === 'S'
            ? { ...l, vatCategoryCode: 'AE', vatRate: '0' }
            : l
        ));
      } else if (res.data?.ossApplicable && res.data.ossVatRate) {
        setOssActive(true);
        setOssVatRateInfo(res.data.ossVatRate);
        const ossRate = res.data.ossVatRate.rate;
        setLines((prev) => prev.map(l =>
          l.vatCategoryCode === 'S'
            ? { ...l, vatRate: ossRate }
            : l
        ));
      }
    } catch {
      // Ignore — keep current VAT rates
    }
  }

  // Apply currency conversion to all line prices
  function applyConversion() {
    if (!convertedAmount) return;
    const rate = convertedAmount.rate;
    setLines((prev) => prev.map((l) => {
      const price = parseFloat(l.unitPrice);
      if (!price || price <= 0) return l;
      return { ...l, unitPrice: (price * rate).toFixed(2) };
    }));
    setShowCurrencyConverter(false);
    setConvertAmount('');
  }

  // Submit
  function handleSubmit() {
    const hasDescription = lines.some((l) => l.description.trim());
    if (!hasDescription) {
      showToast.error(t('validation.required'), t('invoices.lineDescription'));
      return;
    }

    const payload: CreateInvoicePayload = {
      documentSeriesId: documentSeriesId || undefined,
      documentType,
      invoiceTypeCode: invoiceTypeCode || null,
      clientId: clientId || undefined,
      receiverName: !clientId && receiverName.trim() ? receiverName.trim() : undefined,
      receiverCif: !clientId && receiverCif.trim() ? receiverCif.trim() : undefined,
      parentDocumentId: parentDocumentId || undefined,
      issueDate: toDateString(issueDate),
      dueDate: dueDate ? toDateString(dueDate) : undefined,
      currency,
      notes: notes.trim() || undefined,
      paymentTerms: paymentTerms.trim() || undefined,
      deliveryLocation: deliveryLocation.trim() || undefined,
      projectReference: projectReference.trim() || undefined,
      scheduledEmailAt: sendEmailOnIssue ? new Date().toISOString() : undefined,
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity || '1',
        unitOfMeasure: l.unitOfMeasure || defaultUom,
        unitPrice: l.unitPrice || '0',
        vatRate: l.vatRate,
        vatCategoryCode: l.vatCategoryCode,
        discount: l.discount || '0',
        discountPercent: l.discountPercent || '0',
        vatIncluded: vatIncluded || undefined,
      })),
    };

    onSubmit(payload);
  }

  const selectedSeries = filteredSeries.find((s) => s.id === documentSeriesId);
  const hasExchangeRates = Object.keys(exchangeRates).length > 0;
  const foreignCurrencies = currencies.filter((c) => c !== 'RON');

  function clearClient() {
    setClientId('');
    setClientName('');
    setClientEmail('');
    setManualClient(false);
    setReceiverCif('');
    setReceiverName('');
    setSendEmailOnIssue(false);
    if (reverseChargeActive) {
      setReverseChargeActive(false);
      setLines((prev) => prev.map((l) => l.vatCategoryCode === 'AE' ? { ...l, vatCategoryCode: defaultVatRate?.categoryCode ?? 'S', vatRate: defaultVatRate?.rate ?? '21' } : l));
    }
    if (ossActive) {
      setOssActive(false);
      setOssVatRateInfo(null);
      setLines((prev) => prev.map((l) => l.vatCategoryCode === 'S' ? { ...l, vatRate: defaultVatRate?.rate ?? '21' } : l));
    }
  }

  function lineTotal(line: InvoiceLine): number {
    const gross = (parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0);
    return line.vatIncluded ? gross : gross * (1 + (parseFloat(line.vatRate) || 0) / 100);
  }

  function toggleVatIncluded(next: boolean) {
    setVatIncluded(next);
    setLines((prev) => prev.map((l) => ({ ...l, vatIncluded: next })));
  }

  const hasValidationErrors = !!validationErrors && !validationErrors.valid;
  const submitLabel = hasValidationErrors ? t('invoices.saveAndRevalidate') : t('common.save');
  const unitOptions = unitsOfMeasure.map((u) => ({ value: u.value, label: u.labelKey ? t(u.labelKey) : (u.label ?? u.value) }));
  const typeOptions = INVOICE_TYPE_CODES.map((itc) => ({ value: itc.value, label: t(itc.labelKey) }));
  const seriesOptions = filteredSeries.map((s) => ({ value: s.id, label: s.prefix, subtitle: `#${s.currentNumber + 1} · ${s.source}` }));
  const currencyOptions = currencies.map((c) => ({
    value: c,
    label: c,
    subtitle: c === 'RON' ? t('invoices.baseCurrency') : exchangeRates[c] ? `1 ${c} = ${exchangeRates[c].toFixed(4)} RON` : undefined,
  }));
  const showSeries = !isEditing || invoice?.status === 'draft';
  const noSeries = filteredSeries.length === 0 && seriesData !== undefined;
  const rateInfo = invoiceRate
    ? `1 ${currency} = ${invoiceRate.toFixed(4)} RON${fixedRate ? '' : ` (BNR ${datedRates?.date ?? ''})`}`
    : undefined;

  return (
    <>
      <FormScreen
        footer={
          <>
            {hasValidationErrors && onCloseWithErrors ? (
              <Button title={t('invoices.closeWithErrors')} variant="ghost" icon="arrow-forward-outline" onPress={onCloseWithErrors} />
            ) : null}
            <Button
              title={`${submitLabel} · ${formatAmount(totals.total)} ${currency}`}
              icon="checkmark-circle-outline"
              loading={isSubmitting}
              onPress={handleSubmit}
              accessibilityLabel={submitLabel}
            />
          </>
        }
      >
        {/* Type and fiscal regime */}
        <Section title={t('common.type')}>
          {isEditing ? (
            <ListRow
              title={t('common.type')}
              value={documentType === DocumentType.CREDIT_NOTE ? t('documentType.credit_note') : t('documentType.invoice')}
            />
          ) : (
            <View style={styles.segmentWrap}>
              <SegmentedControl
                accessibilityLabel={t('common.type')}
                value={documentType}
                options={[
                  { value: DocumentType.INVOICE, label: t('documentType.invoice') },
                  { value: DocumentType.CREDIT_NOTE, label: t('documentType.credit_note') },
                ]}
                onChange={(v) => { setDocumentType(v); setDocumentSeriesId(''); }}
              />
            </View>
          )}
          <ListRow
            title={t('invoiceTypeCodes.title')}
            value={invoiceTypeCode ? t(`invoiceTypeCodes.${invoiceTypeCode}`) : '-'}
            chevron
            onPress={() => setShowInvoiceTypePicker(true)}
          />
        </Section>

        {/* Client and series */}
        <Section title={t('invoices.clientAndSeries')}>
          {manualClient && !clientId ? (
            <>
              <TextField
                variant="row"
                label={t('invoices.receiverCif')}
                value={receiverCif}
                onChangeText={setReceiverCif}
                placeholder={t('invoices.receiverCifPlaceholder')}
                autoCapitalize="characters"
              />
              <TextField
                variant="row"
                label={t('invoices.receiverName')}
                value={receiverName}
                onChangeText={setReceiverName}
                placeholder={t('invoices.receiverNamePlaceholder')}
              />
              <ListRow
                title={t('invoices.searchExistingClient')}
                leading={<Icon name="search-outline" size={iconSizes.md} color={colors.primaryText} />}
                onPress={() => setManualClient(false)}
              />
            </>
          ) : (
            <ListRow
              title={t('invoices.client')}
              value={clientId ? clientName : t('invoices.selectClient')}
              chevron={!clientId}
              trailing={
                clientId ? (
                  <IconButton
                    icon="close-circle"
                    size={36}
                    accessibilityLabel={t('common.clear')}
                    onPress={clearClient}
                  />
                ) : undefined
              }
              onPress={() => setShowClientPicker(true)}
            />
          )}
          {manualClient && !clientId ? (
            <ListRow title={t('invoices.selectClient')} chevron onPress={() => setShowClientPicker(true)} />
          ) : null}
          {showSeries ? (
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
        {reverseChargeActive ? <FormNotice tone="warning" text={t('clients.reverseChargeInfo')} /> : null}
        {ossActive ? <FormNotice tone="info" text={t('clients.ossInfo')} /> : null}

        {/* Dates and currency */}
        <Section title={t('invoices.datesAndCurrency')} footer={rateInfo}>
          <ListRow
            title={t('invoices.issueDate')}
            value={formatDate(toDateString(issueDate))}
            chevron
            onPress={() => setShowIssueDatePicker(true)}
          />
          <ListRow
            title={t('invoices.dueDate')}
            value={dueDate ? formatDate(toDateString(dueDate)) : '—'}
            chevron
            onPress={() => setShowDueDatePicker(true)}
          />
          <ListRow title={t('common.currency')} value={currency} chevron onPress={() => setShowCurrencyPicker(true)} />
          {currency === 'RON' && hasExchangeRates ? (
            <ListRow
              title={t('invoices.convertCurrency')}
              leading={<Icon name="swap-horizontal-outline" size={iconSizes.md} color={colors.primaryText} />}
              chevron
              onPress={() => setShowCurrencyConverter(true)}
            />
          ) : null}
        </Section>

        {/* Lines */}
        <Section title={t('invoices.lines')}>
          <ListRow
            title={t('invoices.vatIncluded')}
            trailing={
              <Switch
                value={vatIncluded}
                onValueChange={toggleVatIncluded}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={t('invoices.vatIncluded')}
              />
            }
          />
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
          <KeyValueRow label={t('common.total')} value={`${formatAmount(totals.total)} ${currency}`} tabular strong />
          {invoiceRate && totals.total > 0 ? (
            <KeyValueRow
              label={t('invoices.ronEquivalent')}
              value={`~ ${formatAmount(totals.total * invoiceRate)} RON`}
              tabular
            />
          ) : null}
        </Section>

        {/* Notes and options */}
        <Section title={t('invoices.optionsSection')}>
          <TextField
            variant="row"
            label={t('invoices.paymentTerms')}
            value={paymentTerms}
            onChangeText={setPaymentTerms}
            placeholder={t('invoices.paymentTerms')}
            multiline
          />
          <TextField
            variant="row"
            label={t('invoices.deliveryLocation')}
            value={deliveryLocation}
            onChangeText={setDeliveryLocation}
            placeholder={t('invoices.deliveryLocation')}
          />
          <TextField
            variant="row"
            label={t('invoices.projectReference')}
            value={projectReference}
            onChangeText={setProjectReference}
            placeholder={t('invoices.projectReference')}
          />
          <TextField
            variant="row"
            label={t('common.notes')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('common.notes')}
            multiline
          />
          {clientId && clientEmail ? (
            <ListRow
              title={t('invoices.sendEmailOnIssue')}
              subtitle={sendEmailOnIssue ? t('invoices.sendEmailOnIssueHint', { email: clientEmail }) : undefined}
              trailing={
                <Switch
                  value={sendEmailOnIssue}
                  onValueChange={setSendEmailOnIssue}
                  trackColor={{ true: colors.primary }}
                  accessibilityLabel={t('invoices.sendEmailOnIssue')}
                />
              }
            />
          ) : null}
        </Section>

        {/* Validation errors */}
        {validationErrors && !validationErrors.valid && validationErrors.errors.length > 0 ? (
          <View style={[styles.validation, { backgroundColor: colors.errorTint }]}>
            <View style={styles.validationHeader}>
              <Icon name="close-circle" size={iconSizes.lg} color={colors.onErrorTint} />
              <ThemedText variant="rowTitle" color="error" style={styles.flex}>
                {t('invoices.validationFailed')}
              </ThemedText>
              <ThemedText variant="footnote" color="error">
                {validationErrors.errors.length} {validationErrors.errors.length === 1 ? t('invoices.validationErrorCount') : t('invoices.validationErrorsCount')}
              </ThemedText>
            </View>
            <ThemedText variant="footnote" color="error">
              {t('invoices.validationSavedWithErrors')}
            </ThemedText>
            {validationErrors.errors.map((err, i) => (
              <View key={i} style={styles.validationRow}>
                <Icon name="close" size={iconSizes.sm} color={colors.onErrorTint} style={styles.validationIcon} />
                <View style={styles.flex}>
                  <ThemedText variant="bodyMedium" color="error">
                    {err.message}
                  </ThemedText>
                  {err.ruleId || err.source ? (
                    <ThemedText variant="footnote" color="error">
                      {err.ruleId ? `[${err.ruleId}]` : ''}{err.ruleId && err.source ? ' · ' : ''}{err.source ?? ''}
                    </ThemedText>
                  ) : null}
                </View>
              </View>
            ))}
            {validationErrors.warnings.map((warn, i) => (
              <View key={`w${i}`} style={styles.validationRow}>
                <Icon name="warning" size={iconSizes.sm} color={colors.onWarningTint} style={styles.validationIcon} />
                <ThemedText variant="bodyMedium" color="warning" style={styles.flex}>
                  {warn}
                </ThemedText>
              </View>
            ))}
          </View>
        ) : null}
      </FormScreen>

      {/* Date pickers */}
      {showIssueDatePicker && (
        <DatePickerModal
          title={t('invoices.issueDate')}
          value={issueDate}
          onConfirm={(d) => { handleIssueDateChange(d); setShowIssueDatePicker(false); }}
          onCancel={() => setShowIssueDatePicker(false)}
        />
      )}
      {showDueDatePicker && (
        <DatePickerModal
          title={t('invoices.dueDate')}
          value={dueDate ?? addDays(issueDate, defaultPaymentTermDays)}
          onConfirm={(d) => { setDueDate(d); setShowDueDatePicker(false); }}
          onCancel={() => setShowDueDatePicker(false)}
          onClear={() => { setDueDate(null); setShowDueDatePicker(false); }}
        />
      )}

      {/* Client picker modal */}
      <ClientPickerModal
        visible={showClientPicker}
        onClose={() => setShowClientPicker(false)}
        onSelect={(c) => { setClientId(c.id); setClientName(c.name); setClientEmail(c.email ?? ''); setShowClientPicker(false); checkClientVatRules(c); }}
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
        onSave={async (payload) => {
          const res = await clientApi.create(payload);
          const created = res.data.client;
          setClientId(created.id);
          setClientName(created.name);
          setClientEmail(created.email ?? '');
          setShowClientCreateModal(false);
          setClientPrefill(null);
        }}
      />

      {/* Line editor */}
      <LineItemEditor
        line={lineEditor.editingLine}
        position={lineEditor.editingIndex + 1}
        currency={currency}
        vatIncluded={vatIncluded}
        vatRates={vatRates}
        units={unitOptions}
        withProductPicker
        canDelete={lines.length > 1}
        totalOf={lineTotal}
        onSave={lineEditor.save}
        onCancel={lineEditor.cancel}
        onDelete={lineEditor.remove}
      />

      {/* Series picker */}
      <PickerSheet
        visible={showSeriesPicker}
        title={t('invoices.selectSeries')}
        options={seriesOptions}
        selected={documentSeriesId}
        emptyLabel={t('invoices.noSeries')}
        onClose={() => setShowSeriesPicker(false)}
        onSelect={(id) => { setDocumentSeriesId(id); setShowSeriesPicker(false); }}
      />

      {/* Currency picker */}
      <PickerSheet
        visible={showCurrencyPicker}
        title={t('common.currency')}
        options={currencyOptions}
        selected={currency}
        onClose={() => setShowCurrencyPicker(false)}
        onSelect={(c) => { setCurrency(c); setShowCurrencyPicker(false); }}
      />

      {/* Invoice type code picker */}
      <PickerSheet
        visible={showInvoiceTypePicker}
        title={t('invoiceTypeCodes.title')}
        options={typeOptions}
        selected={invoiceTypeCode}
        onClose={() => setShowInvoiceTypePicker(false)}
        onSelect={(v) => { setInvoiceTypeCode(v); setShowInvoiceTypePicker(false); }}
      />

      {/* Currency converter */}
      <CurrencyConverterModal
        visible={showCurrencyConverter}
        foreignCurrencies={foreignCurrencies}
        exchangeRates={exchangeRates}
        exchangeRateDate={defaults?.exchangeRateDate ?? null}
        convertFromCurrency={convertFromCurrency}
        convertAmount={convertAmount}
        onChangeFromCurrency={setConvertFromCurrency}
        onChangeAmount={setConvertAmount}
        onApplyToTotal={(ronAmount) => {
          // User entered a foreign amount, calculate per-line RON price
          // If there's exactly 1 line with qty 1, set its price to the RON amount
          if (lines.length === 1 && (parseFloat(lines[0].quantity) || 1) === 1) {
            setLines((prev) => prev.map((l) => ({ ...l, unitPrice: ronAmount.toFixed(2) })));
          }
          setShowCurrencyConverter(false);
          setConvertAmount('');
        }}
        onClose={() => { setShowCurrencyConverter(false); setConvertAmount(''); }}
      />
    </>
  );
}

// --- Sub-components ---

function CurrencyConverterModal({ visible, foreignCurrencies, exchangeRates, exchangeRateDate, convertFromCurrency, convertAmount, onChangeFromCurrency, onChangeAmount, onApplyToTotal, onClose }: {
  visible: boolean;
  foreignCurrencies: string[];
  exchangeRates: Record<string, number>;
  exchangeRateDate: string | null;
  convertFromCurrency: string;
  convertAmount: string;
  onChangeFromCurrency: (c: string) => void;
  onChangeAmount: (a: string) => void;
  onApplyToTotal: (ronAmount: number) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const rate = exchangeRates[convertFromCurrency] ?? 0;
  const amt = parseFloat(convertAmount) || 0;
  const ronAmount = amt * rate;

  return (
    <FormModal
      visible={visible}
      title={t('invoices.convertCurrency')}
      onClose={onClose}
      footer={
        <Button
          title={t('invoices.applyAmount')}
          disabled={amt <= 0}
          onPress={() => { if (amt > 0) onApplyToTotal(ronAmount); }}
        />
      }
    >
      <ThemedText variant="footnote" style={styles.convertIntro}>
        {t('invoices.convertDescription')}
      </ThemedText>

      <Section title={t('invoices.convertFrom')}>
        <View style={styles.chipRow}>
          {foreignCurrencies.filter((c) => exchangeRates[c]).map((c) => (
            <Chip key={c} label={c} selected={convertFromCurrency === c} onPress={() => onChangeFromCurrency(c)} />
          ))}
        </View>
      </Section>

      <Section title={`${t('common.amount')} (${convertFromCurrency})`}>
        <TextField
          variant="row"
          label={t('common.amount')}
          value={convertAmount}
          onChangeText={(v) => onChangeAmount(sanitizeDecimal(v))}
          keyboardType="decimal-pad"
          placeholder={`100.00 ${convertFromCurrency}`}
          autoFocus
        />
      </Section>

      {amt > 0 && rate > 0 ? (
        <Section
          footer={exchangeRateDate ? `${t('invoices.exchangeRateInfo')} ${exchangeRateDate}` : undefined}
        >
          <KeyValueRow
            label={`${formatAmount(amt)} ${convertFromCurrency} × ${rate.toFixed(4)}`}
            value={`${formatAmount(ronAmount)} RON`}
            tabular
            strong
          />
        </Section>
      ) : null}
    </FormModal>
  );
}

// --- Styles ---

const styles = StyleSheet.create({
  flex: { flex: 1 },
  segmentWrap: { padding: spacing.smd },
  noticeWrap: { paddingHorizontal: spacing.smd, paddingBottom: spacing.smd },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.smd },
  convertIntro: { marginTop: spacing.sm },
  validation: {
    marginTop: spacing.mdl,
    padding: spacing.md,
    borderRadius: borderRadius.group,
    gap: spacing.sm,
  },
  validationHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  validationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  validationIcon: { marginTop: 2 },
});
