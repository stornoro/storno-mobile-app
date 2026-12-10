import axios from 'axios';
import { Platform } from 'react-native';
import { DEFAULT_API_BASE, getApiBaseUrl } from '../utils/constants';
import client from './client';

// Separate axios instance without interceptors for auth endpoints
const authClient = axios.create({
  baseURL: DEFAULT_API_BASE,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'X-Platform': Platform.OS,
  },
});

// Dynamic baseURL for auth client
authClient.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  return config;
});

export interface LoginResponse {
  token?: string;
  refresh_token?: string;
  mfa_required?: boolean;
  mfa_token?: string;
  mfa_methods?: string[];
}

export interface RefreshTokenResponse {
  token: string;
  refresh_token: string;
}

export interface MfaVerifyResponse {
  token: string;
  refresh_token: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface PasskeyLoginOptionsResponse {
  challenge: string;
  rpId: string;
  timeout: number;
  userVerification: string;
  allowCredentials?: Array<{ id: string; type: string }>;
  sessionId: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    authClient.post<LoginResponse>('/auth', { email, password }),

  register: (payload: RegisterPayload) =>
    authClient.post('/auth/register', payload),

  forgotPassword: (email: string) =>
    authClient.post('/auth/forgot-password', { email }),

  resendConfirmation: (email: string) =>
    authClient.post('/auth/resend-confirmation', { email }),

  confirmEmail: (token: string) =>
    authClient.post('/auth/confirm-email', { token }),

  me: (token: string) =>
    authClient.get('/v1/me', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  googleLogin: (credential: string) =>
    authClient.post<LoginResponse>('/auth/google', { credential }),

  appleLogin: (data: { identityToken: string; fullName?: string; email?: string }) =>
    authClient.post<LoginResponse>('/auth/apple', data),

  passkeyLoginOptions: () =>
    authClient.post<PasskeyLoginOptionsResponse>('/auth/passkey/login/options'),

  passkeyLogin: (credential: Record<string, unknown>, sessionId: string) =>
    authClient.post<LoginResponse>('/auth/passkey/login', { credential, sessionId }),

  verifyMfa: (mfaToken: string, code: string, type: 'totp' | 'backup' | 'email_otp') =>
    authClient.post<MfaVerifyResponse>('/auth/mfa/verify', { mfaToken, code, type }),

  sendMfaEmailOtp: (mfaToken: string) =>
    authClient.post<{ sent: boolean }>('/auth/mfa/email-otp/send', { mfaToken }),

  mfaPasskeyOptions: (mfaToken: string) =>
    authClient.post<PasskeyLoginOptionsResponse>('/auth/mfa/passkey/options', { mfaToken }),

  verifyMfaWithPasskey: (mfaToken: string, credential: Record<string, unknown>) =>
    authClient.post<MfaVerifyResponse>('/auth/mfa/verify', { mfaToken, type: 'passkey', credential }),

  refreshToken: (refreshToken: string) =>
    authClient.post<RefreshTokenResponse>('/auth/refresh', { refresh_token: refreshToken }),

  /** Test connection to a server host */
  testConnection: (host: string) =>
    axios.get(`${host.replace(/\/+$/, '')}/health`, {
      timeout: 5000,
    }),

  updateProfile: (payload: Partial<{
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    timezone: string;
    respectQuietHours: boolean;
  }>) =>
    client.patch('/v1/me', payload),

  uploadAvatar: (formData: FormData) =>
    client.post<{ avatarUrl: string }>('/v1/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  deleteAvatar: () =>
    client.delete('/v1/me/avatar'),
};
