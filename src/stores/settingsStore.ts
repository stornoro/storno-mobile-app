import { create } from 'zustand';
import { getLocales } from 'expo-localization';
import i18n from '../i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../i18n';
import { storage } from '../utils/storage';
import { STORAGE_KEYS } from '../utils/constants';

export type ThemePreference = 'system' | 'light' | 'dark';

interface SettingsState {
  serverHost: string | null;
  biometricEnabled: boolean;
  notificationsEnabled: boolean;
  language: LanguageCode;
  themePreference: ThemePreference;
  isInitialized: boolean;

  init: () => Promise<void>;
  setServerHost: (host: string) => Promise<void>;
  resetServerHost: () => Promise<void>;
  setBiometricEnabled: (enabled: boolean) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  serverHost: null,
  biometricEnabled: false,
  notificationsEnabled: true,
  language: 'en',
  themePreference: 'system',
  isInitialized: false,

  init: async () => {
    try {
      const [host, biometric, notifications, language, themePref] = await Promise.all([
        storage.get(STORAGE_KEYS.SERVER_HOST),
        storage.get(STORAGE_KEYS.BIOMETRIC_ENABLED),
        storage.get(STORAGE_KEYS.NOTIFICATIONS_ENABLED),
        storage.get(STORAGE_KEYS.LANGUAGE),
        storage.get(STORAGE_KEYS.THEME_PREFERENCE),
      ]);
      let lang: LanguageCode;
      if (language) {
        // Use stored preference
        const supportedCodes = SUPPORTED_LANGUAGES.map((l) => l.code) as readonly string[];
        lang = (supportedCodes.includes(language) ? language : 'en') as LanguageCode;
      } else {
        // First launch: detect device language
        const deviceLocale = getLocales()[0]?.languageCode ?? 'en';
        const supportedCodes = SUPPORTED_LANGUAGES.map((l) => l.code) as readonly string[];
        lang = (supportedCodes.includes(deviceLocale) ? deviceLocale : 'en') as LanguageCode;
      }
      i18n.changeLanguage(lang);
      const validThemes: ThemePreference[] = ['system', 'light', 'dark'];
      const theme: ThemePreference = validThemes.includes(themePref as ThemePreference)
        ? (themePref as ThemePreference)
        : 'system';
      set({
        serverHost: host,
        biometricEnabled: biometric === 'true',
        notificationsEnabled: notifications !== 'false', // default true
        language: lang,
        themePreference: theme,
        isInitialized: true,
      });
    } catch {
      set({ isInitialized: true });
    }
  },

  setServerHost: async (host: string) => {
    const normalized = host.replace(/\/+$/, '');
    await storage.set(STORAGE_KEYS.SERVER_HOST, normalized);
    set({ serverHost: normalized });
  },

  resetServerHost: async () => {
    await storage.remove(STORAGE_KEYS.SERVER_HOST);
    set({ serverHost: null });
  },

  setBiometricEnabled: async (enabled: boolean) => {
    await storage.set(STORAGE_KEYS.BIOMETRIC_ENABLED, String(enabled));
    set({ biometricEnabled: enabled });
  },

  setNotificationsEnabled: async (enabled: boolean) => {
    await storage.set(STORAGE_KEYS.NOTIFICATIONS_ENABLED, String(enabled));
    set({ notificationsEnabled: enabled });
  },

  setLanguage: async (lang: LanguageCode) => {
    await storage.set(STORAGE_KEYS.LANGUAGE, lang);
    i18n.changeLanguage(lang);
    set({ language: lang });
  },

  setThemePreference: async (pref: ThemePreference) => {
    await storage.set(STORAGE_KEYS.THEME_PREFERENCE, pref);
    set({ themePreference: pref });
  },
}));
