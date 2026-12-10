import { modulesForSegments, modulesForPath, isPathAvailable } from '../moduleRoutes'

describe('modulesForSegments', () => {
  it('maps each module screen to its module', () => {
    expect(modulesForSegments(['(tabs)', 'receipts', '[uuid]'])).toEqual(['receipts'])
    expect(modulesForSegments(['(tabs)', 'delivery-notes'])).toEqual(['delivery_notes'])
    expect(modulesForSegments(['(tabs)', 'proforma-invoices', 'new'])).toEqual(['proforma_invoices'])
    expect(modulesForSegments(['(tabs)', 'invoices', 'recurring', '[uuid]'])).toEqual(['recurring_invoices'])
    expect(modulesForSegments(['(tabs)', 'spv', '[uuid]'])).toEqual(['spv_messages'])
    expect(modulesForSegments(['(tabs)', 'efactura'])).toEqual(['efactura'])
  })

  it('needs spv_messages on top of efactura for the messages screen', () => {
    expect(modulesForSegments(['(tabs)', 'efactura', 'messages'])).toEqual(['efactura', 'spv_messages'])
  })

  it('keeps the ANAF token screen reachable without the efactura module', () => {
    expect(modulesForSegments(['(tabs)', 'efactura', 'anaf-token'])).toEqual([])
  })

  it('needs reports for the report screens and cash_register for the cash report', () => {
    expect(modulesForSegments(['(tabs)', 'menu', 'reports', 'vat'])).toEqual(['reports'])
    expect(modulesForSegments(['(tabs)', 'menu', 'reports', 'cash-register'])).toEqual(['reports', 'cash_register'])
  })

  it('needs receipts for the POS because a sale is a receipt', () => {
    expect(modulesForSegments(['(tabs)', 'pos'])).toEqual(['pos', 'receipts'])
  })

  it('leaves the rest of the app alone', () => {
    expect(modulesForSegments(['(tabs)'])).toEqual([])
    expect(modulesForSegments(['(tabs)', 'invoices', '[uuid]'])).toEqual([])
    expect(modulesForSegments(['(tabs)', 'menu', 'clients', '[uuid]'])).toEqual([])
    expect(modulesForSegments(['(auth)', 'login'])).toEqual([])
  })
})

describe('modulesForPath / isPathAvailable', () => {
  it('reads paths with or without the (tabs) prefix and a query string', () => {
    expect(modulesForPath('/spv/abc')).toEqual(['spv_messages'])
    expect(modulesForPath('/(tabs)/receipts/abc?x=1')).toEqual(['receipts'])
    expect(modulesForPath('/invoices/abc')).toEqual([])
  })

  it('is false when any needed module is off', () => {
    expect(isPathAvailable('/spv', null)).toBe(true)
    expect(isPathAvailable('/spv', ['receipts'])).toBe(false)
    expect(isPathAvailable('/menu/reports/cash-register', ['reports'])).toBe(false)
    expect(isPathAvailable('/menu/reports/cash-register', ['reports', 'cash_register'])).toBe(true)
  })
})
