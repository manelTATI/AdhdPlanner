// "Split it for me": tiny starter steps from simple rules (mochiBrain.ts), handed out one by one
// so they fade in. Each new split of the same task gives a different version.
import { useEffect, useRef } from 'react';

import { splitSteps } from './mochiBrain';
import type { Tag } from './store';

export function useSplit() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rounds = useRef(new Map<string, number>());

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  /** `onStep` is called once per step, 250 ms apart. Returns how many steps there are. */
  function split(title: string, tag: Tag, onStep: (step: string, index: number) => void) {
    const key = title.trim().toLowerCase();
    if (!key) return 0;
    const round = rounds.current.get(key) ?? 0;
    rounds.current.set(key, round + 1);
    const steps = splitSteps(title, tag, round);
    steps.forEach((s, i) => timers.current.push(setTimeout(() => onStep(s, i), i * 250)));
    return steps.length;
  }

  return { split };
}
