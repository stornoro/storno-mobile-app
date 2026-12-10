import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { Centrifuge, UnauthorizedError } from 'centrifuge';
import type { Subscription, PublicationContext } from 'centrifuge';
import { centrifugoApi } from '../api/centrifugo';
import { getServerHost } from '../utils/constants';
import { isPlanLimitError } from '../utils/apiErrors';

let centrifuge: Centrifuge | null = null;
const subscriptions = new Map<string, Subscription>();
// Several hooks listen on one channel (the tab layout and the sync screen both use the
// company's invoice channel). Each keeps its own callback; the channel is left only when the
// last one goes.
type ChannelCallback = (data: any) => void;
const listeners = new Map<string, Set<ChannelCallback>>();
// The backend answered 402 PLAN_LIMIT: realtime is not part of this organization's
// plan. Stay offline until the client is destroyed (logout) instead of asking for a
// token on every reconnect attempt and every subscribe() call.
let realtimeUnavailable = false;

/**
 * Turn a token-endpoint failure into what centrifuge-js expects: an
 * UnauthorizedError makes the client (or subscription) give up for good, any
 * other error keeps its reconnect/backoff loop alive.
 */
function toCentrifugeError(error: unknown, what: string): unknown {
  if (isPlanLimitError(error)) {
    if (!realtimeUnavailable) {
      console.log(`[Centrifugo] ${what}: realtime not available on this plan, staying offline`);
    }
    realtimeUnavailable = true;
    return new UnauthorizedError('plan_limit');
  }
  return error;
}

function deriveWsUrl(): string | null {
  try {
    const host = getServerHost();
    const url = new URL(host);
    const protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';
    return `${protocol}//${url.host}/connection/websocket`;
  } catch {
    console.warn('[Centrifugo] Failed to derive WS URL from server host');
    return null;
  }
}

function getClient(): Centrifuge | null {
  if (centrifuge) return centrifuge;
  if (realtimeUnavailable) return null;

  const wsUrl = deriveWsUrl();
  if (!wsUrl) return null;

  console.log('[Centrifugo] Connecting to:', wsUrl);

  centrifuge = new Centrifuge(wsUrl, {
    getToken: async () => {
      console.log('[Centrifugo] Fetching connection token...');
      try {
        const res = await centrifugoApi.connectionToken();
        console.log('[Centrifugo] Got connection token');
        return res.data.token;
      } catch (error) {
        throw toCentrifugeError(error, 'connection token');
      }
    },
  });

  centrifuge.on('connected', (ctx) => {
    console.log('[Centrifugo] Connected:', ctx);
  });

  centrifuge.on('error', (ctx) => {
    console.warn('[Centrifugo] Connection error:', ctx);
  });

  return centrifuge;
}

function removeSub(channel: string) {
  const sub = subscriptions.get(channel);
  if (sub) {
    try { sub.unsubscribe(); } catch { /* already unsubscribed */ }
    sub.removeAllListeners();
    if (centrifuge) {
      try { centrifuge.removeSubscription(sub); } catch { /* ignore */ }
    }
    subscriptions.delete(channel);
  }
  listeners.delete(channel);
}

function destroyClient() {
  subscriptions.forEach((_sub, channel) => {
    removeSub(channel);
  });
  subscriptions.clear();
  listeners.clear();

  if (centrifuge) {
    centrifuge.disconnect();
    centrifuge = null;
  }
  realtimeUnavailable = false;
}

export function useCentrifugo() {
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const handler = AppState.addEventListener('change', (nextState) => {
      if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
        if (centrifuge && !realtimeUnavailable && centrifuge.state !== 'connected' && centrifuge.state !== 'connecting') {
          centrifuge.connect();
        }
      } else if (nextState.match(/inactive|background/)) {
        if (centrifuge) {
          centrifuge.disconnect();
        }
      }
      appStateRef.current = nextState;
    });

    return () => handler.remove();
  }, []);

  function connect() {
    const client = getClient();
    if (client && client.state !== 'connected' && client.state !== 'connecting') {
      client.connect();
    }
  }

  /**
   * Listen on a channel. Returns a function that removes this listener and leaves the
   * channel when it was the last one.
   */
  function subscribe(channel: string, callback: ChannelCallback): () => void {
    const off = () => unsubscribe(channel, callback);
    const client = getClient();
    if (!client) return off;

    const existing = subscriptions.get(channel);
    const reusable = existing && existing.state !== 'unsubscribed';

    // A subscription that fell out of use is rebuilt; the listeners it had stay
    const kept = listeners.get(channel) ?? new Set<ChannelCallback>();
    if (existing && !reusable) {
      console.log(`[Centrifugo] Cleaning stale subscription: ${channel} (state: ${existing.state})`);
      removeSub(channel);
    }
    kept.add(callback);
    listeners.set(channel, kept);

    if (reusable) {
      console.log(`[Centrifugo] Reusing existing subscription: ${channel}`);
      return off;
    }

    console.log(`[Centrifugo] Subscribing to: ${channel}`);
    const sub = client.newSubscription(channel, {
      getToken: async () => {
        console.log(`[Centrifugo] Fetching subscription token for: ${channel}`);
        try {
          const res = await centrifugoApi.subscriptionToken(channel);
          return res.data.token;
        } catch (error) {
          throw toCentrifugeError(error, `subscription token for ${channel}`);
        }
      },
    });

    sub.on('publication', (ctx: PublicationContext) => {
      console.log(`[Centrifugo] Publication on ${channel}:`, ctx.data?.type);
      for (const listener of [...(listeners.get(channel) ?? [])]) {
        try {
          listener(ctx.data);
        } catch (error) {
          console.warn(`[Centrifugo] Listener failed on ${channel}:`, error);
        }
      }
    });
    sub.on('subscribed', () => {
      console.log(`[Centrifugo] Subscribed to: ${channel}`);
    });
    sub.on('error', (ctx) => {
      console.warn(`[Centrifugo] Subscription error on ${channel}:`, ctx);
    });

    sub.subscribe();
    subscriptions.set(channel, sub);

    // Ensure connected
    if (client.state !== 'connected' && client.state !== 'connecting') {
      client.connect();
    }

    return off;
  }

  /** With a callback, only that listener goes; without one, the channel is dropped for all. */
  function unsubscribe(channel: string, callback?: ChannelCallback) {
    const set = listeners.get(channel);
    if (callback && set) {
      set.delete(callback);
      if (set.size > 0) return;
    }
    removeSub(channel);
  }

  function disconnect() {
    destroyClient();
  }

  return { connect, subscribe, unsubscribe, disconnect };
}
