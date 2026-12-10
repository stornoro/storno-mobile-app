import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { useTheme } from '../../hooks/useTheme';
import { spacing } from '../../theme';
import { formatMoney } from '../../utils/money';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { PosSheet } from './PosSheet';
import { showToast } from '../../utils/feedback';
import { extractApiError } from '../../utils/translateApiError';
import { triggerHaptic } from '../../hooks/useHaptic';
import { receiptApi } from '../../api/receipts';
import { useAuthStore } from '../../stores/authStore';
import { useCompanyStore } from '../../stores/companyStore';
import { getApiBaseUrl } from '../../utils/constants';

type SaleOutcome =
  | { kind: 'issued'; id: string; number: string; total: number }
  | { kind: 'queued'; id: string; total: number };

interface SaleCompleteSheetProps {
  outcome: SaleOutcome | null;
  currency: string;
  onClose: () => void;
  onView: (id: string) => void;
}

export function SaleCompleteSheet({ outcome, currency, onClose, onView }: SaleCompleteSheetProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const [downloading, setDownloading] = useState(false);
  const [emailMode, setEmailMode] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const visible = !!outcome;
  const isQueued = outcome?.kind === 'queued';
  const issued = outcome?.kind === 'issued' ? outcome : null;

  useEffect(() => {
    if (!visible) {
      setEmailMode(false);
      setEmailTo('');
      setDownloading(false);
      setSendingEmail(false);
    }
  }, [visible]);

  async function handleDownloadPdf() {
    if (!issued) return;
    setDownloading(true);
    try {
      const token = useAuthStore.getState().token;
      const companyId = useCompanyStore.getState().selectedCompanyId;
      const baseUrl = getApiBaseUrl();
      const url = `${baseUrl}/v1/receipts/${issued.id}/pdf`;
      const fileUri = `${FileSystem.cacheDirectory}bon-${issued.number}.pdf`;
      const result = await FileSystem.downloadAsync(url, fileUri, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(companyId ? { 'X-Company': companyId } : {}),
        },
      });
      if (result.status === 202) {
        showToast.info(t('pos.printPdf'), t('invoices.pdfGenerating'));
        return;
      }
      if (result.status !== 200) {
        showToast.error(t('error.generic'));
        return;
      }
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        showToast.success(t('pos.printPdf'), t('invoices.pdfSaved'));
      }
    } catch {
      showToast.error(t('error.generic'));
    } finally {
      setDownloading(false);
    }
  }

  async function handleSendEmail() {
    if (!issued || !emailTo.trim()) return;
    setSendingEmail(true);
    try {
      await receiptApi.sendEmail(issued.id, { to: emailTo.trim() });
      showToast.success(t('receipts.emailSent'));
      setEmailMode(false);
      setEmailTo('');
    } catch (err: any) {
      const message = err?.response?.data?.error ? extractApiError(err) : t('receipts.emailError');
      showToast.error(message);
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <PosSheet visible={visible} onClose={onClose} showClose={false} dismissOnBackdrop={false} keyboard>
      <View style={styles.successWrap}>
        <View
          style={[
            styles.successIcon,
            { backgroundColor: isQueued ? colors.warning : colors.success },
          ]}
        >
          <Icon
            name={isQueued ? 'cloud-upload-outline' : 'checkmark'}
            size={40}
            color={colors.onPrimary}
          />
        </View>
        <ThemedText variant="title" style={styles.center}>
          {isQueued ? t('pos.pending.queuedTitle') : t('pos.saleComplete')}
        </ThemedText>
        {issued && (
          <>
            <ThemedText variant="secondary" style={styles.center}>
              {t('pos.saleNumber', { number: issued.number })}
            </ThemedText>
            <ThemedText variant="largeTitle" tabular style={styles.center}>
              {formatMoney(issued.total, currency)}
            </ThemedText>
          </>
        )}
        {isQueued && outcome && (
          <>
            <ThemedText variant="secondary" numberOfLines={2} style={styles.center}>
              {t('pos.pending.queuedSubtitle')}
            </ThemedText>
            <ThemedText variant="largeTitle" tabular style={styles.center}>
              {formatMoney(outcome.total, currency)}
            </ThemedText>
          </>
        )}
      </View>

      {!isQueued && emailMode ? (
        <View style={styles.emailBox}>
          <TextField
            label={t('common.email')}
            value={emailTo}
            onChangeText={setEmailTo}
            placeholder="cumparator@email.com"
            autoCapitalize="none"
            keyboardType="email-address"
            autoFocus
          />
          <View style={styles.emailActions}>
            <Button
              title={t('common.cancel')}
              variant="ghost"
              onPress={() => setEmailMode(false)}
              disabled={sendingEmail}
              style={styles.emailBtn}
            />
            <Button
              title={t('pos.sendEmail')}
              onPress={handleSendEmail}
              disabled={!emailTo.trim()}
              loading={sendingEmail}
              style={styles.emailBtn}
            />
          </View>
        </View>
      ) : !isQueued ? (
        <Section separatorInset={60}>
          <ListRow
            title={t('pos.printPdf')}
            leading={
              downloading ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <Icon name="download-outline" size={22} color={colors.primary} />
              )
            }
            chevron
            disabled={downloading}
            onPress={handleDownloadPdf}
          />
          <ListRow
            title={t('pos.sendEmail')}
            leading={<Icon name="mail-outline" size={22} color={colors.primary} />}
            chevron
            onPress={() => setEmailMode(true)}
          />
          <ListRow
            title={t('pos.viewReceipt')}
            leading={<Icon name="document-text-outline" size={22} color={colors.primary} />}
            chevron
            onPress={() => issued && onView(issued.id)}
          />
        </Section>
      ) : null}

      <Button
        title={t('pos.newSale')}
        icon="add-circle-outline"
        onPress={() => {
          triggerHaptic('selection');
          onClose();
        }}
        fullWidth
        style={styles.newSale}
      />
    </PosSheet>
  );
}

const styles = StyleSheet.create({
  successWrap: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  center: { textAlign: 'center' },
  emailBox: { gap: spacing.smd },
  emailActions: { flexDirection: 'row', gap: spacing.sm },
  emailBtn: { flex: 1 },
  newSale: { marginTop: spacing.md },
});
