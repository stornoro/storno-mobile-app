import Constants from 'expo-constants';

export const DEFAULT_SERVER_HOST = Constants.expoConfig?.extra?.EXPO_PUBLIC_SERVER_HOST
  ?? process.env.EXPO_PUBLIC_SERVER_HOST
  ?? 'https://api.storno.ro';

export const DEFAULT_API_BASE = `${DEFAULT_SERVER_HOST}/api`;

export const PAGINATION = {
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 20,
} as const;

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'auth_access_token',
  REFRESH_TOKEN: 'auth_refresh_token',
  USER: 'auth_user',
  SELECTED_COMPANY_ID: 'selected_company_id',
  SERVER_HOST: 'settings_server_host',
  BIOMETRIC_ENABLED: 'settings_biometric_enabled',
  NOTIFICATIONS_ENABLED: 'settings_notifications_enabled',
  LANGUAGE: 'settings_language',
  THEME_PREFERENCE: 'settings_theme_preference',
  PUSH_TOKEN: 'push_token',
  VERSION_DISMISSED: 'settings_version_dismissed',
} as const;

export function getServerHost(): string {
  const { useSettingsStore } = require('../stores/settingsStore');
  return useSettingsStore.getState().serverHost ?? DEFAULT_SERVER_HOST;
}

export function getApiBaseUrl(): string {
  return `${getServerHost()}/api`;
}

