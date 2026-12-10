import React from 'react';
import { Text } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import '../../pos/__tests__/setup';
import { ListRow } from '../ListRow';

describe('ListRow', () => {
  it('renders a button only when onPress is set', () => {
    const { rerender } = render(<ListRow title="Company" />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<ListRow title="Company" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Company' })).toBeTruthy();
  });

  it('fires onPress', () => {
    const onPress = jest.fn();
    render(<ListRow title="Company" subtitle="RO000" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', () => {
    const onPress = jest.fn();
    render(<ListRow title="Company" disabled onPress={onPress} />);
    const row = screen.getByRole('button');
    fireEvent.press(row);
    expect(onPress).not.toHaveBeenCalled();
    expect(row.props.accessibilityState.disabled).toBe(true);
  });

  it('shows subtitle, value, trailing slot and chevron', () => {
    render(
      <ListRow
        title="Company"
        subtitle="Bucharest"
        value="120,00"
        trailing={<Text>extra</Text>}
        chevron
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText('Bucharest')).toBeTruthy();
    expect(screen.getByText('120,00')).toBeTruthy();
    expect(screen.getByText('extra')).toBeTruthy();
    expect(screen.getByTestId('icon-chevron-forward', { includeHiddenElements: true })).toBeTruthy();
  });

  it('uses the explicit accessibility label when given', () => {
    render(<ListRow title="Company" accessibilityLabel="Open company" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Open company' })).toBeTruthy();
  });
});
