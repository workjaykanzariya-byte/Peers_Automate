import { isWithinWorkingHours, defaultSchedule } from './working-hours.service';

describe('isWithinWorkingHours', () => {
  const cfg = { timezone: 'Asia/Kolkata', schedule: defaultSchedule(), holidays: ['2026-11-25'] };

  it('is open on a weekday inside hours (Tue 11:00 IST)', () => {
    expect(isWithinWorkingHours(cfg, new Date('2026-11-24T05:30:00Z'))).toBe(true);
  });
  it('is closed after hours (Tue 19:00 IST)', () => {
    expect(isWithinWorkingHours(cfg, new Date('2026-11-24T13:30:00Z'))).toBe(false);
  });
  it('is closed on a listed holiday', () => {
    expect(isWithinWorkingHours(cfg, new Date('2026-11-25T05:30:00Z'))).toBe(false);
  });
  it('is closed on a disabled day (Saturday)', () => {
    expect(isWithinWorkingHours(cfg, new Date('2026-11-28T05:30:00Z'))).toBe(false);
  });
  it('uses the configured timezone, not the server clock', () => {
    // 05:30Z is 11:00 in Kolkata but 00:30 in New York -> closed there
    expect(isWithinWorkingHours({ ...cfg, timezone: 'America/New_York', holidays: [] }, new Date('2026-11-24T05:30:00Z'))).toBe(false);
  });
});
