// Checks the nudge timing rules. Run: node --experimental-strip-types scripts/test-nudge-plan.ts
import assert from 'node:assert/strict';

import { planNudges, type PlanInput } from '../src/data/nudgePlan.ts';

const at = (d: string, hm: string) => new Date(`${d}T${hm}:00`).getTime();
const base: PlanInput = {
  now: at('2026-12-19', '08:30'),
  settings: { frequency: 'a_little', quietStart: '22:00', quietEnd: '08:00' },
  wins: { days: 3, tasks: 5 },
  doneToday: false,
  focusUntil: null,
  given: [],
  snoozedUntil: {},
};
const fmt = (p: ReturnType<typeof planNudges>) => p.map((n) => `${new Date(n.at).toTimeString().slice(0, 5)} ${n.kind}${n.again ? '*' : ''}`);
const today = (p: ReturnType<typeof planNudges>) => p.filter((n) => new Date(n.at).getDate() === 19);

// A little: 3 today, 3 tomorrow, at 11:00, 15:00, 19:30.
assert.deepEqual(fmt(today(planNudges(base))), ['11:00 start', '15:00 water', '19:30 wins']);
assert.equal(planNudges(base).length, 6);

// Rarely: 1 a day.
assert.deepEqual(fmt(today(planNudges({ ...base, settings: { ...base.settings, frequency: 'rarely' } }))), ['11:00 start']);

// Off: nothing.
assert.equal(planNudges({ ...base, settings: { ...base.settings, frequency: 'off' } }).length, 0);

// A task done today: no "Let's start working?" today (it comes back tomorrow).
const done = planNudges({ ...base, doneToday: true });
assert.deepEqual(fmt(today(done)), ['15:00 water', '19:30 wins']);
assert.ok(done.some((n) => n.kind === 'start' && new Date(n.at).getDate() === 20));

// No wins: no wins nudge.
assert.ok(!planNudges({ ...base, wins: { days: 0, tasks: 0 } }).some((n) => n.kind === 'wins'));

// Quiet hours covering the evening: no 19:30.
assert.deepEqual(fmt(today(planNudges({ ...base, settings: { ...base.settings, quietStart: '18:00' } }))), ['11:00 start', '15:00 water']);

// Already given 1 today on Rarely: nothing more today.
const rarely = { ...base, settings: { ...base.settings, frequency: 'rarely' as const } };
assert.equal(today(planNudges({ ...rarely, now: at('2026-12-19', '12:00'), given: [{ kind: 'start', at: at('2026-12-19', '11:00') }] })).length, 0);

// Focus running until 15:10: water waits until 15:15.
assert.deepEqual(fmt(today(planNudges({ ...base, now: at('2026-12-19', '14:50'), focusUntil: at('2026-12-19', '15:10') }))), ['15:15 water', '19:30 wins']);

// Never two within 2 hours: water given late at 18:00 → wins at 19:30 is skipped.
assert.deepEqual(
  fmt(today(planNudges({ ...base, now: at('2026-12-19', '18:05'), given: [{ kind: 'water', at: at('2026-12-19', '18:00') }] }))),
  [],
);

// Later: asked again 30 min later, not counted, and not repeated as a normal nudge.
const later = planNudges({
  ...base,
  now: at('2026-12-19', '11:02'),
  given: [{ kind: 'start', at: at('2026-12-19', '11:00') }],
  snoozedUntil: { start: at('2026-12-19', '11:32') },
});
assert.deepEqual(fmt(today(later)), ['11:32 start*', '15:00 water', '19:30 wins']);

// Later into quiet hours: dropped.
assert.equal(
  today(planNudges({ ...base, now: at('2026-12-19', '21:45'), snoozedUntil: { wins: at('2026-12-19', '22:15') } })).length,
  0,
);

// Yoga: only after 60+ focus minutes today, a few minutes later, never within 2 hours of another nudge.
const studied = { ...base, now: at('2026-12-19', '13:00'), given: [{ kind: 'start' as const, at: at('2026-12-19', '11:00') }] };
assert.deepEqual(fmt(today(planNudges({ ...studied, focusMinutesToday: 65 }))), ['13:05 yoga', '19:30 wins']);
assert.ok(!planNudges({ ...studied, focusMinutesToday: 30 }).some((n) => n.kind === 'yoga'));
// Never during Focus: waits until the round is over.
assert.equal(fmt(today(planNudges({ ...studied, focusMinutesToday: 65, focusUntil: at('2026-12-19', '13:30') })))[0], '13:35 yoga');
// Counts towards the daily limit.
assert.ok(!planNudges({ ...studied, focusMinutesToday: 65, settings: { ...base.settings, frequency: 'rarely' } }).some((n) => n.kind === 'yoga'));
// Quiet hours: no yoga.
assert.ok(!planNudges({ ...base, now: at('2026-12-19', '21:58'), focusMinutesToday: 70 }).some((n) => n.kind === 'yoga'));
// Once a day, and only today (not planned for tomorrow).
assert.ok(!planNudges({ ...studied, focusMinutesToday: 65, given: [...studied.given, { kind: 'yoga', at: at('2026-12-19', '12:50') }] }).some((n) => n.kind === 'yoga'));
assert.equal(planNudges({ ...studied, focusMinutesToday: 65 }).filter((n) => n.kind === 'yoga').length, 1);

console.log('All nudge plan checks passed');
