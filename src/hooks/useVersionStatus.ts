import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { versionApi, pickLocalizedMessage, type VersionGateTier } from '../api/version';
import { compareSemver, majorMinor } from '../utils/compareSemver';

type VariantPlatform = 'ios' | 'android' | 'huawei';

function detectPlatform(): VariantPlatform | null {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') {
    return process.env.EXPO_PUBLIC_NO_GMS === 'true' ? 'huawei' : 'android';
  }
  return null;
}

export interface VersionStatus {
  tier: VersionGateTier;
  current: string;
  latest: string;
  min: string;
  storeUrl: string | null;
  releaseNotesUrl: string | null;
  message: string | null;
  loading: boolean;
}

/**
 * Lightweight one-shot version probe for screens that want to render
 * the current update status inline (e.g. the About page) without
 * involving the versionStore that drives the prompt sheet. Returns
 * `loading: true` until the first response lands. On error we fall
 * back to `tier: 'unknown'` so the caller can still render a sensible
 * default rather than a perpetual spinner.
 */
export function useVersionStatus(): VersionStatus {
  const { i18n } = useTranslation();
  const [status, setStatus] = useState<VersionStatus>({
    tier: 'unknown',
    current: String(Constants.expoConfig?.version ?? '0.0.0'),
    latest: '',
    min: '',
    storeUrl: null,
    releaseNotesUrl: null,
    message: null,
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    const platform = detectPlatform();
    if (!platform) {
      setStatus(prev => ({ ...prev, tier: 'unknown', loading: false }));
      return;
    }
    const current = String(Constants.expoConfig?.version ?? '0.0.0');

    versionApi
      .get(platform, current)
      .then(response => {
        if (cancelled) return;
        const info = response.client ?? response.mobile?.[platform];
        const effectiveLatest = response.gate?.latest ?? info?.latest ?? '';
        const effectiveMin = response.gate?.min ?? info?.min ?? '';
        const effectiveStoreUrl = response.gate?.storeUrl ?? info?.storeUrl ?? null;

        let tier: VersionGateTier;
        if (response.gate && response.gate.tier !== 'unknown') {
          tier = response.gate.tier;
        } else if (effectiveMin && compareSemver(current, effectiveMin) < 0) {
          tier = 'blocking';
        } else if (effectiveLatest && compareSemver(current, effectiveLatest) < 0) {
          // Every major or minor release is mandatory; only an older patch is optional.
          tier = majorMinor(current) === majorMinor(effectiveLatest) ? 'recommended' : 'blocking';
        } else {
          tier = 'ok';
        }

        setStatus({
          tier,
          current,
          latest: effectiveLatest,
          min: effectiveMin,
          storeUrl: effectiveStoreUrl,
          releaseNotesUrl: response.gate?.releaseNotesUrl ?? null,
          message: pickLocalizedMessage(response.gate?.message, i18n.language),
          loading: false,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setStatus(prev => ({ ...prev, loading: false }));
      });

    return () => {
      cancelled = true;
    };
  }, [i18n.language]);

  return status;
}
