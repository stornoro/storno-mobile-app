import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { reportApi } from '../../../../src/api/reports';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { MoneyText } from '../../../../src/components/ui/MoneyText';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { Chip, StatusPill, type StatusTone } from '../../../../src/components/ui';
import { formatMoney, formatNumber } from '../../../../src/utils/money';
import { spacing, borderRadius, type ThemeColors } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import type {
  BalanceAnalysisReport,
  BalanceTopExpense,
  RatioStatus,
  RatioValue,
  AmountValue,
} from '../../../../src/types';

const TAB_BAR_INSET = 112;

// ── Sub-components ────────────────────────────────────────────────────

function KpiCard({ label, amount, accent }: { label: string; amount: string; accent?: string }) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  return (
    <View style={styles.kpiCard}>
      {accent ? <View style={[styles.tileDot, { backgroundColor: accent }]} /> : null}
      <Text style={styles.kpiLabel} numberOfLines={2}>{label}</Text>
      <MoneyText amount={amount} currency="RON" />
    </View>
  );
}

function SectionTitle({ label }: { label: string }) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  return <Text style={styles.sectionTitle}>{label}</Text>;
}

function HorizontalBar({ value, max, color }: { value: number; max: number; color: string }) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct}%` as any, backgroundColor: color }]} />
    </View>
  );
}

function BalanceStatusPill({ status, label }: { status: string; label: string }) {
  const tones: Record<string, StatusTone> = {
    completed: 'success',
    processing: 'info',
    pending: 'warning',
    failed: 'error',
    empty: 'neutral',
  };
  return <StatusPill tone={tones[status] ?? 'neutral'} label={label} />;
}

type RatioFormat = 'percent' | 'days' | 'ratio' | 'money' | 'months';

function statusColor(status: RatioStatus, colors: ThemeColors): string {
  if (status === 'normal') return colors.success;
  if (status === 'warning') return colors.warning;
  if (status === 'critical') return colors.error;
  return colors.textTertiary;
}

function RatioTile({
  label,
  value,
  hint,
  status,
  format,
}: {
  label: string;
  value: number | string | null;
  hint?: string;
  status: RatioStatus;
  format: RatioFormat;
}) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { t } = useTranslation();
  const dotColor = statusColor(status, colors);

  function renderValue() {
    if (value === null || value === undefined) {
      return <Text style={[styles.tileValue, { color: colors.textTertiary }]}>—</Text>;
    }
    if (format === 'money') {
      const strVal = typeof value === 'number' ? value.toFixed(2) : String(value);
      return <MoneyText amount={strVal} currency="RON" />;
    }
    const num = typeof value === 'number' ? value : parseFloat(String(value));
    let suffix = '';
    if (format === 'percent') suffix = '%';
    else if (format === 'days') suffix = ` ${t('common.days', 'zile')}`;
    else if (format === 'ratio') suffix = 'x';
    else if (format === 'months') suffix = ` ${t('common.months', 'luni')}`;
    return (
      <Text style={styles.tileValue}>
        {isNaN(num) ? '—' : formatNumber(Math.round(num * 100) / 100)}
        {!isNaN(num) ? suffix : ''}
      </Text>
    );
  }

  return (
    <View style={styles.tileCard}>
      <View style={styles.tileText}>
        <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
        {hint ? <Text style={typography.caption} numberOfLines={1}>{hint}</Text> : null}
      </View>
      <View style={styles.tileValueRow}>
        {renderValue()}
        <View style={[styles.tileDot, { backgroundColor: dotColor }]} />
      </View>
    </View>
  );
}

function SectionCard({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  return (
    <View style={styles.group}>
      <View style={styles.sectionCardHeader}>
        <Ionicons name={icon} size={17} color={colors.primary} style={{ marginRight: spacing.xs }} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {subtitle ? (
        <Text style={[typography.footnote, { marginBottom: spacing.sm, marginTop: -spacing.xs }]}>
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function RatioBadge({ status }: { status: RatioStatus }) {
  const { t } = useTranslation();
  if (status === 'na') return null;
  const tone: StatusTone = status === 'normal' ? 'success' : status === 'warning' ? 'warning' : status === 'critical' ? 'error' : 'neutral';
  return <StatusPill tone={tone} label={t(`reports.balanceAnalysis.statusBadge.${status}`)} />;
}

// ── Main screen ───────────────────────────────────────────────────────

export default function BalanceAnalysisScreen() {
  const { colors, typography, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { t } = useTranslation();
  const monthShort = (m: number) => t(`reports.months.${m}`).slice(0, 3);
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const queryClient = useQueryClient();

  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => Array.from({ length: currentYear - 2020 + 1 }, (_, i) => currentYear - i),
    [currentYear],
  );
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [uploading, setUploading] = useState(false);

  const { data: report, isLoading, refetch } = useQuery<BalanceAnalysisReport>({
    queryKey: ['balanceAnalysis', selectedCompanyId, selectedYear],
    queryFn: () => reportApi.balanceAnalysis(selectedYear).then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const hasCompleted = useMemo(
    () => (report?.balances ?? []).some((b) => b.status === 'completed'),
    [report],
  );

  // ── Upload handler ──────────────────────────────────────────────────

  async function handleUpload() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const formData = new FormData();
      for (const asset of result.assets) {
        formData.append('files[]', {
          uri: asset.uri,
          name: asset.name,
          type: 'application/pdf',
        } as any);
      }

      setUploading(true);
      const response = await reportApi.balanceUpload(formData);
      const results = response.data?.results || [];
      const errors = results.filter((r: any) => !r.success);

      if (errors.length > 0) {
        const msgs = errors.map((r: any) => {
          if (r.code === 'DUPLICATE_FILE') return `${r.filename}: ${t('reports.balanceAnalysis.duplicateFile')}`;
          return `${r.filename}: ${r.error}`;
        });
        Alert.alert('Upload', msgs.join('\n'));
      }

      await refetch();
    } catch (error: any) {
      Alert.alert('Error', error?.response?.data?.error || error?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  // ── Delete handler ──────────────────────────────────────────────────

  async function handleDelete(id: string) {
    try {
      await reportApi.balanceDelete(id);
      await refetch();
    } catch {
      // silent
    }
  }

  // ── Month status grid ───────────────────────────────────────────────

  function renderMonthGrid() {
    return (
      <View style={styles.group}>
        <SectionTitle label={t('reports.balanceAnalysis.title')} />
        <View style={styles.monthGrid}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
            const balance = report?.balances.find((b) => b.month === month);
            const status = balance?.status ?? 'empty';
            return (
              <Pressable
                key={month}
                style={({ pressed }) => [styles.monthCard, status === 'empty' && styles.monthCardEmpty, pressed && { opacity: 0.6 }]}
                onPress={() => {
                  if (status === 'empty' || status === 'failed') handleUpload();
                  else if (status === 'completed' && balance) {
                    Alert.alert(
                      t('reports.balanceAnalysis.deleteBalance'),
                      `${monthShort(month)} ${selectedYear} - ${balance.totalAccounts} ${t('reports.balanceAnalysis.accounts')}`,
                      [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('common.delete'), style: 'destructive', onPress: () => handleDelete(balance.id) },
                      ],
                    );
                  }
                }}
                
                accessibilityRole="button"
                accessibilityLabel={`${monthShort(month)} ${selectedYear}`}
              >
                <Text style={[styles.monthCardLabel, status === 'empty' && { color: colors.textSecondary }]}>{monthShort(month)}</Text>
                <BalanceStatusPill
                  status={status}
                  label={status === 'empty' ? '+' : status === 'completed'
                    ? `${balance?.totalAccounts ?? 0}`
                    : t(`reports.balanceAnalysis.${status}`)}
                />
              </Pressable>
            );
          })}
        </View>
        {uploading && (
          <Text style={[typography.caption, { textAlign: 'center', marginTop: spacing.sm }]}>
            {t('reports.balanceAnalysis.processing')}
          </Text>
        )}
      </View>
    );
  }

  // ── Indicators ──────────────────────────────────────────────────────

  function renderIndicators() {
    if (!report || !hasCompleted) return null;
    const ind = report.indicators;
    const items: { key: string; label: string; amount: string; accent: string }[] = [
      { key: 'revenue', label: t('reports.balanceAnalysis.revenue'), amount: ind.revenue, accent: colors.success },
      { key: 'expenses', label: t('reports.balanceAnalysis.expenses'), amount: ind.expenses, accent: colors.error },
      { key: 'netProfit', label: t('reports.balanceAnalysis.netProfit'), amount: ind.netProfit, accent: colors.success },
      { key: 'turnover', label: t('reports.balanceAnalysis.turnover'), amount: ind.turnover, accent: colors.primary },
      { key: 'salaries', label: t('reports.balanceAnalysis.salaries'), amount: ind.salaries, accent: colors.warning },
      { key: 'profitTax', label: t('reports.balanceAnalysis.profitTax'), amount: ind.profitTax, accent: colors.warning },
      { key: 'supplierDebts', label: t('reports.balanceAnalysis.supplierDebts'), amount: ind.supplierDebts, accent: colors.warning },
      { key: 'clientReceivables', label: t('reports.balanceAnalysis.clientReceivables'), amount: ind.clientReceivables, accent: colors.info },
      { key: 'bankBalance', label: t('reports.balanceAnalysis.bankBalance'), amount: ind.bankBalance, accent: colors.primary },
      { key: 'cashBalance', label: t('reports.balanceAnalysis.cashBalance'), amount: ind.cashBalance, accent: colors.primary },
    ];

    return (
      <View style={styles.kpiGrid}>
        {items.map((item) => (
          <View key={item.key} style={styles.kpiHalf}>
            <KpiCard label={item.label} amount={item.amount} accent={item.accent} />
          </View>
        ))}
      </View>
    );
  }

  // ── Liquidity ───────────────────────────────────────────────────────

  function renderLiquidity() {
    const liq = report?.liquidity;
    if (!liq?.hasData) return null;
    const ba = t('reports.balanceAnalysis');
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.liquidity')}
        subtitle={t('reports.balanceAnalysis.liquidity.subtitle')}
        icon="water-outline"
      >
        <View style={styles.tileGrid}>
          {liq.currentRatio && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.currentRatio')}
                value={liq.currentRatio.value}
                status={liq.currentRatio.status}
                format="ratio"
              />
            </View>
          )}
          {liq.quickRatio && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.quickRatio')}
                value={liq.quickRatio.value}
                status={liq.quickRatio.status}
                format="ratio"
              />
            </View>
          )}
          {liq.cashRatio && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.cashRatio')}
                value={liq.cashRatio.value}
                status={liq.cashRatio.status}
                format="ratio"
              />
            </View>
          )}
          {liq.workingCapital && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.workingCapital')}
                value={liq.workingCapital.value}
                status={liq.workingCapital.status}
                format="money"
              />
            </View>
          )}
          {liq.workingCapitalLongTerm && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.workingCapitalLongTerm')}
                value={liq.workingCapitalLongTerm.value}
                status={liq.workingCapitalLongTerm.status}
                format="money"
              />
            </View>
          )}
          {liq.workingCapitalRequirement && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.workingCapitalRequirement')}
                value={liq.workingCapitalRequirement.value}
                status={liq.workingCapitalRequirement.status}
                format="money"
              />
            </View>
          )}
          {liq.netCash && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.liquidity.netCash')}
                value={liq.netCash.value}
                status={liq.netCash.status}
                format="money"
              />
            </View>
          )}
        </View>
      </SectionCard>
    );
  }

  // ── Solvency ────────────────────────────────────────────────────────

  function renderSolvency() {
    const sol = report?.solvency;
    if (!sol?.hasData) return null;
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.solvency')}
        subtitle={t('reports.balanceAnalysis.solvency.subtitle')}
        icon="shield-outline"
      >
        <View style={styles.tileGrid}>
          {sol.debtToEquity && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.solvency.debtToEquity')}
                value={sol.debtToEquity.value}
                status={sol.debtToEquity.status}
                format="ratio"
              />
            </View>
          )}
          {sol.financialAutonomy && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.solvency.financialAutonomy')}
                value={sol.financialAutonomy.value}
                status={sol.financialAutonomy.status}
                format="percent"
              />
            </View>
          )}
          {sol.debtRatio && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.solvency.debtRatio')}
                value={sol.debtRatio.value}
                status={sol.debtRatio.status}
                format="percent"
              />
            </View>
          )}
          {sol.generalSolvency && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.solvency.generalSolvency')}
                value={sol.generalSolvency.value}
                status={sol.generalSolvency.status}
                format="ratio"
              />
            </View>
          )}
          {sol.interestCoverage && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.solvency.interestCoverage')}
                value={sol.interestCoverage.value}
                status={sol.interestCoverage.status}
                format="ratio"
              />
            </View>
          )}
        </View>
      </SectionCard>
    );
  }

  // ── Profitability ratios ─────────────────────────────────────────────

  function renderProfitabilityRatios() {
    const pr = report?.profitabilityRatios;
    if (!pr?.hasData) return null;
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.profitabilityRatios')}
        subtitle={t('reports.balanceAnalysis.profitabilityRatios.subtitle')}
        icon="trending-up-outline"
      >
        <View style={styles.tileGrid}>
          {pr.grossMargin && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.grossMargin')}
                value={pr.grossMargin.value}
                status={pr.grossMargin.status}
                format="percent"
              />
            </View>
          )}
          {pr.operatingMargin && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.operatingMargin')}
                value={pr.operatingMargin.value}
                status={pr.operatingMargin.status}
                format="percent"
              />
            </View>
          )}
          {pr.ebitdaMargin && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.ebitdaMargin')}
                value={pr.ebitdaMargin.value}
                status={pr.ebitdaMargin.status}
                format="percent"
              />
            </View>
          )}
          {pr.netMargin && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.netMargin')}
                value={pr.netMargin.value}
                status={pr.netMargin.status}
                format="percent"
              />
            </View>
          )}
          {pr.returnOnAssets && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.returnOnAssets')}
                value={pr.returnOnAssets.value}
                status={pr.returnOnAssets.status}
                format="percent"
              />
            </View>
          )}
          {pr.returnOnEquity && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.returnOnEquity')}
                value={pr.returnOnEquity.value}
                status={pr.returnOnEquity.status}
                format="percent"
              />
            </View>
          )}
          {pr.returnOnCapitalEmployed && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.profitabilityRatios.returnOnCapitalEmployed')}
                value={pr.returnOnCapitalEmployed.value}
                status={pr.returnOnCapitalEmployed.status}
                format="percent"
              />
            </View>
          )}
        </View>
        {(pr.ebit || pr.ebitda) && (
          <View style={[styles.tileGrid, { marginTop: spacing.sm }]}>
            {pr.ebit && (
              <View style={styles.tileHalf}>
                <View style={styles.tileCard}>
                  <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.profitabilityRatios.ebit')}</Text>
                  <MoneyText amount={pr.ebit} currency="RON" />
                </View>
              </View>
            )}
            {pr.ebitda && (
              <View style={styles.tileHalf}>
                <View style={styles.tileCard}>
                  <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.profitabilityRatios.ebitda')}</Text>
                  <MoneyText amount={pr.ebitda} currency="RON" />
                </View>
              </View>
            )}
          </View>
        )}
      </SectionCard>
    );
  }

  // ── Efficiency ──────────────────────────────────────────────────────

  function renderEfficiency() {
    const eff = report?.efficiency;
    if (!eff?.hasData) return null;
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.efficiency')}
        subtitle={t('reports.balanceAnalysis.efficiency.subtitle')}
        icon="flash-outline"
      >
        <View style={styles.tileGrid}>
          {eff.assetTurnover && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.assetTurnover')}
                value={eff.assetTurnover.value}
                status={eff.assetTurnover.status}
                format="ratio"
              />
            </View>
          )}
          {eff.fixedAssetTurnover && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.fixedAssetTurnover')}
                value={eff.fixedAssetTurnover.value}
                status={eff.fixedAssetTurnover.status}
                format="ratio"
              />
            </View>
          )}
          {eff.inventoryTurnover && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.inventoryTurnover')}
                value={eff.inventoryTurnover.value}
                status={eff.inventoryTurnover.status}
                format="ratio"
              />
            </View>
          )}
          {eff.inventoryDays && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.inventoryDays')}
                value={eff.inventoryDays.value}
                status={eff.inventoryDays.status}
                format="days"
              />
            </View>
          )}
          {eff.dso && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.dso')}
                value={eff.dso.value}
                status={eff.dso.status}
                format="days"
              />
            </View>
          )}
          {eff.dpo && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.dpo')}
                value={eff.dpo.value}
                status={eff.dpo.status}
                format="days"
              />
            </View>
          )}
          {eff.cashConversionCycle && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.efficiency.cashConversionCycle')}
                value={eff.cashConversionCycle.value}
                status={eff.cashConversionCycle.status}
                format="days"
              />
            </View>
          )}
        </View>
      </SectionCard>
    );
  }

  // ── Profit tax estimated from invoices (shows without any trial balance) ─

  function renderProfitTaxEstimate() {
    const est = report?.profitTaxEstimate;
    if (!est) return null;
    const money = (v: string) => formatMoney(v, 'RON');
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.profitTaxEstimate')}
        subtitle={t('reports.balanceAnalysis.profitTaxEstimate.subtitle')}
        icon="calculator-outline"
      >
        {!est.hasData ? (
          <Text style={typography.bodySmall}>{t('reports.balanceAnalysis.profitTaxEstimate.noData')}</Text>
        ) : (
          <>
            <View style={styles.tileGrid}>
              <View style={styles.tileHalf}>
                <RatioTile label={t('reports.balanceAnalysis.profitTaxEstimate.revenue')} value={parseFloat(est.ytd.revenue)} status="normal" format="money" />
              </View>
              <View style={styles.tileHalf}>
                <RatioTile label={t('reports.balanceAnalysis.profitTaxEstimate.invoicedExpenses')} value={parseFloat(est.ytd.invoicedExpenses)} status="normal" format="money" />
              </View>
              <View style={styles.tileHalf}>
                <RatioTile label={t('reports.balanceAnalysis.profitTaxEstimate.grossProfit')} value={parseFloat(est.ytd.grossProfit)} status="normal" format="money" />
              </View>
              <View style={styles.tileHalf}>
                <RatioTile label={t('reports.balanceAnalysis.profitTaxEstimate.estimatedProfitTax')} value={parseFloat(est.ytd.estimatedProfitTax)} status="warning" format="money" hint={t('reports.balanceAnalysis.profitTaxEstimate.ytd', { year: est.year })} />
              </View>
            </View>
            {est.tips?.length > 0 && (
              <Text style={[typography.rowTitle, { marginTop: spacing.sm }]}>{t('reports.balanceAnalysis.profitTaxEstimate.tipsTitle')}</Text>
            )}
            {(est.tips ?? []).map((tip) => {
              const params: Record<string, string | number> = {};
              for (const [k, v] of Object.entries(tip.params)) {
                params[k] = typeof v === 'string' && /^-?\d+\.\d{2}$/.test(v) ? Number(v).toLocaleString('ro-RO', { maximumFractionDigits: 0 }) : v;
              }
              const tipBg = tip.level === 'action' ? colors.primaryTint : tip.level === 'warning' ? colors.warningTint : colors.surfaceVariant;
              const tipFg = tip.level === 'action' ? colors.onPrimaryTint : tip.level === 'warning' ? colors.onWarningTint : colors.text;
              return (
                <View key={tip.code} style={[styles.tip, { backgroundColor: tipBg }]}>
                  <Text style={[typography.rowTitle, { color: tipFg }]}>{t(`reports.balanceAnalysis.profitTaxEstimate.tips.${tip.code}.title`, params)}</Text>
                  <Text style={[typography.bodySmall, { color: tipFg }]}>{t(`reports.balanceAnalysis.profitTaxEstimate.tips.${tip.code}.text`, params)}</Text>
                </View>
              );
            })}
            {est.quarters.map((q) => (
              <View key={q.quarter} style={{ paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderLight }}>
                <Text style={typography.rowTitle}>
                  T{q.quarter} {est.year}{q.closed ? '' : ` (${t('reports.balanceAnalysis.profitTaxEstimate.open')})`}
                </Text>
                <Text style={typography.bodySmall}>{t('reports.balanceAnalysis.profitTaxEstimate.revenue')}: {money(q.revenue)} · {t('reports.balanceAnalysis.profitTaxEstimate.invoicedExpenses')}: {money(q.invoicedExpenses)}</Text>
                <Text style={typography.bodySmall}>{t('reports.balanceAnalysis.profitTaxEstimate.estimatedProfitTax')}: {money(q.estimatedProfitTax)} · {t('reports.balanceAnalysis.profitTaxEstimate.microTax')}: {money(q.microTax1)} / {money(q.microTax3)}</Text>
              </View>
            ))}
          </>
        )}
      </SectionCard>
    );
  }

  // ── Fiscal ──────────────────────────────────────────────────────────

  function renderFiscal() {
    const fis = report?.fiscal;
    if (!fis?.hasData) return null;
    const micro = fis.microThreshold;
    const vat = fis.vatThreshold;
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.fiscal')}
        subtitle={t('reports.balanceAnalysis.fiscal.subtitle')}
        icon="receipt-outline"
      >
        <View style={styles.tileGrid}>
          {fis.vatPayable && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.fiscal.vatPayable')}
                value={fis.vatPayable.value}
                status={fis.vatPayable.status}
                format="money"
              />
            </View>
          )}
          {fis.salaryDebts && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.fiscal.salaryDebts')}
                value={fis.salaryDebts.value}
                status={fis.salaryDebts.status}
                format="money"
              />
            </View>
          )}
          {fis.stateTaxDebts && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.fiscal.stateTaxDebts')}
                value={fis.stateTaxDebts.value}
                status={fis.stateTaxDebts.status}
                format="money"
              />
            </View>
          )}
        </View>

        {micro && (
          <View style={styles.thresholdBlock}>
            <View style={[styles.thresholdHeader, { marginBottom: spacing.xs }]}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.fiscal.microThreshold')}</Text>
              <RatioBadge status={micro.status} />
            </View>
            {micro.isMicro ? (
              <>
                <Text style={[styles.thresholdRegimeLabel, { color: colors.success }]}>
                  {t('reports.balanceAnalysis.fiscal.microRegime')}
                </Text>
                <HorizontalBar
                  value={micro.usagePercent}
                  max={100}
                  color={statusColor(micro.status, colors)}
                />
                <View style={styles.thresholdFooter}>
                  <Text style={styles.thresholdCaption}>
                    {t('reports.balanceAnalysis.fiscal.usage')}: {micro.revenueEur} € / {micro.plafonEur.toLocaleString('ro-RO')} €
                  </Text>
                  <Text style={styles.thresholdCaption}>
                    {micro.usagePercent.toFixed(1)}%
                  </Text>
                </View>
              </>
            ) : (
              <Text style={[styles.thresholdRegimeLabel, { color: colors.textSecondary }]}>
                {t('reports.balanceAnalysis.fiscal.profitRegime')}
              </Text>
            )}
          </View>
        )}

        {vat && (
          <View style={styles.thresholdBlock}>
            <View style={[styles.thresholdHeader, { marginBottom: spacing.xs }]}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.fiscal.vatThreshold')}</Text>
              {vat.isVatPayer ? (
                <StatusPill tone="info" label={t('reports.balanceAnalysis.fiscal.vatPayer')} />
              ) : (
                <RatioBadge status={vat.status} />
              )}
            </View>
            {!vat.isVatPayer && (
              <>
                <HorizontalBar
                  value={vat.usagePercent}
                  max={100}
                  color={statusColor(vat.status, colors)}
                />
                <View style={styles.thresholdFooter}>
                  <Text style={styles.thresholdCaption}>
                    {t('reports.balanceAnalysis.fiscal.usage')}: {vat.usagePercent.toFixed(1)}% / {parseFloat(vat.plafonRon).toLocaleString('ro-RO')} RON
                  </Text>
                  <Text style={styles.thresholdCaption}>
                    {t('reports.balanceAnalysis.fiscal.remaining')}: {(100 - vat.usagePercent).toFixed(1)}%
                  </Text>
                </View>
              </>
            )}
          </View>
        )}
      </SectionCard>
    );
  }

  // ── Cash flow ───────────────────────────────────────────────────────

  function renderCashflow() {
    const cf = report?.cashflow;
    if (!cf?.hasData) return null;
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.cashflow')}
        subtitle={t('reports.balanceAnalysis.cashflow.subtitle')}
        icon="pulse-outline"
      >
        <View style={styles.tileGrid}>
          {cf.cashRunwayMonths && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.cashflow.cashRunwayMonths')}
                value={cf.cashRunwayMonths.value}
                status={cf.cashRunwayMonths.status}
                format="months"
              />
            </View>
          )}
          {cf.monthlyBurnRate && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.cashflow.monthlyBurnRate')}
                value={cf.monthlyBurnRate.value}
                status={cf.monthlyBurnRate.status}
                format="money"
              />
            </View>
          )}
          {cf.breakEvenRevenue && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.cashflow.breakEvenRevenue')}
                value={cf.breakEvenRevenue.value}
                status={cf.breakEvenRevenue.status}
                format="money"
              />
            </View>
          )}
          {cf.breakEvenMonths && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.cashflow.breakEvenMonths')}
                value={cf.breakEvenMonths.value}
                status={cf.breakEvenMonths.status}
                format="months"
              />
            </View>
          )}
          {cf.contributionRatePercent !== undefined && cf.contributionRatePercent !== null && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.cashflow.contributionRate')}
                value={cf.contributionRatePercent}
                status="na"
                format="percent"
              />
            </View>
          )}
          {cf.operatingLeverage && (
            <View style={styles.tileHalf}>
              <RatioTile
                label={t('reports.balanceAnalysis.cashflow.operatingLeverage')}
                value={cf.operatingLeverage.value}
                status={cf.operatingLeverage.status}
                format="ratio"
              />
            </View>
          )}
        </View>
      </SectionCard>
    );
  }

  // ── Aging ───────────────────────────────────────────────────────────

  function renderAging() {
    const ag = report?.aging;
    if (!ag) return null;

    const totalAmount = ag.buckets.reduce((sum, b) => sum + parseFloat(b.amount || '0'), 0);

    const bucketColors: Record<string, string> = {
      '0-30': colors.success,
      '31-60': colors.warning,
      '61-90': colors.warning,
      '90+': colors.error,
    };

    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.aging')}
        subtitle={t('reports.balanceAnalysis.aging.subtitle')}
        icon="time-outline"
      >
        <View style={styles.tileGrid}>
          {ag.buckets.map((bucket) => {
            const pct = totalAmount > 0
              ? ((parseFloat(bucket.amount || '0') / totalAmount) * 100).toFixed(1)
              : '0';
            return (
              <View key={bucket.range} style={styles.tileHalf}>
                <View style={styles.tileCard}>
                  <Text style={styles.tileLabel}>{bucket.range} {t('common.days', 'zile')}</Text>
                  <MoneyText amount={bucket.amount || '0'} currency="RON" />
                  <Text style={[styles.thresholdCaption, { marginTop: 2 }]}>{pct}%</Text>
                </View>
              </View>
            );
          })}
        </View>

        {totalAmount > 0 && (
          <View style={[styles.stackedBar, { marginVertical: spacing.sm }]}>
            {ag.buckets.map((bucket) => {
              const pct = (parseFloat(bucket.amount || '0') / totalAmount) * 100;
              if (pct <= 0) return null;
              return (
                <View
                  key={bucket.range}
                  style={{
                    width: `${pct}%` as any,
                    height: 10,
                    backgroundColor: bucketColors[bucket.range] ?? colors.textTertiary,
                  }}
                />
              );
            })}
          </View>
        )}

        <View style={styles.tileGrid}>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.aging.totalUnpaid')}</Text>
              <MoneyText amount={ag.totalUnpaid || '0'} currency="RON" />
            </View>
          </View>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.aging.estimatedProvision')}</Text>
              <MoneyText amount={ag.estimatedProvision || '0'} currency="RON" />
            </View>
          </View>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.aging.countOver90')}</Text>
              <Text style={[styles.tileValue, { color: ag.countOver90 > 0 ? colors.error : colors.text }]}>
                {ag.countOver90}
              </Text>
            </View>
          </View>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.aging.percentOver90')}</Text>
              <Text style={[styles.tileValue, { color: statusColor(ag.overdueStatus, colors) }]}>
                {ag.percentOver90.toFixed(1)}%
              </Text>
            </View>
          </View>
        </View>
      </SectionCard>
    );
  }

  // ── Concentration ───────────────────────────────────────────────────

  function renderConcentration() {
    const con = report?.concentration;
    if (!con) return null;
    const totalRev = parseFloat(con.totalRevenue || '0');
    return (
      <SectionCard
        title={t('reports.balanceAnalysis.sections.concentration')}
        subtitle={t('reports.balanceAnalysis.concentration.subtitle')}
        icon="people-outline"
      >
        <View style={styles.tileGrid}>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.concentration.top5Share')}</Text>
              <View style={styles.tileValueRow}>
                <Text style={styles.tileValue}>{con.top5SharePercent.toFixed(1)}%</Text>
                <View style={[styles.tileDot, { backgroundColor: statusColor(con.top5Status, colors) }]} />
              </View>
            </View>
          </View>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.concentration.top10Share')}</Text>
              <Text style={styles.tileValue}>{con.top10SharePercent.toFixed(1)}%</Text>
            </View>
          </View>
          <View style={styles.tileHalf}>
            <View style={styles.tileCard}>
              <Text style={styles.tileLabel}>{t('reports.balanceAnalysis.concentration.totalRevenue')}</Text>
              <MoneyText amount={con.totalRevenue || '0'} currency="RON" />
            </View>
          </View>
        </View>

        {con.topClients.length > 0 && (
          <View style={{ marginTop: spacing.sm }}>
            <Text style={[styles.tileLabel, { marginBottom: spacing.xs }]}>
              {t('reports.balanceAnalysis.concentration.topClients')}
            </Text>
            {con.topClients.map((client, idx) => (
              <View key={idx} style={styles.rankRow}>
                <Text style={styles.rankIndex}>{idx + 1}</Text>
                <View style={styles.rankContent}>
                  <View style={commonStyles.rowBetween}>
                    <Text style={[typography.body, { flex: 1 }]} numberOfLines={1}>
                      {client.name}
                    </Text>
                    <MoneyText amount={client.revenue} />
                  </View>
                  <HorizontalBar
                    value={client.percent}
                    max={100}
                    color={colors.primary}
                  />
                  <Text style={typography.caption}>{client.percent.toFixed(1)}%</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    );
  }

  // ── Monthly evolution bars ──────────────────────────────────────────

  function renderEvolution() {
    if (!report?.monthlyEvolution.length) return null;
    const items = report.monthlyEvolution;
    const maxVal = Math.max(...items.map((i) => Math.max(parseFloat(i.revenue), parseFloat(i.expenses))));

    return (
      <View style={styles.group}>
        <SectionTitle label={t('reports.balanceAnalysis.evolution')} />
        {items.map((item) => (
          <View key={item.month} style={styles.monthRow}>
            <Text style={styles.monthLabel}>{monthShort(item.month)}</Text>
            <View style={styles.monthBars}>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>{t('reports.balanceAnalysis.revenue')}</Text>
                <View style={styles.barContainer}>
                  <HorizontalBar value={parseFloat(item.revenue)} max={maxVal} color={colors.primary} />
                </View>
                <Text style={styles.barValue}>{parseFloat(item.revenue).toLocaleString('ro-RO')}</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>{t('reports.balanceAnalysis.expenses')}</Text>
                <View style={styles.barContainer}>
                  <HorizontalBar value={parseFloat(item.expenses)} max={maxVal} color={colors.error} />
                </View>
                <Text style={styles.barValue}>{parseFloat(item.expenses).toLocaleString('ro-RO')}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  }

  // ── Top expenses ────────────────────────────────────────────────────

  function renderTopExpenses() {
    if (!report?.topExpenses.length) return null;
    const maxAmount = Math.max(...report.topExpenses.map((e) => parseFloat(e.amount)));

    return (
      <View style={styles.group}>
        <SectionTitle label={t('reports.balanceAnalysis.topExpenses')} />
        {report.topExpenses.map((expense: BalanceTopExpense, idx: number) => (
          <View key={expense.accountCode} style={styles.rankRow}>
            <Text style={styles.rankIndex}>{idx + 1}</Text>
            <View style={styles.rankContent}>
              <View style={commonStyles.rowBetween}>
                <Text style={[typography.body, { flex: 1 }]} numberOfLines={1}>
                  {expense.accountCode} - {expense.accountName}
                </Text>
                <MoneyText amount={expense.amount} />
              </View>
              <HorizontalBar value={parseFloat(expense.amount)} max={maxAmount} color={colors.warning} />
              <Text style={typography.caption}>{expense.percentage.toFixed(1)}%</Text>
            </View>
          </View>
        ))}
      </View>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_INSET }]}
    >

      <View style={styles.group}>
        <SectionTitle label={t('reports.year')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {yearOptions.map((year) => (
            <Chip
              key={year}
              label={String(year)}
              selected={selectedYear === year}
              onPress={() => setSelectedYear(year)}
            />
          ))}
        </ScrollView>
      </View>

      {renderMonthGrid()}

      {isLoading ? (
        <LoadingScreen />
      ) : !hasCompleted ? (
        <>
          <EmptyState icon="analytics-outline" title={t('reports.balanceAnalysis.noBalances')} />
          {renderProfitTaxEstimate()}
          {renderAging()}
          {renderConcentration()}
        </>
      ) : (
        <>
          {renderIndicators()}
          {renderLiquidity()}
          {renderSolvency()}
          {renderProfitabilityRatios()}
          {renderEfficiency()}
          {renderFiscal()}
          {renderProfitTaxEstimate()}
          {renderCashflow()}
          {renderAging()}
          {renderConcentration()}
          {renderEvolution()}
          {renderTopExpenses()}
        </>
      )}
    </ScrollView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────

function createStyles(colors: ThemeColors, typography: ReturnType<typeof useTheme>['typography']) {
  return StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  group: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.group,
    padding: spacing.md,
  },
  chipRow: { gap: spacing.sm },

  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  monthCard: {
    width: '30%' as any,
    flexGrow: 1,
    minHeight: 64,
    backgroundColor: colors.surfaceVariant,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  // A month without a balance is just quieter: no border, lighter fill.
  monthCardEmpty: {
    backgroundColor: colors.groupedBackground,
  },
  monthCardLabel: { ...typography.rowTitle },

  kpiGrid: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.group,
    paddingHorizontal: spacing.md,
    overflow: 'hidden',
  },
  kpiHalf: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    marginTop: -StyleSheet.hairlineWidth,
  },
  kpiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: spacing.sm,
  },
  kpiLabel: { ...typography.secondary, flex: 1 },

  sectionTitle: { ...typography.rowTitle, marginBottom: spacing.sm },
  sectionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  tileGrid: { overflow: 'hidden' },
  tileHalf: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    marginTop: -StyleSheet.hairlineWidth,
  },
  tileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  tileText: { flex: 1, minWidth: 0 },
  tileLabel: { ...typography.secondary, flexShrink: 1 },
  tileValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tileValue: { ...typography.rowTitle, fontVariant: ['tabular-nums'] },
  tileDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  thresholdBlock: {
    marginTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    paddingTop: spacing.md,
  },
  thresholdHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  thresholdRegimeLabel: { ...typography.rowTitle, marginBottom: spacing.xs },
  thresholdFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  thresholdCaption: { ...typography.footnote, fontVariant: ['tabular-nums'] },

  stackedBar: {
    flexDirection: 'row',
    borderRadius: 5,
    overflow: 'hidden',
    height: 10,
    backgroundColor: colors.surfaceVariant,
  },

  monthRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  monthLabel: { ...typography.footnote, width: 36, paddingTop: 2 },
  monthBars: { flex: 1, gap: 4 },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  barLabel: { ...typography.footnote, width: 60 },
  barContainer: { flex: 1 },
  barTrack: {
    height: 6,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
  barValue: { ...typography.footnote, width: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },

  tip: { borderRadius: borderRadius.md, padding: spacing.smd, marginTop: spacing.sm, gap: 2 },

  rankRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  rankIndex: { ...typography.footnote, width: 20, paddingTop: 2, fontVariant: ['tabular-nums'] },
  rankContent: { flex: 1, gap: 4 },
});
}
