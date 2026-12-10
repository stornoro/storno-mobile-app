/**
 * Unit tests for src/stores/cartStore.ts
 *
 * Uses Zustand's getState/setState API directly — no React rendering required.
 * AsyncStorage must be cleared in beforeEach because its mock retains state
 * across tests within the same process.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCartStore } from '../cartStore';
import type { CartLine } from '../../components/pos/types';

const STORAGE_KEY = 'pos_cart_v1';

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

function makeLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    key: 'k-1',
    productId: 'p-1',
    productCode: 'W-001',
    description: 'Widget',
    quantity: 1,
    unitPrice: 50,
    vatRate: '19',
    vatCategoryCode: 'S',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Reset between tests
// ---------------------------------------------------------------------------

beforeEach(async () => {
  // Reset only the data slices — do NOT pass `true` (replace) because that
  // would strip the action functions from the store state object.
  useCartStore.setState({ loaded: false, cartByCompany: {} });
  // Clear AsyncStorage mock — it retains state across tests within a process
  await AsyncStorage.clear();
});

// ---------------------------------------------------------------------------
// load()
// ---------------------------------------------------------------------------

describe('cartStore load', () => {
  it('sets loaded:true with empty cartByCompany when storage has no entry', async () => {
    await useCartStore.getState().load();
    const state = useCartStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.cartByCompany).toEqual({});
  });

  it('hydrates cartByCompany from valid persisted JSON', async () => {
    const stored = { 'co-1': [makeLine({ key: 'saved-line' })] };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    await useCartStore.getState().load();
    const state = useCartStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.cartByCompany['co-1']).toHaveLength(1);
    expect(state.cartByCompany['co-1'][0].key).toBe('saved-line');
  });

  it('sets loaded:true and keeps empty cart when stored JSON is malformed', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'not-valid-json{{');

    await useCartStore.getState().load();
    const state = useCartStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.cartByCompany).toEqual({});
  });

  it('is idempotent — calling load twice keeps correct state', async () => {
    const stored = { 'co-1': [makeLine({ key: 'line-a' })] };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    await useCartStore.getState().load();
    await useCartStore.getState().load();

    expect(useCartStore.getState().cartByCompany['co-1']).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// getCart()
// ---------------------------------------------------------------------------

describe('cartStore getCart', () => {
  it('returns [] for a company that has no stored cart', () => {
    expect(useCartStore.getState().getCart('no-such-company')).toEqual([]);
  });

  it('returns stored lines for a known company', () => {
    useCartStore.setState({
      cartByCompany: { 'co-1': [makeLine({ key: 'line-1' })] },
    });
    const lines = useCartStore.getState().getCart('co-1');
    expect(lines).toHaveLength(1);
    expect(lines[0].key).toBe('line-1');
  });
});

// ---------------------------------------------------------------------------
// setCart()
// ---------------------------------------------------------------------------

describe('cartStore setCart', () => {
  it('stores lines in in-memory state', () => {
    const lines = [makeLine({ key: 'new-line' })];
    useCartStore.getState().setCart('co-1', lines);
    expect(useCartStore.getState().cartByCompany['co-1']).toEqual(lines);
  });

  it('persists lines to AsyncStorage', async () => {
    const lines = [makeLine({ key: 'persisted' })];
    useCartStore.getState().setCart('co-1', lines);

    // Allow the fire-and-forget persist() promise to flush
    await Promise.resolve();

    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw!);
    expect(parsed['co-1'][0].key).toBe('persisted');
  });

  it('does not overwrite other companies', () => {
    useCartStore.setState({
      cartByCompany: { 'co-2': [makeLine({ key: 'co2-line' })] },
    });
    useCartStore.getState().setCart('co-1', [makeLine({ key: 'co1-line' })]);

    expect(useCartStore.getState().cartByCompany['co-2'][0].key).toBe('co2-line');
    expect(useCartStore.getState().cartByCompany['co-1'][0].key).toBe('co1-line');
  });

  it('replaces existing lines for the same company', () => {
    useCartStore.getState().setCart('co-1', [makeLine({ key: 'v1' })]);
    useCartStore.getState().setCart('co-1', [makeLine({ key: 'v2' }), makeLine({ key: 'v3' })]);
    const lines = useCartStore.getState().cartByCompany['co-1'];
    expect(lines).toHaveLength(2);
    expect(lines[0].key).toBe('v2');
  });
});

// ---------------------------------------------------------------------------
// updateCart()
// ---------------------------------------------------------------------------

describe('cartStore updateCart', () => {
  it('applies the updater function to current cart lines', () => {
    useCartStore.setState({
      cartByCompany: { 'co-1': [makeLine({ key: 'a', quantity: 1 })] },
    });
    useCartStore.getState().updateCart('co-1', (prev) =>
      prev.map((l) => ({ ...l, quantity: l.quantity + 1 })),
    );
    expect(useCartStore.getState().cartByCompany['co-1'][0].quantity).toBe(2);
  });

  it('uses [] as the seed when the company has no existing cart', () => {
    useCartStore.getState().updateCart('co-new', (prev) => [
      ...prev,
      makeLine({ key: 'first-item' }),
    ]);
    expect(useCartStore.getState().cartByCompany['co-new']).toHaveLength(1);
    expect(useCartStore.getState().cartByCompany['co-new'][0].key).toBe('first-item');
  });

  it('persists the updated lines to AsyncStorage', async () => {
    useCartStore.getState().updateCart('co-1', () => [makeLine({ key: 'updated-key' })]);
    await Promise.resolve();
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw!);
    expect(parsed['co-1'][0].key).toBe('updated-key');
  });
});

// ---------------------------------------------------------------------------
// clear()
// ---------------------------------------------------------------------------

describe('cartStore clear', () => {
  it('removes the target company from in-memory state', () => {
    useCartStore.setState({
      cartByCompany: {
        'co-1': [makeLine()],
        'co-2': [makeLine()],
      },
    });
    useCartStore.getState().clear('co-1');
    expect(useCartStore.getState().cartByCompany['co-1']).toBeUndefined();
  });

  it('does not affect other companies when clearing one', () => {
    useCartStore.setState({
      cartByCompany: {
        'co-1': [makeLine()],
        'co-2': [makeLine({ key: 'co2-remains' })],
      },
    });
    useCartStore.getState().clear('co-1');
    expect(useCartStore.getState().cartByCompany['co-2'][0].key).toBe('co2-remains');
  });

  it('persists the removal to AsyncStorage', async () => {
    useCartStore.setState({ cartByCompany: { 'co-1': [makeLine()] } });
    useCartStore.getState().clear('co-1');
    await Promise.resolve();
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw!);
    expect(parsed['co-1']).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Company isolation (cross-company guard)
// ---------------------------------------------------------------------------

describe('cartStore company isolation', () => {
  it('cart operations on company A do not read or modify company B data', async () => {
    // Seed company B
    const linesB = [makeLine({ key: 'b-line', description: 'B product' })];
    useCartStore.getState().setCart('co-B', linesB);
    await Promise.resolve();

    // Mutate company A
    useCartStore.getState().setCart('co-A', [makeLine({ key: 'a-line' })]);
    useCartStore.getState().updateCart('co-A', (prev) =>
      prev.map((l) => ({ ...l, quantity: 99 })),
    );
    useCartStore.getState().clear('co-A');

    // Company B untouched
    expect(useCartStore.getState().getCart('co-B')[0].key).toBe('b-line');
  });
});
