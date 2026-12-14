import React, { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { vehiclesApi, expiriesApi } from '../../../../src/api/vehicles';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { formatDate } from '../../../../src/utils/date';
import { Button, IconButton, Section, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { expiryTone } from '../../../../src/utils/statusTones';
import { toneColor, toneTextColor } from '../../../../src/utils/detailStatus';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type { ExpiryRow, Vehicle } from '../../../../src/types';
import { CalendarFeedShortcut } from '../../../../src/components/shared/CalendarFeedShortcut';

/**
 * Parc auto on the phone: what expires soon (RCA, ITP, rovinietă, certificat digital …) and the
 * vehicles with their next expiry. Renewing happens on the vehicle screen; adding vehicles and
 * company-level items is done on the web or through MCP.
 */
export function daysLeftText(days: number, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (days < 0) return t('vehicles.daysOverdue', { count: -days });
  if (days === 0) return t('vehicles.today');
  return t('vehicles.daysLeft', { count: days });
}

export default function VehiclesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { commonStyles } = useTheme();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const [showInactive, setShowInactive] = useState(false);

  const list = useQuery({ queryKey: ['vehicles', selectedCompanyId], queryFn: () => vehiclesApi.list().then((r) => r.data), enabled: !!selectedCompanyId });
  const upcoming = useQuery({ queryKey: ['expiries-upcoming', selectedCompanyId, 60], queryFn: () => expiriesApi.upcoming(60).then((r) => r.data), enabled: !!selectedCompanyId });

  if (list.isLoading && !list.data) return <LoadingScreen />;
  if (list.isError || !list.data) return <ErrorScreen onRetry={list.refetch} />;

  const vehicles = list.data.data.filter((v) => showInactive || v.active);
  const inactiveCount = list.data.data.filter((v) => !v.active).length;
  const rows = upcoming.data?.data ?? [];
  const counts = upcoming.data?.counts;
  const refresh = () => { list.refetch(); upcoming.refetch(); };

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<PullRefreshControl refreshing={list.isRefetching || upcoming.isRefetching} onRefresh={refresh} />}
    >
      {/* Upcoming expiries */}
      <Section title={t('vehicles.upcoming')} footer={t('vehicles.upcomingHint')} style={styles.inset} separatorInset={72}>
        {counts ? (
          <View style={styles.counts}>
            <ThemedText variant="footnote" color="error">{t('vehicles.counts.expired', { count: counts.expired })}</ThemedText>
            <ThemedText variant="footnote" color="warning">{t('vehicles.counts.due', { count: counts.due })}</ThemedText>
          </View>
        ) : null}
        {rows.length === 0 ? (
          <View style={styles.note}>
            <ThemedText variant="secondary">{t('vehicles.nothingUpcoming')}</ThemedText>
          </View>
        ) : rows.slice(0, 8).map((row) => (
          <ExpiryRowView key={row.id} row={row} onPress={row.vehicleId ? () => router.push(`/(tabs)/menu/vehicles/${row.vehicleId}` as any) : undefined} />
        ))}
      </Section>

      <CalendarFeedShortcut />

      {/* Vehicles */}
      {vehicles.length === 0 ? (
        <EmptyState icon="car-outline" title={t('vehicles.empty')} description={t('vehicles.emptyHint')} />
      ) : (
        <Section title={`${t('vehicles.title')} · ${vehicles.length}`} style={styles.inset} separatorInset={64}>
          {vehicles.map((v) => (
            <VehicleRow key={v.id} vehicle={v} next={list.data!.expiries[v.id]?.nextExpiry ?? null} onPress={() => router.push(`/(tabs)/menu/vehicles/${v.id}` as any)} />
          ))}
        </Section>
      )}
      {inactiveCount > 0 ? (
        <Button
          title={showInactive ? t('vehicles.hideInactive') : t('vehicles.showInactive', { count: inactiveCount })}
          variant="ghost"
          size="md"
          onPress={() => setShowInactive((s) => !s)}
          style={styles.toggle}
        />
      ) : null}
      <ThemedText variant="footnote" color="tertiary" style={styles.manageNote}>{t('vehicles.manageOnWeb')}</ThemedText>
    </ScrollView>
  );
}

export function ExpiryRowView({ row, onPress, onRenew, onDelete }: { row: ExpiryRow; onPress?: () => void; onRenew?: () => void; onDelete?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tone = expiryTone(row.status);
  const kindKey = `vehicles.kinds.${row.kind}`;
  const kind = t(kindKey) === kindKey ? row.kind : t(kindKey);

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && onPress ? { backgroundColor: colors.surfaceVariant } : null]}
      disabled={!onPress}
      onPress={onPress}
    >
      <View style={styles.dateCol}>
        <ThemedText variant="sectionTitle" tabular style={{ color: toneColor(colors, tone) }}>{row.expiresAt.slice(8, 10)}</ThemedText>
        <ThemedText variant="footnote" color="tertiary">{formatDate(row.expiresAt).slice(3)}</ThemedText>
      </View>
      <View style={styles.rowText}>
        <ThemedText variant="rowTitle" numberOfLines={1}>{row.label}</ThemedText>
        <ThemedText variant="footnote" numberOfLines={1}>
          {row.vehicle ? row.vehicle.displayName : t('vehicles.companyLevel')}{row.label !== kind ? ` · ${kind}` : ''}{row.number ? ` · ${row.number}` : ''}
        </ThemedText>
        <ThemedText variant="footnote" color={toneTextColor(tone)}>{daysLeftText(row.daysLeft, t)}</ThemedText>
      </View>
      {onRenew ? (
        <Button title={t('vehicles.renew')} icon="refresh-outline" variant="secondary" size="sm" onPress={onRenew} />
      ) : onPress ? <Icon name="chevron-forward" size={16} color={colors.textTertiary} /> : null}
      {onDelete ? (
        <IconButton icon="trash-outline" accessibilityLabel={t('common.delete')} onPress={onDelete} />
      ) : null}
    </Pressable>
  );
}

function VehicleRow({ vehicle, next, onPress }: { vehicle: Vehicle; next: ExpiryRow | null; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tone = next ? expiryTone(next.status) : 'neutral';

  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceVariant }]} onPress={onPress}>
      <View style={[styles.iconWrap, { backgroundColor: colors.surfaceVariant }]}>
        <Icon name="car-outline" size={18} color={toneColor(colors, tone)} />
      </View>
      <View style={styles.rowText}>
        <View style={styles.titleRow}>
          <ThemedText variant="rowTitle">{vehicle.plate}</ThemedText>
          {!vehicle.active ? <ThemedText variant="footnote" color="tertiary">{t('vehicles.inactive')}</ThemedText> : null}
        </View>
        <ThemedText variant="footnote" numberOfLines={1}>{[vehicle.make, vehicle.model, vehicle.driverName].filter(Boolean).join(' · ') || t(`vehicles.ownership.${vehicle.ownership}`)}</ThemedText>
        <ThemedText variant="footnote" color={toneTextColor(tone)} numberOfLines={1}>
          {next ? `${next.label} · ${formatDate(next.expiresAt)} · ${daysLeftText(next.daysLeft, t)}` : t('vehicles.noExpiries')}
        </ThemedText>
      </View>
      <Icon name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.md, paddingBottom: spacing.xl },
  inset: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  counts: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  note: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  toggle: { alignSelf: 'center' },
  manageNote: { textAlign: 'center', marginTop: spacing.md, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 60 },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
  dateCol: { width: 44, alignItems: 'center' },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
