// Checks Mochi's simple rules. Run: node --experimental-strip-types scripts/test-mochi-brain.ts
import assert from 'node:assert/strict';

import { chatReply, detectLang, findIdeas, guessTag, pickStart, splitSteps } from '../src/data/mochiBrain.ts';

// Split it: 3 to 6 short steps; a different version on "Split again"; matched by words in the title.
for (const [title, tag] of [['Write history essay', 'study'], ['Reply to teacher email', 'work'], ['Tidy the desk', 'home'], ['Water plants', 'easy'], ['Prepare slides', 'work']] as const) {
  const a = splitSteps(title, tag, 0);
  const b = splitSteps(title, tag, 1);
  assert.ok(a.length >= 3 && a.length <= 6, title);
  assert.ok(a.every((s) => s.length < 50), title);
  assert.notDeepEqual(a, b, title);
}
assert.equal(splitSteps('Reply to teacher email', 'work')[0], 'Open your inbox');
assert.equal(splitSteps('Réviser le chapitre 3', 'study')[0], 'Open your notes');

// Where do I start: a started task first, then the fewest steps left; "Something else" skips.
const tasks = [
  { id: 'a', title: 'Essay', steps: [{ title: 'Open doc', done: false }, { title: 'Write', done: false }, { title: 'Save', done: false }] },
  { id: 'b', title: 'Email', steps: [{ title: 'Open inbox', done: false }] },
  { id: 'c', title: 'Revise', steps: [{ title: 'Open notes', done: true }, { title: 'Read a page', done: false }, { title: 'Quiz', done: false }] },
];
assert.deepEqual(pickStart(tasks)?.taskId, 'c');
assert.equal(pickStart(tasks)?.firstStep, 'Read a page');
assert.equal(pickStart(tasks, { avoid: ['c'] })?.taskId, 'b');
assert.equal(pickStart(tasks, { avoid: ['a', 'b', 'c'] })?.taskId, 'c'); // all skipped: start over
assert.equal(pickStart([]), null);
assert.match(pickStart(tasks, { mood: 'stressed' })!.reason, /gentle/);

// Chat: ideas from a messy list, never ones you already have; plain thoughts just get saved.
assert.deepEqual(
  findIdeas('exam friday, laundry, call grandma').map((i) => `${i.emoji} ${i.title} ${i.tag}`),
  ['📚 Exam friday study', '🧺 Laundry home', '📞 Call grandma work'],
);
assert.deepEqual(findIdeas('I need to email Sam and buy milk', ['Buy milk']).map((i) => i.title), ['Email Sam']);
assert.deepEqual(
  findIdeas('I need to finish my report and also buy a gift for my sister and call the dentist').map((i) => i.title),
  ['Finish my report', 'Buy a gift for my sister', 'Call the dentist'],
);
assert.deepEqual(findIdeas('also then I have to water the plants, plus I must rest, I want to walk').map((i) => i.title), ['Water the plants', 'Rest', 'Walk']);
// The type is guessed from the title; nothing matches: Easy.
for (const [title, tag] of [['Buy milk', 'home'], ['Pay rent', 'home'], ['Revise chapter 3', 'study'], ['Email Sam', 'work'], ['Call the bank', 'work'], ['Walk the dog', 'easy'], ['Something', 'easy'], ['', 'easy']] as const) {
  assert.equal(guessTag(title), tag, title);
}
assert.equal(chatReply('I feel weird today').ideas.length, 0);
assert.equal(chatReply('exam friday, laundry, call grandma').ideas.length, 3);
assert.match(chatReply('so stressed about everything').reply, /tiny piece/);
assert.match(chatReply('I want to die').reply, /helpline/);
assert.equal(detectLang('je dois réviser et appeler maman'), 'fr');
assert.equal(detectLang('لازم أراجع للامتحان'), 'ar');
assert.match(chatReply('réviser maths, appeler maman').reply, /Miaou/);

console.log('All Mochi brain checks passed');
