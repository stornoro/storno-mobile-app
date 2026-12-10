import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { STORAGE_KEYS } from './constants';

/**
 * Keys that hold no secret and can grow past what the keystore accepts. They live in
 * AsyncStorage: the cached user profile (the /me answer is well over SecureStore's 2048-byte
 * limit, and on some Android devices the keystore then rejects the write with a
 * NullPointerException wrapped in "The 3rd argument cannot be cast to SecureStoreOptions").
 * Values written by older versions to SecureStore are still read once and moved over.
 */
const PLAIN_KEYS = new Set<string>([STORAGE_KEYS.USER]);

/**
 * The keychain/keystore can refuse a call for reasons the app cannot act on: an entry written by
 * an older install, a keystore that is not unlocked yet, a key that is simply not there. Reading
 * and deleting therefore never throw — a value that cannot be read is treated as missing and a
 * delete that cannot happen as done. Writing a secret still throws, because a token that was not
 * saved is something the caller has to know about; writing a plain cache never throws, the value
 * is fetched again next time.
 */
export const storage = {
  async get(key: string): Promise<string | null> {
    if (PLAIN_KEYS.has(key)) {
      try {
        const value = await AsyncStorage.getItem(key);
        if (value !== null) return value;
      } catch {
        // fall through to the legacy location
      }
      // Written to the keystore by an older version: read it once, move it, drop the old copy
      let legacy: string | null = null;
      try {
        legacy = await SecureStore.getItemAsync(key);
      } catch {
        return null;
      }
      if (legacy !== null) {
        try {
          await AsyncStorage.setItem(key, legacy);
        } catch {
          // keep serving it from the keystore until a write succeeds
          return legacy;
        }
        SecureStore.deleteItemAsync(key).catch(() => {});
      }
      return legacy;
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async set(key: string, value: string): Promise<void> {
    if (PLAIN_KEYS.has(key)) {
      try {
        await AsyncStorage.setItem(key, value);
      } catch {
        // a cache that could not be written is fetched again next time
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },

  async remove(key: string): Promise<void> {
    if (PLAIN_KEYS.has(key)) {
      await AsyncStorage.removeItem(key).catch(() => {});
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // nothing to do: the value is gone either way
    }
  },
};
