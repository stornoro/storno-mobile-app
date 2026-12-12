import { installPluralRules } from './pluralRules';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ro from './ro';
import en from './en';

export const SUPPORTED_LANGUAGES = [
  { code: 'ro', label: 'Romana' },
  { code: 'en', label: 'English' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

// Before init: i18next reads Intl.PluralRules to pick _one / _few / _other.
installPluralRules();

i18n.use(initReactI18next).init({
  resources: {
    ro: { translation: ro },
    en: { translation: en },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
