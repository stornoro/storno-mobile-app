import React, {useEffect, useRef, useMemo } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  PanResponder,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { useTranslation } from 'react-i18next';
import { useToastStore, type Toast as ToastType } from '../../stores/toastStore';
import { spacing, borderRadius, shadows } from '../../theme';
import { ThemedText } from './ThemedText';
import { IconButton } from './IconButton';
import { useTheme } from '../../hooks/useTheme';

function ToastItem({ toast }: { toast: ToastType }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(), []);
  const ICON_MAP: Record<ToastType['type'], { name: keyof typeof Ionicons.glyphMap; fg: string; bg: string }> = {
    success: { name: 'checkmark-circle', fg: colors.onSuccessTint, bg: colors.successTint },
    error: { name: 'close-circle', fg: colors.onErrorTint, bg: colors.errorTint },
    info: { name: 'information-circle', fg: colors.onInfoTint, bg: colors.infoTint },
    warning: { name: 'warning', fg: colors.onWarningTint, bg: colors.warningTint },
  };
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const removeToast = useToastStore((s) => s.removeToast);

  const dismiss = useRef(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: -100, duration: 200, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => removeToast(toast.id));
  }).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy < -10,
      onPanResponderRelease: (_, g) => {
        if (g.dy < -20) dismiss();
      },
    }),
  ).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 80, friction: 12 }),
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(dismiss, toast.duration);
    return () => clearTimeout(timer);
  }, []);

  const icon = ICON_MAP[toast.type];

  return (
    <Animated.View
      style={[styles.toast, shadows.raised, { transform: [{ translateY }], opacity, backgroundColor: icon.bg }]}
      {...panResponder.panHandlers}
    >
      <Icon name={icon.name} size={22} color={icon.fg} style={styles.icon} />
      <View style={styles.content}>
        <ThemedText variant="rowTitle" style={{ color: icon.fg }} numberOfLines={2}>{toast.title}</ThemedText>
        {toast.message ? <ThemedText variant="footnote" style={{ color: icon.fg }} numberOfLines={3}>{toast.message}</ThemedText> : null}
      </View>
      <IconButton icon="close" size={36} onPress={dismiss} accessibilityLabel={t('common.close')} />
    </Animated.View>
  );
}

export function ToastContainer() {
  const styles = useMemo(() => createStyles(), []);
  const toasts = useToastStore((s) => s.toasts);
  const insets = useSafeAreaInsets();

  if (toasts.length === 0) return null;

  return (
    <View style={[styles.container, { top: insets.top + spacing.xs }]} pointerEvents="box-none">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </View>
  );
}

function createStyles() {
  return StyleSheet.create({
    container: {
      position: 'absolute',
      left: spacing.md,
      right: spacing.md,
      zIndex: 9999,
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.smd,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      borderRadius: borderRadius.group,
      marginBottom: spacing.xs,
    },
    icon: {
      marginRight: spacing.smd,
    },
    content: {
      flex: 1,
      marginRight: spacing.xs,
    },
  });
}
