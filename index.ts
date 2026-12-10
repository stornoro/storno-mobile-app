import { NativeModules } from 'react-native';

// Register background message handler before expo-router entry.
// Only when Firebase native modules are available (dev client / production build).
if (NativeModules.RNFBAppModule) {
  const messaging = require('@react-native-firebase/messaging').default;
  messaging().setBackgroundMessageHandler(async (_remoteMessage: any) => {
    // No-op — OS displays the notification automatically.
    // This handler is required so Firebase doesn't discard background messages.
  });
}

import "expo-router/entry";
