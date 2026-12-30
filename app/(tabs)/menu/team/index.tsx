import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { PullRefreshControl } from '../../../../src/components/ui/PullRefreshControl';
import { FlashList } from '@shopify/flash-list';
import { showToast, confirm, showActionSheet } from '../../../../src/utils/feedback';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { teamApi, type TeamMember, type Invitation } from '../../../../src/api/team';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ContextMenuWrapper, type ContextMenuAction } from '../../../../src/components/ui/ContextMenuWrapper';
import { Fab, IconButton, ListRow, Section, StatusPill, ThemedText, type TextColor } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { formatDate } from '../../../../src/utils/date';
import { spacing, borderRadius } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';

const ROLE_TONES: Record<string, TextColor> = {
  owner: 'error',
  admin: 'warning',
  accountant: 'primary',
  employee: 'secondary',
};

function getInitials(member: TeamMember): string {
  const first = member.user.firstName?.[0] ?? '';
  const last = member.user.lastName?.[0] ?? '';
  return (first + last).toUpperCase() || member.user.email[0].toUpperCase();
}

function getFullName(member: TeamMember): string {
  const name = [member.user.firstName, member.user.lastName].filter(Boolean).join(' ');
  return name || member.user.email;
}

export default function TeamScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const roleLabel = (role: string) => t(`team.roles.${role}`, { defaultValue: role });
  const { can } = usePermissions();
  const router = useRouter();
  const qc = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['team-members'],
    queryFn: () => teamApi.listMembers().then((r) => r.data),
  });

  const { data: invitationsData, refetch: refetchInvitations } = useQuery({
    queryKey: ['team-invitations'],
    queryFn: () => teamApi.listInvitations().then((r) => r.data),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => teamApi.cancelInvitation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-invitations'] });
      showToast.success(t('team.cancelSuccess'));
    },
    onError: () => showToast.error(t('team.cancelError')),
  });

  const resendMutation = useMutation({
    mutationFn: (id: string) => teamApi.resendInvitation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-invitations'] });
      showToast.success(t('team.resendSuccess'));
    },
    onError: () => showToast.error(t('team.resendError')),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => teamApi.removeMember(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-members'] });
      showToast.success(t('team.removeSuccess'));
    },
    onError: () => showToast.error(t('team.removeError')),
  });

  const members = data?.data ?? [];
  const meta = data?.meta;
  const invitations = invitationsData?.data ?? [];
  const canManage = (meta?.canManage ?? false) && can(P.ORG_MANAGE_MEMBERS);

  const handleRefresh = () => {
    refetch();
    refetchInvitations();
  };

  const handleMemberPress = (member: TeamMember) => {
    if (!canManage || member.isCurrentUser) return;
    router.push({ pathname: '/(tabs)/menu/team/edit-member', params: { id: member.id } });
  };

  const handleReactivate = async (member: TeamMember) => {
    try {
      await teamApi.updateMember(member.id, { isActive: true });
      qc.invalidateQueries({ queryKey: ['team-members'] });
      showToast.success(t('team.updateSuccess'));
    } catch {
      showToast.error(t('team.updateError'));
    }
  };

  const confirmRemove = async (member: TeamMember) => {
    if (await confirm({ title: getFullName(member), message: t('team.removeConfirm'), confirmLabel: t('team.removeMember'), destructive: true })) {
      removeMutation.mutate(member.id);
    }
  };

  const confirmCancelInvite = async (inv: Invitation) => {
    if (await confirm({
      title: inv.email,
      message: t('team.cancelInviteConfirm'),
      confirmLabel: t('team.cancelInviteAction'),
      destructive: true,
    })) {
      cancelMutation.mutate(inv.id);
    }
  };

  const openInvitationActions = (inv: Invitation) => {
    showActionSheet({
      title: inv.email,
      actions: [
        { label: t('team.resendInvite'), icon: 'mail-outline', onPress: () => resendMutation.mutate(inv.id) },
        { label: t('team.cancelInviteAction'), icon: 'close-circle-outline', destructive: true, onPress: () => confirmCancelInvite(inv) },
      ],
    });
  };

  const openMemberActions = (member: TeamMember) => {
    const actions = [
      { label: t('team.editMember'), icon: 'create-outline', onPress: () => handleMemberPress(member) },
      member.isActive
        ? { label: t('team.removeMember'), icon: 'person-remove-outline', destructive: true, onPress: () => confirmRemove(member) }
        : { label: t('team.reactivateMember'), icon: 'person-add-outline', onPress: () => handleReactivate(member) },
    ];
    showActionSheet({ title: getFullName(member), actions });
  };

  if (isLoading) return <LoadingScreen />;

  const canActOn = (m: TeamMember) => canManage && !m.isCurrentUser && !m.isSuperAdmin;

  const Avatar = ({ text }: { text: string }) => (
    <View style={[styles.avatar, { backgroundColor: colors.primaryTint }]}>
      <ThemedText variant="rowTitle" style={{ color: colors.onPrimaryTint }}>{text}</ThemedText>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      {canManage && Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <IconButton
                variant="header"
                size={36}
                icon="add"
                accessibilityLabel={t('team.inviteMember')}
                onPress={() => router.push('/(tabs)/menu/team/invite')}
              />
            ),
          }}
        />
      ) : null}
      <FlashList
        data={[...members]}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          invitations.length === 0 ? (
            <EmptyState icon="people-outline" title={t('team.noMembers')} />
          ) : null
        }
        refreshControl={<PullRefreshControl refreshing={false} onRefresh={handleRefresh} />}
        ListHeaderComponent={
          <>
            {meta && (
              <ThemedText variant="secondary" tabular style={styles.count}>
                {t('team.memberCount', { count: meta.currentCount, max: meta.maxUsers })}
              </ThemedText>
            )}

            {canManage && invitations.length > 0 && (
              <Section title={`${t('team.pendingInvitations')} (${invitations.length})`} style={styles.invitations}>
                {invitations.map((inv) => {
                  const invActions: ContextMenuAction[] = [
                    { key: 'resend', title: t('team.resendInvite'), onSelect: () => resendMutation.mutate(inv.id) },
                    { key: 'cancel', title: t('team.cancelInvite'), destructive: true, onSelect: () => confirmCancelInvite(inv) },
                  ];
                  return (
                    <ContextMenuWrapper key={inv.id} actions={invActions}>
                      <View style={styles.rowWrap}>
                        <ListRow
                          title={inv.email}
                          subtitle={`${roleLabel(inv.role)} · ${t('team.expiresAt')} ${formatDate(inv.expiresAt)}`}
                          leading={<Icon name="mail-outline" size={22} color={colors.warning} />}
                          onPress={() => openInvitationActions(inv)}
                          style={styles.rowFlex}
                        />
                        <IconButton
                          icon="ellipsis-horizontal"
                          accessibilityLabel={t('common.moreActions')}
                          onPress={() => openInvitationActions(inv)}
                          style={styles.more}
                        />
                      </View>
                    </ContextMenuWrapper>
                  );
                })}
              </Section>
            )}
          </>
        }
        renderItem={({ item, index }: { item: TeamMember; index: number }) => {
          const memberActions: ContextMenuAction[] = [];
          if (canActOn(item)) {
            if (item.isActive) {
              memberActions.push({
                key: 'remove',
                title: t('team.removeMember'),
                destructive: true,
                onSelect: () => confirmRemove(item),
              });
            } else {
              memberActions.push({
                key: 'reactivate',
                title: t('team.reactivateMember') ?? t('common.activate'),
                onSelect: () => handleReactivate(item),
              });
            }
          }
          const first = index === 0;
          const last = index === members.length - 1;
          const extra = item.allowedCompanies.length > 0
            ? ` · ${t('team.restrictedCompanies', { count: item.allowedCompanies.length })}`
            : item.companyAccessRestricted
              ? ` · ${t('team.noCompanies')}`
              : '';
          return (
            <ContextMenuWrapper actions={memberActions}>
              <View
                style={[
                  styles.rowWrap,
                  { backgroundColor: colors.surface },
                  !item.isActive && styles.inactive,
                  first && styles.first,
                  last && styles.last,
                  !last && { borderBottomColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <ListRow
                  title={item.isCurrentUser ? `${getFullName(item)} (${t('team.you')})` : getFullName(item)}
                  subtitle={`${item.user.email}${extra}`}
                  leading={<Avatar text={getInitials(item)} />}
                  // Rows nobody can act on are not pressable, but stay at full contrast.
                  onPress={!canManage || item.isCurrentUser || item.isSuperAdmin ? undefined : () => handleMemberPress(item)}
                  style={styles.rowFlex}
                  trailing={
                    <View style={styles.trailing}>
                      <ThemedText variant="footnote" color={ROLE_TONES[item.role] ?? 'secondary'}>
                        {roleLabel(item.role)}
                      </ThemedText>
                      {!item.isActive ? <StatusPill tone="error" label={t('common.inactive')} /> : null}
                    </View>
                  }
                />
                {canActOn(item) ? (
                  <IconButton
                    icon="ellipsis-horizontal"
                    accessibilityLabel={t('common.moreActions')}
                    onPress={() => openMemberActions(item)}
                    style={styles.more}
                  />
                ) : null}
              </View>
            </ContextMenuWrapper>
          );
        }}
      />

      {canManage && Platform.OS !== 'ios' ? (
        <Fab
          icon="person-add-outline"
          onPress={() => router.push('/(tabs)/menu/team/invite')}
          accessibilityLabel={t('team.inviteMember')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: spacing.md, paddingBottom: 112 },
  count: { marginBottom: spacing.sm, marginHorizontal: spacing.xs },
  invitations: { marginBottom: spacing.lg },
  rowWrap: { flexDirection: 'row', alignItems: 'center' },
  rowFlex: { flex: 1 },
  first: { borderTopLeftRadius: borderRadius.group, borderTopRightRadius: borderRadius.group },
  last: { borderBottomLeftRadius: borderRadius.group, borderBottomRightRadius: borderRadius.group },
  inactive: { opacity: 0.6 },
  trailing: { alignItems: 'flex-end', gap: spacing.xs },
  more: { marginRight: spacing.xs },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
