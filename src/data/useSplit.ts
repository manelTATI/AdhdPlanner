// "Split it for me": ask Mochi for 3 to 6 tiny steps, and hand them out one by one so they fade in.
import { useEffect, useRef, useState } from 'react';

import { MochiError, NAP_TEXT, REFUSAL_TEXT, splitTask } from '@/services/ai';

import type { Tag } from './store';

const MESSAGES = {
  offline: 'Mochi is napping offline 😴 Add steps by hand for now.',
  login: 'Log in on the Me tab so Mochi can split tasks 🐾',
  limit: NAP_TEXT,
  refusal: REFUSAL_TEXT,
  error: 'Mochi got a little tangled 🐾 Try again?',
} as const;

export function useSplit() {
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const list = timers.current;
    return () => {
      alive.current = false;
      list.forEach(clearTimeout);
    };
  }, []);

  /** `onStep` is called once per step, 250 ms apart. Returns false if it could not split. */
  async function split(title: string, tag: Tag, onStep: (step: string, index: number) => void, onStart?: () => void) {
    if (!title.trim() || thinking) return false;
    setThinking(true);
    setMessage(null);
    try {
      const steps = await splitTask(title.trim(), tag);
      if (!alive.current) return false;
      onStart?.();
      steps.forEach((s, i) => timers.current.push(setTimeout(() => alive.current && onStep(s, i), i * 250)));
      return true;
    } catch (e) {
      if (alive.current) setMessage(MESSAGES[e instanceof MochiError ? e.kind : 'error']);
      return false;
    } finally {
      if (alive.current) setThinking(false);
    }
  }

  return { thinking, message, split };
}
