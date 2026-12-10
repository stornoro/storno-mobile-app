import { useAuthStore } from '../stores/authStore';
import type { WhiteLabelBranding } from '../types';

const HEX = /^#[0-9a-fA-F]{6}$/;

export interface ResolvedWhiteLabel {
  isActive: boolean;
  appName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  removeBranding: boolean;
}

/**
 * Per-organization branding resolved from /me. The backend only includes
 * `whiteLabel` when the org is on Business and has enabled it, so the mere
 * presence of the object means it is active.
 */
export function useWhiteLabel(): ResolvedWhiteLabel {
  const wl = useAuthStore((s) => s.user?.organization?.whiteLabel) as WhiteLabelBranding | null | undefined;

  return {
    isActive: !!wl,
    appName: wl?.appName ?? null,
    logoUrl: wl?.logoUrl ?? null,
    primaryColor: wl?.primaryColor && HEX.test(wl.primaryColor) ? wl.primaryColor : null,
    removeBranding: wl?.removeBranding === true,
  };
}
