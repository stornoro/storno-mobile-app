import type { PriceTrendItem, PriceTrends, PriceWatch, InsightsTopItem } from '../types';

export interface ValueScale {
  /** Y of the zero line. */
  zeroY: number;
  /** Y for a value. */
  y: (value: number) => number;
  min: number;
  max: number;
}

/**
 * Maps values onto a vertical band from `top` to `bottom`. Zero is always inside the band,
 * so bars of negative values (credit notes, early payments) hang below the zero line.
 */
export function bandScale(values: number[], top: number, bottom: number): ValueScale {
  const finite = values.filter((v) => Number.isFinite(v));
  let min = Math.min(0, ...finite);
  let max = Math.max(0, ...finite);
  if (max === min) max = min + 1;
  const span = max - min;
  const y = (v: number) => bottom - ((v - min) / span) * (bottom - top);
  return { zeroY: y(0), y, min, max };
}

/** Scale for a line: the band hugs the data, with a little room above and below. */
export function lineScale(values: number[], top: number, bottom: number): ValueScale {
  const finite = values.filter((v) => Number.isFinite(v));
  let min = Math.min(...finite);
  let max = Math.max(...finite);
  if (!finite.length) { min = 0; max = 1; }
  if (max === min) { min -= 1; max += 1; }
  const pad = (max - min) * 0.12;
  min -= pad;
  max += pad;
  const y = (v: number) => bottom - ((v - min) / (max - min)) * (bottom - top);
  return { zeroY: y(0), y, min, max };
}

export interface BarRect { x: number; y: number; width: number; height: number }

/** One column per value across `width`, with `gap` as a share of the column. Bars start at the zero line. */
export function barRects(values: number[], width: number, scale: ValueScale, gap = 0.3, minHeight = 1): BarRect[] {
  const n = values.length;
  if (!n) return [];
  const col = width / n;
  const barWidth = col * (1 - gap);
  return values.map((v, i) => {
    const target = scale.y(v);
    const height = Math.max(Math.abs(scale.zeroY - target), v === 0 ? 0 : minHeight);
    const y = v >= 0 ? scale.zeroY - height : scale.zeroY;
    return { x: i * col + (col - barWidth) / 2, y, width: barWidth, height };
  });
}

/** Evenly spaced points for a line chart, inset so the end markers are not clipped. */
export function linePoints(values: number[], width: number, scale: ValueScale, inset = 8): { x: number; y: number }[] {
  const n = values.length;
  const usable = Math.max(0, width - inset * 2);
  return values.map((v, i) => ({
    x: n === 1 ? width / 2 : inset + (i / (n - 1)) * usable,
    y: scale.y(v),
  }));
}

export function pointsToString(points: { x: number; y: number }[]): string {
  return points.map((p) => `${round(p.x)},${round(p.y)}`).join(' ');
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** "1,2k", "3,4M" for chart labels; small values keep their integer form. */
export function compactAmount(value: number, locale = 'en-GB'): string {
  const abs = Math.abs(value);
  const fmt = (n: number, suffix: string) =>
    `${n.toLocaleString(locale, { maximumFractionDigits: 1 })}${suffix}`;
  if (abs >= 1_000_000) return fmt(value / 1_000_000, 'M');
  if (abs >= 10_000) return fmt(Math.round(value / 1000), 'k');
  if (abs >= 1_000) return fmt(value / 1000, 'k');
  return value.toLocaleString(locale, { maximumFractionDigits: 0 });
}

export function formatPercent(value: number, locale = 'en-GB', signed = false): string {
  const n = value.toLocaleString(locale, {
    maximumFractionDigits: 1,
    ...(signed ? { signDisplay: 'exceptZero' as const } : null),
  });
  return `${n}%`;
}

export function formatSigned(value: number, locale = 'en-GB', digits = 1): string {
  return value.toLocaleString(locale, { maximumFractionDigits: digits, signDisplay: 'exceptZero' as const });
}

/** Below this a price counts as unchanged in the headline. */
const STABLE_PERCENT = 0.5;

export type PriceHeadline =
  | { kind: 'up' | 'down'; percent: number }
  | { kind: 'stable' }
  | { kind: 'none' };

export function priceHeadline(prices: PriceTrends): PriceHeadline {
  const avg = prices.avgChangePercent;
  if (avg === null || !prices.items.length) return { kind: 'none' };
  if (Math.abs(avg) < STABLE_PERCENT) return { kind: 'stable' };
  return { kind: avg > 0 ? 'up' : 'down', percent: Math.abs(avg) };
}

/** Shapes the older single-item price watch like one trend item, for servers without `prices`. */
export function priceWatchAsItem(watch: PriceWatch, topItems: InsightsTopItem[]): PriceTrendItem {
  const first = watch.history[0];
  const unit = topItems.find((i) => i.hash === watch.hash)?.unit ?? null;
  return {
    hash: watch.hash,
    name: watch.name,
    unit,
    currency: watch.currency,
    firstMonth: first?.month ?? watch.previousMonth,
    firstPrice: first?.unitPrice ?? watch.previousPrice,
    lastMonth: watch.month,
    lastPrice: watch.unitPrice,
    changePercent: watch.changePercent,
    lastChangePercent: watch.changePercent,
    direction: watch.changePercent > 0 ? 'up' : watch.changePercent < 0 ? 'down' : 'stable',
    history: watch.history.map((h) => ({ month: h.month, unitPrice: h.unitPrice })),
  };
}

/** The 12 months arrive as YYYY-MM. */
export function monthParts(ym: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})/.exec(ym);
  return m ? { year: Number(m[1]), month: Number(m[2]) } : { year: NaN, month: NaN };
}

/** "Mar" or "Mar 26" from YYYY-MM, in the given locale. */
export function monthShortLabel(ym: string, locale = 'en-GB', withYear = false): string {
  const { year, month } = monthParts(ym);
  if (Number.isNaN(year)) return ym;
  const d = new Date(Date.UTC(year, month - 1, 1, 12));
  const short = d.toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }).replace('.', '');
  return withYear ? `${short} ${String(year).slice(2)}` : short;
}

/** "March 2026" from YYYY-MM, in the given locale. */
export function monthLongLabel(ym: string, locale = 'en-GB'): string {
  const { year, month } = monthParts(ym);
  if (Number.isNaN(year)) return ym;
  return new Date(Date.UTC(year, month - 1, 1, 12))
    .toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Index of the largest positive value, or -1 when there is none. */
export function bestIndex(values: number[]): number {
  let idx = -1;
  values.forEach((v, i) => {
    if (v > 0 && (idx < 0 || v >= values[idx]!)) idx = i;
  });
  return idx;
}

/** How many months in a row, ending with the last one, the value went up. */
export function riseStreak(values: number[]): number {
  let n = 0;
  for (let i = values.length - 1; i > 0 && values[i]! > values[i - 1]!; i--) n++;
  return n;
}
