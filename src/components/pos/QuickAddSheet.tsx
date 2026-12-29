import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing } from '../../theme';
import { formatVatRate, sanitizeDecimal } from '../../utils/money';
import type { VatRateOption } from '../../api/invoiceDefaults';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { PosSheet } from './PosSheet';
import type { CartLine } from './types';

interface QuickAddSheetProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (line: Omit<CartLine, 'key'>) => void;
  defaultCurrency: string;
  defaultUnit: string;
  vatRates: VatRateOption[];
}

export function QuickAddSheet(props: QuickAddSheetProps) {
  const { visible, onClose, onAdd, defaultUnit, vatRates } = props;
  const { t, i18n } = useTranslation();

  const fallbackVat = vatRates.find((v) => v.default) ?? vatRates[0];
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [vatRate, setVatRate] = useState<string>(fallbackVat?.rate ?? '21');
  const [vatCategoryCode, setVatCategoryCode] = useState<string>(fallbackVat?.categoryCode ?? 'S');

  useEffect(() => {
    if (!visible) return;
    setDescription('');
    setPrice('');
    setQuantity('1');
    if (fallbackVat) {
      setVatRate(fallbackVat.rate);
      setVatCategoryCode(fallbackVat.categoryCode);
    }
  }, [visible, fallbackVat?.rate, fallbackVat?.categoryCode]);

  const canSubmit = description.trim().length > 0 && parseFloat(price) > 0 && parseFloat(quantity) > 0;

  function handleSubmit() {
    if (!canSubmit) return;
    onAdd({
      description: description.trim(),
      quantity: parseFloat(quantity) || 1,
      unitPrice: parseFloat(price) || 0,
      vatRate,
      vatCategoryCode,
      unitOfMeasure: defaultUnit || 'buc',
      discount: 0,
      discountPercent: 0,
    });
  }

  return (
    <PosSheet visible={visible} onClose={onClose} title={t('pos.quickAddTitle')} keyboard>
      <TextField
        label={t('pos.quickAddDescription')}
        value={description}
        onChangeText={setDescription}
        placeholder={t('pos.quickAddDescription')}
        autoFocus
      />

      <View style={styles.row}>
        <TextField
          style={styles.half}
          label={t('pos.quickAddPrice')}
          value={price}
          onChangeText={(v) => setPrice(sanitizeDecimal(v))}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />
        <TextField
          style={styles.half}
          label={t('pos.quickAddQuantity')}
          value={quantity}
          onChangeText={(v) => setQuantity(sanitizeDecimal(v))}
          placeholder="1"
          keyboardType="decimal-pad"
        />
      </View>

      <ThemedText variant="groupLabel" style={styles.groupLabel}>{t('pos.quickAddVat')}</ThemedText>
      <View style={styles.chipRow}>
        {vatRates.map((vr) => (
          <Chip
            key={vr.rate}
            label={formatVatRate(vr.rate, i18n.language)}
            selected={vatRate === vr.rate}
            onPress={() => {
              setVatRate(vr.rate);
              setVatCategoryCode(vr.categoryCode);
            }}
          />
        ))}
      </View>

      <Button
        title={t('pos.quickAddSubmit')}
        onPress={handleSubmit}
        disabled={!canSubmit}
        fullWidth
        style={styles.submit}
      />
    </PosSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.smd },
  half: { flex: 1 },
  groupLabel: { marginTop: spacing.md, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  submit: { marginTop: spacing.mdl },
});
