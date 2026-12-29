import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { keepPreviousData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { telemetry } from '../../../../src/utils/telemetry';
import { CLIENT_EVENTS } from '../../../../src/constants/telemetryEvents';
import { clientApi } from '../../../../src/api/clients';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { ClientFormModal } from '../../../../src/components/clients/ClientFormModal';
import { SearchInput } from '../../../../src/components/ui/SearchInput';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import { GroupedRow, buildGroupedItems, useSwipeCoordinator, type GroupedItem, type SwipeAction } from '../../../../src/components/lists/GroupedRow';
import { ListEmpty, NativeHeaderAdd, rowMenu, useListBottomInset, useListFloatingOffset } from '../../../../src/components/lists/ListChrome';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { Client } from '../../../../src/types';
import { useDebouncedValue } from '../../../../src/hooks/useDebouncedValue';
import { PAGINATION } from '../../../../src/utils/constants';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import { formatMoney } from '../../../../src/utils/money';
import { countryFlag } from '../../../../src/utils/country';

const EU_COUNTRY_CODES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES',
  'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
];

export default function ClientsScreen() {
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
    queryKey: ['clients', selectedCompanyId, debouncedSearch],
    queryFn: ({ pageParam = 1 }) =>
      clientApi.list({ page: pageParam, limit: PAGINATION.DEFAULT_LIMIT, search: debouncedSearch || undefined }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
    placeholderData: keepPreviousData,
  });

  const clients = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;

  async function onDeleteClient(client: Client) {
    if (await confirm({
      title: t('clients.deleteClient'),
      message: t('clients.deleteClientConfirm') + '\n\n' + t('clients.deleteClientNote'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      try {
        await clientApi.remove(client.id);
        queryClient.invalidateQueries({ queryKey: ['clients'] });
      } catch {
        showToast.error(t('common.error'), t('error.generic'));
      }
    }
  }

  const grouped = useMemo(() => buildGroupedItems<Client>(clients, (c) => c.id), [clients]);

  const renderItem = useCallback(({ item: entry }: { item: GroupedItem<Client> }) => {
    if (entry.type === 'label') return null;
    const { item, first, last } = entry;

    const canDelete = can(P.CLIENT_DELETE);
    const swipeRight: SwipeAction[] = canDelete
      ? [{ key: 'delete', label: t('common.delete'), icon: 'trash-outline', tone: 'error', onPress: () => onDeleteClient(item) }]
      : [];

    const isEu = !!item.country && item.country !== 'RO' && EU_COUNTRY_CODES.includes(item.country);
    const vies = isEu && item.viesValid !== null && item.viesValid !== undefined ? (item.viesValid ? 'VIES ✓' : 'VIES ✗') : null;
    const flag = item.country && item.country !== 'RO' ? countryFlag(item.country) : '';
    const hasInvoices = item.invoiceCount != null && item.invoiceCount > 0;
    const subtitle = [
      item.cui ?? item.cnp ?? '-',
      item.type === 'company' ? 'PJ' : 'PF',
      vies,
      !hasInvoices ? item.city : null,
    ].filter(Boolean).join(' · ');

    return (
      <GroupedRow
        first={first}
        last={last}
        title={flag ? `${flag} ${item.name}` : item.name}
        subtitle={subtitle}
        amount={hasInvoices ? formatMoney(item.invoiceTotal ?? 0) : undefined}
        status={hasInvoices ? t('clients.invoiceCount', { count: item.invoiceCount }) : undefined}
        chevron={!hasInvoices}
        accessibilityLabel={`${item.name}, ${subtitle}`}
        onPress={() => router.push(`/(tabs)/menu/clients/${item.id}`)}
        onLongPress={rowMenu(canDelete ? [{ key: 'delete', title: t('common.delete'), destructive: true, onSelect: () => onDeleteClient(item) }] : [])}
        swipeRight={swipeRight}
        openSwipeRef={openSwipeableRef}
      />
    );
  }, [router, t, queryClient, can]);

  if (isLoading && !data) return <LoadingScreen />;

  const canCreate = can(P.CLIENT_CREATE);

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <NativeHeaderAdd visible={canCreate} onPress={() => setCreateModalVisible(true)} label={t('clients.addClient')} bottomOffset={floatingOffset} />

      <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} />
      {totalCount > 0 && (
        <ThemedText variant="footnote" tabular style={[styles.count, { color: colors.onGroupedSecondary }]}>
          {totalCount} {t('menu.clients').toLowerCase()}
        </ThemedText>
      )}
      <FlashList
        data={grouped}
        renderItem={renderItem}
        keyExtractor={(entry) => entry.key}
        contentContainerStyle={{ paddingBottom: bottomInset }}
        ListEmptyComponent={
          <ListEmpty
            icon="people-outline"
            title={t('clients.noClients')}
            actionLabel={search ? t('common.resetFilters') : canCreate ? t('clients.addClient') : undefined}
            actionIcon={search ? undefined : 'add-circle-outline'}
            onAction={search ? () => setSearch('') : canCreate ? () => setCreateModalVisible(true) : undefined}
          />
        }
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      />

      {/* Create Client Modal */}
      <ClientFormModal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        onSave={async (payload) => {
          const res = payload.cui
            ? await clientApi.createFromRegistry(payload.cui, payload.name)
            : await clientApi.create(payload);
          // One client per CUI: a second create returns the first one and changes nothing
          if (res.data.existing) {
            showToast.warning(t('clients.existingClientTitle'), t('clients.existingClientDescription'));
          }
          telemetry.track(CLIENT_EVENTS.CREATED, { fromRegistry: !!payload.cui });
          setCreateModalVisible(false);
          queryClient.invalidateQueries({ queryKey: ['clients'] });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  count: { marginHorizontal: spacing.xl, marginTop: spacing.xs, marginBottom: spacing.xs },
});
