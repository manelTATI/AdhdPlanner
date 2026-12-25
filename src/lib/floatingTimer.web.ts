// A little timer window that stays on top of your other apps (Document Picture-in-Picture).
// Only some computer browsers have it; everywhere else the button is hidden.
import { formatClock, timeLeft, useClock, useFocus } from '@/data/focus';
import { colors } from '@/theme';

type PiP = { requestWindow: (o: { width: number; height: number }) => Promise<Window> };
const pip = () => (typeof window === 'undefined' ? undefined : (window as unknown as { documentPictureInPicture?: PiP }).documentPictureInPicture);

export const canFloat = () => !!pip();

/** Must come from a tap. */
export async function openFloatingTimer(): Promise<boolean> {
  try {
    const w = await pip()!.requestWindow({ width: 260, height: 170 });
    const doc = w.document;
    doc.title = 'Focus timer';
    doc.body.style.cssText = `margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:${colors.bg};color:${colors.text};font-family:Nunito,system-ui,sans-serif;font-weight:800`;
    const label = doc.createElement('div');
    label.style.cssText = `font-size:14px;color:${colors.textSoft}`;
    const time = doc.createElement('div');
    time.style.cssText = 'font-size:44px;line-height:1;font-variant-numeric:tabular-nums';
    const button = doc.createElement('button');
    button.style.cssText = `border:0;border-radius:999px;min-height:40px;padding:0 22px;background:${colors.yellow};color:${colors.bg};font:inherit;font-size:15px;cursor:pointer`;
    doc.body.append(label, time, button);

    const now = () => {
      const f = useFocus.getState();
      switch (f.mode) {
        case 'running':
          return { label: '🌱 Focus', action: 'Pause', run: f.pause };
        case 'paused':
          return { label: 'Paused', action: 'Keep going', run: f.resume };
        case 'break':
          return { label: '🍵 Break', action: 'End break', run: f.backToIdle };
        case 'started':
          return { label: 'Nice, you started! 🌱', action: 'Keep going', run: f.keepGoing };
        default:
          return { label: 'Ready when you are 💚', action: 'Start 25 min', run: () => f.start(25) };
      }
    };
    const draw = () => {
      const v = now();
      const f = useFocus.getState();
      label.textContent = v.label;
      button.textContent = v.action;
      time.textContent = f.mode === 'idle' ? '25:00' : formatClock(timeLeft(f, useClock.getState().now));
    };
    button.onclick = () => now().run();
    const stops = [useFocus.subscribe(draw), useClock.subscribe(draw)];
    w.addEventListener('pagehide', () => stops.forEach((stop) => stop()));
    draw();
    return true;
  } catch {
    return false; // the browser said no: the timer in the app still works
  }
}
