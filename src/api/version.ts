import client from './client';

export interface PlatformVersionInfo {
  latest: string;
  min: string;
  storeUrl: string;
}

export type VersionGateTier = 'blocking' | 'recommended' | 'ok' | 'unknown';

export interface VersionGate {
  tier: VersionGateTier;
  latest: string;
  min: string;
  storeUrl: string | null;
  releaseNotesUrl: string | null;
  /**
   * Locale-keyed message the server wants to surface under the prompt
   * (e.g. "Critical security update"). Map of locale → string. The client
   * picks the entry matching the active i18n language, falls back to en,
   * then to any first available entry.
   */
  message: Record<string, string> | null;
}

export interface VersionResponse {
  version: string;
  web: { latest: string; min: string; releaseNotes?: string | null };
  mobile: {
    ios?: PlatformVersionInfo;
    android?: PlatformVersionInfo;
    huawei?: PlatformVersionInfo;
  };
  platform?: string;
  client?: PlatformVersionInfo;
  /**
   * Present when ?platform= and a client version (?version= or
   * X-App-Version header) are both supplied. The server resolves the
   * upgrade tier so the client doesn't have to compare versions itself.
   * Older backends omit this field — callers must keep a local fallback.
   */
  gate?: VersionGate;
}

export const versionApi = {
  /**
   * Public, unauthenticated endpoint. Pass `?platform=ios|android|huawei`
   * so the API echoes back the relevant store URL on `client` for free,
   * and `version` so the API resolves the upgrade tier on `gate`.
   */
  get: async (
    platform?: 'ios' | 'android' | 'huawei',
    version?: string,
  ): Promise<VersionResponse> => {
    const params: Record<string, string> = {};
    if (platform) params.platform = platform;
    if (version) params.version = version;

    const { data } = await client.get<VersionResponse>('/v1/version', {
      params: Object.keys(params).length ? params : undefined,
    });
    return data;
  },
};

/**
 * Pick the locale-appropriate string from a server-provided message map.
 * Order: requested locale → en → any. Returns null when the map is empty
 * or unset so callers can render their own fallback copy.
 */
export function pickLocalizedMessage(
  message: Record<string, string> | null | undefined,
  locale: string,
): string | null {
  if (!message) return null;
  if (message[locale]) return message[locale]!;
  // Try base language (e.g. "en-US" → "en")
  const base = locale.split('-')[0];
  if (base && message[base]) return message[base]!;
  if (message.en) return message.en;
  const first = Object.values(message)[0];
  return first ?? null;
}
