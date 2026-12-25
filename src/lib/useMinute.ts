import { useEffect, useState } from 'react';

/** The time, refreshed twice a minute, so screens stay right while they are open. */
export function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
