// Checks the calendar's rules and the medication filter.
// Run: node --no-warnings --import ./scripts/ts-imports.mjs scripts/test-plan-rules.ts
import assert from 'node:assert/strict';

import { addDays, checkItem, colorFor, daysBetween, findOrder, findSlot, isDate, readDate, readSpokenDate, replan, toMin, weekStart, type PlanItem } from '../src/data/planRules';
import { isMedication, withoutMedication } from '../src/data/private';
import { threeSentences } from '../src/data/mochiWords';

const TODAY = '2026-12-25'; // a Friday
let n = 0;
const item = (p: Partial<PlanItem>): PlanItem => ({ id: `i${++n}`, kind: 'study', title: `Item ${n}`, subject: '', color: -1, date: TODAY, start: null, end: null, taskId: null, doneAt: null, createdAt: '2026-12-01T00:00:00Z', ...p });

// Real days only.
assert.ok(isDate('2028-02-29'));
for (const bad of ['2027-02-29', '2027-13-01', '2027-1-1', 'tomorrow', '', null]) assert.equal(isDate(bad), false, String(bad));
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(daysBetween(TODAY, '2027-01-08'), 14);
assert.equal(weekStart(TODAY), '2026-12-21');

// Written dates: [text, date, note]
const plan = (t: string, order: 'dmy' | 'mdy' | null = null) => readDate(t, TODAY, { order });
for (const [text, date, note] of [
  ['2027-01-12', '2027-01-12', null],
  ['12 January 2027', '2027-01-12', null],
  ['Tuesday 12 January', '2027-01-12', 'year'],
  ['Jan 12th', '2027-01-12', 'year'],
  ['12 janvier', '2027-01-12', 'year'],
  ['le 3 février 2027', '2027-02-03', null],
  ['١٢ يناير', '2027-01-12', 'year'],
  ['28 déc.', '2026-12-28', null],
  ['15/01/2027', '2027-01-15', null],
  ['15.01.2027', '2027-01-15', null],
  // Never a guess:
  ['05/01', null, 'unclear'], // 5 January or May 1st?
  ['Friday', null, 'unclear'],
  ['Monday 12 January', null, 'weekday'], // it is a Tuesday
  ['20 December', null, 'past'], // just passed, not "next December"
  ['12-14 January', null, 'unclear'],
  ['31 February 2027', null, 'unclear'],
  ['mar 12', null, 'unclear'], // March 12 or mardi 12?
  ['week 3', null, 'missing'],
  ['', null, 'missing'],
] as const) {
  assert.deepEqual(plan(text), { date, note }, text);
}
assert.equal(findOrder(['05/01', '18/01']), 'dmy');
assert.equal(findOrder(['05/01', '06/01']), null);
assert.equal(plan('05/01', 'dmy').date, '2027-01-05');
assert.equal(plan('05/01/2027', 'mdy').date, '2027-05-01');

// Spoken dates: only words the person really used.
const said = ['My math exam is next month', 'move it to Monday please', 'dentist tomorrow, demain'];
assert.equal(readSpokenDate('Monday', said, TODAY).date, '2026-12-28');
assert.equal(readSpokenDate('tomorrow', said, TODAY).date, '2026-12-26');
assert.equal(readSpokenDate('demain', said, TODAY).date, '2026-12-26');
assert.equal(readSpokenDate('2027-01-12', said, TODAY).date, null, 'a date the AI made up');
assert.equal(readSpokenDate('next month', said, TODAY).date, null);
assert.equal(readSpokenDate('Friday', ['on Friday'], TODAY).date, null, 'today is Friday: which one?');
assert.equal(readSpokenDate('next Tuesday', ['next Tuesday'], TODAY).date, null);
assert.equal(readSpokenDate('dans 3 jours', ['dans 3 jours'], TODAY).date, '2026-12-28');
assert.equal(readSpokenDate('غدا', ['غدا'], TODAY).date, '2026-12-26');

// Overlaps, breaks, 3 blocks a day.
const types = (i: Partial<PlanItem>, o: PlanItem[]) => checkItem(item(i), o, TODAY).map((p) => `${p.type}${p.blocking ? '!' : ''}`);
const block = item({ start: '10:00', end: '10:25' });
assert.deepEqual(types({ start: '10:20', end: '10:45' }, [block]), ['overlap!']);
assert.deepEqual(types({ start: '10:30', end: '10:55' }, [block]), ['break!']);
assert.deepEqual(types({ start: '10:35', end: '11:00' }, [block]), []);
assert.deepEqual(types({ start: '15:00' }, [item({}), item({}), item({})]), ['full!']);
assert.deepEqual(types({ kind: 'event', start: '09:30' }, [item({ kind: 'exam', start: '09:00', end: '11:00' })]), ['overlap']);
assert.deepEqual(types({ date: '2026-12-24' }, []), ['past!']);
assert.deepEqual(types({ start: '10:00', end: '09:00' }, []), ['time!']);
assert.equal(findSlot(25, [block], toMin('10:00')), toMin('10:35'));
assert.equal(findSlot(25, [], toMin('21:50')), null);

// One colour per subject.
const list: PlanItem[] = [];
for (const s of ['Maths', 'French', 'maths', 'Physics', 'Histoire']) list.push(item({ subject: s, color: colorFor(s, list) }));
assert.deepEqual(list.map((i) => i.color), [0, 1, 0, 2, 3]);
assert.equal(colorFor('', list), -1);

// "I woke up at 11, fix my day".
const exam = item({ kind: 'exam', title: 'Exam', start: '12:00', end: '13:00' });
const day = [item({ id: 'a', start: '08:00', end: '08:45' }), item({ id: 'b', start: '09:00', end: '09:25' }), exam, item({ id: 'c', start: '10:00', end: '10:25' })];
const make = (t: { id: string; title: string }, start: string, end: string) => item({ id: `new-${t.id}`, title: t.title, start, end, taskId: t.id });
const tasks = [1, 2, 3, 4, 5].map((i) => ({ id: `t${i}`, title: `Task ${i}` }));
let r = replan({ today: TODAY, now: toMin('11:10'), wake: '11:00', energy: null, items: day, tasks, newItem: make });
// Nothing fits between 11:30 and the exam with a break, so all of it comes after.
assert.deepEqual(r.map((i) => `${i.id} ${i.start}-${i.end}`), ['a 13:10-13:55', 'b 14:05-14:30', 'c 14:40-15:05']);
assert.ok(!r.some((i) => i.id === exam.id), 'exams never move');
const all = [exam, ...r];
for (const i of r) assert.deepEqual(checkItem(i, all.filter((o) => o !== i), TODAY), [], `${i.id} fits`);
// An empty day: at most 3 blocks, fewer when energy is low.
r = replan({ today: TODAY, now: toMin('11:10'), wake: '11:00', energy: 'okay', items: [], tasks, newItem: make });
assert.deepEqual(r.map((i) => i.start), ['11:30', '12:05', '12:40']);
r = replan({ today: TODAY, now: toMin('11:10'), wake: '11:00', energy: 'low', items: [], tasks, newItem: make });
assert.deepEqual(r.map((i) => i.start), ['11:30', '12:10']);
// Too late today: the block goes to tomorrow, nothing is lost.
r = replan({ today: TODAY, now: toMin('21:50'), wake: '11:00', energy: null, items: [item({ id: 'a', start: '10:00', end: '10:45' })], tasks: [], newItem: make });
assert.deepEqual(r.map((i) => `${i.date} ${i.start}-${i.end}`), ['2026-12-26 10:00-10:45']);

// Medication never leaves the device.
for (const t of ['take my pills', 'Ritaline 10 mg', 'Concerta at 9', 'prendre mes médicaments', '💊', 'دواء الصباح', 'refill prescription', 'take my medicine']) assert.ok(isMedication(t), t);
for (const t of ['revise medicine exam', 'call the doctor', 'spill the tea', 'read 10 pages', 'buy milk']) assert.ok(!isMedication(t), t);
assert.deepEqual(withoutMedication('I took my Concerta at 9 and I woke up at 11, fix my day'), { text: 'I woke up at 11, fix my day', removed: true });
assert.equal(withoutMedication('When should I take 20mg?').text, '');

assert.equal(threeSentences('One. Two! Three? Four. Five.'), 'One. Two! Three?');
assert.equal(threeSentences('You did it 💚 Open your book. Read one page. Then rest.'), 'You did it 💚 Open your book. Read one page.');
assert.equal(threeSentences('Great! 🐾 One. Two. Three.'), 'Great! 🐾 One. Two.');
assert.equal(threeSentences('It is 3.5 km. Go.'), 'It is 3.5 km. Go.');
console.log('All plan rules checks passed');
