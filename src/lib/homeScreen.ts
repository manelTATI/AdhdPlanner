// Web on a phone: can this page still be added to the Home Screen, and how?
import { Platform } from 'react-native';

export type PhoneKind = 'iphone' | 'android';

/** The kind of phone, or null on a computer. */
export function phoneKind(): PhoneKind | null {
  if (Platform.OS === 'ios') return 'iphone';
  if (Platform.OS === 'android') return 'android';
  if (typeof window === 'undefined') return null;
  const nav = window.navigator;
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(nav.userAgent) ? 'android' : null;
}

/** The kind of phone, or null on a computer, in the native app, or when already opened from the Home Screen. */
export function canAddToHomeScreen(): PhoneKind | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone || window.matchMedia?.('(display-mode: standalone)').matches) return null;
  return phoneKind();
}
