// The one main task of a day. You choose it, or the app suggests one: the closest deadline or exam first.
// Pure functions with no app imports, tested in scripts/test-mochi-ops.ts.
import { addDays, daysBetween, plain, type PlanItem } from './planRules';
import { isMedication } from './private';
import type { Task } from './store';

type Data = { tasks: Task[]; calendar: PlanItem[] };
export type MainPick = {
  /** Null when the suggestion is to revise for an exam that has no task yet. */
  task: Task | null;
  title: string;
  why: string;
  subject: string;
  chosen: boolean;
  done: boolean;
};

const newest = (a: PlanItem, b: PlanItem) => b.createdAt.localeCompare(a.createdAt);

/** The task chosen for that day, if any. */
export function chosenMain({ tasks, calendar }: Data, date: string): Task | null {
  for (const i of calendar.filter((c) => c.kind === 'main' && c.date === date).sort(newest)) {
    const t = tasks.find((x) => x.id === i.taskId);
    if (t) return t;
  }
  return null;
}

const dueIn = (n: number) => (n <= 0 ? 'For today' : n === 1 ? 'For tomorrow' : `Due in ${n} days`);
const inDays = (n: number) => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

export function pickMain(data: Data, today: string): MainPick | null {
  const { tasks, calendar } = data;
  const chosen = chosenMain(data, today);
  const pick = (task: Task, why: string, extra: Partial<MainPick> = {}): MainPick => ({ task, title: task.title, why, subject: '', chosen: false, done: !!task.doneAt, ...extra });
  if (chosen) return pick(chosen, 'The one thing that matters today', { chosen: true });

  // Not the ones already waiting for another day, and never medication.
  const waiting = new Set(calendar.filter((i) => i.kind === 'main' && i.date > today).map((i) => i.taskId));
  const open = tasks.filter((t) => !t.doneAt && !waiting.has(t.id) && !isMedication(t.title));
  const find = (id: string | null) => open.find((t) => t.id === id);
  const due = calendar
    .filter((i) => i.kind === 'task' && find(i.taskId) && i.date <= addDays(today, 14))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (due[0] && due[0].date <= addDays(today, 1)) return pick(find(due[0].taskId)!, due[0].date < today ? 'Still here, no rush' : dueIn(daysBetween(today, due[0].date)));
  const before = calendar.filter((i) => i.kind === 'main' && i.date < today && find(i.taskId)).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (before) return pick(find(before.taskId)!, 'Still here from last time, no rush');

  const exam = calendar.filter((i) => i.kind === 'exam' && !i.doneAt && i.date > today && i.date <= addDays(today, 14) && !isMedication(i.title)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (exam && (!due[0] || exam.date <= due[0].date)) {
    const name = exam.subject || exam.title;
    const key = plain(name);
    const why = `${name} exam ${inDays(daysBetween(today, exam.date))}`;
    const match = open.find((t) => plain(t.title).includes(key) || calendar.some((i) => i.taskId === t.id && i.subject && plain(i.subject) === key));
    if (match) return pick(match, why, { subject: exam.subject });
    // Revising today is done, or planned for another day: don't ask for it again.
    const had = tasks.some((t) => plain(t.title).includes(key) && (waiting.has(t.id) || (t.doneAt && daysBetween(localDay(t.doneAt), today) < 1)));
    if (!had) return { task: null, title: `Revise ${name}`, why, subject: exam.subject, chosen: false, done: false };
  }
  if (due[0]) return pick(find(due[0].taskId)!, dueIn(daysBetween(today, due[0].date)));
  const first = open.find((t) => t.list === 'today');
  return first ? pick(first, 'First on your list') : null;
}

function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Marks the task as the main one of that day: one per day, and a task waits for one day only. */
export function placeMain(calendar: PlanItem[], task: Task, date: string, today: string, id: string): { remove: PlanItem[]; add: PlanItem } {
  return {
    remove: calendar.filter((i) => i.kind === 'main' && (i.date === date || (i.taskId === task.id && i.date >= today))),
    add: { id, kind: 'main', title: task.title, subject: '', color: -1, date, start: null, end: null, taskId: task.id, doneAt: null, createdAt: new Date().toISOString() },
  };
}

/** The first day from `from` that has no main task yet. */
export function freeMainDay(data: Data, from: string): string {
  for (let d = 0; d < 14; d++) if (!chosenMain(data, addDays(from, d))) return addDays(from, d);
  return from;
}
