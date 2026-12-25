// Turns what Mochi's AI asks for into real changes. The AI only names an action; this code checks it
// (does it exist, is the date real, does it overlap, is it an exam) and works out the new rows.
// Nothing is saved here: mochi.ts does that, right away with Undo, or after you say yes.
// Pure functions, tested in scripts/test-mochi-ops.ts.
import { guessEmoji, guessTag } from './mochiBrain';
import { freeMainDay, pickMain, placeMain } from './mainTask';
import { dayName, words, type Issue, type Lang } from './mochiWords';
import {
  addDays,
  BLOCK_MIN,
  checkItem,
  colorFor,
  daysBetween,
  findOrder,
  findSlot,
  isTime,
  MAX_BLOCKS,
  readDate,
  readSpokenDate,
  replan,
  reschedule,
  span,
  toMin,
  toTime,
  weekStart,
  type PlanItem,
  type PlanKind,
} from './planRules';
import { isMedication } from './private';
import type { DayLog, DraftItem, FocusChange, RowChange, Tag, Task } from './store';

export type Call = { name: string; args: Record<string, unknown> };
export type World = {
  tasks: Task[];
  calendar: PlanItem[];
  day: DayLog;
  /** YYYY-MM-DD and minutes since midnight, on the person's own clock. */
  today: string;
  now: number;
  /** Open tasks that fit on Today. */
  maxToday: number;
  timer: { mode: string; title: string | null; minutesLeft: number };
  focusMinutesToday: number;
  newId: () => string;
};
/** Short names for the AI: t1 = a task, c1 = something on the calendar. */
export type Refs = Record<string, string>;

/** Asking first: any delete, or more than this many things changed. */
export const FREE_CHANGES = 3;

const cut = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isOpenToday = (t: Task) => t.list === 'today' && !t.doneAt;
const isDone = (i: PlanItem, tasks: Task[]) => !!i.doneAt || (!!i.taskId && !!tasks.find((t) => t.id === i.taskId)?.doneAt);

/** The title to show: a task's own title when the item belongs to a task. */
export const titleOf = (i: PlanItem, tasks: Task[]) => (i.taskId && tasks.find((t) => t.id === i.taskId)?.title) || i.title;

// ---- The summary the AI gets ------------------------------------------------------------

/** Time, tasks, deadlines, today's wins, wake-up and energy. Anything about medication is left out. */
export function summarize(w: World): { text: string; refs: Refs } {
  const refs: Refs = {};
  let t = 0;
  let c = 0;
  const ok = (title: string) => !isMedication(title);
  const line = (task: Task) => {
    const ref = `t${++t}`;
    refs[ref] = task.id;
    const due = w.calendar.find((i) => i.kind === 'task' && i.taskId === task.id)?.date;
    const steps = task.steps.length ? `, ${task.steps.filter((s) => s.done).length}/${task.steps.length} steps` : '';
    return `${ref} "${task.title.slice(0, 80)}" (${task.tag}${steps}${due ? `, for ${due}` : ''})`;
  };
  const open = w.tasks.filter((x) => isOpenToday(x) && ok(x.title));
  const someday = w.tasks.filter((x) => x.list === 'someday' && !x.doneAt && ok(x.title));
  const done = w.tasks.filter((x) => x.doneAt && localDay(x.doneAt) === w.today && ok(x.title));
  const items = w.calendar
    .filter((i) => i.kind !== 'task' && i.kind !== 'main' && i.date >= w.today && !isDone(i, w.tasks) && ok(titleOf(i, w.tasks)) && ok(i.subject))
    .filter((i) => i.kind === 'exam' || daysBetween(w.today, i.date) <= 14)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? ''))
    .slice(0, 20)
    .map((i) => {
      const ref = `c${++c}`;
      refs[ref] = i.id;
      const left = daysBetween(w.today, i.date);
      return `${ref} ${i.kind} "${titleOf(i, w.tasks).slice(0, 60)}"${i.subject ? ` [${i.subject}]` : ''} ${i.date}${i.start ? ` ${i.start}${i.end ? `-${i.end}` : ''}` : ''}${i.kind === 'exam' ? ` (${left} days left)` : ''}`;
    });
  const timer =
    w.timer.mode === 'running' || w.timer.mode === 'paused' || w.timer.mode === 'break'
      ? `${w.timer.mode}, ${w.timer.minutesLeft} min left${w.timer.title && ok(w.timer.title) ? ` on "${w.timer.title.slice(0, 60)}"` : ''}`
      : 'off';
  const main = pickMain(w, w.today);
  const mainRef = main?.task && Object.keys(refs).find((r) => refs[r] === main.task?.id);
  const missed = w.calendar.filter((i) => i.kind === 'study' && i.date < w.today && !isDone(i, w.tasks)).length;
  const list = (a: string[]) => a.join('; ') || 'none';
  const text = [
    `Now: ${dayName(w.today, 'en', true)} ${w.today.slice(0, 4)} (${w.today}), ${toTime(w.now)}.`,
    `Woke up: ${w.day.wake ?? 'not said'}. Energy: ${w.day.energy ?? 'not said'}.`,
    `Main task today: ${main && ok(main.title) ? `${mainRef ? `${mainRef} ` : ''}"${main.title.slice(0, 80)}" (${main.done ? 'done' : main.chosen ? 'chosen' : 'suggested by the app'})` : 'none'}.`,
    `Study blocks waiting for a new day: ${missed}.`,
    `Tasks today: ${list(open.map(line))}.`,
    `Someday: ${list(someday.slice(0, 12).map(line))}.`,
    `Calendar: ${list(items)}.`,
    `Wins today: ${done.length} done${done.length ? ` (${done.slice(0, 5).map((x) => x.title.slice(0, 40)).join('; ')})` : ''}, ${w.focusMinutesToday} focus minutes.`,
    `Focus timer: ${timer}.`,
  ].join('\n');
  return { text, refs };
}

function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---- From the AI's actions to rows ------------------------------------------------------

export type Outcome =
  | { type: 'none' }
  | { type: 'review'; items: DraftItem[] }
  | { type: 'changes'; ask: boolean; count: number; lines: string[]; rows: RowChange[]; focus: FocusChange | null; issues: Issue[] };

const KIND_ICON: Record<PlanKind, string> = { exam: '🎓', event: '📌', study: '📖', task: '🗓️', main: '⭐' };
const TAGS: Tag[] = ['study', 'work', 'home', 'easy'];

/** `said` = what the person wrote lately: a date only counts when its words are really in there. */
export function interpret(calls: Call[], refs: Refs, said: string[], lang: Lang, w: World): Outcome {
  const W = words(lang);
  const plan = calls.find((c) => c.name === 'propose_plan');
  if (plan) {
    const items = toDrafts(plan.args.items, w.today, w.newId);
    if (items.length) return { type: 'review', items };
  }

  const tasks = new Map(w.tasks.map((t) => [t.id, t]));
  const cal = new Map(w.calendar.map((i) => [i.id, i]));
  let day = w.day;
  const lines: string[] = [];
  const issues: Issue[] = [];
  let focus: FocusChange | null = null;
  let deletes = false;
  let sort = Date.now();

  const allTasks = () => [...tasks.values()];
  const allItems = () => [...cal.values()];
  const no = (i: Issue) => {
    if (!issues.includes(i)) issues.push(i);
  };
  const task = (ref: unknown) => tasks.get(refs[String(ref)] ?? '');
  const item = (ref: unknown) => cal.get(refs[String(ref)] ?? '');
  const hasRoom = () => allTasks().filter(isOpenToday).length < w.maxToday;
  const when = (i: { date: string; start: string | null }) => `${dayName(i.date, lang)}${i.start ? `, ${i.start}` : ''}`;

  /** A day the person really said, today or later. */
  const dayFrom = (text: unknown): string | null => {
    const r = readSpokenDate(text, said, w.today);
    if (!r.date) {
      no(r.note === 'past' ? 'past' : 'day');
      return null;
    }
    if (r.date < w.today) {
      no('past');
      return null;
    }
    return r.date;
  };
  const timeFrom = (v: unknown): string | null | undefined => {
    if (v == null || v === '') return null;
    if (isTime(v)) return v;
    no('time');
    return undefined;
  };
  const newItem = (p: Partial<PlanItem> & Pick<PlanItem, 'kind' | 'title' | 'date'>): PlanItem => ({
    id: w.newId(),
    subject: '',
    color: -1,
    start: null,
    end: null,
    taskId: null,
    doneAt: null,
    createdAt: new Date().toISOString(),
    ...p,
  });
  /** Puts the task on a day (or changes that day). */
  const planTask = (t: Task, date: string, subject = '') => {
    const old = allItems().find((i) => i.kind === 'task' && i.taskId === t.id);
    const next = old ? { ...old, date } : newItem({ kind: 'task', title: t.title, date, taskId: t.id, subject, color: colorFor(subject, allItems()) });
    cal.set(next.id, next);
  };
  /** Study blocks go to the first free time from `start`, with a break around them. */
  const fit = (i: PlanItem): PlanItem | null => {
    if (i.kind !== 'study') return i;
    const sameDay = allItems().filter((o) => o.date === i.date && o.id !== i.id);
    if (sameDay.filter((o) => o.kind === 'study').length >= MAX_BLOCKS) {
      no('full');
      return null;
    }
    const s = span(i);
    const len = s ? s[1] - s[0] : BLOCK_MIN;
    const earliest = i.date === w.today ? w.now : 0;
    const wanted = s ? s[0] : 10 * 60;
    // The exact time that was asked for, when the rules allow it.
    if (s && wanted >= earliest && !checkItem(i, sameDay, w.today).some((p) => p.blocking)) return i;
    const at = findSlot(len, sameDay, Math.max(earliest, wanted));
    if (at === null) {
      no('noRoom');
      return null;
    }
    return { ...i, start: toTime(at), end: toTime(at + len) };
  };
  const setMain = (t: Task, date: string) => {
    const { remove, add } = placeMain(allItems(), t, date, w.today, w.newId());
    for (const i of remove) cal.delete(i.id);
    cal.set(add.id, add);
  };
  const overlapNote = (i: PlanItem) => {
    const p = checkItem(i, allItems().filter((o) => o.id !== i.id), w.today).find((x) => x.type === 'overlap');
    return p ? ` ⚠️ ${p.with}` : '';
  };

  const run: Record<string, (a: Record<string, unknown>) => void> = {
    add_task: (a) => {
      const title = cut(a.title, 200);
      if (!title) return no('which');
      const date = a.date_text ? dayFrom(a.date_text) : null;
      if (a.date_text && !date) return;
      const wantsToday = date ? date === w.today : a.list !== 'someday';
      const list = wantsToday && hasRoom() ? 'today' : 'someday';
      const now = new Date().toISOString();
      const steps = Array.isArray(a.steps) ? a.steps.map((s) => cut(s, 80)).filter(Boolean).slice(0, 6) : [];
      const t: Task = {
        id: w.newId(),
        title,
        emoji: guessEmoji(title),
        tag: TAGS.includes(a.type as Tag) ? (a.type as Tag) : guessTag(title),
        steps: steps.map((s) => ({ id: w.newId(), title: s, done: false, doneAt: null, scored: false, createdAt: now })),
        list,
        doneAt: null,
        sortOrder: sort++,
        createdAt: now,
      };
      tasks.set(t.id, t);
      if (date) planTask(t, date, cut(a.subject, 60));
      lines.push(`➕ ${title} → ${date && date !== w.today ? dayName(date, lang) : list === 'today' ? W.today : wantsToday ? W.todayFull : W.someday}`);
    },

    edit: (a) => {
      const title = cut(a.title, 200);
      const i = item(a.ref);
      const t = task(a.ref) ?? (i?.taskId ? tasks.get(i.taskId) : undefined); // a study block of a task has the task's name
      const subject = cut(a.subject, 60);
      if (t) {
        const next = { ...t, ...(title ? { title, emoji: guessEmoji(title) === '✨' ? t.emoji : guessEmoji(title) } : {}), ...(TAGS.includes(a.type as Tag) ? { tag: a.type as Tag } : {}) };
        tasks.set(t.id, next);
        lines.push(`✏️ ${t.title}${title && title !== t.title ? ` → ${title}` : ''}`);
      } else if (i) {
        const others = allItems().filter((o) => o.id !== i.id);
        cal.set(i.id, { ...i, ...(title ? { title } : {}), ...(subject ? { subject, color: colorFor(subject, others) } : {}) });
        lines.push(`✏️ ${i.title}${title && title !== i.title ? ` → ${title}` : ''}${subject ? ` [${subject}]` : ''}`);
      } else no('which');
    },

    move: (a) => {
      const t = task(a.ref);
      const i = item(a.ref);
      if (t) {
        if (a.to === 'someday') {
          tasks.set(t.id, { ...t, list: 'someday' });
          lines.push(`➡️ ${t.title} → ${W.someday}`);
        } else if (a.date_text || a.to === 'date') {
          const date = dayFrom(a.date_text);
          if (!date) return;
          const list = date === w.today && (isOpenToday(t) || hasRoom()) ? 'today' : 'someday';
          tasks.set(t.id, { ...t, list });
          planTask(t, date);
          lines.push(`➡️ ${t.title} → ${dayName(date, lang)}`);
        } else if (isOpenToday(t) || hasRoom()) {
          tasks.set(t.id, { ...t, list: 'today', sortOrder: isOpenToday(t) ? t.sortOrder : sort++ });
          lines.push(`➡️ ${t.title} → ${W.today}`);
        } else lines.push(`➡️ ${t.title} → ${W.todayFull}`);
      } else if (i) {
        if (i.kind === 'exam') return no('exam');
        const date = a.to === 'today' ? w.today : a.date_text ? dayFrom(a.date_text) : i.date;
        const start = timeFrom(a.start);
        if (!date || start === undefined) return;
        const s = span(i);
        const from = start ?? i.start;
        const next = fit({ ...i, date, start: from, end: from && s ? toTime(Math.min(toMin(from) + s[1] - s[0], 1439)) : null });
        if (!next) return;
        cal.set(i.id, next);
        lines.push(`➡️ ${titleOf(next, allTasks())} → ${when(next)}${overlapNote(next)}`);
      } else no('which');
    },

    complete: (a) => {
      const i = item(a.ref);
      const t = task(a.ref) ?? (i?.taskId ? tasks.get(i.taskId) : undefined);
      const now = new Date().toISOString();
      if (t && !t.doneAt) {
        // The suggested main task counts as today's main task once it is done.
        const main = pickMain({ tasks: allTasks(), calendar: allItems() }, w.today);
        if (main?.task?.id === t.id && !main.chosen) setMain(t, w.today);
        // Its open steps are done too, without step points (like ticking the task yourself).
        tasks.set(t.id, { ...t, doneAt: now, steps: t.steps.map((s) => (s.done ? s : { ...s, done: true, doneAt: now, scored: true })) });
        lines.push(`✅ ${t.title}`);
      } else if (i && !i.doneAt && !t) {
        cal.set(i.id, { ...i, doneAt: now });
        lines.push(`✅ ${i.title}`);
      } else no('which');
    },

    delete_things: (a) => {
      const wantedTasks = new Set<string>();
      const wantedItems = new Set<string>();
      for (const r of Array.isArray(a.refs) ? a.refs : []) {
        const id = refs[String(r)];
        if (id && tasks.has(id)) wantedTasks.add(id);
        else if (id && cal.has(id)) wantedItems.add(id);
        else no('which');
      }
      const range = rangeOf(a.scope, w.today);
      if (range) {
        // Wins stay: things already done are never part of "delete everything".
        for (const i of allItems()) {
          if (i.date < range[0] || i.date > range[1] || isDone(i, allTasks())) continue;
          if (i.kind === 'task' && i.taskId) wantedTasks.add(i.taskId);
          else wantedItems.add(i.id);
        }
        if (range[0] <= w.today && w.today <= range[1]) for (const t of allTasks()) if (isOpenToday(t)) wantedTasks.add(t.id);
        if (a.scope === 'all') for (const t of allTasks()) if (!t.doneAt) wantedTasks.add(t.id);
      }
      for (const i of allItems()) if (i.taskId && wantedTasks.has(i.taskId)) wantedItems.add(i.id);
      if (!wantedTasks.size && !wantedItems.size) return no(range ? 'nothing' : 'which');
      deletes = true;
      for (const id of wantedTasks) {
        const t = tasks.get(id);
        if (!t) continue;
        lines.push(`🗑️ ${t.emoji} ${t.title}`);
        tasks.delete(id);
      }
      for (const id of wantedItems) {
        const i = cal.get(id);
        if (!i) continue;
        if (!i.taskId || !wantedTasks.has(i.taskId)) lines.push(`🗑️ ${KIND_ICON[i.kind]} ${titleOf(i, allTasks())} · ${when(i)}`);
        cal.delete(id);
      }
    },

    split: (a) => {
      const t = task(a.ref);
      const steps = Array.isArray(a.steps) ? a.steps.map((s) => cut(s, 80)).filter((s) => s && !isMedication(s)).slice(0, 6) : [];
      if (!t || t.doneAt || !steps.length) return no('which');
      const now = Date.now();
      tasks.set(t.id, {
        ...t,
        steps: [...t.steps, ...steps.map((s, n) => ({ id: w.newId(), title: s, done: false, doneAt: null, scored: false, createdAt: new Date(now + n).toISOString() }))],
      });
      lines.push(`✂️ ${t.title}`, ...steps.map((s, n) => `   ${n + 1}. ${s}`));
    },

    add_to_calendar: (a) => {
      const t = task(a.ref);
      const title = cut(a.title, 200) || t?.title || '';
      if (!title) return no('which');
      const date = dayFrom(a.date_text);
      const start = timeFrom(a.start);
      const end = timeFrom(a.end);
      if (!date || start === undefined || end === undefined) return;
      const kind: PlanKind = a.kind === 'exam' || a.kind === 'study' ? a.kind : 'event';
      const subject = cut(a.subject, 60);
      const next = fit(
        newItem({ kind, title, date, start, end: start && end && toMin(end) > toMin(start) ? end : null, subject, color: colorFor(subject, allItems()), taskId: kind === 'study' && t ? t.id : null }),
      );
      if (!next) return;
      cal.set(next.id, next);
      lines.push(`${KIND_ICON[kind]} ${title} → ${when(next)}${overlapNote(next)}`);
    },

    set_day: (a) => {
      const wake = isTime(a.wake) ? a.wake : day.wake;
      const energy = a.energy === 'low' || a.energy === 'okay' || a.energy === 'high' ? a.energy : day.energy;
      day = { date: w.today, wake, energy };
      lines.push([wake && `☀️ ${wake}`, energy && `🔋 ${energy}`].filter(Boolean).join(' · '));
    },

    replan_day: (a) => {
      const wake = isTime(a.wake) ? a.wake : day.wake;
      if (!wake) return no('wake');
      day = { ...day, date: w.today, wake };
      const main = pickMain({ tasks: allTasks(), calendar: allItems() }, w.today);
      // The suggestion can be an idea without a task yet ("Revise Physics"): then the first open task gets the block.
      const wanted = main?.task ?? allTasks().find((t) => isOpenToday(t) && !isMedication(t.title));
      const mainTask = wanted && !main?.done && !isMedication(wanted.title) ? wanted : null;
      const changed = replan({
        today: w.today,
        now: w.now,
        wake,
        energy: day.energy,
        // Finished tasks need no block any more; medication never gets a time from the app.
        items: allItems().filter((i) => !(i.kind === 'study' && !i.doneAt && isDone(i, allTasks()))),
        // Only the main task gets a new block: the rest of the day stays flexible.
        tasks: mainTask ? [mainTask] : [],
        mainTaskId: mainTask?.id ?? null,
        newItem: (t, start, end) => newItem({ kind: 'study', title: t.title, date: w.today, start, end, taskId: t.id }),
      });
      lines.push(`☀️ ${wake}`);
      if (!changed.length) return no('nothingToPlan');
      for (const i of changed) {
        const sub = i.taskId ? allItems().find((o) => o.taskId === i.taskId && o.subject) : undefined;
        cal.set(i.id, sub && !i.subject ? { ...i, subject: sub.subject, color: sub.color } : i);
        lines.push(`📖 ${titleOf(i, allTasks())} → ${i.date === w.today ? `${i.start}–${i.end}` : when(i)}`);
      }
    },

    set_main: (a) => {
      const i = item(a.ref);
      const t = task(a.ref) ?? (i?.taskId ? tasks.get(i.taskId) : undefined);
      if (!t || t.doneAt) return no('which');
      const date = a.date_text ? dayFrom(a.date_text) : w.today;
      if (!date) return;
      setMain(t, date);
      if (date === w.today && !isOpenToday(t) && hasRoom()) tasks.set(t.id, { ...t, list: 'today' });
      lines.push(`⭐ ${t.title} → ${date === w.today ? W.today : dayName(date, lang)}`);
    },

    /** "Not today" on the card: only the main task waits for the next free day. */
    move_main: () => {
      const main = pickMain({ tasks: allTasks(), calendar: allItems() }, w.today);
      if (!main?.task || main.done) return no('nothing');
      const date = freeMainDay({ tasks: allTasks(), calendar: allItems() }, addDays(w.today, 1));
      setMain(main.task, date);
      lines.push(`⭐ ${main.title} → ${dayName(date, lang)}`);
    },

    reschedule: (a) => {
      const mode = a.mode === 'lighter' || a.mode === 'tomorrow' ? a.mode : 'week';
      const main = pickMain({ tasks: allTasks(), calendar: allItems() }, w.today);
      if (mode === 'tomorrow' && main?.task && !main.done) run.move_main({});
      const { changed, stuck } = reschedule({
        mode,
        today: w.today,
        now: w.now,
        wake: day.wake,
        energy: day.energy,
        items: allItems().filter((i) => !!i.doneAt || !isDone(i, allTasks())).filter((i) => !isMedication(titleOf(i, allTasks()))),
        mainTaskId: main?.task?.id ?? null,
      });
      for (const i of changed) {
        cal.set(i.id, i);
        lines.push(`${KIND_ICON[i.kind]} ${titleOf(i, allTasks())} → ${when(i)}`);
      }
      if (stuck) no('stuck');
      else if (!lines.length) no('planFine');
    },

    focus_timer: (a) => {
      const active = w.timer.mode === 'running' || w.timer.mode === 'paused';
      if (a.action === 'stop') {
        if (!active && w.timer.mode !== 'break') return no('timerOff');
        focus = { type: 'stop' };
        lines.push('⏱️ Stop');
      } else {
        if (active) return no('timerOn');
        const minutes = Number(a.minutes) === 2 ? 2 : 25;
        const t = task(a.ref) ?? tasks.get(item(a.ref)?.taskId ?? '');
        focus = { type: 'start', minutes, taskId: t && !t.doneAt ? t.id : null };
        lines.push(`⏱️ ${minutes} min${t ? ` · ${t.title}` : ''}`);
      }
    },
  };

  let known = false;
  for (const c of calls) {
    if (!run[c.name]) continue;
    known = true;
    run[c.name](c.args);
  }
  if (!known) return { type: 'none' };

  // What is different now, row by row.
  const rows: RowChange[] = [];
  const touched = new Set<string>();
  for (const id of new Set([...w.tasks.map((t) => t.id), ...tasks.keys()])) {
    const before = w.tasks.find((t) => t.id === id) ?? null;
    const after = tasks.get(id) ?? null;
    if (before === after) continue;
    rows.push({ table: 'tasks', id, before, after });
    touched.add(id);
  }
  for (const id of new Set([...w.calendar.map((i) => i.id), ...cal.keys()])) {
    const before = w.calendar.find((i) => i.id === id) ?? null;
    const after = cal.get(id) ?? null;
    if (before === after) continue;
    rows.push({ table: 'calendar_items', id, before, after });
    touched.add((after ?? before)?.taskId ?? id); // a task and its place on the calendar are one thing
  }
  if (day !== w.day) rows.push({ table: 'day', id: 'day', before: w.day, after: day });
  return { type: 'changes', ask: deletes || touched.size > FREE_CHANGES, count: touched.size, lines, rows, focus, issues };
}

function rangeOf(scope: unknown, today: string): [string, string] | null {
  const monday = weekStart(today);
  switch (scope) {
    case 'today':
      return [today, today];
    case 'tomorrow':
      return [addDays(today, 1), addDays(today, 1)];
    case 'this_week':
      return [monday, addDays(monday, 6)];
    case 'next_week':
      return [addDays(monday, 7), addDays(monday, 13)];
    case 'all':
      return ['2000-01-01', '2099-12-31'];
    default:
      return null;
  }
}

// ---- Undo -------------------------------------------------------------------------------

const taskKey = (t: Task | null) => t && JSON.stringify([t.title, t.emoji, t.tag, t.list, !!t.doneAt, t.steps.map((s) => [s.id, s.title, s.done]).sort()]);
const itemKey = (i: PlanItem | null) => i && JSON.stringify([i.kind, i.title, i.subject, i.date, i.start, i.end, i.taskId, !!i.doneAt]);
const rowKey = (r: RowChange, side: 'before' | 'after') => {
  if (r.table === 'tasks') return taskKey(r[side]);
  if (r.table === 'calendar_items') return itemKey(r[side]);
  return r[side] && JSON.stringify([r[side].date, r[side].wake, r[side].energy]);
};

/** The rows whose `side` still is what you have now (dates written differently by the server don't matter). */
export function stillThere(rows: RowChange[], side: 'before' | 'after', now: { tasks: Task[]; calendar: PlanItem[]; day: DayLog }): RowChange[] {
  return rows.filter((r) => {
    if (r.table === 'tasks') return taskKey(now.tasks.find((t) => t.id === r.id) ?? null) === rowKey(r, side);
    if (r.table === 'calendar_items') return itemKey(now.calendar.find((i) => i.id === r.id) ?? null) === rowKey(r, side);
    return JSON.stringify([now.day.date, now.day.wake, now.day.energy]) === rowKey(r, side);
  });
}
export const reversed = (rows: RowChange[]) => rows.map((r) => ({ ...r, before: r.after, after: r.before }) as RowChange);

// ---- A plan from a photo or text --------------------------------------------------------

const KINDS: PlanKind[] = ['exam', 'event', 'study', 'task'];

/** The AI copies the words; this code reads the dates. A date that is not clearly written stays empty. */
export function toDrafts(raw: unknown, today: string, newId: () => string): DraftItem[] {
  if (!Array.isArray(raw)) return [];
  const list = raw.slice(0, 40).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  const order = findOrder(list.map((x) => cut(x.date_text, 60)));
  return list
    .map((x): DraftItem => {
      const written = cut(x.date_text, 60);
      const { date, note } = readDate(written, today, { order });
      const past = date !== null && date < today;
      const start = isTime(x.start) ? x.start : null;
      const end = start && isTime(x.end) && toMin(x.end) > toMin(start) ? x.end : null;
      return {
        key: newId(),
        on: !past,
        kind: KINDS.includes(x.kind as PlanKind) ? (x.kind as PlanKind) : 'task',
        title: cut(x.title, 200),
        subject: cut(x.subject, 60),
        date,
        start,
        end,
        written,
        note: past ? 'past' : note,
      };
    })
    .filter((d) => d.title);
}

/** The checked list, as rows to save. Only call this when no line has a blocking problem. */
export function draftRows(drafts: DraftItem[], w: World): RowChange[] {
  const rows: RowChange[] = [];
  const items: PlanItem[] = [...w.calendar];
  let room = w.maxToday - w.tasks.filter(isOpenToday).length;
  const now = new Date().toISOString();
  let sort = Date.now();
  for (const d of drafts) {
    if (!d.on) continue;
    const title = d.title.trim();
    const subject = d.subject.trim();
    let taskId: string | null = null;
    if (d.kind === 'task') {
      const today = d.date === w.today && room > 0;
      if (today) room--;
      const t: Task = {
        id: w.newId(),
        title,
        emoji: guessEmoji(title),
        tag: subject ? 'study' : guessTag(title),
        steps: [],
        list: today ? 'today' : 'someday',
        doneAt: null,
        sortOrder: sort++,
        createdAt: now,
      };
      taskId = t.id;
      rows.push({ table: 'tasks', id: t.id, before: null, after: t });
      if (!d.date) continue;
    }
    if (!d.date) continue;
    const i: PlanItem = {
      id: w.newId(),
      kind: d.kind,
      title,
      subject,
      color: colorFor(subject, items),
      date: d.date,
      start: d.start,
      end: d.end,
      taskId,
      doneAt: null,
      createdAt: now,
    };
    items.push(i);
    rows.push({ table: 'calendar_items', id: i.id, before: null, after: i });
  }
  return rows;
}

// ---- Without AI -------------------------------------------------------------------------

/** Rescheduling and "I woke up at 11, fix my day" work even when the AI is away. */
export function localCalls(text: string): Call[] {
  if (/lighter|too much today|all[eè]ge/i.test(text)) return [{ name: 'reschedule', args: { mode: 'lighter' } }];
  if (/move (today|everything|it all) to tomorrow|not today|pas aujourd/i.test(text)) return [{ name: 'reschedule', args: { mode: 'tomorrow' } }];
  if (/reschedul|replanifie|جدولة/i.test(text)) return [{ name: 'reschedule', args: { mode: 'week' } }];
  const m = /(?:woke|wake|got up|réveill|levée?|استيقظت|صحيت)[^\d]{0,25}(\d{1,2})(?:\s?[:h.]\s?(\d{2}))?\s*(am|pm)?/i.exec(text);
  if (!m) return [];
  let h = Number(m[1]);
  if (/pm/i.test(m[3] ?? '') && h < 12) h += 12;
  if (/am/i.test(m[3] ?? '') && h === 12) h = 0;
  const wake = `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`;
  if (!isTime(wake)) return [];
  const fix = /\b(fix|plan|replan|day|journée|programme|organise)|يوم|رتب/i.test(text);
  return [{ name: fix ? 'replan_day' : 'set_day', args: { wake } }];
}
export const wantsUndo = (text: string) => /^\s*(undo|undo (that|it|this)|annule[rz]?( ça)?|تراجع)\s*[.!]?\s*$/i.test(text);
