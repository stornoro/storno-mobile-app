import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { showToast, confirm } from '../../utils/feedback';
import { backupApi, type BackupJob } from '../../api/backup';
import { Button, IconButton, Section, StatusPill, ThemedText, type StatusTone } from '../ui';
import { spacing, borderRadius } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

export function BackupSection() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [history, setHistory] = useState<BackupJob[]>([]);
  const [currentJob, setCurrentJob] = useState<BackupJob | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await backupApi.getHistory();
      setHistory(res.data.data);
      // Backup and restore run in the server's queue: a job started earlier, or from another
      // device, may still be running. Follow it so its status updates here.
      const running = res.data.data.find((job) => job.status === 'pending' || job.status === 'processing');
      if (running) {
        setCurrentJob((current) => (current && (current.status === 'pending' || current.status === 'processing') ? current : running));
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Poll for status when job is active
  useEffect(() => {
    if (!currentJob || (currentJob.status !== 'pending' && currentJob.status !== 'processing')) return;

    const interval = setInterval(async () => {
      try {
        const res = await backupApi.getStatus(currentJob.id);
        setCurrentJob(res.data.job);
        if (res.data.job.status === 'completed' || res.data.job.status === 'failed') {
          fetchHistory();
        }
      } catch {
        // silent
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [currentJob, fetchHistory]);

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const res = await backupApi.create(true);
      setCurrentJob(res.data.job);
    } catch {
      showToast.error(t('backup.title'), t('backup.backupFailed'));
    } finally {
      setCreating(false);
    }
  };

  const handleDownload = async (job: BackupJob) => {
    try {
      const url = backupApi.getDownloadUrl(job.id);
      const fileUri = `${FileSystem.documentDirectory}${job.filename ?? 'backup.zip'}`;
      const res = await FileSystem.downloadAsync(url, fileUri);
      if (res.status === 200) {
        await Sharing.shareAsync(res.uri);
      }
    } catch {
      showToast.error(t('backup.title'), t('backup.downloadFailed'));
    }
  };

  const handleRestore = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/zip',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const confirmed = await confirm({
        title: t('backup.restoreTitle'),
        message: t('backup.restoreWarning'),
        confirmLabel: t('backup.restoreButton'),
        destructive: true,
      });

      if (confirmed) {
        const formData = new FormData();
        formData.append('file', {
          uri: result.assets[0].uri,
          type: 'application/zip',
          name: result.assets[0].name,
        } as any);
        formData.append('purgeExisting', 'false');

        try {
          const res = await backupApi.restore(formData);
          setCurrentJob(res.data.job);
        } catch {
          showToast.error(t('backup.restoreTitle'), t('backup.restoreFailed'));
        }
      }
    } catch {
      // User cancelled
    }
  };

  const isActive = currentJob && (currentJob.status === 'pending' || currentJob.status === 'processing');

  const formatBytes = (bytes: number | null) => {
    if (!bytes) return '-';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const statusTone = (status: BackupJob['status']): StatusTone =>
    status === 'completed' ? 'success' : status === 'failed' ? 'error' : 'warning';
  const statusLabel = (status: BackupJob['status']) =>
    status === 'completed' ? 'Finalizat' : status === 'failed' ? 'Esuat' : 'In curs';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText variant="sectionTitle">{t('backup.title')}</ThemedText>
        <ThemedText variant="footnote">{t('backup.description')}</ThemedText>
      </View>

      <View style={styles.actions}>
        <Button
          title={t('backup.createButton')}
          icon="archive-outline"
          onPress={handleCreateBackup}
          loading={creating}
          disabled={!!isActive}
          fullWidth
        />
        <Button
          title={t('backup.restoreButton')}
          icon="refresh-outline"
          variant="secondary"
          onPress={handleRestore}
          disabled={!!isActive}
          fullWidth
        />
      </View>

      {isActive && currentJob && (
        <View style={[styles.progress, { backgroundColor: colors.infoTint }]}>
          <ThemedText variant="footnote">{currentJob.currentStep ?? t('backup.processing')}</ThemedText>
          <View style={[styles.progressBarBg, { backgroundColor: colors.separator }]}>
            <View style={[styles.progressBarFill, { width: `${currentJob.progress}%`, backgroundColor: colors.primary }]} />
          </View>
          <ThemedText variant="footnote" tabular style={styles.progressPercent}>{currentJob.progress}%</ThemedText>
        </View>
      )}

      {history.length > 0 && (
        <Section title={t('backup.historyTitle')}>
          {history.map((job) => (
            <View key={job.id} style={styles.historyItem}>
              <View style={styles.historyInfo}>
                <ThemedText variant="rowTitle" tabular>{formatDate(job.createdAt)}</ThemedText>
                <ThemedText variant="footnote" tabular>
                  {job.type === 'backup' ? 'Backup' : 'Restaurare'} - {formatBytes(job.fileSize)}
                </ThemedText>
              </View>
              <StatusPill tone={statusTone(job.status)} label={statusLabel(job.status)} />
              {job.status === 'completed' && job.type === 'backup' && (
                <IconButton
                  icon="download-outline"
                  size={36}
                  accessibilityLabel={t('backup.title')}
                  onPress={() => handleDownload(job)}
                />
              )}
            </View>
          ))}
        </Section>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  header: { gap: 2, marginBottom: spacing.md },
  actions: { gap: spacing.sm, marginBottom: spacing.md },
  progress: { padding: spacing.md, borderRadius: borderRadius.md, marginBottom: spacing.md, gap: spacing.xs },
  progressBarBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 3 },
  progressPercent: { textAlign: 'right' },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  historyInfo: { flex: 1, minWidth: 0 },
});
