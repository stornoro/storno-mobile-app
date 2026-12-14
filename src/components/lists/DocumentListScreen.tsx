import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { PullRefreshControl } from '../ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '../ui';
import { SearchInput } from '../ui/SearchInput';
import { SkeletonListItem } from '../ui/Skeleton';
import { Chip } from '../ui/Chip';
import { PAGINATION } from '../../utils/constants';
import { useCompanyStore } from '../../stores/companyStore';
import { formatAmount, monthGroup } from '../../utils/documentTone';
import { goBackOrRoot } from '../../navigation/backNavigation';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import type { TextColor } from '../ui/ThemedText';
import {
  GroupedRow,
  GroupLabel,
  buildGroupedItems,
  useSwipeCoordinator,
  type GroupedItem,
  type SwipeAction,
} from './GroupedRow';
import {
  AndroidFab,
  ChipRow,
  EmptySteps,
  ListEmpty,
  headerAddAction,
  useListBottomInset,
  useListFloatingOffset,
} from './ListChrome';

export interface DocumentRowModel {
  /** Party name, or the number when the document has no party. */
  title: string;
  /** Number and date, plus anything else short. */
  subtitle: string;
  total: string | number;
  currency: string;
  status: string;
  statusTone: TextColor;
  route: string;
  swipeLeft?: SwipeAction[];
  swipeRight?: SwipeAction[];
}

interface Page<T> {
  data: T[];
  total: number;
  distinctCurrencies?: string[];
}

export interface DocumentListScreenProps<T extends { id: string; issueDate: string }> {
  queryKey: string;
  fetchPage: (params: { page: number; limit: number; search?: string; status?: string; currency?: string; sort?: string; order?: 'asc' | 'desc' }) => Promise<Page<T>>;
  title: string;
  countText: (count: number) => string;
  filters: { key: string; label: string }[];
  searchPlaceholder: string;
  newRoute: string;
  newLabel: string;
  canCreate: boolean;
  emptyIcon: keyof typeof Ionicons.glyphMap;
  emptyTitle: string;
  emptyDescription?: string;
  emptyFilteredTitle: string;
  emptyFilteredDescription?: string;
  steps?: string[];
  buildRow: (item: T) => DocumentRowModel;
}

/** One list screen for the document types that share filters, rows and pagination. */
export function DocumentListScreen<T extends { id: string; issueDate: string }>({
  queryKey,
  fetchPage,
  title,
  countText,
  filters,
  searchPlaceholder,
  newRoute,
  newLabel,
  canCreate,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  emptyFilteredTitle,
  emptyFilteredDescription,
  steps,
  buildRow,
}: DocumentListScreenProps<T>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const defaultCurrency = useCompanyStore((s) => s.currentCompany()?.defaultCurrency || 'RON');
  const openSwipeableRef = useSwipeCoordinator();
  const bottomInset = useListBottomInset();
  const floatingOffset = useListFloatingOffset();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState(defaultCurrency);

  const queryParams = {
    search: search || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    currency: currencyFilter || undefined,
    // Month headers need the list in issue date order.
    sort: 'issueDate',
    order: 'desc' as const,
  };

  const { data, isLoading, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = useInfiniteQuery({
    queryKey: [queryKey, selectedCompanyId, queryParams],
    queryFn: ({ pageParam = 1 }) => fetchPage({ page: pageParam, limit: PAGINATION.DEFAULT_LIMIT, ...queryParams }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.data.length, 0);
      return loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: !!selectedCompanyId,
  });

  const documents = data?.pages.flatMap((p) => p.data) ?? [];
  const totalCount = data?.pages[0]?.total ?? 0;
  const distinctCurrencies = data?.pages[0]?.distinctCurrencies ?? [];
  const hasActiveFilters = statusFilter !== 'all' || !!search;

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
  }

  const grouped = useMemo(
    () => buildGroupedItems<T>(documents, (d) => d.id, (d) => monthGroup(d.issueDate)),
    [documents],
  );

  const renderItem = ({ item: entry }: { item: GroupedItem<T> }) => {
    if (entry.type === 'label') return <GroupLabel label={entry.label} />;
    const row = buildRow(entry.item);
    const amount = formatAmount(row.total) + (row.currency !== currencyFilter ? ` ${row.currency}` : '');
    return (
      <GroupedRow
        first={entry.first}
        last={entry.last}
        title={row.title}
        subtitle={row.subtitle}
        amount={amount}
        status={row.status}
        statusTone={row.statusTone}
        accessibilityLabel={`${row.title}, ${row.subtitle}, ${amount}, ${row.status}`}
        onPress={() => router.push(row.route as never)}
        swipeLeft={row.swipeLeft}
        swipeRight={row.swipeRight}
        openSwipeRef={openSwipeableRef}
      />
    );
  };

  const goCreate = () => router.push(newRoute as never);

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <ScreenHeader
        title={title}
        subtitle={totalCount > 0 ? countText(totalCount) : undefined}
        onBack={() => goBackOrRoot(router, '/(tabs)/menu')}
        backLabel={t('common.back')}
        actions={headerAddAction(canCreate, goCreate, newLabel)}
      />

      <SearchInput value={search} onChangeText={setSearch} placeholder={searchPlaceholder} accessibilityLabel={t('common.search')} />

      <ChipRow
        items={filters}
        value={statusFilter}
        onChange={setStatusFilter}
      />

      {distinctCurrencies.length > 1 && (
        <View style={styles.currencies}>
          {distinctCurrencies.map((cur) => (
            <Chip key={cur} label={cur} selected={currencyFilter === cur} onPress={() => setCurrencyFilter(cur)} />
          ))}
        </View>
      )}

      {isLoading ? (
        <View style={styles.skeletons}>
          {[1, 2, 3].map((i) => <SkeletonListItem key={i} />)}
        </View>
      ) : (
        <FlashList
          data={grouped}
          keyExtractor={(entry) => entry.key}
          getItemType={(entry) => entry.type}
          renderItem={renderItem}
          refreshControl={<PullRefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          contentContainerStyle={{ paddingBottom: bottomInset }}
          ListEmptyComponent={
            hasActiveFilters ? (
              <ListEmpty
                icon="search-outline"
                title={emptyFilteredTitle}
                description={emptyFilteredDescription}
                actionLabel={t('common.resetFilters')}
                onAction={resetFilters}
              />
            ) : (
              <ListEmpty
                icon={emptyIcon}
                title={emptyTitle}
                description={emptyDescription}
                actionLabel={canCreate ? newLabel : undefined}
                actionIcon="add-circle-outline"
                onAction={canCreate ? goCreate : undefined}
              >
                {steps ? <EmptySteps steps={steps} /> : null}
              </ListEmpty>
            )
          }
          ListFooterComponent={hasNextPage ? <ActivityIndicator style={styles.footer} color={colors.primary} /> : null}
        />
      )}

      <AndroidFab visible={canCreate} onPress={goCreate} label={newLabel} bottomOffset={floatingOffset} />
    </View>
  );
}


const styles = StyleSheet.create({
  screen: { flex: 1 },
  currencies: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  skeletons: { padding: spacing.md },
  footer: { padding: spacing.md },
});
