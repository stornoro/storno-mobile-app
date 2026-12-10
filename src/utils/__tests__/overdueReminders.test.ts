import { parseReminderDays, validateReminderSteps } from '../overdueReminders';

describe('parseReminderDays', () => {
  it('accepts whole numbers from 1 to 365', () => {
    expect(parseReminderDays('1')).toBe(1);
    expect(parseReminderDays(' 365 ')).toBe(365);
    expect(parseReminderDays(7)).toBe(7);
  });
  it('rejects zero, out of range, decimals and text', () => {
    for (const v of ['0', '366', '2.5', '-3', '', 'abc', '1e2']) {
      expect(parseReminderDays(v)).toBeNull();
    }
  });
});

describe('validateReminderSteps', () => {
  const ok = [{ days: '3' }, { days: 7, subject: 'Hello', body: null }];

  it('accepts valid steps', () => {
    expect(validateReminderSteps(ok)).toBeNull();
  });
  it('requires 1 to 5 steps', () => {
    expect(validateReminderSteps([])).toBe('count');
    expect(validateReminderSteps([1, 2, 3, 4, 5, 6].map((d) => ({ days: d })))).toBe('count');
    expect(validateReminderSteps([1, 2, 3, 4, 5].map((d) => ({ days: d })))).toBeNull();
  });
  it('rejects invalid and duplicate days', () => {
    expect(validateReminderSteps([{ days: '' }])).toBe('daysInvalid');
    expect(validateReminderSteps([{ days: '3' }, { days: 3 }])).toBe('daysDuplicate');
  });
  it('checks subject and body limits', () => {
    expect(validateReminderSteps([{ days: 3, subject: 'a\nb' }])).toBe('subjectInvalid');
    expect(validateReminderSteps([{ days: 3, subject: 'a'.repeat(201) }])).toBe('subjectInvalid');
    expect(validateReminderSteps([{ days: 3, subject: 'a'.repeat(200) }])).toBeNull();
    expect(validateReminderSteps([{ days: 3, body: 'a'.repeat(5001) }])).toBe('bodyTooLong');
  });
});
