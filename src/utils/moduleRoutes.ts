import { MODULE_KEYS, isModuleEnabledIn, type ModuleKey } from '../hooks/useModules';

/**
 * Modules a route needs, read from its expo-router segments, for example
 * ['(tabs)', 'receipts', '[uuid]']. An empty list means the route belongs to no module.
 * Every module in the list must be on.
 *
 * Same rules as the web sidebar: reports need `reports`, the cash register report also
 * needs `cash_register`, the SPV messages tab of e-Factura needs `spv_messages` on top of
 * `efactura`. The ANAF token screen is company setup (the web keeps it in the e-invoice
 * settings, not under e-Factura), so it stays reachable when `efactura` is off.
 */
export function modulesForSegments(segments: readonly string[]): ModuleKey[] {
  if (segments[0] !== '(tabs)') return [];
  const [, tab, sub, leaf] = segments;
  switch (tab) {
    case 'pos':
      // A sale is a receipt.
      return [MODULE_KEYS.POS, MODULE_KEYS.RECEIPTS];
    case 'receipts':
      return [MODULE_KEYS.RECEIPTS];
    case 'delivery-notes':
      return [MODULE_KEYS.DELIVERY_NOTES];
    case 'proforma-invoices':
      return [MODULE_KEYS.PROFORMA_INVOICES];
    case 'spv':
      return [MODULE_KEYS.SPV_MESSAGES];
    case 'efactura':
      if (sub === 'anaf-token') return [];
      if (sub === 'messages') return [MODULE_KEYS.EFACTURA, MODULE_KEYS.SPV_MESSAGES];
      return [MODULE_KEYS.EFACTURA];
    case 'invoices':
      return sub === 'recurring' ? [MODULE_KEYS.RECURRING_INVOICES] : [];
    case 'menu':
      if (sub !== 'reports') return [];
      return leaf === 'cash-register'
        ? [MODULE_KEYS.REPORTS, MODULE_KEYS.CASH_REGISTER]
        : [MODULE_KEYS.REPORTS];
    default:
      return [];
  }
}

/** Route paths of the same screens, for a link or a push notification target. */
export function modulesForPath(path: string): ModuleKey[] {
  const clean = path.split('?')[0].replace(/^\/+/, '');
  const parts = clean.split('/').filter(Boolean);
  const segments = parts[0] === '(tabs)' ? parts : ['(tabs)', ...parts];
  return modulesForSegments(segments);
}

/**
 * True when every module the path needs is on for a company with this module list.
 * For code outside React (a push notification tap) and for link targets built from data.
 */
export function isPathAvailable(path: string, enabledModules: readonly string[] | null | undefined): boolean {
  return modulesForPath(path).every((key) => isModuleEnabledIn(enabledModules, key));
}
