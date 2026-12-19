// The rules for when Mochi's nudges may come. Pure functions with no app imports, so they are
// easy to test (see scripts/test-nudge-plan.ts).
import type { NudgeSettings } from '@/data/store';

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type NudgeKind = 'start' | 'water' | 'wins';

export type Wins = { days: number; tasks: number };

export const NUDGES: Record<NudgeKind, { emoji: string; title: string; action: string; hour: number; minute: number }> = {
  start: { emoji: '📚', title: "Let's start working?", action: "Let's go", hour: 11, minute: 0 }, // late morning
  water: { emoji: '💧', title: 'Sip some water', action: 'Done', hour: 15, minute: 0 }, // afternoon
  wins: { emoji: '🎉', title: 'Look what you did', action: 'See wins', hour: 19, minute: 30 }, // evening
};
export const NUDGE_ORDER: NudgeKind[] = ['start', 'water', 'wins'];

export const LATER_MS = 30 * 60_000;
const GAP_MS = 2 * 60 * 60_000;
const FOCUS_PAD_MS = 5 * 60_000;
export const DAILY_LIMIT: Record<NudgeSettings['frequency'], number> = { rarely: 1, a_little: 3, off: 0 };

export function nudgeMessage(kind: NudgeKind, wins: Wins) {
  if (kind === 'start') return 'Just open your notes. That is step one, and it counts.';
  if (kind === 'water') return 'A few sips, then back to it. No tracking needed.';
  return `${wins.days} ${wins.days === 1 ? 'day' : 'days'}, ${wins.tasks} ${wins.tasks === 1 ? 'task' : 'tasks'}. You're doing great!`;
}

export const hasWins = (w: Wins) => w.days > 0 || w.tasks > 0;

/** One nudge at one time. `again` = asked again after "Later" (doesn't count towards the limit). */
export type PlannedNudge = { kind: NudgeKind; at: number; again?: boolean };

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function inQuietHours(at: number, settings: NudgeSettings) {
  const d = new Date(at);
  const t = d.getHours() * 60 + d.getMinutes();
  const start = minutesOf(settings.quietStart);
  const end = minutesOf(settings.quietEnd);
  if (start === end) return false;
  return start < end ? t >= start && t < end : t >= start || t < end; // e.g. 22:00 → 08:00 wraps midnight
}

export type PlanInput = {
  now: number;
  settings: NudgeSettings;
  wins: Wins;
  /** Something is already done today: no "Let's start working?" today. */
  doneToday: boolean;
  /** A Focus round is running until this time. */
  focusUntil: number | null;
  /** Nudges already given (their time has passed). */
  given: PlannedNudge[];
  snoozedUntil: Partial<Record<NudgeKind, number>>;
};

/** The nudges still to come today and tomorrow, following all the rules. */
export function planNudges(p: PlanInput): PlannedNudge[] {
  const limit = DAILY_LIMIT[p.settings.frequency];
  if (limit === 0) return [];

  const okTime = (at: number) => {
    if (at <= p.now) return null; // its time has passed
    if (p.focusUntil != null && at < p.focusUntil) at = p.focusUntil + FOCUS_PAD_MS; // wait until Focus ends
    return !inQuietHours(at, p.settings) ? at : null;
  };

  const out: PlannedNudge[] = [];

  // Asked again after "Later": keep them (they don't count as new nudges).
  for (const kind of NUDGE_ORDER) {
    const until = p.snoozedUntil[kind];
    if (until == null || until <= p.now - 60_000) continue;
    const at = okTime(Math.max(until, p.now + 1000));
    if (at != null) out.push({ kind, at, again: true });
  }

  for (const offset of [0, 1]) {
    const day = new Date(p.now);
    day.setDate(day.getDate() + offset);
    const key = dayKey(day);
    const sameDay = (n: PlannedNudge) => dayKey(new Date(n.at)) === key;

    const givenToday = p.given.filter((n) => sameDay(n) && !n.again);
    let left = limit - givenToday.length;
    const taken = [...p.given.filter(sameDay), ...out.filter(sameDay)].map((n) => n.at);

    for (const kind of NUDGE_ORDER) {
      if (left <= 0) break;
      if (givenToday.some((n) => n.kind === kind)) continue; // each nudge once a day
      if (offset === 0 && p.snoozedUntil[kind] != null && (p.snoozedUntil[kind] as number) > p.now - 60_000) continue;
      if (kind === 'start' && offset === 0 && p.doneToday) continue;
      if (kind === 'wins' && !hasWins(p.wins)) continue;
      const base = new Date(day);
      base.setHours(NUDGES[kind].hour, NUDGES[kind].minute, 0, 0);
      const at = okTime(base.getTime());
      if (at == null || dayKey(new Date(at)) !== key) continue;
      if (taken.some((t) => Math.abs(t - at) < GAP_MS)) continue; // never two within 2 hours
      out.push({ kind, at });
      taken.push(at);
      left -= 1;
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

