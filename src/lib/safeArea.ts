// Safe margins around the notch and the home bar. Use this instead of useSafeAreaInsets.
// In the Home Screen app on iPhone, the page draws under the clock and the notch, and the measured
// margins can come back as 0. So on notched iPhones (iPhone X and newer, e.g. 11 and 13) we never go
// below their real sizes, and give the top a little more room so nothing sits against the clock.
import { Platform } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

const NOTCH_TOP = 48; // iPhone 11: 48, iPhone 13: 47
const HOME_BAR = 34;
const TOP_ROOM = 8;

function notchedIPhoneApp(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isIPhone = /iPhone/.test(nav.userAgent);
  const homeScreen = nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
  const tall = Math.max(window.screen.width, window.screen.height) >= 812; // iPhone SE and 8 are shorter, with no notch
  return isIPhone && homeScreen && tall;
}

const NOTCHED = notchedIPhoneApp();

export function useSafeInsets(): EdgeInsets {
  const insets = useSafeAreaInsets();
  if (!NOTCHED) return insets;
  return {
    ...insets,
    top: Math.max(insets.top, NOTCH_TOP) + TOP_ROOM,
    bottom: Math.max(insets.bottom, HOME_BAR),
  };
}
