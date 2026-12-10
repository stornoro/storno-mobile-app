import React from 'react';
import { View, Modal, Pressable, StyleSheet, Linking, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../stores/authStore';
import { Button, StatusPill, ThemedText, type StatusTone } from '../ui';
import { Icon } from '../ui/Icon';
import { spacing, borderRadius } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  /** What the user was trying to do, e.g. "companii" */
  feature?: string;
  /** Current limit value, e.g. 1 */
  currentLimit?: number;
}

const PLAN_LABELS: Record<string, string> = {
  business: 'Business',
  professional: 'Professional',
  starter: 'Starter',
  freemium: 'Freemium',
  trial: 'Perioada de proba',
  free: 'Gratuit',
};

function getNextPlan(current: string): { label: string; key: string } | null {
  if (current === 'free' || current === 'freemium') return { label: 'Starter', key: 'starter' };
  if (current === 'starter') return { label: 'Professional', key: 'professional' };
  if (current === 'professional') return { label: 'Business', key: 'business' };
  return null;
}

export function UpgradeModal({ visible, onClose, feature, currentLimit }: UpgradeModalProps) {
  // Hide upgrade prompts entirely on iOS (App Store guideline 3.1.1)
  if (Platform.OS === 'ios') {
    return null;
  }

  const { colors } = useTheme();
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  const PLAN_BADGE_TONES: Record<string, StatusTone> = {
    business: 'success',
    professional: 'success',
    starter: 'info',
    freemium: 'neutral',
    trial: 'warning',
    free: 'neutral',
  };

  const plan = user?.plan;
  const effectivePlan = plan?.plan ?? 'free';
  const planLabel = PLAN_LABELS[effectivePlan] ?? PLAN_LABELS.free;
  const badgeTone = PLAN_BADGE_TONES[effectivePlan] ?? PLAN_BADGE_TONES.free;
  const nextPlan = getNextPlan(effectivePlan);
  const features = plan?.features;

  // Build upgrade features dynamically from plan limits (no hardcoded values)
  const upgradeFeatures: { icon: string; text: string }[] = [];
  if (features) {
    if (features.maxCompanies < 999999) {
      upgradeFeatures.push({ icon: 'business-outline', text: t('upgrade.moreCompaniesDesc') });
    }
    if (features.maxUsersPerOrg < 999999) {
      upgradeFeatures.push({ icon: 'people-outline', text: t('upgrade.moreUsersDesc') });
    }
    if (features.maxInvoicesPerMonth > 0) {
      upgradeFeatures.push({ icon: 'document-text-outline', text: t('upgrade.unlimitedInvoices') });
    }
    if (!features.pdfGeneration) {
      upgradeFeatures.push({ icon: 'document-outline', text: t('plan.pdfGeneration') });
    }
    if (!features.realtimeNotifications) {
      upgradeFeatures.push({ icon: 'notifications-outline', text: t('plan.realtimeNotifications') });
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.overlayDismiss} onPress={onClose} accessibilityLabel={t('common.cancel')} />
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primaryTint }]}>
            <Icon name="arrow-up-circle-outline" size={32} color={colors.onPrimaryTint} />
          </View>

          <ThemedText variant="title" style={styles.centered}>{t('upgrade.planLimitReached')}</ThemedText>
          <ThemedText variant="secondary" style={[styles.centered, styles.subtitle]}>
            {feature ? t('upgrade.featureLimit', { feature }) : t('upgrade.upgradeToContinue')}
          </ThemedText>

          <View style={styles.planRow}>
            <ThemedText variant="footnote">{t('upgrade.currentPlan')}:</ThemedText>
            <StatusPill tone={badgeTone} label={planLabel} />
            {currentLimit != null && (
              <ThemedText variant="footnote">— {t('upgrade.limitOf', { limit: currentLimit })}</ThemedText>
            )}
          </View>

          {nextPlan && upgradeFeatures.length > 0 && (
            <View style={[styles.featuresCard, { backgroundColor: colors.groupedBackground }]}>
              <ThemedText variant="groupLabel" style={styles.featuresTitle}>
                {t('upgrade.whatYouGet', { plan: nextPlan.label })}
              </ThemedText>
              {upgradeFeatures.map((f) => (
                <View key={f.text} style={styles.featureRow}>
                  <Icon name={f.icon as any} size={18} color={colors.primaryText} />
                  <ThemedText variant="bodyMedium" style={styles.featureText}>{f.text}</ThemedText>
                </View>
              ))}
            </View>
          )}

          <View style={styles.buttonRow}>
            <Button title={t('common.cancel')} variant="ghost" onPress={onClose} style={styles.flex} />
            {Platform.OS !== 'ios' && (
              <Button
                title={t('upgrade.seePlans')}
                icon="sparkles-outline"
                onPress={() => {
                  onClose();
                  Linking.openURL('https://storno.ro/pricing');
                }}
                style={styles.flex}
              />
            )}
          </View>
          {Platform.OS === 'ios' && (
            <ThemedText variant="footnote" style={[styles.centered, { marginTop: spacing.sm }]}>
              {t('upgrade.manageOnWeb')}
            </ThemedText>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayDismiss: { ...StyleSheet.absoluteFillObject },
  card: {
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  centered: { textAlign: 'center' },
  subtitle: { marginTop: spacing.xs, marginBottom: spacing.md },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  featuresCard: {
    width: '100%',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  featuresTitle: { marginBottom: spacing.sm },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  featureText: { flex: 1 },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  flex: { flex: 1 },
});
