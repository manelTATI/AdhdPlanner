// node --experimental-strip-types --no-warnings scripts/test-old-demo.ts
import assert from 'node:assert/strict';

import { findOldDemo } from '../src/data/oldDemo.ts';

const at = '2026-12-19T10:00:00.123Z';
const task = (id: string, title: string, steps: string[], createdAt = at) =>
  ({ id, title, createdAt, steps: steps.map((s) => ({ title: s })) }) as never;
const demo = [
  task('a', 'Revise chapter 3', ['Quiz myself', 'Open the book', 'Read pages 40 to 45', 'Write 3 key points']),
  task('b', 'Reply to teacher email', ['Open the email', 'Write two lines'], '2026-12-19T10:00:00.123+00:00'),
  task('c', 'Drink a glass of water', ['Fill a glass']),
  task('d', 'Tidy the desk', ['Clear the cups', 'Bin old papers', 'Stack the books', 'Wipe the surface', 'Put pens away']),
];
const mine = task('m', 'Water the plants', []);
const point = (id: string, reason: string, amount: number, refId: string | null, createdAt = at) =>
  ({ id, reason, amount, refId, createdAt, deletedAt: null }) as never;

const found = findOldDemo([...demo, mine], [
  point('p1', 'start', 110, null),
  point('p2', 'task', 10, 'c'),
  point('p3', 'task', 10, 'a', '2026-12-19T12:00:00.000Z'), // really earned later: keep
  point('p4', 'task', 10, 'm'),
  point('p5', 'start', 340, null), // real points from before sync: keep
]);
assert.deepEqual(found.taskIds, ['a', 'b', 'c', 'd']);
assert.deepEqual(found.pointIds, ['p1', 'p2']);
// Your own tasks that happen to have the same names stay.
const own = [
  task('x', 'Drink a glass of water', ['Fill a glass'], '2026-12-20T08:00:00.000Z'),
  task('y', 'Tidy the desk', ['Clear the cups'], '2026-12-20T09:00:00.000Z'),
];
assert.deepEqual(findOldDemo(own, []), { taskIds: [], pointIds: [] });
console.log('All old demo checks passed');
