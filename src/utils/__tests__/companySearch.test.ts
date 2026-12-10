import { filterCompanies, normalizeSearch } from '../companySearch';
import type { Company } from '../../types';

const company = (id: string, name: string, cif: number) => ({ id, name, cif }) as Company;

const companies = [
  company('a', 'Atelier Țărmul SRL', 90000370),
  company('b', 'Birou Șapte SRL', 90001517),
  company('c', 'Casa Verde SRL', 12345678),
];

describe('company picker search', () => {
  it('ignores diacritics and case', () => {
    expect(normalizeSearch('ȚĂRMUL')).toBe('tarmul');
    expect(filterCompanies(companies, 'tarmul').map((c) => c.id)).toEqual(['a']);
    expect(filterCompanies(companies, 'sapte').map((c) => c.id)).toEqual(['b']);
  });

  it('matches the tax ID, with or without the RO prefix', () => {
    expect(filterCompanies(companies, '1234').map((c) => c.id)).toEqual(['c']);
    expect(filterCompanies(companies, 'RO 90000370').map((c) => c.id)).toEqual(['a']);
  });

  it('returns everything for an empty query and nothing for a miss', () => {
    expect(filterCompanies(companies, '  ')).toHaveLength(3);
    expect(filterCompanies(companies, 'zzz')).toHaveLength(0);
  });
});
