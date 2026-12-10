import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import '../../pos/__tests__/setup';
import { TextField } from '../TextField';

describe('TextField', () => {
  it('uses the label as the accessibility label and reports changes', () => {
    const onChangeText = jest.fn();
    render(<TextField label="Email" value="" onChangeText={onChangeText} />);
    const input = screen.getByLabelText('Email');
    fireEvent.changeText(input, 'a@example.test');
    expect(onChangeText).toHaveBeenCalledWith('a@example.test');
  });

  it('lets an explicit accessibility label win', () => {
    render(<TextField label="Email" accessibilityLabel="Work email" value="" onChangeText={jest.fn()} />);
    expect(screen.getByLabelText('Work email')).toBeTruthy();
  });

  it('shows the error in place of the helper', () => {
    const { rerender } = render(<TextField label="Name" helper="Required" value="" onChangeText={jest.fn()} />);
    expect(screen.getByText('Required')).toBeTruthy();
    rerender(<TextField label="Name" helper="Required" error="Too short" value="" onChangeText={jest.fn()} />);
    expect(screen.getByText('Too short')).toBeTruthy();
    expect(screen.queryByText('Required')).toBeNull();
  });

  it('toggles secure entry with an accessible button', () => {
    render(<TextField label="Password" secureToggle value="x" onChangeText={jest.fn()} />);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Show' }));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: 'Hide' })).toBeTruthy();
  });

  it('does not accept input when not editable', () => {
    render(<TextField label="Name" editable={false} value="" onChangeText={jest.fn()} />);
    expect(screen.getByLabelText('Name').props.editable).toBe(false);
  });
});
