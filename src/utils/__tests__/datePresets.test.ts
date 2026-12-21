/**
 * Unit tests for the invoice list period presets. The clock is passed in, so every case names
 * its own "today". Dates are invented calendar days.
 */

import { monthPreset, parseIsoDate, quarterPreset, resolveDatePreset } from '../datePresets';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 14, 30);
const range = (preset: string, now: Date) => resolveDatePreset(preset, now);

describe('days', () => {
  it('today and yesterday', () => {
    expect(range('today', at(2026, 3, 15))).toEqual({ from: '2026-03-15', to: '2026-03-15' });
    expect(range('yesterday', at(2026, 3, 15))).toEqual({ from: '2026-03-14', to: '2026-03-14' });
  });

  it('yesterday crosses the month and the year', () => {
    expect(range('yesterday', at(2026, 3, 1))).toEqual({ from: '2026-02-28', to: '2026-02-28' });
    expect(range('yesterday', at(2026, 1, 1))).toEqual({ from: '2025-12-31', to: '2025-12-31' });
  });

  it('keeps the local day just after midnight', () => {
    expect(range('today', new Date(2026, 5, 10, 0, 5))).toEqual({ from: '2026-06-10', to: '2026-06-10' });
  });

  it('last 7, 30 and 90 days end today and count today', () => {
    expect(range('last7Days', at(2026, 3, 15))).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(range('last30Days', at(2026, 3, 15))).toEqual({ from: '2026-02-14', to: '2026-03-15' });
    expect(range('last90Days', at(2026, 3, 15))).toEqual({ from: '2025-12-16', to: '2026-03-15' });
  });

  it('counts days across the clock change in March', () => {
    expect(range('last7Days', at(2026, 3, 30))).toEqual({ from: '2026-03-24', to: '2026-03-30' });
  });
});

describe('weeks start on Monday', () => {
  it('on a Wednesday', () => {
    // 2026-03-11 is a Wednesday.
    expect(range('thisWeek', at(2026, 3, 11))).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(range('lastWeek', at(2026, 3, 11))).toEqual({ from: '2026-03-02', to: '2026-03-08' });
  });

  it('on a Monday the week has just begun', () => {
    expect(range('thisWeek', at(2026, 3, 9))).toEqual({ from: '2026-03-09', to: '2026-03-15' });
  });

  it('on a Sunday it is the last day of the week', () => {
    expect(range('thisWeek', at(2026, 3, 15))).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(range('lastWeek', at(2026, 3, 15))).toEqual({ from: '2026-03-02', to: '2026-03-08' });
  });

  it('crosses the year', () => {
    // 2026-01-01 is a Thursday.
    expect(range('thisWeek', at(2026, 1, 1))).toEqual({ from: '2025-12-29', to: '2026-01-04' });
    expect(range('lastWeek', at(2026, 1, 1))).toEqual({ from: '2025-12-22', to: '2025-12-28' });
  });
});

describe('months', () => {
  it('this month ends on its last day', () => {
    expect(range('thisMonth', at(2026, 3, 15))).toEqual({ from: '2026-03-01', to: '2026-03-31' });
    expect(range('thisMonth', at(2028, 2, 10))).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('last month on the 31st is the whole previous month', () => {
    expect(range('lastMonth', at(2026, 3, 31))).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });

  it('last month in January is December of the year before', () => {
    expect(range('lastMonth', at(2026, 1, 20))).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });

  it('a chosen month, including a leap February', () => {
    expect(range(monthPreset(2025, 3), at(2026, 6, 1))).toEqual({ from: '2025-03-01', to: '2025-03-31' });
    expect(range(monthPreset(2024, 2), at(2026, 6, 1))).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(range(monthPreset(2025, 12), at(2026, 6, 1))).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });

  it('rejects a month outside 1 to 12', () => {
    expect(range('month:2025-13', at(2026, 6, 1))).toBeNull();
    expect(range('month:2025-00', at(2026, 6, 1))).toBeNull();
  });
});

describe('quarters', () => {
  it.each([
    [1, '2026-01-01', '2026-03-31'],
    [3, '2026-03-31', '2026-03-31'],
    [4, '2026-04-01', '2026-06-30'],
    [6, '2026-06-30', '2026-06-30'],
    [7, '2026-07-01', '2026-09-30'],
    [10, '2026-10-01', '2026-12-31'],
  ])('month %i is in the quarter that ends on a boundary', (month, _from, to) => {
    expect(range('thisQuarter', at(2026, month, 5))!.to).toBe(to);
  });

  it('this quarter starts on the first day of its first month', () => {
    expect(range('thisQuarter', at(2026, 5, 20))).toEqual({ from: '2026-04-01', to: '2026-06-30' });
  });

  it('last quarter', () => {
    expect(range('lastQuarter', at(2026, 5, 20))).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(range('lastQuarter', at(2026, 12, 31))).toEqual({ from: '2026-07-01', to: '2026-09-30' });
  });

  it('last quarter in the first quarter is the fourth of the year before', () => {
    expect(range('lastQuarter', at(2026, 1, 1))).toEqual({ from: '2025-10-01', to: '2025-12-31' });
    expect(range('lastQuarter', at(2026, 3, 31))).toEqual({ from: '2025-10-01', to: '2025-12-31' });
  });

  it('a chosen quarter of a chosen year', () => {
    const now = at(2026, 6, 1);
    expect(range(quarterPreset(2025, 1), now)).toEqual({ from: '2025-01-01', to: '2025-03-31' });
    expect(range(quarterPreset(2025, 2), now)).toEqual({ from: '2025-04-01', to: '2025-06-30' });
    expect(range(quarterPreset(2025, 3), now)).toEqual({ from: '2025-07-01', to: '2025-09-30' });
    expect(range(quarterPreset(2025, 4), now)).toEqual({ from: '2025-10-01', to: '2025-12-31' });
  });

  it('rejects a quarter outside 1 to 4', () => {
    expect(range('quarter:2025-5', at(2026, 6, 1))).toBeNull();
    expect(range('quarter:2025-0', at(2026, 6, 1))).toBeNull();
  });
});

describe('years and the rest', () => {
  it('this year and last year', () => {
    expect(range('thisYear', at(2026, 7, 4))).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(range('lastYear', at(2026, 7, 4))).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    expect(range('lastYear', at(2026, 1, 1))).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });

  it('all periods means no date filter', () => {
    expect(range('all', at(2026, 7, 4))).toEqual({ from: '', to: '' });
  });

  it('custom and unknown keys have no range', () => {
    expect(range('custom', at(2026, 7, 4))).toBeNull();
    expect(range('nonsense', at(2026, 7, 4))).toBeNull();
  });
});

describe('parseIsoDate', () => {
  it('gives local midnight of that day', () => {
    const d = parseIsoDate('2026-03-01');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 1, 0]);
  });
});
