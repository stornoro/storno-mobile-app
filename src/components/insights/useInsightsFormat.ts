import { useTranslation } from 'react-i18next';
import { formatMoney } from '../../utils/money';
import { formatDate } from '../../utils/date';
import {
  compactAmount,
  formatPercent,
  formatSigned,
  monthLongLabel,
  monthShortLabel,
} from '../../utils/insights';

/** Number, date and month formatting shared by the insight sections, in the active language. */
export function useInsightsFormat() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('ro') ? 'ro-RO' : 'en-GB';

  return {
    t,
    locale,
    money: (value: string | number, currency: string) => formatMoney(value, currency),
    compact: (value: number) => compactAmount(value, locale),
    percent: (value: number) => formatPercent(value, locale),
    signedPercent: (value: number) => formatPercent(value, locale, true),
    number: (value: number, digits = 1) => value.toLocaleString(locale, { maximumFractionDigits: digits }),
    daysText: (value: number) => t('insights.days', { n: formatSigned(value, locale) }),
    monthShort: (ym: string, withYear = false) => monthShortLabel(ym, locale, withYear),
    monthLong: (ym: string) => monthLongLabel(ym, locale),
    date: formatDate,
  };
}
