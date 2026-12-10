export interface OverdueReminderStep {
  days: number;
  subject: string | null;
  body: string | null;
}

export const MAX_REMINDER_STEPS = 5;
export const MIN_REMINDER_DAYS = 1;
export const MAX_REMINDER_DAYS = 365;
export const MAX_SUBJECT_LENGTH = 200;
export const MAX_BODY_LENGTH = 5000;

export type ReminderStepsError =
  | 'count'
  | 'daysInvalid'
  | 'daysDuplicate'
  | 'subjectInvalid'
  | 'bodyTooLong';

/** Parses a typed value into whole days, or null when it is not a whole number in 1..365. */
export function parseReminderDays(value: string | number): number | null {
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= MIN_REMINDER_DAYS && n <= MAX_REMINDER_DAYS ? n : null;
}

/** Same rules as the API: 1 to 5 steps, whole days 1..365, unique, subject one line up to 200, body up to 5000. */
export function validateReminderSteps(
  steps: Array<{ days: string | number; subject?: string | null; body?: string | null }>,
): ReminderStepsError | null {
  if (steps.length < 1 || steps.length > MAX_REMINDER_STEPS) return 'count';
  const seen = new Set<number>();
  for (const step of steps) {
    const days = parseReminderDays(step.days);
    if (days === null) return 'daysInvalid';
    if (seen.has(days)) return 'daysDuplicate';
    seen.add(days);
    const subject = step.subject ?? '';
    if (subject.length > MAX_SUBJECT_LENGTH || /[\r\n]/.test(subject)) return 'subjectInvalid';
    if ((step.body ?? '').length > MAX_BODY_LENGTH) return 'bodyTooLong';
  }
  return null;
}
