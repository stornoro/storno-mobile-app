import React, { useCallback, useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../../../src/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { usePermissions } from '../../../src/hooks/usePermissions';
import { useModules } from '../../../src/hooks/useModules';
import { P } from '../../../src/utils/permissions';
import { CompanyPicker } from '../../../src/components/menu/CompanyPicker';
import { SearchInput } from '../../../src/components/ui/SearchInput';
import { ScreenHeader, Section, ListRow, ThemedText, StatusPill } from '../../../src/components/ui';
import { notificationApi } from '../../../src/api/notifications';
import { spacing } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { getApiBaseUrl } from '../../../src/utils/constants';
import { confirm } from '../../../src/utils/feedback';

function IconTile({ icon, color }: { icon: keyof typeof Ionicons.glyphMap; color: string }) {
  return (
    <View style={[tileStyles.tile, { backgroundColor: color + '1F' }]}>
      <Icon name={icon} size={18} color={color} />
    </View>
  );
}

const tileStyles = StyleSheet.create({
  tile: { width: 30, height: 30, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
});

export default function MenuScreen() {
  const { colors, commonStyles } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const { can } = usePermissions();
  const { isModuleEnabled } = useModules();
  // an individual person neither sells nor keeps a ledger: no products, series, VAT, sales documents or reports
  const isIndividual = useCompanyStore((s) => !!s.currentCompany()?.isIndividual);
  const companies = useCompanyStore((s) => s.companies);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const currentCompany = companies.find((c) => c.id === selectedCompanyId);

  // The Menu lists the modules, so reload them whenever the tab gains focus (at most every 30 s).
  useFocusEffect(
    useCallback(() => {
      useCompanyStore.getState().refreshCompanies().catch(() => {});
    }, []),
  );
  // The tab layout caches the whole { count } answer under this key: same shape here,
  // then pick the number, or the cached object ends up rendered as text.
  const { data: unreadCount } = useQuery({
    queryKey: ['unreadCount'],
    queryFn: () => notificationApi.unreadCount().then((r) => r.data),
    select: (d) => d.count,
    refetchInterval: 30_000,
  });

  const avatarUri = user?.avatarUrl && token
    ? `${getApiBaseUrl()}${user.avatarUrl}`
    : null;

  const initials = `${(user?.firstName?.[0] ?? '').toUpperCase()}${(user?.lastName?.[0] ?? '').toUpperCase()}`;

  const planLabel = user?.plan
    ? user.plan.plan === 'business' ? 'Business'
    : user.plan.plan === 'professional' ? 'Professional'
    : user.plan.plan === 'starter' ? 'Starter'
    : user.plan.plan === 'freemium' ? 'Freemium'
    : user.plan.plan === 'trial' ? 'Trial'
    : t('plan.free')
    : null;

  const handleLogout = async () => {
    if (await confirm({ title: t('menu.logout'), message: t('menu.logoutConfirm'), confirmLabel: t('menu.logout'), destructive: true })) {
      logout();
    }
  };

  const [query, setQuery] = useState('');
  const go = (route: string) => () => router.push(route as any);

  type Item = { key: string; icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string; badge?: number; destructive?: boolean; visible?: boolean; section?: string; keywords?: string[] };
  type MenuSection = { key: string; label: string; items: Item[] };
  const build = (key: string, label: string, items: Item[]): MenuSection => ({ key, label, items: items.filter((it) => it.visible !== false) });
  const sections: MenuSection[] = useMemo(() => [
    build('company', t('menu.company'), [
      { key: 'companies', icon: 'business-outline', label: t('menu.myCompanies'), onPress: go('/(tabs)/menu/companies'), color: colors.primary },
    ]),
    build('data', t('menu.data'), [
      { key: 'clients', icon: 'people-outline', label: t('menu.clients'), onPress: go('/(tabs)/menu/clients'), color: colors.info, visible: can(P.CLIENT_VIEW) },
      { key: 'suppliers', icon: 'cube-outline', label: t('menu.suppliers'), onPress: go('/(tabs)/menu/suppliers'), color: colors.warning, visible: can(P.CLIENT_VIEW) },
      { key: 'products', icon: 'pricetag-outline', label: t('menu.products'), onPress: go('/(tabs)/menu/products'), color: colors.success, visible: !isIndividual && can(P.PRODUCT_VIEW) },
      { key: 'recurring', icon: 'repeat-outline', label: t('menu.recurringInvoices'), onPress: go('/(tabs)/invoices/recurring'), color: colors.primary, visible: !isIndividual && can(P.RECURRING_INVOICE_VIEW) && isModuleEnabled('recurring_invoices') },
      { key: 'proforma', icon: 'document-text-outline', label: t('menu.proformaInvoices'), onPress: go('/(tabs)/proforma-invoices'), color: colors.success, visible: !isIndividual && can(P.INVOICE_VIEW) && isModuleEnabled('proforma_invoices') },
      { key: 'delivery', icon: 'car-outline', label: t('menu.deliveryNotes'), onPress: go('/(tabs)/delivery-notes'), color: colors.info, visible: !isIndividual && can(P.INVOICE_VIEW) && isModuleEnabled('delivery_notes') },
      { key: 'receipts', icon: 'receipt-outline', label: t('menu.receipts'), onPress: go('/(tabs)/receipts'), color: colors.warning, visible: !isIndividual && can(P.INVOICE_VIEW) && isModuleEnabled('receipts') },
      { key: 'spv', icon: 'file-tray-full-outline', label: t('menu.spvDocuments'), onPress: go('/(tabs)/spv'), color: colors.error, visible: can(P.DECLARATION_VIEW) && isModuleEnabled('spv_messages') },
      { key: 'dosare', icon: 'folder-open-outline', label: t('menu.dosare'), onPress: go('/(tabs)/dosare'), color: colors.primary, visible: can(P.DECLARATION_VIEW) },
      { key: 'fiscalCalendar', icon: 'calendar-number-outline', label: t('menu.fiscalCalendar'), onPress: go('/(tabs)/menu/fiscal-calendar'), color: colors.warning, visible: can(P.DECLARATION_VIEW), keywords: ['termene', 'scadente', 'd300', 'd394', 'd100', 'd112', 'saft', 'anaf'] },
      { key: 'vehicles', icon: 'car-sport-outline', label: t('menu.vehicles'), onPress: go('/(tabs)/menu/vehicles'), color: colors.info, visible: can(P.SETTINGS_VIEW), keywords: ['parc auto', 'masina', 'rca', 'itp', 'rovinieta', 'casco', 'expirari', 'certificat'] },
      { key: 'declarations', icon: 'document-attach-outline', label: t('menu.declarations'), onPress: go('/(tabs)/menu/declarations'), color: colors.error, visible: can(P.DECLARATION_VIEW), keywords: ['declaratii', 'decont', 'd300', 'd394', 'd212', 'anaf'] },
      { key: 'remoteSigning', icon: 'create-outline', label: t('remoteSigning.title'), onPress: go('/(tabs)/menu/remote-signing'), color: colors.primary, keywords: ['semnatura', 'semnare', 'token', 'pdf', 'agent', 'pin', 'signature'] },
    ]),
    build('financial', t('menu.financial'), [
      { key: 'bank', icon: 'card-outline', label: t('menu.bankAccounts'), onPress: go('/(tabs)/menu/bank-accounts'), color: colors.info, visible: can(P.SETTINGS_VIEW), keywords: ['iban'] },
      { key: 'series', icon: 'list-outline', label: t('menu.documentSeries'), onPress: go('/(tabs)/menu/document-series'), color: colors.warning, visible: !isIndividual && can(P.SERIES_VIEW) },
      { key: 'vat', icon: 'calculator-outline', label: t('menu.vatRates'), onPress: go('/(tabs)/menu/vat-rates'), color: colors.primary, visible: !isIndividual && can(P.SETTINGS_VIEW), keywords: ['tva'] },
      { key: 'vatReport', icon: 'bar-chart-outline', label: t('menu.vatReport'), onPress: go('/(tabs)/menu/reports/vat'), color: colors.success, visible: !isIndividual && can(P.REPORT_VIEW) && isModuleEnabled('reports'), keywords: ['tva', 'raport'] },
      { key: 'sales', icon: 'trending-up-outline', label: t('reports.salesAnalysis.title'), onPress: go('/(tabs)/menu/reports/sales'), color: colors.success, visible: !isIndividual && can(P.REPORT_VIEW) && isModuleEnabled('reports'), keywords: ['raport'] },
      { key: 'balances', icon: 'analytics-outline', label: t('reports.balanceAnalysis.title'), onPress: go('/(tabs)/menu/reports/balances'), color: colors.success, visible: !isIndividual && can(P.REPORT_VIEW) && isModuleEnabled('reports'), keywords: ['raport', 'solduri'] },
      { key: 'cash', icon: 'cash-outline', label: t('reports.cashRegister.title'), onPress: go('/(tabs)/menu/reports/cash-register'), color: colors.success, visible: !isIndividual && can(P.REPORT_VIEW) && isModuleEnabled('reports') && isModuleEnabled('cash_register'), keywords: ['raport', 'casa'] },
      { key: 'emailTemplates', icon: 'mail-outline', label: t('menu.emailTemplates'), onPress: go('/(tabs)/menu/email-templates'), color: colors.primary, visible: !isIndividual && can(P.EMAIL_TEMPLATE_VIEW) },
      { key: 'apiKeys', icon: 'key-outline', label: t('menu.apiKeys'), onPress: go('/(tabs)/menu/api-keys'), color: colors.warning, visible: can(P.API_KEY_VIEW), keywords: ['api', 'mcp'] },
      { key: 'oauth', icon: 'apps-outline', label: t('menu.oauth2Apps'), onPress: go('/(tabs)/menu/oauth2-apps'), color: colors.info, visible: can(P.OAUTH2_APP_VIEW) },
    ]),
    build('team', t('menu.team'), [
      { key: 'team', icon: 'people-circle-outline', label: t('menu.teamMembers'), onPress: go('/(tabs)/menu/team'), color: colors.info, visible: can(P.ORG_MANAGE_MEMBERS) },
    ]),
    build('account', t('menu.account'), [
      { key: 'notifications', icon: 'notifications-outline', label: t('nav.notifications'), onPress: go('/(tabs)/notifications'), color: colors.error, badge: unreadCount ?? 0, keywords: ['alerte', 'notificari'] },
      { key: 'organization', icon: 'briefcase-outline', label: t('menu.organization'), onPress: go('/(tabs)/menu/settings/organization'), color: colors.info },
      { key: 'settings', icon: 'settings-outline', label: t('menu.settings'), onPress: go('/(tabs)/menu/settings'), color: colors.onGroupedSecondary },
      { key: 'about', icon: 'information-circle-outline', label: t('menu.about'), onPress: go('/(tabs)/menu/about'), color: colors.onGroupedSecondary },
    ]),
    build('logout', '', [
      { key: 'logout', icon: 'log-out-outline', label: t('menu.logout'), onPress: handleLogout, destructive: true },
    ]),
  ], [t, colors, can, isModuleEnabled, isIndividual, unreadCount]);

  // entries that live inside the Settings screen, so "notificari" or "parola" are found from here too
  const settingsEntries: Item[] = useMemo(() => {
    const S = t('menu.settings');
    const inSettings = (key: string, icon: keyof typeof Ionicons.glyphMap, label: string, route: string, keywords: string[] = []): Item => ({ key: 'settings.' + key, icon, label, onPress: go(route), color: colors.onGroupedSecondary, section: S, keywords });
    return [
      inSettings('profile', 'person-outline', t('settings.profile.title'), '/(tabs)/menu/settings/profile', ['cont', 'account', 'nume', 'email']),
      inSettings('language', 'language-outline', t('settings.language'), '/(tabs)/menu/settings', ['limba', 'language', 'romana', 'english']),
      inSettings('appearance', 'color-palette-outline', t('settings.appearance'), '/(tabs)/menu/settings', ['tema', 'theme', 'dark', 'intunecat', 'luminos']),
      inSettings('timezone', 'time-outline', t('settings.timezone'), '/(tabs)/menu/settings/timezone', ['fus orar', 'ora']),
      inSettings('passkeys', 'finger-print-outline', t('passkeys.title'), '/(tabs)/menu/settings/passkeys', ['biometric', 'face id', 'touch id', 'securitate']),
      inSettings('mfa', 'shield-checkmark-outline', t('mfa.title'), '/(tabs)/menu/settings/mfa', ['2fa', 'doi pasi', 'securitate', 'autentificare']),
      inSettings('password', 'lock-closed-outline', t('settings.changePassword'), '/(tabs)/menu/settings', ['parola', 'password', 'securitate']),
      inSettings('notifications', 'notifications-outline', t('settings.notificationPreferences'), '/(tabs)/menu/settings/notifications', ['notificari', 'push', 'email']),
      inSettings('einvoice', 'sync-outline', t('einvoiceConfig.title'), '/(tabs)/menu/settings/einvoice-config', ['e-factura', 'efactura', 'anaf', 'spv', 'sincronizare']),
      inSettings('webhooks', 'git-network-outline', t('webhooks.title'), '/(tabs)/menu/settings/webhooks', ['webhook', 'integrari']),
      inSettings('server', 'server-outline', t('settings.server'), '/(tabs)/menu/settings', ['server', 'self-hosted', 'url']),
      inSettings('terms', 'document-outline', t('settings.termsAndConditions'), '/(tabs)/menu/settings', ['termeni', 'legal']),
      inSettings('privacy', 'shield-outline', t('settings.privacyPolicy'), '/(tabs)/menu/settings', ['confidentialitate', 'gdpr', 'legal']),
    ];
  }, [t, colors]);

  const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return [] as Item[];
    const all: Item[] = [
      ...sections.flatMap((sec) => sec.items.filter((it) => !it.destructive).map((it) => ({ ...it, section: sec.label || undefined }))),
      ...settingsEntries,
    ];
    return all.filter((it) => [it.label, it.section ?? '', ...(it.keywords ?? [])].some((v) => fold(v).includes(q)));
  }, [query, sections, settingsEntries]);

  const renderRow = (item: Item, label = item.label) => (
    <ListRow
      key={item.key}
      title={label}
      leading={<IconTile icon={item.icon} color={item.destructive ? colors.error : item.color ?? colors.onGroupedSecondary} />}
      trailing={
        item.badge ? (
          <View style={[styles.badge, { backgroundColor: colors.error }]}>
            <ThemedText variant="footnote" style={{ color: colors.onError, fontWeight: '700' }} tabular>
              {item.badge > 99 ? '99+' : item.badge}
            </ThemedText>
          </View>
        ) : undefined
      }
      chevron={!item.destructive}
      destructive={item.destructive}
      onPress={item.onPress}
    />
  );

  return (
    <View style={commonStyles.screen}>
      <ScreenHeader title={t('nav.menu')} actions={<CompanyPicker />} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.block}>
          <Section>
            <ListRow
              title={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()}
              subtitle={
                <View style={styles.profileMeta}>
                  <ThemedText variant="footnote" numberOfLines={1}>{user?.email}</ThemedText>
                  {planLabel ? (
                    <View style={styles.planPill}>
                      <StatusPill tone="info" icon="diamond" label={planLabel} />
                    </View>
                  ) : null}
                </View>
              }
              leading={
                avatarUri ? (
                  <Image
                    source={{ uri: avatarUri, headers: { Authorization: `Bearer ${token}` } }}
                    style={[styles.avatar, { backgroundColor: colors.primary }]}
                    cachePolicy="disk"
                    transition={200}
                  />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                    <ThemedText variant="rowTitle" style={{ color: colors.onPrimary }}>{initials}</ThemedText>
                  </View>
                )
              }
              chevron
              onPress={() => router.push('/(tabs)/menu/settings/profile')}
              style={styles.profileRow}
            />
          </Section>
        </View>

        {/* Search: every entry of the menu and of the settings screen, found by name */}
        <View style={styles.block}>
          <SearchInput value={query} onChangeText={setQuery} placeholder={t('menu.searchPlaceholder')} />
        </View>

        {query.trim() ? (
          <View style={styles.block}>
            <Section title={t('menu.searchResults')} separatorInset={56}>
              {results.length === 0 ? (
                <ThemedText variant="secondary" style={styles.noResults}>{t('menu.noResults')}</ThemedText>
              ) : results.map((item) => renderRow(item, item.section ? `${item.label} · ${item.section}` : item.label))}
            </Section>
          </View>
        ) : sections.map((section) => (
          <View key={section.key} style={styles.block}>
            <Section title={section.label || undefined} separatorInset={56} style={section.key === 'logout' ? styles.logout : undefined}>
              {section.items.map((item) => renderRow(item))}
            </Section>
          </View>
        ))}

        <View style={{ height: spacing.lg }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  block: { marginHorizontal: spacing.md, marginTop: spacing.sm },
  profileRow: { minHeight: 72 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileMeta: { gap: spacing.xs },
  planPill: { alignSelf: 'flex-start' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  noResults: { padding: spacing.md },
  logout: { marginTop: spacing.sm },
});
