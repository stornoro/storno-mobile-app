import { create } from 'zustand';

interface ApiHealthState {
  serverDown: boolean;
  consecutiveErrors: number;
  recordError(status: number): void;
  recordSuccess(): void;
}

const THRESHOLD = 3;

export const useApiHealthStore = create<ApiHealthState>((set) => ({
  serverDown: false,
  consecutiveErrors: 0,
  recordError: (status: number) => {
    if (status >= 500) {
      set((state) => {
        const count = state.consecutiveErrors + 1;
        return { consecutiveErrors: count, serverDown: count >= THRESHOLD };
      });
    }
  },
  recordSuccess: () => {
    set((state) =>
      state.consecutiveErrors > 0
        ? { consecutiveErrors: 0, serverDown: false }
        : state
    );
  },
}));
