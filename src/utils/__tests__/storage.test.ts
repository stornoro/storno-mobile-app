import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { STORAGE_KEYS } from '../constants';
import { storage } from '../storage';

describe('storage', () => {
  it('stores and reads back a value', async () => {
    await storage.set('token', 'abc');
    expect(await storage.get('token')).toBe('abc');

    await storage.remove('token');
    expect(await storage.get('token')).toBeNull();
  });

  // The Android keystore rejects a delete with a NullPointerException wrapped in an Expo error.
  // Logout deletes four keys without awaiting them, so a rejection there crashes the app.
  it('a delete the keystore refuses is not an error', async () => {
    (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(
      new Error("Call to function 'ExpoSecureStore.deleteValueWithKeyAsync' has been rejected."),
    );

    await expect(storage.remove('token')).resolves.toBeUndefined();
  });

  it('a value that cannot be read counts as missing', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('keystore locked'));

    expect(await storage.get('token')).toBeNull();
  });

  it('a value that cannot be written is reported to the caller', async () => {
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('keystore full'));

    await expect(storage.set('token', 'abc')).rejects.toThrow('keystore full');
  });

  // The cached /me profile is larger than the keystore's 2048-byte limit; an Android keystore
  // rejected it with "The 3rd argument cannot be cast to SecureStoreOptions" (NullPointerException).
  describe('the cached user profile', () => {
    const big = JSON.stringify({ id: 'u1', memberships: 'x'.repeat(5000) });

    it('goes to AsyncStorage, never to the keystore', async () => {
      await storage.set(STORAGE_KEYS.USER, big);

      expect(SecureStore.setItemAsync).not.toHaveBeenCalledWith(STORAGE_KEYS.USER, expect.anything());
      expect(await AsyncStorage.getItem(STORAGE_KEYS.USER)).toBe(big);
      expect(await storage.get(STORAGE_KEYS.USER)).toBe(big);
    });

    it('a write that fails does not break login', async () => {
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));

      await expect(storage.set(STORAGE_KEYS.USER, big)).resolves.toBeUndefined();
    });

    it('a profile left in the keystore by an older version is moved over', async () => {
      await AsyncStorage.removeItem(STORAGE_KEYS.USER);
      await SecureStore.setItemAsync(STORAGE_KEYS.USER, '{"id":"old"}');

      expect(await storage.get(STORAGE_KEYS.USER)).toBe('{"id":"old"}');
      expect(await AsyncStorage.getItem(STORAGE_KEYS.USER)).toBe('{"id":"old"}');
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(STORAGE_KEYS.USER);
    });

    it('logout removes it from both places', async () => {
      await storage.set(STORAGE_KEYS.USER, big);
      await storage.remove(STORAGE_KEYS.USER);

      expect(await AsyncStorage.getItem(STORAGE_KEYS.USER)).toBeNull();
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(STORAGE_KEYS.USER);
    });
  });
});
