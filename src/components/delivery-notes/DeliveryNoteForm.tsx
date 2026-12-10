import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { Icon } from '../ui/Icon';
import { KeyValueRow } from '../ui/KeyValueRow';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { invoiceDefaultsApi, type VatRateOption, type UnitOfMeasureOption } from '../../api/invoiceDefaults';
import { useCompanyStore } from '../../stores/companyStore';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { formatDate } from '../../utils/date';
import { LineItemEditor } from '../invoices/LineItemEditor';
import { LineItemRow, AddLineRow } from '../invoices/LineItemRow';
import { formatAmount, newLineKey, normalizeRate, useLineEditor, type LineItemDraft } from '../invoices/lineItems';
import type { DeliveryNote, CreateDeliveryNotePayload } from '../../types';
import { ETRANSPORT_OPERATION_TYPES, ETRANSPORT_COUNTIES } from '../../constants/etransport';

type DeliveryNoteLine = LineItemDraft;

interface DeliveryNoteFormProps {
  deliveryNote?: DeliveryNote;
  /** Document whose client, currency, lines and notes seed a new document. */
  copyOf?: DeliveryNote;
  initialClient?: { id: string; name: string };
  onSubmit: (payload: CreateDeliveryNotePayload) => void;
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

export default function DeliveryNoteForm({ deliveryNote, copyOf, initialClient, onSubmit, isSubmitting }: DeliveryNoteFormProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const isEditing = !!deliveryNote;
  const seed = deliveryNote ?? copyOf;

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

  function newLine(): DeliveryNoteLine {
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
  const [documentSeriesId, setDocumentSeriesId] = useState<string>(deliveryNote?.documentSeries?.id ?? '');
  const [clientId, setClientId] = useState<string>(seed?.client?.id ?? initialClient?.id ?? '');
  const [clientName, setClientName] = useState<string>(seed?.client?.name ?? initialClient?.name ?? '');
  const [issueDate, setIssueDate] = useState<Date>(deliveryNote?.issueDate ? new Date(deliveryNote.issueDate) : new Date());
  const [dueDate, setDueDate] = useState<Date | null>(() => {
    if (deliveryNote?.dueDate) return new Date(deliveryNote.dueDate);
    return null;
  });
  const [currency, setCurrency] = useState<string>(seed?.currency ?? defaultCurrency);
  const [notes, setNotes] = useState<string>(seed?.notes ?? '');
  const [deputyName, setDeputyName] = useState<string>(deliveryNote?.deputyName ?? '');
  const [deputyIdentityCard, setDeputyIdentityCard] = useState<string>(deliveryNote?.deputyIdentityCard ?? '');
  const [deputyAuto, setDeputyAuto] = useState<string>(deliveryNote?.deputyAuto ?? '');
  const [deliveryLocation, setDeliveryLocation] = useState<string>(seed?.deliveryLocation ?? '');
  const [lines, setLines] = useState<DeliveryNoteLine[]>(() => {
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

  // e-Transport state
  const [etransportOperationType, setEtransportOperationType] = useState<number | null>(
    deliveryNote?.etransportOperationType ?? null
  );
  const [etransportVehicleNumber, setEtransportVehicleNumber] = useState<string>(
    deliveryNote?.etransportVehicleNumber ?? ''
  );
  const [etransportTrailer1, setEtransportTrailer1] = useState<string>(
    deliveryNote?.etransportTrailer1 ?? ''
  );
  const [etransportTrailer2, setEtransportTrailer2] = useState<string>(
    deliveryNote?.etransportTrailer2 ?? ''
  );
  const [etransportTransporterCountry, setEtransportTransporterCountry] = useState<string>(
    deliveryNote?.etransportTransporterCountry ?? ''
  );
  const [etransportTransporterCode, setEtransportTransporterCode] = useState<string>(
    deliveryNote?.etransportTransporterCode ?? ''
  );
  const [etransportTransporterName, setEtransportTransporterName] = useState<string>(
    deliveryNote?.etransportTransporterName ?? ''
  );
  const [etransportTransportDate, setEtransportTransportDate] = useState<Date | null>(
    deliveryNote?.etransportTransportDate ? new Date(deliveryNote.etransportTransportDate) : null
  );
  const [etransportStartCounty, setEtransportStartCounty] = useState<number | null>(
    deliveryNote?.etransportStartCounty ?? null
  );
  const [etransportStartLocality, setEtransportStartLocality] = useState<string>(
    deliveryNote?.etransportStartLocality ?? ''
  );
  const [etransportStartStreet, setEtransportStartStreet] = useState<string>(
    deliveryNote?.etransportStartStreet ?? ''
  );
  const [etransportStartNumber, setEtransportStartNumber] = useState<string>(
    deliveryNote?.etransportStartNumber ?? ''
  );
  const [etransportStartOtherInfo, setEtransportStartOtherInfo] = useState<string>(
    deliveryNote?.etransportStartOtherInfo ?? ''
  );
  const [etransportStartPostalCode, setEtransportStartPostalCode] = useState<string>(
    deliveryNote?.etransportStartPostalCode ?? ''
  );
  const [etransportEndCounty, setEtransportEndCounty] = useState<number | null>(
    deliveryNote?.etransportEndCounty ?? null
  );
  const [etransportEndLocality, setEtransportEndLocality] = useState<string>(
    deliveryNote?.etransportEndLocality ?? ''
  );
  const [etransportEndStreet, setEtransportEndStreet] = useState<string>(
    deliveryNote?.etransportEndStreet ?? ''
  );
  const [etransportEndNumber, setEtransportEndNumber] = useState<string>(
    deliveryNote?.etransportEndNumber ?? ''
  );
  const [etransportEndOtherInfo, setEtransportEndOtherInfo] = useState<string>(
    deliveryNote?.etransportEndOtherInfo ?? ''
  );
  const [etransportEndPostalCode, setEtransportEndPostalCode] = useState<string>(
    deliveryNote?.etransportEndPostalCode ?? ''
  );

  // UI state
  const [showDelegateSection, setShowDelegateSection] = useState<boolean>(
    !!(deliveryNote?.deputyName || deliveryNote?.deputyIdentityCard || deliveryNote?.deputyAuto)
  );
  const [showETransportSection, setShowETransportSection] = useState<boolean>(
    !!deliveryNote?.etransportOperationType
  );
  const [showIssueDatePicker, setShowIssueDatePicker] = useState(false);
  const [showDueDatePicker, setShowDueDatePicker] = useState(false);
  const [showETransportDatePicker, setShowETransportDatePicker] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showSeriesPicker, setShowSeriesPicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showOperationTypePicker, setShowOperationTypePicker] = useState(false);
  const [showStartCountyPicker, setShowStartCountyPicker] = useState(false);
  const [showEndCountyPicker, setShowEndCountyPicker] = useState(false);

  const defaultsInitialized = useRef(!!deliveryNote);
  useEffect(() => {
    if (!defaultsInitialized.current && defaults && !deliveryNote) {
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
      .filter((s) => s.active && s.type === 'delivery_note')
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

  function handleSubmit() {
    const hasDescription = lines.some((l) => l.description.trim());
    if (!hasDescription) {
      showToast.error(t('validation.required'), t('invoices.lineDescription'));
      return;
    }

    const payload: CreateDeliveryNotePayload = {
      documentSeriesId: documentSeriesId || undefined,
      clientId: clientId || undefined,
      issueDate: toDateString(issueDate),
      dueDate: dueDate ? toDateString(dueDate) : undefined,
      currency,
      notes: notes.trim() || undefined,
      deliveryLocation: deliveryLocation.trim() || undefined,
      deputyName: deputyName.trim() || undefined,
      deputyIdentityCard: deputyIdentityCard.trim() || undefined,
      deputyAuto: deputyAuto.trim() || undefined,
      etransportOperationType: etransportOperationType ?? null,
      etransportVehicleNumber: etransportVehicleNumber.trim() || null,
      etransportTrailer1: etransportTrailer1.trim() || null,
      etransportTrailer2: etransportTrailer2.trim() || null,
      etransportTransporterCountry: etransportTransporterCountry.trim() || null,
      etransportTransporterCode: etransportTransporterCode.trim() || null,
      etransportTransporterName: etransportTransporterName.trim() || null,
      etransportTransportDate: etransportTransportDate ? toDateString(etransportTransportDate) : null,
      etransportStartCounty: etransportStartCounty ?? null,
      etransportStartLocality: etransportStartLocality.trim() || null,
      etransportStartStreet: etransportStartStreet.trim() || null,
      etransportStartNumber: etransportStartNumber.trim() || null,
      etransportStartOtherInfo: etransportStartOtherInfo.trim() || null,
      etransportStartPostalCode: etransportStartPostalCode.trim() || null,
      etransportEndCounty: etransportEndCounty ?? null,
      etransportEndLocality: etransportEndLocality.trim() || null,
      etransportEndStreet: etransportEndStreet.trim() || null,
      etransportEndNumber: etransportEndNumber.trim() || null,
      etransportEndOtherInfo: etransportEndOtherInfo.trim() || null,
      etransportEndPostalCode: etransportEndPostalCode.trim() || null,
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

  function lineTotal(line: DeliveryNoteLine): number {
    const net = (parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0) - (parseFloat(line.discount) || 0);
    return net + net * ((parseFloat(line.vatRate) || 0) / 100);
  }

  const unitOptions = unitsOfMeasure.map((u) => ({ value: u.value, label: u.labelKey ? t(u.labelKey) : (u.label ?? u.value) }));
  const seriesOptions = filteredSeries.map((s) => ({ value: s.id, label: s.prefix, subtitle: `${s.type} · #${s.currentNumber + 1}` }));
  const currencyOptions = currencies.map((c) => ({ value: c, label: c }));
  const operationOptions = ETRANSPORT_OPERATION_TYPES.map((o) => ({ value: String(o.value), label: t(o.label) }));
  const countyOptions = ETRANSPORT_COUNTIES.map((c) => ({ value: String(c.value), label: c.label }));
  const noSeries = filteredSeries.length === 0 && seriesData !== undefined;
  const countyLabel = (v: number | null) =>
    v != null ? (ETRANSPORT_COUNTIES.find((c) => c.value === v)?.label ?? String(v)) : t('deliveryNotes.county');

  function toggleRow(title: string, open: boolean, onToggle: () => void) {
    return (
      <ListRow
        title={title}
        trailing={<Icon name={open ? 'chevron-up' : 'chevron-down'} size={iconSizes.md} color={colors.textTertiary} />}
        onPress={onToggle}
        accessibilityLabel={title}
      />
    );
  }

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
            title={t('deliveryNotes.client')}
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
            title={t('deliveryNotes.issueDate')}
            value={formatDate(toDateString(issueDate))}
            chevron
            onPress={() => setShowIssueDatePicker(true)}
          />
          <ListRow
            title={t('deliveryNotes.dueDate')}
            value={dueDate ? formatDate(toDateString(dueDate)) : '-'}
            chevron
            onPress={() => setShowDueDatePicker(true)}
          />
          <ListRow title={t('deliveryNotes.currency')} value={currency} chevron onPress={() => setShowCurrencyPicker(true)} />
        </Section>

        {/* Lines */}
        <Section title={t('deliveryNotes.lines')}>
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
          <KeyValueRow label={t('deliveryNotes.total')} value={`${formatAmount(totals.total)} ${currency}`} tabular strong />
        </Section>

        {/* Delegate */}
        <Section title={t('deliveryNotes.delegateInfo')}>
          {toggleRow(t('deliveryNotes.delegateInfo'), showDelegateSection, () => setShowDelegateSection(!showDelegateSection))}
          {showDelegateSection ? (
            <TextField variant="row" label={t('deliveryNotes.deputyName')} value={deputyName} onChangeText={setDeputyName} placeholder={t('deliveryNotes.deputyName')} />
          ) : null}
          {showDelegateSection ? (
            <TextField variant="row" label={t('deliveryNotes.deputyIdentityCard')} value={deputyIdentityCard} onChangeText={setDeputyIdentityCard} placeholder={t('deliveryNotes.deputyIdentityCard')} />
          ) : null}
          {showDelegateSection ? (
            <TextField variant="row" label={t('deliveryNotes.deputyAuto')} value={deputyAuto} onChangeText={setDeputyAuto} placeholder={t('deliveryNotes.deputyAuto')} />
          ) : null}
        </Section>

        {/* e-Transport */}
        <Section title={t('deliveryNotes.etransport')}>
          {toggleRow(t('deliveryNotes.etransport'), showETransportSection, () => setShowETransportSection(!showETransportSection))}
        </Section>
        {showETransportSection ? (
          <>
            <Section title={t('deliveryNotes.transportData')}>
              <ListRow
                title={t('deliveryNotes.operationType')}
                value={etransportOperationType != null
                  ? t(ETRANSPORT_OPERATION_TYPES.find((o) => o.value === etransportOperationType)?.label ?? String(etransportOperationType))
                  : '-'}
                chevron
                onPress={() => setShowOperationTypePicker(true)}
              />
              <ListRow
                title={t('deliveryNotes.transportDate')}
                value={etransportTransportDate ? formatDate(toDateString(etransportTransportDate)) : '-'}
                chevron
                onPress={() => setShowETransportDatePicker(true)}
              />
              <TextField variant="row" label={t('deliveryNotes.vehicleNumber')} value={etransportVehicleNumber} onChangeText={setEtransportVehicleNumber} placeholder="B01ABC" autoCapitalize="characters" />
              <TextField variant="row" label={t('deliveryNotes.trailer1')} value={etransportTrailer1} onChangeText={setEtransportTrailer1} placeholder={t('deliveryNotes.trailer1')} autoCapitalize="characters" />
              <TextField variant="row" label={t('deliveryNotes.trailer2')} value={etransportTrailer2} onChangeText={setEtransportTrailer2} placeholder={t('deliveryNotes.trailer2')} autoCapitalize="characters" />
              <TextField variant="row" label={t('deliveryNotes.transporterCountry')} value={etransportTransporterCountry} onChangeText={setEtransportTransporterCountry} placeholder="RO" maxLength={2} autoCapitalize="characters" />
              <TextField variant="row" label={t('deliveryNotes.transporterCode')} value={etransportTransporterCode} onChangeText={setEtransportTransporterCode} placeholder={t('deliveryNotes.transporterCode')} />
              <TextField variant="row" label={t('deliveryNotes.transporterName')} value={etransportTransporterName} onChangeText={setEtransportTransporterName} placeholder={t('deliveryNotes.transporterName')} />
            </Section>

            <Section title={t('deliveryNotes.routeStart')}>
              <ListRow title={t('deliveryNotes.county')} value={etransportStartCounty != null ? countyLabel(etransportStartCounty) : '-'} chevron onPress={() => setShowStartCountyPicker(true)} />
              <TextField variant="row" label={t('deliveryNotes.locality')} value={etransportStartLocality} onChangeText={setEtransportStartLocality} placeholder={t('deliveryNotes.locality')} />
              <TextField variant="row" label={t('deliveryNotes.street')} value={etransportStartStreet} onChangeText={setEtransportStartStreet} placeholder={t('deliveryNotes.street')} />
              <TextField variant="row" label={t('deliveryNotes.streetNumber')} value={etransportStartNumber} onChangeText={setEtransportStartNumber} placeholder={t('deliveryNotes.streetNumber')} />
              <TextField variant="row" label={t('deliveryNotes.postalCode')} value={etransportStartPostalCode} onChangeText={setEtransportStartPostalCode} placeholder={t('deliveryNotes.postalCode')} keyboardType="numeric" />
              <TextField variant="row" label={t('deliveryNotes.otherInfo')} value={etransportStartOtherInfo} onChangeText={setEtransportStartOtherInfo} placeholder={t('deliveryNotes.otherInfo')} />
            </Section>

            <Section title={t('deliveryNotes.routeEnd')}>
              <ListRow title={t('deliveryNotes.county')} value={etransportEndCounty != null ? countyLabel(etransportEndCounty) : '-'} chevron onPress={() => setShowEndCountyPicker(true)} />
              <TextField variant="row" label={t('deliveryNotes.locality')} value={etransportEndLocality} onChangeText={setEtransportEndLocality} placeholder={t('deliveryNotes.locality')} />
              <TextField variant="row" label={t('deliveryNotes.street')} value={etransportEndStreet} onChangeText={setEtransportEndStreet} placeholder={t('deliveryNotes.street')} />
              <TextField variant="row" label={t('deliveryNotes.streetNumber')} value={etransportEndNumber} onChangeText={setEtransportEndNumber} placeholder={t('deliveryNotes.streetNumber')} />
              <TextField variant="row" label={t('deliveryNotes.postalCode')} value={etransportEndPostalCode} onChangeText={setEtransportEndPostalCode} placeholder={t('deliveryNotes.postalCode')} keyboardType="numeric" />
              <TextField variant="row" label={t('deliveryNotes.otherInfo')} value={etransportEndOtherInfo} onChangeText={setEtransportEndOtherInfo} placeholder={t('deliveryNotes.otherInfo')} />
            </Section>
          </>
        ) : null}

        {/* Notes */}
        <Section title={t('invoices.optionsSection')}>
          <TextField variant="row" label={t('deliveryNotes.deliveryLocation')} value={deliveryLocation} onChangeText={setDeliveryLocation} placeholder={t('deliveryNotes.deliveryLocation')} />
          <TextField variant="row" label={t('deliveryNotes.notes')} value={notes} onChangeText={setNotes} placeholder={t('deliveryNotes.notes')} multiline />
        </Section>
      </FormScreen>

      {showIssueDatePicker && (
        <DatePickerModal
          title={t('deliveryNotes.issueDate')}
          value={issueDate}
          onConfirm={(d) => { setIssueDate(d); setShowIssueDatePicker(false); }}
          onCancel={() => setShowIssueDatePicker(false)}
        />
      )}
      {showDueDatePicker && (
        <DatePickerModal
          title={t('deliveryNotes.dueDate')}
          value={dueDate ?? new Date()}
          onConfirm={(d) => { setDueDate(d); setShowDueDatePicker(false); }}
          onCancel={() => setShowDueDatePicker(false)}
          onClear={() => { setDueDate(null); setShowDueDatePicker(false); }}
        />
      )}
      {showETransportDatePicker && (
        <DatePickerModal
          title={t('deliveryNotes.transportDate')}
          value={etransportTransportDate ?? new Date()}
          onConfirm={(d) => { setEtransportTransportDate(d); setShowETransportDatePicker(false); }}
          onCancel={() => setShowETransportDatePicker(false)}
          onClear={() => { setEtransportTransportDate(null); setShowETransportDatePicker(false); }}
        />
      )}

      <PickerSheet
        visible={showOperationTypePicker}
        title={t('deliveryNotes.operationType')}
        options={operationOptions}
        selected={etransportOperationType != null ? String(etransportOperationType) : null}
        clearLabel={t('common.reset')}
        onClear={() => { setEtransportOperationType(null); setShowOperationTypePicker(false); }}
        onClose={() => setShowOperationTypePicker(false)}
        onSelect={(v) => { setEtransportOperationType(Number(v)); setShowOperationTypePicker(false); }}
      />
      <PickerSheet
        visible={showStartCountyPicker}
        title={t('deliveryNotes.county')}
        options={countyOptions}
        selected={etransportStartCounty != null ? String(etransportStartCounty) : null}
        searchable
        clearLabel={t('common.reset')}
        onClear={() => { setEtransportStartCounty(null); setShowStartCountyPicker(false); }}
        onClose={() => setShowStartCountyPicker(false)}
        onSelect={(v) => { setEtransportStartCounty(Number(v)); setShowStartCountyPicker(false); }}
      />
      <PickerSheet
        visible={showEndCountyPicker}
        title={t('deliveryNotes.county')}
        options={countyOptions}
        selected={etransportEndCounty != null ? String(etransportEndCounty) : null}
        searchable
        clearLabel={t('common.reset')}
        onClear={() => { setEtransportEndCounty(null); setShowEndCountyPicker(false); }}
        onClose={() => setShowEndCountyPicker(false)}
        onSelect={(v) => { setEtransportEndCounty(Number(v)); setShowEndCountyPicker(false); }}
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
          // One client per CUI: a second create returns the first one and changes nothing
          if (res.data.existing) {
            showToast.warning(t('clients.existingClientTitle'), t('clients.existingClientDescription'));
          }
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
    </>
  );
}

const styles = StyleSheet.create({
  noticeWrap: { paddingHorizontal: spacing.smd, paddingBottom: spacing.smd },
});
