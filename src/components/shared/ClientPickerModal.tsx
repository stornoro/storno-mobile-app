import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { showToast } from '../../utils/feedback';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { clientApi } from '../../api/clients';
import { registryApi, type RegistryCompany } from '../../api/companyRegistry';
import { FormModal } from './FormModal';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { SearchInput } from '../ui/SearchInput';
import { StatusPill } from '../ui/StatusPill';
import { ThemedText } from '../ui/ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import type { Client } from '../../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (client: Client) => void;
  onPrefillCreate?: (prefill: Record<string, any>) => void;
  onCreate?: () => void;
}

export default function ClientPickerModal({ visible, onClose, onSelect, onPrefillCreate, onCreate }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [lookupCui, setLookupCui] = useState<string | null>(null);
  const [anafLoading, setAnafLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    timerRef.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timerRef.current);
  }, [search]);

  useEffect(() => {
    if (!visible) {
      setSearch('');
      setDebouncedSearch('');
      setLookupCui(null);
    }
  }, [visible]);

  async function handleRegistrySelect(company: RegistryCompany) {
    if (!onPrefillCreate) return;
    setLookupCui(company.cod_unic);
    let prefill: Record<string, any> = {
      type: 'company',
      cui: company.cod_unic,
      name: company.denumire,
    };
    try {
      const res = await clientApi.anafLookup(company.cod_unic);
      if (res.data?.data) {
        const d = res.data.data;
        prefill = {
          type: 'company',
          cui: d.cui || company.cod_unic,
          name: d.name || company.denumire,
          address: d.address || null,
          city: d.city || null,
          county: d.county || null,
          vatCode: d.vatCode || null,
          isVatPayer: d.isVatPayer ?? false,
          registrationNumber: d.registrationNumber || null,
        };
      }
    } catch {
      // ANAF lookup failed — use basic registry data
    }
    setLookupCui(null);
    onClose();
    onPrefillCreate(prefill);
  }

  const isNumbersOnly = debouncedSearch.trim().length >= 2 && /^(RO)?\d+$/i.test(debouncedSearch.trim());

  async function handleAnafLookup() {
    if (!onPrefillCreate) return;
    const cleanedCif = debouncedSearch.trim().replace(/^RO/i, '');
    setAnafLoading(true);
    try {
      const res = await clientApi.anafLookup(cleanedCif);
      if (res.data?.data) {
        const d = res.data.data;
        onClose();
        onPrefillCreate({
          type: 'company',
          cui: d.cui || cleanedCif,
          name: d.name || '',
          address: d.address || null,
          city: d.city || null,
          county: d.county || null,
          vatCode: d.vatCode || null,
          isVatPayer: d.isVatPayer ?? false,
          registrationNumber: d.registrationNumber || null,
        });
      } else {
        showToast.error(t('clients.anafLookupError'));
      }
    } catch {
      showToast.error(t('clients.anafLookupError'));
    } finally {
      setAnafLoading(false);
    }
  }

  const { data, isLoading } = useQuery({
    queryKey: ['clients-picker', debouncedSearch],
    queryFn: () => clientApi.list({ search: debouncedSearch || undefined, limit: 30 }).then((r) => r.data.data),
    enabled: visible,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const { data: registryData, isLoading: registryLoading } = useQuery({
    queryKey: ['registry-picker', debouncedSearch],
    queryFn: () => registryApi.search(debouncedSearch, 10).then((r) => r.data.data),
    enabled: visible && debouncedSearch.length >= 2,
  });

  const combinedData = useMemo(() => {
    const sections: { title: string; data: any[]; type: 'client' | 'registry' }[] = [];
    if (data && data.length > 0) {
      sections.push({ title: t('invoices.client'), data: data, type: 'client' });
    }
    if (registryData && registryData.length > 0 && onPrefillCreate) {
      sections.push({ title: t('invoices.registryResults'), data: registryData, type: 'registry' });
    }
    return sections;
  }, [data, registryData, onPrefillCreate, t]);

  const showCreate = !!onCreate && combinedData.length > 0;

  return (
    <FormModal
      visible={visible}
      title={t('invoices.selectClient')}
      onClose={onClose}
      bare
      footer={
        showCreate ? (
          <Button
            title={t('clients.addClient')}
            variant="secondary"
            icon="add-circle-outline"
            onPress={() => { onClose(); onCreate?.(); }}
          />
        ) : undefined
      }
    >
      <SearchInput value={search} onChangeText={setSearch} placeholder={t('invoices.clientSearchHint')} />
      {(isLoading || registryLoading) ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <FlashList
          data={combinedData}
          keyExtractor={(_item, i) => `section-${i}`}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: section }) => (
            <Section title={combinedData.length > 1 ? section.title : undefined} separatorInset={60} style={styles.section}>
              {section.type === 'client'
                ? section.data.map((c: Client) => (
                    <ListRow
                      key={c.id}
                      title={c.name}
                      subtitle={`${c.cui ? `CUI: ${c.cui}` : c.cnp ? `CNP: ${c.cnp}` : '-'}${c.city ? ` · ${c.city}` : ''}`}
                      leading={<Icon name="business-outline" size={iconSizes.lg} color={colors.primaryText} />}
                      onPress={() => onSelect(c)}
                    />
                  ))
                : section.data.map((r: RegistryCompany) => (
                    <ListRow
                      key={r.cod_unic}
                      title={r.denumire}
                      subtitle={`CUI: ${r.cod_unic}${r.nume_judet ? ` · ${r.localitate || r.nume_judet}` : ''}`}
                      leading={
                        lookupCui === r.cod_unic ? (
                          <ActivityIndicator size="small" color={colors.primary} />
                        ) : (
                          <Icon name="business-outline" size={iconSizes.lg} color={r.radiat ? colors.error : colors.success} />
                        )
                      }
                      trailing={
                        r.radiat ? (
                          <StatusPill label={t('invoices.registryDeregistered')} tone="error" />
                        ) : lookupCui === r.cod_unic ? null : (
                          <Icon name="add-circle-outline" size={iconSizes.lg} color={colors.primaryText} />
                        )
                      }
                      disabled={!!r.radiat || lookupCui === r.cod_unic}
                      onPress={() => handleRegistrySelect(r)}
                    />
                  ))}
            </Section>
          )}
          ListEmptyComponent={
            debouncedSearch.length < 2 ? (
              <ThemedText variant="secondary" style={styles.emptyText}>
                {t('clients.noClientsYet')}
              </ThemedText>
            ) : (
              <View style={styles.empty}>
                <Icon
                  name={isNumbersOnly ? 'search-outline' : 'person-add-outline'}
                  size={40}
                  color={colors.textTertiary}
                  style={styles.emptyIcon}
                />
                <ThemedText variant="secondary" style={styles.emptyMessage}>
                  {isNumbersOnly
                    ? t('clients.noClientFoundCif', { cif: debouncedSearch.trim() })
                    : t('clients.noClientFoundName', { name: debouncedSearch.trim() })}
                </ThemedText>
                {isNumbersOnly && onPrefillCreate ? (
                  <Button
                    title={t('clients.searchAnaf')}
                    variant="secondary"
                    icon="search-outline"
                    loading={anafLoading}
                    onPress={handleAnafLookup}
                  />
                ) : !isNumbersOnly && onPrefillCreate ? (
                  <Button
                    title={t('clients.createClient')}
                    variant="secondary"
                    icon="add-circle-outline"
                    onPress={() => { onClose(); onPrefillCreate({ name: debouncedSearch.trim() }); }}
                  />
                ) : null}
              </View>
            )
          }
        />
      )}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.lg },
  listContent: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  section: { marginBottom: spacing.sm },
  emptyText: { textAlign: 'center', marginTop: spacing.lg },
  empty: { alignItems: 'center', marginTop: spacing.xl, paddingHorizontal: spacing.lg },
  emptyIcon: { marginBottom: spacing.sm },
  emptyMessage: { textAlign: 'center', marginBottom: spacing.md },
});
