import React, { useState, useEffect, useCallback } from 'react';
import { View, SectionList, StyleSheet, ActivityIndicator } from 'react-native';
import { Switch } from '../../../../src/components/ui/Switch';
import { useTranslation } from 'react-i18next';
import { notificationApi } from '../../../../src/api/notifications';
import { authApi } from '../../../../src/api/auth';
import { useAuthStore } from '../../../../src/stores/authStore';
import { spacing, borderRadius } from '../../../../src/theme';
import { ListRow, Section, ThemedText } from '../../../../src/components/ui';
import { useTheme } from '../../../../src/hooks/useTheme';

interface Preference {
  eventType: string;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  whatsappEnabled: boolean;
}

type Channel = 'emailEnabled' | 'inAppEnabled' | 'pushEnabled' | 'whatsappEnabled';

const CATEGORIES = [
  {
    key: 'invoices',
    events: ['invoice.validated', 'invoice.rejected', 'invoice.due_soon', 'invoice.due_today', 'invoice.overdue'],
  },
  {
    key: 'sync',
    events: ['sync.error', 'efactura.new_documents'],
  },
  {
    key: 'tokens',
    events: ['token.expiring_soon', 'token.refresh_failed', 'token.missing'],
  },
  {
    key: 'exports',
    events: ['export_ready'],
  },
  {
    key: 'reports',
    events: ['report.monthly_summary'],
  },
  {
    key: 'declarations',
    events: ['fiscal.deadline', 'declaration.draft_ready', 'declaration.payment_due', 'declaration.accepted', 'declaration.rejected', 'declaration.retry_exhausted', 'spv.unpaid_balance'],
  },
  {
    key: 'fleet',
    events: ['expiry.due'],
  },
] as const;

export default function NotificationPreferencesScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [loading, setLoading] = useState(true);

  const user = useAuthStore((s) => s.user);
  const [respectQuietHours, setRespectQuietHours] = useState<boolean>(user?.respectQuietHours ?? true);

  useEffect(() => {
    if (typeof user?.respectQuietHours === 'boolean') {
      setRespectQuietHours(user.respectQuietHours);
    }
  }, [user?.respectQuietHours]);

  const toggleQuietHours = useCallback(async (value: boolean) => {
    const previous = respectQuietHours;
    setRespectQuietHours(value);
    try {
      await authApi.updateProfile({ respectQuietHours: value });
      const current = useAuthStore.getState().user;
      if (current) {
        useAuthStore.setState({ user: { ...current, respectQuietHours: value } });
      }
    } catch {
      setRespectQuietHours(previous);
    }
  }, [respectQuietHours]);

  const fetchPreferences = useCallback(async () => {
    try {
      const { data } = await notificationApi.getPreferences();
      setPreferences(data.data as Preference[]);
    } catch {
      // silently fail, defaults shown
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPreferences();
  }, [fetchPreferences]);

  const togglePreference = useCallback(
    async (eventType: string, channel: Channel, value: boolean) => {
      // Optimistic update
      setPreferences((prev) =>
        prev.map((p) =>
          p.eventType === eventType ? { ...p, [channel]: value } : p,
        ),
      );

      try {
        await notificationApi.updatePreferences({
          preferences: [{ eventType, [channel]: value }],
        });
      } catch {
        // Revert on failure
        setPreferences((prev) =>
          prev.map((p) =>
            p.eventType === eventType ? { ...p, [channel]: !value } : p,
          ),
        );
      }
    },
    [],
  );

  const sections = CATEGORIES.map((cat) => ({
    title: t(`notificationPreferences.categories.${cat.key}`),
    data: cat.events.map((eventType) => {
      const pref = preferences.find((p) => p.eventType === eventType);
      return {
        eventType,
        emailEnabled: pref?.emailEnabled ?? true,
        inAppEnabled: pref?.inAppEnabled ?? true,
        pushEnabled: pref?.pushEnabled ?? false,
        whatsappEnabled: pref?.whatsappEnabled ?? false,
      };
    }),
  }));

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.groupedBackground }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const quietHoursHeader = (
    <Section>
      <ListRow
        title={t('notificationPreferences.quietHours.title')}
        subtitle={t('notificationPreferences.quietHours.description')}
        subtitleLines={4}
        trailing={
          <Switch
            value={respectQuietHours}
            onValueChange={toggleQuietHours}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        }
      />
    </Section>
  );

  return (
    <SectionList
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      sections={sections}
      keyExtractor={(item) => item.eventType}
      ListHeaderComponent={quietHoursHeader}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <ThemedText
          variant="groupLabel"
          accessibilityRole="header"
          style={[styles.sectionHeader, { color: colors.onGroupedSecondary }]}
        >
          {section.title}
        </ThemedText>
      )}
      renderItem={({ item, index, section }) => {
        const first = index === 0;
        const last = index === section.data.length - 1;
        return (
          <View
            style={[
              styles.row,
              { backgroundColor: colors.surface, borderTopColor: colors.separator },
              first && styles.rowFirst,
              last && styles.rowLast,
              !first && { borderTopWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <ThemedText variant="rowTitle" style={styles.eventLabel} numberOfLines={2}>
              {t(`notificationPreferences.events.${item.eventType}`)}
            </ThemedText>
            <View style={styles.toggles}>
              <ChannelToggle
                label={t('notificationPreferences.email')}
                value={item.emailEnabled}
                onValueChange={(v) => togglePreference(item.eventType, 'emailEnabled', v)}
              />
              <ChannelToggle
                label={t('notificationPreferences.inApp')}
                value={item.inAppEnabled}
                onValueChange={(v) => togglePreference(item.eventType, 'inAppEnabled', v)}
              />
              <ChannelToggle
                label={t('notificationPreferences.push')}
                value={item.pushEnabled}
                onValueChange={(v) => togglePreference(item.eventType, 'pushEnabled', v)}
              />
              <ChannelToggle
                label={t('notificationPreferences.whatsapp')}
                value={item.whatsappEnabled}
                onValueChange={(v) => togglePreference(item.eventType, 'whatsappEnabled', v)}
              />
            </View>
          </View>
        );
      }}
    />
  );
}

function ChannelToggle({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.toggleItem}>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary }}
        style={styles.switch}
        accessibilityLabel={label}
      />
      <ThemedText variant="footnote">{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: 112 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sectionHeader: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  row: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  rowFirst: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
  rowLast: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
  eventLabel: { marginBottom: spacing.xs },
  toggles: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleItem: { flex: 1, alignItems: 'center', gap: 2 },
  switch: { transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] },
});
