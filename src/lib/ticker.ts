/** Calls `tick` every second. Returns a stop function. */
export function startTicker(tick: () => void) {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}
