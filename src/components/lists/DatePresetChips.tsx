import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from '../ui';
import { FilterGroup } from './FilterSheet';
import {
  FIXED_DATE_PRESETS,
  monthPreset,
  quarterPreset,
  type FixedDatePreset,
} from '../../utils/datePresets';
import { spacing } from '../../theme';

/** `all` is the reset of the date range, which the sheets already offer. */
const CHIP_PRESETS = FIXED_DATE_PRESETS.filter((p): p is Exclude<FixedDatePreset, 'all'> => p !== 'all');

const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

interface Props {
  /** The preset in force (`quarter:2025-3`, `thisWeek`, ...), or null for typed-in dates or none. */
  active: string | null;
  onSelect: (preset: string) => void;
  /** Adds the chosen-year rows: a quarter (T1 to T4) and a month. */
  specific?: boolean;
}

/** Period chips for the invoice list filter sheets. */
export function DatePresetChips({ active, onSelect, specific = false }: Props) {
  const { t } = useTranslation();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(() => {
    const y = Number(/^(?:quarter|month):(\d{4})-/.exec(active ?? '')?.[1]);
    return y || currentYear;
  });
  const years = useMemo(() => [currentYear, currentYear - 1, currentYear - 2, currentYear - 3], [currentYear]);
  const monthNames = MONTH_NUMBERS.map((m) => t(`invoices.datePresets.monthsShort.${m}`));

  return (
    <>
      <FilterGroup title={t('invoices.dateRangeAction')}>
        {CHIP_PRESETS.map((p) => (
          <Chip key={p} label={t(`invoices.datePresets.${p}`)} selected={active === p} onPress={() => onSelect(p)} />
        ))}
      </FilterGroup>
      {specific && (
        <FilterGroup title={t('invoices.datePresets.specific')}>
          <View style={styles.row}>
            {years.map((y) => (
              <Chip key={y} label={String(y)} selected={y === year} onPress={() => setYear(y)} />
            ))}
          </View>
          <View style={styles.row}>
            {[1, 2, 3, 4].map((q) => (
              <Chip
                key={q}
                label={t('invoices.datePresets.quarterShort', { quarter: q })}
                accessibilityLabel={t('invoices.datePresets.quarterOf', { quarter: q, year })}
                selected={active === quarterPreset(year, q)}
                onPress={() => onSelect(quarterPreset(year, q))}
              />
            ))}
          </View>
          <View style={styles.row}>
            {monthNames.map((name, i) => (
              <Chip
                key={name}
                label={name}
                selected={active === monthPreset(year, i + 1)}
                onPress={() => onSelect(monthPreset(year, i + 1))}
              />
            ))}
          </View>
        </FilterGroup>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, width: '100%' },
});
