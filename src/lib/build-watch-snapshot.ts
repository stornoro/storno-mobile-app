import type { DashboardStats } from '../types'
import type { WatchActivityItem, WatchSnapshot } from './watch-sync'

/**
 * Maps the dashboard's outgoing-invoice activity into the small payload the
 * watch wants. Returns `null` when the data isn't ready — callers shouldn't
 * publish an empty/half-built snapshot.
 */
export function buildWatchSnapshot(args: {
  companyName: string | null
  stats: DashboardStats | undefined
  cashBalance?: string | number | null
}): WatchSnapshot | null {
  const { companyName, stats } = args
  if (!companyName || !stats) return null

  const salesToday = parseFloat(stats.amountsByDirection?.outgoing ?? '0') || 0
  const prev = stats.previousPeriod?.amountsByDirection?.outgoing
  const prevSales = prev ? parseFloat(prev) || 0 : 0

  // Avoid divide-by-zero: treat 0 baseline as 0 delta (don't fake "+∞%").
  const salesDeltaPct =
    prevSales > 0 ? (salesToday - prevSales) / prevSales : 0

  const unpaidTotal =
    parseFloat(stats.payments?.outstandingAmount ?? '0') || 0
  const unpaidCount = stats.payments?.outstandingCount ?? 0

  const last = stats.recentActivity?.[0]
  const lastActivity: WatchActivityItem | null = last
    ? {
        id: last.id,
        kind: 'invoice',
        title: `${last.number}`,
        subtitle: `${last.receiverName ?? last.senderName ?? ''} · ${last.total} ${last.currency}`,
        timestamp: last.issueDate,
      }
    : null

  return {
    companyName,
    salesToday,
    salesDeltaPct,
    cashBalance: parseFloat(String(args.cashBalance ?? 0)) || 0,
    unpaidTotal,
    unpaidCount,
    lastActivity,
    updatedAt: new Date().toISOString(),
  }
}
