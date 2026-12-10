import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';

/** The fields every document form keeps for one line. Forms with extra per-line fields extend it. */
export interface LineItemDraft {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
  vatRate: string;
  vatCategoryCode: string;
  unitOfMeasure: string;
  discount: string;
  discountPercent: string;
  vatIncluded?: boolean;
}

export interface LineUnitOption {
  value: string;
  label: string;
}

export interface LineVatOption {
  rate: string;
  categoryCode: string;
}

export function formatAmount(num: number): string {
  return num.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "21.00" becomes "21", "9.50" becomes "9.5". */
export function normalizeRate(rate: string | null | undefined): string {
  if (rate == null) return '';
  const n = parseFloat(rate);
  return isNaN(n) ? rate : String(n);
}

export function newLineKey(): string {
  return Date.now().toString() + Math.random().toString(36).slice(2);
}

/**
 * Which line the shared editor sheet is showing. A line added with "Add line" is removed again when
 * the sheet is cancelled, so cancelling never leaves an empty row behind.
 */
export function useLineEditor<T extends { key: string }>(
  lines: T[],
  setLines: Dispatch<SetStateAction<T[]>>,
  makeLine: () => T,
) {
  const [editing, setEditing] = useState<{ key: string; isNew: boolean } | null>(null);

  const editingLine = editing ? lines.find((l) => l.key === editing.key) ?? null : null;
  const editingIndex = editing ? lines.findIndex((l) => l.key === editing.key) : -1;

  const open = useCallback((key: string) => setEditing({ key, isNew: false }), []);

  const add = useCallback(() => {
    const line = makeLine();
    setLines((prev) => [...prev, line]);
    setEditing({ key: line.key, isNew: true });
  }, [makeLine, setLines]);

  const cancel = useCallback(() => {
    if (editing?.isNew) {
      const key = editing.key;
      setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.key !== key)));
    }
    setEditing(null);
  }, [editing, setLines]);

  const save = useCallback(
    (draft: T) => {
      setLines((prev) => prev.map((l) => (l.key === draft.key ? draft : l)));
      setEditing(null);
    },
    [setLines],
  );

  const remove = useCallback(() => {
    if (editing) {
      const key = editing.key;
      setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.key !== key)));
    }
    setEditing(null);
  }, [editing, setLines]);

  return { editingLine, editingIndex, isNew: !!editing?.isNew, open, add, cancel, save, remove };
}
