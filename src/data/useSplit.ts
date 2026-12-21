// "Split it for me": Mochi's AI (Groq, through /api/chat) breaks the task into tiny steps.
// If the AI can't answer, simple rules (mochiBrain.ts) give steps instead, so it always works.
// Steps are handed out one by one so they fade in. Each new split of the same task gives a different version.
import { useEffect, useRef, useState } from 'react';

import { splitWithAi } from '@/lib/ai';

import { splitSteps } from './mochiBrain';
import type { Tag } from './store';

export function useSplit() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rounds = useRef(new Map<string, { round: number; last: string[] }>());
  const alive = useRef(true);
  const [splitting, setSplitting] = useState(false);

  useEffect(() => {
    alive.current = true;
    const list = timers.current;
    return () => {
      alive.current = false;
      list.forEach(clearTimeout);
    };
  }, []);

  /** `onStep` is called once per step, 250 ms apart. Resolves with how many steps there are. */
  async function split(title: string, tag: Tag, onStep: (step: string, index: number) => void) {
    const key = title.trim().toLowerCase();
    if (!key || splitting) return 0;
    const before = rounds.current.get(key) ?? { round: 0, last: [] };
    setSplitting(true);
    const ai = await splitWithAi(title.trim(), before.last);
    const steps = ai ?? splitSteps(title, tag, before.round);
    rounds.current.set(key, { round: before.round + 1, last: steps });
    if (alive.current) setSplitting(false);
    steps.forEach((s, i) => timers.current.push(setTimeout(() => onStep(s, i), i * 250)));
    return steps.length;
  }

  return { split, splitting };
}
