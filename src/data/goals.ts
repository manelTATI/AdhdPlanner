// How far you are with each goal: an exam, or a task with a deadline. Counted from what is really in the app:
// steps, tasks and study blocks. Pure functions with no app imports (tested in scripts/test-reminders.ts).
import { daysBetween, plain, type PlanItem } from './planRules';
import type { FocusSession, Task } from './store';

type Data = { tasks: Task[]; calendar: PlanItem[]; sessions: FocusSession[] };
export type Goal = {
  /** The calendar item. */
  id: string;
  kind: 'exam' | 'task';
  title: string;
  emoji: string;
  subject: string;
  color: number;
  date: string;
  start: string | null;
  days: number;
  done: number;
  total: number;
  /** Null when there is nothing to count yet. */
  percent: number | null;
  pomos: number;
};

const NOT_A_SUBJECT = /\b(exam|exams|examen|test|quiz|final|finals|midterm|partiel|controle|the|my)\b/g;
const subjectKey = (i: Pick<PlanItem, 'subject' | 'title'>) => plain(i.subject || i.title.toLowerCase().replace(NOT_A_SUBJECT, ' ')).replace(/\s+/g, ' ').trim();

/** Steps when it has some, else the task counts as one. */
function pieces(t: Task): [number, number] {
  const total = t.steps.length || 1;
  return [t.doneAt ? total : t.steps.filter((s) => s.done).length, total];
}

export function goalsOf({ tasks, calendar, sessions }: Data, today: string): Goal[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const blockDone = (i: PlanItem) => !!i.doneAt || !!(i.taskId && byId.get(i.taskId)?.doneAt);
  const make = (i: PlanItem, kind: Goal['kind'], linked: Task[], blocks: PlanItem[], title: string, emoji: string): Goal => {
    let done = blocks.filter(blockDone).length;
    let total = blocks.length;
    for (const t of linked) {
      const [d, n] = pieces(t);
      done += d;
      total += n;
    }
    const ids = new Set(linked.map((t) => t.id));
    return {
      id: i.id,
      kind,
      title,
      emoji,
      subject: i.subject,
      color: i.color,
      date: i.date,
      start: i.start,
      days: daysBetween(today, i.date),
      done,
      total,
      percent: total ? Math.round((done / total) * 100) : null,
      pomos: sessions.filter((s) => s.taskId && ids.has(s.taskId) && s.kind === '25' && s.minutes >= 25).length,
    };
  };

  const exams = calendar.filter((i) => i.kind === 'exam').sort((a, b) => a.date.localeCompare(b.date));
  const out: Goal[] = [];
  for (const e of exams.filter((i) => i.date >= today && !i.doneAt)) {
    const key = subjectKey(e);
    const same = key ? exams.filter((o) => subjectKey(o) === key) : [];
    const before = same.filter((o) => o.date < e.date).pop()?.date ?? '';
    // Tasks of this subject help the next exam only; ones finished before the exam was added don't count.
    const next = same.find((o) => o.date >= today && !o.doneAt)?.id === e.id;
    const linked = !next
      ? []
      : tasks.filter(
          (t) =>
            (!t.doneAt || t.doneAt >= e.createdAt) &&
            (` ${plain(t.title)} `.includes(` ${key} `) || calendar.some((i) => i.taskId === t.id && i.subject && plain(i.subject) === key)),
        );
    const ids = new Set(linked.map((t) => t.id));
    const blocks = key ? calendar.filter((i) => i.kind === 'study' && plain(i.subject) === key && i.date <= e.date && i.date > before && !(i.taskId && ids.has(i.taskId))) : [];
    out.push(make(e, 'exam', linked, blocks, e.title, '🎓'));
  }

  const seen = new Set<string>();
  for (const i of calendar.filter((c) => c.kind === 'task' && c.date >= today).sort((a, b) => a.date.localeCompare(b.date))) {
    const t = i.taskId ? byId.get(i.taskId) : undefined;
    if (!t || t.doneAt || seen.has(t.id)) continue;
    seen.add(t.id);
    const blocks = calendar.filter((c) => c.kind === 'study' && c.taskId === t.id);
    // Without steps, its study blocks show the progress; without both, there is nothing to count yet.
    const g = t.steps.length ? make(i, 'task', [t], [], t.title, t.emoji) : make(i, 'task', [], blocks, t.title, t.emoji);
    out.push({ ...g, pomos: sessions.filter((s) => s.taskId === t.id && s.kind === '25' && s.minutes >= 25).length });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
