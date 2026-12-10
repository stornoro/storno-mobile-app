import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { spvApi } from '../../../src/api/spv';
import { getApiBaseUrl } from '../../../src/utils/constants';
import { useAuthStore } from '../../../src/stores/authStore';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { RelatedCard } from '../../../src/components/shared/RelatedCard';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { LoadingScreen } from '../../../src/components/ui/LoadingScreen';
import { showToast } from '../../../src/utils/feedback';
import { formatDateTime } from '../../../src/utils/date';
import { Button, KeyValueRow, Section, StatusPill, ThemedText } from '../../../src/components/ui';
import { Icon } from '../../../src/components/ui/Icon';
import { severityTone } from '../../../src/utils/statusTones';
import { toneColor, toneTextColor } from '../../../src/utils/detailStatus';
import { spacing, borderRadius } from '../../../src/theme';
import { useTheme } from '../../../src/hooks/useTheme';
import { severityLabel, categoryIcon, summaryFor } from './index';

function formatSize(bytes: number | null): string | null {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SpvDocumentScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { colors, commonStyles } = useTheme();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [downloading, setDownloading] = useState(false);

  const { data: doc, isLoading, isError } = useQuery({
    queryKey: ['spvDocument', uuid],
    queryFn: () => spvApi.get(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  // Opening the document marks it read (mirrors the web app).
  useEffect(() => {
    if (!doc || doc.read) return;
    spvApi.markRead(doc.id)
      .then((r) => {
        queryClient.setQueryData(['spvDocument', uuid], r.data);
        queryClient.invalidateQueries({ queryKey: ['spvDocuments'] });
        queryClient.invalidateQueries({ queryKey: ['spvStats'] });
        queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
      })
      .catch(() => {});
  }, [doc?.id, doc?.read]);

  async function handleDownloadPdf() {
    if (!doc) return;
    setDownloading(true);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();
      const safeName = (doc.fileName ?? `spv-${doc.anafMessageId}.pdf`).replace(/[^A-Za-z0-9._-]+/g, '_');
      const fileUri = `${FileSystem.cacheDirectory}${safeName}`;

      const result = await FileSystem.downloadAsync(
        `${baseUrl}/v1/spv/documents/${doc.id}/download`,
        fileUri,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(companyId ? { 'X-Company': companyId } : {}),
          },
        },
      );

      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }

      setDownloading(false);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      }
    } catch (err) {
      console.warn('[SPV PDF Download]', err);
      showToast.error(t('error.generic'));
    } finally {
      setDownloading(false);
    }
  }

  if (isLoading) return <LoadingScreen />;
  if (isError || !doc) {
    return (
      <View style={commonStyles.screen}>
        <EmptyState icon="file-tray-outline" title={t('spv.notFound')} />
      </View>
    );
  }

  const tone = severityTone(doc.severity);
  const isImportant = doc.severity === 'critical' || doc.severity === 'high';
  const summary = summaryFor(doc, i18n.language);

  const rows: Array<{ label: string; value: string | null | undefined }> = [
    { label: t('spv.messageType'), value: doc.messageType },
    { label: t('spv.category'), value: doc.categoryLabel },
    { label: useCompanyStore.getState().currentCompany()?.isIndividual ? 'CNP' : 'CIF', value: doc.cif },
    { label: t('spv.anafDate'), value: doc.anafCreatedAt ? formatDateTime(doc.anafCreatedAt) : null },
    { label: t('spv.receivedAt'), value: formatDateTime(doc.createdAt) },
    { label: t('spv.anafId'), value: doc.anafMessageId },
    { label: t('spv.requestId'), value: doc.idSolicitare ?? null },
    { label: t('spv.file'), value: doc.fileName ? [doc.fileName, formatSize(doc.fileSize)].filter(Boolean).join(' · ') : null },
  ];

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerLine}>
          <Icon name={categoryIcon(doc.category)} size={14} color={toneColor(colors, tone)} />
          <ThemedText variant="secondary">{doc.categoryLabel}</ThemedText>
        </View>
        <ThemedText variant="title">{doc.messageType}</ThemedText>
        <StatusPill tone={tone} label={severityLabel(doc.severity, t)} />
      </View>

      {isImportant && (
        <View style={[styles.banner, { backgroundColor: tone === 'error' ? colors.errorTint : colors.warningTint }]}>
          <Icon name="warning" size={16} color={toneColor(colors, tone)} style={styles.bannerIcon} />
          <ThemedText variant="bodyMedium" color={toneTextColor(tone)} style={styles.bannerText}>
            {t('spv.criticalBanner')}
          </ThemedText>
        </View>
      )}

      {doc.hasPdf ? (
        <Button
          title={t('spv.downloadPdf')}
          icon="download-outline"
          fullWidth
          loading={downloading}
          onPress={handleDownloadPdf}
          style={styles.mainButton}
        />
      ) : (
        <View style={styles.pending}>
          <Icon name={doc.purgedAt ? 'trash-outline' : 'time-outline'} size={14} color={colors.textTertiary} />
          <ThemedText variant="footnote" color="tertiary">{doc.purgedAt ? t('spv.pdfPurged') : t('spv.pdfPending')}</ThemedText>
        </View>
      )}

      {summary ? (
        <Section title={t('spv.summary')}>
          <View style={styles.textBlock}>
            <ThemedText variant="bodyLarge" selectable>{summary}</ThemedText>
          </View>
        </Section>
      ) : null}

      {doc.details ? (
        <Section title={t('spv.anafText')}>
          <View style={styles.textBlock}>
            <ThemedText variant="bodyMedium" color="secondary" selectable>{doc.details}</ThemedText>
          </View>
        </Section>
      ) : null}

      <Section>
        {rows.filter((r) => !!r.value).map((r) => (
          <KeyValueRow key={r.label} label={r.label} value={r.value as string} />
        ))}
      </Section>

      <View style={styles.related}>
        <RelatedCard type="spv_document" id={doc.id} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.xs, marginBottom: spacing.md, alignItems: 'flex-start' },
  headerLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  banner: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: borderRadius.group, padding: spacing.smd, marginBottom: spacing.md },
  bannerIcon: { marginTop: 2 },
  bannerText: { flex: 1, marginLeft: spacing.sm },
  mainButton: { marginBottom: spacing.xs },
  pending: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, marginBottom: spacing.xs },
  textBlock: { padding: spacing.md },
  related: { marginHorizontal: -spacing.md, marginTop: spacing.md },
});
