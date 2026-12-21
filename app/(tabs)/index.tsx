import React, { useMemo, useCallback, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { PullRefreshControl } from '../../src/components/ui/PullRefreshControl';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../../src/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import { dashboardApi } from '../../src/api/dashboard';
import { syncApi } from '../../src/api/sync';
import { notificationApi } from '../../src/api/notifications';
import { useAuthStore } from '../../src/stores/authStore';
import { useCompanyStore } from '../../src/stores/companyStore';
import { usePermissions } from '../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../src/hooks/useModules';
import { P } from '../../src/utils/permissions';
import { confirm, showToast } from '../../src/utils/feedback';
import { usePeriodSelector } from '../../src/hooks/usePeriodSelector';
import { useSyncProgress } from '../../src/hooks/useSyncProgress';
import { useDashboardConfigStore, selectActiveWidgets, selectVisiblePinned, isWidgetAvailable, PINNED_WIDGETS } from '../../src/stores/dashboardConfigStore';
import type { WidgetConfigItem } from '../../src/api/dashboardConfig';
import { buildWatchSnapshot } from '../../src/lib/build-watch-snapshot';
import { useWatchSnapshotPublisher } from '../../src/hooks/useWatchSnapshotPublisher';
import { CompanyPicker } from '../../src/components/menu/CompanyPicker';
import { Button } from '../../src/components/ui/Button';
import { IconButton } from '../../src/components/ui/IconButton';
import { ThemedText } from '../../src/components/ui/ThemedText';
import { Section } from '../../src/components/ui/Section';
import { SkeletonStatCard, SkeletonBarChart, SkeletonListItem } from '../../src/components/ui/Skeleton';
import { PeriodSelector } from '../../src/components/dashboard/PeriodSelector';
import { OnboardingChecklist } from '../../src/components/dashboard/OnboardingChecklist';
import { HeroCard } from '../../src/components/dashboard/HeroCard';
import { SyncProgressCard } from '../../src/components/dashboard/SyncProgressCard';
import { DashboardWidget } from '../../src/components/dashboard/DashboardWidget';
import { SyncStatusWidget } from '../../src/components/dashboard/widgets/SyncStatusWidget';
import { WidgetCatalogSheet } from '../../src/components/dashboard/WidgetCatalogSheet';
import { spacing, borderRadius, type ThemeColors } from '../../src/theme';
import { useTheme } from '../../src/hooks/useTheme';
import type { DashboardStats } from '../../src/types';

function layoutSignature(widgets: WidgetConfigItem[]): string {
  return [...widgets]
    .sort((a, b) => a.position - b.position)
    .map((w) => `${w.id}:${w.visible ? 1 : 0}`)
    .join('|');
}

export default function DashboardScreen() {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const user = useAuthStore((s) => s.user);
  const { can } = usePermissions();
  const { isModuleEnabled } = useModules();

  const pushIntoTab = (
    tab: 'invoices' | 'menu',
    screen: string,
    params?: Record<string, string>,
  ) => {
    // @ts-expect-error — React Navigation's nested navigate signature isn't
    // reflected in expo-router's strongly-typed navigation object.
    navigation.navigate(tab, { screen, params, initial: false });
  };

  const companies = useCompanyStore((s) => s.companies);
  const companyLoading = useCompanyStore((s) => s.isLoading);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const isIndividual = useCompanyStore((s) => !!s.currentCompany()?.isIndividual);

  const { selectedPreset, setPreset, customRange, setCustomRange, resolvedRange, displayLabel } = usePeriodSelector();
  const { syncing, progress } = useSyncProgress();

  const dateFrom = resolvedRange?.dateFrom;
  const dateTo = resolvedRange?.dateTo;

  const { data: stats, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['dashboard', selectedCompanyId, dateFrom, dateTo],
    queryFn: () => dashboardApi.stats(resolvedRange).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const { data: syncStatus } = useQuery({
    queryKey: ['syncStatus', selectedCompanyId],
    queryFn: () => syncApi.status().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  // The tab layout caches the whole { count } answer under this key: same shape here,
  // then pick the number, or the cached object ends up rendered as text.
  const { data: unreadCount } = useQuery({
    queryKey: ['unreadCount'],
    queryFn: () => notificationApi.unreadCount().then((r) => r.data),
    select: (d) => d.count,
    refetchInterval: 30_000,
  });

  // Dashboard config
  const editMode = useDashboardConfigStore((s) => s.editMode);
  const isSaving = useDashboardConfigStore((s) => s.isSaving);
  const setEditMode = useDashboardConfigStore((s) => s.setEditMode);
  const saveConfig = useDashboardConfigStore((s) => s.saveConfig);
  const loadConfig = useDashboardConfigStore((s) => s.loadConfig);
  const toggleWidget = useDashboardConfigStore((s) => s.toggleWidget);
  const reorderWidgets = useDashboardConfigStore((s) => s.reorderWidgets);
  const widgets = useDashboardConfigStore((s) => s.widgets);
  const activeWidgets = useMemo(() => selectActiveWidgets(widgets, isModuleEnabled), [widgets, isModuleEnabled]);
  const visiblePinned = useMemo(() => selectVisiblePinned(widgets, isModuleEnabled), [widgets, isModuleEnabled]);
  const isSyncStatusVisible = visiblePinned.some((w) => w.id === 'sync-status');

  const [catalogVisible, setCatalogVisible] = useState(false);

  // Pulling down also reloads the company, so a module switched off on the web disappears.
  const onPullRefresh = useCallback(() => {
    useCompanyStore.getState().fetchCompanies().catch(() => {});
    return refetch();
  }, [refetch]);

  // Same gates as the matching tabs and menu entries.
  const canCreateInvoice = can(P.INVOICE_CREATE);
  const canSync = can(P.EFACTURA_VIEW) && isModuleEnabled(MODULE_KEYS.EFACTURA);
  const canVatReport = !isIndividual && can(P.REPORT_VIEW) && isModuleEnabled('reports');
  const canCaseFiles = can(P.DECLARATION_VIEW);
  const openSync = useCallback(() => {
    if (canSync) router.push('/(tabs)/efactura');
  }, [canSync, router]);

  // Layout as it was when edit mode started, to tell whether leaving would lose changes.
  // Compared by order and visibility, not by raw JSON, so it does not depend on how the
  // store happens to number or order its array.
  const editSnapshot = useRef<string | null>(null);
  const handleReorder = useCallback(
    (newActive: WidgetConfigItem[]) => {
      // The list passed in holds only the visible, unpinned widgets. Put them back into
      // their slots so pinned and hidden widgets keep their place in the saved layout.
      const all = [...useDashboardConfigStore.getState().widgets].sort((a, b) => a.position - b.position);
      const queue = [...newActive];
      // Widgets of a disabled module are not in the list either, so they keep their slot too.
      const merged = all.map((w) =>
        w.visible && !PINNED_WIDGETS.has(w.id) && isWidgetAvailable(w.id, isModuleEnabled) ? queue.shift() ?? w : w,
      );
      reorderWidgets(merged);
    },
    [reorderWidgets, isModuleEnabled],
  );
  const handleSave = useCallback(async () => {
    await saveConfig();
    if (useDashboardConfigStore.getState().error === 'save_failed') {
      showToast.error(t('dashboard.saveFailed'));
    }
  }, [saveConfig, t]);
  const handleToggleEdit = useCallback(async () => {
    if (!editMode) {
      editSnapshot.current = layoutSignature(useDashboardConfigStore.getState().widgets);
      setEditMode(true);
      return;
    }
    const dirty = layoutSignature(useDashboardConfigStore.getState().widgets) !== editSnapshot.current;
    if (!dirty) {
      setEditMode(false);
      return;
    }
    const save = await confirm({
      title: t('dashboard.unsavedTitle'),
      message: t('dashboard.unsavedMessage'),
      confirmLabel: t('common.save'),
      cancelLabel: t('dashboard.discard'),
    });
    if (save) {
      await handleSave();
    } else {
      setEditMode(false);
      loadConfig();
    }
  }, [editMode, setEditMode, loadConfig, handleSave, t]);

  // Load dashboard config on mount / company change
  React.useEffect(() => {
    if (selectedCompanyId) {
      loadConfig();
    }
  }, [selectedCompanyId, loadConfig]);

  // Publish snapshot to Apple Watch when stats refresh.
  const watchSnapshot = useMemo(() => {
    const company = companies.find((c) => c.id === selectedCompanyId);
    return buildWatchSnapshot({
      companyName: company?.name ?? null,
      stats,
    });
  }, [companies, selectedCompanyId, stats]);
  useWatchSnapshotPublisher(watchSnapshot);

  // Navigation helper passed down to each widget
  const handleNavigate = useCallback(
    (target: string, params?: Record<string, string>) => {
      if (target === 'invoices') {
        if (params?.filter) {
          router.push(`/(tabs)/invoices?filter=${params.filter}` as any);
        } else {
          router.push('/(tabs)/invoices');
        }
      } else if (target === 'invoice' && params?.uuid) {
        pushIntoTab('invoices', '[uuid]', { uuid: params.uuid });
      }
    },
    [router],
  );

  // No companies — show onboarding empty state
  if (!companyLoading && companies.length === 0) {
    return (
      <SafeAreaView style={commonStyles.screen} edges={['top']}>
        <NoCompaniesView
          userName={user?.firstName ?? t('common.user')}
          onAddCompany={() => pushIntoTab('menu', 'companies/index')}
        />
      </SafeAreaView>
    );
  }

  const customizeButton = (
    <Button
      title={t('dashboard.customize')}
      variant="ghost"
      icon={editMode ? 'pencil' : 'pencil-outline'}
      onPress={handleToggleEdit}
      accessibilityState={{ selected: editMode }}
      style={styles.customize}
    />
  );

  return (
    <SafeAreaView style={commonStyles.screen} edges={['top']}>
      <View style={styles.header}>
        <CompanyPicker />
        <IconButton
          icon="notifications-outline"
          variant="filled"
          badge={unreadCount ?? 0}
          accessibilityLabel={t('nav.notifications')}
          onPress={() => router.push('/(tabs)/notifications')}
        />
      </View>

      <ScrollView
        refreshControl={
          <PullRefreshControl refreshing={isRefetching} onRefresh={onPullRefresh} />
        }
        contentContainerStyle={[
          styles.content,
          editMode && { paddingBottom: 96 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
          {t('nav.dashboard')}
        </ThemedText>
        {editMode && customizeButton}

        <PeriodSelector
          selectedPreset={selectedPreset}
          displayLabel={displayLabel}
          customRange={customRange}
          onSelect={setPreset}
          onCustomRange={setCustomRange}
        />

        {isLoading ? (
          <DashboardSkeleton />
        ) : stats ? (
          <>
            <HeroCard stats={stats} onPress={() => handleNavigate('invoices', { filter: 'unpaid' })} />

            {/* e-Factura status: pinned under the hero; visibility togglable via the
                catalog, but position is locked above the customizable area. */}
            {isSyncStatusVisible && (
              <View style={editMode ? styles.pinnedRow : undefined}>
                <View style={styles.pinnedContent}>
                  <SyncStatusWidget
                    syncStatus={syncStatus}
                    lastSyncedAt={stats.lastSyncedAt}
                    syncEnabled={stats.syncEnabled}
                    onPress={openSync}
                  />
                </View>
                {editMode && (
                  <IconButton
                    icon="eye-off-outline"
                    size={36}
                    accessibilityLabel={t('dashboard.widgetHide')}
                    onPress={() => toggleWidget('sync-status')}
                  />
                )}
              </View>
            )}

            {/* Quick actions (not customizable) */}
            <View style={styles.quickActions}>
              {isIndividual ? (
                canCaseFiles && (
                  <Button
                    title={t('dashboard.caseFiles')}
                    icon="folder-open-outline"
                    onPress={() => router.push('/(tabs)/dosare' as any)}
                    style={styles.quickButton}
                  />
                )
              ) : (
                canCreateInvoice && (
                  <Button
                    title={t('dashboard.newInvoice')}
                    onPress={() => pushIntoTab('invoices', 'new')}
                    style={styles.quickButton}
                  />
                )
              )}
              {canSync && (
                <Button title={t('dashboard.syncNow')} variant="secondary" onPress={openSync} style={styles.quickButton} />
              )}
              {canVatReport && (
                <Button
                  title={t('dashboard.vatReport')}
                  variant="secondary"
                  onPress={() => pushIntoTab('menu', 'reports/vat')}
                  style={styles.quickButton}
                />
              )}
            </View>

            {/* Sync progress (live, not customizable) */}
            {syncing && <SyncProgressCard progress={progress} />}

            {/* Onboarding checklist (not customizable) */}
            <OnboardingChecklist stats={stats} syncStatus={syncStatus} />

            {/* Customizable widget area */}
            <View style={styles.widgets}>
              {editMode ? (
                <DraggableWidgetList
                  widgets={activeWidgets}
                  stats={stats}
                  resolvedRange={resolvedRange}
                  syncStatus={syncStatus}
                  onNavigate={handleNavigate}
                  onSyncPress={openSync}
                  onToggleWidget={toggleWidget}
                  onReorder={handleReorder}
                />
              ) : (
                activeWidgets.map((w) => (
                  <DashboardWidget
                    key={w.id}
                    id={w.id}
                    stats={stats}
                    resolvedRange={resolvedRange}
                    syncStatus={syncStatus}
                    onNavigate={handleNavigate}
                    onSyncPress={openSync}
                  />
                ))
              )}
            </View>

            {!editMode && customizeButton}
          </>
        ) : null}
      </ScrollView>

      {/* Edit mode sticky toolbar */}
      {editMode && (
        <View style={styles.editToolbar}>
          <Button
            title={t('dashboard.addWidget')}
            variant="secondary"
            icon="add-circle-outline"
            onPress={() => setCatalogVisible(true)}
            style={styles.toolbarButton}
          />
          <Button
            title={t('common.save')}
            icon="checkmark-outline"
            loading={isSaving}
            onPress={handleSave}
            style={styles.toolbarButton}
          />
        </View>
      )}

      {/* Widget catalog sheet */}
      <WidgetCatalogSheet
        visible={catalogVisible}
        onClose={() => setCatalogVisible(false)}
      />
    </SafeAreaView>
  );
}

// ─── Draggable list ────────────────────────────────────────────────────────────
// Simple drag-and-drop using RN's core gesture system (no extra native dep).
// Long-press starts drag; release drops at nearest position.

interface DraggableWidgetListProps {
  widgets: WidgetConfigItem[];
  stats: DashboardStats;
  resolvedRange?: ReturnType<typeof usePeriodSelector>['resolvedRange'];
  syncStatus?: { syncEnabled: boolean; hasValidToken: boolean } | null;
  onNavigate: (target: string, params?: Record<string, string>) => void;
  onSyncPress: () => void;
  onToggleWidget: (id: string) => void;
  onReorder: (newOrder: WidgetConfigItem[]) => void;
}

function DraggableWidgetList({
  widgets,
  stats,
  resolvedRange,
  syncStatus,
  onNavigate,
  onSyncPress,
  onToggleWidget,
  onReorder,
}: DraggableWidgetListProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [order, setOrder] = useState<WidgetConfigItem[]>(widgets);

  // Sync external widgets into local order when parent changes (e.g. add widget)
  React.useEffect(() => {
    setOrder(widgets);
  }, [widgets]);

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const next = [...order];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    setOrder(next);
    onReorder(next);
  };

  const handleMoveDown = (index: number) => {
    if (index === order.length - 1) return;
    const next = [...order];
    [next[index + 1], next[index]] = [next[index], next[index + 1]];
    setOrder(next);
    onReorder(next);
  };

  return (
    <View>
      {order.map((w, index) => (
        <View
          key={w.id}
          style={styles.draggableRow}
        >
          {/* Reorder arrows (accessible one-finger reorder) */}
          <View style={styles.dragHandle}>
            <IconButton
              icon="chevron-up"
              size={36}
              disabled={index === 0}
              accessibilityLabel={t('dashboard.widgetMoveUp')}
              onPress={() => handleMoveUp(index)}
            />
            <IconButton
              icon="chevron-down"
              size={36}
              disabled={index === order.length - 1}
              accessibilityLabel={t('dashboard.widgetMoveDown')}
              onPress={() => handleMoveDown(index)}
            />
          </View>

          <View style={styles.draggableContent}>
            <DashboardWidget
              id={w.id}
              stats={stats}
              resolvedRange={resolvedRange}
              syncStatus={syncStatus}
              onNavigate={onNavigate}
              onSyncPress={onSyncPress}
            />
          </View>

          <IconButton
            icon="eye-off-outline"
            size={36}
            accessibilityLabel={t('dashboard.widgetHide')}
            onPress={() => onToggleWidget(w.id)}
          />
        </View>
      ))}
    </View>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function DashboardSkeleton() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <>
      <View style={[styles.statsGrid, { marginTop: spacing.sm }]}>
        <SkeletonStatCard />
        <SkeletonStatCard />
      </View>
      <View style={styles.statsGrid}>
        <SkeletonStatCard />
        <SkeletonStatCard />
      </View>
      <SkeletonBarChart />
      {Array.from({ length: 3 }).map((_, i) => (
        <SkeletonListItem key={i} />
      ))}
    </>
  );
}

// ─── No Companies ─────────────────────────────────────────────────────────────

function NoCompaniesView({ userName, onAddCompany }: { userName: string; onAddCompany: () => void }) {
  const { colors } = useTheme();
  const emptyStyles = useMemo(() => createEmptyStyles(colors), [colors]);
  const { t } = useTranslation();
  return (
    <View style={emptyStyles.container}>
      <View style={emptyStyles.bgCircleOuter}>
        <View style={emptyStyles.bgCircleInner}>
          <View style={emptyStyles.iconWrap}>
            <Icon name="business" size={40} color={colors.primaryText} />
          </View>
        </View>
      </View>

      <ThemedText variant="secondary" style={emptyStyles.greeting}>{t('dashboard.welcome')}, {userName}!</ThemedText>
      <ThemedText variant="title" style={emptyStyles.title}>{t('dashboard.addFirstCompany')}</ThemedText>
      <ThemedText variant="secondary" style={emptyStyles.description}>{t('dashboard.addFirstCompanyDesc')}</ThemedText>

      <Section style={emptyStyles.features}>
        <FeatureRow icon="sync-outline" text={t('dashboard.benefitInvoicing')} />
        <FeatureRow icon="document-text-outline" text={t('dashboard.benefitInvoices')} />
        <FeatureRow icon="notifications-outline" text={t('dashboard.benefitNotifications')} />
        <FeatureRow icon="bar-chart-outline" text={t('dashboard.benefitReports')} />
      </Section>

      <Button title={t('menu.addCompany')} icon="add-circle-outline" onPress={onAddCompany} fullWidth />

      <ThemedText variant="footnote" style={emptyStyles.hint}>{t('dashboard.addFirstCompanyHint')}</ThemedText>
    </View>
  );
}

function FeatureRow({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const { colors } = useTheme();
  const emptyStyles = useMemo(() => createEmptyStyles(colors), [colors]);
  return (
    <View style={emptyStyles.featureRow}>
      <View style={emptyStyles.featureIcon}>
        <Icon name={icon} size={16} color={colors.onPrimaryTint} />
      </View>
      <ThemedText variant="bodyLarge">{text}</ThemedText>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

function createEmptyStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      paddingBottom: spacing.xl,
    },
    bgCircleOuter: {
      width: 140,
      height: 140,
      borderRadius: 70,
      backgroundColor: colors.primaryTint,
      opacity: 0.5,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    bgCircleInner: {
      width: 104,
      height: 104,
      borderRadius: 52,
      backgroundColor: colors.primaryTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconWrap: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    greeting: { marginBottom: spacing.xs },
    title: { marginBottom: spacing.sm, textAlign: 'center' },
    description: { textAlign: 'center', marginBottom: spacing.lg },
    features: { alignSelf: 'stretch', marginBottom: spacing.lg },
    featureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, minHeight: 48, paddingHorizontal: spacing.md },
    featureIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primaryTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hint: { marginTop: spacing.smd },
  });
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      minHeight: 44,
    },
    title: { marginHorizontal: spacing.md, marginTop: spacing.sm, marginBottom: spacing.smd },
    content: { paddingBottom: spacing.xl },
    customize: { alignSelf: 'center', marginTop: spacing.md },
    widgets: { marginTop: spacing.smd },
    // Quick actions: one primary and up to two tinted buttons sharing the row
    quickActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginHorizontal: spacing.md,
      marginTop: spacing.md,
    },
    quickButton: { flex: 1, paddingHorizontal: spacing.sm },
    // Stat grid (used by skeleton)
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      paddingHorizontal: spacing.md,
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    // Draggable row
    draggableRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    dragHandle: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    draggableContent: {
      flex: 1,
    },
    // Pinned widget row (sync-status, etc.) only shows its hide button in edit mode
    pinnedRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    pinnedContent: {
      flex: 1,
    },
    // Edit toolbar
    editToolbar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      gap: spacing.sm,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.separator,
    },
    toolbarButton: { flex: 1, borderRadius: borderRadius.group },
  });
}
