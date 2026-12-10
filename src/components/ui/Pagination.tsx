import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { spacing, borderRadius, type ThemeColors, createTypography } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface PaginationProps {
  page: number;
  total: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, total, itemsPerPage, onPageChange }: PaginationProps) {
  const { colors, typography, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const totalPages = Math.ceil(total / itemsPerPage);

  if (totalPages <= 1) return null;

  const showing = Math.min(page * itemsPerPage, total);

  return (
    <View style={styles.container}>
      <Text style={typography.caption}>
        {t('common.showing')} {showing} {t('common.of')} {total}
      </Text>
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.button, page <= 1 && styles.buttonDisabled]}
          onPress={() => onPageChange(page - 1)}
          disabled={page <= 1}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-back" size={18} color={page <= 1 ? colors.textTertiary : colors.text} />
        </TouchableOpacity>
        <Text style={styles.pageText}>
          {page} / {totalPages}
        </Text>
        <TouchableOpacity
          style={[styles.button, page >= totalPages && styles.buttonDisabled]}
          onPress={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-forward" size={18} color={page >= totalPages ? colors.textTertiary : colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const typography = createTypography(colors);
  return StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    marginTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  pageText: {
    ...typography.bodySmall,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'center',
  },
});
}
