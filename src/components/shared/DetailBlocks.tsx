import React, { useCallback, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import {
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
  Pressable,
} from 'react-native';
import { PullRefreshControl } from '../ui/PullRefreshControl';
import { Ionicons } from '@expo/vector-icons';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { ThemedText, type TextColor } from '../ui/ThemedText';
import { StatusPill, type StatusTone } from '../ui/StatusPill';
import { Section } from '../ui/Section';
import { ListRow } from '../ui/ListRow';
import { GroupedItem } from '../ui/GroupedItem';
import { borderRadius, iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { formatMoney, formatQuantity } from '../../utils/money';
import { toneTextColor } from '../../utils/detailStatus';
import { unitLabel } from '../../utils/units';

/** Space the scroll content leaves for the tab bar. */
export function useDetailBottomInset(): number {
  return 112;
}

/** Margin between two stacked sections that have no title of their own. */
export const SECTION_GAP: ViewStyle = { marginTop: spacing.mdl };

export interface DetailScreenProps {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollEndDrag?: () => void;
  /** Rendered after the scroll view, for example bottom sheets. */
  footer?: React.ReactNode;
}

/** Grouped-background scroll view shared by every detail screen. */
export function DetailScreen({ children, refreshing, onRefresh, onScroll, onScrollEndDrag, footer }: DetailScreenProps) {
  const { colors } = useTheme();
  const inset = useDetailBottomInset();
  return (
    <View style={styles.flex}>
      <ScrollView
        style={[styles.flex, { backgroundColor: colors.groupedBackground }]}
        contentContainerStyle={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: inset }}
        refreshControl={onRefresh ? <PullRefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
        onScroll={onScroll}
        onScrollEndDrag={onScrollEndDrag}
        scrollEventThrottle={onScroll ? 16 : undefined}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

/** Content of a screen while its data loads: same background and padding as the loaded screen. */
export function DetailSkeletonFrame({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const inset = useDetailBottomInset();
  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: colors.groupedBackground }]}
      contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: inset }}
    >
      {children}
    </ScrollView>
  );
}

export interface DetailPill {
  tone: StatusTone;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export interface DetailHeaderProps {
  /** Small secondary line: number and date. */
  eyebrow?: string;
  title: string;
  amount?: string | number | null;
  currency?: string;
  /** Prefix shown before the amount, for example "~" on an estimate. */
  amountPrefix?: string;
  pills?: DetailPill[];
  /** Secondary text next to the pills, for example the due date. */
  meta?: string;
  metaColor?: TextColor;
  children?: React.ReactNode;
}

function splitMoney(amount: string | number, currency: string): string {
  const full = formatMoney(amount, currency);
  const suffix = ` ${currency}`;
  return full.endsWith(suffix) ? full.slice(0, -suffix.length) : full;
}

/** Number and date, party name, hero amount, status pills and due date. */
export function DetailHeader({
  eyebrow,
  title,
  amount,
  currency = 'RON',
  amountPrefix,
  pills,
  meta,
  metaColor = 'secondary',
  children,
}: DetailHeaderProps) {
  return (
    <View style={styles.header}>
      {eyebrow ? <ThemedText variant="footnote" numberOfLines={2}>{eyebrow}</ThemedText> : null}
      <ThemedText variant="title" accessibilityRole="header" style={styles.headerTitle}>
        {title}
      </ThemedText>
      {amount != null && amount !== '' ? (
        <ThemedText variant="largeTitle" tabular style={styles.heroAmount} accessibilityLabel={formatMoney(amount, currency)}>
          {amountPrefix}
          {splitMoney(amount, currency)}
          <ThemedText variant="rowTitle" color="secondary">{` ${currency}`}</ThemedText>
        </ThemedText>
      ) : null}
      {(pills && pills.length > 0) || meta ? (
        <View style={styles.pillRow}>
          {pills?.map((p, i) => (
            <StatusPill key={`${p.label}-${i}`} tone={p.tone} label={p.label} icon={p.icon} />
          ))}
          {meta ? <ThemedText variant="footnote" color={metaColor}>{meta}</ThemedText> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export interface MainAction {
  title: string;
  /** Label used in the row when three buttons share it. `title` stays the accessibility label. */
  shortTitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

// Rough width of a main button: padding, optional icon and gap, and the 17pt semibold label.
const BUTTON_CHROME = 24;
const BUTTON_ICON = 28;
const CHAR_WIDTH = 9.5;
const ROW_GAP = spacing.sm;
const MIN_REST_WIDTH = 88;

function estimateButton(title: string, icon: boolean): number {
  return BUTTON_CHROME + (icon ? BUTTON_ICON : 0) + title.length * CHAR_WIDTH;
}

/** True when `items` fit one row: the first at its natural width, the others sharing the rest equally. */
function fitsOneRow(items: { title: string; icon: boolean }[], available: number): boolean {
  if (items.length < 2) return true;
  const widths = items.map((i) => estimateButton(i.title, i.icon));
  const gaps = ROW_GAP * (items.length - 1);
  const restMax = Math.max(...widths.slice(1), MIN_REST_WIDTH);
  return widths[0] + restMax * (items.length - 1) + gaps <= available;
}


/**
 * Up to three main buttons, the first one primary and the others tinted. The first button keeps
 * its natural width and the others share the rest. When the labels would not fit one row (checked
 * against the screen width), the first button takes a full row and the others follow below,
 * sharing a row when they fit and stacked otherwise. Labels are never shrunk or cut.
 */
export function MainActionRow({ actions, style }: { actions: MainAction[]; style?: StyleProp<ViewStyle> }) {
  const { width } = useWindowDimensions();
  const shown = actions.slice(0, 3);
  if (shown.length === 0) return null;

  const available = width - spacing.md * 2;
  const useShort = shown.length > 2;
  const label = (a: MainAction, short: boolean) => (short ? a.shortTitle ?? a.title : a.title);
  const measure = (a: MainAction, short: boolean) => ({ title: label(a, short), icon: !!a.icon });

  const renderButton = (a: MainAction, i: number, short: boolean, lead: boolean, full?: boolean, even?: boolean) => (
    <Button
      key={a.title}
      title={label(a, short)}
      accessibilityLabel={a.title}
      icon={a.icon}
      variant={i === 0 ? 'primary' : 'secondary'}
      onPress={a.onPress}
      loading={a.loading}
      disabled={a.disabled}
      style={[full ? styles.mainFull : even ? styles.mainEven : lead ? styles.mainLead : styles.mainRest, { paddingHorizontal: spacing.smd }]}
    />
  );

  if (shown.length === 1) {
    return <View style={[styles.mainRow, style]}>{renderButton(shown[0], 0, false, false, true)}</View>;
  }

  if (fitsOneRow(shown.map((a) => measure(a, useShort)), available)) {
    // Two buttons that both fit in half the row share it equally, so neither label is squeezed.
    const half = (available - ROW_GAP) / 2;
    const even = shown.length === 2 && shown.every((a) => estimateButton(label(a, useShort), !!a.icon) <= half);
    return (
      <View style={[styles.mainRow, style]}>
        {shown.map((a, i) => renderButton(a, i, useShort, i === 0, false, even))}
      </View>
    );
  }

  // Wrapped: the first button alone, then the rest on one row or one per row.
  const rest = shown.slice(1);
  const restWidths = rest.map((a) => estimateButton(label(a, rest.length > 1), !!a.icon));
  const restFits = Math.max(...restWidths, MIN_REST_WIDTH) * rest.length + ROW_GAP * (rest.length - 1) <= available;
  const restOneRow = rest.length === 1 || restFits;
  return (
    <View style={[styles.mainWrap, style]}>
      {renderButton(shown[0], 0, false, false, true)}
      {restOneRow ? (
        <View style={styles.mainRowInner}>
          {rest.map((a, i) => renderButton(a, i + 1, rest.length > 1, false))}
        </View>
      ) : (
        rest.map((a, i) => renderButton(a, i + 1, false, false, true))
      )}
    </View>
  );
}

export interface DetailNoticeAction {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}

/** Tinted notice with an icon, a message and optional ghost actions. */
export function DetailNotice({
  tone,
  icon,
  text,
  actions,
  style,
}: {
  tone: 'warning' | 'info' | 'error' | 'success';
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  actions?: DetailNoticeAction[];
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const bg = tone === 'warning' ? colors.warningTint : tone === 'error' ? colors.errorTint : tone === 'success' ? colors.successTint : colors.infoTint;
  const fg: TextColor = tone === 'info' ? 'primary' : tone;
  const fgHex = tone === 'warning' ? colors.onWarningTint : tone === 'error' ? colors.onErrorTint : tone === 'success' ? colors.onSuccessTint : colors.onInfoTint;
  return (
    <View style={[styles.notice, { backgroundColor: bg }, SECTION_GAP, style]}>
      <View style={styles.noticeTop}>
        <Icon name={icon} size={iconSizes.md} color={fgHex} style={styles.noticeIcon} />
        <ThemedText variant="bodyMedium" color={fg} style={styles.flex}>
          {text}
        </ThemedText>
      </View>
      {actions?.map((a) => (
        <Button
          key={a.label}
          title={a.label}
          icon={a.icon}
          variant="ghost"
          size="md"
          foreground={fgHex}
          onPress={a.onPress}
          style={styles.noticeAction}
        />
      ))}
    </View>
  );
}

export interface LineItem {
  id: string;
  description: string;
  quantity: string | number;
  unitOfMeasure?: string | null;
  unitPrice: string | number;
  vatRate?: string | number | null;
  lineTotal: string | number;
  /** Overrides the section currency for this line. */
  currency?: string | null;
}

/** One row per line: description, "qty × price · VAT" and the line total. */
export function LineItemsSection({
  title,
  lines,
  currency,
  vatLabel,
}: {
  title: string;
  lines: LineItem[];
  currency: string;
  vatLabel: string;
}) {
  if (lines.length === 0) return null;
  return (
    <Section title={title}>
      {lines.map((line) => {
        const unit = line.unitOfMeasure ? ` ${unitLabel(line.unitOfMeasure)}` : '';
        const cur = line.currency || currency;
        const sub = [
          `${formatQuantity(line.quantity)}${unit} × ${formatMoney(line.unitPrice, cur)}`,
          line.vatRate != null && line.vatRate !== '' ? `${vatLabel}\u00A0${Number(line.vatRate)}%` : null,
        ].filter(Boolean).join(' · ');
        return (
          <View key={line.id} style={styles.lineRow} accessible accessibilityLabel={`${line.description}, ${sub}, ${formatMoney(line.lineTotal, cur)}`}>
            <View style={styles.flexMin}>
              <ThemedText variant="rowTitle" numberOfLines={2}>{line.description}</ThemedText>
              <ThemedText variant="footnote" tabular numberOfLines={2}>{sub}</ThemedText>
            </View>
            <ThemedText variant="rowTitle" tabular>{formatMoney(line.lineTotal, cur)}</ThemedText>
          </View>
        );
      })}
    </Section>
  );
}

/** Name with tax id, then address and email on their own lines. */
export function PartySection({
  title,
  name,
  idText,
  address,
  email,
  onPress,
}: {
  title: string;
  name: string;
  idText?: string | null;
  address?: string | null;
  email?: string | null;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Section title={title}>
      <ListRow title={name} subtitle={idText || undefined} chevron={!!onPress} onPress={onPress} accessibilityLabel={name} />
      {address ? (
        <View style={styles.partyLine}>
          <Icon name="location-outline" size={iconSizes.md} color={colors.textTertiary} />
          <ThemedText variant="bodyMedium" style={styles.flexMin}>{address}</ThemedText>
        </View>
      ) : null}
      {email ? (
        <View style={styles.partyLine}>
          <Icon name="mail-outline" size={iconSizes.md} color={colors.textTertiary} />
          <ThemedText variant="bodyMedium" style={styles.flexMin}>{email}</ThemedText>
        </View>
      ) : null}
    </Section>
  );
}

/** Plain text block inside a Section, optionally with a small label. */
export function TextBlock({ label, text }: { label?: string; text: string }) {
  return (
    <View style={styles.textBlock}>
      {label ? <ThemedText variant="footnote">{label}</ThemedText> : null}
      <ThemedText variant="bodyLarge">{text}</ThemedText>
    </View>
  );
}

/** Label and value row whose value copies to the clipboard on tap. */
export function CopyableRow({ label, value, copyValue, copyLabel, onCopied }: { label: string; value: string; copyValue?: string; copyLabel?: string; onCopied?: () => void }) {
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);
  // A value as long as an IBAN would break in the middle beside its label: it gets its own line.
  const long = value.length > 18;

  const handleCopy = useCallback(async () => {
    await Clipboard.setStringAsync(copyValue ?? value);
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 1500);
  }, [value, copyValue, onCopied]);

  return (
    <Pressable
      onPress={handleCopy}
      accessibilityRole="button"
      accessibilityLabel={`${copyLabel ?? label}: ${value}`}
      style={({ pressed }) => [styles.copyRow, pressed && { backgroundColor: colors.surfaceVariant }]}
    >
      {long ? (
        <View style={styles.copyStack}>
          <ThemedText variant="secondary">{label}</ThemedText>
          <ThemedText variant="bodyLarge" tabular>{value}</ThemedText>
        </View>
      ) : (
        <>
          <ThemedText variant="secondary" style={styles.copyLabel}>{label}</ThemedText>
          <ThemedText variant="bodyLarge" style={styles.copyValue}>{value}</ThemedText>
        </>
      )}
      <Icon
        name={copied ? 'checkmark' : 'copy-outline'}
        size={iconSizes.sm}
        color={copied ? colors.success : colors.textTertiary}
      />
    </Pressable>
  );
}

/** Row of a document history list on a client or supplier screen. */
export function DocHistoryItem({
  index,
  count,
  number,
  date,
  amount,
  currency,
  statusLabel,
  tone,
  onPress,
}: {
  index: number;
  count: number;
  number: string;
  date: string;
  amount: string | number;
  currency: string;
  statusLabel: string;
  tone: StatusTone;
  onPress: () => void;
}) {
  return (
    <GroupedItem index={index} count={count} onPress={onPress} accessibilityLabel={`${number}, ${date}, ${formatMoney(amount, currency)}, ${statusLabel}`}>
      <View style={styles.flexMin}>
        <ThemedText variant="rowTitle" numberOfLines={1}>{`#${number}`}</ThemedText>
        <ThemedText variant="footnote" numberOfLines={1}>{date}</ThemedText>
      </View>
      <View style={styles.docRight}>
        <ThemedText variant="rowTitle" tabular>{formatMoney(amount, currency)}</ThemedText>
        <ThemedText variant="footnote" color={toneTextColor(tone)}>{statusLabel}</ThemedText>
      </View>
    </GroupedItem>
  );
}

const styles = StyleSheet.create({
  // The lead button keeps the width of its label and grows; the others share the rest.
  mainLead: { flexGrow: 2, flexShrink: 0, flexBasis: 'auto' },
  mainEven: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  mainRest: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 88 },
  flex: { flex: 1 },
  flexMin: { flex: 1, minWidth: 0 },
  header: { marginTop: spacing.smd, paddingHorizontal: spacing.xs },
  headerTitle: { marginTop: 2 },
  heroAmount: { marginTop: 6 },
  pillRow: { marginTop: spacing.sm, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  mainFull: { alignSelf: 'stretch' },
  mainRow: { marginTop: spacing.md, flexDirection: 'row', gap: spacing.sm },
  mainWrap: { marginTop: spacing.md, gap: spacing.sm },
  mainRowInner: { flexDirection: 'row', gap: spacing.sm },
  notice: { borderRadius: borderRadius.group, padding: spacing.md },
  noticeTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noticeIcon: { marginTop: 1 },
  noticeAction: { marginTop: spacing.xs, alignSelf: 'flex-start' },
  partyLine: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.smd, paddingHorizontal: spacing.md, paddingVertical: spacing.smd },
  textBlock: { paddingHorizontal: spacing.md, paddingVertical: spacing.smd, gap: 2 },
  copyRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.smd, gap: spacing.md },
  copyLabel: { flexShrink: 0, maxWidth: '40%' },
  copyValue: { flex: 1, textAlign: 'right' },
  copyStack: { flex: 1, gap: 2 },
  docRight: { alignItems: 'flex-end', gap: 2 },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.smd,
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
