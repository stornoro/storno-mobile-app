import {
  bandScale,
  barRects,
  bestIndex,
  compactAmount,
  formatPercent,
  formatSigned,
  lineScale,
  linePoints,
  monthLongLabel,
  monthShortLabel,
  priceHeadline,
  priceWatchAsItem,
  riseStreak,
} from '../insights';
import type { PriceTrends, PriceWatch } from '../../types';

describe('bandScale', () => {
  it('keeps zero inside the band and maps the extremes to the edges', () => {
    const s = bandScale([10, 30], 20, 120);
    expect(s.zeroY).toBe(120);
    expect(s.y(30)).toBe(20);
    expect(s.y(10)).toBeCloseTo(120 - (10 / 30) * 100);
  });

  it('puts zero above the bottom when values are negative', () => {
    const s = bandScale([-10, 30], 0, 80);
    expect(s.y(30)).toBe(0);
    expect(s.y(-10)).toBe(80);
    expect(s.zeroY).toBeCloseTo(60);
  });

  it('does not divide by zero for all-zero input', () => {
    const s = bandScale([0, 0], 0, 100);
    expect(Number.isFinite(s.zeroY)).toBe(true);
  });
});

describe('barRects', () => {
  it('grows positive bars up and negative bars down from the zero line', () => {
    const s = bandScale([-5, 10], 0, 150);
    const [neg, pos] = barRects([-5, 10], 100, s);
    expect(pos!.y + pos!.height).toBeCloseTo(s.zeroY);
    expect(neg!.y).toBeCloseTo(s.zeroY);
    expect(neg!.height).toBeCloseTo(50);
  });

  it('gives a zero value no bar and a tiny value a visible one', () => {
    const s = bandScale([0, 0.0001, 1000], 0, 100);
    const [zero, tiny] = barRects([0, 0.0001, 1000], 90, s, 0.3, 1);
    expect(zero!.height).toBe(0);
    expect(tiny!.height).toBe(1);
  });

  it('spreads columns across the width', () => {
    const s = bandScale([1, 1, 1, 1], 0, 10);
    const rects = barRects([1, 1, 1, 1], 100, s, 0);
    expect(rects.map((r) => r.x)).toEqual([0, 25, 50, 75]);
    expect(rects[0]!.width).toBe(25);
  });
});

describe('line charts', () => {
  it('pads the band so the extremes do not touch the edges', () => {
    const s = lineScale([10, 20], 0, 100);
    expect(s.y(20)).toBeGreaterThan(0);
    expect(s.y(10)).toBeLessThan(100);
  });

  it('handles a flat series', () => {
    const s = lineScale([5, 5, 5], 0, 100);
    expect(s.y(5)).toBeCloseTo(50);
  });

  it('insets the first and last point', () => {
    const s = lineScale([1, 2, 3], 0, 100);
    const pts = linePoints([1, 2, 3], 200, s, 10);
    expect(pts.map((p) => p.x)).toEqual([10, 100, 190]);
    expect(linePoints([1], 200, s)[0]!.x).toBe(100);
  });
});

describe('formatting', () => {
  it('compacts amounts for chart labels', () => {
    expect(compactAmount(950)).toBe('950');
    expect(compactAmount(1250)).toBe('1.3k');
    expect(compactAmount(12400)).toBe('12k');
    expect(compactAmount(2_500_000)).toBe('2.5M');
    expect(compactAmount(-4200)).toBe('-4.2k');
    expect(compactAmount(1250, 'ro-RO')).toBe('1,3k');
  });

  it('formats percents and signed numbers', () => {
    expect(formatPercent(6.24)).toBe('6.2%');
    expect(formatPercent(6.24, 'ro-RO')).toBe('6,2%');
    expect(formatPercent(6.2, 'en-GB', true)).toBe('+6.2%');
    expect(formatPercent(-3, 'en-GB', true)).toBe('-3%');
    expect(formatPercent(0, 'en-GB', true)).toBe('0%');
    expect(formatSigned(4.5)).toBe('+4.5');
  });

  it('names months in the given locale from YYYY-MM', () => {
    expect(monthShortLabel('2026-03', 'en-GB')).toBe('Mar');
    expect(monthShortLabel('2026-03', 'en-GB', true)).toBe('Mar 26');
    expect(monthLongLabel('2026-03', 'en-GB')).toBe('March 2026');
    expect(monthShortLabel('oops')).toBe('oops');
  });
});

describe('series helpers', () => {
  it('finds the best month, ignoring empty ones', () => {
    expect(bestIndex([0, 0])).toBe(-1);
    expect(bestIndex([5, 9, 3])).toBe(1);
    expect(bestIndex([9, 9])).toBe(1);
  });

  it('counts the rising run that ends the series', () => {
    expect(riseStreak([5, 4, 5, 6, 7])).toBe(3);
    expect(riseStreak([5, 6, 6])).toBe(0);
    expect(riseStreak([])).toBe(0);
  });
});

describe('price headline', () => {
  const base: PriceTrends = { items: [{} as never], up: 1, down: 0, stable: 0, avgChangePercent: 6.2 };

  it('reads the direction from the weighted average', () => {
    expect(priceHeadline(base)).toEqual({ kind: 'up', percent: 6.2 });
    expect(priceHeadline({ ...base, avgChangePercent: -2 })).toEqual({ kind: 'down', percent: 2 });
    expect(priceHeadline({ ...base, avgChangePercent: 0.2 })).toEqual({ kind: 'stable' });
  });

  it('has no headline without an average or items', () => {
    expect(priceHeadline({ ...base, avgChangePercent: null })).toEqual({ kind: 'none' });
    expect(priceHeadline({ ...base, items: [] })).toEqual({ kind: 'none' });
  });
});

describe('priceWatchAsItem', () => {
  const watch: PriceWatch = {
    hash: 'h1', name: 'Diesel', currency: 'RON', unitPrice: '7.50', previousPrice: '7.00',
    month: '2026-12', previousMonth: '2026-11', changePercent: 7.1, quantity: 100, impact: '50.00',
    history: [
      { month: '2026-10', unitPrice: '6.90', quantity: 90 },
      { month: '2026-11', unitPrice: '7.00', quantity: 80 },
      { month: '2026-12', unitPrice: '7.50', quantity: 100 },
    ],
  };

  it('turns the watch into a trend item and finds the unit', () => {
    const item = priceWatchAsItem(watch, [{ hash: 'h1', unit: 'l' } as never]);
    expect(item).toMatchObject({ firstPrice: '6.90', lastPrice: '7.50', unit: 'l', direction: 'up', firstMonth: '2026-10' });
    expect(item.history).toHaveLength(3);
  });
});
