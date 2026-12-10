import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CartLine } from '../components/pos/types';

const STORAGE_KEY = 'pos_cart_v1';

interface CartState {
  loaded: boolean;
  cartByCompany: Record<string, CartLine[]>;
  load: () => Promise<void>;
  getCart: (companyId: string) => CartLine[];
  setCart: (companyId: string, lines: CartLine[]) => void;
  updateCart: (companyId: string, fn: (prev: CartLine[]) => CartLine[]) => void;
  clear: (companyId: string) => void;
}

async function persist(map: Record<string, CartLine[]>): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // best-effort; cart will fall back to in-memory only
  }
}

export const useCartStore = create<CartState>((set, get) => ({
  loaded: false,
  cartByCompany: {},

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, CartLine[]>;
        set({ cartByCompany: parsed, loaded: true });
        return;
      }
    } catch {
      // ignore — start with empty
    }
    set({ loaded: true });
  },

  getCart: (companyId) => get().cartByCompany[companyId] ?? [],

  setCart: (companyId, lines) => {
    const next = { ...get().cartByCompany, [companyId]: lines };
    set({ cartByCompany: next });
    void persist(next);
  },

  updateCart: (companyId, fn) => {
    const current = get().cartByCompany[companyId] ?? [];
    const next = { ...get().cartByCompany, [companyId]: fn(current) };
    set({ cartByCompany: next });
    void persist(next);
  },

  clear: (companyId) => {
    const next = { ...get().cartByCompany };
    delete next[companyId];
    set({ cartByCompany: next });
    void persist(next);
  },
}));
