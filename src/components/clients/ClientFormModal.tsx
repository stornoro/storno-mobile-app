import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Switch } from '../ui/Switch';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { clientApi } from '../../api/clients';
import { invoiceDefaultsApi, type CountyOption, type CountryOption } from '../../api/invoiceDefaults';
import { registryApi, type CityOption, type RegistryCompany } from '../../api/companyRegistry';
import { FormModal } from '../shared/FormModal';
import { CountryPickerModal, CountyPickerModal, CityPickerModal } from '../shared/LocationPickers';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StatusPill } from '../ui/StatusPill';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { extractApiError } from '../../utils/translateApiError';
import { showToast } from '../../utils/feedback';
import type { Client } from '../../types';

interface ClientFormModalProps {
  visible: boolean;
  /** Full client for edit mode, or null for create mode */
  client?: Client | null;
  /** Partial data to pre-fill in create mode (from registry/ANAF lookup) */
  prefill?: Record<string, any> | null;
  onClose: () => void;
  onSave: (payload: Record<string, any>) => Promise<void>;
}

export function ClientFormModal({ visible, client, prefill, onClose, onSave }: ClientFormModalProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const isEdit = !!client;

  const [type, setType] = useState('company');
  const [name, setName] = useState('');
  const [cui, setCui] = useState('');
  const [cnp, setCnp] = useState('');
  const [cifError, setCifError] = useState('');
  const [cnpError, setCnpError] = useState('');
  const [anafLoading, setAnafLoading] = useState(false);
  const [anafSuccess, setAnafSuccess] = useState(false);
  const [anafError, setAnafError] = useState(false);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [country, setCountry] = useState('RO');
  const [county, setCounty] = useState('');
  const [countyLabel, setCountyLabel] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isVatPayer, setIsVatPayer] = useState(false);
  const [idNumber, setIdNumber] = useState('');
  const [clientCurrency, setClientCurrency] = useState('');
  const [overdueRemindersDisabled, setOverdueRemindersDisabled] = useState(false);
  const [viesLoading, setViesLoading] = useState(false);
  const [viesResult, setViesResult] = useState<boolean | null>(null);
  const [viesError, setViesError] = useState(false);

  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showCountyPicker, setShowCountyPicker] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(false);

  const [registryResults, setRegistryResults] = useState<RegistryCompany[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [selectingCui, setSelectingCui] = useState<string | null>(null);
  const registryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Fetch counties from invoice-defaults
  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults'],
    queryFn: () => invoiceDefaultsApi.get().then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const countries = useMemo(() => defaults?.countries ?? [], [defaults]);
  const counties = useMemo(() => defaults?.counties ?? [], [defaults]);

  useEffect(() => {
    if (!visible) return;
    const src = client || prefill;
    if (src) {
      setType(src.type || 'company');
      setName(src.name || '');
      setCui(src.cui || '');
      setCnp(src.cnp || '');
      setCifError('');
      setCnpError('');
      setAnafSuccess(false);
      setAnafError(false);
      setRegistrationNumber(src.registrationNumber || '');
      setCountry(src.country || 'RO');
      const srcCounty = src.county || '';
      setCounty(srcCounty);
      // Find label for county code
      const found = counties.find(c => c.code === srcCounty);
      setCountyLabel(found ? found.label : srcCounty);
      setCity(src.city || '');
      setAddress(src.address || '');
      setEmail(src.email || '');
      setPhone(src.phone || '');
      setIsVatPayer(src.isVatPayer ?? false);
      setIdNumber(src.idNumber || '');
      setClientCurrency(src.currency || '');
      setOverdueRemindersDisabled(src.overdueRemindersDisabled ?? false);
    } else {
      // Reset for fresh create
      setType('company');
      setName('');
      setCui('');
      setCnp('');
      setCifError('');
      setCnpError('');
      setAnafSuccess(false);
      setAnafError(false);
      setRegistrationNumber('');
      setCountry('RO');
      setCounty('');
      setCountyLabel('');
      setCity('');
      setAddress('');
      setEmail('');
      setPhone('');
      setIsVatPayer(false);
      setIdNumber('');
      setClientCurrency('');
      setOverdueRemindersDisabled(false);
      setRegistryResults([]);
      setSelectingCui(null);
    }
  }, [visible, client, prefill, counties]);

  function validateCif(val: string) {
    setCui(val);
    if (!val) { setCifError(''); return; }
    const cleaned = val.replace(/^RO/i, '').trim();
    if (!/^\d{1,10}$/.test(cleaned)) {
      setCifError(t('clients.invalidCif'));
    } else {
      setCifError('');
    }
  }

  function onCuiChange(val: string) {
    validateCif(val);
    clearTimeout(registryTimerRef.current);
    if (val.length >= 2 && !isEdit) {
      registryTimerRef.current = setTimeout(async () => {
        setRegistryLoading(true);
        try {
          const res = await registryApi.search(val, 10);
          setRegistryResults(res.data?.data ?? []);
        } catch {
          setRegistryResults([]);
        } finally {
          setRegistryLoading(false);
        }
      }, 300);
    } else {
      setRegistryResults([]);
    }
  }

  async function selectRegistryCompany(r: RegistryCompany) {
    setSelectingCui(r.cod_unic);
    setRegistryResults([]);
    setCui(r.cod_unic);
    setName(r.denumire);
    if (r.cod_inmatriculare) setRegistrationNumber(r.cod_inmatriculare);

    setAnafLoading(true);
    setAnafSuccess(false);
    setAnafError(false);
    try {
      const res = await clientApi.anafLookup(r.cod_unic);
      const d = res.data?.data;
      if (d) {
        if (d.name) setName(d.name);
        if (d.address) setAddress(d.address);
        if (d.city) setCity(d.city);
        if (d.county) {
          setCounty(d.county);
          const found = counties.find(c => c.code === d.county);
          setCountyLabel(found ? found.label : d.county);
        }
        if (d.registrationNumber) setRegistrationNumber(d.registrationNumber);
        if (d.cui) setCui(d.cui);
        setIsVatPayer(d.isVatPayer ?? false);
        setAnafSuccess(true);
      }
    } catch {
      setAnafError(true);
    } finally {
      setAnafLoading(false);
      setSelectingCui(null);
    }
  }

  function validateCnp(val: string) {
    setCnp(val);
    if (!val) { setCnpError(''); return; }
    if (!/^\d{13}$/.test(val.trim())) {
      setCnpError(t('clients.invalidCnp'));
    } else {
      setCnpError('');
    }
  }

  async function lookupAnaf() {
    if (!cui || cifError) return;
    setAnafLoading(true);
    setAnafSuccess(false);
    setAnafError(false);
    try {
      const res = await clientApi.anafLookup(cui);
      const d = res.data?.data;
      if (d) {
        if (d.name) setName(d.name);
        if (d.address) setAddress(d.address);
        if (d.city) setCity(d.city);
        if (d.county) {
          setCounty(d.county);
          const found = counties.find(c => c.code === d.county);
          setCountyLabel(found ? found.label : d.county);
        }
        if (d.registrationNumber) setRegistrationNumber(d.registrationNumber);
        if (d.cui) setCui(d.cui);
        setIsVatPayer(d.isVatPayer ?? false);
        setAnafSuccess(true);
      }
    } catch {
      setAnafError(true);
    } finally {
      setAnafLoading(false);
    }
  }

  async function lookupVies() {
    // Find the vatCode - either from client edit or try to construct from CUI if foreign
    const vatCode = client?.vatCode || (country !== 'RO' && cui ? cui : '');
    if (!vatCode) return;
    setViesLoading(true);
    setViesResult(null);
    setViesError(false);
    try {
      const res = await clientApi.viesLookup(vatCode);
      setViesResult(res.data?.data?.valid ?? false);
    } catch {
      setViesError(true);
    } finally {
      setViesLoading(false);
    }
  }

  function selectCountry(c: CountryOption) {
    if (c.code !== country) {
      setCounty('');
      setCountyLabel('');
      setCity('');
    }
    setCountry(c.code);
    setShowCountryPicker(false);
  }

  function selectCounty(c: CountyOption) {
    setCounty(c.code);
    setCountyLabel(c.label);
    setCity(''); // Reset city when county changes
    setShowCountyPicker(false);
  }

  function selectCity(c: CityOption) {
    setCity(c.value);
    setShowCityPicker(false);
  }

  const canSave = name.trim().length > 0
    && country.trim().length > 0
    && county.trim().length > 0
    && city.trim().length > 0
    && address.trim().length > 0
    && (type !== 'company' || registrationNumber.trim().length > 0)
    && !(type === 'company' && cui && cifError)
    && !(type === 'individual' && cnp && cnpError);

  async function handleSave() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave({
        type,
        name: name.trim(),
        cui: type === 'company' ? (cui.trim() || null) : null,
        cnp: type === 'individual' ? (cnp.trim() || null) : null,
        registrationNumber: registrationNumber.trim() || null,
        country,
        county: county.trim() || null,
        city: city.trim() || null,
        address: address.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        isVatPayer,
        idNumber: idNumber.trim() || null,
        currency: clientCurrency.trim() ? clientCurrency.trim().toUpperCase() : null,
        overdueRemindersDisabled,
      });
    } catch (err: any) {
      showToast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  const countryLabel = countries.find((c) => c.code === country)?.label ?? country;

  return (
    <FormModal
      visible={visible}
      title={isEdit ? t('clients.editClient') : t('clients.addClient')}
      onClose={onClose}
      footer={<Button title={t('common.save')} onPress={handleSave} disabled={!canSave} loading={saving} />}
    >
      <View style={styles.segment}>
        <SegmentedControl
          accessibilityLabel={t('common.type')}
          value={type}
          options={[
            { value: 'company', label: t('clients.typeCompany') },
            { value: 'individual', label: t('clients.typeIndividual') },
          ]}
          onChange={setType}
        />
      </View>

      <Section title={type === 'company' ? t('clients.cui') : 'CNP'}>
        {type === 'company' ? (
          <TextField
            variant="row"
            label={t('clients.cui')}
            value={cui}
            onChangeText={onCuiChange}
            placeholder="ex: 12345678"
            keyboardType="numeric"
            error={cifError || undefined}
          />
        ) : (
          <TextField
            variant="row"
            label="CNP"
            value={cnp}
            onChangeText={validateCnp}
            placeholder="ex: 1234567890123"
            keyboardType="numeric"
            maxLength={13}
            error={cnpError || undefined}
          />
        )}
        {type === 'company' && cui.length >= 2 && !cifError ? (
          <View style={styles.lookupRow}>
            <Button
              title={t('clients.lookupAnaf')}
              variant="secondary"
              size="md"
              icon="search-outline"
              loading={anafLoading}
              onPress={lookupAnaf}
              style={styles.flex}
            />
          </View>
        ) : null}
        {type === 'company' && registryLoading ? (
          <View style={styles.lookupRow}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : null}
      </Section>
      {type === 'company' && anafSuccess ? (
        <ThemedText variant="footnote" color="success" style={styles.note}>{t('clients.anafLookupSuccess')}</ThemedText>
      ) : null}
      {type === 'company' && anafError ? (
        <ThemedText variant="footnote" color="error" style={styles.note}>{t('clients.anafLookupError')}</ThemedText>
      ) : null}

      {type === 'company' && registryResults.length > 0 && !isEdit ? (
        <Section title={t('invoices.registryResults')} separatorInset={60}>
          {registryResults.map((r) => (
            <ListRow
              key={r.cod_unic}
              title={r.denumire}
              subtitle={`CUI: ${r.cod_unic}${r.nume_judet ? ` · ${r.localitate || r.nume_judet}` : ''}`}
              leading={
                selectingCui === r.cod_unic ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Icon name="business-outline" size={iconSizes.lg} color={r.radiat ? colors.error : colors.success} />
                )
              }
              trailing={r.radiat ? <StatusPill label={t('invoices.registryDeregistered')} tone="error" /> : null}
              disabled={selectingCui === r.cod_unic}
              onPress={() => selectRegistryCompany(r)}
            />
          ))}
        </Section>
      ) : null}

      <Section title={t('common.name')}>
        <TextField
          variant="row"
          label={t('common.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('invoices.receiverNamePlaceholder')}
        />
        {type === 'company' ? (
          <TextField
            variant="row"
            label={t('clients.registrationNumber')}
            value={registrationNumber}
            onChangeText={setRegistrationNumber}
            placeholder="ex: J40/14772/2007"
          />
        ) : null}
      </Section>

      {/* VIES lookup (foreign company with vatCode/CUI) */}
      {country !== 'RO' && cui ? (
        <View style={styles.viesRow}>
          <Button
            title={t('clients.viesLookup')}
            variant="secondary"
            size="md"
            icon="globe-outline"
            loading={viesLoading}
            onPress={lookupVies}
          />
          {viesResult === true ? <ThemedText variant="footnote" color="success">{t('clients.viesValid')}</ThemedText> : null}
          {viesResult === false ? <ThemedText variant="footnote" color="error">{t('clients.viesInvalid')}</ThemedText> : null}
          {viesError ? <ThemedText variant="footnote" color="error">{t('clients.viesLookupError')}</ThemedText> : null}
        </View>
      ) : null}

      <Section title={t('common.address')}>
        <ListRow
          title={t('common.country')}
          value={`${countryLabel} (${country})`}
          chevron
          onPress={() => setShowCountryPicker(true)}
        />
        {country === 'RO' ? (
          <ListRow
            title={t('common.county')}
            value={county ? `${countyLabel} (${county})` : t('clients.selectCounty')}
            chevron
            onPress={() => setShowCountyPicker(true)}
          />
        ) : (
          <TextField variant="row" label={t('common.county')} value={county} onChangeText={setCounty} />
        )}
        {country === 'RO' && county ? (
          <ListRow
            title={t('common.city')}
            value={city || t('clients.selectCity')}
            chevron
            onPress={() => setShowCityPicker(true)}
          />
        ) : (
          <TextField variant="row" label={t('common.city')} value={city} onChangeText={setCity} />
        )}
        <TextField variant="row" label={t('common.address')} value={address} onChangeText={setAddress} />
      </Section>

      <Section title={t('common.email')}>
        <TextField
          variant="row"
          label={t('common.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextField variant="row" label={t('common.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <TextField variant="row" label={t('clients.idNumber')} value={idNumber} onChangeText={setIdNumber} />
        <TextField
          variant="row"
          label={t('clients.currency')}
          value={clientCurrency}
          onChangeText={setClientCurrency}
          placeholder="ex: EUR, USD"
          autoCapitalize="characters"
          maxLength={3}
        />
      </Section>

      <Section title={t('common.details')} footer={t('clients.overdueRemindersDisabledHint')}>
        {type === 'company' ? (
          <ListRow
            title={t('clients.isVatPayer')}
            trailing={
              <Switch
                value={isVatPayer}
                onValueChange={setIsVatPayer}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={t('clients.isVatPayer')}
              />
            }
          />
        ) : null}
        <ListRow
          title={t('clients.overdueRemindersDisabled')}
          trailing={
            <Switch
              value={overdueRemindersDisabled}
              onValueChange={setOverdueRemindersDisabled}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('clients.overdueRemindersDisabled')}
            />
          }
        />
      </Section>

      <CountryPickerModal
        visible={showCountryPicker}
        countries={countries}
        selectedCode={country}
        onClose={() => setShowCountryPicker(false)}
        onSelect={selectCountry}
      />
      <CountyPickerModal
        visible={showCountyPicker}
        counties={counties}
        selectedCode={county}
        onClose={() => setShowCountyPicker(false)}
        onSelect={selectCounty}
      />
      <CityPickerModal
        visible={showCityPicker}
        county={county}
        selectedCity={city}
        onClose={() => setShowCityPicker(false)}
        onSelect={selectCity}
      />
    </FormModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  segment: { marginTop: spacing.xs },
  lookupRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.smd },
  viesRow: { marginTop: spacing.mdl, gap: spacing.sm, alignItems: 'flex-start' },
  note: { marginTop: spacing.sm, marginHorizontal: spacing.md },
});
