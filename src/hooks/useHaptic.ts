import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useCallback } from 'react';

type HapticType = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

const impactMap: Record<string, Haptics.ImpactFeedbackStyle> = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
};

const notificationMap: Record<string, Haptics.NotificationFeedbackType> = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
};

function triggerHaptic(type: HapticType) {
  if (Platform.OS === 'web') return;

  if (type === 'selection') {
    Haptics.selectionAsync();
  } else if (impactMap[type]) {
    Haptics.impactAsync(impactMap[type]);
  } else if (notificationMap[type]) {
    Haptics.notificationAsync(notificationMap[type]);
  }
}

export function useHaptic() {
  const haptic = useCallback((type: HapticType = 'light') => {
    triggerHaptic(type);
  }, []);

  return haptic;
}

export { triggerHaptic };
