import { describe, expect, it } from 'vitest';
import { compareRoutines, overlaps, routinesSchema } from '../src/routines.js';

const sleep = { start: '22:45', end: '06:15' };

describe('A Day Together', () => {
  it('preserves both sides of midnight down to the minute', () => {
    const work = { start: '23:52', end: '07:00' };
    const spans = [{ start: 0, end: 375 }, { start: 1432, end: 1440 }];
    expect(overlaps(work, sleep)).toEqual(spans);
    expect(overlaps(sleep, work)).toEqual(spans);
    expect(overlaps(sleep, { start: '22:44', end: '00:00' }))
      .toEqual([{ start: 1365, end: 1440 }]);
    expect(overlaps(sleep, { start: '06:15', end: '22:45' })).toEqual([]);
  });

  it('only flags supplied activities and keeps the correct side highlighted', () => {
    const guests = { start: '06:14', end: '09:00' };
    expect(compareRoutines({}, { sleep })).toEqual([]);
    expect(compareRoutines({ sleep }, { sleep })).toEqual([]);
    expect(compareRoutines({ sleep }, { guests })).toMatchObject([
      { mine: 'sleep', theirs: 'guests', spans: [{ start: 374, end: 375 }] },
    ]);
    expect(compareRoutines({ work: guests }, { quiet: sleep })).toMatchObject([
      { mine: 'work', theirs: 'quiet' },
    ]);
    expect(compareRoutines({ guestPolicy: 'none' }, { guestPolicy: 'welcome' }))
      .toMatchObject([{ mine: 'guestPolicy', spans: [] }]);
  });

  it('requires explicit consent state and complete, unambiguous times', () => {
    expect(routinesSchema.safeParse({}).success).toBe(false);
    expect(routinesSchema.safeParse({ shared: false }).success).toBe(true);
    for (const end of [undefined, '22:45', '24:00', '12:60']) {
      expect(routinesSchema.safeParse({
        shared: true, weekend: { sleep: { ...sleep, end } },
      }).success).toBe(false);
    }
  });
});
