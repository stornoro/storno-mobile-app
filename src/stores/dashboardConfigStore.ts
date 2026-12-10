import { create } from 'zustand';
import { dashboardConfigApi, type WidgetConfigItem, type CatalogWidget } from '../api/dashboardConfig';
import { MODULE_KEYS } from '../hooks/useModules';

// Widget IDs that are pinned at the top of the dashboard. They render
// outside the draggable area and stay above all other widgets when
// visible. Visibility is still customizable (user can hide them and
// re-add them from the catalog), but their position is fixed.
export const PINNED_WIDGETS = new Set<string>(['sync-status']);

// Widgets that only make sense while a module is on. A widget of a disabled module is not
// rendered and not offered in the catalog, but it stays in the saved layout, so it comes
// back in its slot when the module is turned on again.
export const WIDGET_MODULES: Record<string, string> = {
  'cash-balance-card': MODULE_KEYS.CASH_REGISTER,
  'sync-status': MODULE_KEYS.EFACTURA,
};

export function isWidgetAvailable(id: string, isModuleEnabled: (key: string) => boolean): boolean {
  const key = WIDGET_MODULES[id];
  return key === undefined || isModuleEnabled(key);
}

// Default widget order. The 3 new widgets (top-clients-revenue,
// top-products-revenue, top-outstanding-clients) are hidden by default
// so existing users see no visible change. `sync-status` is in the
// list so toggling visibility through the catalog works the same way
// as for other widgets, but its position is ignored at render time —
// it's always pinned above the customizable area.
export const DEFAULT_WIDGET_CONFIG: WidgetConfigItem[] = [
  { id: 'sync-status', position: 0, visible: true },
  { id: 'sales-card', position: 1, visible: true },
  { id: 'expenses-card', position: 2, visible: true },
  { id: 'client-balance-card', position: 3, visible: true },
  { id: 'unpaid-card', position: 4, visible: true },
  { id: 'due-today-card', position: 5, visible: true },
  { id: 'status-breakdown-chart', position: 6, visible: true },
  { id: 'monthly-charts', position: 7, visible: true },
  { id: 'recent-invoices-table', position: 8, visible: true },
  { id: 'activity-card', position: 9, visible: false },
  { id: 'cash-balance-card', position: 10, visible: false },
  { id: 'amounts-to-pay-card', position: 11, visible: false },
  { id: 'top-clients-revenue', position: 12, visible: false },
  { id: 'top-products-revenue', position: 13, visible: false },
  { id: 'top-outstanding-clients', position: 14, visible: false },
];

interface DashboardConfigState {
  widgets: WidgetConfigItem[];
  catalog: CatalogWidget[];
  editMode: boolean;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;

  loadConfig: () => Promise<void>;
  saveConfig: () => Promise<void>;
  toggleWidget: (id: string) => void;
  reorderWidgets: (newOrder: WidgetConfigItem[]) => void;
  setEditMode: (value: boolean) => void;
}

// Derived helpers — call from components inside `useMemo`. Don't expose them
// as Zustand selectors: they return a new array reference each call, which
// makes any `useStore(s => s.activeWidgets())` consumer re-render forever.
// `activeWidgets` excludes PINNED widgets (they render outside the draggable
// area), but `hiddenWidgets` includes them so they still appear in the
// catalog modal and can be re-added.
type ModuleCheck = (key: string) => boolean;
const allModules: ModuleCheck = () => true;

export function selectActiveWidgets(widgets: WidgetConfigItem[], isModuleEnabled: ModuleCheck = allModules): WidgetConfigItem[] {
  return widgets
    .filter((w) => w.visible && !PINNED_WIDGETS.has(w.id) && isWidgetAvailable(w.id, isModuleEnabled))
    .sort((a, b) => a.position - b.position);
}

export function selectHiddenWidgets(widgets: WidgetConfigItem[], isModuleEnabled: ModuleCheck = allModules): WidgetConfigItem[] {
  return widgets
    .filter((w) => !w.visible && isWidgetAvailable(w.id, isModuleEnabled))
    .sort((a, b) => a.position - b.position);
}

export function selectVisiblePinned(widgets: WidgetConfigItem[], isModuleEnabled: ModuleCheck = allModules): WidgetConfigItem[] {
  return widgets.filter((w) => w.visible && PINNED_WIDGETS.has(w.id) && isWidgetAvailable(w.id, isModuleEnabled));
}

export const useDashboardConfigStore = create<DashboardConfigState>((set, get) => ({
  widgets: DEFAULT_WIDGET_CONFIG,
  catalog: [],
  editMode: false,
  isLoading: false,
  isSaving: false,
  error: null,

  loadConfig: async () => {
    set({ isLoading: true, error: null });
    try {
      const [configRes, catalogRes] = await Promise.all([
        dashboardConfigApi.getConfig(),
        dashboardConfigApi.getCatalog(),
      ]);

      const serverWidgets = configRes.data.widgets;
      // Merge: server config is source of truth; any widget not yet in server
      // config (e.g. new catalog items) gets appended at the end, hidden.
      const merged = mergeWithDefaults(serverWidgets);

      set({
        widgets: merged,
        catalog: catalogRes.data.widgets,
        isLoading: false,
      });
    } catch {
      // On error keep defaults so the dashboard still works offline
      set({ isLoading: false });
    }
  },

  saveConfig: async () => {
    const { widgets } = get();
    set({ isSaving: true, error: null });
    try {
      await dashboardConfigApi.saveConfig(widgets);
      set({ isSaving: false, editMode: false });
    } catch {
      set({ isSaving: false, error: 'save_failed' });
    }
  },

  toggleWidget: (id: string) => {
    set((state) => ({
      widgets: state.widgets.map((w) =>
        w.id === id ? { ...w, visible: !w.visible } : w,
      ),
    }));
  },

  reorderWidgets: (newOrder: WidgetConfigItem[]) => {
    set({ widgets: newOrder.map((w, i) => ({ ...w, position: i })) });
  },

  setEditMode: (value: boolean) => {
    set({ editMode: value });
  },
}));

/**
 * Merge server widget config with the local defaults.
 * Server order/visibility takes precedence; widgets missing from the server
 * response are appended at the end using their default visibility.
 */
function mergeWithDefaults(serverWidgets: WidgetConfigItem[]): WidgetConfigItem[] {
  if (!serverWidgets || serverWidgets.length === 0) {
    return DEFAULT_WIDGET_CONFIG;
  }

  const serverMap = new Map(serverWidgets.map((w) => [w.id, w]));
  const result: WidgetConfigItem[] = [...serverWidgets];

  // Append any default widgets not present in the server response
  for (const def of DEFAULT_WIDGET_CONFIG) {
    if (!serverMap.has(def.id)) {
      result.push({ ...def, position: result.length });
    }
  }

  return result.map((w, i) => ({ ...w, position: i }));
}
