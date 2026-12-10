import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FormModal } from './FormModal';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { SearchInput } from '../ui/SearchInput';
import { ThemedText } from '../ui/ThemedText';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface PickerOption {
  value: string;
  label: string;
  subtitle?: string;
}

export interface PickerSheetProps {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selected?: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
  /** Adds a first "none" row that calls onClear. */
  clearLabel?: string;
  onClear?: () => void;
  /** Shown when there are no options. */
  emptyLabel?: string;
  /** Filters the options by label as the user types. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Extra content under the list, for example an "add new" row. */
  extra?: React.ReactNode;
}

/** One list of options in a bottom sheet: the single picker used by every form (series, currency, unit, VAT, county, payment method...). */
export function PickerSheet({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  clearLabel,
  onClear,
  emptyLabel,
  searchable,
  searchPlaceholder,
  extra,
}: PickerSheetProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
  }, [options, query]);

  const check = <Icon name="checkmark" size={iconSizes.lg} color={colors.primary} />;

  return (
    <FormModal
      visible={visible}
      title={title}
      onClose={() => {
        setQuery('');
        onClose();
      }}
      closeLabel={t('common.close')}
      compact={!searchable && options.length <= 8}
    >
      {searchable ? (
        <View style={styles.search}>
          <SearchInput value={query} onChangeText={setQuery} placeholder={searchPlaceholder ?? t('common.search')} />
        </View>
      ) : null}
      {options.length === 0 && !onClear ? (
        <ThemedText variant="secondary" style={styles.empty}>
          {emptyLabel ?? t('common.noData')}
        </ThemedText>
      ) : (
        <Section>
          {onClear && clearLabel ? (
            <ListRow
              key="__clear"
              title={clearLabel}
              trailing={selected ? null : check}
              onPress={() => {
                setQuery('');
                onClear();
              }}
            />
          ) : null}
          {shown.map((o) => (
            <ListRow
              key={o.value}
              title={o.label}
              subtitle={o.subtitle}
              trailing={o.value === selected ? check : null}
              onPress={() => {
                setQuery('');
                onSelect(o.value);
              }}
              accessibilityLabel={o.label}
            />
          ))}
        </Section>
      )}
      {extra}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  search: { marginHorizontal: -spacing.md, marginBottom: spacing.xs },
  empty: { textAlign: 'center', marginTop: spacing.lg },
});
