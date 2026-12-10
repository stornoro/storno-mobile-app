import { useCallback, useEffect, useRef } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { versionApi, pickLocalizedMessage, type VersionGateTier } from '../api/version';
import { compareSemver } from '../utils/compareSemver';
import { useVersionStore } from '../stores/versionStore';
import { storage } from '../utils/storage';
import { STORAGE_KEYS } from '../utils/constants';

type VariantPlatform = 'ios' | 'android' | 'huawei';

function detectPlatform(): VariantPlatform | null {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') {
    // The AppGallery (no-GMS) build sets this flag at build time so the
    // runtime can pick the correct store URL without probing for Play
    // Services. Matches the same flag used in app.config.ts.
    return process.env.EXPO_PUBLIC_NO_GMS === 'true' ? 'huawei' : 'android';
  }
  return null;
}

/**
 * Polls /v1/version on cold start and every time the app returns from
 * background. Trusts the server-resolved `gate.tier` (blocking /
 * recommended / ok / unknown) when present and falls back to a local
 * semver compare against `min` and `latest` when an older backend omits
 * the gate field.
 */
export function useVersionCheck() {
  const { i18n } = useTranslation();
  const show = useVersionStore((s) => s.show);
  const appState = useRef(AppState.currentState);
  const lastCheckedAt = useRef(0);

  const check = useCallback(async () => {
    // Throttle: at most once every 30s. Foreground events can fire in
    // rapid succession (e.g. iOS Face ID flip-flop) and there's no value
    // in hammering the endpoint.
    const now = Date.now();
    if (now - lastCheckedAt.current < 30_000) return;
    lastCheckedAt.current = now;

    const platform = detectPlatform();
    if (!platform) return;

    const current = String(Constants.expoConfig?.version ?? '0.0.0');

    let response;
    try {
      response = await versionApi.get(platform, current);
    } catch (err) {
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log('[version-gate] fetch failed', err);
      }
      // Offline or server down — skip silently. The next foreground will retry.
      return;
    }

    if (__DEV__) {
      // eslint-disable-next-line no-console
      const { getApiBaseUrl } = require('../utils/constants');
      // eslint-disable-next-line no-console
      console.log('[version-gate] response', {
        baseURL: getApiBaseUrl(),
        current,
        platform,
        gate: response.gate,
        client: response.client,
      });
    }

    const info = response.client ?? response.mobile?.[platform];
    if (!info) return;

    // gate.* is override-aware (DB merged on top of YAML). info.* is the
    // raw YAML default. Prefer gate values whenever the server returned
    // them so the prompt's `latest`, `storeUrl` and dismissal check all
    // line up with the server's view of the world. Fall back to info.*
    // only for older backends that omit gate.
    const effectiveLatest = response.gate?.latest ?? info.latest;
    const effectiveMin = response.gate?.min ?? info.min;
    const effectiveStoreUrl = response.gate?.storeUrl ?? info.storeUrl;

    // Prefer the server-resolved tier when present so the client and
    // server agree. Fall back to a local semver compare for older
    // backends or when the server returns "unknown" (no version sent).
    let tier: VersionGateTier;
    if (response.gate && response.gate.tier !== 'unknown') {
      tier = response.gate.tier;
    } else {
      const belowMin = !!effectiveMin && compareSemver(current, effectiveMin) < 0;
      const belowLatest = !!effectiveLatest && compareSemver(current, effectiveLatest) < 0;
      tier = belowMin ? 'blocking' : belowLatest ? 'recommended' : 'ok';
    }

    // After the branch above tier is one of blocking/recommended/ok — the
    // `unknown` value is filtered out earlier and never reassigned.
    if (tier === 'ok') return;

    // Suppress the soft prompt if the user already dismissed this exact
    // version. Compare against `effectiveLatest` (override-aware) so a
    // dismissal at YAML 1.1.2 doesn't silently swallow a fresh override
    // bump to e.g. 1.5.99. The blocker tier is never persisted.
    if (tier === 'recommended') {
      const dismissed = await storage.get(STORAGE_KEYS.VERSION_DISMISSED);
      if (dismissed === effectiveLatest) return;
    }

    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('[version-gate] showing prompt', { tier, latest: effectiveLatest });
    }

    show({
      tier,
      current,
      latest: effectiveLatest,
      storeUrl: effectiveStoreUrl,
      message: pickLocalizedMessage(response.gate?.message, i18n.language),
      releaseNotesUrl: response.gate?.releaseNotesUrl ?? null,
    });
  }, [show, i18n.language]);

  useEffect(() => {
    void check();

    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (appState.current === 'background' && nextState === 'active') {
        void check();
      }
      appState.current = nextState;
    });

    return () => subscription.remove();
  }, [check]);
}
