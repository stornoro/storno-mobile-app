/**
 * Hermes ships no Intl.PluralRules. Without it i18next falls back to one/other only, so Romanian
 * printed "11 de facturi" where it should say "11 facturi". This installs the CLDR cardinal rules
 * for the two languages the app has, only when the engine lacks a working Intl.PluralRules.
 */

type Category = 'one' | 'few' | 'other';

/** Romanian: one = 1; few = 0, a fraction, or n % 100 in 2..19 (2, 11, 102, 119); other = the rest. */
export function romanianCategory(n: number): Category {
  const abs = Math.abs(n);
  const integer = Number.isInteger(abs);
  if (integer && abs === 1) return 'one';
  const mod100 = abs % 100;
  if (!integer || abs === 0 || (mod100 >= 2 && mod100 <= 19)) return 'few';
  return 'other';
}

export function englishCategory(n: number): Category {
  return Math.abs(n) === 1 ? 'one' : 'other';
}

class SimplePluralRules {
  private readonly locale: 'ro' | 'en';

  constructor(locales?: string | string[]) {
    const first = (Array.isArray(locales) ? locales[0] : locales) ?? 'en';
    this.locale = first.toLowerCase().startsWith('ro') ? 'ro' : 'en';
  }

  select(n: number): Category {
    return this.locale === 'ro' ? romanianCategory(Number(n)) : englishCategory(Number(n));
  }

  resolvedOptions() {
    return {
      locale: this.locale,
      type: 'cardinal',
      pluralCategories: this.locale === 'ro' ? ['one', 'few', 'other'] : ['one', 'other'],
    };
  }

  static supportedLocalesOf(locales: string | string[]): string[] {
    return (Array.isArray(locales) ? locales : [locales]).filter((l) => /^(ro|en)\b/i.test(l));
  }
}

function works(): boolean {
  try {
    return typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function' && new Intl.PluralRules('ro').select(11) === 'few';
  } catch {
    return false;
  }
}

export function installPluralRules(): void {
  if (works()) return;
  const g = globalThis as { Intl?: object };
  if (!g.Intl) g.Intl = {};
  Object.defineProperty(g.Intl, 'PluralRules', { value: SimplePluralRules, configurable: true, writable: true });
}
