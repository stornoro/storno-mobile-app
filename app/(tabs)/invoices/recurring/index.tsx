import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { recurringInvoiceApi } from '../../../../src/api/recurringInvoices';
import { PAGINATION } from '../../../../src/utils/constants';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { SegmentedControl } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { SearchInput } from '../../../../src/components/ui/SearchInput';
import { SkeletonListItem } from '../../../../src/components/ui/Skeleton';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import { GroupedRow, buildGroupedItems, useSwipeCoordinator, type GroupedItem, type SwipeAction } from '../../../../src/components/lists/GroupedRow';
import { ListEmpty, NativeHeaderAdd, useListBottomInset, useListFloatingOffset } from '../../../../src/components/lists/ListChrome';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { formatDate } from '../../../../src/utils/date';
import { formatMoney } from '../../../../src/utils/money';
import { showToast } from '../../../../src/utils/feedback';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';
import type { RecurringInvoice } from '../../../../src/types';

type FilterKey = 'all' | 'active' | 'inactive';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'common.all' },
  { key: 'active', label: 'common.active' },
  { key: 'inactive', label: 'common.inactive' },
];

export default function RecurringInvoicesListScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const openSwipeableRef = useSwipeCoordinator();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const bottomInset = useListBottomInset();
  const floatingOffset = useListFloatingOffset();

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  const queryParams = {
    search: search || undefined,
    isActive: activeFilter === 'active' ? true : activeFilter === 'inactive' ? false : undefined,
  };

  const {
    data,
    isLoading,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['recurring-invoices', selectedCompanyId, queryParams],
    queryFn: ({ pageParam = 1 }) =>
      recurringInvoiceApi.list({
        page: pageParam,
        limit: PAGINATION.DEFAULT_LIMIT,
        ...queryParams,
      }).then((r) => r.data),
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
  });

  const items = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  async function handleToggle(item: RecurringInvoice) {
    try {
      await recurringInvoiceApi.toggle(item.id);
      showToast.success(item.isActive ? t('recurringInvoices.deactivated') : t('recurringInvoices.activated'));
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
    } catch {
      showToast.error(t('error.generic'));
    }
  }

  async function handleIssueNow(item: RecurringInvoice) {
    try {
      const result = await recurringInvoiceApi.issueNow(item.id);
      showToast.success(t('recurringInvoices.issueNowSuccess', { number: result.data?.invoiceNumber || '' }));
      queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      if (result.data?.invoiceId) {
        router.push(`/(tabs)/invoices/${result.data.invoiceId}`);
      }
    } catch {
      showToast.error(t('error.generic'));
    }
  }

  const grouped = useMemo(() => buildGroupedItems<RecurringInvoice>(items, (i) => i.id), [items]);

  const renderItem = ({ item: entry }: { item: GroupedItem<RecurringInvoice> }) => {
    if (entry.type === 'label') return null;
    const { item, first, last } = entry;

    const swipeLeft: SwipeAction[] = [
      {
        key: 'toggle',
        label: item.isActive ? t('recurringInvoices.deactivate') : t('recurringInvoices.activate'),
        icon: item.isActive ? 'pause-outline' : 'play-outline',
        tone: item.isActive ? 'warning' : 'success',
        onPress: () => handleToggle(item),
      },
    ];
    const swipeRight: SwipeAction[] = item.isActive
      ? [{ key: 'issue', label: t('recurringInvoices.issueNow'), icon: 'document-text-outline', tone: 'primary', onPress: () => handleIssueNow(item) }]
      : [];

    const estimated = !!item.estimatedTotal && item.estimatedTotal !== item.total;
    const frequency = t(`recurringInvoices.frequencies.${item.frequency}`, { defaultValue: item.frequency });
    const reference = item.reference || t('recurringInvoices.title');
    const status = item.isActive ? t('common.active') : t('common.inactive');
    const amount = `${estimated ? '~' : ''}${formatMoney(item.estimatedTotal || item.total, item.currency)}`;

    return (
      <GroupedRow
        first={first}
        last={last}
        title={item.clientName || '-'}
        subtitle={`${reference} · ${frequency} · ${formatDate(item.nextIssuanceDate)}`}
        amount={amount}
        amountAccessory={
          estimated ? (
            <Pressable
              hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
              accessibilityRole="button"
              accessibilityLabel={t('recurringInvoices.estimatedTotalInfo')}
              onPress={() => showToast.info(t('recurringInvoices.title'), t('recurringInvoices.estimatedTotalInfo'))}
            >
              <Icon name="information-circle-outline" size={16} color={colors.textTertiary} />
            </Pressable>
          ) : undefined
        }
        status={status}
        statusTone={item.isActive ? 'success' : 'secondary'}
        accessibilityLabel={`${item.clientName || '-'}, ${reference}, ${frequency}, ${amount}, ${status}`}
        onPress={() => router.push(`/(tabs)/invoices/recurring/${item.id}`)}
        swipeLeft={swipeLeft}
        swipeRight={swipeRight}
        openSwipeRef={openSwipeableRef}
      />
    );
  };

  const hasFilters = activeFilter !== 'all' || !!search;
  const goCreate = () => router.push('/(tabs)/invoices/recurring/new');
  const canCreate = can(P.RECURRING_INVOICE_MANAGE);

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <NativeHeaderAdd visible={canCreate} onPress={goCreate} label={t('recurringInvoices.create')} bottomOffset={floatingOffset} />

      <SearchInput value={search} onChangeText={setSearch} placeholder={t('common.search')} />

      <SegmentedControl
        style={styles.segments}
        options={FILTERS.map((f) => ({ value: f.key, label: t(f.label) }))}
        value={activeFilter}
        onChange={setActiveFilter}
      />

      {totalCount > 0 && (
        <ThemedText variant="footnote" tabular style={[styles.count, { color: colors.onGroupedSecondary }]}>
          {totalCount} {t('recurringInvoices.title').toLowerCase()}
        </ThemedText>
      )}

      {isLoading ? (
        <View style={styles.skeletons}>
          {[1, 2, 3].map((i) => <SkeletonListItem key={i} />)}
        </View>
      ) : (
        <FlashList
          data={grouped}
          keyExtractor={(entry) => entry.key}
          renderItem={renderItem}
          refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          contentContainerStyle={{ paddingBottom: bottomInset }}
          ListEmptyComponent={
            hasFilters ? (
              <ListEmpty
                icon="search-outline"
                title={t('recurringInvoices.noRecurringInvoices')}
                description={t('common.noResults')}
                actionLabel={t('common.resetFilters')}
                onAction={() => { setSearch(''); setActiveFilter('all'); }}
              />
            ) : (
              <ListEmpty
                icon="repeat"
                title={t('recurringInvoices.noRecurringInvoices')}
                description={t('recurringInvoices.noRecurringInvoicesDesc')}
                actionLabel={canCreate ? t('recurringInvoices.create') : undefined}
                actionIcon="add-circle-outline"
                onAction={canCreate ? goCreate : undefined}
              />
            )
          }
          ListFooterComponent={hasNextPage ? <ActivityIndicator style={styles.footer} color={colors.primary} /> : null}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  segments: { marginHorizontal: spacing.md, marginTop: spacing.xs },
  count: { marginHorizontal: spacing.xl, marginTop: spacing.smd, marginBottom: spacing.xs },
  skeletons: { padding: spacing.md },
  footer: { padding: spacing.md },
});
