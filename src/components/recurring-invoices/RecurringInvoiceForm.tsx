import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Switch } from '../ui/Switch';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { decimalInput, sanitizeDecimal } from '../../utils/money';
import { formatDate } from '../../utils/date';
import { invoiceDefaultsApi, type UnitOfMeasureOption } from '../../api/invoiceDefaults';
import { documentSeriesApi } from '../../api/documentSeries';
import { clientApi } from '../../api/clients';
import { ClientFormModal } from '../clients/ClientFormModal';
import ClientPickerModal from '../shared/ClientPickerModal';
import { FormScreen } from '../shared/FormScreen';
import { FormNotice } from '../shared/FormNotice';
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
import { LineItemEditor } from '../invoices/LineItemEditor';
import { LineItemRow, AddLineRow } from '../invoices/LineItemRow';
import { useLineEditor, normalizeRate, type LineItemDraft } from '../invoices/lineItems';
import { useCompanyStore } from '../../stores/companyStore';
import { useModules, MODULE_KEYS } from '../../hooks/useModules';
import type { CreateRecurringInvoicePayload, RecurringInvoice, RecurringInvoiceLinePayload, DocumentSeries } from '../../types';

type LineForm = LineItemDraft & {
  referenceCurrency: string;
  markupPercent: string;
  priceExpression: string;
  productId: string;
};

function newLine(vatRate = '21', vatCategoryCode = 'S', unitOfMeasure = 'buc'): LineForm {
  return {
    key: Math.random().toString(36).slice(2),
    description: '',
    quantity: '1.00',
    unitPrice: '0.00',
    vatRate,
    vatCategoryCode,
    unitOfMeasure,
    discount: '0.00',
    discountPercent: '0.00',
    referenceCurrency: '',
    markupPercent: '',
    priceExpression: '',
    productId: '',
  };
}

const FREQUENCIES = [
  { value: 'once', labelKey: 'recurringInvoices.frequencies.once' },
  { value: 'weekly', labelKey: 'recurringInvoices.frequencies.weekly' },
  { value: 'monthly', labelKey: 'recurringInvoices.frequencies.monthly' },
  { value: 'bimonthly', labelKey: 'recurringInvoices.frequencies.bimonthly' },
  { value: 'quarterly', labelKey: 'recurringInvoices.frequencies.quarterly' },
  { value: 'semi_annually', labelKey: 'recurringInvoices.frequencies.semi_annually' },
  { value: 'yearly', labelKey: 'recurringInvoices.frequencies.yearly' },
];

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

// Fallbacks when backend is unavailable
const FALLBACK_VAT_RATES = [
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
const FALLBACK_CURRENCIES = ['RON', 'EUR', 'USD'];

const CURRENT_MONTH = new Date().getMonth();
const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH_KEY = `reports.months.${CURRENT_MONTH + 1}` as const;
const PREV_MONTH_DATE = new Date(CURRENT_YEAR, CURRENT_MONTH - 1, 1);
const NEXT_MONTH_DATE = new Date(CURRENT_YEAR, CURRENT_MONTH + 1, 1);
const PREV_MONTH_KEY = `reports.months.${PREV_MONTH_DATE.getMonth() + 1}` as const;
const NEXT_MONTH_KEY = `reports.months.${NEXT_MONTH_DATE.getMonth() + 1}` as const;
const TEMPLATE_VARIABLES_STATIC = [
  { token: '[[luna]]', exampleKey: CURRENT_MONTH_KEY },
  { token: '[[luna-1]]', exampleKey: PREV_MONTH_KEY },
  { token: '[[luna+1]]', exampleKey: NEXT_MONTH_KEY },
  { token: '[[an]]', example: String(CURRENT_YEAR) },
  { token: '[[an-1]]', example: String(CURRENT_YEAR - 1) },
  { token: '[[an+1]]', example: String(CURRENT_YEAR + 1) },
  { token: '[[luna_nr]]', example: String(CURRENT_MONTH + 1).padStart(2, '0') },
  { token: '[[luna_nr-1]]', example: String(PREV_MONTH_DATE.getMonth() + 1).padStart(2, '0') },
  { token: '[[luna_nr+1]]', example: String(NEXT_MONTH_DATE.getMonth() + 1).padStart(2, '0') },
  { token: '[[curs]]', exampleKey: 'recurringInvoices.exchangeRateExample' as const },
  { token: '[[suma:1900*curs]]', example: '9.633,00' },
  { token: '[[rata]]', example: '9.633,00' },
  { token: '[[sold]]', example: '28.899,00' },
];

// ── Stepper row for integers ─────────────────────────────────────
function StepperRow({ label, value, onChange, min = 0, max = 99, suffix }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  const { t } = useTranslation();
  const canDec = value > min;
  const canInc = value < max;
  return (
    <View style={widgetStyles.row}>
      <ThemedText variant="bodyLarge" style={widgetStyles.rowLabel} numberOfLines={2}>
        {label}
      </ThemedText>
      <IconButton
        icon="remove"
        size={36}
        variant="filled"
        accessibilityLabel={`${label} -`}
        disabled={!canDec}
        onPress={() => onChange(value - 1)}
      />
      <View style={widgetStyles.value}>
        <ThemedText variant="rowTitle" tabular>
          {value}
        </ThemedText>
        {suffix ? <ThemedText variant="footnote">{suffix}</ThemedText> : null}
      </View>
      <IconButton
        icon="add"
        size={36}
        variant="filled"
        accessibilityLabel={`${label} +`}
        disabled={!canInc}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}

// ── Time picker (HH:MM) ────────────────────────────────────────
function TimeRow({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const parts = value.split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;

  function fmt(h: number, m: number) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  return (
    <View style={widgetStyles.timeBlock}>
      <ThemedText variant="bodyLarge">{label}</ThemedText>
      <View style={widgetStyles.timeRow}>
        <View style={widgetStyles.timeColumn}>
          <IconButton icon="chevron-up" accessibilityLabel={`${label} +`} onPress={() => onChange(fmt(hours < 23 ? hours + 1 : 0, minutes))} />
          <ThemedText variant="title" tabular>{String(hours).padStart(2, '0')}</ThemedText>
          <IconButton icon="chevron-down" accessibilityLabel={`${label} -`} onPress={() => onChange(fmt(hours > 0 ? hours - 1 : 23, minutes))} />
        </View>
        <ThemedText variant="title" color="secondary">:</ThemedText>
        <View style={widgetStyles.timeColumn}>
          <IconButton icon="chevron-up" accessibilityLabel={`${label} +`} onPress={() => onChange(fmt(hours, minutes < 55 ? minutes + 5 : 0))} />
          <ThemedText variant="title" tabular>{String(minutes).padStart(2, '0')}</ThemedText>
          <IconButton icon="chevron-down" accessibilityLabel={`${label} -`} onPress={() => onChange(fmt(hours, minutes >= 5 ? minutes - 5 : 55))} />
        </View>
      </View>
    </View>
  );
}

// ── Month chip picker ───────────────────────────────────────────
function MonthChips({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t } = useTranslation();
  return (
    <View style={widgetStyles.chips}>
      {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
        <Chip
          key={month}
          label={t(`reports.months.${month}`).slice(0, 3)}
          selected={value === month}
          onPress={() => onChange(month)}
        />
      ))}
    </View>
  );
}

/** Template tokens that append to a text field when tapped. */
function TokenChips({ onPick }: { onPick: (token: string) => void }) {
  const { t } = useTranslation();
  return (
    <View style={widgetStyles.chips}>
      {TEMPLATE_VARIABLES_STATIC.map((v) => (
        <Chip
          key={v.token}
          label={`${v.token} → ${('exampleKey' in v) ? t(v.exampleKey as string) : v.example}`}
          onPress={() => onPick(v.token)}
        />
      ))}
    </View>
  );
}

/** Per-line extras shown inside the shared line editor: template tokens, reference currency, markup and price expression. */
function RecurringLineExtras({ draft, patch, currency, hasExchangeRates, foreignCurrencies, exchangeRates }: {
  draft: LineForm;
  patch: (changes: Partial<LineForm>) => void;
  currency: string;
  hasExchangeRates: boolean;
  foreignCurrencies: string[];
  exchangeRates: Record<string, number>;
}) {
  const { t } = useTranslation();
  const [showRef, setShowRef] = useState(false);
  const refOptions = foreignCurrencies
    .filter((c) => exchangeRates[c])
    .map((c) => ({ value: c, label: c, subtitle: `1 ${c} = ${exchangeRates[c].toFixed(4)} RON` }));

  return (
    <>
      <Section title={t('invoices.lineDescription')}>
        <TokenChips onPick={(token) => patch({ description: draft.description + token })} />
      </Section>
      {currency === 'RON' && hasExchangeRates ? (
        <Section title={t('recurringInvoices.lineReferenceCurrency')} footer={t('recurringInvoices.priceExpressionHint')}>
          <ListRow
            title={t('recurringInvoices.lineReferenceCurrency')}
            value={draft.referenceCurrency || t('recurringInvoices.noConversion')}
            chevron
            onPress={() => setShowRef(true)}
          />
          {draft.referenceCurrency ? (
            <TextField
              variant="row"
              label={t('recurringInvoices.markupPercent')}
              value={decimalInput(draft.markupPercent)}
              onChangeText={(v) => patch({ markupPercent: sanitizeDecimal(v) })}
              keyboardType="decimal-pad"
              placeholder="0,00"
            />
          ) : null}
          <TextField
            variant="row"
            label={t('recurringInvoices.priceExpression')}
            value={draft.priceExpression}
            onChangeText={(v) => patch({ priceExpression: v })}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="2000*curs - rata"
          />
        </Section>
      ) : null}
      <PickerSheet
        visible={showRef}
        title={t('recurringInvoices.lineReferenceCurrency')}
        options={refOptions}
        selected={draft.referenceCurrency}
        clearLabel={t('recurringInvoices.noConversion')}
        onClear={() => {
          patch({ referenceCurrency: '', markupPercent: '' });
          setShowRef(false);
        }}
        onSelect={(c) => {
          patch({ referenceCurrency: c });
          setShowRef(false);
        }}
        onClose={() => setShowRef(false)}
      />
    </>
  );
}

const widgetStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  rowLabel: { flex: 1 },
  value: { minWidth: 56, alignItems: 'center' },
  timeBlock: { padding: spacing.md, gap: spacing.xs },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  timeColumn: { alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.smd },
});

interface Props {
  recurringInvoice?: RecurringInvoice;
  onSubmit: (payload: CreateRecurringInvoicePayload) => void;
  isSubmitting: boolean;
}

export default function RecurringInvoiceForm({ recurringInvoice, onSubmit, isSubmitting }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  // Fetch invoice defaults from backend
  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
    staleTime: 5 * 60 * 1000,
  });

  const vatRates = defaults?.vatRates ?? FALLBACK_VAT_RATES;
  const defaultVatRate = vatRates.find((v) => v.default) ?? vatRates[0];
  const currencies = defaults?.currencies ?? FALLBACK_CURRENCIES;
  const unitsOfMeasure = defaults?.unitsOfMeasure ?? FALLBACK_UOMS;
  const exchangeRates = defaults?.exchangeRates ?? {};

  // Document series
  const { data: seriesData } = useQuery({
    queryKey: ['document-series', selectedCompanyId],
    queryFn: () => documentSeriesApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
  });

  const [reference, setReference] = useState(recurringInvoice?.reference ?? '');
  const [documentType, setDocumentType] = useState(recurringInvoice?.documentType ?? 'invoice');
  // Proforma templates are offered only while the proforma module is on, or to keep an existing one.
  const proformaOn = useModules().isModuleEnabled(MODULE_KEYS.PROFORMA_INVOICES);
  const showProformaOption = proformaOn || documentType === 'proforma';
  const [documentSeriesId, setDocumentSeriesId] = useState<string>(recurringInvoice?.documentSeries?.id ?? '');
  const [clientId, setClientId] = useState<string>(recurringInvoice?.client?.id ?? '');
  const [clientName, setClientName] = useState<string>(recurringInvoice?.clientName ?? recurringInvoice?.client?.name ?? '');
  const [manualClient, setManualClient] = useState<boolean>(!!(recurringInvoice && !recurringInvoice.client?.id && (recurringInvoice.receiverCif || recurringInvoice.receiverName)));
  const [receiverCif, setReceiverCif] = useState<string>(recurringInvoice?.receiverCif ?? '');
  const [receiverName, setReceiverName] = useState<string>(recurringInvoice?.receiverName ?? '');
  const [invoiceTypeCode, setInvoiceTypeCode] = useState(recurringInvoice?.invoiceTypeCode ?? 'standard');
  const [frequency, setFrequency] = useState(recurringInvoice?.frequency ?? 'monthly');
  const [frequencyDay, setFrequencyDay] = useState(String(recurringInvoice?.frequencyDay ?? 1));
  const [frequencyMonth, setFrequencyMonth] = useState(String(recurringInvoice?.frequencyMonth ?? 1));
  const [nextIssuanceDate, setNextIssuanceDate] = useState(
    recurringInvoice?.nextIssuanceDate?.split('T')[0] ?? new Date().toISOString().split('T')[0],
  );
  const [stopDate, setStopDate] = useState(recurringInvoice?.stopDate?.split('T')[0] ?? '');
  const [currency, setCurrency] = useState(recurringInvoice?.currency ?? 'RON');
  const [dueDateType, setDueDateType] = useState(recurringInvoice?.dueDateType ?? 'days');
  const [dueDateDays, setDueDateDays] = useState(String(recurringInvoice?.dueDateDays ?? 30));
  const [dueDateFixedDay, setDueDateFixedDay] = useState(String(recurringInvoice?.dueDateFixedDay ?? 15));
  const [notes, setNotes] = useState(recurringInvoice?.notes ?? '');
  const [paymentTerms, setPaymentTerms] = useState(recurringInvoice?.paymentTerms ?? '');

  // Auto-email state
  const [autoEmailEnabled, setAutoEmailEnabled] = useState(recurringInvoice?.autoEmailEnabled ?? false);
  const [autoEmailTime, setAutoEmailTime] = useState(recurringInvoice?.autoEmailTime ?? '09:00');
  const [autoEmailDayOffset, setAutoEmailDayOffset] = useState(String(recurringInvoice?.autoEmailDayOffset ?? 0));

  // Penalty state
  const [penaltyEnabled, setPenaltyEnabled] = useState(recurringInvoice?.penaltyEnabled ?? false);
  const [penaltyPercentPerDay, setPenaltyPercentPerDay] = useState(recurringInvoice?.penaltyPercentPerDay ?? '');
  const [penaltyGraceDays, setPenaltyGraceDays] = useState(String(recurringInvoice?.penaltyGraceDays ?? 0));

  // Running balance state
  const [balance, setBalance] = useState(recurringInvoice?.balance ?? '');
  const [balanceStep, setBalanceStep] = useState(recurringInvoice?.balanceStep ?? '');

  // Auto-adjust nextIssuanceDate when frequency/day/month changes. Not on the first
  // render of an existing record: opening the edit form must show the stored date, and
  // saving without touching the schedule must not move it.
  const scheduleTouched = useRef(false);
  useEffect(() => {
    if (!scheduleTouched.current) {
      scheduleTouched.current = true;
      if (recurringInvoice?.nextIssuanceDate) return;
    }
    const day = parseInt(frequencyDay, 10) || 0;
    const month = parseInt(frequencyMonth, 10) || 1;
    if (day < 1) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let next: Date | null = null;

    if (frequency === 'weekly') {
      const jsDay = day === 7 ? 0 : day; // 1-7 (Mon-Sun) → JS 0-6 (Sun-Sat)
      next = new Date(today);
      const diff = (jsDay - today.getDay() + 7) % 7;
      next.setDate(today.getDate() + (diff === 0 ? 0 : diff));
    } else if (frequency === 'yearly') {
      const m = month - 1; // 0-indexed
      const d = Math.min(day, 28);
      next = new Date(today.getFullYear(), m, d);
      if (next <= today) {
        next = new Date(today.getFullYear() + 1, m, d);
      }
    } else {
      const d = Math.min(day, 28);
      next = new Date(today.getFullYear(), today.getMonth(), d);
      if (next <= today) {
        next.setMonth(next.getMonth() + 1);
      }
    }

    if (next) {
      // Local date parts: toISOString() shifts a local midnight to the previous day.
      setNextIssuanceDate(toDateString(next));
    }
  }, [frequency, frequencyDay, frequencyMonth]);

  // Filter and sort series by document type
  const seriesType = documentType === 'proforma' ? 'proforma' : 'invoice';
  const filteredSeries = useMemo(() => {
    if (!seriesData) return [];
    return seriesData
      .filter((s) => s.active && s.type === seriesType)
      .sort((a, b) => {
        const sourceOrder = (src: string) => src === 'efactura' ? 0 : src === 'default' ? 1 : 2;
        return sourceOrder(a.source) - sourceOrder(b.source);
      });
  }, [seriesData, seriesType]);

  // Auto-select first series when none selected
  const isEditing = !!recurringInvoice;
  useEffect(() => {
    if (filteredSeries.length > 0 && !documentSeriesId) {
      setDocumentSeriesId(filteredSeries[0].id);
    }
  }, [filteredSeries, documentSeriesId]);

  const [lines, setLines] = useState<LineForm[]>(() => {
    if (recurringInvoice?.lines.length) {
      return recurringInvoice.lines.map((l) => ({
        key: l.id,
        description: l.description,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        vatRate: normalizeRate(l.vatRate),
        vatCategoryCode: l.vatCategoryCode,
        unitOfMeasure: l.unitOfMeasure,
        discount: l.discount,
        discountPercent: l.discountPercent,
        referenceCurrency: l.referenceCurrency ?? '',
        markupPercent: l.markupPercent ?? '',
        priceExpression: l.priceExpression ?? '',
        productId: l.productId ?? '',
      }));
    }
    return [newLine()];
  });

  const [showSeriesPicker, setShowSeriesPicker] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showClientCreateModal, setShowClientCreateModal] = useState(false);
  const [clientPrefill, setClientPrefill] = useState<Record<string, any> | null>(null);
  const [showInvoiceTypePicker, setShowInvoiceTypePicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showNextIssuancePicker, setShowNextIssuancePicker] = useState(false);
  const [showStopDatePicker, setShowStopDatePicker] = useState(false);

  function buildNewLine(): LineForm {
    return newLine(defaultVatRate?.rate, defaultVatRate?.categoryCode, defaults?.defaultUnitOfMeasure ?? 'buc');
  }

  const lineEditor = useLineEditor(lines, setLines, buildNewLine);

  function lineNet(line: LineForm): number {
    const qty = parseFloat(line.quantity) || 0;
    const price = parseFloat(line.unitPrice) || 0;
    const disc = parseFloat(line.discount) || 0;
    return qty * price - disc;
  }

  function lineConvertedNet(line: LineForm): number {
    const net = lineNet(line);
    if (line.referenceCurrency && exchangeRates[line.referenceCurrency]) {
      const rate = exchangeRates[line.referenceCurrency];
      const markup = parseFloat(line.markupPercent) || 0;
      return net * rate * (1 + markup / 100);
    }
    return net;
  }

  function lineConvertedVat(line: LineForm): number {
    return lineConvertedNet(line) * ((parseFloat(line.vatRate) || 0) / 100);
  }

  function computedTotals() {
    let subtotal = 0;
    let vat = 0;
    for (const line of lines) {
      subtotal += lineConvertedNet(line);
      vat += lineConvertedVat(line);
    }
    return { subtotal, vat, total: subtotal + vat };
  }

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('ro-RO', { style: 'currency', currency }).format(amount);
  }

  const hasExchangeRates = Object.keys(exchangeRates).length > 0;
  const foreignCurrencies = currencies.filter((c) => c !== 'RON');

  function handleSubmit() {
    const linePayloads: RecurringInvoiceLinePayload[] = lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unitOfMeasure: l.unitOfMeasure,
      unitPrice: l.unitPrice,
      vatRate: l.vatRate,
      vatCategoryCode: l.vatCategoryCode,
      discount: l.discount,
      discountPercent: l.discountPercent,
      referenceCurrency: l.referenceCurrency || null,
      markupPercent: l.markupPercent || null,
      priceRule: l.priceExpression.trim() ? 'expression' : (l.referenceCurrency ? (l.markupPercent ? 'bnr_rate_markup' : 'bnr_rate') : 'fixed'),
      priceExpression: l.priceExpression.trim() || null,
      productId: l.productId || null,
    }));

    const payload: CreateRecurringInvoicePayload = {
      reference: reference || undefined,
      clientId: clientId || undefined,
      documentSeriesId: documentSeriesId || undefined,
      documentType,
      invoiceTypeCode: invoiceTypeCode || null,
      currency,
      frequency,
      frequencyDay: parseInt(frequencyDay, 10) || 1,
      frequencyMonth: frequency === 'yearly' ? parseInt(frequencyMonth, 10) || 1 : undefined,
      nextIssuanceDate,
      stopDate: stopDate || undefined,
      dueDateType: dueDateType || undefined,
      dueDateDays: dueDateType === 'days' ? parseInt(dueDateDays, 10) || undefined : undefined,
      dueDateFixedDay: dueDateType === 'fixed_day' ? parseInt(dueDateFixedDay, 10) || undefined : undefined,
      notes: notes || undefined,
      paymentTerms: paymentTerms || undefined,
      autoEmailEnabled,
      autoEmailTime: autoEmailEnabled ? autoEmailTime || null : null,
      autoEmailDayOffset: autoEmailEnabled ? parseInt(autoEmailDayOffset, 10) || 0 : 0,
      penaltyEnabled,
      penaltyPercentPerDay: penaltyEnabled ? penaltyPercentPerDay || null : null,
      penaltyGraceDays: penaltyEnabled ? parseInt(penaltyGraceDays, 10) || null : null,
      balance: balance.trim() === '' ? null : balance.trim(),
      balanceStep: balanceStep.trim() || null,
      lines: linePayloads,
    };

    onSubmit(payload);
  }

  const totals = computedTotals();
  const selectedSeries = filteredSeries.find((s) => s.id === documentSeriesId);

  const frequencyOptions = FREQUENCIES.map((f) => ({ value: f.value, label: t(f.labelKey) }));
  const unitOptions = unitsOfMeasure.map((u) => ({ value: u.value, label: u.labelKey ? t(u.labelKey) : (u.label ?? u.value) }));
  const typeOptions = INVOICE_TYPE_CODES.map((itc) => ({ value: itc.value, label: t(itc.labelKey) }));
  const seriesOptions = filteredSeries.map((s: DocumentSeries) => ({ value: s.id, label: s.prefix, subtitle: `#${s.currentNumber + 1} · ${s.source}` }));
  const currencyOptions = currencies.map((c) => ({
    value: c,
    label: c,
    subtitle: c === 'RON' ? t('invoices.baseCurrency') : exchangeRates[c] ? `1 ${c} = ${exchangeRates[c].toFixed(4)} RON` : undefined,
  }));
  const noSeries = filteredSeries.length === 0 && seriesData !== undefined;

  function lineTotal(line: LineForm): number {
    const net = lineConvertedNet(line);
    return net + net * ((parseFloat(line.vatRate) || 0) / 100);
  }

  return (
    <>
      <FormScreen
        footer={
          <Button
            title={`${t('common.save')} · ${formatMoney(totals.total)}`}
            icon="checkmark-circle-outline"
            loading={isSubmitting}
            onPress={handleSubmit}
            accessibilityLabel={t('common.save')}
          />
        }
      >
        {/* Template info */}
        <Section title={t('recurringInvoices.templateInfo')}>
          {showProformaOption && (
            <View style={styles.segmentWrap}>
              <SegmentedControl
                accessibilityLabel={t('common.type')}
                value={documentType}
                options={[
                  { value: 'invoice', label: t('documentType.invoice') },
                  { value: 'proforma', label: t('documentType.proforma') },
                ]}
                onChange={(v) => { setDocumentType(v); setDocumentSeriesId(''); }}
              />
            </View>
          )}
          <TextField
            variant="row"
            label={t('recurringInvoices.reference')}
            value={reference}
            onChangeText={setReference}
            placeholder={t('recurringInvoices.referencePlaceholder')}
          />
          <ListRow title={t('common.currency')} value={currency} chevron onPress={() => setShowCurrencyPicker(true)} />
          <ListRow
            title={t('invoiceTypeCodes.title')}
            value={invoiceTypeCode ? t(`invoiceTypeCodes.${invoiceTypeCode}`) : '-'}
            chevron
            onPress={() => setShowInvoiceTypePicker(true)}
          />
          {noSeries ? (
            <View style={styles.noticeWrap}>
              <FormNotice tone="warning" text={t('invoices.noSeries')} />
            </View>
          ) : (
            <ListRow
              title={t('invoices.selectSeries')}
              value={selectedSeries ? `${selectedSeries.prefix} · #${selectedSeries.currentNumber + 1}` : t('invoices.selectSeries')}
              chevron
              onPress={() => setShowSeriesPicker(true)}
            />
          )}
        </Section>

        {/* Client */}
        <Section title={t('invoices.client')}>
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
                leading={<Icon name="search-outline" size={20} color={colors.primaryText} />}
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
                    onPress={() => { setClientId(''); setClientName(''); setManualClient(false); setReceiverCif(''); setReceiverName(''); }}
                  />
                ) : undefined
              }
              onPress={() => setShowClientPicker(true)}
            />
          )}
          {manualClient && !clientId ? (
            <ListRow title={t('invoices.selectClient')} chevron onPress={() => setShowClientPicker(true)} />
          ) : null}
        </Section>

        {/* Schedule */}
        <Section title={t('recurringInvoices.schedule')}>
          <View>
            <ThemedText variant="footnote" style={styles.inlineLabel}>{t('recurringInvoices.frequency')}</ThemedText>
            {FREQUENCIES.length <= 4 ? (
              <View style={styles.segmentWrap}>
                <SegmentedControl value={frequency} options={frequencyOptions} onChange={setFrequency} accessibilityLabel={t('recurringInvoices.frequency')} />
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll} keyboardShouldPersistTaps="handled">
                {frequencyOptions.map((f) => (
                  <Chip key={f.value} label={f.label} selected={frequency === f.value} onPress={() => setFrequency(f.value)} />
                ))}
              </ScrollView>
            )}
          </View>
          <StepperRow
            label={frequency === 'weekly' ? t('recurringInvoices.frequencyDayOfWeek') : t('recurringInvoices.frequencyDay')}
            value={parseInt(frequencyDay, 10) || 1}
            onChange={(v) => setFrequencyDay(String(v))}
            min={1}
            max={frequency === 'weekly' ? 7 : 28}
          />
          {frequency === 'yearly' ? (
            <View>
              <ThemedText variant="footnote" style={styles.inlineLabel}>{t('recurringInvoices.frequencyMonth')}</ThemedText>
              <MonthChips value={parseInt(frequencyMonth, 10) || 1} onChange={(v) => setFrequencyMonth(String(v))} />
            </View>
          ) : null}
          <ListRow
            title={t('recurringInvoices.nextIssuanceDate')}
            value={nextIssuanceDate ? formatDate(nextIssuanceDate) : 'YYYY-MM-DD'}
            chevron
            onPress={() => setShowNextIssuancePicker(true)}
          />
          <ListRow
            title={t('recurringInvoices.stopDate')}
            value={stopDate ? formatDate(stopDate) : t('common.noData')}
            chevron
            onPress={() => setShowStopDatePicker(true)}
          />
        </Section>

        {/* Due date */}
        <Section title={t('recurringInvoices.dueDateConfig')}>
          <View style={styles.segmentWrap}>
            <SegmentedControl
              accessibilityLabel={t('recurringInvoices.dueDateConfig')}
              value={dueDateType}
              options={[
                { value: '', label: t('recurringInvoices.dueDateTypesShort.none') },
                { value: 'days', label: t('recurringInvoices.dueDateTypesShort.days') },
                { value: 'fixed_day', label: t('recurringInvoices.dueDateTypesShort.fixed_day') },
              ]}
              onChange={setDueDateType}
            />
          </View>
          {dueDateType === 'days' ? (
            <StepperRow
              label={t('recurringInvoices.dueDateDays')}
              value={parseInt(dueDateDays, 10) || 0}
              onChange={(v) => setDueDateDays(String(v))}
              min={1}
              max={365}
              suffix={t('common.days')}
            />
          ) : null}
          {dueDateType === 'fixed_day' ? (
            <StepperRow
              label={t('recurringInvoices.dueDateFixedDay')}
              value={parseInt(dueDateFixedDay, 10) || 1}
              onChange={(v) => setDueDateFixedDay(String(v))}
              min={1}
              max={28}
            />
          ) : null}
        </Section>

        {/* Lines */}
        <Section title={t('invoices.lines')}>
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
          <KeyValueRow label={t('invoices.subtotal')} value={formatMoney(totals.subtotal)} tabular />
          <KeyValueRow label={t('common.vat')} value={formatMoney(totals.vat)} tabular />
          <KeyValueRow label={t('common.total')} value={formatMoney(totals.total)} tabular strong />
        </Section>

        {/* Auto-email */}
        <Section title={t('recurringInvoices.autoEmail')}>
          <ListRow
            title={t('recurringInvoices.autoEmailEnabled')}
            leading={<Icon name="mail-outline" size={20} color={colors.primaryText} />}
            trailing={
              <Switch
                value={autoEmailEnabled}
                onValueChange={setAutoEmailEnabled}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={t('recurringInvoices.autoEmailEnabled')}
              />
            }
          />
          {autoEmailEnabled ? (
            <>
              <TimeRow label={t('recurringInvoices.autoEmailTime')} value={autoEmailTime} onChange={setAutoEmailTime} />
              <StepperRow
                label={t('recurringInvoices.autoEmailDayOffset')}
                value={parseInt(autoEmailDayOffset, 10) || 0}
                onChange={(v) => setAutoEmailDayOffset(String(v))}
                min={0}
                max={30}
                suffix={t('recurringInvoices.day', { count: parseInt(autoEmailDayOffset, 10) || 0 })}
              />
            </>
          ) : null}
        </Section>

        {/* Running balance */}
        <Section title={t('recurringInvoices.balanceSection')} footer={`${t('recurringInvoices.balanceHelp')} ${t('recurringInvoices.balanceStepHint')}`}>
          <TextField
            variant="row"
            label={t('recurringInvoices.balance')}
            value={decimalInput(balance)}
            onChangeText={(v) => setBalance(sanitizeDecimal(v))}
            keyboardType="decimal-pad"
            placeholder="0,00"
          />
          <TextField
            variant="row"
            label={t('recurringInvoices.balanceStep')}
            value={balanceStep}
            onChangeText={setBalanceStep}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="1900*curs"
          />
        </Section>

        {/* Penalties */}
        <Section title={t('recurringInvoices.penalties')}>
          <ListRow
            title={t('recurringInvoices.penaltyEnabled')}
            leading={<Icon name="warning-outline" size={20} color={colors.onWarningTint} />}
            trailing={
              <Switch
                value={penaltyEnabled}
                onValueChange={setPenaltyEnabled}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={t('recurringInvoices.penaltyEnabled')}
              />
            }
          />
          {penaltyEnabled ? (
            <>
              <TextField
                variant="row"
                label={t('recurringInvoices.penaltyPercentPerDay')}
                value={decimalInput(penaltyPercentPerDay)}
                onChangeText={(v) => setPenaltyPercentPerDay(sanitizeDecimal(v))}
                keyboardType="decimal-pad"
                placeholder="0,00"
              />
              <StepperRow
                label={t('recurringInvoices.penaltyGraceDays')}
                value={parseInt(penaltyGraceDays, 10) || 0}
                onChange={(v) => setPenaltyGraceDays(String(v))}
                min={0}
                max={90}
                suffix={t('recurringInvoices.day', { count: parseInt(penaltyGraceDays, 10) || 0 })}
              />
            </>
          ) : null}
        </Section>

        {/* Notes */}
        <Section title={t('common.notes')}>
          <TextField variant="row" label={t('invoices.paymentTerms')} value={paymentTerms} onChangeText={setPaymentTerms} />
          <TextField variant="row" label={t('common.notes')} value={notes} onChangeText={setNotes} multiline />
          <TokenChips onPick={(token) => setNotes((prev) => prev + token)} />
        </Section>
      </FormScreen>

      <LineItemEditor<LineForm>
        line={lineEditor.editingLine}
        position={lineEditor.editingIndex + 1}
        currency={currency}
        vatRates={vatRates}
        units={unitOptions}
        showDiscount
        canDelete={lines.length > 1}
        totalOf={lineTotal}
        priceLabelSuffix={(l) => l.referenceCurrency || undefined}
        renderExtra={(draft, patch) => (
          <RecurringLineExtras
            draft={draft}
            patch={patch}
            currency={currency}
            hasExchangeRates={hasExchangeRates}
            foreignCurrencies={foreignCurrencies}
            exchangeRates={exchangeRates}
          />
        )}
        onSave={lineEditor.save}
        onCancel={lineEditor.cancel}
        onDelete={lineEditor.remove}
      />

      <PickerSheet
        visible={showInvoiceTypePicker}
        title={t('invoiceTypeCodes.title')}
        options={typeOptions}
        selected={invoiceTypeCode}
        onClose={() => setShowInvoiceTypePicker(false)}
        onSelect={(v) => { setInvoiceTypeCode(v); setShowInvoiceTypePicker(false); }}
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
        visible={showSeriesPicker}
        title={t('invoices.selectSeries')}
        options={seriesOptions}
        selected={documentSeriesId}
        emptyLabel={t('invoices.noSeries')}
        onClose={() => setShowSeriesPicker(false)}
        onSelect={(id) => { setDocumentSeriesId(id); setShowSeriesPicker(false); }}
      />

      {/* Date pickers */}
      {showNextIssuancePicker && (
        <DatePickerModal
          title={t('recurringInvoices.nextIssuanceDate')}
          value={nextIssuanceDate ? new Date(nextIssuanceDate + 'T00:00:00') : new Date()}
          onConfirm={(d) => { setNextIssuanceDate(toDateString(d)); setShowNextIssuancePicker(false); }}
          onCancel={() => setShowNextIssuancePicker(false)}
        />
      )}
      {showStopDatePicker && (
        <DatePickerModal
          title={t('recurringInvoices.stopDate')}
          value={stopDate ? new Date(stopDate + 'T00:00:00') : new Date()}
          onConfirm={(d) => { setStopDate(toDateString(d)); setShowStopDatePicker(false); }}
          onCancel={() => setShowStopDatePicker(false)}
          onClear={() => { setStopDate(''); setShowStopDatePicker(false); }}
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
        onSave={async (payload) => {
          const res = await clientApi.create(payload);
          const created = res.data.client;
          setClientId(created.id);
          setClientName(created.name);
          setShowClientCreateModal(false);
          setClientPrefill(null);
        }}
      />
    </>
  );
}

function toDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

const styles = StyleSheet.create({
  segmentWrap: { padding: spacing.smd },
  noticeWrap: { paddingHorizontal: spacing.smd, paddingBottom: spacing.smd },
  inlineLabel: { paddingHorizontal: spacing.md, paddingTop: spacing.smd },
  chipScroll: { gap: spacing.sm, padding: spacing.smd },
});
