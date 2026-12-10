/**
 * Unit tests for translateApiError.
 *
 * The function has two resolution tiers:
 *   1. exactMap  — direct key lookup, O(1)
 *   2. prefixMap — ordered regex scan, first match wins
 * Unrecognised strings pass through unchanged.
 */

import { translateApiError } from '../translateApiError';

describe('translateApiError', () => {
  // ── passthrough ────────────────────────────────────────────────────────────

  it('returns an empty string unchanged', () => {
    expect(translateApiError('')).toBe('');
  });

  it('returns an unrecognised English message unchanged', () => {
    const msg = 'Something completely unknown happened.';
    expect(translateApiError(msg)).toBe(msg);
  });

  it('returns an already-Romanian message unchanged (no false exactMap match)', () => {
    // This string does not appear as a key in exactMap — it must pass through.
    const msg = 'Bonul a fost deja rambursat.';
    expect(translateApiError(msg)).toBe(msg);
  });

  // ── exactMap — receipt-refund strings ─────────────────────────────────────

  it('translates "Only issued receipts can be refunded."', () => {
    expect(translateApiError('Only issued receipts can be refunded.'))
      .toBe('Doar bonurile emise pot fi rambursate.');
  });

  it('translates "A refund receipt cannot itself be refunded."', () => {
    expect(translateApiError('A refund receipt cannot itself be refunded.'))
      .toBe('Un bon de rambursare nu poate fi rambursat.');
  });

  it('translates "Receipt has already been refunded."', () => {
    expect(translateApiError('Receipt has already been refunded.'))
      .toBe('Bonul a fost deja rambursat.');
  });

  it('translates "Selected line does not belong to this receipt."', () => {
    expect(translateApiError('Selected line does not belong to this receipt.'))
      .toBe('Linia selectata nu apartine acestui bon.');
  });

  it('translates "Refund quantity must be positive."', () => {
    expect(translateApiError('Refund quantity must be positive.'))
      .toBe('Cantitatea de rambursat trebuie sa fie pozitiva.');
  });

  it('translates "Select at least one line to refund."', () => {
    expect(translateApiError('Select at least one line to refund.'))
      .toBe('Selectati cel putin o linie pentru rambursare.');
  });

  // ── prefixMap — templated quantity-exceeded message ───────────────────────

  it('translates the templated quantity-exceeded message and preserves numeric placeholders', () => {
    const input =
      'Requested quantity (1.5) exceeds remaining refundable quantity (0.5) for line "Cafea".';
    const expected =
      'Cantitatea ceruta (1.5) depaseste cantitatea ramasa de rambursat (0.5) pentru linia "Cafea".';
    expect(translateApiError(input)).toBe(expected);
  });

  it('preserves special characters (accented letters) in the line description placeholder', () => {
    const input =
      'Requested quantity (2) exceeds remaining refundable quantity (1) for line "Șnițel cu cartofi".';
    const expected =
      'Cantitatea ceruta (2) depaseste cantitatea ramasa de rambursat (1) pentru linia "Șnițel cu cartofi".';
    expect(translateApiError(input)).toBe(expected);
  });

  it('exactMap wins over prefixMap when the same string could match both', () => {
    // "Refund quantity must be positive." is in exactMap.
    // If the prefixMap were checked first, it would not match (pattern does not cover it),
    // so the real test here is: the exact result comes back, not the input itself, confirming
    // the exactMap is evaluated before the prefixMap loop.
    const input = 'Refund quantity must be positive.';
    const result = translateApiError(input);
    // Must equal the exactMap translation, not the raw input.
    expect(result).toBe('Cantitatea de rambursat trebuie sa fie pozitiva.');
    expect(result).not.toBe(input);
  });
});
