import { compactDay, nextNumber, dayPrefix } from './numbering.js';

describe('Internal number SITE-YYYYMMDD-NNNN', () => {
  it('the first mail of the day gets 0001', () => {
    expect(nextNumber('TUN-20261213-', null)).toBe('TUN-20261213-0001');
  });

  it('the next ones are incremented', () => {
    expect(nextNumber('TUN-20261213-', 'TUN-20261213-0009')).toBe('TUN-20261213-0010');
  });

  it('the day follows Tunis time: 23:30 UTC on the 13th = already the 14th in Tunis', () => {
    expect(compactDay(new Date('2026-12-13T23:30:00Z'))).toBe('20261214');
    expect(dayPrefix('CHA', new Date('2026-12-13T10:00:00Z'))).toBe('CHA-20261213-');
  });
});
