import React, { useEffect, useRef, useMemo } from 'react';
import { View, Animated, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { borderRadius as br, spacing, type ThemeColors } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({ width = '100%', height = 16, borderRadius = br.sm, style }: SkeletonProps) {
  const { colors, isDark } = useTheme();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        { width: width as any, height, borderRadius, backgroundColor: colors.separator, opacity },
        style,
      ]}
    />
  );
}

export function SkeletonStatCard() {
  const { colors } = useTheme();
  const skeletonStyles = useMemo(() => createSkeletonStyles(colors), [colors]);
  return (
    <View style={skeletonStyles.statCard}>
      <Skeleton width={24} height={24} borderRadius={br.sm} />
      <Skeleton width={80} height={12} style={{ marginTop: spacing.sm }} />
      <Skeleton width={60} height={18} style={{ marginTop: spacing.xs }} />
    </View>
  );
}

export function SkeletonListItem() {
  const { colors } = useTheme();
  const skeletonStyles = useMemo(() => createSkeletonStyles(colors), [colors]);
  return (
    <View style={skeletonStyles.listItem}>
      <View style={skeletonStyles.listItemLeft}>
        <Skeleton width={28} height={28} borderRadius={14} />
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Skeleton width="70%" height={14} />
          <Skeleton width="40%" height={11} style={{ marginTop: 6 }} />
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Skeleton width={70} height={14} />
        <Skeleton width={50} height={18} borderRadius={br.full} style={{ marginTop: 4 }} />
      </View>
    </View>
  );
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  const { colors } = useTheme();
  const skeletonStyles = useMemo(() => createSkeletonStyles(colors), [colors]);
  return (
    <View style={skeletonStyles.card}>
      <Skeleton width="50%" height={18} style={{ marginBottom: spacing.md }} />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          width={i === lines - 1 ? '60%' : '100%'}
          height={14}
          style={{ marginBottom: spacing.sm }}
        />
      ))}
    </View>
  );
}

export function SkeletonBarChart() {
  const { colors } = useTheme();
  const skeletonStyles = useMemo(() => createSkeletonStyles(colors), [colors]);
  return (
    <View style={skeletonStyles.card}>
      <Skeleton width="40%" height={18} style={{ marginBottom: spacing.md }} />
      {Array.from({ length: 4 }).map((_, i) => (
        <View key={i} style={skeletonStyles.barRow}>
          <Skeleton width={50} height={12} />
          <View style={{ flex: 1, marginLeft: spacing.sm, gap: 4 }}>
            <Skeleton width={`${50 + Math.random() * 40}%`} height={14} borderRadius={br.sm} />
          </View>
        </View>
      ))}
    </View>
  );
}

function createSkeletonStyles(colors: ThemeColors) {
  return StyleSheet.create({
  statCard: {
    backgroundColor: colors.surface,
    borderRadius: br.group,
    padding: spacing.md,
    flex: 1,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: br.group,
  },
  listItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: br.group,
    padding: spacing.md,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
});
}
