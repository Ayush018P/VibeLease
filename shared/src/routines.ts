import { z } from 'zod';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const interval = z.object({ start: clock, end: clock }).strict()
  .refine(({ start, end }) => start !== end, 'Start and end must differ');

const daySchema = z.object({
  sleep: interval.optional(),
  work: interval.optional(),
  quiet: interval.optional(),
  guests: interval.optional(),
  guestPolicy: z.enum(['ask', 'welcome', 'none']).optional(),
}).strict().refine(day => !day.guests || day.guestPolicy !== 'none',
  'Remove visiting hours when choosing no guests');

export const routinesSchema = z.object({
  weekday: daySchema.optional(),
  weekend: daySchema.optional(),
  shared: z.boolean(),
}).strict();

export type Routines = z.infer<typeof routinesSchema>;
export type RoutineDay = z.infer<typeof daySchema>;
export type Activity = Exclude<keyof RoutineDay, 'guestPolicy'>;
type Interval = z.infer<typeof interval>;
export interface Span { start: number; end: number }

function minutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

export function formatMinute(value: number) {
  return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':');
}

// Each day is a repeating pattern on a local clock. Endpoints are exclusive.
export function segments(range: Interval): Span[] {
  const start = minutes(range.start);
  const end = minutes(range.end);
  if (start < end) return [{ start, end }];
  if (start === end) return [];
  return [{ start: 0, end }, { start, end: 1440 }].filter(s => s.start < s.end);
}

export function overlaps(a: Interval, b: Interval): Span[] {
  return segments(a).flatMap(left => segments(b).map(right => ({
    start: Math.max(left.start, right.start),
    end: Math.min(left.end, right.end),
  }))).filter(s => s.start < s.end);
}

export interface RoutineConflict {
  mine: Activity | 'guestPolicy';
  theirs: Activity | 'guestPolicy';
  spans: Span[];
  suggestion: string;
}

export function compareRoutines(mine: RoutineDay, theirs: RoutineDay): RoutineConflict[] {
  const conflicts: RoutineConflict[] = [];
  for (const reverse of [false, true]) {
    const active = reverse ? theirs : mine;
    const resting = reverse ? mine : theirs;
    for (const activity of ['work', 'guests'] as const) {
      for (const rest of ['quiet', 'sleep'] as const) {
        const a = active[activity];
        const b = resting[rest];
        if (!a || !b) continue;
        const spans = overlaps(a, b);
        if (spans.length) conflicts.push({
          mine: reverse ? rest : activity,
          theirs: reverse ? activity : rest,
          spans,
          suggestion: activity === 'work'
            ? 'Use headphones and take calls away from sleeping or quiet spaces.'
            : 'Move visits outside rest hours or meet away from home.',
        });
      }
    }
  }
  if (mine.guestPolicy && theirs.guestPolicy && mine.guestPolicy !== theirs.guestPolicy) {
    conflicts.push({
      mine: 'guestPolicy', theirs: 'guestPolicy', spans: [],
      suggestion: 'Meet guests elsewhere unless both flatmates agree to a visit in advance.',
    });
  }
  return conflicts;
}
