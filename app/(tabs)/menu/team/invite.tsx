import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { showToast } from '../../../../src/utils/feedback';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { teamApi } from '../../../../src/api/team';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { CompanyPicker } from '../../../../src/components/ui/CompanyPicker';
import { BottomActionBar, Button, Section, SegmentedControl, TextField, ThemedText } from '../../../../src/components/ui';
import { spacing } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';

const ROLES = ['admin', 'accountant', 'employee'];

export default function InviteScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const companies = useCompanyStore((s) => s.companies);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState('accountant');
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const showCompanyPicker = role === 'accountant' || role === 'employee';

  const toggleCompany = (companyId: string) => {
    setSelectedCompanies((prev) =>
      prev.includes(companyId)
        ? prev.filter((id) => id !== companyId)
        : [...prev, companyId],
    );
  };

  const handleRoleChange = (newRole: string) => {
    setRole(newRole);
    if (newRole === 'admin') {
      setSelectedCompanies([]);
    }
  };

  const handleSubmit = async () => {
    if (!isValidEmail) return;

    setLoading(true);
    setError('');

    try {
      const payload: { email: string; role: string; allowedCompanies?: string[] } = {
        email: email.trim().toLowerCase(),
        role,
      };
      if (showCompanyPicker && selectedCompanies.length > 0) {
        payload.allowedCompanies = selectedCompanies;
      }
      await teamApi.createInvitation(payload);
      qc.invalidateQueries({ queryKey: ['team-invitations'] });
      qc.invalidateQueries({ queryKey: ['team-members'] });
      showToast.success(t('team.inviteSuccess'));
      router.back();
    } catch (err: any) {
      const code = err?.response?.data?.code;
      if (code === 'ALREADY_MEMBER') {
        setError(t('team.alreadyMember'));
      } else if (code === 'ALREADY_INVITED') {
        setError(t('team.alreadyInvited'));
      } else if (code === 'PLAN_LIMIT') {
        setError(t('team.planLimit'));
      } else {
        setError(err?.response?.data?.error ?? t('team.inviteError'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <KeyboardAwareScrollView style={styles.scroll} contentContainerStyle={styles.container} bottomOffset={20} keyboardShouldPersistTaps="handled">
        <TextField
          label={t('team.inviteEmail')}
          placeholder="email@exemplu.ro"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!loading}
          error={error || undefined}
        />

        <View style={styles.block}>
          <ThemedText variant="groupLabel" style={[styles.label, { color: colors.onGroupedSecondary }]}>
            {t('team.inviteRole')}
          </ThemedText>
          <SegmentedControl
            options={ROLES.map((r) => ({ value: r, label: t(`team.roles.${r}`) }))}
            value={role}
            onChange={handleRoleChange}
            accessibilityLabel={t('team.inviteRole')}
          />
        </View>

        {showCompanyPicker && companies.length > 0 && (
          <Section title={t('team.selectCompanies')} footer={t('team.selectCompaniesHelp')}>
            <CompanyPicker
                companies={companies}
                selected={selectedCompanies}
                onToggle={toggleCompany}
                disabled={loading}
              />
          </Section>
        )}
      </KeyboardAwareScrollView>

      <BottomActionBar followKeyboard>
        <Button
          title={t('team.sendInvite')}
          icon="send-outline"
          loading={loading}
          disabled={!isValidEmail}
          onPress={handleSubmit}
          fullWidth
        />
      </BottomActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  container: { padding: spacing.md, gap: spacing.mdl, paddingBottom: 120 },
  block: { gap: spacing.sm },
  label: { marginHorizontal: spacing.xs },
});
