import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, Platform, FlatList } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Icon } from '../ui/Icon';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useCompanyStore } from '../../stores/companyStore';
import { spacing, borderRadius, type ThemeColors, createTypography } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { filterCompanies } from '../../utils/companySearch';
import type { Company } from '../../types';

// Below this many companies the sheet is a plain list: no search, no recents.
const SEARCH_THRESHOLD = 8;
const RECENT_LIMIT = 3;
const RECENT_KEY = 'recent_company_ids';

type Row =
  | { kind: 'header'; key: string; label: string }
  | { kind: 'company'; key: string; company: Company };

export function CompanyPicker() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const { companies, selectedCompanyId, selectCompany, currentCompany } = useCompanyStore();
  const company = currentCompany();

  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const showSearch = companies.length >= SEARCH_THRESHOLD;

  useEffect(() => {
    if (!visible) return;
    setSearch('');
    AsyncStorage.getItem(RECENT_KEY)
      .then((raw) => {
        const stored = raw ? JSON.parse(raw) : [];
        setRecentIds(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
      })
      .catch(() => setRecentIds([]));
  }, [visible]);

  const sorted = useMemo(
    () => [...companies].sort((a, b) => a.name.localeCompare(b.name, 'ro', { sensitivity: 'base' })),
    [companies],
  );
  const matches = useMemo(() => filterCompanies(sorted, search), [sorted, search]);

  const rows = useMemo<Row[]>(() => {
    const list: Row[] = [];
    const recent = showSearch && !search.trim()
      ? recentIds
          .filter((id) => id !== selectedCompanyId)
          .map((id) => companies.find((c) => c.id === id))
          .filter((c): c is Company => !!c)
          .slice(0, RECENT_LIMIT)
      : [];
    if (recent.length) {
      list.push({ kind: 'header', key: 'h-recent', label: t('company.recent') });
      recent.forEach((c) => list.push({ kind: 'company', key: `recent-${c.id}`, company: c }));
      list.push({ kind: 'header', key: 'h-all', label: t('company.all') });
    }
    matches.forEach((c) => list.push({ kind: 'company', key: c.id, company: c }));
    return list;
  }, [showSearch, search, recentIds, selectedCompanyId, companies, matches, t]);

  if (companies.length <= 1) {
    return company ? (
      <View style={styles.picker}>
        <Text style={styles.pickerText} numberOfLines={1}>{company.name}</Text>
      </View>
    ) : null;
  }

  function identifier(c: Company): string {
    if (c.isIndividual) return t('companies.individualBadge');
    return c.vatPayer ? `RO ${c.cif}` : String(c.cif);
  }

  function handleSelect(c: Company) {
    if (selectedCompanyId && selectedCompanyId !== c.id) {
      const next = [selectedCompanyId, ...recentIds.filter((id) => id !== selectedCompanyId)].slice(0, RECENT_LIMIT + 1);
      // Not a secret and safe to lose: recents are rebuilt as the user switches.
      void AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
    }
    selectCompany(c.id);
    setVisible(false);
  }

  function handleManage() {
    setVisible(false);
    router.push('/(tabs)/menu/companies');
  }

  return (
    <>
      <TouchableOpacity style={styles.picker} onPress={() => setVisible(true)} accessibilityRole="button" accessibilityLabel={t('menu.selectCompany')}>
        <Text style={styles.pickerText} numberOfLines={1}>{company?.name ?? t('menu.select')}</Text>
        <Icon name="chevron-down" size={14} color={colors.onGroupedSecondary} />
      </TouchableOpacity>

      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setVisible(false)}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('menu.selectCompany')}</Text>
            <TouchableOpacity onPress={() => setVisible(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.close')}>
              <Icon name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          {showSearch && (
            <View style={styles.searchContainer}>
              <Icon name="search-outline" size={16} color={colors.textTertiary} />
              <TextInput
                style={styles.searchInput}
                value={search}
                onChangeText={setSearch}
                placeholder={t('company.searchPlaceholder')}
                placeholderTextColor={colors.textPlaceholder}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
              <Text style={styles.count}>
                {search.trim() ? t('company.countOf', { shown: matches.length, total: companies.length }) : companies.length}
              </Text>
            </View>
          )}

          <FlatList
            data={rows}
            keyExtractor={(row) => row.key}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            renderItem={({ item }) => {
              if (item.kind === 'header') {
                return <Text style={styles.sectionTitle}>{item.label}</Text>;
              }
              const c = item.company;
              const selected = c.id === selectedCompanyId;
              return (
                <TouchableOpacity style={styles.item} onPress={() => handleSelect(c)} accessibilityRole="button" accessibilityState={{ selected }}>
                  <View style={styles.avatar}>
                    {c.isReadOnly ? (
                      <Icon name="lock-closed-outline" size={15} color={colors.textSecondary} />
                    ) : (
                      <Text style={styles.avatarText}>{c.name.substring(0, 2).toUpperCase()}</Text>
                    )}
                  </View>
                  <View style={styles.itemInfo}>
                    <Text style={[styles.itemName, selected && styles.itemNameSelected]} numberOfLines={1}>{c.name}</Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {identifier(c)}{c.isReadOnly ? ` · ${t('company.readOnly')}` : ''}
                    </Text>
                  </View>
                  {selected && <Icon name="checkmark" size={20} color={colors.primaryText} />}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={<Text style={styles.empty}>{t('company.noResults')}</Text>}
          />

          <TouchableOpacity style={styles.footerButton} onPress={handleManage} accessibilityRole="button">
            <Icon name="settings-outline" size={18} color={colors.primaryText} />
            <Text style={styles.footerText}>{t('company.manageCompanies')}</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors) {
  const typography = createTypography(colors);
  return StyleSheet.create({
    picker: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      height: 36,
      paddingHorizontal: spacing.smd + 2,
      borderRadius: 18,
      gap: 6,
      flexShrink: 1,
      minWidth: 0,
      maxWidth: 250,
    },
    pickerText: { ...typography.secondary, fontWeight: '600', color: colors.text, flexShrink: 1 },
    sheet: {
      flex: 1,
      backgroundColor: colors.groupedBackground,
      // A pageSheet already sits below the status bar on iOS; Android draws full screen.
      paddingTop: Platform.OS === 'ios' ? spacing.md : spacing.lg,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    title: { ...typography.title },
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceVariant,
      borderRadius: borderRadius.input,
      marginHorizontal: spacing.md,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.smd,
      height: 40,
      gap: 8,
    },
    searchInput: { ...typography.bodyLarge, flex: 1 },
    count: { ...typography.footnote, color: colors.textTertiary, fontVariant: ['tabular-nums'] },
    sectionTitle: {
      ...typography.groupLabel,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.smd,
      minHeight: 56,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.separator,
    },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { ...typography.footnote, fontWeight: '700' },
    itemInfo: { flex: 1 },
    itemName: { ...typography.rowTitle },
    itemNameSelected: { fontWeight: '700' },
    itemSub: { ...typography.footnote, fontVariant: ['tabular-nums'] },
    empty: { ...typography.secondary, textAlign: 'center', marginTop: spacing.xl, paddingHorizontal: spacing.lg },
    footerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      minHeight: 48,
      paddingVertical: spacing.md,
      paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.md,
      backgroundColor: colors.surface,
    },
    footerText: { ...typography.buttonLabel, color: colors.primaryText },
  });
}
