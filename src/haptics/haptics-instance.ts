import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { createHapticsService, type HapticCue, type HapticsService } from './haptics-service';

function triggerNativeHaptic(cue: HapticCue): Promise<void> {
  if (Platform.OS === 'android') {
    switch (cue) {
      case 'select':
        return Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick);
      case 'place':
        return Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
      case 'clear':
        return Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
      case 'invalid':
        return Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject);
      case 'gameOver':
        return Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press);
      case 'button':
        return Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Keyboard_Tap);
    }
  }

  switch (cue) {
    case 'select':
      return Haptics.selectionAsync();
    case 'place':
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    case 'clear':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case 'invalid':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    case 'gameOver':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    case 'button':
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

export const hapticsService: HapticsService = createHapticsService({
  trigger: triggerNativeHaptic,
});
