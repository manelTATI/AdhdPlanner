import { useEffect, useState } from 'react';

/** The time, refreshed twice a minute, so screens stay right while they are open. */
export function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    // On the whole and half minute, so a card is there when its reminder rings.
    const next = () => {
      id = setTimeout(() => {
        setNow(Date.now());
        next();
      }, 30_050 - (Date.now() % 30_000));
    };
    next();
    return () => clearTimeout(id);
  }, []);
  return now;
}
