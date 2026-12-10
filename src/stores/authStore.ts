import { create } from 'zustand';
import { storage } from '../utils/storage';
import { STORAGE_KEYS } from '../utils/constants';
import { authApi } from '../api/auth';
import { queryClient } from '../api/queryClient';
import { telemetry } from '../utils/telemetry';
import { ACCOUNT_EVENTS } from '../constants/telemetryEvents';
import type { User } from '../types';

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  mfaPending: boolean;
  mfaToken: string | null;
  mfaMethods: string[];

  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<'success' | 'mfa_required'>;
  loginWithGoogle: (credential: string) => Promise<'success' | 'mfa_required'>;
  loginWithApple: (data: { identityToken: string; fullName?: string; email?: string }) => Promise<'success' | 'mfa_required'>;
  loginWithPasskey: (credential: Record<string, unknown>, sessionId: string) => Promise<void>;
  completeMfaLogin: (code: string, type: 'totp' | 'backup' | 'email_otp') => Promise<void>;
  completeMfaWithPasskey: (credential: Record<string, unknown>) => Promise<void>;
  clearMfa: () => void;
  register: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  logout: () => void;
  fetchUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  refreshToken: null,
  user: null,
  isLoading: true,
  isAuthenticated: false,
  mfaPending: false,
  mfaToken: null,
  mfaMethods: [],

  init: async () => {
    try {
      const [token, refreshToken, userJson] = await Promise.all([
        storage.get(STORAGE_KEYS.ACCESS_TOKEN),
        storage.get(STORAGE_KEYS.REFRESH_TOKEN),
        storage.get(STORAGE_KEYS.USER),
      ]);

      if (token) {
        const user = userJson ? JSON.parse(userJson) : null;
        set({
          token,
          refreshToken,
          user,
          isAuthenticated: true,
          isLoading: false,
        });
        // Refresh user data in background
        get().fetchUser().catch(() => {});
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },

  login: async (email: string, password: string) => {
    const { data } = await authApi.login(email, password);

    if (data.mfa_required && data.mfa_token) {
      set({
        mfaPending: true,
        mfaToken: data.mfa_token,
        mfaMethods: data.mfa_methods ?? [],
      });
      return 'mfa_required';
    }

    const { data: user } = await authApi.me(data.token!);

    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token!),
      storage.set(STORAGE_KEYS.USER, JSON.stringify(user)),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    set({
      token: data.token!,
      refreshToken: data.refresh_token ?? null,
      user: user as User,
      isAuthenticated: true,
    });
    telemetry.track(ACCOUNT_EVENTS.LOGGED_IN, { method: 'email' });
    return 'success';
  },

  loginWithGoogle: async (credential: string) => {
    const { data } = await authApi.googleLogin(credential);

    if (data.mfa_required && data.mfa_token) {
      set({
        mfaPending: true,
        mfaToken: data.mfa_token,
        mfaMethods: data.mfa_methods ?? [],
      });
      return 'mfa_required';
    }

    const { data: user } = await authApi.me(data.token!);

    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token!),
      storage.set(STORAGE_KEYS.USER, JSON.stringify(user)),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    set({
      token: data.token!,
      refreshToken: data.refresh_token ?? null,
      user: user as User,
      isAuthenticated: true,
    });
    telemetry.track(ACCOUNT_EVENTS.LOGGED_IN, { method: 'google' });
    return 'success';
  },

  loginWithApple: async (appleData: { identityToken: string; fullName?: string; email?: string }) => {
    const { data } = await authApi.appleLogin(appleData);

    if (data.mfa_required && data.mfa_token) {
      set({
        mfaPending: true,
        mfaToken: data.mfa_token,
        mfaMethods: data.mfa_methods ?? [],
      });
      return 'mfa_required';
    }

    const { data: user } = await authApi.me(data.token!);

    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token!),
      storage.set(STORAGE_KEYS.USER, JSON.stringify(user)),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    set({
      token: data.token!,
      refreshToken: data.refresh_token ?? null,
      user: user as User,
      isAuthenticated: true,
    });
    telemetry.track(ACCOUNT_EVENTS.LOGGED_IN, { method: 'apple' });
    return 'success';
  },

  loginWithPasskey: async (credential: Record<string, unknown>, sessionId: string) => {
    const { data } = await authApi.passkeyLogin(credential, sessionId);
    const { data: user } = await authApi.me(data.token!);

    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token!),
      storage.set(STORAGE_KEYS.USER, JSON.stringify(user)),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    set({
      token: data.token!,
      refreshToken: data.refresh_token ?? null,
      user: user as User,
      isAuthenticated: true,
    });
    telemetry.track(ACCOUNT_EVENTS.LOGGED_IN, { method: 'passkey' });
  },

  completeMfaLogin: async (code: string, type: 'totp' | 'backup' | 'email_otp') => {
    const { mfaToken } = get();
    if (!mfaToken) throw new Error('No MFA challenge pending');

    const { data } = await authApi.verifyMfa(mfaToken, code, type);
    const { data: user } = await authApi.me(data.token);

    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token),
      storage.set(STORAGE_KEYS.USER, JSON.stringify(user)),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    set({
      token: data.token,
      refreshToken: data.refresh_token ?? null,
      user: user as User,
      isAuthenticated: true,
      mfaPending: false,
      mfaToken: null,
      mfaMethods: [],
    });
  },

  completeMfaWithPasskey: async (credential: Record<string, unknown>) => {
    const { mfaToken } = get();
    if (!mfaToken) throw new Error('No MFA challenge pending');

    const { data } = await authApi.verifyMfaWithPasskey(mfaToken, credential);
    const { data: user } = await authApi.me(data.token);

    const saves: Promise<void>[] = [
      storage.set(STORAGE_KEYS.ACCESS_TOKEN, data.token),
      storage.set(STORAGE_KEYS.USER, JSON.stringify(user)),
    ];
    if (data.refresh_token) {
      saves.push(storage.set(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token));
    }
    await Promise.all(saves);

    set({
      token: data.token,
      refreshToken: data.refresh_token ?? null,
      user: user as User,
      isAuthenticated: true,
      mfaPending: false,
      mfaToken: null,
      mfaMethods: [],
    });
  },

  clearMfa: () => {
    set({
      mfaPending: false,
      mfaToken: null,
      mfaMethods: [],
    });
  },

  register: async (email: string, password: string, firstName: string, lastName: string) => {
    await authApi.register({ email, password, firstName, lastName });
    telemetry.track(ACCOUNT_EVENTS.REGISTERED);
  },

  fetchUser: async () => {
    const { token } = get();
    if (!token) return;

    const { data: user } = await authApi.me(token);
    await storage.set(STORAGE_KEYS.USER, JSON.stringify(user));
    set({ user: user as User });
  },

  logout: () => {
    // Unregister push token before clearing auth
    storage.get(STORAGE_KEYS.PUSH_TOKEN).then((pushToken) => {
      if (pushToken) {
        const { deviceApi } = require('../api/devices');
        deviceApi.unregister(pushToken).catch(() => {});
        storage.remove(STORAGE_KEYS.PUSH_TOKEN);
      }
    }).catch(() => {});

    // Delete Firebase messaging token so the device stops receiving pushes
    const { NativeModules } = require('react-native');
    if (NativeModules.RNFBAppModule) {
      const messaging = require('@react-native-firebase/messaging').default;
      messaging().deleteToken().catch(() => {});
    }

    storage.remove(STORAGE_KEYS.ACCESS_TOKEN);
    storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    storage.remove(STORAGE_KEYS.USER);
    storage.remove(STORAGE_KEYS.SELECTED_COMPANY_ID);

    // Clear all cached data so next user gets fresh state
    queryClient.clear();

    // Reset company store
    const { useCompanyStore } = require('./companyStore');
    useCompanyStore.setState({
      companies: [],
      selectedCompanyId: null,
      isLoading: true,
    });

    set({
      token: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      mfaPending: false,
      mfaToken: null,
      mfaMethods: [],
    });
  },
}));
