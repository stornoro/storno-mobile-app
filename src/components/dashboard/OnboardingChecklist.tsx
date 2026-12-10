import React, {useEffect, useState, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../ui/Icon';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCompanyStore } from '../../stores/companyStore';
import { useModules, MODULE_KEYS } from '../../hooks/useModules';
import { bankAccountApi } from '../../api/bankAccounts';
import { dosareApi } from '../../api/dosare';
import { spacing } from '../../theme';
import { Section } from '../ui/Section';
import { ListRow } from '../ui/ListRow';
import { ThemedText } from '../ui/ThemedText';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { useTheme } from '../../hooks/useTheme';
import type { DashboardStats } from '../../types';

const DISMISS_KEY = 'onboarding_checklist_dismissed';

interface Props {
  stats: DashboardStats;
  syncStatus?: { syncEnabled: boolean; hasValidToken: boolean } | null;
}

interface Step {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  done: boolean;
  route: string;
}

export function OnboardingChecklist({ stats, syncStatus }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(), []);
  const { t } = useTranslation();
  const router = useRouter();
  const efacturaOn = useModules().isModuleEnabled(MODULE_KEYS.EFACTURA);
  const companies = useCompanyStore((s) => s.companies);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  // an individual person neither imports a ledger nor issues invoices: company, ANAF, first dosar, SPV sync
  const isIndividual = useCompanyStore((s) => !!s.currentCompany()?.isIndividual);
  const { data: dosare } = useQuery({
    queryKey: ['dosare', selectedCompanyId],
    queryFn: () => dosareApi.list().then((r) => r.data),
    enabled: isIndividual,
  });
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  const { data: bankAccounts } = useQuery({
    queryKey: ['bankAccounts', selectedCompanyId],
    queryFn: () => bankAccountApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
  });

  useEffect(() => {
    AsyncStorage.getItem(DISMISS_KEY).then((val) => setDismissed(val === 'true'));
  }, []);

  const allSteps: Step[] = [
    {
      key: 'addCompany',
      icon: 'business-outline',
      done: companies.length > 0,
      route: '/(tabs)/menu/companies',
    },
    {
      key: 'connectAnaf',
      icon: 'link-outline',
      done: !!syncStatus?.hasValidToken,
      // The token screen stays reachable when the e-Factura module is off.
      route: efacturaOn ? '/(tabs)/efactura' : '/(tabs)/efactura/anaf-token',
    },
    {
      key: 'addBankAccount',
      icon: 'card-outline',
      done: (bankAccounts?.length ?? 0) > 0,
      route: '/(tabs)/menu/bank-accounts',
    },
    {
      key: 'syncInvoices',
      icon: 'sync-outline',
      done: stats.lastSyncedAt !== null,
      route: '/(tabs)/efactura',
    },
    {
      key: 'firstInvoice',
      icon: 'document-text-outline',
      done: (stats.invoices?.outgoing ?? 0) > 0,
      route: '/(tabs)/invoices/new',
    },
    {
      key: 'firstDosar',
      icon: 'folder-open-outline',
      done: (dosare?.data?.length ?? 0) > 0,
      route: '/(tabs)/dosare',
    },
  ];
  const steps = allSteps
    .filter((s) => (isIndividual
      ? ['addCompany', 'connectAnaf', 'firstDosar', 'syncInvoices'].includes(s.key)
      : s.key !== 'firstDosar'))
    // The first sync lives on the e-Factura screen.
    .filter((s) => efacturaOn || s.key !== 'syncInvoices');

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;

  // Still loading dismiss state
  if (dismissed === null) return null;
  // Hidden when dismissed and all done
  if (dismissed && allDone) return null;

  const handleDismiss = async () => {
    await AsyncStorage.setItem(DISMISS_KEY, 'true');
    setDismissed(true);
  };

  if (allDone) {
    return (
      <View style={styles.wrap}>
        <Section>
          <ListRow
            title={t('dashboard.onboarding.completed')}
            subtitle={t('dashboard.onboarding.completedDesc')}
            leading={<View style={[styles.tile, { backgroundColor: colors.successTint }]}><Icon name="checkmark" size={16} color={colors.onSuccessTint} /></View>}
            trailing={<IconButton icon="close" size={36} accessibilityLabel={t('common.close')} onPress={handleDismiss} />}
          />
        </Section>
      </View>
    );
  }

  if (dismissed) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <ThemedText variant="sectionTitle" accessibilityRole="header">{t('dashboard.onboarding.title')}</ThemedText>
        <View style={styles.headerRight}>
          <ThemedText variant="footnote" tabular>
            {t('dashboard.onboarding.progress', { done: completedCount, total: steps.length })}
          </ThemedText>
          <Button title={t('dashboard.onboarding.dismiss')} variant="ghost" size="sm" onPress={handleDismiss} />
        </View>
      </View>

      <Section separatorInset={56}>
        {steps.map((step) => (
          <ListRow
            key={step.key}
            title={t(`dashboard.onboarding.${step.key}` as any)}
            subtitle={t(`dashboard.onboarding.${step.key}Desc` as any)}
            leading={
              <View style={[styles.tile, { backgroundColor: step.done ? colors.successTint : colors.surfaceVariant }]}>
                <Icon
                  name={step.done ? 'checkmark' : step.icon}
                  size={16}
                  color={step.done ? colors.onSuccessTint : colors.onGroupedSecondary}
                />
              </View>
            }
            value={step.done ? undefined : t(`dashboard.onboarding.${step.key}Time` as any)}
            chevron={!step.done}
            onPress={step.done ? undefined : () => router.push(step.route as any)}
          />
        ))}
      </Section>
    </View>
  );
}

function createStyles() {
  return StyleSheet.create({
    wrap: { marginHorizontal: spacing.md, marginTop: spacing.lg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginHorizontal: spacing.xs,
      marginBottom: spacing.sm,
    },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    tile: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  });
}
