import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { formatDate } from '../../utils/date';
import { formatMoney } from '../../utils/money';
import { relatedApi } from '../../api/related';
import { iconSizes } from '../../theme';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { ThemedText } from '../ui/ThemedText';
import { invoiceTone, toneTextColor } from '../../utils/detailStatus';
import { useTheme } from '../../hooks/useTheme';
import { useModules, MODULE_KEYS } from '../../hooks/useModules';
import type { RelatedGroupKey, RelatedItem, RelatedType } from '../../types';

/**
 * "Legături": everything in Storno connected to this record, the same card on every detail
 * screen. Rows open the record's screen when the app has one (declarations and SPV requests
 * live on the web for now, so they are shown without a chevron).
 */
const ICONS: Record<RelatedGroupKey, keyof typeof Ionicons.glyphMap> = {
  dosare: 'folder-open-outline', clients: 'people-outline', suppliers: 'cube-outline', invoices: 'document-text-outline',
  recurringInvoices: 'repeat-outline', declarations: 'business-outline', spvRequests: 'send-outline', spvDocuments: 'file-tray-full-outline',
};

function statusLabel(status: string, t: (k: string) => string): string {
  for (const prefix of ['documentStatus', 'related.status', 'dosare.statuses', 'declarations.statuses']) {
    const key = `${prefix}.${status}`;
    if (i18n.exists(key)) return t(key);
  }
  return status;
}

/** The API sends invoice subtitles as "amount CUR · rest": the amount goes to the right column of the row. */
function invoiceAmount(it: RelatedItem): { amount: string; rest: string } | null {
  if (it.type !== 'invoice' || !it.subtitle) return null;
  const m = it.subtitle.match(/^(-?[\d ]+\.\d{2}) ([A-Z]{3}) · ?(.*)$/);
  if (!m) return null;
  return { amount: formatMoney(m[1].replace(/\s/g, ''), m[2]), rest: m[3] };
}

/** Recurring subtitles carry the frequency key; show it translated with the amount in the app format. */
function subtitleLabel(it: RelatedItem, t: (k: string) => string): string | null {
  const raw = it.subtitle;
  if (!raw) return null;
  if (it.type === 'invoice') {
    const parsed = invoiceAmount(it);
    if (parsed) return parsed.rest || null;
  }
  if (it.type === 'recurring_invoice') {
    const m = raw.match(/^(\w+) · (-?[\d ]+\.\d{2}) ([A-Z]{3})$/);
    if (m) {
      const fKey = `recurringInvoices.frequencies.${m[1]}`;
      return `${i18n.exists(fKey) ? t(fKey) : m[1]} · ${formatMoney(m[2].replace(/\s/g, ''), m[3])}`;
    }
  }
  return raw;
}

/** Groups that belong to a module; a group of a disabled module is not listed. */
export const GROUP_MODULES: Partial<Record<RelatedGroupKey, string>> = {
  recurringInvoices: MODULE_KEYS.RECURRING_INVOICES,
  spvRequests: MODULE_KEYS.SPV_MESSAGES,
  spvDocuments: MODULE_KEYS.SPV_MESSAGES,
};

export function routeFor(item: RelatedItem): string | null {
  switch (item.type) {
    case 'dosar': return `/(tabs)/dosare/${item.id}`;
    case 'client': return `/(tabs)/menu/clients/${item.id}`;
    case 'supplier': return `/(tabs)/menu/suppliers/${item.id}`;
    case 'invoice': return `/(tabs)/invoices/${item.id}`;
    case 'recurring_invoice': return `/(tabs)/invoices/recurring/${item.id}`;
    case 'spv_document': return `/(tabs)/spv/${item.id}`;
    default: return null;
  }
}

export function RelatedCard({ type, id, exclude = [] }: { type: RelatedType; id: string; exclude?: RelatedGroupKey[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isModuleEnabled } = useModules();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['related', type, id],
    queryFn: () => relatedApi.get(type, id).then((r) => r.data),
    enabled: !!id,
  });

  const groups = useMemo(() => {
    const g = data?.groups ?? {};
    return (Object.keys(g) as RelatedGroupKey[])
      .filter((k) => !exclude.includes(k) && (g[k]?.length ?? 0) > 0)
      .filter((k) => { const m = GROUP_MODULES[k]; return !m || isModuleEnabled(m); })
      .map((k) => ({ key: k, items: g[k] as RelatedItem[] }));
  }, [data, exclude, isModuleEnabled]);

  if (isLoading || isError || groups.length === 0) return null;

  return (
    <Section title={t('related.title')}>
      {groups.flatMap((g) =>
        g.items.map((it) => {
          const route = routeFor(it);
          const parsed = invoiceAmount(it);
          const groupLabel = t(`related.groups.${g.key}`);
          const balance = it.type === 'invoice' && (it.balance ?? 0) > 0
            ? `${t('invoices.balance')}: ${formatMoney(it.balance ?? 0, it.subtitle?.match(/\b([A-Z]{3})\b/)?.[1] ?? 'RON')}`
            : null;
          const subtitle = [groupLabel, it.date ? formatDate(it.date) : null, subtitleLabel(it, t), balance].filter(Boolean).join(' · ');
          const status = it.status ? statusLabel(it.status, t) : null;
          return (
            <ListRow
              key={g.key + it.type + it.id}
              title={it.title ?? '-'}
              subtitle={subtitle}
              subtitleLines={3}
              leading={<Icon name={ICONS[g.key]} size={iconSizes.md} color={colors.textTertiary} />}
              trailing={
                parsed || status ? (
                  <View style={styles.right}>
                    {parsed ? <ThemedText variant="rowTitle" tabular>{parsed.amount}</ThemedText> : null}
                    {status ? (
                      <ThemedText variant="footnote" color={toneTextColor(invoiceTone(it.status ?? ''))}>{status}</ThemedText>
                    ) : null}
                  </View>
                ) : undefined
              }
              chevron={!!route}
              onPress={route ? () => router.push(route as any) : undefined}
              accessibilityLabel={`${groupLabel}: ${it.title}`}
            />
          );
        }),
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  right: { alignItems: 'flex-end', flexShrink: 0 },
});
