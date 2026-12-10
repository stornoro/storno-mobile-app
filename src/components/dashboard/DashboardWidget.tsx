/**
 * DashboardWidget — switches on widget `id` and renders the appropriate
 * component. All widgets receive the full stats object and optional
 * navigation callbacks so the index screen can stay thin.
 */
import React from 'react';
import type { DashboardStats } from '../../types';
import type { DateRange } from '../../hooks/usePeriodSelector';
import { SalesWidget } from './widgets/SalesWidget';
import { ExpensesWidget } from './widgets/ExpensesWidget';
import { ClientBalanceWidget } from './widgets/ClientBalanceWidget';
import { UnpaidWidget } from './widgets/UnpaidWidget';
import { AmountsToPayWidget } from './widgets/AmountsToPayWidget';
import { ActivityWidget } from './widgets/ActivityWidget';
import { DueTodayCard } from './DueTodayCard';
import { CashBalanceWidget } from './widgets/CashBalanceWidget';
import { RecentInvoicesWidget } from './widgets/RecentInvoicesWidget';
import { StatusBreakdownWidget } from './widgets/StatusBreakdownWidget';
import { MonthlyChartsWidget } from './widgets/MonthlyChartsWidget';
import { SyncStatusWidget } from './widgets/SyncStatusWidget';
import { TopClientsWidget } from './widgets/TopClientsWidget';
import { TopProductsWidget } from './widgets/TopProductsWidget';
import { TopOutstandingClientsWidget } from './widgets/TopOutstandingClientsWidget';
import { DosareActionsWidget } from './widgets/DosareActionsWidget';
import { useModules } from '../../hooks/useModules';
import { isWidgetAvailable } from '../../stores/dashboardConfigStore';

export interface DashboardWidgetProps {
  id: string;
  stats: DashboardStats;
  resolvedRange?: DateRange;
  syncStatus?: { syncEnabled: boolean; hasValidToken: boolean } | null;
  onNavigate?: (target: string, params?: Record<string, string>) => void;
  onSyncPress?: () => void;
}

export function DashboardWidget({
  id,
  stats,
  resolvedRange,
  syncStatus,
  onNavigate,
  onSyncPress,
}: DashboardWidgetProps) {
  const { isModuleEnabled } = useModules();
  // The dashboard already filters these out; this keeps a widget from rendering anywhere else.
  if (!isWidgetAvailable(id, isModuleEnabled)) return null;

  switch (id) {
    case 'sync-status':
      return (
        <SyncStatusWidget
          syncStatus={syncStatus}
          lastSyncedAt={stats.lastSyncedAt}
          syncEnabled={stats.syncEnabled}
          onPress={onSyncPress ?? (() => {})}
        />
      );

    case 'sales-card':
      return (
        <SalesWidget
          stats={stats}
          onPress={() => onNavigate?.('invoices', { filter: 'outgoing' })}
        />
      );

    case 'expenses-card':
      return (
        <ExpensesWidget
          stats={stats}
          onPress={() => onNavigate?.('invoices', { filter: 'incoming' })}
        />
      );

    case 'client-balance-card':
      return <ClientBalanceWidget stats={stats} />;

    case 'unpaid-card':
      if (!stats.payments) return null;
      return (
        <UnpaidWidget
          payments={stats.payments}
          onOutstandingPress={() => onNavigate?.('invoices', { filter: 'unpaid' })}
          onOverduePress={() => onNavigate?.('invoices', { filter: 'overdue' })}
        />
      );

    case 'amounts-to-pay-card':
      if (!stats.payments) return null;
      return <AmountsToPayWidget payments={stats.payments} />;

    case 'dosare-actions':
      return <DosareActionsWidget />;

    case 'activity-card':
      if (!stats.recentActivity?.length) return null;
      return (
        <ActivityWidget
          recentActivity={stats.recentActivity}
          onItemPress={(invoiceId) => onNavigate?.('invoice', { uuid: invoiceId })}
          onViewAll={() => onNavigate?.('invoices')}
        />
      );

    case 'due-today-card':
      if (!stats.payments) return null;
      return <DueTodayCard payments={stats.payments} />;

    case 'cash-balance-card':
      return <CashBalanceWidget />;

    case 'recent-invoices-table':
      if (!stats.recentActivity?.length) return null;
      return (
        <RecentInvoicesWidget
          recentActivity={stats.recentActivity}
          onItemPress={(invoiceId) => onNavigate?.('invoice', { uuid: invoiceId })}
          onViewAll={() => onNavigate?.('invoices')}
        />
      );

    case 'status-breakdown-chart':
      if (!stats.byStatus || Object.keys(stats.byStatus).length === 0) return null;
      return (
        <StatusBreakdownWidget
          byStatus={stats.byStatus}
          onStatusPress={(status) => onNavigate?.('invoices', { filter: status })}
        />
      );

    case 'monthly-charts':
      if (!stats.monthlyTotals?.length) return null;
      return <MonthlyChartsWidget monthlyTotals={stats.monthlyTotals} />;

    case 'top-clients-revenue':
      return <TopClientsWidget resolvedRange={resolvedRange} />;

    case 'top-products-revenue':
      return <TopProductsWidget resolvedRange={resolvedRange} />;

    case 'top-outstanding-clients':
      return <TopOutstandingClientsWidget />;

    default:
      return null;
  }
}
