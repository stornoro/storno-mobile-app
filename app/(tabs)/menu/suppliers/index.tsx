import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { keepPreviousData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supplierApi } from '../../../../src/api/suppliers';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { SupplierFormModal } from '../../../../src/components/suppliers/SupplierFormModal';
import { SearchInput } from '../../../../src/components/ui/SearchInput';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import { GroupedRow, buildGroupedItems, useSwipeCoordinator, type GroupedItem, type SwipeAction } from '../../../../src/components/lists/GroupedRow';
import { ListEmpty, NativeHeaderAdd, rowMenu, useListBottomInset, useListFloatingOffset } from '../../../../src/components/lists/ListChrome';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { Supplier } from '../../../../src/types';
import { useDebouncedValue } from '../../../../src/hooks/useDebouncedValue';
import { PAGINATION } from '../../../../src/utils/constants';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { countryFlag } from '../../../../src/utils/country';

export default function SuppliersScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const openSwipeableRef = useSwipeCoordinator();
  const bottomInset = useListBottomInset();
  const floatingOffset = useListFloatingOffset();

  const { data, isLoading, isFetchingNextPage, isRefetching, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
    queryKey: ['suppliers', selectedCompanyId, debouncedSearch],
    queryFn: ({ pageParam = 1 }) =>
      supplierApi.list({ page: pageParam, limit: PAGINATION.DEFAULT_LIMIT, search: debouncedSearch || undefined }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
    placeholderData: keepPreviousData,
  });

  const suppliers = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;

  async function onDeleteSupplier(supplier: Supplier) {
    if (await confirm({
      title: t('suppliers.deleteSupplier'),
      message: t('suppliers.deleteSupplierConfirm') + '\n\n' + t('suppliers.deleteSupplierNote'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await supplierApi.remove(supplier.id);
        queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      } catch {
        showToast.error(t('common.error'), t('error.generic'));
      }
    }
  }

  const grouped = useMemo(() => buildGroupedItems<Supplier>(suppliers, (s) => s.id), [suppliers]);

  const renderItem = useCallback(({ item: entry }: { item: GroupedItem<Supplier> }) => {
    if (entry.type === 'label') return null;
    const { item, first, last } = entry;

    const canDelete = can(P.CLIENT_DELETE);
    const swipeRight: SwipeAction[] = canDelete
      ? [{ key: 'delete', label: t('common.delete'), icon: 'trash-outline', tone: 'error', onPress: () => onDeleteSupplier(item) }]
      : [];
    const flag = item.country && item.country !== 'RO' ? countryFlag(item.country) : '';
    const subtitle = `${item.cif ?? '-'} · ${item.city ?? item.country}`;

    return (
      <GroupedRow
        first={first}
        last={last}
        title={flag ? `${flag} ${item.name}` : item.name}
        subtitle={subtitle}
        chevron
        accessibilityLabel={`${item.name}, ${subtitle}`}
        onPress={() => router.push(`/(tabs)/menu/suppliers/${item.id}`)}
        onLongPress={rowMenu(canDelete ? [{ key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => onDeleteSupplier(item) }] : [])}
        swipeRight={swipeRight}
        openSwipeRef={openSwipeableRef}
      />
    );
  }, [router, t, queryClient, can]);

  if (isLoading && !data) return <LoadingScreen />;

  const canCreate = can(P.CLIENT_CREATE);

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <NativeHeaderAdd visible={canCreate} onPress={() => setCreateModalVisible(true)} label={t('suppliers.addSupplier')} bottomOffset={floatingOffset} />

      <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} />
      {totalCount > 0 && (
        <ThemedText variant="footnote" tabular style={[styles.count, { color: colors.onGroupedSecondary }]}>
          {totalCount} {t('menu.suppliers').toLowerCase()}
        </ThemedText>
      )}
      <FlashList
        data={grouped}
        renderItem={renderItem}
        keyExtractor={(entry) => entry.key}
        contentContainerStyle={{ paddingBottom: bottomInset }}
        ListEmptyComponent={
          <ListEmpty
            icon="cube-outline"
            title={t('suppliers.noSuppliers')}
            actionLabel={search ? t('common.resetFilters') : canCreate ? t('suppliers.addSupplier') : undefined}
            actionIcon={search ? undefined : 'add-circle-outline'}
            onAction={search ? () => setSearch('') : canCreate ? () => setCreateModalVisible(true) : undefined}
          />
        }
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      />

      {/* Create Supplier Modal */}
      <SupplierFormModal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        onSave={async (payload) => {
          await supplierApi.create(payload);
          setCreateModalVisible(false);
          queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  count: { marginHorizontal: spacing.xl, marginTop: spacing.xs, marginBottom: spacing.xs },
});
