import React from 'react'
import { Text } from 'react-native'
import { render } from '@testing-library/react-native'

import { ModuleGate } from '../ModuleGate'
import { useCompanyStore } from '../../../stores/companyStore'

let mockSegments: string[] = ['(tabs)', 'receipts', 'index']

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Text } = require('react-native')
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const React = require('react')
  return {
    useSegments: () => mockSegments,
    Redirect: ({ href }: { href: string }) => React.createElement(Text, { testID: 'redirect' }, href),
  }
})

jest.mock('../../../stores/companyStore', () => ({
  useCompanyStore: jest.fn(),
}))

const mockedStore = useCompanyStore as unknown as jest.Mock

function setStore(opts: { isLoading: boolean; modules?: string[] | null; hasCompany?: boolean }) {
  const state = {
    isLoading: opts.isLoading,
    selectedCompanyId: 'c1',
    companies: opts.hasCompany === false ? [] : [{ id: 'c1', enabledModules: opts.modules }],
  }
  mockedStore.mockImplementation((selector: (s: typeof state) => unknown) => selector(state))
}

function renderGate(props: Partial<React.ComponentProps<typeof ModuleGate>> = {}) {
  return render(
    <ModuleGate {...props}>
      <Text testID="content">content</Text>
    </ModuleGate>,
  )
}

describe('ModuleGate', () => {
  beforeEach(() => {
    mockSegments = ['(tabs)', 'receipts', 'index']
  })

  it('renders the screen while its module is on', () => {
    setStore({ isLoading: false, modules: ['receipts'] })
    const { queryByTestId } = renderGate({ tab: 'receipts' })
    expect(queryByTestId('content')).toBeTruthy()
    expect(queryByTestId('redirect')).toBeNull()
  })

  it('renders the screen for a company with no module list', () => {
    setStore({ isLoading: false, modules: null })
    expect(renderGate({ tab: 'receipts' }).queryByTestId('content')).toBeTruthy()
  })

  it('redirects to the tab root when the module is off', () => {
    setStore({ isLoading: false, modules: ['reports'] })
    const { getByTestId, queryByTestId } = renderGate({ tab: 'receipts' })
    expect(getByTestId('redirect').props.children).toBe('/(tabs)')
    expect(queryByTestId('content')).toBeNull()
  })

  it('neither redirects nor renders before the company is known', () => {
    setStore({ isLoading: true, hasCompany: false })
    const { queryByTestId } = renderGate({ tab: 'receipts' })
    expect(queryByTestId('redirect')).toBeNull()
    expect(queryByTestId('content')).toBeNull()
  })

  it('renders the screen when loading ended and the user has no company', () => {
    setStore({ isLoading: false, hasCompany: false })
    expect(renderGate({ tab: 'receipts' }).queryByTestId('content')).toBeTruthy()
  })

  it('needs every module of an explicit list', () => {
    setStore({ isLoading: false, modules: ['reports'] })
    expect(renderGate({ modules: ['reports', 'cash_register'] }).queryByTestId('redirect')).toBeTruthy()
    setStore({ isLoading: false, modules: ['reports', 'cash_register'] })
    expect(renderGate({ modules: ['reports', 'cash_register'] }).queryByTestId('content')).toBeTruthy()
  })

  it('ignores a route that is not in its own tab', () => {
    // The receipts layout stays mounted while the spv screen is focused.
    mockSegments = ['(tabs)', 'spv', 'index']
    setStore({ isLoading: false, modules: ['receipts'] })
    expect(renderGate({ tab: 'receipts' }).queryByTestId('content')).toBeTruthy()
    expect(renderGate({ tab: 'spv' }).queryByTestId('redirect')).toBeTruthy()
  })

  it('gates the reports routes of the menu stack and not the other menu screens', () => {
    setStore({ isLoading: false, modules: ['cash_register'] })
    mockSegments = ['(tabs)', 'menu', 'reports', 'cash-register']
    expect(renderGate({ tab: 'menu' }).queryByTestId('redirect')).toBeTruthy()
    mockSegments = ['(tabs)', 'menu', 'clients', '[uuid]']
    expect(renderGate({ tab: 'menu' }).queryByTestId('content')).toBeTruthy()
  })
})
