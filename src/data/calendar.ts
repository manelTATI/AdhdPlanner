// What the Calendar screen shows, worked out from the store.
import { chosenMain } from './mainTask';
import { addDays, daysBetween, type PlanItem } from './planRules';
import { dayKey, selectOpenToday, useStore, type State, type Task } from './store';

export type Entry = PlanItem & { emoji: string; done: boolean };
type Data = Pick<State, 'tasks' | 'calendar'>;

export const KIND: Record<PlanItem['kind'], { label: string; emoji: string }> = {
  exam: { label: 'Exam', emoji: '🎓' },
  study: { label: 'Study', emoji: '📖' },
  event: { label: 'Event', emoji: '📌' },
  task: { label: 'Task', emoji: '🗓️' },
  main: { label: 'Main task', emoji: '⭐' },
};

const byTime = (a: Entry, b: Entry) => a.date.localeCompare(b.date) || (a.start ?? '~').localeCompare(b.start ?? '~') || a.createdAt.localeCompare(b.createdAt);

/** Every item with its task's own title and done state, in order of time. */
export function entries({ tasks, calendar }: Data): Entry[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return calendar
    .filter((i) => i.kind !== 'main') // shown as the day's main task, not as an entry
    .map((i): Entry => {
      const t = i.taskId ? byId.get(i.taskId) : undefined;
      return { ...i, title: t?.title ?? i.title, emoji: t?.emoji ?? KIND[i.kind].emoji, done: !!i.doneAt || !!t?.doneAt };
    })
    .sort(byTime);
}

/** What the timer is for ("📖 Maths"), or null for just focusing. */
export function workLabel({ tasks, calendar }: Data, taskId: string | null, itemId: string | null): string | null {
  const t = tasks.find((x) => x.id === taskId && !x.doneAt);
  if (t) return `${t.emoji} ${t.title}`;
  const i = calendar.find((x) => x.id === itemId && !x.doneAt);
  return i ? `${KIND[i.kind].emoji} ${i.title}` : null;
}

/** What to give the timer for an entry: its task, or the entry itself when it has none. */
export function workOf(i: Entry): [taskId: string | null, itemId: string | null] {
  return useStore.getState().tasks.some((t) => t.id === i.taskId) ? [i.taskId, null] : [null, i.id];
}

/** Exams and events happen by themselves; study blocks and tasks are for you to start. */
export const canStart = (i: Pick<Entry, 'kind' | 'done'>) => (i.kind === 'study' || i.kind === 'task') && !i.done;

/** Done, or not done after all. An entry of a task ticks the task itself. */
export function toggleEntry(i: Entry) {
  const s = useStore.getState();
  if (i.taskId && s.tasks.some((t) => t.id === i.taskId)) {
    if (i.done) s.undoTask(i.taskId);
    else s.completeTask(i.taskId);
    return;
  }
  const before = s.calendar.find((c) => c.id === i.id);
  if (before) s.applyRows([{ table: 'calendar_items', id: i.id, before, after: { ...before, doneAt: i.done ? null : new Date().toISOString() } }]);
}

export function calendarView(data: Data, today: string) {
  const all = entries(data);
  const end = addDays(today, 7);
  const onToday = all.filter((i) => i.date === today);
  return {
    today: onToday,
    /** Open Today tasks without a place in the day yet. */
    anytime: selectOpenToday(data).filter((t: Task) => !onToday.some((i) => i.taskId === t.id)),
    week: Array.from({ length: 7 }, (_, n) => {
      const date = addDays(today, n + 1);
      return { date, items: all.filter((i) => i.date === date) };
    }),
    /** Every day that has something, up to the last one, with its main task. */
    whole: [...new Set(data.calendar.filter((i) => i.date >= today).map((i) => i.date))]
      .sort()
      .map((date) => ({ date, main: chosenMain(data, date), items: all.filter((i) => i.date === date) }))
      .filter((d) => d.main || d.items.length > 0),
    exams: all.filter((i) => i.kind === 'exam' && i.date >= today && !i.done),
    later: all.filter((i) => i.date > end && i.kind !== 'exam' && i.kind !== 'task' && !i.done),
    earlier: all.filter((i) => i.date < today && !i.done && (i.kind === 'study' || i.kind === 'task')),
  };
}

export function daysLeft(date: string, today = dayKey()) {
  const n = daysBetween(today, date);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `${n} days left`;
}

/** One short line for the Calendar row on Today: the next exam, else what is planned. */
export function calendarHint(s: Data): string {
  const today = dayKey();
  const exam = s.calendar.filter((i) => i.kind === 'exam' && i.date >= today && !i.doneAt).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (exam) return `🎓 ${exam.subject || exam.title}: ${daysLeft(exam.date, today)}`;
  const n = s.calendar.filter((i) => i.kind !== 'main' && i.date === today && !i.doneAt).length;
  return n ? `${n} planned today` : 'See your week';
}
