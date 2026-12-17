import { dueDate, calendarDays } from './calendar.js';

describe('Calendar days in Tunis (RG-3)', () => {
  it('the same day: D+0', () => {
    expect(calendarDays(new Date('2026-12-14T08:00:00Z'), new Date('2026-12-14T20:00:00Z'))).toBe(
      0,
    );
  });

  it('received at 23:30 (Tunis), next day at 08:00: D+1', () => {
    // 23:30 in Tunis = 22:30 UTC (Tunis is UTC+1).
    expect(calendarDays(new Date('2026-12-13T22:30:00Z'), new Date('2026-12-14T07:00:00Z'))).toBe(
      1,
    );
  });

  it('counts calendar days, not 24-hour periods', () => {
    expect(calendarDays(new Date('2026-12-01T18:00:00Z'), new Date('2026-12-04T05:00:00Z'))).toBe(
      3,
    );
  });

  it('moves correctly from one month and one year to the next', () => {
    expect(calendarDays(new Date('2026-12-25T10:00:00Z'), new Date('2027-01-09T10:00:00Z'))).toBe(
      15,
    );
  });

  it('due date: reception + N days', () => {
    expect(dueDate(new Date('2026-12-14T10:00:00Z'), 3)).toBe('2026-12-17');
    expect(dueDate(new Date('2026-12-30T10:00:00Z'), 7)).toBe('2027-01-06');
  });
});
