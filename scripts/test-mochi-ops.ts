// Checks what Mochi may do, and what it must ask first.
// Run: node --no-warnings --import ./scripts/ts-imports.mjs scripts/test-mochi-ops.ts
import assert from 'node:assert/strict';

import { draftRows, interpret, localCalls, reversed, stillThere, summarize, toDrafts, wantsUndo, type Call, type World } from '../src/data/mochiOps';
import type { PlanItem } from '../src/data/planRules';
import type { RowChange, Task } from '../src/data/store';

let n = 0;
const task = (id: string, title: string, p: Partial<Task> = {}): Task => ({ id, title, emoji: '✨', tag: 'easy', steps: [], list: 'today', doneAt: null, sortOrder: ++n, createdAt: '2026-12-20T00:00:00Z', ...p });
const item = (id: string, p: Partial<PlanItem>): PlanItem => ({ id, kind: 'event', title: id, subject: '', color: -1, date: '2026-12-25', start: null, end: null, taskId: null, doneAt: null, createdAt: '2026-12-20T00:00:00Z', ...p });
const world = (p: Partial<World> = {}): World => ({
  tasks: [
    task('T-math', 'Math homework', { tag: 'study' }),
    task('T-room', 'Tidy my room'),
    task('T-pill', 'Take Concerta 36 mg'),
    task('T-done', 'Call grandma', { doneAt: new Date(2026, 11, 25, 9).toISOString() }),
    task('T-later', 'Paint the shelf', { list: 'someday' }),
  ],
  calendar: [
    item('C-exam', { kind: 'exam', title: 'Physics exam', subject: 'Physics', color: 0, date: '2027-01-08', start: '09:00', end: '11:00' }),
    item('C-study', { kind: 'study', title: 'Physics revision', subject: 'Physics', color: 0, date: '2026-12-26', start: '10:00', end: '10:25' }),
    item('C-gym', { title: 'Gym', date: '2026-12-27', start: '18:00' }),
    item('C-dose', { title: 'Ritalin refill', date: '2026-12-26' }),
    item('C-next', { title: 'Trip', date: '2026-12-29' }),
  ],
  day: { date: '2026-12-25', wake: null, energy: 'low' },
  today: '2026-12-25',
  now: 11 * 60 + 10,
  maxToday: 5,
  timer: { mode: 'idle', title: null, minutesLeft: 0 },
  focusMinutesToday: 25,
  newId: () => `new-${++n}`,
  ...p,
});
const run = (calls: Call[], said: string[], w = world()) => {
  const o = interpret(calls, summarize(w).refs, said, 'en', w);
  assert.equal(o.type, 'changes');
  return o as Extract<typeof o, { type: 'changes' }>;
};
const call = (name: string, args: Record<string, unknown> = {}): Call => ({ name, args });

// The summary: everything Mochi needs, nothing about medication.
const { text, refs } = summarize(world());
assert.match(text, /Friday.*2026-12-25.*11:10/);
assert.match(text, /t1 "Math homework"/);
assert.match(text, /c\d exam "Physics exam" \[Physics\] 2027-01-08 09:00-11:00 \(14 days left\)/);
assert.match(text, /Energy: low/);
assert.match(text, /1 done \(Call grandma\), 25 focus minutes/);
assert.doesNotMatch(text, /concerta|ritalin|mg|pill/i);
const ref = (id: string) => Object.entries(refs).find(([, v]) => v === id)![0];

// Small things: right away.
let o = run([call('add_task', { title: 'Buy glue', list: 'today' })], ['add buy glue']);
assert.equal(o.ask, false);
assert.equal((o.rows[0].after as Task).list, 'today');
o = run([call('add_task', { title: 'History essay', date_text: 'tomorrow', subject: 'History' })], ['history essay for tomorrow']);
assert.deepEqual(o.rows.map((r) => r.table), ['tasks', 'calendar_items']);
assert.equal((o.rows[1].after as PlanItem).date, '2026-12-26');
assert.equal(o.count, 1);
// Today is full (5): it goes to Someday.
const full = world({ tasks: [1, 2, 3, 4, 5].map((i) => task(`F${i}`, `Thing ${i}`)) });
assert.equal((run([call('add_task', { title: 'One more', list: 'today' })], ['x'], full).rows[0].after as Task).list, 'someday');
// A date the AI made up is not used.
o = run([call('add_task', { title: 'Essay', date_text: '2027-01-15' })], ['I have an essay']);
assert.deepEqual([o.rows.length, o.issues], [0, ['day']]);

o = run([call('complete', { ref: ref('T-math') }), call('split', { ref: ref('T-room'), steps: ['Pick up 3 things', 'Open the window'] })], ['x']);
assert.equal(o.ask, false);
assert.ok((o.rows[0].after as Task).doneAt);
assert.equal((o.rows[1].after as Task).steps.length, 2);

// Exams never move; a study block does, and never lands on something else.
o = run([call('move', { ref: ref('C-exam'), to: 'date', date_text: 'tomorrow' })], ['move the exam to tomorrow']);
assert.deepEqual([o.rows.length, o.issues], [0, ['exam']]);
o = run([call('add_to_calendar', { title: 'Chemistry', kind: 'study', date_text: 'tomorrow', start: '10:10' })], ['study chemistry tomorrow at 10:10']);
assert.equal((o.rows[0].after as PlanItem).start, '10:35', 'moved after the other block and a break');
assert.deepEqual(run([call('edit', { ref: 't99', title: 'x' })], ['x']).issues, ['which'], 'unknown name');

// "I woke up at 11, fix my day": 2 blocks on a low-energy day, no question first, medication gets no time.
o = run([call('replan_day', { wake: '11:00' })], ['I woke up at 11, fix my day']);
assert.equal(o.ask, false);
const blocks = o.rows.filter((r) => r.table === 'calendar_items').map((r) => r.after as PlanItem);
assert.deepEqual(blocks.map((b) => `${b.title} ${b.start}`), ['Math homework 11:30', 'Tidy my room 12:10']);
assert.deepEqual(o.rows.find((r) => r.table === 'day')!.after, { date: '2026-12-25', wake: '11:00', energy: 'low' });
assert.deepEqual(run([call('replan_day')], ['fix my day']).issues, ['wake'], 'asks the time instead of guessing');

// "delete everything this week": always asks, lists everything, keeps wins, next week and Someday.
o = run([call('delete_things', { scope: 'this_week' })], ['delete everything this week']);
assert.equal(o.ask, true);
const gone = o.rows.map((r) => r.id).sort();
assert.deepEqual(gone, ['C-dose', 'C-gym', 'C-study', 'T-math', 'T-pill', 'T-room']);
assert.equal(o.lines.length, 6);
// One delete asks too, and so do more than 3 changes.
assert.equal(run([call('delete_things', { refs: [ref('T-room')] })], ['x']).ask, true);
const adds = (k: number) => Array.from({ length: k }, (_, i) => call('add_task', { title: `New ${i}`, list: 'someday' }));
assert.equal(run(adds(3), ['x']).ask, false);
assert.equal(run(adds(4), ['x']).ask, true);

// The timer.
assert.deepEqual(run([call('focus_timer', { action: 'start', minutes: 25, ref: ref('T-math') })], ['x']).focus, { type: 'start', minutes: 25, taskId: 'T-math' });
assert.deepEqual(run([call('focus_timer', { action: 'stop' })], ['x']).issues, ['timerOff']);

// Undo: rows go back; a row you changed yourself since then is left alone.
const rows: RowChange[] = [{ table: 'tasks', id: 'a', before: null, after: task('a', 'A', { createdAt: '2026-12-25T10:00:00.000Z' }) }, { table: 'tasks', id: 'b', before: null, after: task('b', 'B') }];
const now = { tasks: [task('a', 'A', { createdAt: '2026-12-25T10:00:00+00:00' }), task('b', 'B, changed')], calendar: [], day: { date: '2026-12-25', wake: null, energy: null } };
assert.deepEqual(stillThere(rows, 'after', now).map((r) => r.id), ['a']);
assert.equal(reversed(rows)[0].after, null);

// A plan: the code reads the dates, unclear ones stay empty.
const w = world();
const drafts = toDrafts(
  [
    { title: 'Maths exam', kind: 'exam', subject: 'Maths', date_text: '12/01', start: '09:00' },
    { title: 'French essay', kind: 'task', subject: 'French', date_text: '18/01' },
    { title: 'Biology', kind: 'exam', date_text: 'Friday' },
    { title: 'Old one', kind: 'task', date_text: '2026-12-01' },
    { title: '', kind: 'task' },
    'junk',
  ],
  w.today,
  w.newId,
);
assert.deepEqual(drafts.map((d) => [d.title, d.date, d.note, d.on]), [
  ['Maths exam', '2027-01-12', 'year', true],
  ['French essay', '2027-01-18', 'year', true],
  ['Biology', null, 'unclear', true],
  ['Old one', '2026-12-01', 'past', false],
]);
const made = draftRows(drafts.slice(0, 2), w);
assert.deepEqual(made.map((r) => r.table), ['calendar_items', 'tasks', 'calendar_items']);
assert.notEqual((made[0].after as PlanItem).color, (made[2].after as PlanItem).color);
assert.equal(interpret([call('propose_plan', { items: [{ title: 'X', kind: 'exam', date_text: '' }] })], {}, [], 'en', w).type, 'review');
assert.equal(interpret([call('nonsense')], {}, [], 'en', w).type, 'none');

// Without AI.
assert.deepEqual(localCalls('I woke up at 11, fix my day'), [call('replan_day', { wake: '11:00' })]);
assert.deepEqual(localCalls('je me suis réveillée à 10h30, refais ma journée'), [call('replan_day', { wake: '10:30' })]);
assert.deepEqual(localCalls('buy milk at 11'), []);
assert.ok(wantsUndo('Undo') && wantsUndo('annule !') && !wantsUndo('undo the dishes'));
console.log('All Mochi action checks passed');
