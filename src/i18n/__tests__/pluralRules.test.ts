import i18next from 'i18next';
import { englishCategory, installPluralRules, romanianCategory } from '../pluralRules';

describe('plural rules', () => {
  it('follows CLDR for Romanian', () => {
    expect([1, 0, 2, 11, 19, 20, 21, 101, 102, 119, 120, 1.5].map(romanianCategory)).toEqual([
      'one', 'few', 'few', 'few', 'few', 'other', 'other', 'other', 'few', 'few', 'other', 'few',
    ]);
  });

  it('keeps English to one and other', () => {
    expect([1, 0, 2, 11].map(englishCategory)).toEqual(['one', 'other', 'other', 'other']);
  });

  it('makes i18next pick _few in Romanian when the engine has no Intl.PluralRules', async () => {
    const original = Intl.PluralRules;
    // what Hermes looks like
    Object.defineProperty(Intl, 'PluralRules', { value: undefined, configurable: true, writable: true });
    try {
      installPluralRules();
      const i18n = i18next.createInstance();
      await i18n.init({
        lng: 'ro',
        resources: { ro: { translation: { n_one: 'o factură', n_few: '{{count}} facturi', n_other: '{{count}} de facturi' } } },
      });
      expect([1, 11, 20].map((count) => i18n.t('n', { count }))).toEqual(['o factură', '11 facturi', '20 de facturi']);
    } finally {
      Object.defineProperty(Intl, 'PluralRules', { value: original, configurable: true, writable: true });
    }
  });
});
