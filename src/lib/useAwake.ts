// Keeps the screen on while `active` (breathing or stretching without touching the phone).
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

const TAG = 'adhd-planner-relax';

export function useAwake(active: boolean) {
  useEffect(() => {
    if (!active) return;
    // Some browsers say no (for example in low power mode). The exercise still works.
    const on = activateKeepAwakeAsync(TAG).catch(() => {});
    return () => {
      void on.then(() => deactivateKeepAwake(TAG)).catch(() => {});
    };
  }, [active]);
}
