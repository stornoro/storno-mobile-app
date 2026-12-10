import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../../ui/Icon';
import { ThemedText } from '../../ui/ThemedText';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../hooks/useTheme';
import { spacing, borderRadius } from '../../../theme';
import { timeAgo } from '../../../utils/date';

interface Props {
  syncStatus?: { syncEnabled: boolean; hasValidToken: boolean } | null;
  lastSyncedAt: string | null;
  syncEnabled: boolean;
  onPress: () => void;
}

/** One tappable row: a tinted tile, the state, and the action word on the right when there is one. */
export function SyncStatusWidget({ syncStatus, lastSyncedAt, syncEnabled, onPress }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  let icon: keyof typeof Ionicons.glyphMap = 'sync-outline';
  let text = '';
  let action = '';
  let tile: string = colors.surfaceVariant;
  let tileIcon: string = colors.onGroupedSecondary;

  if (!syncEnabled || !syncStatus?.syncEnabled) {
    icon = 'pause-circle-outline';
    text = t('dashboard.syncDisabled');
    action = t('dashboard.enableSync');
    tile = colors.warningTint;
    tileIcon = colors.onWarningTint;
  } else if (syncStatus && !syncStatus.hasValidToken) {
    icon = 'warning-outline';
    text = t('dashboard.tokenExpired');
    action = t('dashboard.reconnect');
    tile = colors.warningTint;
    tileIcon = colors.onWarningTint;
  } else if (lastSyncedAt) {
    text = `${t('dashboard.lastSync')}: ${timeAgo(lastSyncedAt)}`;
  }

  if (!text) return null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={action ? `${text}. ${action}` : text}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceVariant : colors.surface }]}
    >
      <View style={[styles.tile, { backgroundColor: tile }]}>
        <Icon name={icon} size={16} color={tileIcon} />
      </View>
      <ThemedText variant="secondary" style={styles.text} numberOfLines={1}>
        {text}
      </ThemedText>
      {action ? (
        <ThemedText variant="secondary" color="primary" style={styles.action}>
          {action}
        </ThemedText>
      ) : (
        <Icon name="chevron-forward" size={16} color={colors.textTertiary} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.smd,
    minHeight: 52,
    marginHorizontal: spacing.md,
    marginTop: spacing.smd,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.group,
  },
  tile: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, fontWeight: '600' },
  action: { fontWeight: '600' },
});
