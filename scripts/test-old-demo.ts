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

assert.deepEqual(findOldDemo([...demo, mine]), ['a', 'b', 'c', 'd']);
// Your own tasks that happen to have the same names stay.
const own = [
  task('x', 'Drink a glass of water', ['Fill a glass'], '2026-12-20T08:00:00.000Z'),
  task('y', 'Tidy the desk', ['Clear the cups'], '2026-12-20T09:00:00.000Z'),
];
assert.deepEqual(findOldDemo(own), []);
console.log('All old demo checks passed');
