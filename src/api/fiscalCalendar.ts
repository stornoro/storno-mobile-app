import client from './client';
import type { FiscalCalendarResponse } from '../types';

export const fiscalCalendarApi = {
  /** Deadlines of the selected company for the next `days` days (default 60, max 366) plus last month's unfiled ones. */
  upcoming: (params?: { days?: number; from?: string }) =>
    client.get<FiscalCalendarResponse>('/v1/fiscal-calendar', { params }),
};
