/**
 * Unit tests for money utility functions.
 *
 * formatMoney  — formats a number/string amount with Romanian locale separators
 * formatNumber — formats a plain integer with Romanian locale separators
 * sanitizeDecimal — strips non-numeric characters, collapses multiple decimal points
 */

import { formatMoney, formatNumber, sanitizeDecimal, formatVatRate } from '../money';

describe('formatMoney', () => {
  it('formats zero as "0,00 RON"', () => {
    expect(formatMoney(0)).toBe('0,00 RON');
  });

  it('formats a large number with thousands separator and two decimal places', () => {
    // Allow for a non-breaking space between the formatted number and the currency symbol
    // as produced by the ro-RO locale on some environments.
    expect(formatMoney(1234.5)).toMatch(/1\.234,50.*RON/);
  });

  it('formats NaN as "0,00 RON"', () => {
    expect(formatMoney(NaN)).toBe('0,00 RON');
  });

  it('accepts a string amount and respects the given currency', () => {
    const result = formatMoney('99.99', 'EUR');
    expect(typeof result).toBe('string');
    expect(result).toMatch(/99,99/);
    expect(result).toMatch(/EUR/);
  });

  it('uses RON as the default currency', () => {
    expect(formatMoney(10)).toMatch(/RON/);
  });
});

describe('formatNumber', () => {
  it('formats an integer with digit-group separators', () => {
    const result = formatNumber(1234567);
    // ro-RO uses "." as the thousands separator → "1.234.567"
    // Some environments may use a space — either way the digits must be present.
    expect(result).toMatch(/1.234.567|1 234 567/);
  });
});

describe('sanitizeDecimal', () => {
  it('converts a comma decimal separator to a dot', () => {
    expect(sanitizeDecimal('12,50')).toBe('12.50');
  });

  it('strips non-numeric and non-separator characters', () => {
    expect(sanitizeDecimal('abc12.5xy')).toBe('12.5');
  });

  it('collapses multiple decimal points, keeping only the first', () => {
    expect(sanitizeDecimal('1.2.3')).toBe('1.23');
  });

  it('returns an empty string for empty input', () => {
    expect(sanitizeDecimal('')).toBe('');
  });
});

describe('formatVatRate', () => {
  it('drops trailing zeros', () => {
    expect(formatVatRate('21.00', 'ro')).toBe('21%');
    expect(formatVatRate(9, 'en')).toBe('9%');
  });

  it('uses the decimal separator of the UI language', () => {
    expect(formatVatRate('5.50', 'ro')).toBe('5,5%');
    expect(formatVatRate('5.50', 'en')).toBe('5.5%');
  });

  it('falls back to 0% for missing values', () => {
    expect(formatVatRate(null)).toBe('0%');
  });
});
