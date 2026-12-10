import React, { useEffect } from 'react';
import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { iconSizes } from '../theme';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { KeyValueRow } from './ui/KeyValueRow';
import { ListRow } from './ui/ListRow';
import { Section } from './ui/Section';
import { ThemedText } from './ui/ThemedText';
import { FormSheet } from './shared/FormSheet';
import { CopyableRow } from './shared/DetailBlocks';
import { showToast } from '../utils/feedback';
import { buildInvoiceRemittance, formatIbanGrouped, normalizeIban } from '../utils/sepaEpcQr';
import type { Invoice } from '../types';

interface Props {
  visible: boolean;
  invoices: Invoice[];
  onClose: () => void;
}

interface BankShortcut {
  key: string;
  label: string;
  scheme: string;
  storeUrl: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const BANK_SHORTCUTS: BankShortcut[] = [
  { key: 'george', label: 'George (BCR)', scheme: 'george://', storeUrl: 'https://apps.apple.com/ro/app/george-romania/id1401166803', icon: 'wallet-outline' },
  { key: 'youbrd', label: 'YOU BRD', scheme: 'youbrd://', storeUrl: 'https://apps.apple.com/ro/app/you-brd/id1573538149', icon: 'card-outline' },
  { key: 'cec', label: 'CEC Bank', scheme: 'cecbank://', storeUrl: 'https://apps.apple.com/ro/app/cec-bank/id574001249', icon: 'business-outline' },
  { key: 'inghb', label: "ING Home'Bank", scheme: 'inghomebank://', storeUrl: 'https://apps.apple.com/ro/app/ing-home-bank/id1380136605', icon: 'home-outline' },
  { key: 'libra', label: 'Libra Mobile', scheme: 'librabank://', storeUrl: 'https://apps.apple.com/ro/app/libra-mobile-banking/id1080718829', icon: 'library-outline' },
  { key: 'rzb', label: 'Smart Mobile', scheme: 'smartmobile://', storeUrl: 'https://apps.apple.com/ro/app/raiffeisen-smart-mobile/id1480148301', icon: 'leaf-outline' },
  { key: 'salt', label: 'Salt Bank', scheme: 'saltbank://', storeUrl: 'https://apps.apple.com/ro/app/salt-bank/id6448862105', icon: 'cash-outline' },
  { key: 'unicredit', label: 'UniCredit', scheme: 'unicredit://', storeUrl: 'https://apps.apple.com/ro/app/mobile-bnking-romania/id562040305', icon: 'briefcase-outline' },
  { key: 'vista', label: 'Vista Mobile', scheme: 'vistabank://', storeUrl: 'https://apps.apple.com/ro/app/vista-mobile/id1448881091', icon: 'compass-outline' },
];

export function InvoicesQrPayModal({ visible, invoices, onClose }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const supplier = invoices[0]?.supplier ?? null;
  const supplierName = supplier?.name || invoices[0]?.senderName || '';
  const iban = normalizeIban(invoices[0]?.payeeBankAccount ?? supplier?.bankAccount);
  const currency = invoices[0]?.currency || 'RON';
  const totalAmount = invoices.reduce((sum, inv) => sum + Number(inv.balance || 0), 0);
  const invoiceNumbers = invoices.map((i) => i.number).filter(Boolean);
  const remittance = buildInvoiceRemittance(invoiceNumbers);

  const formatMoney = (n: number) =>
    new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

  useEffect(() => {
    if (!visible || !iban) return;
    Clipboard.setStringAsync(iban)
      .then(() => showToast.success(t('qrPay.ibanCopied')))
      .catch(() => { /* silent */ });
  }, [visible, iban, t]);

  const handleCopyAll = async () => {
    const block = [
      `${t('qrPay.beneficiary')}: ${supplierName}`,
      `IBAN: ${iban}`,
      `${t('qrPay.amount')}: ${formatMoney(totalAmount)} ${currency}`,
      remittance ? `${t('qrPay.reference')}: ${remittance}` : null,
    ].filter(Boolean).join('\n');
    try {
      await Clipboard.setStringAsync(block);
      showToast.success(t('qrPay.detailsCopied'));
    } catch {
      showToast.error(t('qrPay.ibanCopyFailed'));
    }
  };

  const handleCopyIban = async () => {
    try {
      await Clipboard.setStringAsync(iban);
      showToast.success(t('qrPay.ibanCopied'));
    } catch {
      showToast.error(t('qrPay.ibanCopyFailed'));
    }
  };

  const handleOpenBank = async (bank: BankShortcut) => {
    try {
      await Clipboard.setStringAsync(iban);
    } catch { /* best-effort */ }
    try {
      const supported = await Linking.canOpenURL(bank.scheme);
      if (supported) {
        await Linking.openURL(bank.scheme);
        return;
      }
    } catch { /* fall through */ }
    try {
      await Linking.openURL(bank.scheme);
    } catch {
      showToast.info(t('qrPay.bankNotInstalled', { app: bank.label }));
      try { await Linking.openURL(bank.storeUrl); } catch { /* ignore */ }
    }
  };

  return (
    <FormSheet
      visible={visible}
      title={t('qrPay.title')}
      onClose={onClose}
      closeLabel={t('common.close')}
      footer={
        <Button
          title={t('qrPay.copyDetails')}
          icon="copy-outline"
          onPress={handleCopyAll}
          disabled={!iban || totalAmount <= 0}
        />
      }
    >
      <Section>
        <KeyValueRow label={t('qrPay.beneficiary')} value={supplierName} />
        <CopyableRow label={t('qrPay.iban')} value={formatIbanGrouped(iban)} copyValue={iban} copyLabel={t('qrPay.ibanCopied')} />
        <KeyValueRow label={t('qrPay.amount')} value={`${formatMoney(totalAmount)} ${currency}`} tabular strong />
        {invoiceNumbers.length > 0 ? (
          <KeyValueRow
            label={invoiceNumbers.length === 1 ? t('qrPay.invoiceOne') : t('qrPay.invoiceMany', { count: invoiceNumbers.length })}
            value={invoiceNumbers.join(', ')}
          />
        ) : null}
      </Section>

      <ThemedText variant="footnote" style={{ marginTop: 8, marginHorizontal: 4 }}>
        {t('qrPay.helperMobile')}
      </ThemedText>

      <Section title={t('qrPay.openBankApp')}>
        {BANK_SHORTCUTS.map((bank) => (
          <ListRow
            key={bank.key}
            title={bank.label}
            leading={<Icon name={bank.icon} size={iconSizes.md} color={colors.primary} />}
            chevron
            onPress={() => handleOpenBank(bank)}
            accessibilityLabel={bank.label}
          />
        ))}
      </Section>
    </FormSheet>
  );
}
