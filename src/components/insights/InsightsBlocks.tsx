import React from 'react';
import { StyleSheet, View } from 'react-native';
import { borderRadius, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { ThemedText, type TextColor } from '../ui/ThemedText';
import { Skeleton, SkeletonCard } from '../ui/Skeleton';
import type { InsightsTopItem } from '../../types';
import { useInsightsFormat } from './useInsightsFormat';

/** Surface card for a chart: title, one-line takeaway, the chart, a caption. */
export function InsightsCard({
  title,
  takeaway,
  detail,
  caption,
  children,
}: {
  title?: string;
  takeaway?: string;
  detail?: string;
  caption?: string;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      {title ? <ThemedText variant="rowTitle">{title}</ThemedText> : null}
      {takeaway ? <ThemedText variant="secondary" style={styles.tight}>{takeaway}</ThemedText> : null}
      {detail ? <ThemedText variant="footnote" style={styles.tight}>{detail}</ThemedText> : null}
      {children ? <View style={styles.body}>{children}</View> : null}
      {caption ? <ThemedText variant="footnote" style={[styles.tight, { color: colors.textTertiary }]}>{caption}</ThemedText> : null}
    </View>
  );
}

/** The one line to remember, on a tinted card. */
export function InsightsTakeaway({
  eyebrow,
  title,
  detail,
  tone = 'primary',
  children,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
  tone?: 'primary' | 'warning' | 'success';
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const bg = tone === 'warning' ? colors.warningTint : tone === 'success' ? colors.successTint : colors.primaryTint;
  const fg = tone === 'warning' ? colors.onWarningTint : tone === 'success' ? colors.onSuccessTint : colors.onPrimaryTint;
  return (
    <View style={[styles.card, { backgroundColor: bg }]}>
      <ThemedText variant="groupLabel" style={{ color: fg }}>{eyebrow}</ThemedText>
      <ThemedText variant="title" style={[styles.tight, { color: fg }]}>{title}</ThemedText>
      {detail ? <ThemedText variant="footnote" style={[styles.tight, { color: fg }]}>{detail}</ThemedText> : null}
      {children ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

/** Label, value and an optional line below, as a row of a grouped section. */
export function MetricRow({
  label,
  value,
  detail,
  valueColor,
  detailColor,
}: {
  label: string;
  value: string | string[];
  detail?: string;
  valueColor?: TextColor;
  detailColor?: TextColor;
}) {
  const values = Array.isArray(value) ? value : [value];
  return (
    <View style={styles.metric}>
      <ThemedText variant="secondary">{label}</ThemedText>
      {values.map((v, i) => (
        <ThemedText key={i} variant="title" tabular color={valueColor} style={i === 0 ? styles.tight : undefined}>{v}</ThemedText>
      ))}
      {detail ? <ThemedText variant="footnote" color={detailColor} style={styles.tight}>{detail}</ThemedText> : null}
    </View>
  );
}

/** Largest items with their share of the total as a thin bar. */
export function TopItemsList({ items, currency }: { items: InsightsTopItem[]; currency: string }) {
  const { colors } = useTheme();
  const { t, money, percent } = useInsightsFormat();
  return (
    <>
      {items.map((item) => (
        <View key={item.hash} style={styles.topItem}>
          <View style={styles.topLine}>
            <ThemedText variant="bodyLarge" style={styles.topName} numberOfLines={2}>{item.name || '-'}</ThemedText>
            <ThemedText variant="bodyLarge" tabular style={styles.strong}>{money(item.net, currency)}</ThemedText>
          </View>
          {item.share !== null ? (
            <View style={styles.shareLine}>
              <View style={[styles.track, { backgroundColor: colors.surfaceVariant }]}>
                <View style={[styles.fill, { backgroundColor: colors.primary, width: `${Math.max(2, Math.min(100, item.share))}%` }]} />
              </View>
              <ThemedText variant="footnote" tabular>{percent(item.share)}</ThemedText>
            </View>
          ) : null}
          {item.grouped ? (
            <ThemedText variant="footnote" style={styles.tight}>{t('insights.groupedNote', { count: item.invoiceCount })}</ThemedText>
          ) : null}
        </View>
      ))}
    </>
  );
}

export function InsightsSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.skeleton}>
      <Skeleton width="35%" height={13} style={styles.skeletonLabel} />
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Skeleton width="80%" height={20} />
        <Skeleton width="55%" height={14} style={{ marginTop: spacing.sm }} />
        <Skeleton height={110} borderRadius={borderRadius.md} style={{ marginTop: spacing.md }} />
      </View>
      <SkeletonCard lines={2} />
    </View>
  );
}

/** Sits above a card or a section, in the grouped-list label style. */
export function InsightsLabel({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <ThemedText variant="groupLabel" accessibilityRole="header" style={[styles.label, { color: colors.onGroupedSecondary }]}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: borderRadius.group, padding: spacing.md },
  tight: { marginTop: spacing.xs },
  body: { marginTop: spacing.smd },
  metric: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  topItem: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  topName: { flex: 1 },
  strong: { fontWeight: '600' },
  shareLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  label: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  skeleton: { marginTop: spacing.mdl },
  skeletonLabel: { marginBottom: spacing.sm, marginHorizontal: spacing.md },
});
