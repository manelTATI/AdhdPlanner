// Keeps the screen on while `active` (breathing, stretching, or a timer that must ring).
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useId } from 'react';
import { AppState } from 'react-native';

export function useAwake(active: boolean) {
  const tag = useId(); // two screens can ask at the same time
  useEffect(() => {
    if (!active) return;
    // Some browsers say no (for example in low power mode). The exercise still works.
    let on = activateKeepAwakeAsync(tag).catch(() => {});
    // Browsers let go of the screen when you leave the page: ask again when you are back.
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') on = activateKeepAwakeAsync(tag).catch(() => {});
    });
    return () => {
      back.remove();
      void on.then(() => deactivateKeepAwake(tag)).catch(() => {});
    };
  }, [active, tag]);
}
