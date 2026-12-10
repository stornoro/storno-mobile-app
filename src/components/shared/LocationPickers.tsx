import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CountryOption, CountyOption } from '../../api/invoiceDefaults';
import { registryApi, type CityOption } from '../../api/companyRegistry';
import { FormModal } from './FormModal';
import { PickerSheet } from './PickerSheet';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { SearchInput } from '../ui/SearchInput';
import { ThemedText } from '../ui/ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export function CountryPickerModal({ visible, countries, selectedCode, onClose, onSelect }: {
  visible: boolean;
  countries: CountryOption[];
  selectedCode: string;
  onClose: () => void;
  onSelect: (country: CountryOption) => void;
}) {
  const { t } = useTranslation();
  return (
    <PickerSheet
      visible={visible}
      title={t('clients.selectCountry')}
      searchable
      options={countries.map((c) => ({ value: c.code, label: c.label, subtitle: c.code }))}
      selected={selectedCode}
      onClose={onClose}
      onSelect={(code) => {
        const found = countries.find((c) => c.code === code);
        if (found) onSelect(found);
      }}
    />
  );
}

export function CountyPickerModal({ visible, counties, selectedCode, onClose, onSelect }: {
  visible: boolean;
  counties: CountyOption[];
  selectedCode: string;
  onClose: () => void;
  onSelect: (county: CountyOption) => void;
}) {
  const { t } = useTranslation();
  return (
    <PickerSheet
      visible={visible}
      title={t('clients.selectCounty')}
      searchable
      options={counties.map((c) => ({ value: c.code, label: c.label, subtitle: c.code }))}
      selected={selectedCode}
      onClose={onClose}
      onSelect={(code) => {
        const found = counties.find((c) => c.code === code);
        if (found) onSelect(found);
      }}
    />
  );
}

/** Cities come from the registry per county and per search text, so this list loads as the user types. */
export function CityPickerModal({ visible, county, selectedCity, onClose, onSelect }: {
  visible: boolean;
  county: string;
  selectedCity: string;
  onClose: () => void;
  onSelect: (city: CityOption) => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!visible) { setSearch(''); setDebouncedSearch(''); }
  }, [visible]);

  useEffect(() => {
    timerRef.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timerRef.current);
  }, [search]);

  const { data: cities, isLoading } = useQuery({
    queryKey: ['cities', county, debouncedSearch],
    queryFn: () => registryApi.cities(county, debouncedSearch).then((r) => r.data.data),
    enabled: visible && county.length > 0,
  });

  return (
    <FormModal visible={visible} title={t('clients.selectCity')} onClose={onClose} closeLabel={t('common.close')} bare>
      <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} />
      {isLoading ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <View style={styles.list}>
          <FlashList
            data={cities ?? []}
            keyExtractor={(item, index) => `${item.value}-${index}`}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
            renderItem={({ item }) => (
              <View style={{ backgroundColor: colors.surface }}>
                <ListRow
                  title={item.label}
                  trailing={item.value === selectedCity ? <Icon name="checkmark" size={iconSizes.lg} color={colors.primary} /> : null}
                  onPress={() => onSelect(item)}
                />
              </View>
            )}
            ListEmptyComponent={
              <ThemedText variant="secondary" style={styles.empty}>
                {t('common.noResults')}
              </ThemedText>
            }
          />
        </View>
      )}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.lg },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.lg },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  empty: { textAlign: 'center', marginTop: spacing.lg },
});
