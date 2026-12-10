import type { Company } from '../types';

export function normalizeSearch(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Companies whose name contains the query (diacritics ignored) or whose CUI contains its digits. */
export function filterCompanies(companies: Company[], query: string): Company[] {
  const q = normalizeSearch(query.trim());
  if (!q) return companies;
  const digits = q.replace(/^ro\s*/, '').replace(/\s/g, '');
  return companies.filter(
    (c) => normalizeSearch(c.name).includes(q) || (digits !== '' && String(c.cif).includes(digits)),
  );
}
