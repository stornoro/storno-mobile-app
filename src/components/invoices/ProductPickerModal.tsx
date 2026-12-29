import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { productApi } from '../../api/products';
import { FormModal } from '../shared/FormModal';
import { ListRow } from '../ui/ListRow';
import { SearchInput } from '../ui/SearchInput';
import { ThemedText } from '../ui/ThemedText';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { formatAmount } from './lineItems';
import { formatVatRate } from '../../utils/money';
import type { Product } from '../../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (product: Product) => void;
}

/** Product list for the line editor: search on top, grouped rows below. */
export function ProductPickerModal({ visible, onClose, onSelect }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    if (!visible) setSearch('');
  }, [visible]);

  const { data, isLoading } = useQuery({
    queryKey: ['products-picker', debouncedSearch],
    queryFn: () => productApi.list({ search: debouncedSearch || undefined, limit: 30 }).then((r) => r.data.data),
    enabled: visible,
  });

  return (
    <FormModal visible={visible} title={t('invoices.selectProduct')} onClose={onClose} closeLabel={t('common.close')} bare>
      <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} />
      {isLoading ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <View style={styles.list}>
          <FlashList
            data={data ?? []}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
            renderItem={({ item }) => (
              <View style={{ backgroundColor: colors.surface }}>
                <ListRow
                  title={item.name}
                  subtitle={`${formatAmount(parseFloat(item.defaultPrice) || 0)} ${item.currency} · ${formatVatRate(item.vatRate, i18n.language)} ${t('common.vat')} · ${item.unitOfMeasure}`}
                  chevron
                  onPress={() => onSelect(item)}
                />
              </View>
            )}
            ListEmptyComponent={
              <ThemedText variant="secondary" style={styles.empty}>
                {t('products.noProducts')}
              </ThemedText>
            }
          />
        </View>
      )}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.lg },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.lg },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  empty: { textAlign: 'center', marginTop: spacing.lg },
});
