import { create } from 'zustand';
import type { VersionGateTier } from '../api/version';

export interface VersionPromptState {
  /** Server-resolved upgrade tier — drives whether the prompt is dismissible. */
  tier: VersionGateTier;
  /** True when current install is below the server-declared minimum. */
  required: boolean;
  current: string;
  latest: string;
  storeUrl: string;
  /** Optional localized reason shown under the prompt body. */
  message: string | null;
  /** Optional "what's new" link rendered next to the Update button. */
  releaseNotesUrl: string | null;
  visible: boolean;
  show: (data: {
    tier: VersionGateTier;
    current: string;
    latest: string;
    storeUrl: string;
    message?: string | null;
    releaseNotesUrl?: string | null;
  }) => void;
  hide: () => void;
}

export const useVersionStore = create<VersionPromptState>((set) => ({
  tier: 'unknown',
  required: false,
  current: '0.0.0',
  latest: '0.0.0',
  storeUrl: '',
  message: null,
  releaseNotesUrl: null,
  visible: false,
  show: ({ tier, current, latest, storeUrl, message = null, releaseNotesUrl = null }) =>
    set({
      tier,
      required: tier === 'blocking',
      current,
      latest,
      storeUrl,
      message,
      releaseNotesUrl,
      visible: true,
    }),
  hide: () => set({ visible: false }),
}));
