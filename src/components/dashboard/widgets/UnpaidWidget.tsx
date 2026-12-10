import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Icon } from '../../ui/Icon';
import { useTranslation } from 'react-i18next';
import { MoneyText } from '../../ui/MoneyText';
import { useTheme } from '../../../hooks/useTheme';
import { spacing, type ThemeColors } from '../../../theme';
import type { PaymentSummary } from '../../../types';

interface Props {
  payments: PaymentSummary;
  onOutstandingPress?: () => void;
  onOverduePress?: () => void;
}

export function UnpaidWidget({ payments, onOutstandingPress, onOverduePress }: Props) {
  const { colors, typography, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();

  return (
    <View style={commonStyles.card}>
      <Text style={[typography.rowTitle, styles.title]}>{t('dashboard.widgets.unpaid-card.name')}</Text>
      <View style={styles.row}>
        <TouchableOpacity style={styles.cell} onPress={onOutstandingPress} activeOpacity={0.7}>
          <Icon name="wallet-outline" size={18} color={colors.onWarningTint} />
          <Text style={[typography.footnote, styles.cellLabel]}>{t('dashboard.outstandingReceivables')}</Text>
          <MoneyText amount={payments.outstandingAmount} style={styles.cellValue} />
          <Text style={typography.footnote}>
            {t('dashboard.invoiceCount', { count: payments.outstandingCount })}
          </Text>
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.cell} onPress={onOverduePress} activeOpacity={0.7}>
          <Icon name="alert-circle-outline" size={18} color={colors.onErrorTint} />
          <Text style={[typography.footnote, styles.cellLabel]}>{t('dashboard.overdueAmount')}</Text>
          <MoneyText amount={payments.overdueAmount} style={[styles.cellValue, { color: colors.onErrorTint }]} />
          <Text style={typography.footnote}>
            {t('dashboard.invoiceCount', { count: payments.overdueCount })}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    title: {
      marginBottom: spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    cell: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
    },
    cellLabel: {
      textAlign: 'center',
    },
    cellValue: {
      fontWeight: '700',
    },
    divider: {
      width: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
      marginHorizontal: spacing.sm,
      alignSelf: 'stretch',
    },
  });
}
