import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Switch } from '../../../../src/components/ui/Switch';
import { showToast } from '../../../../src/utils/feedback';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import { teamApi, type TeamMember, type PermissionsReference } from '../../../../src/api/team';
import { companyApi } from '../../../../src/api/companies';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { CompanyPicker } from '../../../../src/components/ui/CompanyPicker';
import { BottomActionBar, Button, ListRow, Section, ThemedText } from '../../../../src/components/ui';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';

const ALL_ROLES = ['owner', 'admin', 'accountant', 'employee'];

const ROLE_ICONS: Record<string, string> = {
  owner: 'star-outline',
  admin: 'shield-outline',
  accountant: 'calculator-outline',
  employee: 'person-outline',
};

const CATEGORY_LABELS: Record<string, Record<string, string>> = {
  ro: {
    company: 'Companie', client: 'Clienti', product: 'Produse',
    invoice: 'Facturi', recurring_invoice: 'Facturi recurente',
    series: 'Serii documente', payment: 'Plati', efactura: 'e-Factura',
    settings: 'Setari', org: 'Organizatie', import: 'Import',
    export: 'Export', webhook: 'Webhook', api_key: 'Chei API',
    backup: 'Backup', email_template: 'Sabloane email',
    report: 'Rapoarte', borderou: 'Borderou',
  },
  en: {
    company: 'Company', client: 'Clients', product: 'Products',
    invoice: 'Invoices', recurring_invoice: 'Recurring invoices',
    series: 'Document series', payment: 'Payments', efactura: 'e-Invoice',
    settings: 'Settings', org: 'Organization', import: 'Import',
    export: 'Export', webhook: 'Webhook', api_key: 'API Keys',
    backup: 'Backup', email_template: 'Email templates',
    report: 'Reports', borderou: 'Bank statements',
  },
};

export default function EditMemberScreen() {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();

  const lang = i18n.language?.startsWith('ro') ? 'ro' : 'en';

  const { data: teamData, isLoading: teamLoading } = useQuery({
    queryKey: ['team-members'],
    queryFn: () => teamApi.listMembers().then((r) => r.data),
  });

  const { data: companiesData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.list().then((r) => r.data.data),
  });

  const { data: permRef } = useQuery({
    queryKey: ['permissions-reference'],
    queryFn: () => teamApi.getPermissionsReference().then((r) => r.data),
  });

  const member = teamData?.data?.find((m: TeamMember) => m.id === id);
  const companies = companiesData ?? [];

  const [role, setRole] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [useCustomPermissions, setUseCustomPermissions] = useState(false);
  const [customPermissions, setCustomPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (member) {
      setRole(member.role);
      setIsActive(member.isActive);
      setSelectedCompanyIds(member.allowedCompanies.map((c) => c.id));
      setUseCustomPermissions(member.hasCustomPermissions);
      if (member.hasCustomPermissions) {
        setCustomPermissions([...member.permissions]);
      } else if (permRef) {
        setCustomPermissions([...(permRef.roleDefaults[member.role] ?? [])]);
      }
    }
  }, [member, permRef]);

  // When role changes and custom permissions is off, update to new role defaults
  useEffect(() => {
    if (!useCustomPermissions && permRef && role) {
      setCustomPermissions([...(permRef.roleDefaults[role] ?? [])]);
    }
  }, [role, useCustomPermissions, permRef]);

  // When toggling custom permissions off, reset to role defaults
  useEffect(() => {
    if (!useCustomPermissions && permRef && role) {
      setCustomPermissions([...(permRef.roleDefaults[role] ?? [])]);
    }
  }, [useCustomPermissions]);

  const showCompanyRestrictions = role === 'accountant' || role === 'employee';

  const toggleCompany = (companyId: string) => {
    setSelectedCompanyIds((prev) =>
      prev.includes(companyId) ? prev.filter((id) => id !== companyId) : [...prev, companyId]
    );
  };

  const togglePermission = (perm: string) => {
    setCustomPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const toggleCategory = (category: string) => {
    if (!permRef) return;
    const catPerms = permRef.permissions[category] ?? [];
    const allSelected = catPerms.every((p) => customPermissions.includes(p));
    if (allSelected) {
      setCustomPermissions((prev) => prev.filter((p) => !catPerms.includes(p)));
    } else {
      setCustomPermissions((prev) => {
        const next = [...prev];
        for (const p of catPerms) {
          if (!next.includes(p)) next.push(p);
        }
        return next;
      });
    }
  };

  const isCategoryFullySelected = (category: string): boolean => {
    if (!permRef) return false;
    const catPerms = permRef.permissions[category] ?? [];
    return catPerms.length > 0 && catPerms.every((p) => customPermissions.includes(p));
  };

  const isCategoryPartiallySelected = (category: string): boolean => {
    if (!permRef) return false;
    const catPerms = permRef.permissions[category] ?? [];
    const count = catPerms.filter((p) => customPermissions.includes(p)).length;
    return count > 0 && count < catPerms.length;
  };

  const isRoleDefault = (perm: string): boolean => {
    if (!permRef) return false;
    return (permRef.roleDefaults[role] ?? []).includes(perm);
  };

  const getCategoryLabel = (category: string): string => {
    return CATEGORY_LABELS[lang]?.[category] ?? category;
  };

  const handleSave = async () => {
    if (!member) return;
    setSaving(true);

    try {
      await teamApi.updateMember(member.id, {
        role,
        isActive,
        // Sent only when changed: an empty list means every company, so re-sending the empty
        // list of a member whose companies were deleted would open all of them.
        ...(showCompanyRestrictions && !sameCompanies(selectedCompanyIds, member.allowedCompanies.map((c) => c.id))
          ? { allowedCompanies: selectedCompanyIds }
          : {}),
        permissions: useCustomPermissions ? customPermissions : null,
      });
      qc.invalidateQueries({ queryKey: ['team-members'] });
      showToast.success(t('team.updateSuccess'));
      router.back();
    } catch (err: any) {
      showToast.error(t('team.updateError'), err?.response?.data?.error ?? t('error.generic'));
    } finally {
      setSaving(false);
    }
  };

  if (teamLoading || !member) return <LoadingScreen />;

  const fullName = [member.user.firstName, member.user.lastName].filter(Boolean).join(' ') || member.user.email;

  const checkbox = (checked: boolean, partial: boolean, disabled: boolean) => (
    <View
      style={[
        styles.checkbox,
        { borderColor: colors.border },
        (checked || partial) && { borderColor: colors.primary },
        checked && { backgroundColor: colors.primary },
        partial && !checked && { backgroundColor: colors.primaryTint },
        disabled && styles.disabled,
      ]}
    >
      {checked ? <Icon name="checkmark" size={12} color={colors.onPrimary} /> : null}
      {partial && !checked ? <Icon name="remove" size={12} color={colors.primary} /> : null}
    </View>
  );

  const initials =
    ((member.user.firstName?.[0] ?? '') + (member.user.lastName?.[0] ?? '')).toUpperCase() ||
    member.user.email[0].toUpperCase();
  const permsLocked = !useCustomPermissions || saving;

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <View style={styles.memberHead}>
          <View style={[styles.avatar, { backgroundColor: colors.primaryTint }]}>
            <ThemedText variant="sectionTitle" style={{ color: colors.onPrimaryTint }}>{initials}</ThemedText>
          </View>
          <View style={styles.memberText}>
            <ThemedText variant="title" numberOfLines={1}>{fullName}</ThemedText>
            <ThemedText variant="secondary" numberOfLines={1}>{member.user.email}</ThemedText>
          </View>
        </View>

        <Section title={t('team.inviteRole')}>
          {ALL_ROLES.map((r) => {
            const selected = role === r;
            return (
              <ListRow
                key={r}
                title={t(`team.roles.${r}`)}
                leading={<Icon name={ROLE_ICONS[r] as any} size={22} color={selected ? colors.primary : colors.textTertiary} />}
                trailing={selected ? <Icon name="checkmark" size={20} color={colors.primary} /> : undefined}
                onPress={() => setRole(r)}
                disabled={saving}
                accessibilityLabel={t(`team.roles.${r}`)}
              />
            );
          })}
        </Section>

        <Section>
          <ListRow
            title={t('common.active')}
            trailing={<Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: colors.primary }} disabled={saving} />}
          />
        </Section>

        {showCompanyRestrictions && companies.length > 0 && (
          <Section title={t('team.selectCompanies')} footer={t('team.selectCompaniesHelp')}>
            <CompanyPicker
                companies={companies}
                selected={selectedCompanyIds}
                onToggle={toggleCompany}
                disabled={saving}
              />
          </Section>
        )}

        <Section footer={t('team.customPermissionsHelp')}>
          <ListRow
            title={t('team.customPermissions')}
            trailing={<Switch value={useCustomPermissions} onValueChange={setUseCustomPermissions} trackColor={{ true: colors.primary }} disabled={saving} />}
          />
        </Section>

        {permRef &&
          Object.entries(permRef.permissions).map(([category, perms], idx) => (
            <Section key={category} title={idx === 0 ? `${t('team.customPermissions')}` : undefined} style={styles.permSection}>
              <ListRow
                title={getCategoryLabel(category)}
                leading={checkbox(isCategoryFullySelected(category), isCategoryPartiallySelected(category), !useCustomPermissions)}
                onPress={() => useCustomPermissions && toggleCategory(category)}
                disabled={permsLocked}
              />
              {perms.map((perm) => (
                <ListRow
                  key={perm}
                  title={perm}
                  leading={checkbox(customPermissions.includes(perm), false, !useCustomPermissions)}
                  trailing={isRoleDefault(perm) ? <Icon name="shield-outline" size={14} color={colors.textTertiary} /> : undefined}
                  onPress={() => useCustomPermissions && togglePermission(perm)}
                  disabled={permsLocked}
                  style={styles.permRow}
                />
              ))}
            </Section>
          ))}
      </ScrollView>

      <BottomActionBar followKeyboard>
        <Button title={t('common.save')} loading={saving} onPress={handleSave} fullWidth />
      </BottomActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  container: { padding: spacing.md, gap: spacing.md, paddingBottom: 120 },
  memberHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  memberText: { flex: 1 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  permSection: { marginTop: 0 },
  permRow: { minHeight: 40 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
});

function sameCompanies(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}
