import React, { useState } from 'react';
import { showToast, confirm } from '../../../../src/utils/feedback';
import { prompt } from '../../../../src/components/ui/PromptDialog';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { companyApi } from '../../../../src/api/companies';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { ActionButton } from '../../../../src/components/ui/ActionButton';
import { KeyValueRow } from '../../../../src/components/ui/KeyValueRow';
import { Section } from '../../../../src/components/ui/Section';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import { OverdueRemindersCard } from '../../../../src/components/companies/OverdueRemindersCard';
import { CompanyEditModal } from '../../../../src/components/companies/CompanyEditModal';
import {
  CopyableRow,
  DetailHeader,
  DetailScreen,
  MainActionRow,
  SECTION_GAP,
  type MainAction,
} from '../../../../src/components/shared/DetailBlocks';
import { formatDateTime } from '../../../../src/utils/date';
import { spacing } from '../../../../src/theme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';

export default function CompanyDetailScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [editVisible, setEditVisible] = useState(false);

  const { data: company, isLoading, isError, refetch } = useQuery({
    queryKey: ['company', uuid],
    queryFn: () => companyApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  const deleteMutation = useMutation({
    mutationFn: () => companyApi.delete(uuid!),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      await useCompanyStore.getState().fetchCompanies();
      showToast.success(t('companies.dangerZone'), t('companies.deleteGracePeriod'));
      router.replace('/(tabs)' as any);
    },
    onError: (err: any) => {
      showToast.error(err?.response?.data?.error ?? t('common.error'));
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => companyApi.reset(uuid!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company', uuid] });
      showToast.success(t('common.ok'), t('companies.resetSuccess'));
    },
    onError: (err: any) => {
      showToast.error(err?.response?.data?.error ?? t('common.error'));
    },
  });

  if (isLoading) return <LoadingScreen />;
  if (isError || !company) return <ErrorScreen onRetry={refetch} />;

  const handleDelete = async () => {
    if (await confirm({
      title: t('companies.confirmDelete'),
      message: t('companies.deleteGracePeriod'),
      confirmLabel: t('common.delete'),
      destructive: true,
    })) {
      deleteMutation.mutate();
    }
  };

  const handleReset = async () => {
    if (await confirm({
      title: t('companies.resetCompany'),
      message: t('companies.resetWarning'),
      confirmLabel: t('common.confirm'),
      destructive: true,
    })) {
      const word = t('companies.resetConfirmWord');
      const value = await prompt({
        title: t('companies.resetConfirmTitle'),
        message: t('companies.resetConfirmPrompt', { word }),
        placeholder: word,
        confirmLabel: t('common.confirm'),
        destructive: true,
        validate: (text) => (text.trim().toUpperCase() === word.toUpperCase() ? null : t('common.error')),
      });
      if (value !== null) resetMutation.mutate();
    }
  };

  const canEdit = can(P.COMPANY_EDIT);
  const canDelete = can(P.COMPANY_DELETE);

  const mainActions: MainAction[] = canEdit
    ? [
        { title: t('common.edit'), icon: 'create-outline', onPress: () => setEditVisible(true) },
        { title: t('anaf.manageTokens'), icon: 'key-outline', onPress: () => router.push('/(tabs)/efactura/anaf-token' as any) },
      ]
    : [];

  return (
    <DetailScreen
      refreshing={false}
      onRefresh={refetch}
      footer={
        <CompanyEditModal
          visible={editVisible}
          company={company}
          onClose={() => setEditVisible(false)}
          onSave={() => {
            setEditVisible(false);
            queryClient.invalidateQueries({ queryKey: ['company', uuid] });
            queryClient.invalidateQueries({ queryKey: ['companies'] });
            useCompanyStore.getState().fetchCompanies();
          }}
        />
      }
    >
      <DetailHeader
        eyebrow={`${company.isIndividual ? t('companies.cnp') : t('companies.cif')} ${String(company.cif)}`}
        title={company.name}
      />

      <MainActionRow actions={mainActions} />

      <Section style={SECTION_GAP}>
        <CopyableRow label={company.isIndividual ? t('companies.cnp') : t('companies.cif')} value={String(company.cif)} />
        {company.registrationNumber ? <KeyValueRow label={t('companies.regNumber')} value={company.registrationNumber} /> : null}
        {company.capitalSocial ? <KeyValueRow label={t('companies.capitalSocial')} value={company.capitalSocial} /> : null}
      </Section>

      <Section title={t('companies.taxInfo')}>
        <KeyValueRow label={t('companies.vatPayer')} value={company.vatPayer ? t('common.yes') : t('common.no')} />
        {company.vatCode ? <CopyableRow label={t('companies.vatCode')} value={company.vatCode} /> : null}
        {company.vatOnCollection ? <KeyValueRow label={t('companies.vatOnCollection')} value={t('common.yes')} /> : null}
        {company.oss ? <KeyValueRow label={t('companies.oss')} value={t('common.yes')} /> : null}
        {company.vatIn ? <CopyableRow label={t('companies.vatIn')} value={company.vatIn} /> : null}
        {company.eoriCode ? <CopyableRow label={t('companies.eoriCode')} value={company.eoriCode} /> : null}
      </Section>

      <Section title={t('companies.address')}>
        {company.address ? <KeyValueRow label={t('companies.address')} value={company.address} /> : null}
        <KeyValueRow label={t('companies.city')} value={company.city} />
        <KeyValueRow label={t('companies.county')} value={company.state} />
        <KeyValueRow label={t('companies.country')} value={company.country} />
      </Section>

      {(company.phone || company.email || company.website) && (
        <Section title={t('companies.contact')}>
          {company.phone ? <KeyValueRow label={t('companies.phone')} value={company.phone} /> : null}
          {company.email ? <KeyValueRow label={t('companies.email')} value={company.email} /> : null}
          {company.website ? <KeyValueRow label={t('companies.website')} value={company.website} /> : null}
        </Section>
      )}

      {(company.bankName || company.bankAccount) && (
        <Section title={t('companies.bankInfo')}>
          {company.bankName ? <KeyValueRow label={t('companies.bankName')} value={company.bankName} /> : null}
          {company.bankAccount ? <CopyableRow label={t('companies.bankAccount')} value={company.bankAccount} /> : null}
          {company.bankBic ? <CopyableRow label={t('companies.bankBic')} value={company.bankBic} /> : null}
        </Section>
      )}

      {company.representative ? (
        <Section style={SECTION_GAP}>
          <KeyValueRow label={t('companies.representative')} value={company.representative} />
          {company.representativeRole ? <KeyValueRow label={t('companies.representativeRole')} value={company.representativeRole} /> : null}
        </Section>
      ) : null}

      <Section title="Sincronizare">
        <KeyValueRow label="Status" value={company.syncEnabled ? 'Activata' : 'Dezactivata'} valueColor={company.syncEnabled ? 'success' : undefined} />
        <KeyValueRow label="Ultima sincronizare" value={formatDateTime(company.lastSyncedAt) ?? '-'} tabular />
        <KeyValueRow label="Zile in urma" value={String(company.syncDaysBack)} tabular />
        <KeyValueRow
          label="Token ANAF"
          value={(company as any).hasValidToken ? 'Valid' : 'Lipseste'}
          valueColor={(company as any).hasValidToken ? 'success' : 'warning'}
        />
      </Section>

      <OverdueRemindersCard company={company} editable={canEdit} />

      {/* Danger Zone */}
      {(canDelete || canEdit) && (
        <>
          <ThemedText variant="groupLabel" color="error" accessibilityRole="header" style={{ marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md }}>
            {t('companies.dangerZone')}
          </ThemedText>
          <Section>
            {canDelete && (
              <ActionButton icon="trash-outline" label={t('companies.deleteCompany')} onPress={handleDelete} loading={deleteMutation.isPending} variant="destructive" />
            )}
            {canEdit && (
              <ActionButton icon="refresh-outline" label={t('companies.resetCompany')} onPress={handleReset} loading={resetMutation.isPending} variant="destructive" />
            )}
          </Section>
        </>
      )}
    </DetailScreen>
  );
}
