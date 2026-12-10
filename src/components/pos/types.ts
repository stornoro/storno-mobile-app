import type { Product } from '../../types';

export interface CartLine {
  key: string;
  productId?: string;
  productCode?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  vatRate: string;
  vatCategoryCode: string;
  unitOfMeasure: string;
  /** Gross discount (in currency units, VAT-included) subtracted from the line. */
  discount: number;
  /** Informational percentage that produced the discount (0 if fixed-amount). */
  discountPercent: number;
  /** Per-unit SGR deposit; the cart auto-injects a single managed deposit line. */
  sgrAmount?: number;
  /** Marks the auto-managed SGR deposit line so the UI disables qty/discount/remove. */
  sgrManaged?: boolean;
}

/** Stable key for the single auto-managed SGR deposit line. The cart logic
 *  recreates this line atomically when SGR product quantities change. */
export const SGR_DEPOSIT_KEY = '__sgr_deposit__';

export function lineFromProduct(product: Product): CartLine {
  const sgr = parseFloat(product.sgrAmount ?? '');
  return {
    key: `${product.id}-${Date.now()}`,
    productId: product.id,
    productCode: product.code ?? undefined,
    description: product.name,
    quantity: 1,
    unitPrice: parseFloat(product.defaultPrice) || 0,
    vatRate: product.vatRate,
    vatCategoryCode: product.vatCategoryCode || 'S',
    unitOfMeasure: product.unitOfMeasure || 'buc',
    discount: 0,
    discountPercent: 0,
    sgrAmount: isFinite(sgr) && sgr > 0 ? sgr : undefined,
  };
}

/** Gross line value before discount. */
export function lineGrossBeforeDiscount(line: CartLine): number {
  return line.unitPrice * line.quantity;
}

/** Gross line value after discount, clamped at 0. */
export function lineGrossAfterDiscount(line: CartLine): number {
  return Math.max(0, lineGrossBeforeDiscount(line) - line.discount);
}

/**
 * Recompute the absolute discount when the line's quantity or unit price changes.
 * If the line had a percent-based discount, the absolute value is rescaled to the
 * new gross. Fixed-amount discounts are left untouched (clamped at gross).
 */
export function rescaleDiscount(line: CartLine): CartLine {
  if (line.discountPercent > 0) {
    const gross = lineGrossBeforeDiscount(line);
    return { ...line, discount: round2(gross * (line.discountPercent / 100)) };
  }
  if (line.discount > lineGrossBeforeDiscount(line)) {
    return { ...line, discount: round2(lineGrossBeforeDiscount(line)) };
  }
  return line;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export type BulkDiscountKind = 'percent' | 'fixed';

/**
 * Apply a single discount value across every cart line.
 *
 * - `percent`: each line gets `gross * value/100` as its discount; discountPercent
 *   is set to value so subsequent quantity changes auto-rescale via rescaleDiscount.
 * - `fixed`: distributed proportionally to each line's gross weight, with the
 *   rounding remainder absorbed by the largest line so the sum matches exactly.
 *   discountPercent is cleared (0) since the percent isn't uniform per line.
 *
 * Replaces any existing per-line discounts (mutually exclusive, matching
 * SmartBill's behavior).
 */
export function applyBulkDiscount(
  lines: CartLine[],
  kind: BulkDiscountKind,
  value: number,
): CartLine[] {
  if (lines.length === 0) return lines;

  if (kind === 'percent') {
    const pct = Math.max(0, Math.min(100, value));
    return lines.map((line) =>
      line.sgrManaged
        ? line
        : {
            ...line,
            discount: round2(lineGrossBeforeDiscount(line) * (pct / 100)),
            discountPercent: pct,
          },
    );
  }

  // fixed-amount distribution — managed (SGR deposit) lines are excluded from
  // both the gross pool and the redistribution so a refundable deposit never
  // gets discounted.
  const discountable = lines.filter((l) => !l.sgrManaged);
  const totalGross = discountable.reduce((sum, l) => sum + lineGrossBeforeDiscount(l), 0);
  if (totalGross <= 0) {
    return lines.map((l) =>
      l.sgrManaged ? l : { ...l, discount: 0, discountPercent: 0 },
    );
  }
  const cappedValue = Math.max(0, Math.min(totalGross, value));

  const distributedDiscounts = new Map<string, number>();
  for (const line of discountable) {
    const share = lineGrossBeforeDiscount(line) / totalGross;
    distributedDiscounts.set(line.key, round2(cappedValue * share));
  }

  // Reconcile rounding remainder onto the largest-discount discountable line.
  const distributedSum = Array.from(distributedDiscounts.values()).reduce((s, v) => s + v, 0);
  const remainder = round2(cappedValue - distributedSum);
  if (Math.abs(remainder) >= 0.01 && discountable.length > 0) {
    let maxKey = discountable[0].key;
    for (const line of discountable) {
      if ((distributedDiscounts.get(line.key) ?? 0) > (distributedDiscounts.get(maxKey) ?? 0)) {
        maxKey = line.key;
      }
    }
    distributedDiscounts.set(
      maxKey,
      round2(Math.max(0, (distributedDiscounts.get(maxKey) ?? 0) + remainder)),
    );
  }

  return lines.map((line) => {
    if (line.sgrManaged) return line;
    return {
      ...line,
      discount: distributedDiscounts.get(line.key) ?? 0,
      discountPercent: 0,
    };
  });
}

export function clearAllDiscounts(lines: CartLine[]): CartLine[] {
  return lines.map((l) => ({ ...l, discount: 0, discountPercent: 0 }));
}

/**
 * Maintain a single auto-managed SGR deposit line at the bottom of the cart.
 *
 * Romanian SGR (Sistem Garantie-Returnare) requires a refundable 0.50 RON
 * deposit per qualifying beverage container, shown as a separate VAT-exempt
 * line on the receipt. This helper recomputes the deposit line from the
 * current set of SGR-eligible product lines.
 *
 * - Sums every product line's `sgrAmount × quantity` (ignores any existing
 *   managed line, so it's idempotent on repeated calls).
 * - Adds / replaces / removes the managed line so it always reflects the
 *   current SGR total. Uses the stable `SGR_DEPOSIT_KEY` so React doesn't
 *   re-mount the row on each recompute.
 * - Description is supplied by the caller so it can be localised.
 */
export function recomputeSgrLine(lines: CartLine[], depositLabel: string): CartLine[] {
  const productLines = lines.filter((l) => !l.sgrManaged);
  let depositTotal = 0;
  let depositCount = 0;
  for (const line of productLines) {
    if (line.sgrAmount && line.sgrAmount > 0) {
      depositTotal += line.sgrAmount * line.quantity;
      depositCount += line.quantity;
    }
  }
  if (depositTotal <= 0 || depositCount <= 0) {
    return productLines;
  }
  // Per-unit price = total / count. Fractional rounding is fine; backend
  // accepts up to 4 decimals on unitPrice and the line total will match the
  // sum exactly when the underlying sgrAmounts are uniform (the typical case).
  const unitPrice = round2(depositTotal / depositCount);
  const deposit: CartLine = {
    key: SGR_DEPOSIT_KEY,
    description: depositLabel,
    quantity: depositCount,
    unitPrice,
    vatRate: '0',
    vatCategoryCode: 'Z',
    unitOfMeasure: 'buc',
    discount: 0,
    discountPercent: 0,
    sgrManaged: true,
  };
  return [...productLines, deposit];
}

export interface CartTotals {
  subtotal: number;
  vat: number;
  total: number;
  itemCount: number;
  discountTotal: number;
}

export function computeTotals(lines: CartLine[]): CartTotals {
  let total = 0;
  let vat = 0;
  let itemCount = 0;
  let discountTotal = 0;
  for (const line of lines) {
    const gross = lineGrossAfterDiscount(line);
    const rate = parseFloat(line.vatRate) || 0;
    const lineVat = gross - gross / (1 + rate / 100);
    total += gross;
    vat += lineVat;
    itemCount += line.quantity;
    discountTotal += line.discount;
  }
  return {
    subtotal: total - vat,
    vat,
    total,
    itemCount,
    discountTotal,
  };
}
