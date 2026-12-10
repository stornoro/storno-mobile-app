import { useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../stores/authStore';

export function useAppleSignIn() {
  const [loading, setLoading] = useState(false);
  const loginWithApple = useAuthStore((s) => s.loginWithApple);
  const router = useRouter();

  // Only available on iOS
  const isAvailable = Platform.OS === 'ios';

  const signIn = async () => {
    const AppleAuthentication = require('expo-apple-authentication');

    setLoading(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        throw new Error('No identity token returned from Apple');
      }

      const result = await loginWithApple({
        identityToken: credential.identityToken,
        fullName: credential.fullName
          ? `${credential.fullName.givenName ?? ''} ${credential.fullName.familyName ?? ''}`.trim()
          : undefined,
        email: credential.email ?? undefined,
      });

      if (result === 'mfa_required') {
        router.push('/(auth)/mfa-verify');
      }
    } catch (error: any) {
      if (error.code === 'ERR_REQUEST_CANCELED') {
        return;
      }
      throw error;
    } finally {
      setLoading(false);
    }
  };

  return { signIn, loading, isAvailable };
}
