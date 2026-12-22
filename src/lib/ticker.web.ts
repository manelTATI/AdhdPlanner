// Browsers slow down timers in a tab you are not looking at (to one per minute). A tiny worker keeps
// ticking every second, so the time in the tab title and the end sound stay right.

/** Calls `tick` every second. Returns a stop function. */
export function startTicker(tick: () => void) {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000)'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = tick;
    return () => worker.terminate();
  } catch {
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }
}
