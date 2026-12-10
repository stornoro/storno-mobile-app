import React, { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Pressable, Linking, Alert, ActivityIndicator, ActionSheetIOS, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../../../src/stores/authStore';
import { authApi } from '../../../../src/api/auth';
import { formatDateTime } from '../../../../src/utils/date';
import { getApiBaseUrl } from '../../../../src/utils/constants';
import { spacing } from '../../../../src/theme';
import { Button, ListRow, Section, StatusPill, ThemedText, KeyValueRow } from '../../../../src/components/ui';
import { Icon } from '../../../../src/components/ui/Icon';
import { useTheme } from '../../../../src/hooks/useTheme';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const fetchUser = useAuthStore((s) => s.fetchUser);
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [avatarKey, setAvatarKey] = useState(0);

  const avatarUri = user?.avatarUrl && token
    ? `${getApiBaseUrl()}${user.avatarUrl}`
    : null;

  const pickImage = useCallback(async (source: 'camera' | 'library') => {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    };

    const result = source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('avatar', {
        uri: asset.uri,
        type: asset.mimeType || 'image/jpeg',
        name: `avatar.${(asset.mimeType || 'image/jpeg').split('/')[1] || 'jpg'}`,
      } as any);

      await authApi.uploadAvatar(formData);
      await fetchUser();
      setAvatarKey((k) => k + 1);
    } catch {
      Alert.alert(t('common.error'), t('settings.profile.uploadAvatarError'));
    } finally {
      setUploading(false);
    }
  }, [fetchUser]);

  const removeAvatar = useCallback(async () => {
    setUploading(true);
    try {
      await authApi.deleteAvatar();
      await fetchUser();
      setAvatarKey((k) => k + 1);
    } catch {
      Alert.alert(t('common.error'), t('settings.profile.deleteAvatarError'));
    } finally {
      setUploading(false);
    }
  }, [fetchUser]);

  const showAvatarOptions = useCallback(() => {
    const options = [t('settings.profile.chooseFromGallery'), t('settings.profile.takePhoto')];
    if (user?.avatarUrl) options.push(t('settings.profile.deleteAvatar'));
    options.push(t('common.cancel'));

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: options.length - 1, destructiveButtonIndex: user?.avatarUrl ? options.length - 2 : undefined },
        (index) => {
          if (index === 0) pickImage('library');
          else if (index === 1) pickImage('camera');
          else if (index === 2 && user?.avatarUrl) removeAvatar();
        },
      );
    } else {
      Alert.alert('Avatar', undefined, [
        { text: t('settings.profile.chooseFromGallery'), onPress: () => pickImage('library') },
        { text: t('settings.profile.takePhoto'), onPress: () => pickImage('camera') },
        ...(user?.avatarUrl ? [{ text: t('settings.profile.deleteAvatar'), style: 'destructive' as const, onPress: removeAvatar }] : []),
        { text: t('common.cancel'), style: 'cancel' as const },
      ]);
    }
  }, [user?.avatarUrl, pickImage, removeAvatar]);

  if (!user) return null;

  const initials = `${(user.firstName?.[0] ?? '').toUpperCase()}${(user.lastName?.[0] ?? '').toUpperCase()}`;
  const memberSince = user.createdAt ? new Date(user.createdAt) : null;
  const memberMonths = memberSince
    ? Math.max(1, Math.round((Date.now() - memberSince.getTime()) / (1000 * 60 * 60 * 24 * 30)))
    : null;

  const planLabel =
    user.plan?.plan === 'business' ? t('plan.business')
    : user.plan?.plan === 'professional' ? t('plan.professional')
    : user.plan?.plan === 'starter' ? t('plan.starter')
    : user.plan?.plan === 'freemium' ? t('plan.freemium')
    : user.plan?.plan === 'trial' ? t('plan.trial')
    : t('plan.free');

  return (
    <ScrollView
      style={{ backgroundColor: colors.groupedBackground }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={styles.hero}>
        <Pressable
          style={styles.avatarOuter}
          onPress={showAvatarOptions}
          disabled={uploading}
          accessibilityRole="button"
          accessibilityLabel={t('settings.profile.chooseFromGallery')}
        >
          {avatarUri ? (
            <Image
              key={avatarKey}
              source={{ uri: avatarUri, headers: { Authorization: `Bearer ${token}` } }}
              style={styles.avatar}
              cachePolicy="disk"
              transition={200}
            />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <ThemedText variant="title" style={{ color: colors.onPrimary }}>{initials}</ThemedText>
            </View>
          )}
          {uploading ? (
            <View style={[styles.avatarOverlay, { backgroundColor: colors.primary }]}>
              <ActivityIndicator color={colors.onPrimary} />
            </View>
          ) : (
            <View style={[styles.editBadge, { backgroundColor: colors.primary, borderColor: colors.groupedBackground }]}>
              <Icon name="camera" size={14} color={colors.onPrimary} />
            </View>
          )}
        </Pressable>
        <ThemedText variant="title">{user.firstName} {user.lastName}</ThemedText>
        <ThemedText variant="secondary">{user.email}</ThemedText>
        <View style={styles.badges}>
          {user.roles?.includes('ROLE_ADMIN') && (
            <StatusPill tone="error" icon="shield-checkmark" label={t('team.roles.admin')} />
          )}
          {user.emailVerified && (
            <StatusPill tone="success" icon="mail" label={t('settings.profile.emailVerified')} />
          )}
          {user.active && <StatusPill tone="info" icon="checkmark-circle" label={t('common.active')} />}
        </View>
      </View>

      <Section title={t('settings.profile.personalInfo')}>
        <KeyValueRow label={t('settings.profile.firstName')} value={user.firstName ?? '-'} />
        <KeyValueRow label={t('settings.profile.lastName')} value={user.lastName ?? '-'} />
        <KeyValueRow label={t('settings.profile.email')} value={user.email} />
        {user.phone ? <KeyValueRow label={t('settings.profile.phone')} value={user.phone} /> : null}
        <ListRow
          title={t('settings.timezone')}
          value={user.timezone}
          chevron
          onPress={() => router.push('/(tabs)/menu/settings/timezone')}
        />
      </Section>

      {user.plan && (
        <Section title={t('settings.profile.planAndSubscription')}>
          <View style={styles.planHeader}>
            <View style={styles.planName}>
              <Icon name="diamond-outline" size={18} color={colors.primaryText} />
              <ThemedText variant="rowTitle" color="primary">{planLabel.toUpperCase()}</ThemedText>
            </View>
            {user.plan.trialActive && (
              <StatusPill
                tone="warning"
                icon="time-outline"
                label={t('plan.trialDaysLeft', { count: user.plan.trialDaysLeft })}
              />
            )}
          </View>
          <KeyValueRow
            label={t('plan.maxCompanies')}
            value={user.plan.features.maxCompanies >= 999999 ? t('plan.unlimited') : String(user.plan.features.maxCompanies)}
            tabular
          />
          <KeyValueRow
            label={t('plan.maxUsers')}
            value={user.plan.features.maxUsersPerOrg >= 999999 ? t('plan.unlimited') : String(user.plan.features.maxUsersPerOrg)}
            tabular
          />
          <KeyValueRow
            label={t('plan.syncInterval')}
            value={
              user.plan.features.syncIntervalSeconds >= 86400 ? t('plan.syncDaily')
              : user.plan.features.syncIntervalSeconds >= 3600 ? t('plan.syncHours', { count: Math.round(user.plan.features.syncIntervalSeconds / 3600) })
              : t('plan.syncMinutes', { minutes: Math.round(user.plan.features.syncIntervalSeconds / 60) })
            }
            tabular
          />
          <KeyValueRow
            label={t('plan.maxInvoicesPerMonth')}
            value={user.plan.features.maxInvoicesPerMonth === 0 ? t('plan.unlimited') : String(user.plan.features.maxInvoicesPerMonth)}
            tabular
          />
          <KeyValueRow
            label={t('plan.pdfGeneration')}
            value={user.plan.features.pdfGeneration ? t('common.yes') : t('common.no')}
          />
          <KeyValueRow
            label={t('plan.apiAccess')}
            value={user.plan.features.apiAccess ? t('common.yes') : t('common.no')}
          />
        </Section>
      )}

      {user.organization && (
        <Section title={t('settings.profile.organizationSection')}>
          <KeyValueRow label={t('settings.organizationName')} value={user.organization.name} />
          {user.organization.createdAt ? (
            <KeyValueRow label={t('settings.createdAt')} value={formatDateTime(user.organization.createdAt)} tabular />
          ) : null}
        </Section>
      )}

      <Section title={t('settings.profile.accountSection')}>
        <KeyValueRow
          label={t('settings.profile.memberSince')}
          value={memberSince ? formatDateTime(user.createdAt) : '-'}
          tabular
        />
        {memberMonths ? (
          <KeyValueRow
            label={t('settings.profile.tenure')}
            value={memberMonths < 12
              ? t('settings.profile.month', { count: memberMonths })
              : t('settings.profile.year', { count: Math.floor(memberMonths / 12) })
            }
          />
        ) : null}
        {user.lastConnectedAt ? (
          <KeyValueRow label={t('settings.profile.lastLogin')} value={formatDateTime(user.lastConnectedAt)} tabular />
        ) : null}
      </Section>

      <Button
        title={t('settings.profile.editOnWeb')}
        variant="secondary"
        icon="create-outline"
        onPress={() => Linking.openURL('https://storno.ro/profil')}
        style={styles.editLink}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: 112 },
  hero: { alignItems: 'center', paddingVertical: spacing.lg, gap: 2 },
  avatarOuter: { position: 'relative', marginBottom: spacing.md },
  avatar: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  avatarOverlay: { ...StyleSheet.absoluteFillObject, opacity: 0.7, borderRadius: 40, justifyContent: 'center', alignItems: 'center' },
  editBadge: {
    position: 'absolute', bottom: 0, right: 0, borderRadius: 12, width: 24, height: 24,
    justifyContent: 'center', alignItems: 'center', borderWidth: 2,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: spacing.md },
  planHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: spacing.smd, minHeight: 44,
  },
  planName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  editLink: { marginTop: spacing.lg },
});
