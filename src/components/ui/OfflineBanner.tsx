import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetInfo } from '@react-native-community/netinfo';
import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { useTheme } from '../../hooks/useTheme';
import { useTranslation } from 'react-i18next';
import { triggerHaptic } from '../../hooks/useHaptic';
import { useApiHealthStore } from '../../stores/apiHealthStore';

export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isConnected } = useNetInfo();
  const serverDown = useApiHealthStore((s) => s.serverDown);
  const insets = useSafeAreaInsets();
  const height = useRef(new Animated.Value(0)).current;
  const wasOffline = useRef(false);

  const isOffline = !isConnected && isConnected !== null;
  const showBanner = isOffline || (serverDown && !!isConnected);

  useEffect(() => {
    if (showBanner) {
      if (isOffline) wasOffline.current = true;
      Animated.spring(height, {
        toValue: 1,
        useNativeDriver: false,
        tension: 80,
        friction: 12,
      }).start();
    } else {
      if (wasOffline.current) {
        triggerHaptic('success');
        wasOffline.current = false;
      }
      Animated.timing(height, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [showBanner, isOffline]);

  const animatedHeight = height.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 36 + insets.bottom * 0.5],
  });

  const bgColor = isOffline ? colors.error : colors.warningTint;
  const fg = isOffline ? colors.onError : colors.onWarningTint;
  const icon = isOffline ? 'cloud-offline-outline' : 'warning-outline';
  const label = isOffline ? t('common.offline') : t('common.serverDown');

  return (
    <Animated.View style={[styles.container, { height: animatedHeight, backgroundColor: bgColor }]}>
      <View style={styles.content}>
        <Icon name={icon} size={16} color={fg} />
        <ThemedText variant="footnote" style={[styles.text, { color: fg }]}>{label}</ThemedText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  text: {
    fontWeight: '600',
  },
});
