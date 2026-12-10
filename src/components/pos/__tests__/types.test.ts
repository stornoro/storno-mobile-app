/**
 * Unit tests for src/components/pos/types.ts
 *
 * All functions are pure — no React, no native modules, no I/O.
 * Each describe block mirrors one exported helper.
 */

import {
  lineFromProduct,
  lineGrossBeforeDiscount,
  lineGrossAfterDiscount,
  rescaleDiscount,
  computeTotals,
  applyBulkDiscount,
  clearAllDiscounts,
  recomputeSgrLine,
  SGR_DEPOSIT_KEY,
  type CartLine,
} from '../types';
import type { Product } from '../../../types';

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Widget',
    code: 'W-001',
    description: null,
    unitOfMeasure: 'buc',
    defaultPrice: '100.00',
    currency: 'RON',
    vatRate: '19',
    vatCategoryCode: 'S',
    isService: false,
    isActive: true,
    usage: 'general',
    ncCode: null,
    cpvCode: null,
    color: null,
    category: null,
    sgrAmount: null,
    source: 'manual',
    lastSyncedAt: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: null,
    ...overrides,
  };
}

/**
 * Builds a CartLine with stable key so tests don't depend on Date.now().
 */
function makeLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    key: 'k-1',
    productId: 'p-1',
    productCode: 'W-001',
    description: 'Widget',
    quantity: 1,
    unitPrice: 100,
    vatRate: '19',
    vatCategoryCode: 'S',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// lineFromProduct
// ---------------------------------------------------------------------------

describe('lineFromProduct', () => {
  it('sets quantity to 1', () => {
    expect(lineFromProduct(makeProduct()).quantity).toBe(1);
  });

  it('parses defaultPrice string as a float for unitPrice', () => {
    expect(lineFromProduct(makeProduct({ defaultPrice: '49.99' })).unitPrice).toBe(49.99);
  });

  it('defaults unitPrice to 0 when defaultPrice is not numeric', () => {
    expect(lineFromProduct(makeProduct({ defaultPrice: 'N/A' })).unitPrice).toBe(0);
  });

  it('defaults unitPrice to 0 when defaultPrice is empty string', () => {
    expect(lineFromProduct(makeProduct({ defaultPrice: '' })).unitPrice).toBe(0);
  });

  it('sets discount to 0', () => {
    expect(lineFromProduct(makeProduct()).discount).toBe(0);
  });

  it('sets discountPercent to 0', () => {
    expect(lineFromProduct(makeProduct()).discountPercent).toBe(0);
  });

  it('falls back vatCategoryCode to "S" when product has falsy value (empty string)', () => {
    expect(lineFromProduct(makeProduct({ vatCategoryCode: '' })).vatCategoryCode).toBe('S');
  });

  it('preserves vatCategoryCode when product has a truthy value', () => {
    expect(lineFromProduct(makeProduct({ vatCategoryCode: 'E' })).vatCategoryCode).toBe('E');
  });

  it('falls back unitOfMeasure to "buc" when product has falsy value (empty string)', () => {
    expect(lineFromProduct(makeProduct({ unitOfMeasure: '' })).unitOfMeasure).toBe('buc');
  });

  it('preserves unitOfMeasure when product has a truthy value', () => {
    expect(lineFromProduct(makeProduct({ unitOfMeasure: 'kg' })).unitOfMeasure).toBe('kg');
  });

  it('copies productId from product.id', () => {
    expect(lineFromProduct(makeProduct({ id: 'p-42' })).productId).toBe('p-42');
  });

  it('copies description from product.name', () => {
    expect(lineFromProduct(makeProduct({ name: 'Special Item' })).description).toBe('Special Item');
  });

  it('copies vatRate from product', () => {
    expect(lineFromProduct(makeProduct({ vatRate: '9' })).vatRate).toBe('9');
  });

  it('maps null product code to undefined productCode', () => {
    expect(lineFromProduct(makeProduct({ code: null })).productCode).toBeUndefined();
  });

  it('maps truthy product code to productCode string', () => {
    expect(lineFromProduct(makeProduct({ code: 'SKU-7' })).productCode).toBe('SKU-7');
  });
});

// ---------------------------------------------------------------------------
// lineGrossBeforeDiscount
// ---------------------------------------------------------------------------

describe('lineGrossBeforeDiscount', () => {
  it('returns unitPrice * quantity for integer values', () => {
    expect(lineGrossBeforeDiscount(makeLine({ unitPrice: 50, quantity: 3 }))).toBeCloseTo(150, 2);
  });

  it('handles fractional unit prices', () => {
    expect(lineGrossBeforeDiscount(makeLine({ unitPrice: 9.99, quantity: 4 }))).toBeCloseTo(39.96, 2);
  });

  it('returns 0 when quantity is 0', () => {
    expect(lineGrossBeforeDiscount(makeLine({ unitPrice: 100, quantity: 0 }))).toBe(0);
  });

  it('returns 0 when unitPrice is 0', () => {
    expect(lineGrossBeforeDiscount(makeLine({ unitPrice: 0, quantity: 5 }))).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// lineGrossAfterDiscount
// ---------------------------------------------------------------------------

describe('lineGrossAfterDiscount', () => {
  it('returns gross minus discount', () => {
    expect(lineGrossAfterDiscount(makeLine({ unitPrice: 100, quantity: 2, discount: 30 }))).toBeCloseTo(170, 2);
  });

  it('returns full gross when discount is 0', () => {
    expect(lineGrossAfterDiscount(makeLine({ unitPrice: 25, quantity: 4, discount: 0 }))).toBeCloseTo(100, 2);
  });

  it('clamps to 0 when discount exceeds gross', () => {
    expect(lineGrossAfterDiscount(makeLine({ unitPrice: 10, quantity: 1, discount: 999 }))).toBe(0);
  });

  it('returns 0 when discount equals gross exactly', () => {
    expect(lineGrossAfterDiscount(makeLine({ unitPrice: 50, quantity: 1, discount: 50 }))).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// rescaleDiscount
// ---------------------------------------------------------------------------

describe('rescaleDiscount', () => {
  it('recomputes absolute discount from discountPercent when discountPercent > 0', () => {
    // gross = 200 (100 * 2), 10% => 20
    const line = makeLine({ unitPrice: 100, quantity: 2, discount: 5, discountPercent: 10 });
    const result = rescaleDiscount(line);
    expect(result.discount).toBeCloseTo(20, 2);
    expect(result.discountPercent).toBe(10);
  });

  it('uses new gross when quantity changed for percent-based line', () => {
    // gross = 300 (100 * 3), 25% => 75
    const line = makeLine({ unitPrice: 100, quantity: 3, discount: 0, discountPercent: 25 });
    const result = rescaleDiscount(line);
    expect(result.discount).toBeCloseTo(75, 2);
  });

  it('clamps fixed-amount discount to gross when discount > gross', () => {
    // gross = 50, fixed discount 80 exceeds it -> clamp to 50
    const line = makeLine({ unitPrice: 50, quantity: 1, discount: 80, discountPercent: 0 });
    const result = rescaleDiscount(line);
    expect(result.discount).toBeCloseTo(50, 2);
  });

  it('returns exact same reference when no discount conditions apply (0,0)', () => {
    const line = makeLine({ unitPrice: 100, quantity: 1, discount: 0, discountPercent: 0 });
    expect(rescaleDiscount(line)).toBe(line);
  });

  it('returns exact same reference when fixed discount is within gross', () => {
    const line = makeLine({ unitPrice: 100, quantity: 1, discount: 10, discountPercent: 0 });
    expect(rescaleDiscount(line)).toBe(line);
  });

  it('does not mutate original line', () => {
    const line = makeLine({ unitPrice: 100, quantity: 2, discount: 5, discountPercent: 10 });
    const original = { ...line };
    rescaleDiscount(line);
    expect(line.discount).toBe(original.discount);
  });
});

// ---------------------------------------------------------------------------
// computeTotals
// ---------------------------------------------------------------------------

describe('computeTotals', () => {
  it('returns all-zero totals for empty cart', () => {
    const t = computeTotals([]);
    expect(t.total).toBe(0);
    expect(t.vat).toBe(0);
    expect(t.subtotal).toBe(0);
    expect(t.itemCount).toBe(0);
    expect(t.discountTotal).toBe(0);
  });

  it('computes VAT-inclusive total, VAT and subtotal for a single 19% line', () => {
    // gross-inclusive 119 => VAT = 119 - 119/1.19 = 19, net = 100
    const line = makeLine({ unitPrice: 119, quantity: 1, vatRate: '19', discount: 0 });
    const t = computeTotals([line]);
    expect(t.total).toBeCloseTo(119, 2);
    expect(t.vat).toBeCloseTo(19, 2);
    expect(t.subtotal).toBeCloseTo(100, 2);
    expect(t.itemCount).toBe(1);
    expect(t.discountTotal).toBe(0);
  });

  it('sums total and itemCount across multiple lines', () => {
    const lines = [
      makeLine({ key: 'a', unitPrice: 119, quantity: 1, vatRate: '19', discount: 0 }),
      makeLine({ key: 'b', unitPrice: 24.4, quantity: 1, vatRate: '5', discount: 0 }),
    ];
    const t = computeTotals(lines);
    expect(t.total).toBeCloseTo(119 + 24.4, 2);
    expect(t.itemCount).toBe(2);
  });

  it('subtracts discount before computing VAT and adds it to discountTotal', () => {
    // gross 119, discount 19 => after-discount gross = 100
    // VAT 19% inclusive: 100 - 100/1.19 ≈ 15.966
    const line = makeLine({ unitPrice: 119, quantity: 1, vatRate: '19', discount: 19 });
    const t = computeTotals([line]);
    expect(t.total).toBeCloseTo(100, 2);
    expect(t.discountTotal).toBeCloseTo(19, 2);
    expect(t.vat).toBeCloseTo(100 - 100 / 1.19, 2);
    expect(t.subtotal).toBeCloseTo(100 / 1.19, 2);
  });

  it('handles 0% VAT rate — all gross becomes subtotal, vat is 0', () => {
    const line = makeLine({ unitPrice: 50, quantity: 2, vatRate: '0', discount: 0 });
    const t = computeTotals([line]);
    expect(t.total).toBeCloseTo(100, 2);
    expect(t.vat).toBeCloseTo(0, 2);
    expect(t.subtotal).toBeCloseTo(100, 2);
  });

  it('accumulates itemCount from quantity across lines', () => {
    const lines = [
      makeLine({ key: 'a', quantity: 3 }),
      makeLine({ key: 'b', quantity: 2 }),
    ];
    expect(computeTotals(lines).itemCount).toBe(5);
  });

  it('subtotal equals total minus vat', () => {
    const line = makeLine({ unitPrice: 59.5, quantity: 2, vatRate: '19', discount: 5 });
    const t = computeTotals([line]);
    expect(t.subtotal).toBeCloseTo(t.total - t.vat, 5);
  });
});

// ---------------------------------------------------------------------------
// applyBulkDiscount — percent mode
// ---------------------------------------------------------------------------

describe('applyBulkDiscount (percent)', () => {
  it('returns the exact same array reference for empty input', () => {
    const lines: CartLine[] = [];
    expect(applyBulkDiscount(lines, 'percent', 10)).toBe(lines);
  });

  it('sets discountPercent on every line to the given value', () => {
    const lines = [
      makeLine({ key: 'a', unitPrice: 100, quantity: 1 }),
      makeLine({ key: 'b', unitPrice: 200, quantity: 2 }),
    ];
    const result = applyBulkDiscount(lines, 'percent', 10);
    expect(result[0].discountPercent).toBe(10);
    expect(result[1].discountPercent).toBe(10);
  });

  it('computes discount as gross * pct/100 per line', () => {
    const lines = [
      makeLine({ key: 'a', unitPrice: 100, quantity: 1 }),  // gross=100, 10%=10
      makeLine({ key: 'b', unitPrice: 200, quantity: 2 }),  // gross=400, 10%=40
    ];
    const result = applyBulkDiscount(lines, 'percent', 10);
    expect(result[0].discount).toBeCloseTo(10, 2);
    expect(result[1].discount).toBeCloseTo(40, 2);
  });

  it('caps percent at 100 when value > 100', () => {
    const lines = [makeLine({ unitPrice: 100, quantity: 1 })];
    const result = applyBulkDiscount(lines, 'percent', 120);
    expect(result[0].discountPercent).toBe(100);
    expect(result[0].discount).toBeCloseTo(100, 2);
  });

  it('floors percent at 0 when value is negative', () => {
    const lines = [makeLine({ unitPrice: 100, quantity: 1 })];
    const result = applyBulkDiscount(lines, 'percent', -5);
    expect(result[0].discountPercent).toBe(0);
    expect(result[0].discount).toBeCloseTo(0, 2);
  });

  it('replaces any existing per-line discounts', () => {
    const lines = [makeLine({ unitPrice: 100, quantity: 1, discount: 50, discountPercent: 50 })];
    const result = applyBulkDiscount(lines, 'percent', 10);
    expect(result[0].discountPercent).toBe(10);
    expect(result[0].discount).toBeCloseTo(10, 2);
  });

  it('does not mutate the original lines array', () => {
    const lines = [makeLine({ unitPrice: 100, quantity: 1, discount: 0, discountPercent: 0 })];
    applyBulkDiscount(lines, 'percent', 10);
    expect(lines[0].discount).toBe(0);
    expect(lines[0].discountPercent).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// applyBulkDiscount — fixed mode
// ---------------------------------------------------------------------------

describe('applyBulkDiscount (fixed)', () => {
  it('returns the exact same array reference for empty input', () => {
    const lines: CartLine[] = [];
    expect(applyBulkDiscount(lines, 'fixed', 10)).toBe(lines);
  });

  it('distributes proportionally and the rounded sum equals the requested amount exactly', () => {
    // Grosses 10.01 + 10.02 + 10.03 = 30.06; split 5.00
    const lines = [
      makeLine({ key: 'a', unitPrice: 10.01, quantity: 1 }),
      makeLine({ key: 'b', unitPrice: 10.02, quantity: 1 }),
      makeLine({ key: 'c', unitPrice: 10.03, quantity: 1 }),
    ];
    const result = applyBulkDiscount(lines, 'fixed', 5.00);
    const sum = Math.round(result.reduce((s, l) => s + l.discount, 0) * 100) / 100;
    expect(sum).toBe(5.00);
  });

  it('clears discountPercent on all lines', () => {
    const lines = [
      makeLine({ key: 'a', unitPrice: 50, quantity: 1, discountPercent: 15 }),
      makeLine({ key: 'b', unitPrice: 50, quantity: 1, discountPercent: 5 }),
    ];
    const result = applyBulkDiscount(lines, 'fixed', 10);
    expect(result[0].discountPercent).toBe(0);
    expect(result[1].discountPercent).toBe(0);
  });

  it('caps the discount at totalGross when value > totalGross', () => {
    // gross = 100, value = 200 -> cap at 100
    const lines = [makeLine({ unitPrice: 100, quantity: 1 })];
    const result = applyBulkDiscount(lines, 'fixed', 200);
    expect(result[0].discount).toBeCloseTo(100, 2);
  });

  it('sets all discounts to 0 when totalGross is 0 (all qty=0)', () => {
    const lines = [
      makeLine({ key: 'a', unitPrice: 100, quantity: 0 }),
      makeLine({ key: 'b', unitPrice: 50, quantity: 0 }),
    ];
    const result = applyBulkDiscount(lines, 'fixed', 30);
    expect(result[0].discount).toBe(0);
    expect(result[1].discount).toBe(0);
    expect(result[0].discountPercent).toBe(0);
    expect(result[1].discountPercent).toBe(0);
  });

  it('clamps negative value to 0 (all discounts become 0)', () => {
    const lines = [makeLine({ unitPrice: 100, quantity: 1 })];
    const result = applyBulkDiscount(lines, 'fixed', -20);
    expect(result[0].discount).toBe(0);
  });

  it('replaces previous per-line discounts', () => {
    const lines = [makeLine({ key: 'a', unitPrice: 100, quantity: 1, discount: 50, discountPercent: 50 })];
    const result = applyBulkDiscount(lines, 'fixed', 10);
    expect(result[0].discount).toBeCloseTo(10, 2);
    expect(result[0].discountPercent).toBe(0);
  });

  it('assigns the largest share to the largest-discount line for rounding reconciliation', () => {
    // Equal grosses -> equal shares -> remainder lands on line 0 (first with max discount after initial round)
    // Just verify the sum contract holds for a two-line case.
    const lines = [
      makeLine({ key: 'a', unitPrice: 33.33, quantity: 1 }),
      makeLine({ key: 'b', unitPrice: 33.34, quantity: 1 }),
    ];
    const result = applyBulkDiscount(lines, 'fixed', 10.00);
    const sum = Math.round(result.reduce((s, l) => s + l.discount, 0) * 100) / 100;
    expect(sum).toBe(10.00);
  });

  it('does not mutate the original lines array', () => {
    const lines = [makeLine({ unitPrice: 100, quantity: 1, discount: 0, discountPercent: 0 })];
    applyBulkDiscount(lines, 'fixed', 10);
    expect(lines[0].discount).toBe(0);
    expect(lines[0].discountPercent).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// clearAllDiscounts
// ---------------------------------------------------------------------------

describe('clearAllDiscounts', () => {
  it('sets discount to 0 on every line', () => {
    const lines = [
      makeLine({ key: 'a', discount: 20, discountPercent: 10 }),
      makeLine({ key: 'b', discount: 5.5, discountPercent: 0 }),
    ];
    clearAllDiscounts(lines).forEach((l) => expect(l.discount).toBe(0));
  });

  it('sets discountPercent to 0 on every line', () => {
    const lines = [
      makeLine({ key: 'a', discountPercent: 10 }),
      makeLine({ key: 'b', discountPercent: 25 }),
    ];
    clearAllDiscounts(lines).forEach((l) => expect(l.discountPercent).toBe(0));
  });

  it('preserves all other fields unchanged', () => {
    const line = makeLine({ discount: 10, discountPercent: 5, unitPrice: 99.99, quantity: 3 });
    const [result] = clearAllDiscounts([line]);
    expect(result.unitPrice).toBe(99.99);
    expect(result.quantity).toBe(3);
    expect(result.description).toBe(line.description);
    expect(result.vatRate).toBe(line.vatRate);
    expect(result.vatCategoryCode).toBe(line.vatCategoryCode);
    expect(result.key).toBe(line.key);
  });

  it('returns an empty array for empty input', () => {
    expect(clearAllDiscounts([])).toEqual([]);
  });

  it('does not mutate the original lines', () => {
    const line = makeLine({ discount: 20, discountPercent: 10 });
    clearAllDiscounts([line]);
    expect(line.discount).toBe(20);
    expect(line.discountPercent).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// recomputeSgrLine — Romanian recyclable-container deposit auto-line
// ---------------------------------------------------------------------------

describe('recomputeSgrLine', () => {
  const LABEL = 'Garantie SGR';

  it('passes through when no SGR products are present', () => {
    const lines = [makeLine({ key: 'a' }), makeLine({ key: 'b' })];
    const out = recomputeSgrLine(lines, LABEL);
    expect(out).toHaveLength(2);
    expect(out.find((l) => l.sgrManaged)).toBeUndefined();
  });

  it('appends a deposit line for one SGR product', () => {
    const lines = [makeLine({ key: 'water', quantity: 3, sgrAmount: 0.5 })];
    const out = recomputeSgrLine(lines, LABEL);
    expect(out).toHaveLength(2);
    const deposit = out[1];
    expect(deposit.key).toBe(SGR_DEPOSIT_KEY);
    expect(deposit.sgrManaged).toBe(true);
    expect(deposit.description).toBe(LABEL);
    expect(deposit.quantity).toBe(3);
    expect(deposit.unitPrice).toBeCloseTo(0.5, 2);
    expect(deposit.vatRate).toBe('0');
    expect(deposit.vatCategoryCode).toBe('Z');
  });

  it('aggregates deposit across multiple SGR products', () => {
    const lines = [
      makeLine({ key: 'water', quantity: 2, sgrAmount: 0.5 }),
      makeLine({ key: 'beer', quantity: 4, sgrAmount: 0.5 }),
      makeLine({ key: 'bread', quantity: 1 }), // no SGR
    ];
    const out = recomputeSgrLine(lines, LABEL);
    const deposit = out.find((l) => l.sgrManaged)!;
    expect(deposit.quantity).toBe(6);
    expect(deposit.quantity * deposit.unitPrice).toBeCloseTo(3.0, 2);
  });

  it('replaces an existing deposit line idempotently (no key churn)', () => {
    const first = recomputeSgrLine(
      [makeLine({ key: 'a', quantity: 1, sgrAmount: 0.5 })],
      LABEL,
    );
    const second = recomputeSgrLine(first, LABEL);
    expect(second).toHaveLength(2);
    expect(second.filter((l) => l.sgrManaged)).toHaveLength(1);
    // Stable key means React doesn't re-mount the row on each recompute.
    expect(second[1].key).toBe(SGR_DEPOSIT_KEY);
  });

  it('removes the deposit line when the last SGR product is dropped', () => {
    const withDeposit = recomputeSgrLine(
      [makeLine({ key: 'a', quantity: 1, sgrAmount: 0.5 })],
      LABEL,
    );
    expect(withDeposit).toHaveLength(2);
    const without = recomputeSgrLine(
      withDeposit.filter((l) => l.key === 'a').map((l) => ({ ...l, sgrAmount: undefined })),
      LABEL,
    );
    expect(without).toHaveLength(1);
    expect(without[0].sgrManaged).toBeUndefined();
  });

  it('recomputes the deposit when an SGR product quantity changes', () => {
    let lines = recomputeSgrLine(
      [makeLine({ key: 'a', quantity: 1, sgrAmount: 0.5 })],
      LABEL,
    );
    expect(lines.find((l) => l.sgrManaged)!.quantity).toBe(1);

    // bump qty to 5; existing deposit must update, not duplicate
    lines = recomputeSgrLine(
      lines.map((l) => (l.key === 'a' ? { ...l, quantity: 5 } : l)),
      LABEL,
    );
    expect(lines.filter((l) => l.sgrManaged)).toHaveLength(1);
    expect(lines.find((l) => l.sgrManaged)!.quantity).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// applyBulkDiscount — must skip SGR managed lines
// ---------------------------------------------------------------------------

describe('applyBulkDiscount × SGR', () => {
  const LABEL = 'SGR';

  it('percent discount leaves the SGR deposit untouched', () => {
    const cart = recomputeSgrLine(
      [makeLine({ key: 'a', unitPrice: 10, quantity: 1, sgrAmount: 0.5 })],
      LABEL,
    );
    const out = applyBulkDiscount(cart, 'percent', 10);
    const deposit = out.find((l) => l.sgrManaged)!;
    const product = out.find((l) => l.key === 'a')!;
    expect(deposit.discount).toBe(0);
    expect(deposit.discountPercent).toBe(0);
    expect(product.discount).toBeCloseTo(1, 2);
    expect(product.discountPercent).toBe(10);
  });

  it('fixed-amount discount is distributed only across product lines', () => {
    const cart = recomputeSgrLine(
      [
        makeLine({ key: 'a', unitPrice: 10, quantity: 1 }),
        makeLine({ key: 'b', unitPrice: 10, quantity: 1, sgrAmount: 0.5 }),
      ],
      LABEL,
    );
    const out = applyBulkDiscount(cart, 'fixed', 4);
    const deposit = out.find((l) => l.sgrManaged)!;
    const totalDiscount = out
      .filter((l) => !l.sgrManaged)
      .reduce((s, l) => s + l.discount, 0);
    expect(deposit.discount).toBe(0);
    expect(totalDiscount).toBeCloseTo(4, 2);
  });
});
