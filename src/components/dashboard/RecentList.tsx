import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Section } from '../ui/Section';
import { ListRow } from '../ui/ListRow';
import { DocSubtitle } from '../ui/DocSubtitle';
import { ThemedText } from '../ui/ThemedText';
import { formatMoney } from '../../utils/money';
import { formatDate } from '../../utils/date';
import { invoiceStatusTone } from '../../utils/documentTone';
import { spacing } from '../../theme';
import type { DashboardRecentInvoice } from '../../types';

interface Props {
  title: string;
  items: DashboardRecentInvoice[];
  onItemPress?: (id: string) => void;
  onViewAll?: () => void;
}

/** Recent documents as a grouped list: party, number and date on the left, amount and status on the right. */
export function RecentList({ title, items, onItemPress, onViewAll }: Props) {
  const { t } = useTranslation();
  if (!items || items.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <ThemedText variant="sectionTitle" accessibilityRole="header">
          {title}
        </ThemedText>
        {onViewAll ? (
          <Pressable
            onPress={onViewAll}
            hitSlop={12}
            accessibilityRole="button"
            style={({ pressed }) => [styles.viewAll, pressed && { opacity: 0.6 }]}
          >
            <ThemedText variant="secondary" color="primary" style={styles.viewAllText}>
              {t('common.viewAll')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      <Section>
        {items.slice(0, 5).map((item) => {
          const counterparty = item.direction === 'incoming' ? item.senderName : item.receiverName;
          return (
            <ListRow
              key={item.id}
              title={counterparty ?? '—'}
              subtitle={<DocSubtitle number={item.number} date={formatDate(item.issueDate)} />}
              onPress={() => onItemPress?.(item.id)}
              trailing={
                <View style={styles.right}>
                  <ThemedText variant="rowTitle" tabular numberOfLines={1}>
                    {formatMoney(item.total, item.currency)}
                  </ThemedText>
                  <ThemedText variant="footnote" color={invoiceStatusTone(item.status)} style={styles.status} numberOfLines={1}>
                    {t(`documentStatus.${item.status}`)}
                  </ThemedText>
                </View>
              }
            />
          );
        })}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: spacing.md, marginTop: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginHorizontal: spacing.xs,
    marginBottom: spacing.sm,
  },
  viewAll: { minHeight: 44, justifyContent: 'center' },
  viewAllText: { fontWeight: '500' },
  right: { alignItems: 'flex-end', flexShrink: 0 },
  status: { fontWeight: '600' },
});
