import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PriceTrendItem } from '../../types';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { Icon } from '../ui/Icon';
import { Section } from '../ui/Section';
import { ThemedText, type TextColor } from '../ui/ThemedText';
import { PriceLineChart } from './charts';
import { useInsightsFormat } from './useInsightsFormat';

function directionColor(direction: PriceTrendItem['direction']): TextColor {
  return direction === 'up' ? 'error' : direction === 'down' ? 'success' : 'secondary';
}

/** Items with first and last unit price. Tapping one opens its price history. */
export function PriceTrendList({ items, footer }: { items: PriceTrendItem[]; footer?: string }) {
  const [open, setOpen] = useState<string | null>(items[0]?.hash ?? null);
  return (
    <Section footer={footer} style={styles.section}>
      {items.map((item) => (
        <PriceTrendRow
          key={item.hash}
          item={item}
          expanded={open === item.hash}
          onToggle={() => setOpen((cur) => (cur === item.hash ? null : item.hash))}
        />
      ))}
    </Section>
  );
}

function PriceTrendRow({ item, expanded, onToggle }: { item: PriceTrendItem; expanded: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const { t, money, signedPercent, monthShort, monthLong } = useInsightsFormat();
  const canExpand = item.history.length >= 2;
  const unit = item.unit ? ` / ${item.unit}` : '';
  const tone = directionColor(item.direction);
  const lineColor = item.direction === 'up' ? colors.error : item.direction === 'down' ? colors.success : colors.primary;
  const percentText = signedPercent(item.changePercent);

  return (
    <View>
      <Pressable
        onPress={canExpand ? onToggle : undefined}
        accessibilityRole={canExpand ? 'button' : undefined}
        accessibilityState={canExpand ? { expanded } : undefined}
        accessibilityLabel={`${item.name}, ${money(item.firstPrice, item.currency)} to ${money(item.lastPrice, item.currency)}${unit}, ${percentText}`}
        style={({ pressed }) => [styles.row, pressed && canExpand ? { backgroundColor: colors.surfaceVariant } : null]}
      >
        <View style={styles.main}>
          <ThemedText variant="rowTitle" numberOfLines={2}>{item.name || '-'}</ThemedText>
          <ThemedText variant="footnote" tabular style={styles.line}>
            {`${money(item.firstPrice, item.currency)} → ${money(item.lastPrice, item.currency)}${unit}`}
          </ThemedText>
          <ThemedText variant="footnote" style={{ color: colors.textTertiary }}>
            {t('insights.prices.since', { month: monthLong(item.firstMonth) })}
            {item.lastChangePercent !== null && item.lastChangePercent !== item.changePercent
              ? ` · ${t('insights.prices.lastChange', { percent: signedPercent(item.lastChangePercent) })}`
              : ''}
          </ThemedText>
        </View>
        <View style={styles.side}>
          <ThemedText variant="rowTitle" tabular color={tone}>{percentText}</ThemedText>
          {canExpand ? <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} /> : null}
        </View>
      </Pressable>
      {expanded && canExpand ? (
        <View style={styles.chart}>
          <PriceLineChart
            labels={item.history.map((h) => monthShort(h.month, true))}
            values={item.history.map((h) => Number(h.unitPrice))}
            format={(v) => money(v, item.currency)}
            color={lineColor}
            accessibilityLabel={item.name}
          />
          <ThemedText variant="footnote" style={{ color: colors.textTertiary }}>
            {t('insights.prices.historyCaption', { count: item.history.length })}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.smd },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 44 },
  main: { flex: 1 },
  line: { marginTop: 2 },
  side: { alignItems: 'flex-end', gap: spacing.xs },
  chart: { paddingHorizontal: spacing.md, paddingBottom: spacing.smd },
});
