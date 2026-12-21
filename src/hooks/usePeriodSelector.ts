import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveDatePreset, toIsoDate } from '../utils/datePresets';
import { formatDate } from '../utils/date';

/**
 * A key of utils/datePresets (`thisMonth`, `quarter:2026-3`, `month:2026-03`, `all`, ...) or
 * `custom` for a range picked by hand.
 */
export type PresetKey = string;

export interface DateRange {
  dateFrom: string;
  dateTo: string;
}

/** The presets one tap away on the dashboard. Every other period is in the sheet. */
export const QUICK_PRESETS = ['thisMonth', 'lastMonth', 'thisYear', 'all'] as const;


export function usePeriodSelector(defaultPreset: PresetKey = 'thisMonth') {
  const { t, i18n } = useTranslation();
  const [selectedPreset, setSelectedPreset] = useState<PresetKey>(defaultPreset);
  const [customRange, setCustomRangeState] = useState<DateRange | null>(null);

  const setPreset = useCallback((preset: PresetKey) => setSelectedPreset(preset), []);

  /** Sets a hand-picked range. The two ends are put in order, so the range is never inverted. */
  const setCustomRange = useCallback((from: Date, to: Date) => {
    const [a, b] = from.getTime() <= to.getTime() ? [from, to] : [to, from];
    setCustomRangeState({ dateFrom: toIsoDate(a), dateTo: toIsoDate(b) });
    setSelectedPreset('custom');
  }, []);

  /** Undefined means no date filter (all time). */
  const resolvedRange = useMemo((): DateRange | undefined => {
    if (selectedPreset === 'custom') return customRange ?? undefined;
    const range = resolveDatePreset(selectedPreset);
    if (!range || !range.from || !range.to) return undefined;
    return { dateFrom: range.from, dateTo: range.to };
  }, [selectedPreset, customRange]);

  const displayLabel = useMemo(() => {
    if (selectedPreset === 'custom') {
      return customRange
        ? `${formatDate(customRange.dateFrom)} - ${formatDate(customRange.dateTo)}`
        : t('dashboard.period.custom');
    }
    if (selectedPreset === 'all') return t('dashboard.period.allTime');
    const parametric = /^(quarter|month):(\d{4})-(\d{1,2})$/.exec(selectedPreset);
    if (parametric) {
      const n = Number(parametric[3]);
      if (parametric[1] === 'quarter') return `${t('invoices.datePresets.quarterShort', { quarter: n })} ${parametric[2]}`;
      return `${t(`invoices.datePresets.monthsShort.${n}`)} ${parametric[2]}`;
    }
    return t(`invoices.datePresets.${selectedPreset}`);
  }, [selectedPreset, customRange, t, i18n.language]);

  return { selectedPreset, setPreset, customRange, setCustomRange, resolvedRange, displayLabel };
}
