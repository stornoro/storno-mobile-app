import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Switch } from '../ui/Switch';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { companyApi } from '../../api/companies';
import { invoiceDefaultsApi, type CountyOption, type CountryOption } from '../../api/invoiceDefaults';
import { type CityOption } from '../../api/companyRegistry';
import { FormModal } from '../shared/FormModal';
import { CountryPickerModal, CountyPickerModal, CityPickerModal } from '../shared/LocationPickers';
import { Button } from '../ui/Button';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { extractApiError } from '../../utils/translateApiError';
import { showToast } from '../../utils/feedback';
import type { Company } from '../../types';

type TaxPeriod = 'monthly' | 'quarterly';

interface CompanyEditModalProps {
  visible: boolean;
  company: Company;
  onClose: () => void;
  onSave: (updated: Company) => void;
}

export function CompanyEditModal({ visible, company, onClose, onSave }: CompanyEditModalProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [capitalSocial, setCapitalSocial] = useState('');
  const [vatCode, setVatCode] = useState('');
  const [vatPayer, setVatPayer] = useState(false);
  const [vatOnCollection, setVatOnCollection] = useState(false);
  const [oss, setOss] = useState(false);
  const [vatIn, setVatIn] = useState('');
  const [eoriCode, setEoriCode] = useState('');
  const [country, setCountry] = useState('RO');
  const [county, setCounty] = useState('');
  const [countyLabel, setCountyLabel] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankBic, setBankBic] = useState('');
  const [representative, setRepresentative] = useState('');
  const [representativeRole, setRepresentativeRole] = useState('');
  const [caenCode, setCaenCode] = useState('');
  const [vatPeriod, setVatPeriod] = useState<TaxPeriod>('monthly');
  const [incomeTaxPeriod, setIncomeTaxPeriod] = useState<TaxPeriod>('monthly');
  const [hasEmployees, setHasEmployees] = useState(false);

  // Picker visibility
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showCountyPicker, setShowCountyPicker] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(false);

  // Fetch counties/countries from invoice-defaults
  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults'],
    queryFn: () => invoiceDefaultsApi.get().then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const countries = useMemo(() => defaults?.countries ?? [], [defaults]);
  const counties = useMemo(() => defaults?.counties ?? [], [defaults]);

  // Populate form when modal opens
  useEffect(() => {
    if (!visible) return;
    setName(company.name || '');
    setRegistrationNumber(company.registrationNumber || '');
    setCapitalSocial(company.capitalSocial || '');
    setVatCode(company.vatCode || '');
    setVatPayer(company.vatPayer ?? false);
    setVatOnCollection(company.vatOnCollection ?? false);
    setOss(company.oss ?? false);
    setVatIn(company.vatIn || '');
    setEoriCode(company.eoriCode || '');
    setCountry(company.country || 'RO');
    const srcCounty = company.state || '';
    setCounty(srcCounty);
    const found = counties.find(c => c.code === srcCounty);
    setCountyLabel(found ? found.label : srcCounty);
    setCity(company.city || '');
    setAddress(company.address || '');
    setPhone(company.phone || '');
    setEmail(company.email || '');
    setWebsite(company.website || '');
    setBankName(company.bankName || '');
    setBankAccount(company.bankAccount || '');
    setBankBic(company.bankBic || '');
    setRepresentative(company.representative || '');
    setRepresentativeRole(company.representativeRole || '');
    setCaenCode(company.caenCode || '');
    setVatPeriod(company.vatPeriod === 'quarterly' ? 'quarterly' : 'monthly');
    setIncomeTaxPeriod(company.incomeTaxPeriod === 'quarterly' ? 'quarterly' : 'monthly');
    setHasEmployees(company.hasEmployees ?? false);
  }, [visible, company, counties]);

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

  async function handleRefreshAnaf() {
    setRefreshing(true);
    try {
      const res = await companyApi.refreshAnaf(company.id);
      const d = res.data;
      if (d) {
        setName(d.name || name);
        setRegistrationNumber(d.registrationNumber || registrationNumber);
        setVatCode(d.vatCode || vatCode);
        setVatPayer(d.vatPayer ?? vatPayer);
        setVatOnCollection(d.vatOnCollection ?? vatOnCollection);
        setAddress(d.address || address);
        setCity(d.city || city);
        setCountry(d.country || country);
        if (d.state) {
          setCounty(d.state);
          const found = counties.find(c => c.code === d.state);
          setCountyLabel(found ? found.label : d.state);
        }
        showToast.success(t('companies.refreshSuccess'));
      }
    } catch (err: any) {
      showToast.error(extractApiError(err));
    } finally {
      setRefreshing(false);
    }
  }

  const canSave = name.trim().length > 0;

  async function handleSave() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const res = await companyApi.update(company.id, {
        name: name.trim(),
        registrationNumber: registrationNumber.trim() || null,
        capitalSocial: capitalSocial.trim() || null,
        vatCode: vatCode.trim() || null,
        vatPayer,
        vatOnCollection,
        oss,
        vatIn: vatIn.trim() || null,
        eoriCode: eoriCode.trim() || null,
        country: country.trim(),
        state: county.trim() || '',
        city: city.trim() || '',
        address: address.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        bankName: bankName.trim() || null,
        bankAccount: bankAccount.trim() || null,
        bankBic: bankBic.trim() || null,
        representative: representative.trim() || null,
        representativeRole: representativeRole.trim() || null,
        caenCode: caenCode.replace(/\D/g, '').slice(0, 4) || null,
        vatPeriod,
        incomeTaxPeriod,
        hasEmployees,
      });
      showToast.success(t('companies.updateSuccess'));
      onSave(res.data);
    } catch (err: any) {
      showToast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  const countryLabel = countries.find((c) => c.code === country)?.label ?? country;
  const periodOptions = (['monthly', 'quarterly'] as TaxPeriod[]).map((opt) => ({ value: opt, label: t(`companies.period.${opt}`) }));

  return (
    <FormModal
      visible={visible}
      title={t('companies.editCompany')}
      onClose={onClose}
      footer={<Button title={t('common.save')} onPress={handleSave} disabled={!canSave} loading={saving} />}
    >
      <View style={styles.refresh}>
        <Button
          title={t('companies.refreshFromAnaf')}
          variant="secondary"
          size="md"
          icon="refresh-outline"
          loading={refreshing}
          onPress={handleRefreshAnaf}
        />
      </View>

      <Section title={t('companies.name')}>
        <TextField variant="row" label={t('companies.name')} value={name} onChangeText={setName} />
        <TextField
          variant="row"
          label={company.isIndividual ? t('companies.cnp') : t('companies.cif')}
          value={String(company.cif)}
          editable={false}
        />
        <TextField variant="row" label={t('companies.regNumber')} value={registrationNumber} onChangeText={setRegistrationNumber} />
        <TextField variant="row" label={t('companies.capitalSocial')} value={capitalSocial} onChangeText={setCapitalSocial} />
        <TextField
          variant="row"
          label={t('companies.caenCode')}
          value={caenCode}
          onChangeText={setCaenCode}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="6201"
        />
      </Section>

      <Section title={t('companies.vatCode')}>
        <TextField variant="row" label={t('companies.vatCode')} value={vatCode} onChangeText={setVatCode} />
        <ListRow
          title={t('companies.vatPayer')}
          trailing={
            <Switch
              value={vatPayer}
              onValueChange={setVatPayer}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('companies.vatPayer')}
            />
          }
        />
        <ListRow
          title={t('companies.vatOnCollection')}
          trailing={
            <Switch
              value={vatOnCollection}
              onValueChange={setVatOnCollection}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('companies.vatOnCollection')}
            />
          }
        />
        <ListRow
          title={t('companies.oss')}
          trailing={
            <Switch
              value={oss}
              onValueChange={setOss}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('companies.oss')}
            />
          }
        />
        <TextField variant="row" label={t('companies.vatIn')} value={vatIn} onChangeText={setVatIn} autoCapitalize="characters" />
        <TextField variant="row" label={t('companies.eoriCode')} value={eoriCode} onChangeText={setEoriCode} autoCapitalize="characters" />
      </Section>

      <Section title={t('companies.address')}>
        <ListRow
          title={t('companies.country')}
          value={`${countryLabel} (${country})`}
          chevron
          onPress={() => setShowCountryPicker(true)}
        />
        {country === 'RO' ? (
          <ListRow
            title={t('companies.county')}
            value={county ? `${countyLabel} (${county})` : t('clients.selectCounty')}
            chevron
            onPress={() => setShowCountyPicker(true)}
          />
        ) : (
          <TextField variant="row" label={t('companies.county')} value={county} onChangeText={setCounty} />
        )}
        {country === 'RO' && county ? (
          <ListRow
            title={t('companies.city')}
            value={city || t('clients.selectCity')}
            chevron
            onPress={() => setShowCityPicker(true)}
          />
        ) : (
          <TextField variant="row" label={t('companies.city')} value={city} onChangeText={setCity} />
        )}
        <TextField variant="row" label={t('companies.address')} value={address} onChangeText={setAddress} />
      </Section>

      <Section title={t('companies.phone')}>
        <TextField variant="row" label={t('companies.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <TextField
          variant="row"
          label={t('companies.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextField variant="row" label={t('companies.website')} value={website} onChangeText={setWebsite} keyboardType="url" autoCapitalize="none" />
      </Section>

      <Section title={t('companies.bankInfo')}>
        <TextField variant="row" label={t('companies.bankName')} value={bankName} onChangeText={setBankName} />
        <TextField variant="row" label={t('companies.bankAccount')} value={bankAccount} onChangeText={setBankAccount} autoCapitalize="characters" />
        <TextField variant="row" label={t('companies.bankBic')} value={bankBic} onChangeText={setBankBic} autoCapitalize="characters" />
      </Section>

      <Section title={t('companies.representative')}>
        <TextField variant="row" label={t('companies.representative')} value={representative} onChangeText={setRepresentative} />
        <TextField variant="row" label={t('companies.representativeRole')} value={representativeRole} onChangeText={setRepresentativeRole} />
      </Section>

      {/* Filing periods: they decide which deadlines the fiscal calendar shows */}
      <Section title={t('companies.fiscalPeriods')} footer={t('companies.fiscalPeriodsHint')}>
        <View style={styles.period}>
          <ThemedLabel text={t('companies.vatPeriod')} />
          <SegmentedControl
            accessibilityLabel={t('companies.vatPeriod')}
            options={periodOptions}
            value={vatPeriod}
            onChange={setVatPeriod}
          />
        </View>
        <View style={styles.period}>
          <ThemedLabel text={t('companies.incomeTaxPeriod')} />
          <SegmentedControl
            accessibilityLabel={t('companies.incomeTaxPeriod')}
            options={periodOptions}
            value={incomeTaxPeriod}
            onChange={setIncomeTaxPeriod}
          />
        </View>
        <ListRow
          title={t('companies.hasEmployees')}
          trailing={
            <Switch
              value={hasEmployees}
              onValueChange={setHasEmployees}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={t('companies.hasEmployees')}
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

function ThemedLabel({ text }: { text: string }) {
  return <ThemedText variant="secondary">{text}</ThemedText>;
}

const styles = StyleSheet.create({
  refresh: { marginTop: spacing.xs, alignItems: 'flex-start' },
  period: { padding: spacing.smd, gap: spacing.sm },
});
