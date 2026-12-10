import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { borderRadius, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { ThemedText } from './ThemedText';

export interface SectionProps {
  /** Uppercase label above the group. */
  title?: string;
  /** Explanatory text below the group. */
  footer?: string;
  /** Left inset of the separators. Use 60 or so when rows carry a leading icon. */
  separatorInset?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Section({ title, footer, separatorInset = spacing.md, children, style }: SectionProps) {
  const { colors } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);

  return (
    <View style={style}>
      {title ? (
        <ThemedText
          variant="groupLabel"
          accessibilityRole="header"
          style={[styles.title, { color: colors.onGroupedSecondary }]}
        >
          {title}
        </ThemedText>
      ) : null}
      <View style={[styles.group, { backgroundColor: colors.surface }]}>
        {items.map((child, i) => (
          <React.Fragment key={(React.isValidElement(child) && child.key) || i}>
            {i > 0 ? (
              <View style={[styles.separator, { backgroundColor: colors.separator, marginLeft: separatorInset }]} />
            ) : null}
            {child}
          </React.Fragment>
        ))}
      </View>
      {footer ? (
        <ThemedText variant="footnote" style={[styles.footer, { color: colors.onGroupedSecondary }]}>
          {footer}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.mdl, marginBottom: spacing.sm, marginHorizontal: spacing.md },
  group: { borderRadius: borderRadius.group, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth },
  footer: { marginTop: spacing.sm, marginHorizontal: spacing.md },
});
