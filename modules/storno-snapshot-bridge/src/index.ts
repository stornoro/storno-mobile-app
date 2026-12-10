import { requireOptionalNativeModule } from 'expo'

interface StornoSnapshotBridgeModule {
  setSnapshot(json: string): Promise<boolean>
  readSnapshot(): Promise<string | null>
  isAvailable(): Promise<boolean>
  setBadgeCount(count: number): Promise<boolean>
}

const native = requireOptionalNativeModule<StornoSnapshotBridgeModule>(
  'StornoSnapshotBridge'
)

/**
 * Writes a snapshot to the App Group and triggers a widget timeline reload.
 * No-op on Android / web / when the entitlement isn't set up.
 */
export async function setSnapshot(json: string): Promise<boolean> {
  if (!native) return false
  try {
    return await native.setSnapshot(json)
  } catch {
    return false
  }
}

export async function readSnapshot(): Promise<string | null> {
  if (!native) return null
  try {
    return await native.readSnapshot()
  } catch {
    return null
  }
}

export async function isAvailable(): Promise<boolean> {
  if (!native) return false
  try {
    return await native.isAvailable()
  } catch {
    return false
  }
}

export async function setBadgeCount(count: number): Promise<boolean> {
  if (!native) return false
  try {
    return await native.setBadgeCount(Math.max(0, Math.floor(count)))
  } catch {
    return false
  }
}
