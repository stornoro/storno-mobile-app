import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Linking,
  Share,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../../../src/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import Constants from 'expo-constants';
import { spacing, borderRadius } from '../../../src/theme';
import { Button, ListRow, Section, ThemedText } from '../../../src/components/ui';
import { useTheme } from '../../../src/hooks/useTheme';
import { AppLogo } from '../../../src/components/ui/AppLogo';
import { useVersionStatus } from '../../../src/hooks/useVersionStatus';

const APP_STORE_ID = '6761785908';
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
const BUILD_NUMBER = Platform.select({
  ios: Constants.expoConfig?.ios?.buildNumber,
  android: Constants.expoConfig?.android?.versionCode?.toString(),
}) ?? '-';

function openUrl(url: string) {
  Linking.openURL(url).catch(() => { /* no app to handle the link */ });
}

export default function AboutScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const versionStatus = useVersionStatus();

  const handleStoreOpen = () => {
    if (versionStatus.storeUrl) {
      Linking.openURL(versionStatus.storeUrl).catch(() => { /* misconfigured store URL */ });
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: t('about.shareMessage'),
      });
    } catch { /* user cancelled */ }
  };

  const handleRate = () => {
    const url = Platform.select({
      ios: `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`,
      android: 'https://play.google.com/store/apps/details?id=com.storno.app',
    });
    if (url) Linking.openURL(url).catch(() => { /* no handler for the store link */ });
  };

  const rowIcon = (name: keyof typeof Ionicons.glyphMap) => <Icon name={name} size={20} color={colors.primaryText} />;

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={styles.content}>
      {/* Hero */}
      <View style={styles.hero}>
        <AppLogo size="lg" />
        <ThemedText variant="title" color="primary">Storno.ro</ThemedText>
        <ThemedText variant="secondary">{t('about.tagline')}</ThemedText>
        <ThemedText variant="footnote" color="tertiary">v{APP_VERSION}</ThemedText>
      </View>

      {/* Version status, the same gate the cold-start sheet uses */}
      {!versionStatus.loading && versionStatus.tier === 'blocking' ? (
        <View style={[styles.statusCard, { backgroundColor: colors.errorTint }]}>
          <Icon name="warning" size={22} color={colors.onErrorTint} style={styles.statusIcon} />
          <View style={styles.statusBody}>
            <ThemedText variant="rowTitle" color="error">{t('about.versionStatus.blockingTitle')}</ThemedText>
            <ThemedText variant="footnote" color="error">
              {t('about.versionStatus.blockingBody', { current: APP_VERSION, latest: versionStatus.latest })}
            </ThemedText>
            {versionStatus.message ? <ThemedText variant="footnote" color="error">{versionStatus.message}</ThemedText> : null}
            <Button title={t('about.versionStatus.updateNow')} variant="destructive" size="md" onPress={handleStoreOpen} style={styles.statusButton} />
          </View>
        </View>
      ) : !versionStatus.loading && versionStatus.tier === 'recommended' ? (
        <View style={[styles.statusCard, { backgroundColor: colors.infoTint }]}>
          <Icon name="cloud-download-outline" size={22} color={colors.onInfoTint} style={styles.statusIcon} />
          <View style={styles.statusBody}>
            <ThemedText variant="rowTitle">{t('about.versionStatus.recommendedTitle')}</ThemedText>
            <ThemedText variant="footnote">
              {t('about.versionStatus.recommendedBody', { current: APP_VERSION, latest: versionStatus.latest })}
            </ThemedText>
            {versionStatus.message ? <ThemedText variant="footnote">{versionStatus.message}</ThemedText> : null}
            <Button title={t('about.versionStatus.updateNow')} size="md" onPress={handleStoreOpen} style={styles.statusButton} />
          </View>
        </View>
      ) : !versionStatus.loading && versionStatus.tier === 'ok' ? (
        <View style={[styles.statusCard, styles.statusUpToDate, { backgroundColor: colors.successTint }]}>
          <Icon name="checkmark-circle" size={22} color={colors.onSuccessTint} />
          <ThemedText variant="rowTitle" color="success">{t('about.versionStatus.upToDate')}</ThemedText>
        </View>
      ) : null}

      {/* Description */}
      <Section>
        <View style={styles.textBlock}>
          <ThemedText variant="bodyMedium" color="secondary">{t('about.description')}</ThemedText>
        </View>
      </Section>

      {/* Features */}
      <Section title={t('about.features')} separatorInset={64}>
        <FeatureItem icon="document-text-outline" color={colors.primaryText} title={t('about.featureInvoicing')} description={t('about.featureInvoicingDesc')} />
        <FeatureItem icon="sync-outline" color={colors.success} title={t('about.featureAnafSync')} description={t('about.featureAnafSyncDesc')} />
        <FeatureItem icon="people-outline" color={colors.info} title={t('about.featureClients')} description={t('about.featureClientsDesc')} />
        <FeatureItem icon="business-outline" color={colors.warning} title={t('about.featureMultiCompany')} description={t('about.featureMultiCompanyDesc')} />
        <FeatureItem icon="bar-chart-outline" color={colors.primaryText} title={t('about.featureVatReports')} description={t('about.featureVatReportsDesc')} />
        <FeatureItem icon="notifications-outline" color={colors.info} title={t('about.featureNotifications')} description={t('about.featureNotificationsDesc')} />
        <FeatureItem icon="people-circle-outline" color={colors.success} title={t('about.featureTeam')} description={t('about.featureTeamDesc')} />
        <FeatureItem icon="shield-checkmark-outline" color={colors.warning} title={t('about.featureSecurity')} description={t('about.featureSecurityDesc')} />
      </Section>

      {/* Actions */}
      <Section title={t('about.actions')} separatorInset={52}>
        <ListRow title={t('about.rateApp')} leading={rowIcon('star-outline')} chevron onPress={handleRate} />
        <ListRow title={t('about.recommendFriend')} leading={rowIcon('share-social-outline')} chevron onPress={handleShare} />
        <ListRow title={t('about.sendFeedback')} leading={rowIcon('chatbubble-ellipses-outline')} chevron onPress={() => openUrl('mailto:contact@storno.ro?subject=Feedback%20Storno.ro%20Mobile')} />
      </Section>

      {/* Links */}
      <Section title={t('about.links')} separatorInset={52}>
        <ListRow title="storno.ro" leading={rowIcon('globe-outline')} chevron onPress={() => openUrl('https://storno.ro')} />
        <ListRow title="contact@storno.ro" leading={rowIcon('mail-outline')} chevron onPress={() => openUrl('mailto:contact@storno.ro')} />
        <ListRow title={t('settings.termsAndConditions')} leading={rowIcon('document-text-outline')} chevron onPress={() => openUrl('https://storno.ro/termeni')} />
        <ListRow title={t('settings.privacyPolicy')} leading={rowIcon('shield-outline')} chevron onPress={() => openUrl('https://storno.ro/confidentialitate')} />
      </Section>

      {/* Build info */}
      <View style={styles.buildInfo}>
        <ThemedText variant="footnote" color="tertiary">{t('about.version')} {APP_VERSION} (Build {BUILD_NUMBER})</ThemedText>
        <ThemedText variant="footnote" color="tertiary">{new Date().getFullYear()} Storno.ro</ThemedText>
        <ThemedText variant="footnote" color="tertiary">{t('about.allRightsReserved')}</ThemedText>
      </View>
    </ScrollView>
  );
}

function FeatureItem({ icon, color, title, description }: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  description: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.featureRow}>
      <View style={[styles.featureIcon, { backgroundColor: colors.surfaceVariant }]}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View style={styles.featureContent}>
        <ThemedText variant="rowTitle">{title}</ThemedText>
        <ThemedText variant="footnote">{description}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  hero: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.group,
    marginBottom: spacing.sm,
  },
  statusUpToDate: { alignItems: 'center', justifyContent: 'center' },
  statusIcon: { marginTop: 2 },
  statusBody: { flex: 1, gap: 2 },
  statusButton: { marginTop: spacing.sm, alignSelf: 'flex-start' },
  textBlock: { padding: spacing.md },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  featureIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  featureContent: { flex: 1, minWidth: 0 },
  buildInfo: { alignItems: 'center', marginTop: spacing.lg, gap: 2 },
});
