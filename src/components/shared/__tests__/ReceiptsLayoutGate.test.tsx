import React from 'react'
import { render } from '@testing-library/react-native'

import ReceiptsLayout from '../../../../app/(tabs)/receipts/_layout'
import { useCompanyStore } from '../../../stores/companyStore'

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Text } = require('react-native')
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const React = require('react')
  const Stack = ({ children }: { children?: React.ReactNode }) => React.createElement(Text, { testID: 'stack' }, 'stack')
  Stack.Screen = () => null
  return {
    Stack,
    useSegments: () => ['(tabs)', 'receipts', '[uuid]'],
    Redirect: ({ href }: { href: string }) => React.createElement(Text, { testID: 'redirect' }, href),
  }
})
jest.mock('../../../hooks/useStackScreenOptions', () => ({ useStackScreenOptions: () => ({}) }))
jest.mock('../../../hooks/useTheme', () => ({ useTheme: () => ({ colors: {}, isDark: false }) }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))
jest.mock('../../../stores/companyStore', () => ({ useCompanyStore: jest.fn() }))

const mockedStore = useCompanyStore as unknown as jest.Mock

function setModules(enabledModules: string[] | null) {
  const state = { isLoading: false, selectedCompanyId: 'c1', companies: [{ id: 'c1', enabledModules }] }
  mockedStore.mockImplementation((selector: (s: typeof state) => unknown) => selector(state))
}

describe('receipts stack', () => {
  it('opens for a company with the receipts module', () => {
    setModules(['receipts'])
    const { queryByTestId } = render(<ReceiptsLayout />)
    expect(queryByTestId('stack')).toBeTruthy()
    expect(queryByTestId('redirect')).toBeNull()
  })

  it('bounces a deep link to the tab root when receipts is off', () => {
    setModules(['reports', 'cash_register'])
    const { queryByTestId, getByTestId } = render(<ReceiptsLayout />)
    expect(queryByTestId('stack')).toBeNull()
    expect(getByTestId('redirect').props.children).toBe('/(tabs)')
  })
})
