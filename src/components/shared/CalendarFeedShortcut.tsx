import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { calendarFeedApi } from '../../api/calendarFeed';
import { Icon } from '../ui/Icon';
import { Section } from '../ui/Section';
import { ListRow } from '../ui/ListRow';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

/** A grouped row that leads to the calendar subscription; shows "active" once it is on. */
export function CalendarFeedShortcut() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const feed = useQuery({ queryKey: ['calendar-feed'], queryFn: () => calendarFeedApi.get().then((r) => r.data), staleTime: 60_000 });
  const enabled = !!feed.data?.enabled;

  return (
    <Section style={styles.wrap} separatorInset={60}>
      <ListRow
        title={enabled ? t('calendarFeed.title') : t('calendarFeed.shortcut')}
        subtitle={enabled ? t('calendarFeed.enabled') : t('calendarFeed.shortcutHint')}
        leading={
          <View style={[styles.icon, { backgroundColor: colors.primaryTint }]}>
            <Icon name={enabled ? 'calendar' : 'calendar-outline'} size={18} color={colors.onPrimaryTint} />
          </View>
        }
        chevron
        onPress={() => router.push('/(tabs)/menu/settings/calendar' as any)}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
