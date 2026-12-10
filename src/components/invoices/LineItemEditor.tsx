import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FormModal } from '../shared/FormModal';
import { PickerSheet } from '../shared/PickerSheet';
import { Icon } from '../ui/Icon';
import { KeyValueRow } from '../ui/KeyValueRow';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { decimalInput, sanitizeDecimal } from '../../utils/money';
import { ProductPickerModal } from './ProductPickerModal';
import { formatAmount, normalizeRate, type LineItemDraft, type LineUnitOption, type LineVatOption } from './lineItems';
import type { Product } from '../../types';

export interface LineItemEditorProps<T extends LineItemDraft> {
  /** The line being edited, or null while the sheet is closed. */
  line: T | null;
  /** 1-based position, shown in the title. */
  position?: number;
  currency: string;
  /** Price entered with VAT included (changes the price label). */
  vatIncluded?: boolean;
  vatRates: LineVatOption[];
  units: LineUnitOption[];
  /** Shows the discount field. */
  showDiscount?: boolean;
  /** Lets the user fill the line from a product. */
  withProductPicker?: boolean;
  canDelete: boolean;
  /** Line total shown at the bottom of the sheet, using the form's own rules. */
  totalOf: (line: T) => number;
  /** Text appended to the price label, e.g. the reference currency of a recurring line. */
  priceLabelSuffix?: (line: T) => string | undefined;
  /** Extra per-line fields (recurring templates, reference currency), rendered as their own sections. */
  renderExtra?: (draft: T, patch: (changes: Partial<T>) => void) => React.ReactNode;
  onSave: (line: T) => void;
  onCancel: () => void;
  onDelete: () => void;
}

/**
 * The one line editor used by the invoice, proforma, delivery note, receipt and recurring forms.
 * It works on a copy of the line: "Gata" applies it, "Anuleaza" drops it.
 */
export function LineItemEditor<T extends LineItemDraft>({
  line,
  position,
  currency,
  vatIncluded,
  vatRates,
  units,
  showDiscount,
  withProductPicker,
  canDelete,
  totalOf,
  priceLabelSuffix,
  renderExtra,
  onSave,
  onCancel,
  onDelete,
}: LineItemEditorProps<T>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<T | null>(line);
  const [showUnit, setShowUnit] = useState(false);
  const [showVat, setShowVat] = useState(false);
  const [showProducts, setShowProducts] = useState(false);

  const key = line?.key;
  useEffect(() => {
    setDraft(line);
    // Only reseed when a different line opens; edits to the same line must not reset the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const vatOptions = useMemo(
    () => vatRates.map((v) => ({ value: v.rate, label: `${parseFloat(v.rate)}%` })),
    [vatRates],
  );

  function patch(changes: Partial<T>) {
    setDraft((d) => (d ? { ...d, ...changes } : d));
  }

  function applyProduct(p: Product) {
    patch({
      description: p.name,
      unitPrice: p.defaultPrice,
      vatRate: normalizeRate(p.vatRate),
      vatCategoryCode: p.vatCategoryCode,
      unitOfMeasure: p.unitOfMeasure,
    } as Partial<T>);
    setShowProducts(false);
  }

  const visible = !!line && !!draft;
  const unitLabel = draft ? units.find((u) => u.value === draft.unitOfMeasure)?.label ?? draft.unitOfMeasure : '';
  const title = t('invoices.lineTitle', { number: position ?? 1 });

  return (
    <FormModal
      visible={visible}
      title={title}
      onClose={onCancel}
      actionLabel={t('common.done')}
      onAction={() => draft && onSave(draft)}
    >
      {draft ? (
        <>
          <Section>
            <TextField
              variant="row"
              label={t('invoices.lineDescription')}
              value={draft.description}
              onChangeText={(v) => patch({ description: v } as Partial<T>)}
              multiline
              placeholder={t('invoices.lineDescription')}
            />
            {withProductPicker ? (
              <ListRow
                title={t('invoices.selectProduct')}
                leading={<Icon name="cube-outline" size={iconSizes.lg} color={colors.primary} />}
                chevron
                onPress={() => setShowProducts(true)}
              />
            ) : null}
          </Section>

          <Section title={t('invoices.lineQuantity')}>
            <TextField
              variant="row"
              label={t('invoices.lineQuantity')}
              value={draft.quantity}
              onChangeText={(v) => patch({ quantity: v } as Partial<T>)}
              keyboardType="decimal-pad"
              placeholder="1"
            />
            <TextField
              variant="row"
              label={`${vatIncluded ? t('invoices.lineUnitPriceVatIncluded') : t('invoices.lineUnitPrice')}${priceLabelSuffix?.(draft) ? ` (${priceLabelSuffix(draft)})` : ''}`}
              value={decimalInput(draft.unitPrice)}
              onChangeText={(v) => patch({ unitPrice: sanitizeDecimal(v) } as Partial<T>)}
              keyboardType="decimal-pad"
              placeholder="0,00"
            />
            <ListRow title={t('invoices.lineUnit')} value={unitLabel} chevron onPress={() => setShowUnit(true)} />
            <ListRow
              title={t('invoices.lineVatRate')}
              value={`${parseFloat(draft.vatRate) || 0}%`}
              chevron
              onPress={() => setShowVat(true)}
            />
            {showDiscount ? (
              <TextField
                variant="row"
                label={t('invoices.discount')}
                value={decimalInput(draft.discount)}
                onChangeText={(v) => patch({ discount: sanitizeDecimal(v) } as Partial<T>)}
                keyboardType="decimal-pad"
                placeholder="0,00"
              />
            ) : null}
          </Section>

          {renderExtra ? renderExtra(draft, patch) : null}

          <View style={styles.gap}>
            <Section>
              <KeyValueRow label={t('common.total')} value={`${formatAmount(totalOf(draft))} ${currency}`} tabular strong />
            </Section>
          </View>

          {canDelete ? (
            <View style={styles.gap}>
              <Section>
                <ListRow title={t('invoices.removeLine')} destructive onPress={onDelete} />
              </Section>
            </View>
          ) : null}

          <PickerSheet
            visible={showUnit}
            title={t('invoices.lineUnit')}
            options={units}
            selected={draft.unitOfMeasure}
            onSelect={(v) => {
              patch({ unitOfMeasure: v } as Partial<T>);
              setShowUnit(false);
            }}
            onClose={() => setShowUnit(false)}
            searchable
          />
          <PickerSheet
            visible={showVat}
            title={t('invoices.lineVatRate')}
            options={vatOptions}
            selected={draft.vatRate}
            onSelect={(v) => {
              const opt = vatRates.find((r) => r.rate === v);
              patch({ vatRate: v, vatCategoryCode: opt?.categoryCode ?? draft.vatCategoryCode } as Partial<T>);
              setShowVat(false);
            }}
            onClose={() => setShowVat(false)}
          />
          {withProductPicker ? (
            <ProductPickerModal visible={showProducts} onClose={() => setShowProducts(false)} onSelect={applyProduct} />
          ) : null}
        </>
      ) : null}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: spacing.mdl },
});
