/**
 * Tests for pickLocalizedMessage — the helper that picks a server-provided
 * gate message in the user's active locale, falling back through base
 * language → en → any first available entry.
 */

import { pickLocalizedMessage } from '../version';

describe('pickLocalizedMessage', () => {
  it('returns the exact-locale match when present', () => {
    const msg = { ro: 'Actualizeaza', en: 'Update', de: 'Aktualisieren' };
    expect(pickLocalizedMessage(msg, 'ro')).toBe('Actualizeaza');
    expect(pickLocalizedMessage(msg, 'en')).toBe('Update');
  });

  it('falls back to the base language when the regional variant is missing', () => {
    const msg = { en: 'Update', ro: 'Actualizeaza' };
    expect(pickLocalizedMessage(msg, 'en-US')).toBe('Update');
    expect(pickLocalizedMessage(msg, 'ro-RO')).toBe('Actualizeaza');
  });

  it('falls back to en when neither the requested locale nor its base exists', () => {
    const msg = { en: 'Update' };
    expect(pickLocalizedMessage(msg, 'fr-FR')).toBe('Update');
  });

  it('falls back to the first available entry when en is also missing', () => {
    const msg = { de: 'Aktualisieren' };
    expect(pickLocalizedMessage(msg, 'fr')).toBe('Aktualisieren');
  });

  it('returns null for an empty map', () => {
    expect(pickLocalizedMessage({}, 'en')).toBeNull();
  });

  it('returns null for null input so callers can treat absence uniformly', () => {
    expect(pickLocalizedMessage(null, 'en')).toBeNull();
    expect(pickLocalizedMessage(undefined, 'en')).toBeNull();
  });
});
