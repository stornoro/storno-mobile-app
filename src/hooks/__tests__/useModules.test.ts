import { renderHook } from '@testing-library/react-native'

import { useModules, isModuleEnabledIn, MODULE_KEYS, OPT_IN_MODULES } from '../useModules'
import { useCompanyStore } from '../../stores/companyStore'

jest.mock('../../stores/companyStore', () => ({
  useCompanyStore: jest.fn(),
}))

const mockedStore = useCompanyStore as unknown as jest.Mock

function withCompany(enabledModules: string[] | null | undefined) {
  const state = {
    selectedCompanyId: 'c1',
    companies: [{ id: 'c1', enabledModules }],
  }
  mockedStore.mockImplementation((selector: (s: typeof state) => unknown) => selector(state))
}

describe('isModuleEnabledIn', () => {
  it('treats pos as the only opt-in module', () => {
    expect(OPT_IN_MODULES).toEqual(['pos'])
  })

  it('enables every module except pos when the list is null or undefined', () => {
    for (const key of Object.values(MODULE_KEYS)) {
      expect(isModuleEnabledIn(null, key)).toBe(key !== 'pos')
      expect(isModuleEnabledIn(undefined, key)).toBe(key !== 'pos')
    }
  })

  it('enables a module in an array only when it is listed', () => {
    expect(isModuleEnabledIn(['receipts', 'pos'], 'pos')).toBe(true)
    expect(isModuleEnabledIn(['receipts', 'pos'], 'receipts')).toBe(true)
    expect(isModuleEnabledIn(['receipts', 'pos'], 'reports')).toBe(false)
    expect(isModuleEnabledIn(['receipts'], 'pos')).toBe(false)
    expect(isModuleEnabledIn([], 'receipts')).toBe(false)
  })
})

describe('useModules', () => {
  it('keeps pos off and cash_register on for a company with a null list', () => {
    withCompany(null)
    const { result } = renderHook(() => useModules())
    expect(result.current.isModuleEnabled(MODULE_KEYS.POS)).toBe(false)
    expect(result.current.isModuleEnabled(MODULE_KEYS.CASH_REGISTER)).toBe(true)
  })

  it('turns pos on when it is listed, independent of cash_register', () => {
    withCompany(['pos'])
    const { result } = renderHook(() => useModules())
    expect(result.current.isModuleEnabled(MODULE_KEYS.POS)).toBe(true)
    expect(result.current.isModuleEnabled(MODULE_KEYS.CASH_REGISTER)).toBe(false)
  })

  it('keeps pos off when cash_register is listed without it', () => {
    withCompany(['cash_register'])
    const { result } = renderHook(() => useModules())
    expect(result.current.isModuleEnabled(MODULE_KEYS.POS)).toBe(false)
  })
})
