import client from './client';

export interface StepUpChallengeResponse {
  mfa_required: boolean;
  challenge_token?: string;
  methods?: string[];
}

export interface PasskeyOptionsResponse {
  challenge: string;
  rpId: string;
  timeout: number;
  userVerification: string;
  allowCredentials?: Array<{ id: string; type: string }>;
}

export interface StepUpVerifyResponse {
  verification_token: string;
}

export const stepUpMfaApi = {
  createChallenge: () =>
    client.post<StepUpChallengeResponse>('/v1/mfa/challenge'),

  getPasskeyOptions: (challengeToken: string) =>
    client.post<PasskeyOptionsResponse>('/v1/mfa/passkey/options', { challengeToken }),

  sendEmailOtp: (challengeToken: string) =>
    client.post<{ sent: boolean }>('/v1/mfa/email-otp/send', { challengeToken }),

  verify: (challengeToken: string, type: string, code?: string, credential?: Record<string, unknown>) => {
    const body: any = { challengeToken, type };
    if (code) body.code = code;
    if (credential) body.credential = credential;
    return client.post<StepUpVerifyResponse>('/v1/mfa/verify', body);
  },
};
