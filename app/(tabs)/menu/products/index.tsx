import React, { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Modal, Pressable } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { showToast } from '../../../../src/utils/feedback';
import { keepPreviousData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { productApi, type ProductUsage } from '../../../../src/api/products';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { Button } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { SearchInput } from '../../../../src/components/ui/SearchInput';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import { GroupedRow, buildGroupedItems, useSwipeCoordinator, type GroupedItem, type SwipeAction } from '../../../../src/components/lists/GroupedRow';
import { EmptySteps, ListEmpty, NativeHeaderAdd, rowMenu, useListBottomInset, useListFloatingOffset } from '../../../../src/components/lists/ListChrome';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { Product } from '../../../../src/types';
import { useDebouncedValue } from '../../../../src/hooks/useDebouncedValue';
import { PAGINATION } from '../../../../src/utils/constants';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { formatMoney, formatVatRate } from '../../../../src/utils/money';

export default function ProductsScreen() {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const openSwipeableRef = useSwipeCoordinator();
  const bottomInset = useListBottomInset();
  const floatingOffset = useListFloatingOffset();

  // Delete modal state
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteUsage, setDeleteUsage] = useState<ProductUsage | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { data, isLoading, isFetchingNextPage, isRefetching, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
    queryKey: ['products', selectedCompanyId, debouncedSearch],
    queryFn: ({ pageParam = 1 }) =>
      productApi.list({ page: pageParam, limit: PAGINATION.DEFAULT_LIMIT, search: debouncedSearch || undefined }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
    placeholderData: keepPreviousData,
  });

  const products = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;
  const hasActiveFilters = !!search;

  async function openDeleteModal(product: Product) {
    setDeletingProduct(product);
    setDeleteUsage(null);
    setDeleteLoading(true);
    setDeleteModalVisible(true);
    try {
      const res = await productApi.usage(product.id);
      setDeleteUsage(res.data);
    } catch {
      setDeleteUsage({ invoices: 0, proformaInvoices: 0, recurringInvoices: 0, total: 0 });
    } finally {
      setDeleteLoading(false);
    }
  }

  async function confirmDelete() {
    if (!deletingProduct) return;
    setDeleting(true);
    try {
      await productApi.delete(deletingProduct.id);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setDeleteModalVisible(false);
      setDeletingProduct(null);
    } catch (err: any) {
      const msg = err?.response?.data?.error ?? t('common.error');
      showToast.error(t('common.error'), msg);
    } finally {
      setDeleting(false);
    }
  }

  const grouped = useMemo(() => buildGroupedItems<Product>(products, (p) => p.id), [products]);

  const renderItem = useCallback(({ item: entry }: { item: GroupedItem<Product> }) => {
    if (entry.type === 'label') return null;
    const { item, first, last } = entry;

    const goEdit = () => router.push({ pathname: '/(tabs)/menu/products/new', params: { id: item.id } } as any);
    const swipeRight: SwipeAction[] = [];
    const menu = [];
    if (can(P.PRODUCT_EDIT)) {
      swipeRight.push({ key: 'edit', label: t('common.edit'), icon: 'pencil-outline', tone: 'primary', onPress: goEdit });
      menu.push({ key: 'edit', title: t('common.edit'), onSelect: goEdit });
    }
    if (can(P.PRODUCT_DELETE)) {
      swipeRight.push({ key: 'delete', label: t('common.delete'), icon: 'trash-outline', tone: 'error', onPress: () => openDeleteModal(item) });
      menu.push({ key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => openDeleteModal(item) });
    }

    const subtitle = `${item.code ?? '-'} · ${item.unitOfMeasure} · TVA ${formatVatRate(item.vatRate, i18n.language)}`;
    const price = formatMoney(item.defaultPrice, item.currency);

    return (
      <GroupedRow
        first={first}
        last={last}
        title={item.name}
        subtitle={subtitle}
        amount={price}
        accessibilityLabel={`${item.name}, ${subtitle}, ${price}`}
        onPress={() => router.push(`/(tabs)/menu/products/${item.id}`)}
        onLongPress={rowMenu(menu)}
        swipeRight={swipeRight}
        openSwipeRef={openSwipeableRef}
      />
    );
  }, [router, t, can, i18n.language]);

  if (isLoading && !data) return <LoadingScreen />;

  const canCreate = can(P.PRODUCT_CREATE);
  const goCreate = () => router.push('/(tabs)/menu/products/new' as any);

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <NativeHeaderAdd visible={canCreate} onPress={goCreate} label={t('products.createProduct')} bottomOffset={floatingOffset} />

      <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} />
      {totalCount > 0 && (
        <ThemedText variant="footnote" tabular style={[styles.count, { color: colors.onGroupedSecondary }]}>
          {totalCount} {t('menu.products').toLowerCase()}
        </ThemedText>
      )}
      <FlashList
        data={grouped}
        renderItem={renderItem}
        keyExtractor={(entry) => entry.key}
        contentContainerStyle={{ paddingBottom: bottomInset }}
        ListEmptyComponent={
          hasActiveFilters ? (
            <ListEmpty
              icon="search-outline"
              title={t('products.noProducts')}
              description={t('products.noProductsFilterDesc')}
              actionLabel={t('common.resetFilters')}
              onAction={() => setSearch('')}
            />
          ) : (
            <ListEmpty
              icon="pricetag-outline"
              title={t('products.noProductsYet')}
              description={t('products.noProductsDesc')}
              actionLabel={canCreate ? t('products.createFirst') : undefined}
              actionIcon="add-circle-outline"
              onAction={canCreate ? goCreate : undefined}
            >
              <EmptySteps steps={[t('products.step1'), t('products.step2'), t('products.step3')]} />
            </ListEmpty>
          )
        }
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      />

      {/* Delete confirmation modal */}
      <DeleteProductModal
        visible={deleteModalVisible}
        product={deletingProduct}
        usage={deleteUsage}
        loading={deleteLoading}
        deleting={deleting}
        onClose={() => { setDeleteModalVisible(false); setDeletingProduct(null); }}
        onConfirm={confirmDelete}
      />
    </View>
  );
}

// --- Delete Product Modal ---
function DeleteProductModal({ visible, product, usage, loading, deleting, onClose, onConfirm }: {
  visible: boolean;
  product: Product | null;
  usage: ProductUsage | null;
  loading: boolean;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={modalStyles.overlay} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
        <Pressable style={[modalStyles.sheet, { backgroundColor: colors.surface }]} onPress={() => undefined}>
          <View style={modalStyles.header}>
            <Icon name="warning-outline" size={22} color={colors.error} />
            <ThemedText variant="sectionTitle" style={modalStyles.headerTitle}>{t('products.deleteTitle')}</ThemedText>
          </View>

          {product && (
            <ThemedText variant="secondary" style={modalStyles.message}>
              {t('products.deleteWarningMobile', { name: product.name })}
            </ThemedText>
          )}

          {loading ? (
            <View style={[modalStyles.usageBox, { backgroundColor: colors.surfaceVariant, alignItems: 'center' }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : usage && usage.total > 0 ? (
            <View style={[modalStyles.usageBox, { backgroundColor: colors.warningTint }]}>
              <ThemedText variant="rowTitle" style={{ color: colors.onWarningTint }}>{t('products.usedInDocuments')}</ThemedText>
              {usage.invoices > 0 && (
                <View style={modalStyles.usageRow}>
                  <Icon name="document-text-outline" size={16} color={colors.onWarningTint} />
                  <ThemedText variant="footnote" style={{ color: colors.onWarningTint }}>{usage.invoices} {t('products.usageInvoices')}</ThemedText>
                </View>
              )}
              {usage.proformaInvoices > 0 && (
                <View style={modalStyles.usageRow}>
                  <Icon name="time-outline" size={16} color={colors.onWarningTint} />
                  <ThemedText variant="footnote" style={{ color: colors.onWarningTint }}>{usage.proformaInvoices} {t('products.usageProformas')}</ThemedText>
                </View>
              )}
              {usage.recurringInvoices > 0 && (
                <View style={modalStyles.usageRow}>
                  <Icon name="repeat-outline" size={16} color={colors.onWarningTint} />
                  <ThemedText variant="footnote" style={{ color: colors.onWarningTint }}>{usage.recurringInvoices} {t('products.usageRecurring')}</ThemedText>
                </View>
              )}
              <ThemedText variant="footnote" style={{ color: colors.onWarningTint }}>{t('products.deleteImpact')}</ThemedText>
            </View>
          ) : usage && usage.total === 0 ? (
            <View style={[modalStyles.usageBox, { backgroundColor: colors.surfaceVariant }]}>
              <ThemedText variant="footnote">{t('products.notUsedAnywhere')}</ThemedText>
            </View>
          ) : null}

          <View style={modalStyles.actions}>
            <Button title={t('common.cancel')} variant="secondary" onPress={onClose} style={modalStyles.action} />
            <Button
              title={t('common.delete')}
              variant="destructive"
              icon="trash-outline"
              loading={deleting}
              disabled={loading}
              onPress={onConfirm}
              style={modalStyles.action}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  count: { marginHorizontal: spacing.xl, marginTop: spacing.xs, marginBottom: spacing.xs },
});

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', paddingHorizontal: spacing.lg },
  sheet: { borderRadius: borderRadius.xl, padding: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  headerTitle: { flex: 1 },
  message: { marginBottom: spacing.md },
  usageBox: { borderRadius: borderRadius.group, padding: spacing.md, marginBottom: spacing.md, gap: spacing.sm },
  usageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
