import { useCallback } from 'react'
import { useCompanyStore } from '../stores/companyStore'

export const MODULE_KEYS = {
  DELIVERY_NOTES: 'delivery_notes',
  RECEIPTS: 'receipts',
  PROFORMA_INVOICES: 'proforma_invoices',
  RECURRING_INVOICES: 'recurring_invoices',
  REPORTS: 'reports',
  CASH_REGISTER: 'cash_register',
  EFACTURA: 'efactura',
  SPV_MESSAGES: 'spv_messages',
  POS: 'pos',
} as const

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS]

/**
 * Modules that stay off until a company turns them on. A company with no
 * module list (null) has every module except these.
 */
export const OPT_IN_MODULES: readonly string[] = [MODULE_KEYS.POS]

export function isModuleEnabledIn(
  modules: readonly string[] | null | undefined,
  key: ModuleKey | string
): boolean {
  if (modules == null) return !OPT_IN_MODULES.includes(key as string)
  return modules.includes(key as string)
}

/**
 * Reads the active company's `enabledModules` and returns a per-module
 * gate. Mirrors `frontend/app/composables/useModules.ts` so the same
 * keys gate UI on web + mobile.
 *
 * When `enabledModules` is null/undefined (a company that never chose
 * modules), every module is enabled except the opt-in ones (`pos`). When it
 * is an array, a module is enabled only if listed.
 */
export function useModules() {
  const enabledModules = useCompanyStore(
    (s) => s.companies.find((c) => c.id === s.selectedCompanyId)?.enabledModules
  )

  // Stable while the module list is, so it can sit in hook dependency arrays.
  const isModuleEnabled = useCallback(
    (key: ModuleKey | string): boolean => isModuleEnabledIn(enabledModules, key),
    [enabledModules]
  )

  return { isModuleEnabled, MODULE_KEYS }
}
