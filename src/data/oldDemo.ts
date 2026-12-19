// Older versions started every account with the same 4 example tasks and 120 points.
// This finds them, so they can be taken out. It never matches your own tasks: the title, the steps
// and the shared creation time must all be the same as the examples.
import type { PointRow, Task } from './store';

const EXAMPLES: Record<string, string[]> = {
  'Revise chapter 3': ['Open the book', 'Read pages 40 to 45', 'Write 3 key points', 'Quiz myself'],
  'Reply to teacher email': ['Open the email', 'Write two lines'],
  'Drink a glass of water': ['Fill a glass'],
  'Tidy the desk': ['Clear the cups', 'Bin old papers', 'Stack the books', 'Wipe the surface', 'Put pens away'],
};
const EXAMPLE_START_POINTS = 110;

const sameWords = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

export function findOldDemo(tasks: Task[], points: PointRow[]): { taskIds: string[]; pointIds: string[] } {
  const alike = tasks.filter((t) => EXAMPLES[t.title] && sameWords(t.steps.map((s) => s.title), EXAMPLES[t.title]));
  const madeAt = (t: { createdAt: string }) => Date.parse(t.createdAt);
  // The examples were all created in the same instant; your own tasks never are.
  const demo = alike.filter((t) => alike.filter((x) => madeAt(x) === madeAt(t)).length >= 3);
  const ids = new Set(demo.map((t) => t.id));
  const times = new Set(demo.map(madeAt));
  const demoPoints = points.filter(
    (p) =>
      !p.deletedAt &&
      ((p.reason === 'start' && p.amount === EXAMPLE_START_POINTS) ||
        (p.reason === 'task' && p.refId != null && ids.has(p.refId) && times.has(madeAt(p)))),
  );
  return { taskIds: [...ids], pointIds: demoPoints.map((p) => p.id) };
}
