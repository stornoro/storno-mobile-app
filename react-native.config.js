// Disables autolinking for Google Mobile Services packages when
// EXPO_PUBLIC_NO_GMS=true. Used for Huawei AppGallery builds where
// Google Play Services is not present on the target devices.
//
// The runtime guards in src/hooks/usePushNotifications.ts and
// src/hooks/useGoogleSignIn.ts already check for the native modules
// being absent — this file is what makes them actually absent in the
// final binary.

const noGms = process.env.EXPO_PUBLIC_NO_GMS === 'true';

module.exports = {
  dependencies: noGms
    ? {
        '@react-native-firebase/app': { platforms: { android: null, ios: null } },
        '@react-native-firebase/messaging': { platforms: { android: null, ios: null } },
        '@react-native-google-signin/google-signin': { platforms: { android: null, ios: null } },
      }
    : {},
};
