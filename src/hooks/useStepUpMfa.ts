import { useState, useCallback } from 'react';
import { stepUpMfaApi } from '../api/stepUpMfa';

let Passkey: any = null;
try {
  Passkey = require('react-native-passkeys')?.Passkey;
} catch {}

export function useStepUpMfa() {
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [methods, setMethods] = useState<string[]>([]);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestChallenge = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await stepUpMfaApi.createChallenge();
      setMfaRequired(data.mfa_required);
      if (data.mfa_required && data.challenge_token) {
        setChallengeToken(data.challenge_token);
        setMethods(data.methods ?? []);
        return true;
      }
      return false;
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to create MFA challenge.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyWithTotp = useCallback(async (code: string): Promise<boolean> => {
    if (!challengeToken) return false;
    setLoading(true);
    setError(null);
    try {
      const { data } = await stepUpMfaApi.verify(challengeToken, 'totp', code);
      setVerificationToken(data.verification_token);
      return true;
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Verification failed.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [challengeToken]);

  const verifyWithBackup = useCallback(async (code: string): Promise<boolean> => {
    if (!challengeToken) return false;
    setLoading(true);
    setError(null);
    try {
      const { data } = await stepUpMfaApi.verify(challengeToken, 'backup', code);
      setVerificationToken(data.verification_token);
      return true;
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Verification failed.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [challengeToken]);

  const sendEmailOtp = useCallback(async (): Promise<boolean> => {
    if (!challengeToken) return false;
    try {
      await stepUpMfaApi.sendEmailOtp(challengeToken);
      return true;
    } catch {
      return false;
    }
  }, [challengeToken]);

  const verifyWithEmailOtp = useCallback(async (code: string): Promise<boolean> => {
    if (!challengeToken) return false;
    setLoading(true);
    setError(null);
    try {
      const { data } = await stepUpMfaApi.verify(challengeToken, 'email_otp', code);
      setVerificationToken(data.verification_token);
      return true;
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Verification failed.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [challengeToken]);

  const verifyWithPasskey = useCallback(async (): Promise<boolean> => {
    if (!challengeToken || !Passkey) return false;
    setLoading(true);
    setError(null);
    try {
      const { data: options } = await stepUpMfaApi.getPasskeyOptions(challengeToken);

      const result = await Passkey.get({
        rpId: options.rpId,
        challenge: options.challenge,
        timeout: options.timeout,
        userVerification: options.userVerification || 'preferred',
        allowCredentials: options.allowCredentials || [],
      });

      const toBase64url = (b64: string) =>
        b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

      const credential = {
        id: toBase64url(result.id),
        rawId: toBase64url(result.rawId),
        type: result.type || 'public-key',
        response: {
          clientDataJSON: toBase64url(result.response.clientDataJSON),
          authenticatorData: toBase64url(result.response.authenticatorData),
          signature: toBase64url(result.response.signature),
          userHandle: result.response.userHandle
            ? toBase64url(result.response.userHandle)
            : null,
        },
      };

      const { data } = await stepUpMfaApi.verify(challengeToken, 'passkey', undefined, credential);
      setVerificationToken(data.verification_token);
      return true;
    } catch (err: any) {
      setError(err?.message ?? 'Passkey verification failed.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [challengeToken]);

  const reset = useCallback(() => {
    setVerificationToken(null);
    setChallengeToken(null);
    setMethods([]);
    setMfaRequired(false);
    setLoading(false);
    setError(null);
  }, []);

  return {
    verificationToken,
    challengeToken,
    methods,
    mfaRequired,
    loading,
    error,
    requestChallenge,
    verifyWithTotp,
    verifyWithBackup,
    verifyWithPasskey,
    sendEmailOtp,
    verifyWithEmailOtp,
    reset,
  };
}
