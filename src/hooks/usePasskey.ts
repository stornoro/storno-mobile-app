import { useState } from 'react';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { authApi } from '../api/auth';
import { passkeyApi } from '../api/passkey';
import { useAuthStore } from '../stores/authStore';

/**
 * Check if the native module exists before requiring the full library.
 * `requireNativeModule` (used internally by react-native-passkeys) throws
 * a fatal error in Expo Go. `requireOptionalNativeModule` returns null.
 */
const hasNativeModule = !!requireOptionalNativeModule('ReactNativePasskeys');

function getPasskeysModule() {
  if (!hasNativeModule) return null;
  return require('react-native-passkeys') as typeof import('react-native-passkeys');
}

export function usePasskey() {
  const [loading, setLoading] = useState(false);
  const loginWithPasskey = useAuthStore((s) => s.loginWithPasskey);

  const isSupported = async (): Promise<boolean> => {
    try {
      const mod = getPasskeysModule();
      return mod ? mod.isSupported() : false;
    } catch {
      return false;
    }
  };

  const authenticate = async () => {
    const mod = getPasskeysModule();
    if (!mod) throw new Error('Passkeys not available');

    setLoading(true);
    try {
      // 1. Get challenge from backend
      const { data: options } = await authApi.passkeyLoginOptions();

      // 2. Native WebAuthn get assertion
      const result = await mod.get({
        challenge: options.challenge,
        rpId: options.rpId,
        timeout: options.timeout,
        userVerification: options.userVerification as any,
        allowCredentials: options.allowCredentials,
      });

      if (!result) {
        throw new Error('Passkey authentication cancelled');
      }

      // 3. Send to backend — keep the base64url encoding the library returns.
      // The backend's webauthn-lib expects base64url, same as the web client
      // sends. Converting to standard base64 corrupts the character set and
      // breaks signature verification (401 Assertion verification failed).
      const credential = {
        id: result.id,
        rawId: result.rawId,
        type: result.type,
        response: {
          authenticatorData: result.response.authenticatorData,
          clientDataJSON: result.response.clientDataJSON,
          signature: result.response.signature,
          userHandle: result.response.userHandle ?? undefined,
        },
      };

      await loginWithPasskey(credential, options.sessionId);
    } finally {
      setLoading(false);
    }
  };

  const register = async (name: string) => {
    const mod = getPasskeysModule();
    if (!mod) throw new Error('Passkeys not available');

    setLoading(true);
    try {
      // 1. Get creation options
      const { data: options } = await passkeyApi.registerOptions();

      // 2. Native WebAuthn create credential
      const result = await mod.create({
        challenge: options.challenge,
        rp: options.rp,
        user: options.user,
        pubKeyCredParams: options.pubKeyCredParams,
        timeout: options.timeout,
        authenticatorSelection: options.authenticatorSelection,
        attestation: options.attestation,
        excludeCredentials: options.excludeCredentials,
      });

      if (!result) {
        throw new Error('Passkey registration cancelled');
      }

      // 3. Send to backend — base64url, same as web client.
      const credential = {
        id: result.id,
        rawId: result.rawId,
        type: result.type,
        response: {
          attestationObject: result.response.attestationObject,
          clientDataJSON: result.response.clientDataJSON,
        },
      };

      await passkeyApi.register(credential, name);
    } finally {
      setLoading(false);
    }
  };

  return { isSupported, authenticate, register, loading };
}
