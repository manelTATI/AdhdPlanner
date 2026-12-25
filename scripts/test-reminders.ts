// Checks goal progress, reminders and the calendar file.
// Run: node --no-warnings --import ./scripts/ts-imports.mjs scripts/test-reminders.ts
import assert from 'node:assert/strict';

import { goalsOf } from '../src/data/goals';
import type { PlanItem } from '../src/data/planRules';
import { calendarFile, dueNow, entriesNow, momentOf, planCalendar, planDeadlines, planReminders, slotsOn, weekOf, type Reminder } from '../src/data/reminderRules';
import type { Task } from '../src/data/store';

const today = '2026-12-25'; // a Friday
const at = momentOf;
const hm = (t: number) => { const d = new Date(t); return `${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const iso = '2026-12-20T08:00:00.000Z';
const task = (id: string, title: string, done: boolean[] = [], doneAt: string | null = null): Task =>
  ({ id, title, emoji: '✨', tag: 'study', list: 'today', doneAt, sortOrder: 1, createdAt: iso, steps: done.map((d, n) => ({ id: `${id}${n}`, title: 's', done: d, doneAt: null, scored: false, createdAt: iso })) }) as Task;
const item = (id: string, p: Partial<PlanItem>): PlanItem => ({ id, kind: 'study', title: id, subject: '', color: 0, date: today, start: null, end: null, taskId: null, doneAt: null, createdAt: iso, ...p });

// ---- Progress ----
const calendar = [
  item('old', { kind: 'exam', subject: 'Maths', date: '2026-12-10' }),
  item('oldBlock', { subject: 'Maths', date: '2026-12-09', doneAt: iso }),
  item('E', { kind: 'exam', title: 'Maths exam', subject: 'Maths', date: '2026-12-28' }),
  item('B1', { subject: 'maths', date: '2026-12-24', doneAt: iso }),
  item('B2', { subject: 'Maths', date: '2026-12-26' }),
  item('H', { kind: 'exam', title: 'History', date: '2027-01-10' }),
  item('D', { kind: 'task', taskId: 'essay', date: '2026-12-26' }),
  item('gone', { kind: 'task', taskId: 'finished', date: '2026-12-27' }),
];
const tasks = [task('hw', 'Maths homework', [true, false]), task('essay', 'French essay', [true, true, true, false]), task('finished', 'Done one', [], iso), task('aftermath', 'Aftermaths film')];
const sessions = [{ id: 's', taskId: 'hw', minutes: 25, kind: '25' as const, finishedAt: iso }, { id: 's2', taskId: 'hw', minutes: 9, kind: '25' as const, finishedAt: iso }];
const goals = goalsOf({ tasks, calendar, sessions }, today);
assert.deepEqual(goals.map((g) => [g.title, g.days, g.done, g.total, g.percent]), [
  ['French essay', 1, 3, 4, 75],
  ['Maths exam', 3, 2, 4, 50], // 1 of 2 blocks + 1 of 2 steps; the block of the old exam is not counted
  ['History', 16, 0, 0, null],
]);
assert.equal(goals[1].pomos, 1, 'only full pomodoros');

// ---- What is due ----
const since = at('2026-12-20', '00:00');
const pill: Reminder = { id: 'p', kind: 'medicine', title: 'Concerta', times: ['08:00', '20:00'], days: [], since };
const bins: Reminder = { id: 'b', kind: 'chore', title: 'Take out the bins', times: ['18:00'], days: [1, 5], since };
const reminders = [pill, bins];
const none = { reminders, ticks: {}, laters: {} };
assert.equal(slotsOn(reminders, '2026-12-26').length, 2, 'no bins on Saturday');
const nine = at(today, '09:00');
assert.deepEqual(dueNow(none, nine).map((s) => s.key), ['p|2026-12-25|08:00']);
assert.deepEqual(dueNow({ ...none, ticks: { 'p|2026-12-25|08:00': iso } }, nine), []);
assert.deepEqual(dueNow({ ...none, laters: { 'p|2026-12-25|08:00': nine + 1000 } }, nine), [], 'in 30 min: quiet for now');
assert.equal(dueNow({ ...none, laters: { 'p|2026-12-25|08:00': nine + 1000 } }, nine + 2000).length, 1, 'then it is back');
assert.deepEqual(dueNow({ ...none, reminders: [{ ...pill, since: nine }] }, nine), [], 'a time before it was added is not missed');
assert.deepEqual(dueNow({ ...none, reminders: [{ ...pill, times: ['23:50'] }] }, at(today, '00:20')).map((s) => s.date), ['2026-12-24'], 'late evening stays past midnight');
assert.deepEqual(weekOf(bins, { 'b|2026-12-21|18:00': iso }, at(today, '19:00')), { done: 1, total: 2 });

// ---- Notifications ----
let rings = planReminders(none, nine, null);
assert.deepEqual(rings.slice(0, 5).map((r) => hm(r.at)), ['25 18:00', '25 19:00', '25 20:00', '25 20:10', '25 20:30']);
assert.ok(rings.some((r) => hm(r.at) === '31 20:00'), 'a week ahead');
assert.ok(rings.length <= 50);
assert.ok(!JSON.stringify(rings).includes('Concerta'), 'a locked screen never names a medicine');
rings = planReminders({ ...none, ticks: { 'b|2026-12-25|18:00': iso, 'p|2026-12-25|20:00': iso } }, nine, null);
assert.equal(hm(rings[0].at), '26 08:00', 'ticked: no more rings today');
rings = planReminders({ reminders: [bins, { ...pill, times: ['18:00'] }], ticks: {}, laters: {} }, at(today, '17:50'), at(today, '18:15'));
assert.deepEqual(rings.slice(0, 2).map((r) => [hm(r.at), r.title.slice(0, 2)]), [['25 18:00', '💊'], ['25 18:10', '💊']], 'medicine never waits for Focus');
assert.equal(hm(rings.find((r) => r.title.includes('bins'))!.at), '25 18:16', 'chores do');

// ---- Deadlines: 7, 3, 1 day before and the day itself ----
const awake = () => false;
const d = planDeadlines(goals, nine, awake, '08:00');
assert.deepEqual(d.map((r) => [hm(r.at), r.title]), [
  ['25 10:00', '📅 2 deadlines are close'],
  ['26 10:00', '📅 French essay: today'],
  ['27 10:00', '🎓 Maths exam: tomorrow'],
  ['28 10:00', '🎓 Maths exam: today'],
]);
assert.equal(hm(planDeadlines(goals, nine, () => true, '11:30')[0].at), '25 11:30', 'after quiet hours');

// ---- Calendar entries ring at their own time ----
const entry = (id: string, p: Partial<PlanItem>, done = false) => ({ ...item(id, p), emoji: '📖', done });
const plan = [
  entry('Maths', { start: '10:00', end: '10:25' }),
  entry('Exam', { kind: 'exam', start: '14:00' }),
  entry('Dentist', { kind: 'event', start: '09:10' }),
  entry('Finished', { start: '11:00' }, true),
  entry('No time', {}),
  entry('Next month', { date: '2027-01-20', start: '10:00' }),
  entry('c', { title: 'Take Concerta', kind: 'event', start: '20:00' }),
];
const calls = planCalendar(plan, nine, null);
assert.deepEqual(calls.map((r) => hm(r.at)), ['25 09:10', '25 10:00', '25 13:00', '25 19:45'], 'event 15 min and exam 1 hour before; too late for that: at the start');
assert.ok(!JSON.stringify(calls).includes('Concerta'));
assert.deepEqual(planCalendar(plan, nine, at(today, '10:10')).map((r) => hm(r.at)), ['25 09:10', '25 10:11', '25 13:00', '25 19:45'], 'study waits for Focus');
assert.deepEqual(entriesNow(plan, at(today, '10:05')).map((i) => i.id), ['Maths', 'Dentist']);
assert.deepEqual(entriesNow(plan, at(today, '10:25')).map((i) => i.id), [], 'over: gone');
const planFile = calendarFile([], [], nine, plan);
assert.equal(planFile.match(/BEGIN:VEVENT/g)!.length, 5);
assert.ok(planFile.includes('TRIGGER:-PT60M') && !planFile.includes('Concerta') && !planFile.includes('Finished'));

// ---- Calendar file ----
const ics = calendarFile([pill, { ...bins, title: 'Bins; paper, glass' }], goals, nine);
assert.ok(!ics.includes('Concerta'));
assert.ok(ics.includes('DTSTART:20261225T080000\r\n') && ics.includes('RRULE:FREQ=DAILY'));
assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,FR') && ics.includes('Bins\\; paper\\, glass'));
assert.equal(ics.match(/BEGIN:VEVENT/g)!.length, ics.match(/END:VEVENT/g)!.length);
assert.equal(ics.match(/SUMMARY:.*Maths exam/g)!.length, 3);
assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'no line is too long');
console.log('All reminder checks passed');
