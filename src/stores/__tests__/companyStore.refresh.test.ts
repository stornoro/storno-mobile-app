import { useCompanyStore } from '../companyStore'
import { companyApi } from '../../api/companies'

jest.mock('../../api/companies', () => ({ companyApi: { list: jest.fn() } }))
jest.mock('../../utils/storage', () => ({ storage: { get: jest.fn(), set: jest.fn().mockResolvedValue(undefined) } }))
jest.mock('../../utils/telemetry', () => ({ telemetry: { track: jest.fn() } }))

const list = companyApi.list as unknown as jest.Mock

describe('refreshCompanies', () => {
  beforeEach(() => {
    list.mockReset()
    list.mockResolvedValue({ data: { data: [{ id: 'c1', enabledModules: ['reports'] }] } })
    useCompanyStore.setState({ companies: [], selectedCompanyId: 'c1', isLoading: true, lastFetchedAt: 0 })
  })

  it('fetches when nothing was fetched yet and picks up the module list', async () => {
    await useCompanyStore.getState().refreshCompanies()
    expect(list).toHaveBeenCalledTimes(1)
    expect(useCompanyStore.getState().companies[0].enabledModules).toEqual(['reports'])
  })

  it('skips the fetch inside the throttle window', async () => {
    await useCompanyStore.getState().refreshCompanies()
    await useCompanyStore.getState().refreshCompanies()
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('fetches again once the window has passed', async () => {
    await useCompanyStore.getState().refreshCompanies()
    useCompanyStore.setState({ lastFetchedAt: Date.now() - 31_000 })
    await useCompanyStore.getState().refreshCompanies()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('fetchCompanies always goes to the network', async () => {
    await useCompanyStore.getState().fetchCompanies()
    await useCompanyStore.getState().fetchCompanies()
    expect(list).toHaveBeenCalledTimes(2)
  })
})
