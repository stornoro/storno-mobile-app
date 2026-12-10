import React from 'react';
import { ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { iconSizes } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export interface ActionButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'default' | 'primary' | 'destructive';
  /** Kept for old call sites. Groups are separated by placing the row in its own Section. */
  separated?: boolean;
}

/** Action row for a Section: leading icon, label, spinner while busy, chevron. */
export function ActionButton({ icon, label, onPress, loading, disabled, variant = 'default' }: ActionButtonProps) {
  const { colors } = useTheme();
  const destructive = variant === 'destructive';
  const tint = destructive ? colors.error : colors.primary;
  const inactive = !!loading || !!disabled;

  return (
    <ListRow
      title={label}
      destructive={destructive}
      leading={
        loading ? (
          <ActivityIndicator size="small" color={tint} />
        ) : (
          <Icon name={icon} size={iconSizes.md} color={tint} />
        )
      }
      chevron={!destructive}
      disabled={inactive}
      onPress={onPress}
      accessibilityLabel={label}
      style={{ minHeight: 48 }}
    />
  );
}
