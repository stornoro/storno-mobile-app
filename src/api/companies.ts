import client from './client';
import type { Company } from '../types';

export const companyApi = {
  list: () =>
    client.get<{ data: Company[] }>('/v1/companies'),

  listDeleted: () =>
    client.get<{ data: Company[] }>('/v1/companies/deleted'),

  detail: (uuid: string) =>
    client.get<Company>(`/v1/companies/${uuid}`),

  create: (cif: number) =>
    client.post<Company>('/v1/companies', { cif }),

  /** An individual person (persoană fizică): CNP, name and address typed by hand, nothing fetched from ANAF. */
  createIndividual: (data: { cnp: string; name: string; address?: string; city: string; state: string }) =>
    client.post<Company>('/v1/companies', { type: 'individual', ...data }),

  update: (uuid: string, data: Partial<Omit<Company, 'overdueReminderSteps'>> & {
    overdueRemindersEnabled?: boolean;
    /** null resets to the default steps */
    overdueReminderSteps?: Array<{ days: number; subject: string | null; body: string | null }> | null;
  }) =>
    client.patch<Company>(`/v1/companies/${uuid}`, data),

  /**
   * Overdue invoices that passed a reminder step before the daily run could send it.
   * dryRun counts them; without it each client gets one email listing their backlog.
   */
  overdueReminderBacklog: (uuid: string, dryRun: boolean) =>
    client.post<{ clients: number; invoices: number; sent: number; failed: number }>(
      `/v1/companies/${uuid}/overdue-reminders/backlog`,
      { dryRun },
    ),

  delete: (uuid: string) =>
    client.delete(`/v1/companies/${uuid}`),

  reset: (uuid: string) =>
    client.post(`/v1/companies/${uuid}/reset`),

  restore: (uuid: string) =>
    client.post(`/v1/companies/${uuid}/restore`),

  toggleSync: (uuid: string) =>
    client.post(`/v1/companies/${uuid}/toggle-sync`),

  refreshAnaf: (uuid: string) =>
    client.post<Company>(`/v1/companies/${uuid}/refresh-anaf`),
};
