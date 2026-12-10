import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { clientApi } from '../../api/clients';
import { spacing } from '../../theme';
import { ThemedText } from '../ui/ThemedText';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  clientId: string | null;
}

export default function ClientRecentDocuments({ clientId }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [invoiceCount, setInvoiceCount] = useState(0);
  const [deliveryNoteCount, setDeliveryNoteCount] = useState(0);
  const [receiptCount, setReceiptCount] = useState(0);

  useEffect(() => {
    if (!clientId) {
      setInvoiceCount(0);
      setDeliveryNoteCount(0);
      setReceiptCount(0);
      return;
    }

    let cancelled = false;
    setLoading(true);

    clientApi
      .detail(clientId, { limit: 1 })
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        setInvoiceCount(data.invoiceCount || 0);
        setDeliveryNoteCount(data.deliveryNoteCount || 0);
        setReceiptCount(data.receiptCount || 0);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const hasCounts = invoiceCount > 0 || deliveryNoteCount > 0 || receiptCount > 0;

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={colors.textTertiary} />
      </View>
    );
  }

  if (!hasCounts) return null;

  const parts = [
    invoiceCount > 0 ? `${invoiceCount} ${t('clients.invoicesLabel')}` : null,
    deliveryNoteCount > 0 ? `${deliveryNoteCount} ${t('menu.deliveryNotes').toLowerCase()}` : null,
    receiptCount > 0 ? `${receiptCount} ${t('menu.receipts').toLowerCase()}` : null,
  ].filter(Boolean);

  return (
    <View style={styles.container}>
      <ThemedText variant="footnote" tabular>{parts.join(' · ')}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
  },
});
