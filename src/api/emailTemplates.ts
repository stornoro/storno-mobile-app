import client from './client';
import type { EmailTemplate } from '../types';

export const emailTemplateApi = {
  list: () =>
    client.get<{ data: EmailTemplate[]; availableVariables: string[] }>('/v1/email-templates'),

  create: (data: { name: string; subject: string; body: string; isDefault?: boolean }) =>
    client.post<EmailTemplate>('/v1/email-templates', data),

  update: (uuid: string, data: Partial<EmailTemplate>) =>
    client.patch<EmailTemplate>(`/v1/email-templates/${uuid}`, data),

  delete: (uuid: string) =>
    client.delete(`/v1/email-templates/${uuid}`),
};
