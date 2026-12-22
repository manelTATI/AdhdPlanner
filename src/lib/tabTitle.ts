// Web only: the browser tab shows the time left after the app name, so you can see it from another tab.
import { Platform } from 'react-native';

const APP_NAME = 'ADHD Planner';

/** "ADHD Planner 23:12", or just "ADHD Planner" when there is no time to show. */
export function setTabTitle(time: string | null) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const title = time ? `${APP_NAME} ${time}` : APP_NAME;
  if (document.title !== title) document.title = title;
}
