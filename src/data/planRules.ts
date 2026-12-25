// The calendar's rules: real dates, overlaps, breaks, and re-planning a day. Mochi's AI only suggests;
// this code decides. Pure functions with no app imports, so they are easy to test (scripts/test-plan-rules.ts).

export type PlanKind = 'exam' | 'event' | 'study' | 'task' | 'main';
/** One thing on the calendar. 'main' = the one main task of a day. 'task' = the day a task is for (its title and done state come from the task). */
export type PlanItem = {
  id: string;
  kind: PlanKind;
  title: string;
  subject: string;
  /** Colour number of the subject (see SUBJECT_COLORS); -1 = no subject. */
  color: number;
  /** YYYY-MM-DD, on the person's own clock. */
  date: string;
  /** HH:MM, or null = any time that day. */
  start: string | null;
  end: string | null;
  taskId: string | null;
  doneAt: string | null;
  createdAt: string;
};

export const MAX_BLOCKS = 3;
export const BREAK_MIN = 10;
export const BLOCK_MIN = 25;
/** Time to wake up properly before the first study block. */
const WAKE_ROOM = 30;
const DAY_END = 22 * 60;
const COLORS = 8;

const pad = (n: number) => String(n).padStart(2, '0');

// ---- Days and times ---------------------------------------------------------------------

/** A real calendar day (no 31 February). */
export function isDate(s: unknown): s is string {
  const m = typeof s === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) : null;
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && y < 2100 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

const utc = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
const fromUtc = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
export const addDays = (date: string, n: number) => fromUtc(utc(date) + n * 86_400_000);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);
/** 0 = Sunday … 6 = Saturday. */
export const weekday = (date: string) => new Date(utc(date)).getUTCDay();
/** Monday of that week. */
export const weekStart = (date: string) => addDays(date, -((weekday(date) + 6) % 7));

// ---- Reading a written date -------------------------------------------------------------

/** Lower case, no accents, normal digits: "12 Février" → "12 fevrier". */
export function plain(text: string) {
  return text
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u0655]/g, '')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const MONTHS: string[][] = [
  ['january', 'janvier', 'janv', 'jan', 'يناير', 'جانفي', 'كانون الثاني'],
  ['february', 'fevrier', 'fevr', 'fev', 'feb', 'فبراير', 'فيفري', 'شباط'],
  ['march', 'mars', 'mar', 'مارس', 'اذار'],
  ['april', 'avril', 'avr', 'apr', 'ابريل', 'افريل', 'نيسان'],
  ['may', 'mai', 'مايو', 'ماي', 'ايار'],
  ['june', 'juin', 'jun', 'يونيو', 'جوان', 'حزيران'],
  ['july', 'juillet', 'juil', 'jul', 'يوليو', 'جويلية', 'تموز'],
  ['august', 'aout', 'aug', 'اغسطس', 'اوت', 'غشت'],
  ['september', 'septembre', 'sept', 'sep', 'سبتمبر', 'ايلول', 'شتنبر'],
  ['october', 'octobre', 'oct', 'اكتوبر', 'تشرين الاول'],
  ['november', 'novembre', 'nov', 'نوفمبر', 'تشرين الثاني', 'نونبر'],
  ['december', 'decembre', 'dec', 'ديسمبر', 'كانون الاول', 'دجنبر'],
];
const WEEKDAYS: string[][] = [
  ['sunday', 'dimanche', 'الاحد'],
  ['monday', 'lundi', 'الاثنين'],
  ['tuesday', 'mardi', 'الثلاثاء'],
  ['wednesday', 'mercredi', 'الاربعاء'],
  ['thursday', 'jeudi', 'الخميس'],
  ['friday', 'vendredi', 'الجمعة'],
  ['saturday', 'samedi', 'السبت'],
];
const monthOf = (word: string) => MONTHS.findIndex((names) => names.includes(word));
const MONTH = MONTHS.flat().sort((a, b) => b.length - a.length).join('|');
// Letters of any alphabet end a word (\b only knows a-z). No look-behind: older iPhones can't read it.
const END = '(?![\\p{L}])';
const START = '(?:^|[^\\p{L}\\d])';
const DAY_MONTH = new RegExp(`(?:^|\\D)(\\d{1,2})(?:st|nd|rd|th|er)?[ -]*(?:of |de |d')?(${MONTH})${END}\\.?,?(?:[ -]*(\\d{4}))?`, 'u');
const MONTH_DAY = new RegExp(`${START}(${MONTH})${END}\\.? ?(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:h])(?:,? *(\\d{4}))?`, 'u');
const RANGE = new RegExp(`\\d{1,2} ?(?:-|–|to|au|a|et|and|&) ?\\d{1,2} ?(?:${MONTH})${END}`, 'u');
const NUMERIC = /(?:^|[^\d/.-])(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{4}|\d{2}))?|([.-])(\d{1,2})\4(\d{4}|\d{2}))(?![\d/])/;

export type DateOrder = 'dmy' | 'mdy' | null;
/** Why a date is empty, or what to double-check. */
export type DateNote = 'missing' | 'unclear' | 'past' | 'weekday' | 'year' | null;

/** Is 05/01 the 5th of January or May 1st? Only known when another date on the same plan has a day above 12. */
export function findOrder(texts: string[]): DateOrder {
  let dmy = false;
  let mdy = false;
  for (const t of texts) {
    const m = NUMERIC.exec(plain(t));
    if (!m) continue;
    if (Number(m[1]) > 12) dmy = true;
    if (Number(m[2] ?? m[5]) > 12) mdy = true;
  }
  return dmy === mdy ? null : dmy ? 'dmy' : 'mdy';
}

/**
 * The day meant by the written words, worked out by code. Anything unclear gives null, never a guess.
 * `relative`: words such as "tomorrow" or "Friday" are fine (someone is talking now), not on a photo of a plan.
 */
export function readDate(text: string, today: string, opts: { order?: DateOrder; relative?: boolean } = {}): { date: string | null; note: DateNote } {
  const t = plain(text);
  const no = (note: DateNote) => ({ date: null, note });
  if (!t) return no('missing');
  const named = WEEKDAYS.findIndex((names) => names.some((n) => new RegExp(`${START}${n}${END}`, 'u').test(t)));

  const build = (y: string | undefined, m: number, d: number) => {
    const make = (year: number) => `${year}-${pad(m)}-${pad(d)}`;
    let date: string;
    let note: DateNote = null;
    if (y) date = make(y.length === 2 ? 2000 + Number(y) : Number(y));
    else {
      const year = Number(today.slice(0, 4));
      date = make(year);
      if (!isDate(date) || date < today) {
        // No year written and the day has passed: next year only if that is soon (e.g. January, seen in December).
        const next = make(year + 1);
        if (!isDate(next)) return no('unclear');
        if (daysBetween(today, next) > 180) return no('past');
        date = next;
        note = 'year';
      }
    }
    if (!isDate(date)) return no('unclear');
    if (named >= 0 && weekday(date) !== named) return no('weekday');
    return { date, note };
  };

  const iso = /(?:^|\D)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(t);
  if (iso) return build(iso[1], Number(iso[2]), Number(iso[3]));
  if (RANGE.test(t)) return no('unclear');
  const dm = DAY_MONTH.exec(t);
  if (dm) return build(dm[3], monthOf(dm[2]) + 1, Number(dm[1]));
  const md = MONTH_DAY.exec(t);
  // "mar 12" is March 12 in English and Tuesday the 12th in French.
  if (md) return md[1] === 'mar' ? no('unclear') : build(md[3], monthOf(md[1]) + 1, Number(md[2]));
  const n = NUMERIC.exec(t);
  if (n) {
    const [a, b, y] = [Number(n[1]), Number(n[2] ?? n[5]), n[3] ?? n[6]];
    const order = a > 12 ? 'dmy' : b > 12 ? 'mdy' : a === b ? 'dmy' : opts.order;
    if (!order) return no('unclear');
    return order === 'dmy' ? build(y, b, a) : build(y, a, b);
  }
  if (!opts.relative) return no(named >= 0 ? 'unclear' : 'missing');

  if (/day after tomorrow|apres[- ]demain|بعد غد/.test(t)) return { date: addDays(today, 2), note: null };
  if (/tomorrow|demain|غدا/.test(t)) return { date: addDays(today, 1), note: null };
  if (/today|tonight|aujourd'?hui|ce soir|اليوم|الليلة/.test(t)) return { date: today, note: null };
  const inN = /(?:in|dans|بعد) (\d{1,2}) (day|jour|يوم|ايام|week|semaine|اسبوع|اسابيع)/.exec(t);
  if (inN) return { date: addDays(today, Number(inN[1]) * (/week|semaine|سب|ساب/.test(inN[2]) ? 7 : 1)), note: null };
  if (named >= 0) {
    // "next Friday" means different days to different people, and so does "Friday" on a Friday.
    const ahead = (named - weekday(today) + 7) % 7;
    if (ahead === 0 || /next|prochain|القادم|المقبل/.test(t)) return no('unclear');
    return { date: addDays(today, ahead), note: null };
  }
  return no('unclear');
}

/** A date from Mochi counts only when its words are really in what the person wrote. */
export function readSpokenDate(words: unknown, said: string[], today: string) {
  if (typeof words !== 'string' || !words.trim()) return { date: null, note: 'missing' as DateNote };
  const w = plain(words);
  if (!said.some((s) => plain(s).includes(w))) return { date: null, note: 'unclear' as DateNote };
  return readDate(words, today, { relative: true });
}

// ---- Overlaps and breaks ----------------------------------------------------------------

type Timed = Pick<PlanItem, 'kind' | 'start' | 'end'>;
/** From–to in minutes, or null when it has no time. Without an end: 25 min for study, an hour for the rest. */
export function span(i: Timed): [number, number] | null {
  if (!i.start || !isTime(i.start)) return null;
  const from = toMin(i.start);
  return [from, i.end && isTime(i.end) && toMin(i.end) > from ? toMin(i.end) : from + (i.kind === 'study' ? BLOCK_MIN : 60)];
}

export type Problem = { type: 'title' | 'date' | 'past' | 'time' | 'overlap' | 'break' | 'full'; with?: string; blocking: boolean };
type Candidate = Pick<PlanItem, 'kind' | 'title' | 'start' | 'end'> & { id?: string; date: string | null };

/** Everything wrong with an item, seen next to the others. Study blocks must fit; for the rest an overlap is only a warning. */
export function checkItem(item: Candidate, others: Candidate[], today: string): Problem[] {
  const out: Problem[] = [];
  if (!item.title.trim()) out.push({ type: 'title', blocking: true });
  if (item.date === null || !isDate(item.date)) {
    // A task may have no date yet.
    if (item.kind !== 'task' || item.date) out.push({ type: 'date', blocking: true });
    return out;
  }
  if (item.date < today) out.push({ type: 'past', blocking: true });
  if ((item.start && !isTime(item.start)) || (item.end && (!isTime(item.end) || !item.start || toMin(item.end) <= toMin(item.start)))) {
    out.push({ type: 'time', blocking: true });
    return out;
  }
  const study = item.kind === 'study';
  const sameDay = others.filter((o) => o.date === item.date && (o.id === undefined || o.id !== item.id) && o !== item);
  if (study && sameDay.filter((o) => o.kind === 'study').length >= MAX_BLOCKS) out.push({ type: 'full', blocking: true });
  const me = span(item);
  if (!me) return out;
  for (const o of sameDay) {
    const s = span(o);
    if (!s) continue;
    if (me[0] < s[1] && s[0] < me[1]) out.push({ type: 'overlap', with: o.title, blocking: study || o.kind === 'study' });
    else if (study && o.kind === 'study' && me[0] < s[1] + BREAK_MIN && s[0] < me[1] + BREAK_MIN) out.push({ type: 'break', with: o.title, blocking: true });
  }
  return out;
}

/** The first free start time that day, with a break around everything else. Null when nothing fits before 22:00. */
export function findSlot(minutes: number, sameDay: Timed[], from: number, gap = BREAK_MIN): number | null {
  const busy = sameDay.map(span).filter((s): s is [number, number] => s !== null).sort((a, b) => a[0] - b[0]);
  let at = Math.ceil(from / 5) * 5;
  for (const [s, e] of busy) {
    if (at + minutes + gap <= s) break;
    if (at < e + gap) at = Math.ceil((e + gap) / 5) * 5;
  }
  return at + minutes <= DAY_END ? at : null;
}

// ---- Subjects ---------------------------------------------------------------------------

/** One colour per subject: the one it already has, else the least used. -1 without a subject. */
export function colorFor(subject: string, items: Pick<PlanItem, 'subject' | 'color'>[]): number {
  const key = plain(subject);
  if (!key) return -1;
  const known = items.find((i) => i.color >= 0 && plain(i.subject) === key);
  if (known) return known.color;
  const users = Array.from({ length: COLORS }, (_, c) => new Set(items.filter((i) => i.color === c).map((i) => plain(i.subject))).size);
  return users.indexOf(Math.min(...users));
}

// ---- Re-planning a day ------------------------------------------------------------------

export type Energy = 'low' | 'okay' | 'high';
export type ReplanInput = {
  today: string;
  /** Minutes since midnight, now. */
  now: number;
  wake: string;
  energy: Energy | null;
  items: PlanItem[];
  /** Open Today tasks, in order, to make blocks for when there is room. */
  tasks: { id: string; title: string }[];
  /** Its block comes first. */
  mainTaskId?: string | null;
  newItem: (task: { id: string; title: string }, start: string, end: string) => PlanItem;
};

/**
 * Fits today's study blocks after you woke up: at most 3, with breaks, around exams and events (which never move).
 * What does not fit goes to the next day with room. Returns only the blocks that are new or changed.
 */
export function replan({ today, now, wake, energy, items, tasks, mainTaskId, newItem }: ReplanInput): PlanItem[] {
  const from = Math.max(toMin(wake) + WAKE_ROOM, now);
  const gap = energy === 'low' ? 15 : BREAK_MIN;
  const mine = items.filter((i) => i.date === today);
  const placed: PlanItem[] = mine.filter((i) => i.kind !== 'study' || i.doneAt);
  const notMain = (i: PlanItem) => Number(!mainTaskId || i.taskId !== mainTaskId);
  const blocks = mine.filter((i) => i.kind === 'study' && !i.doneAt).sort((a, b) => notMain(a) - notMain(b) || (a.start ?? '99').localeCompare(b.start ?? '99'));
  let left = MAX_BLOCKS - placed.filter((i) => i.kind === 'study').length;
  const out: PlanItem[] = [];
  const later: PlanItem[] = [];

  // The main task has no block yet: it goes before the others.
  const main = tasks.find((t) => t.id === mainTaskId);
  if (main && left > 0 && blocks.length && !blocks.some((b) => b.taskId === mainTaskId)) {
    const at = findSlot(BLOCK_MIN, placed, from, gap);
    if (at !== null) {
      left--;
      const next = newItem(main, toTime(at), toTime(at + BLOCK_MIN));
      placed.push(next);
      out.push(next);
    }
  }
  for (const b of blocks) {
    const s = span(b);
    const len = s ? s[1] - s[0] : BLOCK_MIN;
    const at = left > 0 ? findSlot(len, placed, from, gap) : null;
    if (at === null) {
      later.push(b);
      continue;
    }
    left--;
    const next = { ...b, start: toTime(at), end: toTime(at + len) };
    placed.push(next);
    if (next.start !== b.start || next.end !== b.end) out.push(next);
  }

  // Room left: a block for the first open tasks. On a low-energy day, no more than 2 in total.
  if (energy === 'low') left -= 1;
  for (const t of tasks) {
    if (left <= 0) break;
    if ([...mine, ...out].some((i) => i.kind === 'study' && i.taskId === t.id)) continue;
    const at = findSlot(BLOCK_MIN, placed, from, gap);
    if (at === null) break;
    left--;
    const next = newItem(t, toTime(at), toTime(at + BLOCK_MIN));
    placed.push(next);
    out.push(next);
  }

  const all = items.filter((i) => i.date !== today);
  for (const b of later) {
    const s = span(b);
    const len = s ? s[1] - s[0] : BLOCK_MIN;
    for (let d = 1; d <= 7; d++) {
      const date = addDays(today, d);
      const day = all.filter((i) => i.date === date);
      if (day.filter((i) => i.kind === 'study').length >= MAX_BLOCKS) continue;
      const at = findSlot(len, day, s ? s[0] : 10 * 60) ?? findSlot(len, day, 10 * 60);
      if (at === null) continue;
      const next = { ...b, date, start: toTime(at), end: toTime(at + len) };
      all.push(next);
      out.push(next);
      break;
    }
  }
  return out;
}

// ---- Rescheduling -----------------------------------------------------------------------

/** lighter = only the main task stays today; tomorrow = nothing more today; week = missed and coming blocks get new places. */
export type RescheduleMode = 'lighter' | 'tomorrow' | 'week';
export type RescheduleInput = {
  mode: RescheduleMode;
  today: string;
  now: number;
  wake: string | null;
  energy: Energy | null;
  /** Without what is already done, except done study blocks (they still count for the day). */
  items: PlanItem[];
  mainTaskId: string | null;
};

/**
 * New places for study blocks: the emptiest day first, at most 3 a day with breaks, before the exam of that subject
 * and not after the day its task is for. Exams, events and coming deadlines never move. A task whose day has
 * passed gets a new day. `stuck` = how many found no place (they stay where they are).
 */
export function reschedule({ mode, today, now, wake, energy, items, mainTaskId }: RescheduleInput): { changed: PlanItem[]; stuck: number } {
  const movable = items.filter((i) => {
    if (i.doneAt) return false;
    if (i.kind === 'task') return mode === 'week' && i.date < today;
    if (i.kind !== 'study') return false;
    if (mode === 'week') return i.date <= addDays(today, 7);
    return i.date === today && !(mode === 'lighter' && mainTaskId !== null && i.taskId === mainTaskId);
  });
  const ids = new Set(movable.map((i) => i.id));
  const placed = items.filter((i) => !ids.has(i.id));
  const first = mode === 'week' ? 0 : 1;
  const cap = energy === 'low' ? 2 : MAX_BLOCKS;

  /** The last day that still helps: the day before the exam, or the day the task is for. */
  const limit = (i: PlanItem) => {
    const days = items
      .filter((o) => (o.kind === 'exam' && o.date > today && i.subject && plain(o.subject) === plain(i.subject)) || (o.kind === 'task' && o.date >= today && i.taskId && o.taskId === i.taskId))
      .map((o) => (o.kind === 'exam' ? addDays(o.date, -1) : o.date));
    return [...days, addDays(today, 7)].sort()[0];
  };
  const order = [...movable].sort((a, b) => limit(a).localeCompare(limit(b)) || a.date.localeCompare(b.date) || (a.start ?? '99').localeCompare(b.start ?? '99'));

  const changed: PlanItem[] = [];
  let stuck = 0;
  for (const i of order) {
    const s = span(i);
    const len = s ? s[1] - s[0] : BLOCK_MIN;
    let best: { next: PlanItem; load: number } | null = null;
    for (let d = first; d <= 7; d++) {
      const date = addDays(today, d);
      if (date > limit(i)) break;
      const day = placed.filter((o) => o.date === date);
      const load = day.filter((o) => o.kind === 'study' || o.kind === 'task').length;
      if (best && load >= best.load) continue;
      if (i.kind === 'task') {
        best = { next: { ...i, date }, load };
        continue;
      }
      // Low energy is about today only.
      if (day.filter((o) => o.kind === 'study').length >= (d === 0 ? cap : MAX_BLOCKS)) continue;
      const earliest = d === 0 ? Math.max(now, wake ? toMin(wake) + WAKE_ROOM : 0) : 0;
      const at = findSlot(len, day, Math.max(earliest, s ? s[0] : 10 * 60)) ?? findSlot(len, day, Math.max(earliest, 10 * 60));
      if (at !== null) best = { next: { ...i, date, start: toTime(at), end: toTime(at + len) }, load };
    }
    const next = best?.next ?? i;
    if (!best) stuck++;
    placed.push(next);
    if (next.date !== i.date || next.start !== i.start || next.end !== i.end) changed.push(next);
  }
  return { changed: changed.sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? '')), stuck };
}
