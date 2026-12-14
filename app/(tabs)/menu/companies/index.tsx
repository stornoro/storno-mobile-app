import React, { useState, useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator, Modal, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { showToast } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { companyApi } from '../../../../src/api/companies';
import { registryApi, type RegistryCompany } from '../../../../src/api/companyRegistry';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { useAuthStore } from '../../../../src/stores/authStore';
import { Button, ListRow, SegmentedControl, Section, StatusPill, TextField, ThemedText } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { UpgradeModal } from '../../../../src/components/shared/UpgradeModal';
import { NativeHeaderAdd, useListBottomInset, useListFloatingOffset } from '../../../../src/components/lists/ListChrome';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';

/** Romanian CNP: 13 digits, first 1-8, weighted control digit. */
function cnpValid(v: string): boolean {
  const d = v.replace(/\D+/g, '');
  if (!/^[1-8]\d{12}$/.test(d)) return false;
  const w = '279146358279';
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d[i]) * Number(w[i]);
  const c = sum % 11;
  return Number(d[12]) === (c === 10 ? 1 : c);
}

export default function CompaniesScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { can } = usePermissions();
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const fetchCompanies = useCompanyStore((s) => s.fetchCompanies);
  const user = useAuthStore((s) => s.user);

  const floatingOffset = useListFloatingOffset();
  const bottomInset = useListBottomInset();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.list().then((r) => r.data.data ?? []),
  });

  const { data: deletedData, refetch: refetchDeleted } = useQuery({
    queryKey: ['companies-deleted'],
    queryFn: () => companyApi.listDeleted().then((r) => r.data.data ?? []),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => companyApi.restore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies-deleted'] });
      fetchCompanies();
      showToast.success(t('companies.title'), t('companies.restoreSuccess'));
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? t('companies.restoreError');
      showToast.error(t('common.error'), msg);
    },
  });

  // ── Add company state ────────────────────────────────────────
  const [cif, setCif] = useState('');
  const [kind, setKind] = useState<'company' | 'individual'>('company');
  const [person, setPerson] = useState({ cnp: '', name: '', address: '', city: '', state: '' });
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showTokenSetup, setShowTokenSetup] = useState(false);
  const [addVisible, setAddVisible] = useState(false);

  // ── Registry search ──────────────────────────────────────────
  const [debouncedCif, setDebouncedCif] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    timerRef.current = setTimeout(() => setDebouncedCif(cif.trim()), 300);
    return () => clearTimeout(timerRef.current);
  }, [cif]);

  const { data: registryResults, isLoading: registryLoading } = useQuery({
    queryKey: ['registry-company-search', debouncedCif],
    queryFn: () => registryApi.search(debouncedCif, 10).then((r) => r.data.data),
    enabled: debouncedCif.length >= 2,
  });

  const maxCompanies = (() => {
    const max = user?.plan?.features?.maxCompanies;
    if (!max || max >= 999999) return undefined;
    return max;
  })();

  const createMutation = useMutation({
    mutationFn: (cifValue: string) => companyApi.create(parseInt(cifValue.trim(), 10)),
    onSuccess: (response) => {
      setCif('');
      setAddVisible(false);
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      fetchCompanies();
      const hasValidToken = (response.data as any)?.hasValidToken;
      if (hasValidToken === false) {
        setShowTokenSetup(true);
      } else {
        showToast.success(t('companies.title'), t('companies.createSuccess'));
      }
    },
    onError: (err: any) => {
      const code = err?.response?.data?.code;
      if (code === 'PLAN_LIMIT') {
        setShowUpgrade(true);
      } else {
        const msg = err?.response?.data?.error ?? t('common.error');
        showToast.error(t('common.error'), msg);
      }
    },
  });

  const personMutation = useMutation({
    mutationFn: () => companyApi.createIndividual({ cnp: person.cnp.replace(/\D+/g, ''), name: person.name.trim(), address: person.address.trim() || undefined, city: person.city.trim(), state: person.state.trim() }),
    onSuccess: () => {
      setPerson({ cnp: '', name: '', address: '', city: '', state: '' });
      setAddVisible(false);
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      fetchCompanies();
      showToast.success(t('companies.title'), t('companies.createSuccess'));
    },
    onError: (err: any) => {
      const code = err?.response?.data?.code;
      if (code === 'PLAN_LIMIT') setShowUpgrade(true);
      else showToast.error(t('common.error'), err?.response?.data?.error ?? t('common.error'));
    },
  });
  const personValid = cnpValid(person.cnp) && person.name.trim().length >= 3 && person.city.trim().length >= 2 && person.state.trim().length >= 2;

  function handleRegistrySelect(company: RegistryCompany) {
    setCif(company.cod_unic);
    createMutation.mutate(company.cod_unic);
  }

  function getDaysRemaining(hardDeleteAt?: string | null): number {
    if (!hardDeleteAt) return 0;
    const now = new Date();
    const deadline = new Date(hardDeleteAt);
    const diff = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  }

  function handleRefresh() {
    refetch();
    refetchDeleted();
  }


  if (isLoading) return <LoadingScreen />;

  const companies = data ?? [];
  const deletedCompanies = deletedData ?? [];
  const showRegistryResults = debouncedCif.length >= 2 && (registryResults || registryLoading);
  const canCreate = can(P.COMPANY_CREATE);

  const addCard = (
    <View style={styles.addCard}>
      <ThemedText variant="sectionTitle" style={styles.addTitle}>{t('companies.addCompany')}</ThemedText>
      <SegmentedControl
        options={[
          { value: 'company', label: t('companies.kindCompany') },
          { value: 'individual', label: t('companies.kindIndividual') },
        ]}
        value={kind}
        onChange={(k) => setKind(k as 'company' | 'individual')}
      />

      {kind === 'individual' ? (
        <>
          <ThemedText variant="footnote" style={styles.help}>{t('companies.individualHelp')}</ThemedText>
          <Section>
            <TextField
              variant="row"
              label={t('companies.cnp')}
              value={person.cnp}
              onChangeText={(v) => setPerson({ ...person, cnp: v })}
              keyboardType="number-pad"
              maxLength={13}
              error={person.cnp.length > 0 && !cnpValid(person.cnp) ? t('companies.cnpInvalid') : undefined}
            />
            <TextField variant="row" label={t('companies.individualName')} value={person.name} onChangeText={(v) => setPerson({ ...person, name: v })} autoCapitalize="words" />
            <TextField variant="row" label={t('companies.individualAddress')} value={person.address} onChangeText={(v) => setPerson({ ...person, address: v })} />
            <TextField variant="row" label={t('companies.individualCity')} value={person.city} onChangeText={(v) => setPerson({ ...person, city: v })} />
            <TextField variant="row" label={t('companies.individualState')} value={person.state} onChangeText={(v) => setPerson({ ...person, state: v })} />
          </Section>
          <Button
            title={personMutation.isPending ? t('common.loading') : t('companies.addIndividual')}
            icon="add"
            loading={personMutation.isPending}
            disabled={!personValid}
            onPress={() => personMutation.mutate()}
            fullWidth
            style={styles.submit}
          />
        </>
      ) : (
        <>
          <ThemedText variant="footnote" style={styles.help}>{t('companies.cifHelp')}</ThemedText>
          <TextField
            label={t('companies.searchCompany')}
            value={cif}
            onChangeText={setCif}
            placeholder={t('companies.searchPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Registry search results */}
          {showRegistryResults && (
            registryLoading ? (
              <ActivityIndicator style={styles.registryLoading} color={colors.primary} />
            ) : registryResults && registryResults.length > 0 ? (
              <Section style={styles.registry}>
                {registryResults.map((r, idx) => (
                  <ListRow
                    key={`${r.cod_unic}-${idx}`}
                    title={r.denumire}
                    subtitle={`CUI: ${r.cod_unic}${r.nume_judet ? ` · ${r.localitate || r.nume_judet}` : ''}`}
                    leading={
                      createMutation.isPending && cif === r.cod_unic ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <Icon name="business-outline" size={20} color={r.radiat ? colors.error : colors.success} />
                      )
                    }
                    trailing={r.radiat ? <StatusPill tone="error" label={t('companies.deregistered')} /> : undefined}
                    chevron={!r.radiat}
                    disabled={!!r.radiat || createMutation.isPending}
                    onPress={() => handleRegistrySelect(r)}
                  />
                ))}
              </Section>
            ) : (
              <ThemedText variant="footnote" style={styles.noResults}>{t('common.noResults')}</ThemedText>
            )
          )}

          <Button
            title={createMutation.isPending ? t('common.loading') : t('companies.addCompany')}
            icon="add"
            loading={createMutation.isPending}
            disabled={!cif.trim()}
            onPress={() => createMutation.mutate(cif)}
            fullWidth
            style={styles.submit}
          />
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <NativeHeaderAdd visible={canCreate && companies.length > 0} onPress={() => setAddVisible(true)} label={t('companies.addCompany')} bottomOffset={floatingOffset} />

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: bottomInset }]}
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={handleRefresh} />}
        keyboardShouldPersistTaps="handled"
      >
        {/* Active companies */}
        {companies.length === 0 ? (
          <EmptyState icon="business-outline" title={t('companies.noCompanies')} />
        ) : (
          <Section>
            {companies.map((item) => {
              const isActive = item.id === selectedCompanyId;
              const subtitle = `${item.isIndividual ? t('companies.cnp') : 'CIF'}: ${item.cif} · ${item.city}${item.isIndividual ? ` · ${t('companies.individualBadge')}` : ''}`;
              return (
                <ListRow
                  key={item.id}
                  title={item.name}
                  titleLines={2}
                  subtitle={subtitle}
                  subtitleLines={2}
                  trailing={
                    <View style={styles.itemRight}>
                      {item.syncEnabled && <Icon name="sync" size={16} color={colors.success} />}
                      {isActive && <StatusPill tone="info" label={t('common.active')} />}
                    </View>
                  }
                  chevron
                  accessibilityLabel={isActive ? `${item.name}, ${t('common.active')}` : item.name}
                  onPress={() => router.push(`/(tabs)/menu/companies/${item.id}`)}
                />
              );
            })}
          </Section>
        )}

        {/* Pending deletion */}
        {deletedCompanies.length > 0 && (
          <Section title={t('companies.pendingDeletion')} style={styles.deleted}>
            {deletedCompanies.map((company) => (
              <ListRow
                key={company.id}
                title={company.name}
                subtitle={`${company.isIndividual ? 'CNP' : 'CIF'}: ${company.cif} · ${t('companies.daysRemaining', { days: getDaysRemaining(company.hardDeleteAt) })}`}
                trailing={
                  <Button
                    title={t('companies.restore')}
                    variant="secondary"
                    size="sm"
                    icon="refresh-outline"
                    loading={restoreMutation.isPending}
                    onPress={() => restoreMutation.mutate(company.id)}
                  />
                }
              />
            ))}
          </Section>
        )}

        {canCreate && companies.length === 0 && addCard}
      </ScrollView>

      <Modal visible={addVisible} animationType="slide" transparent onRequestClose={() => setAddVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav}>
          <Pressable style={styles.sheetOverlay} onPress={() => setAddVisible(false)} accessibilityRole="button" accessibilityLabel={t('common.close')} />
          <View style={[styles.sheet, { backgroundColor: colors.groupedBackground }]}>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
              {addCard}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <UpgradeModal
        visible={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        feature={t('plan.maxCompanies').toLowerCase()}
        currentLimit={maxCompanies}
      />

      {/* ANAF Token Setup Modal */}
      <Modal visible={showTokenSetup} transparent animationType="fade" onRequestClose={() => setShowTokenSetup(false)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowTokenSetup(false)} accessibilityRole="button" accessibilityLabel={t('common.close')} />
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.successTint }]}>
              <Icon name="checkmark" size={28} color={colors.onSuccessTint} />
            </View>

            <ThemedText variant="title" style={styles.centered}>{t('anaf.noTokenSetupTitle')}</ThemedText>
            <ThemedText variant="secondary" style={[styles.centered, styles.modalText]}>{t('anaf.noTokenSetupDesc')}</ThemedText>

            <View style={[styles.stepsCard, { backgroundColor: colors.surfaceVariant }]}>
              <View style={styles.stepRow}>
                <View style={[styles.stepNumber, { backgroundColor: colors.primaryTint }]}>
                  <ThemedText variant="footnote" tabular style={{ color: colors.onPrimaryTint }}>1</ThemedText>
                </View>
                <ThemedText variant="bodyMedium" style={styles.stepText}>{t('anaf.accountantDescription')}</ThemedText>
              </View>
              <View style={styles.stepRow}>
                <View style={[styles.stepNumber, { backgroundColor: colors.primaryTint }]}>
                  <ThemedText variant="footnote" tabular style={{ color: colors.onPrimaryTint }}>2</ThemedText>
                </View>
                <ThemedText variant="bodyMedium" style={styles.stepText}>{t('anaf.saveToken')}</ThemedText>
              </View>
              <View style={styles.stepRow}>
                <View style={[styles.stepNumber, { backgroundColor: colors.successTint }]}>
                  <Icon name="sync-outline" size={14} color={colors.onSuccessTint} />
                </View>
                <ThemedText variant="bodyMedium" style={styles.stepText}>{t('efactura.syncEnabled')}</ThemedText>
              </View>
            </View>

            <Button
              title={t('anaf.noTokenSetupNow')}
              icon="key-outline"
              fullWidth
              onPress={() => {
                setShowTokenSetup(false);
                router.push('/(tabs)/efactura/anaf-token' as any);
              }}
            />
            <Button title={t('anaf.noTokenSetupLater')} variant="ghost" fullWidth onPress={() => setShowTokenSetup(false)} style={styles.later} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: spacing.md },
  itemRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  deleted: { marginTop: spacing.sm },
  addCard: { gap: spacing.md, marginTop: spacing.md },
  addTitle: { marginTop: spacing.xs },
  help: { marginBottom: spacing.xs },
  submit: { marginTop: spacing.xs },
  registry: { marginTop: -spacing.xs },
  registryLoading: { paddingVertical: spacing.md },
  noResults: { textAlign: 'center', paddingVertical: spacing.md },
  kav: { flex: 1, justifyContent: 'flex-end' },
  sheetOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  // Token setup modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  card: {
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
  },
  iconCircle: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.md },
  centered: { textAlign: 'center' },
  modalText: { marginTop: spacing.xs, marginBottom: spacing.md },
  stepsCard: { width: '100%', borderRadius: borderRadius.group, padding: spacing.md, marginBottom: spacing.lg, gap: spacing.smd },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepNumber: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  stepText: { flex: 1 },
  later: { marginTop: spacing.xs },
});
