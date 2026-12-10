'use strict';

// ---------------------------------------------------------------------------
// jest.setup.js
// Registers global mocks for the Storno mobile app test suite.
// Runs after the Jest test framework is installed in the environment
// (i.e. after setupFilesAfterEnv).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 1. __DEV__ global — React Native defines this at runtime but Jest does not
// ---------------------------------------------------------------------------
if (typeof __DEV__ === 'undefined') {
  global.__DEV__ = true;
}

// ---------------------------------------------------------------------------
// 2. Silence the known "useNativeDriver" warning emitted by Animated during
//    tests.  All other console.warn calls pass through unchanged.
// ---------------------------------------------------------------------------
const originalWarn = console.warn.bind(console);
console.warn = (...args) => {
  const msg = typeof args[0] === 'string' ? args[0] : '';
  if (msg.includes('useNativeDriver')) return;
  originalWarn(...args);
};

// ---------------------------------------------------------------------------
// 3. @testing-library/jest-native matchers (toBeOnTheScreen, etc.)
//    @testing-library/react-native 13+ ships the matchers built-in;
//    we also require the standalone package for backcompat.
// ---------------------------------------------------------------------------
try {
  require('@testing-library/jest-native/extend-expect');
} catch {
  // Newer @testing-library/react-native bundles the matchers directly — safe to ignore.
}

// ---------------------------------------------------------------------------
// 4. @react-native-async-storage/async-storage — official in-memory mock
// ---------------------------------------------------------------------------
jest.mock(
  '@react-native-async-storage/async-storage',
  () => require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// ---------------------------------------------------------------------------
// 5. @react-native-community/netinfo
//    Uses the package's own mock, extended with a __setNetInfoState() helper
//    so individual tests can simulate offline / online transitions.
// ---------------------------------------------------------------------------
jest.mock('@react-native-community/netinfo', () => {
  const baseMock = require('@react-native-community/netinfo/jest/netinfo-mock');

  const defaultState = {
    type: 'wifi',
    isConnected: true,
    isInternetReachable: true,
    details: { isConnectionExpensive: false },
  };

  // Internal mutable state — stored on the mock object so afterEach can reset it
  baseMock._state = { ...defaultState };
  baseMock._listeners = new Set();
  baseMock._defaultState = defaultState;

  // Replace fetch / addEventListener with state-aware implementations
  baseMock.fetch = jest.fn(() => Promise.resolve({ ...baseMock._state }));
  baseMock.addEventListener = jest.fn((listener) => {
    baseMock._listeners.add(listener);
    return () => baseMock._listeners.delete(listener);
  });
  baseMock.useNetInfo = jest.fn(() => ({ ...baseMock._state }));

  // Helper for test files: call NetInfo.__setNetInfoState({ isConnected: false })
  baseMock.__setNetInfoState = (partial) => {
    baseMock._state = { ...baseMock._state, ...partial };
    baseMock.fetch.mockResolvedValue({ ...baseMock._state });
    baseMock.useNetInfo.mockReturnValue({ ...baseMock._state });
    baseMock._listeners.forEach((fn) => fn({ ...baseMock._state }));
  };

  return baseMock;
});

// ---------------------------------------------------------------------------
// 6. expo-router — controllable router mock
// ---------------------------------------------------------------------------
jest.mock('expo-router', () => {
  const push = jest.fn();
  const replace = jest.fn();
  const back = jest.fn();
  const navigate = jest.fn();
  const setParams = jest.fn();
  const dismiss = jest.fn();

  const _routerState = {
    segments: [],
    params: {},
  };

  return {
    useRouter: jest.fn(() => ({
      push,
      replace,
      back,
      navigate,
      setParams,
      dismiss,
      canGoBack: jest.fn(() => false),
    })),
    useSegments: jest.fn(() => _routerState.segments),
    useLocalSearchParams: jest.fn(() => ({ ..._routerState.params })),
    useGlobalSearchParams: jest.fn(() => ({ ..._routerState.params })),
    usePathname: jest.fn(() => '/'),
    useNavigation: jest.fn(() => ({
      navigate: jest.fn(),
      goBack: jest.fn(),
      setOptions: jest.fn(),
    })),
    router: { push, replace, back, navigate, setParams, dismiss },
    Link: ({ children }) => children,
    Redirect: () => null,
    Stack: {
      Screen: () => null,
    },
    Tabs: {
      Screen: () => null,
    },
    Slot: ({ children }) => children || null,
    // Expose state mutators so tests can drive navigation state
    __setSegments: (segs) => { _routerState.segments = segs; },
    __setParams: (params) => { _routerState.params = params; },
  };
});

// ---------------------------------------------------------------------------
// 7. expo-haptics — no-op (avoids native module errors)
// ---------------------------------------------------------------------------
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: {
    Light: 'Light',
    Medium: 'Medium',
    Heavy: 'Heavy',
    Rigid: 'Rigid',
    Soft: 'Soft',
  },
  NotificationFeedbackType: {
    Success: 'Success',
    Warning: 'Warning',
    Error: 'Error',
  },
}));

// ---------------------------------------------------------------------------
// 8. expo-camera — mock CameraView + useCameraPermissions (granted by default)
// ---------------------------------------------------------------------------
jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');

  const useCameraPermissions = jest.fn(() => [
    { granted: true, status: 'granted', expires: 'never', canAskAgain: true },
    jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  ]);

  const CameraView = React.forwardRef((props, ref) =>
    React.createElement(View, { testID: 'camera-view', ...props }, props.children)
  );
  CameraView.displayName = 'CameraView';

  return {
    CameraView,
    Camera: CameraView,
    useCameraPermissions,
    requestCameraPermissionsAsync: jest.fn(() =>
      Promise.resolve({ granted: true, status: 'granted' })
    ),
    getCameraPermissionsAsync: jest.fn(() =>
      Promise.resolve({ granted: true, status: 'granted' })
    ),
    CameraType: { back: 'back', front: 'front' },
    FlashMode: { off: 'off', on: 'on', auto: 'auto', torch: 'torch' },
  };
});

// ---------------------------------------------------------------------------
// 9. expo-secure-store — in-memory key/value store
// ---------------------------------------------------------------------------
jest.mock('expo-secure-store', () => {
  const store = new Map();

  return {
    getItemAsync: jest.fn((key) => Promise.resolve(store.get(key) ?? null)),
    setItemAsync: jest.fn((key, value) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((key) => {
      store.delete(key);
      return Promise.resolve();
    }),
    // Expose for tests that need to reset / inspect state
    __reset: () => store.clear(),
    __getAll: () => Object.fromEntries(store),
    AFTER_FIRST_UNLOCK: 'afterFirstUnlock',
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
    ALWAYS: 'always',
    ALWAYS_THIS_DEVICE_ONLY: 'alwaysThisDeviceOnly',
    WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: 'whenPasscodeSetThisDeviceOnly',
    WHEN_UNLOCKED: 'whenUnlocked',
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'whenUnlockedThisDeviceOnly',
  };
});

// ---------------------------------------------------------------------------
// 10. expo-file-system/legacy — minimal stub
// ---------------------------------------------------------------------------
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/documents/',
  downloadAsync: jest.fn((_uri, localUri) =>
    Promise.resolve({ status: 200, uri: localUri ?? '/tmp/x' })
  ),
  readAsStringAsync: jest.fn(() => Promise.resolve('')),
  writeAsStringAsync: jest.fn(() => Promise.resolve()),
  deleteAsync: jest.fn(() => Promise.resolve()),
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: false, isDirectory: false, size: 0 })),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  copyAsync: jest.fn(() => Promise.resolve()),
  moveAsync: jest.fn(() => Promise.resolve()),
}));

// Also mock the main expo-file-system module (used by BackupSection etc.)
jest.mock('expo-file-system', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/documents/',
  downloadAsync: jest.fn((_uri, localUri) =>
    Promise.resolve({ status: 200, uri: localUri ?? '/tmp/x' })
  ),
  readAsStringAsync: jest.fn(() => Promise.resolve('')),
  writeAsStringAsync: jest.fn(() => Promise.resolve()),
  deleteAsync: jest.fn(() => Promise.resolve()),
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: false, isDirectory: false, size: 0 })),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  copyAsync: jest.fn(() => Promise.resolve()),
  moveAsync: jest.fn(() => Promise.resolve()),
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
}));

// ---------------------------------------------------------------------------
// 11. expo-sharing
// ---------------------------------------------------------------------------
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// ---------------------------------------------------------------------------
// 12. react-i18next — t(key) returns key; interpolates {{var}} placeholders
// ---------------------------------------------------------------------------
jest.mock('react-i18next', () => {
  function interpolate(key, opts) {
    if (!opts || typeof key !== 'string') return key;
    return key.replace(/\{\{(\w+)\}\}/g, (_match, name) =>
      opts[name] !== undefined ? String(opts[name]) : `{{${name}}}`
    );
  }

  const t = jest.fn((key, opts) => interpolate(key, opts));

  return {
    useTranslation: jest.fn(() => ({
      t,
      i18n: {
        language: 'en',
        changeLanguage: jest.fn(() => Promise.resolve()),
        exists: jest.fn(() => true),
        t,
      },
      ready: true,
    })),
    Trans: ({ i18nKey, children }) => i18nKey || children || null,
    initReactI18next: { type: '3rdParty', init: jest.fn() },
    I18nextProvider: ({ children }) => children,
  };
});

// ---------------------------------------------------------------------------
// 13. @react-native-firebase/app
// ---------------------------------------------------------------------------
jest.mock('@react-native-firebase/app', () => ({
  default: {
    apps: [],
    app: jest.fn(() => ({})),
    initializeApp: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// 14. @react-native-firebase/messaging
// ---------------------------------------------------------------------------
jest.mock('@react-native-firebase/messaging', () => {
  const messaging = () => ({
    getToken: jest.fn(() => Promise.resolve('mock-fcm-token')),
    requestPermission: jest.fn(() => Promise.resolve(1)),
    onMessage: jest.fn(() => jest.fn()),
    onNotificationOpenedApp: jest.fn(() => jest.fn()),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
    setBackgroundMessageHandler: jest.fn(),
    subscribeToTopic: jest.fn(() => Promise.resolve()),
    unsubscribeFromTopic: jest.fn(() => Promise.resolve()),
    deleteToken: jest.fn(() => Promise.resolve()),
    isDeviceRegisteredForRemoteMessages: true,
  });
  messaging.AuthorizationStatus = {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  };
  return { default: messaging };
});

// ---------------------------------------------------------------------------
// 15. @sentry/react-native — no-op stubs
// ---------------------------------------------------------------------------
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
  setExtra: jest.fn(),
  setContext: jest.fn(),
  withScope: jest.fn((fn) => fn({ setTag: jest.fn(), setExtra: jest.fn() })),
  startTransaction: jest.fn(() => ({ finish: jest.fn(), setTag: jest.fn() })),
  wrap: jest.fn((component) => component),
  ErrorBoundary: ({ children }) => children,
  Sentry: {
    init: jest.fn(),
    captureException: jest.fn(),
    captureMessage: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// 16. @gorhom/bottom-sheet — use the package's own official mock
// ---------------------------------------------------------------------------
jest.mock('@gorhom/bottom-sheet', () =>
  require('@gorhom/bottom-sheet/mock')
);

// ---------------------------------------------------------------------------
// 17. Per-test resets to avoid state leakage across tests
// ---------------------------------------------------------------------------
beforeEach(() => {
  // Reset expo-secure-store in-memory store
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const SecureStore = require('expo-secure-store');
  if (typeof SecureStore.__reset === 'function') {
    SecureStore.__reset();
  }

  // Reset @react-native-community/netinfo to default (connected) state
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const NetInfo = require('@react-native-community/netinfo');
  if (NetInfo._defaultState) {
    NetInfo._state = { ...NetInfo._defaultState };
    if (typeof NetInfo.fetch.mockResolvedValue === 'function') {
      NetInfo.fetch.mockResolvedValue({ ...NetInfo._defaultState });
    }
    if (typeof NetInfo.useNetInfo.mockReturnValue === 'function') {
      NetInfo.useNetInfo.mockReturnValue({ ...NetInfo._defaultState });
    }
    if (NetInfo._listeners) {
      NetInfo._listeners.clear();
    }
  }
});

// ---------------------------------------------------------------------------
// react-native-keyboard-controller needs its native module; the package ships a JS mock.
// ---------------------------------------------------------------------------
jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));

// ---------------------------------------------------------------------------
// react-native-safe-area-context: zero insets without a provider, so sheets and bars render in tests.
// ---------------------------------------------------------------------------
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
