import React from 'react';
import { Ionicons } from '@expo/vector-icons';

type IconProps = React.ComponentProps<typeof Ionicons>;

/**
 * Ionicons that screen readers skip by default. Use it for glyphs inside a button or row
 * that already carries an accessibilityLabel; pass `accessibilityElementsHidden={false}`
 * for a glyph that is the only content.
 */
export function Icon(props: IconProps) {
  return (
    <Ionicons
      accessibilityElementsHidden
      importantForAccessibility="no"
      {...props}
    />
  );
}
