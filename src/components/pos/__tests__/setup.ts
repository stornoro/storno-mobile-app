/**
 * Shared test-only helpers for POS sheet tests.
 *
 * Import this file at the top of each POS sheet test to install the
 * @expo/vector-icons mock before any component module is evaluated.
 */

jest.mock('@expo/vector-icons', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Text } = require('react-native');
  const MockIcon = ({ name, testID }: { name?: string; testID?: string }) =>
    React.createElement(Text, { testID: testID ?? `icon-${name ?? 'icon'}` }, name ?? '');
  return {
    Ionicons: MockIcon,
    MaterialIcons: MockIcon,
    Feather: MockIcon,
    AntDesign: MockIcon,
    FontAwesome: MockIcon,
    FontAwesome5: MockIcon,
    Entypo: MockIcon,
    MaterialCommunityIcons: MockIcon,
  };
});

// Icons inside buttons are hidden from screen readers (see ui/Icon), and the tests
// locate buttons through their glyph testIDs.
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('@testing-library/react-native').configure({ defaultIncludeHiddenElements: true });
