import React, { useMemo } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { spacing, borderRadius, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  autoFocus?: boolean;
}

export function SearchInput({ value, onChangeText, placeholder = 'Cauta...', accessibilityLabel, autoFocus }: Props) {
  const { colors, typography, isDark } = useTheme();
  const fill = isDark ? colors.surfaceVariant : '#e3e4ea';
  const styles = useMemo(() => createStyles(fill), [fill]);
  return (
    <View style={styles.container}>
      <Icon name="search-outline" size={18} color={colors.textSecondary} style={styles.icon} />
      <TextInput
        style={[typography.bodyLarge, styles.input]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textPlaceholder}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        autoFocus={autoFocus}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Clear"
          style={({ pressed }) => (pressed ? { opacity: 0.5 } : undefined)}
        >
          <Icon name="close-circle" size={18} color={colors.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function createStyles(fill: string) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: fill,
      borderRadius: borderRadius.input,
      marginHorizontal: spacing.md,
      marginTop: spacing.smd,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.smd,
      height: 40,
    },
    icon: { marginRight: spacing.sm },
    input: { flex: 1, paddingVertical: 0 },
  });
}
