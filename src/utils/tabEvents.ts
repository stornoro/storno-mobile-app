type Listener = () => void;
const listeners: Record<string, Set<Listener>> = {};

export const tabEvents = {
  on(tab: string, fn: Listener) {
    if (!listeners[tab]) listeners[tab] = new Set();
    listeners[tab].add(fn);
    return () => {
      listeners[tab]?.delete(fn);
    };
  },
  emit(tab: string) {
    listeners[tab]?.forEach((fn) => fn());
  },
};
