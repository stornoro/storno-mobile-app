import client from './client';

export interface MfaStatus {
  totpEnabled: boolean;
  backupCodesRemaining: number;
  passkeysCount: number;
}

export interface TotpSetupResponse {
  secret: string;
  qrCode: string;
  otpauthUri: string;
}

export interface TotpEnableResponse {
  enabled: boolean;
  backupCodes: string[];
}

export const mfaApi = {
  getStatus: () =>
    client.get<MfaStatus>('/v1/me/mfa/status'),

  setupTotp: () =>
    client.post<TotpSetupResponse>('/v1/me/mfa/totp/setup'),

  enableTotp: (code: string) =>
    client.post<TotpEnableResponse>('/v1/me/mfa/totp/enable', { code }),

  disableTotp: (password: string) =>
    client.post('/v1/me/mfa/totp/disable', { password }),

  regenerateBackupCodes: (password: string) =>
    client.post<{ backupCodes: string[] }>('/v1/me/mfa/backup-codes/regenerate', { password }),
};
