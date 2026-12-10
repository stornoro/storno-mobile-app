import React from 'react';
import { StyleSheet } from 'react-native';
import { Image, type ImageStyle } from 'expo-image';
import { useWhiteLabel } from '../../hooks/useWhiteLabel';
import { useAuthStore } from '../../stores/authStore';
import { getApiBaseUrl } from '../../utils/constants';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  style?: ImageStyle;
}

const SIZES = {
  sm: { width: 36, height: 19 },
  md: { width: 56, height: 29 },
  lg: { width: 80, height: 42 },
} as const;

export function AppLogo({ size = 'md', style }: AppLogoProps) {
  const { logoUrl } = useWhiteLabel();
  const token = useAuthStore((s) => s.token);

  const source = logoUrl && token
    ? { uri: `${getApiBaseUrl()}${logoUrl}`, headers: { Authorization: `Bearer ${token}` } }
    : require('../../../assets/images/logo.png');

  return (
    <Image
      source={source}
      style={[styles.logo, SIZES[size], style]}
      contentFit="contain"
    />
  );
}

const styles = StyleSheet.create({
  logo: {},
});
