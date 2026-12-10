'use strict';

/**
 * Jest configuration for Expo SDK 54 / React Native 0.81 / React 19.
 *
 * Uses jest-expo as the base preset. The preset already handles:
 *   - babel-jest transform with Metro caller (ios platform)
 *   - asset file transforms (png, jpg, svg, ttf, etc.)
 *   - haste / moduleFileExtensions for .ios / .native / .ts(x)
 *   - transformIgnorePatterns for: react-native, @react-native,
 *     @react-native-community, expo, @expo, @expo-google-fonts,
 *     react-navigation, @react-navigation, @sentry/react-native, native-base
 *
 * This file extends only what the preset does not cover.
 *
 * @type {import('jest').Config}
 */
module.exports = {
  preset: 'jest-expo',

  // ---------------------------------------------------------------------------
  // Global mocks — loaded after jest matchers are in scope
  // ---------------------------------------------------------------------------
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // ---------------------------------------------------------------------------
  // transformIgnorePatterns
  //
  // The jest-expo preset default is:
  //   /node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|
  //     expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|
  //     @sentry/react-native|native-base))
  //
  // We replace it with an extended version that also transforms the additional
  // ESM / source-distributed packages this app depends on.
  // ---------------------------------------------------------------------------
  transformIgnorePatterns: [
    'node_modules/(?!(' +
      [
        // react-native core + ecosystem (from jest-expo default)
        'react-native',
        '@react-native',
        '@react-native-community',
        // expo packages (from jest-expo default)
        'expo',
        '@expo',
        '@expo-google-fonts',
        // navigation (from jest-expo default)
        'react-navigation',
        '@react-navigation',
        // sentry (from jest-expo default)
        '@sentry/react-native',
        // native-base (from jest-expo default)
        'native-base',
        // app-specific packages that ship ESM or source
        'zustand',
        '@tanstack/react-query',
        '@tanstack/query-core',
        'i18next',
        'react-i18next',
        'axios',
        '@gorhom/bottom-sheet',
        '@shopify/flash-list',
        'zeego',
        'centrifuge',
        'react-native-keyboard-controller',
        'react-native-worklets',
        'react-native-passkeys',
        'react-native-ios-context-menu',
        'react-native-ios-utilities',
        '@react-native-menu/menu',
        '@react-native-google-signin/google-signin',
        'react-native-webview',
      ].join('|') +
      '))',
    // Never transform the reanimated Babel plugin — it causes re-entrance errors
    'node_modules/react-native-reanimated/plugin/',
  ],

  // ---------------------------------------------------------------------------
  // moduleNameMapper — static asset imports resolve to an identity stub
  //
  // The @app/* alias lets test files inside app/(tabs)/... (where parentheses
  // in the directory name confuse Jest's relative-path regex resolver) import
  // project modules without needing a fragile ../../../ chain that Jest
  // mis-resolves due to the unescaped parens.
  // ---------------------------------------------------------------------------
  moduleNameMapper: {
    // Image / font / media assets
    '\\.(png|jpg|jpeg|gif|bmp|webp|psd|svg|avif|heic|m4v|mov|mp4|mpeg|mpg|webm|aac|aiff|caf|m4a|mp3|wav|pdf|yaml|yml|otf|ttf|zip)$':
      '<rootDir>/__mocks__/fileMock.js',
    // Alias for test files in parenthesised route dirs (e.g. app/(tabs)/…)
    '^@app/(.*)$': '<rootDir>/app/$1',
    '^@src/(.*)$': '<rootDir>/src/$1',
  },

  // ---------------------------------------------------------------------------
  // testMatch — covers __tests__ directories and co-located *.test / *.spec
  // ---------------------------------------------------------------------------
  testMatch: [
    '**/__tests__/**/*.test.{ts,tsx}',
    '**/__tests__/**/*.spec.{ts,tsx}',
    '**/?(*.)+(spec|test).{ts,tsx}',
  ],

  // ---------------------------------------------------------------------------
  // Coverage
  // ---------------------------------------------------------------------------
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'app/**/*.{ts,tsx}',
    // Exclude generated, fixture, and mock files
    '!src/**/*.d.ts',
    '!src/**/__fixtures__/**',
    '!src/**/__mocks__/**',
    '!app/**/*.d.ts',
  ],
};
