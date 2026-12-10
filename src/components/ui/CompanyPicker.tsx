import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { SearchInput } from './SearchInput';
import { ThemedText } from './ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface Company {
  id: string;
  name: string;
  cif: number | string;
  isIndividual?: boolean;
}

interface Props {
  companies: Company[];
  selected: string[];
  onToggle: (companyId: string) => void;
  disabled?: boolean;
}

/** Checklist of companies. Meant to sit directly inside a `Section`: rows, no cards of its own. */
export function CompanyPicker({ companies, selected, onToggle, disabled }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return companies;
    const q = search.trim().toLowerCase();
    return companies.filter((c) => c.name.toLowerCase().includes(q) || String(c.cif).includes(q));
  }, [companies, search]);

  return (
    <View>
      {companies.length > 5 && (
        <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} accessibilityLabel={t('common.search')} />
      )}

      {selected.length > 0 && (
        <ThemedText variant="footnote" color="primary" style={styles.count}>
          {t('team.companiesSelected', { count: selected.length })}
        </ThemedText>
      )}

      {filtered.map((company, i) => {
        const checked = selected.includes(company.id);
        return (
          <React.Fragment key={company.id}>
            {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
            <ListRow
              title={company.name}
              subtitle={`${company.isIndividual ? 'CNP' : 'CIF'}: ${company.cif}`}
              leading={
                <Icon
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={iconSizes.lg}
                  color={checked ? colors.primary : colors.textTertiary}
                />
              }
              onPress={() => onToggle(company.id)}
              disabled={disabled}
              accessibilityLabel={company.name}
            />
          </React.Fragment>
        );
      })}

      {filtered.length === 0 && search.length > 0 && (
        <ThemedText variant="secondary" style={styles.noResults}>{t('common.noResults')}</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  count: { marginHorizontal: spacing.md, marginTop: spacing.xs },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  noResults: { textAlign: 'center', paddingVertical: spacing.md },
});
