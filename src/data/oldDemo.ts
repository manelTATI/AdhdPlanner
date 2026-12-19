// Older versions started every account with the same 4 example tasks and 120 points.
// This finds the tasks, so they can be taken out (points are never taken back). It never matches your own tasks: the title, the steps
// and the shared creation time must all be the same as the examples.
import type { Task } from './store';

const EXAMPLES: Record<string, string[]> = {
  'Revise chapter 3': ['Open the book', 'Read pages 40 to 45', 'Write 3 key points', 'Quiz myself'],
  'Reply to teacher email': ['Open the email', 'Write two lines'],
  'Drink a glass of water': ['Fill a glass'],
  'Tidy the desk': ['Clear the cups', 'Bin old papers', 'Stack the books', 'Wipe the surface', 'Put pens away'],
};

const sameWords = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

export function findOldDemo(tasks: Task[]): string[] {
  const alike = tasks.filter((t) => EXAMPLES[t.title] && sameWords(t.steps.map((s) => s.title), EXAMPLES[t.title]));
  const madeAt = (t: { createdAt: string }) => Date.parse(t.createdAt);
  // The examples were all created in the same instant; your own tasks never are.
  return alike.filter((t) => alike.filter((x) => madeAt(x) === madeAt(t)).length >= 3).map((t) => t.id);
}
