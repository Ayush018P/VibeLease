import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  compareRoutines, formatMinute, routinesSchema, segments,
  type Activity, type RoutineDay, type Routines, type Span,
} from '@vibelease/shared';
import { apiRequest } from '../../lib/api';

const labels = {
  sleep: 'Sleep', work: 'Work at home', quiet: 'Quiet hours', guests: 'Visits',
  guestPolicy: 'Guests',
};
const policies = { ask: 'Ask first', welcome: 'Welcome', none: 'No guests' };
const activities: Activity[] = ['sleep', 'work', 'quiet', 'guests'];
const button = 'rounded-xl border border-border px-3 py-2 text-sm font-medium disabled:opacity-50';
const position = ({ start, end }: Span) => ({
  left: start / 14.4 + '%', width: (end - start) / 14.4 + '%',
});

function Timeline({ name, day, highlights, selected, select }: {
  name: string;
  day: RoutineDay;
  highlights: { activity: keyof RoutineDay; spans: Span[] }[];
  selected?: Activity;
  select: (activity: Activity) => void;
}) {
  const range = selected && day[selected];
  return (
    <section className="min-w-0 space-y-2">
      <div className="flex flex-wrap justify-between gap-2 items-baseline">
        <h3 className="font-serif text-xl break-words">{name}</h3>
        <span className={highlights.some(h => h.activity === 'guestPolicy')
          ? 'text-xs text-terracotta-dark font-medium' : 'text-xs text-muted'}>
          Guests · {day.guestPolicy ? policies[day.guestPolicy] : 'Unspecified'}
        </span>
      </div>
      <div className="ml-24 flex justify-between text-xs text-muted tabular-nums">
        {['00', '06', '12', '18', '24'].map(t => <span key={t}>{t}</span>)}
      </div>
      {activities.map(key => {
        const value = day[key];
        return (
          <button key={key} type="button" disabled={!value} aria-pressed={selected === key}
            aria-label={labels[key] + (value ? ' ' + value.start + ' to ' + value.end : ' unspecified')}
            onClick={() => select(key)}
            className="grid w-full grid-cols-[6rem_1fr] items-center text-left text-xs disabled:text-muted">
            {labels[key]}
            <span className={`relative h-7 rounded-md bg-sand overflow-hidden ${selected === key ? 'ring-1 ring-forest' : ''}`}>
              {value && segments(value).map(s => (
                <span key={s.start} style={position(s)} className="absolute inset-y-1 bg-forest rounded-sm" />
              ))}
              {highlights.filter(h => h.activity === key).flatMap(h => h.spans).map((s, i) => (
                <span key={i} style={position(s)} className="absolute inset-y-0 bg-terracotta-dark" />
              ))}
              {[25, 50, 75].map(left => (
                <span key={left} style={{ left: left + '%' }} className="absolute inset-y-0 border-l border-border" />
              ))}
            </span>
          </button>
        );
      })}
      {selected && <p className="text-xs text-muted tabular-nums" aria-live="polite">
        {labels[selected]} · {range ? range.start + ' – ' + range.end : 'Unspecified'}
      </p>}
    </section>
  );
}

interface Props {
  matchId: string;
  userId: string;
  name: string;
  notes: string;
  canDraft: boolean;
  onDraft: (notes: string) => void;
}

export function DayTogether({ matchId, userId, name, notes, canDraft, onDraft }: Props) {
  const [day, setDay] = useState<'weekday' | 'weekend'>('weekday');
  const [draft, setDraft] = useState<Routines>();
  const [selected, select] = useState<Activity>();
  const path = '/api/matches/' + matchId + '/routines';
  const query = useQuery({
    queryKey: ['routines', userId, matchId],
    queryFn: () => apiRequest<{ mine: Routines; theirs: Routines | null }>(path),
    gcTime: 0, retry: false, refetchInterval: 30000,
  });
  const save = useMutation({
    mutationFn: (value: Routines) => apiRequest(path, {
      method: 'PUT', body: JSON.stringify(value),
    }),
    onSuccess: async () => {
      await query.refetch();
      setDraft(undefined);
    },
  });

  if (query.isError) return <button className={button} onClick={() => void query.refetch()}>
    Routines unavailable · Retry
  </button>;
  if (!query.data) return <p>Loading routines…</p>;

  const { mine, theirs } = query.data;
  const current = draft ?? mine;
  const own = current[day] ?? {};
  const peer = theirs?.[day] ?? {};
  const valid = routinesSchema.safeParse(current).success;
  const conflicts = valid && theirs ? compareRoutines(own, peer) : [];
  const update = (changes: RoutineDay) => {
    save.reset();
    setDraft({ ...current, [day]: { ...own, ...changes } });
  };

  return (
    <div className="no-print space-y-5 text-charcoal">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <h2 className="font-serif text-3xl">A Day Together</h2>
        <div className="flex gap-1 rounded-2xl bg-sand p-1">
          {(['weekday', 'weekend'] as const).map(key => (
            <button key={key} aria-pressed={key === day} onClick={() => setDay(key)}
              className={`rounded-xl px-4 py-2 text-sm capitalize ${key === day ? 'bg-forest text-white' : ''}`}>
              {key}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-6 space-y-5">
        <p className="text-sm text-muted">
          Optional · Use local time. Each day repeats across midnight. Leave unknown times blank.
          Work means working from home. Visits are your preferred guest hours.
        </p>
        <fieldset disabled={save.isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
          {activities.map(key => (
            <div key={day + key} className="min-w-0">
              <div className="flex justify-between text-sm font-medium mb-1">
                {labels[key]}
                {own[key] && <button className="text-xs text-muted" onClick={() => update({ [key]: undefined })}>
                  Clear
                </button>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['start', 'end'] as const).map(side => (
                  <input key={side} type="time" aria-label={labels[key] + ' ' + side}
                    className="w-full min-w-0 rounded-xl border border-border p-2 text-sm"
                    disabled={key === 'guests' && own.guestPolicy === 'none'}
                    value={own[key]?.[side] ?? ''}
                    onChange={e => update({ [key]: {
                      start: '', end: '', ...own[key], [side]: e.target.value,
                    } })} />
                ))}
              </div>
            </div>
          ))}
          <label className="text-sm">Guest preference
            <select className="ml-2 rounded-xl border border-border p-2"
              value={own.guestPolicy ?? ''} onChange={e => {
                const guestPolicy = (e.target.value || undefined) as RoutineDay['guestPolicy'];
                update(guestPolicy === 'none' ? { guestPolicy, guests: undefined } : { guestPolicy });
              }}>
              <option value="">Unspecified</option>
              {Object.entries(policies).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
            </select>
          </label>
        </fieldset>
        <p className="text-sm text-muted">
          {mine.shared ? 'Sharing enabled' : 'Private'} · Both days are saved together for this match only.
          You and {name} can compare when both opt in. Saving privately stops sharing.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={!valid || save.isPending}
            onClick={() => save.mutate({ ...current, shared: false })}>Save privately</button>
          <button className={button + ' bg-forest text-white'} disabled={!valid || save.isPending}
            onClick={() => save.mutate({ ...current, shared: true })}>Save &amp; share with {name}</button>
          {draft && <button className={button} disabled={save.isPending}
            onClick={() => setDraft(undefined)}>Discard edits</button>}
        </div>
        <p role="status" className="text-xs text-terracotta-dark">
          {!valid ? 'Complete or clear each time pair on both days. Start and end must differ.'
            : save.isError ? 'Could not save. Please try again.' : save.isPending ? 'Saving…'
            : draft ? 'Unsaved preview' : save.isSuccess ? 'Saved' : ''}
        </p>
      </div>
      {valid && (
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-6 space-y-6">
          <p className="text-sm text-muted">Select a row to compare exact times. Rust marks potential conflicts.</p>
          <Timeline name="You" day={own} selected={selected} select={select}
            highlights={conflicts.map(c => ({ activity: c.mine, spans: c.spans }))} />
          <Timeline name={name} day={peer} selected={selected} select={select}
            highlights={conflicts.map(c => ({ activity: c.theirs, spans: c.spans }))} />
          {!theirs ? <p>Comparison is private until you both share.</p>
            : !Object.values(own).some(Boolean) || !Object.values(peer).some(Boolean)
              ? <p>Both people need to enter details for this day to compare routines.</p>
              : !conflicts.length && <p>No potential conflicts identified from the details entered.</p>}
          {conflicts.map(c => {
            const times = c.spans.map(s => formatMinute(s.start) + '–' + formatMinute(s.end)).join(', ');
            const duration = c.spans.reduce((sum, s) => sum + s.end - s.start, 0);
            const proposal = (day === 'weekday' ? 'Weekdays' : 'Weekends') +
              (times ? ' ' + times : '') + ' · ' + c.suggestion;
            const next = [notes, proposal].filter(Boolean).join('\n');
            return (
              <article key={c.mine + c.theirs} className="bg-terracotta-soft rounded-xl p-4 space-y-2 text-sm">
                <h3 className="font-medium text-terracotta-dark">
                  You · {labels[c.mine]} / {name} · {labels[c.theirs]}
                  {times && ' · ' + times + ' (' + duration + ' min)'}
                </h3>
                <p>{proposal}</p>
                <button className={button + ' bg-surface'} onClick={() => onDraft(next)}
                  disabled={!canDraft || next.length > 400 || notes.includes(proposal)}>
                  {notes.includes(proposal) ? 'Already in notes' : next.length > 400
                    ? 'Shorten agreement notes first' : 'Add to agreement for review'}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
