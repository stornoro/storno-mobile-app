import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../../../src/stores/authStore';
import { spacing } from '../../../../src/theme';
import { formatDate } from '../../../../src/utils/date';
import { KeyValueRow, ListRow, Section, StatusPill, ThemedText, type StatusTone } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTheme } from '../../../../src/hooks/useTheme';

export default function OrganizationScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  const organization = user?.organization;
  const plan = user?.plan;
  const effectivePlan = plan?.plan ?? 'free';
  const isTrial = plan?.trialActive === true;

  const planTone: StatusTone = (() => {
    switch (effectivePlan) {
      case 'business':
      case 'professional': return 'success';
      case 'starter': return 'info';
      case 'trial': return 'warning';
      default: return 'neutral';
    }
  })();

  const planLabel = (() => {
    switch (effectivePlan) {
      case 'business': return t('plan.business');
      case 'professional': return t('plan.professional');
      case 'starter': return t('plan.starter');
      case 'freemium': return t('plan.freemium');
      case 'trial': return t('plan.trial');
      default: return t('plan.free');
    }
  })();

  const syncIntervalLabel = (() => {
    const seconds = plan?.features?.syncIntervalSeconds;
    if (!seconds) return '';
    if (seconds >= 86400) return t('plan.syncDaily');
    if (seconds >= 3600) return t('plan.syncHours', { count: Math.round(seconds / 3600) });
    return t('plan.syncMinutes', { minutes: Math.round(seconds / 60) });
  })();

  const features = plan?.features;
  const featureList = features
    ? [
        {
          key: 'maxCompanies',
          label: t('plan.maxCompanies'),
          enabled: true,
          value: features.maxCompanies >= 999999 ? t('plan.unlimited') : String(features.maxCompanies),
        },
        {
          key: 'maxUsers',
          label: t('plan.maxUsers'),
          enabled: true,
          value: features.maxUsersPerOrg >= 999999 ? t('plan.unlimited') : String(features.maxUsersPerOrg),
        },
        {
          key: 'syncInterval',
          label: t('plan.syncInterval'),
          enabled: true,
          value: syncIntervalLabel,
        },
        {
          key: 'maxInvoicesPerMonth',
          label: t('plan.maxInvoicesPerMonth'),
          enabled: true,
          value: features.maxInvoicesPerMonth === 0 ? t('plan.unlimited') : String(features.maxInvoicesPerMonth),
        },
        {
          key: 'pdfGeneration',
          label: t('plan.pdfGeneration'),
          enabled: features.pdfGeneration,
        },
        {
          key: 'signatureVerification',
          label: t('plan.signatureVerification'),
          enabled: features.signatureVerification,
        },
        {
          key: 'apiAccess',
          label: t('plan.apiAccess'),
          enabled: features.apiAccess,
        },
        {
          key: 'realtimeNotifications',
          label: t('plan.realtimeNotifications'),
          enabled: features.realtimeNotifications,
        },
      ]
    : [];

  return (
    <ScrollView
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Section title={t('settings.organizationDetails')}>
        <KeyValueRow label={t('settings.organizationName')} value={organization?.name ?? '-'} />
        <KeyValueRow
          label={t('settings.createdAt')}
          value={organization?.createdAt ? formatDate(organization.createdAt) : '-'}
          tabular
        />
      </Section>

      <Section title={t('plan.title')}>
        <ListRow title={t('plan.title')} trailing={<StatusPill tone={planTone} label={planLabel} />} />
        {isTrial ? (
          <ListRow
            leading={<Icon name="time-outline" size={20} color={colors.onWarningTint} />}
            title={t('plan.trialDaysLeft', { count: plan?.trialDaysLeft ?? 0 })}
            subtitle={`${t('plan.trialEndsAt')}: ${plan?.trialEndsAt ? formatDate(plan.trialEndsAt) : ''}`}
          />
        ) : null}
        {featureList.map((feature) => (
          <View key={feature.key} style={styles.featureRow}>
            <Icon
              name={feature.enabled ? 'checkmark-circle' : 'close-circle'}
              size={20}
              color={feature.enabled ? colors.success : colors.textTertiary}
            />
            <ThemedText variant="bodyMedium" style={styles.featureLabel}>{feature.label}</ThemedText>
            {feature.value ? <ThemedText variant="secondary" tabular>{feature.value}</ThemedText> : null}
          </View>
        ))}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: 112 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.smd,
  },
  featureLabel: { flex: 1 },
});
