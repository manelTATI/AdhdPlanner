// Little physical "you did it" buzzes. Never throw: feedback is a bonus, not a feature.
// Android: the docs recommend performAndroidHapticsAsync over the older Vibrator-based calls.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

function safely(run: () => Promise<void>) {
  run().catch(() => {});
}

/** Ticking off a step. */
export function stepTick() {
  safely(() =>
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Toggle_On)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  );
}

/** Finishing a task or a focus round. */
export function celebrate() {
  safely(() =>
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  );
}
