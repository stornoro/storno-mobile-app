import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from './Icon';
import { HEADER_HAS_GLASS } from './IconButton';
import { typography } from '../../theme';
import { useRouter, type Href } from 'expo-router';
import { useTheme } from '../../hooks/useTheme';
import { goBackOrRoot } from '../../navigation/backNavigation';

/**
 * Our own header back button, in place of the native one.
 *
 * Two problems with the native button: a screen reached from a push notification, a
 * deep link or another tab has nothing underneath it, so the native button either does
 * not show or does nothing; and on iOS 26+ the native bar items of a header that first
 * appears above a header-less screen (every tab root here) are laid out twice, which
 * left taps on the back button unanswered on some devices. This button always has a
 * target (the stack below, else the tab root) and a generous hit area.
 *
 * From iOS 26 the system draws a glass capsule around the header item. There the button
 * is the chevron alone, centred, as the system back button is; a label inside the
 * capsule sat off-centre and made a wide pill next to the title.
 */
export function HeaderBackButton({ root, label }: { root: Href; label?: string }) {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={() => goBackOrRoot(router, root)}
      hitSlop={{ top: 12, bottom: 12, left: 16, right: 24 }}
      accessibilityRole="button"
      accessibilityLabel={label ?? 'Back'}
      style={({ pressed }) => [HEADER_HAS_GLASS ? styles.glassButton : styles.button, pressed && { opacity: 0.5 }]}
      testID="header-back-button"
    >
      <Icon name="chevron-back" size={HEADER_HAS_GLASS ? 24 : 28} color={colors.primaryText} style={HEADER_HAS_GLASS ? styles.glassIcon : styles.icon} />
      {Platform.OS === 'ios' && !HEADER_HAS_GLASS && label ? (
        <Text style={[typography.bodyLarge, styles.label, { color: colors.primaryText }]} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    minWidth: 44,
    paddingRight: 8,
    marginLeft: Platform.OS === 'ios' ? -8 : 0,
  },
  glassButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  icon: { marginRight: -2 },
  // The chevron glyph is drawn right of centre in its box.
  glassIcon: { marginLeft: -2 },
  label: { maxWidth: 160 },
});
