import React, { useMemo } from 'react'
import { View, Text, StyleSheet, ViewStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Icon } from '../ui/Icon'
import { useTheme } from '../../hooks/useTheme'
import { computeDelta } from '../../utils/delta'
import { createTypography, type ThemeColors } from '../../theme'

interface Props {
  current: number | string
  previous?: number | string | null
  /** When true, an increase is visually bad (red) — use for expenses. */
  invertSemantic?: boolean
  style?: ViewStyle
}

export function StatDelta({ current, previous, invertSemantic = false, style }: Props) {
  const { colors } = useTheme()
  const styles = useMemo(() => createStyles(colors), [colors])

  const delta = computeDelta(current, previous)

  if (delta.value === null) return null

  const isGood =
    delta.direction === 'flat'
      ? true
      : invertSemantic
        ? delta.direction === 'down'
        : delta.direction === 'up'

  const color =
    delta.direction === 'flat'
      ? colors.textSecondary
      : isGood
        ? colors.success
        : colors.error

  const bgColor =
    delta.direction === 'flat'
      ? colors.textSecondary + '15'
      : isGood
        ? colors.success + '15'
        : colors.error + '15'

  const iconName: React.ComponentProps<typeof Ionicons>['name'] =
    delta.direction === 'up'
      ? 'trending-up'
      : delta.direction === 'down'
        ? 'trending-down'
        : 'remove'

  return (
    <View style={[styles.pill, { backgroundColor: bgColor }, style]}>
      <Icon name={iconName} size={11} color={color} />
      <Text style={[styles.label, { color }]}>
        {Math.abs(delta.value).toFixed(1)}%
      </Text>
    </View>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
    },
    label: {
      ...createTypography(colors).tabLabel,
      color: colors.textSecondary,
      fontVariant: ['tabular-nums'],
    },
  })
}
