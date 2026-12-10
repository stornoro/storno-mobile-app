import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export type PresetKey = 'currentMonth' | 'lastMonth' | 'currentYear' | 'allTime';

export interface DateRange {
  dateFrom: string;
  dateTo: string;
}

export function usePeriodSelector(defaultPreset: PresetKey = 'currentMonth') {
  const { t } = useTranslation();
  const [selectedPreset, setPreset] = useState<PresetKey>(defaultPreset);

  const presets = useMemo(
    () => [
      { label: t('dashboard.period.currentMonth'), shortLabel: t('dashboard.periodShort.currentMonth'), value: 'currentMonth' as PresetKey },
      { label: t('dashboard.period.lastMonth'), shortLabel: t('dashboard.periodShort.lastMonth'), value: 'lastMonth' as PresetKey },
      { label: t('dashboard.period.currentYear'), shortLabel: t('dashboard.periodShort.currentYear'), value: 'currentYear' as PresetKey },
      { label: t('dashboard.period.allTime'), shortLabel: t('dashboard.periodShort.allTime'), value: 'allTime' as PresetKey },
    ],
    [t],
  );

  const resolvedRange = useMemo((): DateRange | undefined => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();

    // Format from local calendar components. toISOString() would shift the day
    // in positive-UTC offsets (RO local midnight is the previous day in UTC),
    // pushing each month boundary back by one day.
    const fmt = (date: Date): string => {
      const yy = date.getFullYear();
      const mo = String(date.getMonth() + 1).padStart(2, '0');
      const da = String(date.getDate()).padStart(2, '0');
      return `${yy}-${mo}-${da}`;
    };

    switch (selectedPreset) {
      case 'currentMonth': {
        const from = new Date(y, m, 1);
        const to = new Date(y, m + 1, 0);
        return { dateFrom: fmt(from), dateTo: fmt(to) };
      }
      case 'lastMonth': {
        const from = new Date(y, m - 1, 1);
        const to = new Date(y, m, 0);
        return { dateFrom: fmt(from), dateTo: fmt(to) };
      }
      case 'currentYear':
        return { dateFrom: `${y}-01-01`, dateTo: `${y}-12-31` };
      case 'allTime':
        return undefined;
      default:
        return undefined;
    }
  }, [selectedPreset]);

  const displayLabel = useMemo(() => {
    const match = presets.find((p) => p.value === selectedPreset);
    return match?.label ?? '';
  }, [presets, selectedPreset]);

  return { selectedPreset, setPreset, presets, resolvedRange, displayLabel };
}
