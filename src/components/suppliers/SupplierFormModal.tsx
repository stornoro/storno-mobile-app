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
import { StatusPill } from '../ui/StatusPill';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { extractApiError } from '../../utils/translateApiError';
import { showToast } from '../../utils/feedback';
import type { Supplier } from '../../types';

interface SupplierFormModalProps {
  visible: boolean;
  supplier?: Supplier | null;
  onClose: () => void;
  onSave: (payload: Record<string, any>) => Promise<void>;
}

export function SupplierFormModal({ visible, supplier, onClose, onSave }: SupplierFormModalProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const isEdit = !!supplier;

  const [name, setName] = useState('');
  const [cif, setCif] = useState('');
  const [cifError, setCifError] = useState('');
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
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [notes, setNotes] = useState('');

  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showCountyPicker, setShowCountyPicker] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(false);

  const [registryResults, setRegistryResults] = useState<RegistryCompany[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [selectingCui, setSelectingCui] = useState<string | null>(null);
  const registryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults'],
    queryFn: () => invoiceDefaultsApi.get().then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const countries = useMemo(() => defaults?.countries ?? [], [defaults]);
  const counties = useMemo(() => defaults?.counties ?? [], [defaults]);

  useEffect(() => {
    if (!visible) return;
    if (supplier) {
      setName(supplier.name || '');
      setCif(supplier.cif || '');
      setCifError('');
      setAnafSuccess(false);
      setAnafError(false);
      setRegistrationNumber(supplier.registrationNumber || '');
      setCountry(supplier.country || 'RO');
      const srcCounty = supplier.county || '';
      setCounty(srcCounty);
      const found = counties.find(c => c.code === srcCounty);
      setCountyLabel(found ? found.label : srcCounty);
      setCity(supplier.city || '');
      setAddress(supplier.address || '');
      setEmail(supplier.email || '');
      setPhone(supplier.phone || '');
      setIsVatPayer(supplier.isVatPayer ?? false);
      setBankName(supplier.bankName || '');
      setBankAccount(supplier.bankAccount || '');
      setNotes(supplier.notes || '');
    } else {
      setName('');
      setCif('');
      setCifError('');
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
      setBankName('');
      setBankAccount('');
      setNotes('');
      setRegistryResults([]);
      setSelectingCui(null);
    }
  }, [visible, supplier, counties]);

  function validateCif(val: string) {
    setCif(val);
    if (!val) { setCifError(''); return; }
    const cleaned = val.replace(/^RO/i, '').trim();
    if (!/^\d{1,10}$/.test(cleaned)) {
      setCifError(t('clients.invalidCif'));
    } else {
      setCifError('');
    }
  }

  function onCifChange(val: string) {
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
    setCif(r.cod_unic);
    setCifError('');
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
        if (d.cui) { setCif(d.cui); setCifError(''); }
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

  async function lookupAnaf() {
    if (!cif || cifError) return;
    setAnafLoading(true);
    setAnafSuccess(false);
    setAnafError(false);
    try {
      const res = await clientApi.anafLookup(cif);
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
        if (d.cui) { setCif(d.cui); setCifError(''); }
        setIsVatPayer(d.isVatPayer ?? false);
        setAnafSuccess(true);
      }
    } catch {
      setAnafError(true);
    } finally {
      setAnafLoading(false);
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
    setCity('');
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
    && registrationNumber.trim().length > 0
    && !(cif && cifError);

  async function handleSave() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        cif: cif.trim() || null,
        registrationNumber: registrationNumber.trim() || null,
        country,
        county: county.trim() || null,
        city: city.trim() || null,
        address: address.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        isVatPayer,
        bankName: bankName.trim() || null,
        bankAccount: bankAccount.trim() || null,
        notes: notes.trim() || null,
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
      title={isEdit ? t('suppliers.editSupplier') : t('suppliers.addSupplier')}
      onClose={onClose}
      footer={<Button title={t('common.save')} onPress={handleSave} disabled={!canSave} loading={saving} />}
    >
      <Section title={t('suppliers.cif')}>
        <TextField
          variant="row"
          label={t('suppliers.cif')}
          value={cif}
          onChangeText={onCifChange}
          placeholder="ex: 12345678"
          keyboardType="numeric"
          error={cifError || undefined}
        />
        {cif.length >= 2 && !cifError ? (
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
        {registryLoading ? (
          <View style={styles.lookupRow}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : null}
      </Section>
      {anafSuccess ? <ThemedText variant="footnote" color="success" style={styles.note}>{t('clients.anafLookupSuccess')}</ThemedText> : null}
      {anafError ? <ThemedText variant="footnote" color="error" style={styles.note}>{t('clients.anafLookupError')}</ThemedText> : null}

      {registryResults.length > 0 && !isEdit ? (
        <Section title={t('invoices.registryResults')} separatorInset={60}>
          {registryResults.map((r) => (
            <ListRow
              key={r.cod_unic}
              title={r.denumire}
              subtitle={`CIF: ${r.cod_unic}${r.nume_judet ? ` · ${r.localitate || r.nume_judet}` : ''}`}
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
        <TextField
          variant="row"
          label={t('suppliers.registrationNumber')}
          value={registrationNumber}
          onChangeText={setRegistrationNumber}
          placeholder="ex: J40/14772/2007"
        />
      </Section>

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
      </Section>

      <Section title={t('suppliers.bankName')}>
        <TextField variant="row" label={t('suppliers.bankName')} value={bankName} onChangeText={setBankName} />
        <TextField variant="row" label={t('suppliers.bankAccount')} value={bankAccount} onChangeText={setBankAccount} />
        <ListRow
          title={t('suppliers.isVatPayer')}
          trailing={
            <Switch
              value={isVatPayer}
              onValueChange={setIsVatPayer}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('suppliers.isVatPayer')}
            />
          }
        />
      </Section>

      <Section title={t('suppliers.notes')}>
        <TextField
          variant="row"
          label={t('suppliers.notes')}
          value={notes}
          onChangeText={setNotes}
          multiline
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
  lookupRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.smd },
  note: { marginTop: spacing.sm, marginHorizontal: spacing.md },
});
