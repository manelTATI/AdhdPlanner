// Web only: shows the time left in the browser tab, so you can see it while you are on another tab.
import { Platform } from 'react-native';

let normal = '';
let ours: string | null = null;

/** Shows `text` as the tab title; null puts the normal title back. */
export function setTabTitle(text: string | null) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.title !== ours) normal = document.title; // the app changed it (new page): remember that one
  if (text == null && ours == null) return;
  document.title = text ?? normal;
  ours = text;
}
