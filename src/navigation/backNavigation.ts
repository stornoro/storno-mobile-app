import type { Href } from 'expo-router';

export interface BackRouter {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: Href) => void;
}

/**
 * Leave the current screen: pop when the stack has something underneath, otherwise go to
 * the tab's root. A screen opened from a push notification, a deep link or another tab
 * can sit alone on its stack; the native back button then has nothing to pop and a tap
 * does nothing — this is what users report as "the back button does not work".
 */
export function goBackOrRoot(router: BackRouter, root: Href): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(root);
  }
}
