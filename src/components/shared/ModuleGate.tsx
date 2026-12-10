import React from 'react';
import { Redirect, useSegments } from 'expo-router';
import { useCompanyStore } from '../../stores/companyStore';
import { isModuleEnabledIn, type ModuleKey } from '../../hooks/useModules';
import { modulesForSegments } from '../../utils/moduleRoutes';

interface Props {
  /** Modules that must all be on. Default: what the current route needs (see moduleRoutes). */
  modules?: readonly ModuleKey[];
  /**
   * The tab folder the layout lives in. Tab layouts stay mounted in the background while
   * another tab is focused, and the segments describe the focused route, so a layout
   * only checks the route when it is its own.
   */
  tab?: string;
  /** Where to go when a module is off. */
  redirectTo?: string;
  children: React.ReactNode;
}

/**
 * Wraps a stack layout. When a module the route belongs to is off for the active
 * company it redirects to the tab root, so a deep link, a push notification or a stale
 * history entry cannot open the screen.
 *
 * It never redirects before the active company is known: on a cold start the company
 * list is still loading and every module would look off. While that load runs nothing
 * renders, so the screen does not fire requests it may be bounced from.
 */
export function ModuleGate({ modules, tab, redirectTo = '/(tabs)', children }: Props) {
  const segments = useSegments() as string[];
  const company = useCompanyStore((s) => s.companies.find((c) => c.id === s.selectedCompanyId));
  const isLoading = useCompanyStore((s) => s.isLoading);

  const required = modules ?? (tab && segments[1] !== tab ? [] : modulesForSegments(segments));
  if (required.length === 0) return <>{children}</>;

  if (!company) {
    // Loaded and still no company (no access, or none created): nothing to gate on.
    return isLoading ? null : <>{children}</>;
  }

  if (!required.every((key) => isModuleEnabledIn(company.enabledModules, key))) {
    return <Redirect href={redirectTo as any} />;
  }
  return <>{children}</>;
}
