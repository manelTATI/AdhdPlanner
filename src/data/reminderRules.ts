// Your own reminders (medicine, chores, anything) and deadline reminders: what is due, and when the phone should ring.
// The app only repeats the times you typed; it never suggests a time or a dose.
// Pure functions with no app imports (tested in scripts/test-reminders.ts).
import type { Entry } from './calendar';
import type { Goal } from './goals';
import { addDays, isTime, span, toMin, weekday } from './planRules';
import { isMedication } from './private';

export type ReminderKind = 'medicine' | 'chore' | 'other';
export type Reminder = {
  id: string;
  kind: ReminderKind;
  title: string;
  /** 'HH:MM', in order. */
  times: string[];
  /** 0 = Sunday. Empty = every day. */
  days: number[];
  /** Times before this moment never count as missed (set when the times change). */
  since: number;
};
/** One reminder at one time of one day. `key` marks it as done. */
export type Slot = { key: string; reminder: Reminder; date: string; time: string; at: number };
export type ReminderData = { reminders: Reminder[]; ticks: Record<string, string>; laters: Record<string, number> };
export type Ring = { at: number; title: string; body: string };

export const REMINDER_KINDS: Record<ReminderKind, { label: string; emoji: string }> = {
  medicine: { label: 'Medicine', emoji: '💊' },
  chore: { label: 'Chore', emoji: '🧹' },
  other: { label: 'Other', emoji: '⏰' },
};
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** Asked again until it is ticked. */
const AGAIN: Record<ReminderKind, number[]> = { medicine: [10, 30], chore: [60], other: [30] };
/** Phones only keep a limited number of planned notifications. */
const MAX_RINGS = 50;
const DEADLINE_DAYS = [7, 3, 1, 0];
const DEADLINE_TIME = '10:00';

export const momentOf = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 0, toMin(time)).getTime();
};
const dateOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function slotsOn(reminders: Reminder[], date: string): Slot[] {
  return reminders
    .filter((r) => r.days.length === 0 || r.days.includes(weekday(date)))
    .flatMap((r) => r.times.filter(isTime).map((time) => ({ key: `${r.id}|${date}|${time}`, reminder: r, date, time, at: momentOf(date, time) })))
    .sort((a, b) => a.at - b.at);
}

/** What waits for a tick now. It stays until you tick it or the day ends (late evening ones: 3 hours more). */
export function dueNow({ reminders, ticks, laters }: ReminderData, now: number): Slot[] {
  const today = dateOf(now);
  return [...slotsOn(reminders, addDays(today, -1)).filter((s) => s.at > now - 3 * 60 * MIN), ...slotsOn(reminders, today)].filter(
    (s) => s.at <= now && s.at >= s.reminder.since && !ticks[s.key] && (laters[s.key] ?? 0) <= now,
  );
}

/** The last 7 days: how many were ticked. */
export function weekOf(r: Reminder, ticks: Record<string, string>, now: number) {
  const today = dateOf(now);
  const slots = Array.from({ length: 7 }, (_, n) => slotsOn([r], addDays(today, n - 6))).flat();
  const counted = slots.filter((s) => ticks[s.key] || (s.at <= now && s.at >= r.since));
  return { done: counted.filter((s) => ticks[s.key]).length, total: counted.length };
}

/** On a locked screen anyone can read a notification, so it never names a medicine. */
const secret = (r: Pick<Reminder, 'kind' | 'title'>) => r.kind === 'medicine' || isMedication(r.title);
function ringText(r: Reminder): Omit<Ring, 'at'> {
  if (secret(r)) return { title: '💊 Medicine reminder', body: 'Open the app and tick it when it is done 💚' };
  return { title: `${REMINDER_KINDS[r.kind].emoji} ${r.title}`, body: 'A few minutes is enough. Tick it when it is done 💚' };
}

/** The coming notifications: a week ahead, each asked again until it is ticked. Medicine never waits for Focus to end. */
export function planReminders({ reminders, ticks, laters }: ReminderData, now: number, focusUntil: number | null): Ring[] {
  const today = dateOf(now);
  const out: Ring[] = [];
  for (let d = -1; d < 7; d++) {
    for (const s of slotsOn(reminders, addDays(today, d))) {
      if (ticks[s.key] || s.at < s.reminder.since) continue;
      const later = laters[s.key] ?? 0;
      const first = later > now ? later : s.at;
      const again = s.at < now + DAY ? AGAIN[s.reminder.kind] : [];
      for (const extra of [0, ...again]) {
        let at = first + extra * MIN;
        if (at <= now) continue;
        if (focusUntil && at < focusUntil && !secret(s.reminder)) at = focusUntil + MIN;
        out.push({ at, ...ringText(s.reminder) });
      }
    }
  }
  return out
    .sort((a, b) => a.at - b.at)
    .filter((r, i, all) => !all.slice(0, i).some((o) => o.at === r.at && o.title === r.title))
    .slice(0, MAX_RINGS);
}

/** Minutes before the start: time to get to an exam or event. Study blocks and tasks ring at their own time. */
const LEAD: Record<Entry['kind'], number> = { exam: 60, event: 15, study: 0, task: 0, main: 0 };
/** When a calendar entry rings, or null when it has no time. */
const callAt = (i: Entry) => (i.start && isTime(i.start) ? momentOf(i.date, i.start) - LEAD[i.kind] * MIN : null);

/** Calendar entries that are on now (or about to start), until they end or are done. */
export function entriesNow(items: Entry[], now: number): Entry[] {
  return items.filter((i) => {
    const at = callAt(i);
    const s = span(i);
    return at !== null && s !== null && !i.done && at <= now && now < momentOf(i.date, '00:00') + s[1] * MIN;
  });
}

/** One ring for each calendar entry with a time, a week ahead. Study blocks and tasks wait for Focus to end; exams and events don't. */
export function planCalendar(items: Entry[], now: number, focusUntil: number | null): Ring[] {
  const out: Ring[] = [];
  for (const i of items) {
    let at = callAt(i);
    if (at === null || i.done || at > now + 7 * DAY) continue;
    const start = momentOf(i.date, i.start!);
    if (at <= now) at = start; // added at the last moment
    if (at <= now) continue;
    const mine = i.kind === 'study' || i.kind === 'task';
    if (mine && focusUntil && at < focusUntil) at = focusUntil + MIN;
    const name = isMedication(i.title) ? '📅 Something on your plan' : `${i.emoji} ${i.title}`;
    out.push(mine ? { at, title: name, body: 'It is time. Touch it to start your pomodoro 🍅' } : { at, title: `${name} at ${i.start}`, body: at < start ? 'Time to get ready 💚' : 'It starts now 💚' });
  }
  return out.sort((a, b) => a.at - b.at);
}

export const leftText = (days: number) => (days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `${days} days left`);
const goalName = (g: Goal) => (isMedication(g.title) ? 'Something on your plan' : g.title);

/** 7, 3 and 1 day before a deadline, and on the day: one notification, even with several deadlines. */
export function planDeadlines(goals: Goal[], now: number, inQuiet: (at: number) => boolean, quietEnd: string): Ring[] {
  const today = dateOf(now);
  const out: Ring[] = [];
  for (let d = 0; d <= 7; d++) {
    const date = addDays(today, d);
    const near = goals.filter((g) => DEADLINE_DAYS.includes(g.days - d));
    if (!near.length) continue;
    let at = momentOf(date, DEADLINE_TIME);
    if (inQuiet(at)) at = momentOf(date, quietEnd);
    if (at <= now) continue;
    const g = near[0];
    const line = (x: Goal) => `${goalName(x)}: ${leftText(x.days - d)}`;
    out.push(
      near.length === 1
        ? { at, title: `${g.kind === 'exam' ? '🎓' : '📅'} ${line(g)}`, body: `${g.percent !== null && d === 0 ? `${g.percent}% done. ` : ''}One small step today? 🐾` }
        : { at, title: `📅 ${near.length} deadlines are close`, body: near.map(line).join(', ') },
    );
  }
  return out;
}

// ---- A file for the phone's own calendar: its alerts come even when this app is closed ----

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s: string) => Array.from(s).slice(0, 45).join('').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\s+/g, ' ');

export function calendarFile(reminders: Reminder[], goals: Goal[], now: number, items: Entry[] = []): string {
  const today = dateOf(now);
  const stamp = `${new Date(now).toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  const event = (uid: string, date: string, time: string, name: string, rule: string | null, alarms: string[]) => [
    'BEGIN:VEVENT',
    `UID:${uid}@mochi`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${date.replace(/-/g, '')}T${time.replace(':', '')}00`,
    'DURATION:PT10M',
    `SUMMARY:${esc(name)}`,
    ...(rule ? [`RRULE:${rule}`] : []),
    ...alarms.flatMap((t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(name)}`, `TRIGGER:${t}`, 'END:VALARM']),
    'END:VEVENT',
  ];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ADHD Planner//Reminders//EN'];
  for (const r of reminders) {
    let first = today;
    while (r.days.length && !r.days.includes(weekday(first))) first = addDays(first, 1);
    const rule = r.days.length ? `FREQ=WEEKLY;BYDAY=${[...r.days].sort().map((d) => BYDAY[d]).join(',')}` : 'FREQ=DAILY';
    for (const time of r.times.filter(isTime)) lines.push(...event(`${r.id}-${time.replace(':', '')}`, first, time, secret(r) ? '💊 Medicine reminder' : ringText(r).title, rule, ['PT0M', 'PT10M']));
  }
  for (const g of goals) {
    for (const before of DEADLINE_DAYS) {
      const date = addDays(g.date, -before);
      if (momentOf(date, DEADLINE_TIME) <= now) continue;
      lines.push(...event(`${g.id}-${before}`, date, DEADLINE_TIME, `${g.kind === 'exam' ? '🎓' : '📅'} ${goalName(g)}: ${leftText(before)}`, null, ['PT0M']));
    }
  }
  for (const i of items) {
    if (!i.start || !isTime(i.start) || i.done || momentOf(i.date, i.start) <= now) continue;
    lines.push(...event(i.id, i.date, i.start, isMedication(i.title) ? '📅 Something on your plan' : `${i.emoji} ${i.title}`, null, [LEAD[i.kind] ? `-PT${LEAD[i.kind]}M` : 'PT0M']));
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
