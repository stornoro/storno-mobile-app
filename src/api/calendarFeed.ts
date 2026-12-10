import client from './client';
import type { CalendarFeed } from '../types';

/** The member's calendar subscription (iCalendar link with expiries and fiscal deadlines). */
export const calendarFeedApi = {
  get: () => client.get<CalendarFeed>('/v1/calendar-feed'),
  /** Turns it on; `regenerate` issues a new link and invalidates the old one. */
  enable: (regenerate = false) => client.post<CalendarFeed>('/v1/calendar-feed', regenerate ? { regenerate: true } : {}),
  update: (data: { includeExpiries?: boolean; includeFiscal?: boolean }) => client.patch<CalendarFeed>('/v1/calendar-feed', data),
  disable: () => client.delete<{ enabled: false }>('/v1/calendar-feed'),
};
