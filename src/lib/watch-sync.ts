/**
 * Bridges the dashboard data to the Storno Watch app via WatchConnectivity.
 *
 * The watch is a passive consumer: when the iPhone has fresh data and the
 * cashier is in the dashboard, we publish a single Codable snapshot. The
 * watch caches the last snapshot in UserDefaults so it can render even when
 * the iPhone is unreachable.
 */

import { NativeModules, Platform } from 'react-native'

export interface WatchActivityItem {
  id: string
  /**
   * One of: 'receipt' | 'refund' | 'invoice' | 'payment' | 'sync' | 'cashMovement'
   * Kept as a string here so the JS side stays decoupled from the Swift enum.
   */
  kind:
    | 'receipt'
    | 'refund'
    | 'invoice'
    | 'payment'
    | 'sync'
    | 'cashMovement'
  title: string
  subtitle: string
  /** ISO 8601 string. Decoded as Date on the Swift side. */
  timestamp: string
}

export interface WatchSnapshot {
  companyName: string
  /** Total sales for "today", in RON. */
  salesToday: number
  /** Decimal fraction vs prior period, e.g. 0.18 for +18%. */
  salesDeltaPct: number
  cashBalance: number
  unpaidTotal: number
  unpaidCount: number
  lastActivity: WatchActivityItem | null
  /** ISO 8601 string. */
  updatedAt: string
}

type WatchModule = {
  isPaired?: () => Promise<boolean>
  isReachable?: () => Promise<boolean>
  updateApplicationContext?: (context: Record<string, unknown>) => void
  sendMessage?: (
    message: Record<string, unknown>,
    reply?: (response: Record<string, unknown>) => void,
    error?: (err: unknown) => void
  ) => void
}

let cachedModule: WatchModule | null = null
let loadAttempted = false

function loadModule(): WatchModule | null {
  if (Platform.OS !== 'ios') return null
  if (cachedModule) return cachedModule
  // Only attempt the require once. The npm package throws at module-init
  // time when its native iOS pod isn't linked (e.g. before the watchOS
  // target has been added to the Xcode project), and Metro's module cache
  // can re-throw that initial error on every subsequent require — bypassing
  // try/catch in surprising ways. We gate on NativeModules.RNWatch being
  // present, then fall back to attempting the require exactly once.
  if (loadAttempted) return null
  loadAttempted = true

  if (!NativeModules?.RNWatch) {
    // Pod not linked yet — degrade silently. The Apple Watch leg will be a
    // no-op until the next prebuild + pod install picks up the dep.
    return null
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-watch-connectivity') as WatchModule
    cachedModule = mod
    return mod
  } catch {
    return null
  }
}

export async function isWatchPaired(): Promise<boolean> {
  const mod = loadModule()
  if (!mod?.isPaired) return false
  try {
    return await mod.isPaired()
  } catch {
    return false
  }
}

export async function isWatchReachable(): Promise<boolean> {
  const mod = loadModule()
  if (!mod?.isReachable) return false
  try {
    return await mod.isReachable()
  } catch {
    return false
  }
}

/**
 * Publishes the latest snapshot to:
 *   1. The Apple Watch via WCSession application context (low-priority,
 *      delivered when the watch wakes).
 *   2. The shared App Group via the StornoSnapshotBridge native module,
 *      so the iOS widget extension picks it up and reloads its timelines.
 *
 * Both legs are best-effort and fail silently when the receiver isn't
 * configured (no watch paired, App Group entitlement missing, etc.).
 */
export async function publishSnapshot(snapshot: WatchSnapshot): Promise<void> {
  const json = JSON.stringify(snapshot)

  // Leg 1: shared App Group → iPhone widgets.
  void publishToAppGroup(json)

  // Leg 2: WCSession → Apple Watch.
  const mod = loadModule()
  if (!mod?.updateApplicationContext) return
  if (!(await isWatchPaired())) return

  // WCSession's application context only allows plist-friendly types, so we
  // send the JSON as a string and the watch decodes it.
  mod.updateApplicationContext({ snapshot: json })
}

let bridgeLoadAttempted = false
let cachedBridge: { setSnapshot: (json: string) => Promise<boolean> } | null = null

async function publishToAppGroup(json: string): Promise<void> {
  if (Platform.OS !== 'ios') return
  if (!cachedBridge) {
    if (bridgeLoadAttempted) return
    bridgeLoadAttempted = true
    if (!NativeModules?.StornoSnapshotBridge) return
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      cachedBridge = require('storno-snapshot-bridge')
    } catch {
      return
    }
  }
  try {
    await cachedBridge!.setSnapshot(json)
  } catch {
    // Native call failed — degrade silently.
  }
}

/**
 * Pushes the snapshot via the live message channel. Use when you want the
 * watch to update *immediately* and you know it's reachable (e.g. user just
 * tapped "sync now" on the watch).
 */
export async function pushSnapshot(snapshot: WatchSnapshot): Promise<boolean> {
  const mod = loadModule()
  if (!mod?.sendMessage) return false
  if (!(await isWatchReachable())) return false

  return new Promise<boolean>((resolve) => {
    mod.sendMessage!(
      { snapshot: JSON.stringify(snapshot) },
      () => resolve(true),
      () => resolve(false)
    )
  })
}
