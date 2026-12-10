import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { FormSheet } from '../shared/FormSheet';
import { spacing } from '../../theme';
import { formatMoney } from '../../utils/money';

export interface PaymentSheetPayload {
  amount: string;
  paymentMethod: string;
  reference?: string;
}

export interface RecordPaymentSheetHandle {
  open: (amount?: string) => void;
  close: () => void;
}

interface Props {
  methods: { key: string; label: string }[];
  /** Currency of the invoice, shown next to the amount in the shared money format. */
  currency?: string;
  busy?: boolean;
  onSubmit: (payload: PaymentSheetPayload) => void;
}

/** Record-payment sheet: amount, method (segmented for up to four, chips beyond) and reference. */
export const RecordPaymentSheet = forwardRef<RecordPaymentSheetHandle, Props>(function RecordPaymentSheet(
  { methods, busy, currency = 'RON', onSubmit },
  ref,
) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');

  useImperativeHandle(ref, () => ({
    open: (initial) => {
      setAmount(initial ?? '');
      setMethod('bank_transfer');
      setReference('');
      setVisible(true);
    },
    close: () => setVisible(false),
  }));

  const valid = !!amount.trim() && parseFloat(amount) > 0;

  function submit() {
    const amt = amount.trim();
    if (!amt || parseFloat(amt) <= 0) return;
    onSubmit({ amount: amt, paymentMethod: method, ...(reference ? { reference } : {}) });
  }

  return (
    <FormSheet
      compact
      spaced
      visible={visible}
      onClose={() => setVisible(false)}
      title={t('invoices.recordPayment')}
      footer={<Button title={t('common.confirm')} onPress={submit} disabled={!valid} loading={busy} />}
    >
      <TextField
        label={t('invoices.paymentAmount')}
        value={amount}
        onChangeText={setAmount}
        placeholder="0.00"
        keyboardType="decimal-pad"
        helper={valid ? formatMoney(amount, currency) : undefined}
      />

      <View style={styles.method}>
        <ThemedText variant="footnote" style={styles.label}>{t('invoices.paymentMethod')}</ThemedText>
        {methods.length >= 2 && methods.length <= 4 ? (
          <SegmentedControl
            options={methods.map((m) => ({ value: m.key, label: m.label }))}
            value={method}
            onChange={setMethod}
            accessibilityLabel={t('invoices.paymentMethod')}
          />
        ) : (
          <View style={styles.chips}>
            {methods.map((m) => (
              <Chip key={m.key} label={m.label} selected={method === m.key} onPress={() => setMethod(m.key)} />
            ))}
          </View>
        )}
      </View>

      <TextField
        label={t('invoices.paymentReference')}
        value={reference}
        onChangeText={setReference}
        placeholder="OP-001"
      />
    </FormSheet>
  );
});

const styles = StyleSheet.create({
  method: { gap: 6 },
  label: { marginHorizontal: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
