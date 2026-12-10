import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Icon } from '../../ui/Icon';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dosareApi } from '../../../api/dosare';
import { useCompanyStore } from '../../../stores/companyStore';
import { useTheme } from '../../../hooks/useTheme';
import { spacing, borderRadius, type ThemeColors, createTypography } from '../../../theme';
import { formatDate } from '../../../utils/date';
import type { DosarActionItem } from '../../../types';

/** What the person has to do with ANAF: rejected filings, deadlines, expiring contracts, new answers. */
export function DosareActionsWidget() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const typography = useMemo(() => createTypography(colors), [colors]);
  const styles = useMemo(() => createStyles(colors), [colors]);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const { data } = useQuery({ queryKey: ['dosare-actions', selectedCompanyId], queryFn: () => dosareApi.actions().then((r) => r.data) });

  const todo: DosarActionItem[] = (data?.todo ?? []).slice(0, 5);
  const severity = (s: DosarActionItem['severity']) => (s === 'critical' ? colors.error : s === 'high' ? colors.warning : s === 'low' ? colors.textTertiary : colors.info);

  return (
    <View style={styles.card}>
      <TouchableOpacity style={styles.header} onPress={() => router.push('/(tabs)/dosare' as any)}>
        <Icon name="folder-open-outline" size={16} color={colors.textSecondary} />
        <Text style={[typography.rowTitle, { flex: 1, marginLeft: 6 }]}>{t('dashboard.widgets.dosare-actions.name')}</Text>
        <Icon name="chevron-forward" size={16} color={colors.textTertiary} />
      </TouchableOpacity>
      {todo.length === 0 ? (
        <Text style={[typography.footnote, { paddingVertical: spacing.xs }]}>{t('dashboard.widgets.dosare-actions.nothing')}</Text>
      ) : todo.map((a, i) => (
        <TouchableOpacity key={a.kind + a.id} style={[styles.row, i < todo.length - 1 && styles.border]} onPress={() => router.push((a.dosarId ? `/(tabs)/dosare/${a.dosarId}` : '/(tabs)/dosare') as any)}>
          <View style={[styles.dot, { backgroundColor: severity(a.severity) }]} />
          <View style={{ flex: 1 }}>
            <Text style={typography.bodyMedium} numberOfLines={2}>{a.title}</Text>
            <Text style={typography.footnote} numberOfLines={1}>{[a.date ? formatDate(a.date) : null, a.subtitle].filter(Boolean).join(' · ')}</Text>
          </View>
        </TouchableOpacity>
      ))}
      <Text style={[typography.footnote, { marginTop: spacing.xs }]}>
        {t('dashboard.widgets.dosare-actions.inProgress', { count: data?.inProgress.length ?? 0 })} · {t('dashboard.widgets.dosare-actions.answers', { count: data?.answers.length ?? 0 })}
      </Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: borderRadius.group, padding: spacing.md, marginBottom: spacing.sm },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 8 },
    border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
    dot: { width: 8, height: 8, borderRadius: 4 },
  });
}
