// Saves what Mochi does. Small things happen right away and get an Undo button; deleting, or changing more
// than 3 things, waits for your yes. The checks themselves are in mochiOps.ts and planRules.ts.
import { formatClock, MIN, timeLeft, useFocus } from './focus';
import { pickMain, placeMain } from './mainTask';
import { interpret, reversed, stillThere, summarize, type Call, type Outcome, type Refs, type World } from './mochiOps';
import { words, type Lang } from './mochiWords';
import {
  dayKey,
  MAX_TODAY,
  newId,
  selectDay,
  selectOpenToday,
  useStore,
  type DraftItem,
  type FocusChange,
  type MochiCard,
  type RowChange,
} from './store';

type ChangesCard = Extract<MochiCard, { kind: 'changes' }>;

/** Everything the rules look at, as it is right now. */
export function worldNow(): World {
  const s = useStore.getState();
  const f = useFocus.getState();
  const now = new Date();
  const today = dayKey(now);
  return {
    tasks: s.tasks,
    calendar: s.calendar,
    day: selectDay(s),
    today,
    now: now.getHours() * 60 + now.getMinutes(),
    maxToday: MAX_TODAY,
    timer: {
      mode: f.mode,
      title: s.tasks.find((t) => t.id === f.taskId)?.title ?? null,
      minutesLeft: Math.ceil(timeLeft(f, now.getTime()) / MIN),
    },
    focusMinutesToday: s.sessions.filter((x) => dayKey(x.finishedAt) === today).reduce((n, x) => n + x.minutes, 0),
    newId,
  };
}

export const mochiSummary = () => summarize(worldNow());

/** Do (or ask about) what the AI wants. Gives back the words for the message; the card goes under it. */
export function runCalls(messageId: string, calls: Call[], refs: Refs, said: string[], lang: Lang): string | null {
  const outcome = interpret(calls, refs, said, lang, worldNow());
  return showOutcome(messageId, outcome, lang);
}

function showOutcome(messageId: string, o: Outcome, lang: Lang): string | null {
  const W = words(lang);
  if (o.type === 'none') return null;
  const { putCard } = useStore.getState();
  if (o.type === 'review') {
    putCard(messageId, { kind: 'review', items: o.items });
    return W.review(o.items.length);
  }
  const issues = o.issues.map((i) => W.issue[i]);
  if (!o.rows.length && !o.focus) return issues.slice(0, 2).join(' ') || W.issue.nothing;
  const card: ChangesCard = { kind: 'changes', state: 'ask', lines: o.lines, rows: o.rows, focus: o.focus };
  if (o.ask) {
    putCard(messageId, card);
    return [W.ask(o.count), ...issues.slice(0, 1)].join(' ');
  }
  putCard(messageId, apply(card));
  // One next step: a question if something was unclear, else the first thing to do.
  return [W.done, issues[0] ?? nextStep(lang)].filter(Boolean).join(' ');
}

function apply(card: ChangesCard): ChangesCard {
  if (card.rows.length) useStore.getState().applyRows(card.rows);
  return { ...card, state: 'done', focus: card.focus && runFocus(card.focus) };
}

/** Starts or stops the timer. Stopping remembers where it was, so it can go on. */
function runFocus(change: FocusChange): FocusChange {
  const f = useFocus.getState();
  if (change.type === 'start') {
    f.pickTask(change.taskId);
    f.start(change.minutes);
    return change;
  }
  if (f.mode === 'break') {
    f.backToIdle();
    return { type: 'stop' };
  }
  if (f.mode !== 'running' && f.mode !== 'paused') return { type: 'stop' };
  const was = { kind: f.kind, taskId: f.taskId, remainingMs: timeLeft(f, Date.now()) };
  const before = useStore.getState().sessions.length;
  f.stopEarly();
  const { sessions } = useStore.getState();
  return { type: 'stop', was: { ...was, sessionId: sessions.length > before ? sessions[sessions.length - 1].id : null } };
}

function undoFocus(change: FocusChange) {
  const f = useFocus.getState();
  if (change.type === 'start') {
    // Nothing is counted: it never should have started.
    if (f.mode === 'running' || f.mode === 'paused') f.backToIdle();
    return;
  }
  if (!change.was || f.mode === 'running' || f.mode === 'paused') return;
  if (change.was.sessionId) useStore.getState().removeSession(change.was.sessionId);
  useFocus.setState({ mode: 'running', kind: change.was.kind, taskId: change.was.taskId, endsAt: Date.now() + change.was.remainingMs, remainingMs: null });
}

/** "Yes" on a question. Returns a message when things changed since the question was asked. */
export function confirmCard(messageId: string, lang: Lang = 'en'): string | null {
  const s = useStore.getState();
  const card = s.cards[messageId];
  if (card?.kind !== 'changes' || card.state !== 'ask') return null;
  const rows = card.rows.filter((r) => r.table !== 'day');
  if (stillThere(rows, 'before', { tasks: s.tasks, calendar: s.calendar, day: selectDay(s) }).length < rows.length) {
    s.putCard(messageId, { ...card, state: 'cancelled' });
    return words(lang).changedSince;
  }
  s.putCard(messageId, apply(card));
  return null;
}

export function cancelCard(messageId: string) {
  const { cards, putCard } = useStore.getState();
  const card = cards[messageId];
  if (card?.kind === 'changes' && card.state === 'ask') putCard(messageId, { ...card, state: 'cancelled' });
}

/** Undo: everything goes back, except what you changed yourself since then. */
export function undoCard(messageId: string, lang: Lang = 'en'): string | null {
  const s = useStore.getState();
  const card = s.cards[messageId];
  if (card?.kind !== 'changes' || card.state !== 'done') return null;
  const same = stillThere(card.rows, 'after', { tasks: s.tasks, calendar: s.calendar, day: selectDay(s) });
  s.applyRows(reversed(same), true);
  if (card.focus) undoFocus(card.focus);
  useStore.getState().putCard(messageId, { ...card, state: 'undone' });
  return same.length < card.rows.length ? words(lang).undonePart : words(lang).undone;
}

/** Typing "undo" takes back Mochi's last change. */
export function undoLast(lang: Lang): string {
  const s = useStore.getState();
  const last = [...s.chat].reverse().find((m) => {
    const c = s.cards[m.id];
    return c?.kind === 'changes' && c.state === 'done';
  });
  return (last && undoCard(last.id, lang)) || words(lang).nothingToUndo;
}

/** Save changes made by hand (the Calendar, or a checked plan) with the same Undo. */
export function saveRows(cardId: string, rows: RowChange[], lines: string[]) {
  useStore.getState().putCard(cardId, apply({ kind: 'changes', state: 'ask', lines, rows, focus: null }));
}

export const saveDraftList = (cardId: string, items: DraftItem[]) => useStore.getState().putCard(cardId, { kind: 'review', items });

/** Make a task today's main task (from the card on Today). It comes to Today when there is room. */
export function chooseMain(taskId: string) {
  const s = useStore.getState();
  const t = s.tasks.find((x) => x.id === taskId);
  if (!t) return;
  const today = dayKey();
  const { remove, add } = placeMain(s.calendar, t, today, today, newId());
  const rows: RowChange[] = remove.map((i) => ({ table: 'calendar_items', id: i.id, before: i, after: null }));
  rows.push({ table: 'calendar_items', id: add.id, before: null, after: add });
  if (t.list === 'someday' && !t.doneAt && selectOpenToday(s).length < MAX_TODAY) rows.push({ table: 'tasks', id: t.id, before: t, after: { ...t, list: 'today' } });
  s.applyRows(rows);
}

/** Keeps the suggestion as today's main task, and makes the task when it is only an idea ("Revise Physics"). */
export function acceptMain(): string | null {
  const s = useStore.getState();
  const main = pickMain(s, dayKey());
  if (!main) return null;
  let id = main.task?.id ?? null;
  if (!id) {
    const list = selectOpenToday(s).length < MAX_TODAY ? 'today' : 'someday';
    const r = s.addTask({ title: main.title, emoji: '📚', tag: 'study', steps: [], list });
    if (!r.ok) return null;
    id = r.id;
  }
  if (!main.chosen) chooseMain(id);
  return id;
}

/** The next study block today, or the first open task. */
export function nextStep(lang: Lang): string {
  const w = worldNow();
  const W = words(lang);
  if (w.timer.mode === 'running') return `⏱️ ${formatClock(timeLeft(useFocus.getState(), Date.now()))}`;
  const block = w.calendar
    .filter((i) => i.kind === 'study' && i.date === w.today && !i.doneAt && i.start && i.start >= `${String(Math.floor(w.now / 60)).padStart(2, '0')}:${String(w.now % 60).padStart(2, '0')}`)
    .sort((a, b) => a.start!.localeCompare(b.start!))
    .find((i) => !i.taskId || w.tasks.some((t) => t.id === i.taskId && !t.doneAt));
  if (block) return W.next(w.tasks.find((t) => t.id === block.taskId)?.title ?? block.title, block.start);
  const first = selectOpenToday(useStore.getState())[0];
  return first ? W.next(first.title, null) : '';
}
