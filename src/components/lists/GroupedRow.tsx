import React, { useCallback, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import type { Ionicons } from '@expo/vector-icons';
import { Icon } from '../ui/Icon';
import { ThemedText, type TextColor } from '../ui/ThemedText';
import { DocSubtitle } from '../ui/DocSubtitle';
import { borderRadius, spacing, type ThemeColors } from '../../theme';
import { readableOn } from '../../theme/contrast';
import { useTheme } from '../../hooks/useTheme';

export const SWIPE_ACTION_WIDTH = 76;

export type SwipeTone = 'success' | 'primary' | 'warning' | 'error' | 'neutral';

export interface SwipeAction {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: SwipeTone;
  onPress: () => void;
}

function swipeColor(colors: ThemeColors, tone: SwipeTone): string {
  switch (tone) {
    case 'success': return colors.success;
    case 'warning': return colors.warning;
    case 'error': return colors.error;
    case 'neutral': return colors.textSecondary;
    default: return colors.primaryLight;
  }
}

/** Remembers the swipeable that is open so the next one can close it. */
export function useSwipeCoordinator() {
  return useRef<Swipeable | null>(null);
}

export interface GroupedRowProps {
  /** First and last row of a group are rounded; the others are square with a hairline between. */
  first: boolean;
  last: boolean;
  title: string;
  subtitle?: string;
  /** Small node before the subtitle text, for example a direction arrow. */
  subtitleLeading?: React.ReactNode;
  /** Right-aligned primary value, tabular. */
  amount?: string;
  /** Node right of the amount, for example an info button. */
  amountAccessory?: React.ReactNode;
  /** Coloured text under the amount. */
  status?: string;
  statusTone?: TextColor;
  /** Replaces the amount and status column, for rows that carry a chevron or a marker. */
  trailing?: React.ReactNode;
  leading?: React.ReactNode;
  chevron?: boolean;
  /** Selection mode: shows a checkbox and no swipe. */
  selectionMode?: boolean;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  swipeLeft?: SwipeAction[];
  swipeRight?: SwipeAction[];
  openSwipeRef?: React.MutableRefObject<Swipeable | null>;
}

const DATE_PART = /^\d{2}\.\d{2}\.\d{4}$/;

/**
 * "number · date · more" on one line. The number gives way first (middle ellipsis), the date
 * always shows in full and anything after it is cut at the tail before the date is.
 * Subtitles without a date in second place stay one plain text.
 */
function Subtitle({ text }: { text: string }) {
  const parts = text.split(' · ');
  if (parts.length < 2 || !DATE_PART.test(parts[1])) {
    return (
      <ThemedText variant="footnote" numberOfLines={1} style={styles.subtitleText}>
        {text}
      </ThemedText>
    );
  }
  return <DocSubtitle number={parts[0]} date={parts[1]} rest={parts.slice(2).join(' · ') || undefined} />;
}

export function GroupedRow({
  first,
  last,
  title,
  subtitle,
  subtitleLeading,
  amount,
  amountAccessory,
  status,
  statusTone = 'secondary',
  trailing,
  leading,
  chevron,
  selectionMode,
  selected,
  onPress,
  onLongPress,
  accessibilityLabel,
  swipeLeft,
  swipeRight,
  openSwipeRef,
}: GroupedRowProps) {
  const { colors } = useTheme();
  const fallbackRef = useRef<Swipeable | null>(null);
  const openRef = openSwipeRef ?? fallbackRef;

  const containerStyle = {
    marginHorizontal: spacing.md,
    backgroundColor: colors.surface,
    overflow: 'hidden' as const,
    borderTopLeftRadius: first ? borderRadius.group : 0,
    borderTopRightRadius: first ? borderRadius.group : 0,
    borderBottomLeftRadius: last ? borderRadius.group : 0,
    borderBottomRightRadius: last ? borderRadius.group : 0,
  };

  const renderActions = useCallback(
    (actions: SwipeAction[], side: 'left' | 'right') =>
      (_progress: Animated.AnimatedInterpolation<number>, dragX: Animated.AnimatedInterpolation<number>) => {
        const total = SWIPE_ACTION_WIDTH * actions.length;
        const translateX = dragX.interpolate({
          inputRange: side === 'left' ? [0, total] : [-total, 0],
          outputRange: side === 'left' ? [-total, 0] : [0, total],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View style={[styles.swipeActions, { width: total, transform: [{ translateX }] }]}>
            {actions.map((a) => {
              const bg = swipeColor(colors, a.tone);
              const fg = readableOn(bg);
              return (
                <Pressable
                  key={a.key}
                  accessibilityRole="button"
                  accessibilityLabel={a.label}
                  onPress={() => {
                    openRef.current?.close();
                    a.onPress();
                  }}
                  style={({ pressed }) => [styles.swipeAction, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }]}
                >
                  <Icon name={a.icon} size={22} color={fg} />
                  <Text style={[styles.swipeLabel, { color: fg }]} numberOfLines={1}>
                    {a.label}
                  </Text>
                </Pressable>
              );
            })}
          </Animated.View>
        );
      },
    [colors, openRef],
  );

  const body = (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selectionMode ? { selected: !!selected } : undefined}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: selected ? colors.primaryTint : pressed ? colors.surfaceVariant : colors.surface },
      ]}
    >
      {!first ? (
        <View style={[styles.separator, { backgroundColor: colors.separator }]} pointerEvents="none" />
      ) : null}
      {selectionMode ? (
        <View
          style={[
            styles.checkbox,
            { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' },
          ]}
        >
          {selected ? <Icon name="checkmark" size={14} color={colors.onPrimary} /> : null}
        </View>
      ) : null}
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.text}>
        <ThemedText variant="rowTitle" numberOfLines={1}>
          {title}
        </ThemedText>
        {subtitle || subtitleLeading ? (
          <View style={styles.subtitleRow}>
            {subtitleLeading}
            {subtitle ? <Subtitle text={subtitle} /> : null}
          </View>
        ) : null}
      </View>
      {trailing ?? (amount || status ? (
        <View style={styles.right}>
          {amount ? (
            <View style={styles.amountRow}>
              <ThemedText variant="rowTitle" tabular numberOfLines={1}>
                {amount}
              </ThemedText>
              {amountAccessory}
            </View>
          ) : null}
          {status ? (
            <ThemedText variant="footnote" color={statusTone} numberOfLines={1} style={styles.status}>
              {status}
            </ThemedText>
          ) : null}
        </View>
      ) : null)}
      {chevron ? <Icon name="chevron-forward" size={16} color={colors.textTertiary} /> : null}
    </Pressable>
  );

  const hasSwipe = !selectionMode && ((swipeLeft && swipeLeft.length > 0) || (swipeRight && swipeRight.length > 0));
  if (!hasSwipe) {
    return <View style={containerStyle}>{body}</View>;
  }

  return (
    <Swipeable
      renderLeftActions={swipeLeft && swipeLeft.length > 0 ? renderActions(swipeLeft, 'left') : undefined}
      renderRightActions={swipeRight && swipeRight.length > 0 ? renderActions(swipeRight, 'right') : undefined}
      friction={2}
      leftThreshold={40}
      rightThreshold={40}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableWillOpen={() => {
        if (openRef.current) {
          openRef.current.close();
          openRef.current = null;
        }
      }}
      onSwipeableOpen={(_direction, swipeable) => {
        openRef.current = swipeable;
      }}
      onSwipeableClose={() => {
        openRef.current = null;
      }}
      containerStyle={containerStyle}
    >
      {body}
    </Swipeable>
  );
}

/** Uppercase label above a group of rows, for example a month. */
export function GroupLabel({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <ThemedText
      variant="groupLabel"
      accessibilityRole="header"
      style={[styles.groupLabel, { color: colors.onGroupedSecondary }]}
    >
      {label}
    </ThemedText>
  );
}

export type GroupedItem<T> =
  | { type: 'label'; key: string; label: string }
  | { type: 'row'; key: string; item: T; first: boolean; last: boolean };

/**
 * Turns a flat list into label and row entries. Rows of the same consecutive group share
 * one rounded block; without a grouping function the whole list is one block.
 */
export function buildGroupedItems<T>(
  items: T[],
  getKey: (item: T) => string,
  getGroup?: (item: T) => { key: string; label: string | null },
): GroupedItem<T>[] {
  // Headers only make sense when every group is one run of rows. If a group comes back after
  // another one (the list is not in date order), drop the headers instead of repeating them.
  if (getGroup) {
    const seen = new Set<string>();
    let previous: string | null = null;
    for (const item of items) {
      const key = getGroup(item).key;
      if (key !== previous) {
        if (seen.has(key)) {
          getGroup = undefined;
          break;
        }
        seen.add(key);
        previous = key;
      }
    }
  }
  const out: GroupedItem<T>[] = [];
  let currentGroup: string | null = null;
  let blockStart = -1;

  const closeBlock = () => {
    if (blockStart >= 0 && out.length > 0) {
      const last = out[out.length - 1];
      if (last.type === 'row') last.last = true;
    }
  };

  items.forEach((item) => {
    const group = getGroup ? getGroup(item) : { key: 'all', label: null };
    if (group.key !== currentGroup) {
      closeBlock();
      currentGroup = group.key;
      blockStart = out.length;
      if (group.label) out.push({ type: 'label', key: `label-${out.length}-${group.key}`, label: group.label });
      out.push({ type: 'row', key: getKey(item), item, first: true, last: false });
    } else {
      out.push({ type: 'row', key: getKey(item), item, first: false, last: false });
    }
  });
  closeBlock();
  return out;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.smd,
  },
  separator: {
    position: 'absolute',
    top: 0,
    left: spacing.md,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  leading: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  subtitleText: { flexShrink: 1 },
  // Sized to its content: the amount and status always show in full.
  right: { alignItems: 'flex-end', flexShrink: 0 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  status: { fontWeight: '600' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeActions: { flexDirection: 'row', alignItems: 'stretch' },
  swipeAction: {
    width: SWIPE_ACTION_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  swipeLabel: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  groupLabel: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.xl },
});
