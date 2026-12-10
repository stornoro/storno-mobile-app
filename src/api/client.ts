import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { DEFAULT_API_BASE, getApiBaseUrl, STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { useAuthStore } from '../stores/authStore';
import { useCompanyStore } from '../stores/companyStore';
// Lazy import to avoid circular dependency (auth.ts imports client.ts)
const getAuthApi = () => require('./auth').authApi;
import { Sentry } from '../utils/sentry';
import { useApiHealthStore } from '../stores/apiHealthStore';

const APP_VERSION = String(Constants.expoConfig?.version ?? '0.0.0');

const client = axios.create({
  baseURL: DEFAULT_API_BASE,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'X-Platform': Platform.OS,
    'X-App-Version': APP_VERSION,
  },
});

// Request interceptor: attach JWT + X-Company + dynamic baseURL
client.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState();
  const { selectedCompanyId } = useCompanyStore.getState();

  config.baseURL = getApiBaseUrl();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Attach organization context
  const { user } = useAuthStore.getState();
  if (user?.organization?.id) {
    config.headers['X-Organization'] = user.organization.id;
  }

  if (selectedCompanyId) {
    config.headers['X-Company'] = selectedCompanyId;
  }
  return config;
});

// Deduplicate concurrent refresh attempts
let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  const { refreshToken } = useAuthStore.getState();
  if (!refreshToken) return false;

  try {
    const { data } = await getAuthApi().refreshToken(refreshToken);

    // Persist new tokens
    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    // Update store
    useAuthStore.setState({
      token: data.token,
      refreshToken: data.refresh_token ?? refreshToken,
    });

    return true;
  } catch {
    return false;
  }
}

// Response interceptor: attempt token refresh on 401, then retry
client.interceptors.response.use(
  (response) => {
    useApiHealthStore.getState().recordSuccess();
    return response;
  },
  async (error) => {
    if (error.response?.status >= 500) {
      useApiHealthStore.getState().recordError(error.response.status);
    }

    Sentry.addBreadcrumb({
      category: 'api',
      message: `${error.config?.method?.toUpperCase()} ${error.config?.url} — ${error.response?.status ?? 'network error'}`,
      level: 'error',
      data: {
        status: error.response?.status,
        url: error.config?.url,
      },
    });

    const originalRequest = error.config;

    if (error.response?.status === 402) {
      return Promise.reject(error);
    }

    // Server-enforced kill switch — any 426 carries the same gate payload
    // the /v1/version endpoint returns. Pop the blocker right here so the
    // user doesn't have to wait for the next foreground re-check.
    if (error.response?.status === 426 && error.response?.data?.tier === 'blocking') {
      try {
        const data = error.response.data;
        const { useVersionStore } = require('../stores/versionStore');
        const { pickLocalizedMessage } = require('./version');
        const i18n = require('../i18n').default ?? require('../i18n');
        const locale = i18n?.language ?? 'en';
        const current = String(Constants.expoConfig?.version ?? '0.0.0');
        useVersionStore.getState().show({
          tier: 'blocking',
          current,
          latest: data.latest ?? current,
          storeUrl: data.storeUrl ?? '',
          message: pickLocalizedMessage(data.message, locale),
          releaseNotesUrl: data.releaseNotesUrl ?? null,
        });
      } catch {
        // If anything in the wire-up fails, fall through and let the
        // next useVersionCheck() pass surface the blocker normally.
      }
      return Promise.reject(error);
    }

    // Account deactivated — force logout with message
    if (error.response?.status === 403 && error.response?.data?.code === 'account_inactive') {
      const { showToast } = require('../utils/feedback');
      showToast.error(
        error.response.data?.error || 'Your account has been deactivated.'
      );
      useAuthStore.getState().logout();
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retried) {
      originalRequest._retried = true;

      // Deduplicate concurrent refresh calls
      if (!refreshPromise) {
        refreshPromise = tryRefreshToken().finally(() => { refreshPromise = null; });
      }

      const refreshed = await refreshPromise;

      if (refreshed) {
        // Retry original request with new token
        const { token } = useAuthStore.getState();
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return client(originalRequest);
      }

      // Refresh failed — logout
      useAuthStore.getState().logout();
    }

    return Promise.reject(error);
  }
);

export default client;
