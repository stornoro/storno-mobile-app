/**
 * Smoke component test — proves the JSX pipeline, babel transform, and
 * @testing-library/react-native are wired up end-to-end.
 */
import React from 'react';
import { Text, View } from 'react-native';
import { render, screen } from '@testing-library/react-native';

function Greeting({ name }: { name: string }) {
  return (
    <View>
      <Text testID="greeting">Hello, {name}!</Text>
    </View>
  );
}

describe('smoke component', () => {
  it('renders a greeting', () => {
    render(<Greeting name="World" />);
    expect(screen.getByTestId('greeting')).toBeTruthy();
    expect(screen.getByText('Hello, World!')).toBeTruthy();
  });
});
