import { useEffect, useRef } from 'react';
import { NativeModules, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../stores/authStore';
import { deviceApi } from '../api/devices';
import { notificationApi } from '../api/notifications';
import { storage } from '../utils/storage';
import { STORAGE_KEYS } from '../utils/constants';
import { Sentry } from '../utils/sentry';
import { useCompanyStore } from '../stores/companyStore';
import { isPathAvailable } from '../utils/moduleRoutes';
import { getHttpStatus, isNetworkError, isPlanLimitError } from '../utils/apiErrors';

function markRead(data: any) {
  if (data?.notificationId && typeof data.notificationId === 'string') {
    notificationApi.markRead(data.notificationId).catch(() => {
      // Best-effort — the in-app feed will reconcile on next fetch.
    });
  }
}

/**
 * Resolve the deep-link route for a notification's data payload.
 *
 * The backend sends heterogeneous shapes across notification types, so we
 * normalize here rather than asking every call site to agree on field names:
 *   - AnafStatusChecker / StripeWebhook  → { invoiceId, invoiceNumber, ... }
 *   - Generic                            → { uuid, type: 'invoice' } (newer convention)
 *   - Sync errors / token warnings       → no target, open the feed
 *
 * Returns the route to push, or null if there's nothing specific to open.
 */
function resolveRoute(data: any): string | null {
  if (!data) return null;

  const type = typeof data.type === 'string' ? data.type : '';
  const invoiceUuid =
    (typeof data.invoiceId === 'string' && data.invoiceId) ||
    (typeof data.uuid === 'string' && type === 'invoice' && data.uuid) ||
    null;

  // Event types that are "about" a specific invoice (payment, ANAF validation,
  // proforma expiry, e-factura errors, due-date reminders, etc.).
  const isInvoiceEvent =
    type.startsWith('invoice.') ||
    type.startsWith('payment.') ||
    type.startsWith('efactura.') ||
    type.startsWith('proforma.') ||
    type === 'invoice';

  if (invoiceUuid && (isInvoiceEvent || !type)) {
    return `/(tabs)/invoices/${invoiceUuid}`;
  }

  // SPV inbox: somatii / decizii open the document itself, summaries open the list.
  if (type.startsWith('spv.')) {
    const documentId = typeof data.documentId === 'string' ? data.documentId : null;
    return documentId ? `/(tabs)/spv/${documentId}` : '/(tabs)/spv';
  }

  if (type === 'notification' || !invoiceUuid) {
    return '/(tabs)/notifications';
  }

  return null;
}

/** A tap on a notification of a module the company turned off opens nothing. */
function isRouteOpen(route: string): boolean {
  return isPathAvailable(route, useCompanyStore.getState().currentCompany()?.enabledModules);
}

function getMessaging() {
  if (!NativeModules.RNFBAppModule) return null;
  return require('@react-native-firebase/messaging').default;
}

/**
 * Decide whether a failed device registration is worth a Sentry report.
 *   - 402 PLAN_LIMIT: the plan has no mobile push; expected, handled by the caller.
 *   - 409: the token belongs to another account on this device; nothing to fix in-app.
 *   - network errors: the phone is offline; the next launch retries.
 *   - messaging/unknown: Google Play Services unreachable (emulator, no network).
 */
function shouldReportRegistrationError(error: any): boolean {
  if (isPlanLimitError(error) || isNetworkError(error)) return false;
  if (getHttpStatus(error) === 409) return false;
  return error?.code !== 'messaging/unknown';
}

export function usePushNotifications() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const router = useRouter();
  const queryClient = useQueryClient();
  // Token the backend currently knows for this session; skips duplicate registrations.
  const registeredToken = useRef<string | null>(null);
  // In-flight registration. On a fresh install FCM emits onTokenRefresh right after
  // getToken(), so the two registration paths used to race and the second insert
  // failed on the backend's unique token index.
  const inflight = useRef<Promise<void> | null>(null);
  // The organization's plan does not include push: stop hitting the endpoint until re-login.
  const planBlocked = useRef(false);

  const registerToken = async (token: string) => {
    if (planBlocked.current || registeredToken.current === token) return;
    if (inflight.current) {
      await inflight.current;
      if (planBlocked.current || registeredToken.current === token) return;
    }

    inflight.current = (async () => {
      try {
        const platform = Platform.OS === 'ios' ? 'ios' : 'android';
        await deviceApi.register(token, platform);
        await storage.set(STORAGE_KEYS.PUSH_TOKEN, token);
        registeredToken.current = token;
      } catch (error: any) {
        if (isPlanLimitError(error)) {
          planBlocked.current = true;
        } else if (shouldReportRegistrationError(error)) {
          Sentry.captureException(error);
        }
      } finally {
        inflight.current = null;
      }
    })();

    await inflight.current;
  };

  // Forget session state on logout so the next account registers afresh.
  useEffect(() => {
    if (!isAuthenticated) {
      registeredToken.current = null;
      planBlocked.current = false;
    }
  }, [isAuthenticated]);

  // Register for push notifications when authenticated
  useEffect(() => {
    const messaging = getMessaging();
    if (!messaging || !isAuthenticated) return;

    (async () => {
      try {
        const authStatus = await messaging().requestPermission();
        const granted =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (!granted) return;

        const token = await messaging().getToken();
        await registerToken(token);
      } catch (error: any) {
        if (shouldReportRegistrationError(error)) {
          Sentry.captureException(error);
        }
      }
    })();
  }, [isAuthenticated]);

  // Handle token rotation
  useEffect(() => {
    const messaging = getMessaging();
    if (!messaging || !isAuthenticated) return;

    const unsubscribe = messaging().onTokenRefresh((newToken: string) => {
      registerToken(newToken);
    });

    return unsubscribe;
  }, [isAuthenticated]);

  // Handle foreground notifications
  useEffect(() => {
    const messaging = getMessaging();
    if (!messaging) return;

    const unsubscribe = messaging().onMessage(async (_remoteMessage: any) => {
      // Notification received while app is in foreground.
      // On iOS, Firebase does not display a heads-up banner by default.
      // Refresh the unread count so the icon badge follows the server.
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });

    return unsubscribe;
  }, [queryClient]);

  // Handle notification tap from background state
  useEffect(() => {
    const messaging = getMessaging();
    if (!messaging) return;

    const unsubscribe = messaging().onNotificationOpenedApp((remoteMessage: any) => {
      const data = remoteMessage.data;
      markRead(data);
      const route = resolveRoute(data);
      if (route && isRouteOpen(route)) router.push(route);
    });

    return unsubscribe;
  }, [router]);

  // Handle notification tap from cold-start (quit state)
  useEffect(() => {
    const messaging = getMessaging();
    if (!messaging) return;

    messaging()
      .getInitialNotification()
      .then((remoteMessage: any) => {
        if (!remoteMessage) return;
        const data = remoteMessage.data;
        markRead(data);
        const route = resolveRoute(data);
        if (route && isRouteOpen(route)) router.push(route);
      });
  }, [router]);
}
