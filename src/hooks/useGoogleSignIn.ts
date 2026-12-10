import { useState } from 'react';
import { TurboModuleRegistry } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../stores/authStore';

/**
 * Check if the native module exists before requiring the full library.
 * `TurboModuleRegistry.getEnforcing` (used internally) throws a fatal error
 * in Expo Go. `.get()` returns null gracefully.
 */
const hasNativeModule = !!TurboModuleRegistry.get('RNGoogleSignin');

function getGoogleModule() {
  if (!hasNativeModule) return null;
  return require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
}

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const mod = getGoogleModule();
  if (!mod) return;
  mod.GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });
  configured = true;
}

export function useGoogleSignIn() {
  const [loading, setLoading] = useState(false);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const router = useRouter();

  const isAvailable = hasNativeModule;

  const signIn = async () => {
    const mod = getGoogleModule();
    if (!mod) throw new Error('Google Sign-In not available');
    ensureConfigured();

    setLoading(true);
    try {
      await mod.GoogleSignin.hasPlayServices();
      const response = await mod.GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) {
        throw new Error('No ID token returned from Google');
      }
      const result = await loginWithGoogle(idToken);
      if (result === 'mfa_required') {
        router.push('/(auth)/mfa-verify');
      }
    } catch (error: any) {
      if (error.code === mod.statusCodes.SIGN_IN_CANCELLED) {
        // User cancelled — do nothing
        return;
      }
      throw error;
    } finally {
      setLoading(false);
    }
  };

  return { signIn, loading, isAvailable };
}
