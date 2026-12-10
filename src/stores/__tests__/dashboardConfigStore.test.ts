jest.mock('../../stores/companyStore', () => ({ useCompanyStore: jest.fn() }))
jest.mock('../../api/dashboardConfig', () => ({ dashboardConfigApi: {} }))

import {
  DEFAULT_WIDGET_CONFIG,
  isWidgetAvailable,
  selectActiveWidgets,
  selectHiddenWidgets,
  selectVisiblePinned,
} from '../dashboardConfigStore'
import { isModuleEnabledIn } from '../../hooks/useModules'

const all = DEFAULT_WIDGET_CONFIG.map((w) => ({ ...w, visible: true }))
const enabledWith = (modules: string[] | null) => (key: string) => isModuleEnabledIn(modules, key)

describe('dashboard widgets and modules', () => {
  it('ties the cash balance widget to cash_register and the sync status to efactura', () => {
    expect(isWidgetAvailable('cash-balance-card', enabledWith(['efactura']))).toBe(false)
    expect(isWidgetAvailable('cash-balance-card', enabledWith(['cash_register']))).toBe(true)
    expect(isWidgetAvailable('sync-status', enabledWith(['cash_register']))).toBe(false)
    expect(isWidgetAvailable('sales-card', enabledWith([]))).toBe(true)
  })

  it('drops the widget of a disabled module from the active list', () => {
    const off = selectActiveWidgets(all, enabledWith(['efactura'])).map((w) => w.id)
    expect(off).not.toContain('cash-balance-card')
    const on = selectActiveWidgets(all, enabledWith(['cash_register'])).map((w) => w.id)
    expect(on).toContain('cash-balance-card')
  })

  it('does not offer the widget in the catalog while the module is off', () => {
    const hidden = DEFAULT_WIDGET_CONFIG.map((w) => ({ ...w, visible: false }))
    expect(selectHiddenWidgets(hidden, enabledWith(null)).map((w) => w.id)).toContain('cash-balance-card')
    expect(selectHiddenWidgets(hidden, enabledWith(['reports'])).map((w) => w.id)).not.toContain('cash-balance-card')
  })

  it('hides the pinned sync status without the efactura module', () => {
    expect(selectVisiblePinned(all, enabledWith(null)).map((w) => w.id)).toEqual(['sync-status'])
    expect(selectVisiblePinned(all, enabledWith(['reports']))).toEqual([])
  })

  it('keeps the saved layout untouched, so the widget returns with the module', () => {
    const before = JSON.stringify(all)
    selectActiveWidgets(all, enabledWith([]))
    expect(JSON.stringify(all)).toBe(before)
    expect(selectActiveWidgets(all, enabledWith(null)).map((w) => w.id)).toContain('cash-balance-card')
  })

  it('shows every widget when no module check is given', () => {
    expect(selectActiveWidgets(all).map((w) => w.id)).toContain('cash-balance-card')
  })
})
