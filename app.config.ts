import type { ExpoConfig, ConfigContext } from 'expo/config/index.js';
import { readFileSync } from 'fs';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));

export default ({ config }: ConfigContext): ExpoConfig => {
  // AppGallery / no-GMS variant: skip Firebase + Google Sign-In native config.
  // Must match the EXPO_PUBLIC_NO_GMS flag in react-native.config.js so that
  // both the Expo plugin layer and the React Native autolinking layer agree.
  const noGms = process.env.EXPO_PUBLIC_NO_GMS === 'true';

  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
  const androidGoogleServicesFile = process.env.EXPO_PUBLIC_ANDROID_GOOGLE_SERVICES_FILE || './google-services.json';
  const iosGoogleServicesFile = process.env.EXPO_PUBLIC_IOS_GOOGLE_SERVICES_FILE || './GoogleService-Info.plist';
  const googleIosUrlScheme = googleIosClientId
    ? `com.googleusercontent.apps.${googleIosClientId}`
    : '';

  return {
    ...config,
    name: 'Storno.ro',
    slug: 'storno',
    version: pkg.version,
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    scheme: 'storno',
    newArchEnabled: true,
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
      dark: {
        image: './assets/splash-icon.png',
        resizeMode: 'contain',
        backgroundColor: '#0f172a',
      },
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.storno.app',
      buildNumber: '1',
      ...(noGms ? {} : { googleServicesFile: iosGoogleServicesFile }),
      associatedDomains: [
        'webcredentials:storno.ro',
        'webcredentials:app.storno.ro',
      ],
      entitlements: {
        'aps-environment': 'production',
        'com.apple.developer.applesignin': ['Default'],
      },
      infoPlist: {
        NSFaceIDUsageDescription: 'Folosim Face ID pentru a proteja accesul la aplicatie.',
        NSPhotoLibraryUsageDescription: 'Storno foloseste accesul la galeria foto pentru a seta o imagine de profil.',
        NSCameraUsageDescription: 'Storno foloseste camera pentru poza de profil, scanarea codurilor de bare ale produselor si citirea IBAN-ului de pe card, extras sau cod QR.',
        UIBackgroundModes: ['fetch', 'remote-notification'],
        // Storno only uses standard HTTPS / Apple-provided crypto, no custom
        // algorithms — declaring `false` short-circuits the export-compliance
        // question in App Store Connect so each new build doesn't need a
        // manual answer before TestFlight can hand it out.
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      edgeToEdgeEnabled: true,
      package: 'com.storno.app',
      versionCode: 1,
      ...(noGms ? {} : { googleServicesFile: androidGoogleServicesFile }),
      permissions: ['android.permission.POST_NOTIFICATIONS'],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    extra: {
      eas: {
        projectId: '8d633386-dc28-425a-ac3d-2bd699d63212',
      },
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      ...(noGms
        ? []
        : ['@react-native-firebase/app', '@react-native-firebase/messaging']),
      '@react-native-community/datetimepicker',
      'expo-notifications',
      ['@sentry/react-native/expo', {
        organization: 'flo-qs',
        project: 'storno-mobile',
      }],
      ...(!noGms && googleIosUrlScheme
        ? [[
            '@react-native-google-signin/google-signin',
            { iosUrlScheme: googleIosUrlScheme },
          ] as [string, any]]
        : []),
      [
        'expo-build-properties',
        {
          android: {
            minSdkVersion: 28,
            // R8: shrink, optimize and obfuscate release builds (smaller AAB, mapping file for crashes)
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
          },
          ios: {
            useFrameworks: 'static',
            // ML Kit text recognition (IBAN scanning) needs 15.5; Expo's default is 15.1
            deploymentTarget: '15.5',
          },
        },
      ],
      [
        'expo-camera',
        {
          cameraPermission: 'Storno foloseste camera pentru a scana coduri de bare ale produselor in POS.',
          microphonePermission: false,
          recordAudioAndroid: false,
        },
      ],
      './plugins/withDisableNonModularWarning',
      './plugins/withR8Optimize',
      './plugins/withDarkModeBackgrounds',
      './plugins/withStornoWatchTarget',
      ...(noGms ? [] : ['./plugins/withFirebaseAppDelegate']),
    ],
  };
};
