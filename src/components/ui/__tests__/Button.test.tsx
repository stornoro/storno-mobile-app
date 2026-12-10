import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import '../../pos/__tests__/setup';
import { Button } from '../Button';

describe('Button', () => {
  it('fires onPress and exposes role and label', () => {
    const onPress = jest.fn();
    render(<Button title="Save" onPress={onPress} />);
    const btn = screen.getByRole('button', { name: 'Save' });
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled and reports the state', () => {
    const onPress = jest.fn();
    render(<Button title="Save" disabled onPress={onPress} />);
    const btn = screen.getByRole('button', { name: 'Save' });
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn).toBeDisabled();
  });

  it('does not fire while loading, reports busy and keeps the label', () => {
    const onPress = jest.fn();
    render(<Button title="Save" loading icon="add" onPress={onPress} />);
    const btn = screen.getByRole('button', { name: 'Save' });
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(screen.getByText('Save')).toBeTruthy();
    expect(screen.queryByTestId('icon-add', { includeHiddenElements: true })).toBeNull();
  });

  it('shows the icon when idle and uses a custom accessibility label', () => {
    render(<Button title="Save" icon="add" accessibilityLabel="Save invoice" onPress={jest.fn()} />);
    expect(screen.getByTestId('icon-add', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save invoice' })).toBeTruthy();
  });

  it('renders every variant and size without throwing', () => {
    const variants = ['primary', 'secondary', 'ghost', 'destructive', 'destructiveTinted'] as const;
    const sizes = ['sm', 'md', 'lg'] as const;
    for (const v of variants) for (const s of sizes) {
      const { unmount } = render(<Button title={`${v}-${s}`} variant={v} size={s} />);
      expect(screen.getByText(`${v}-${s}`)).toBeTruthy();
      unmount();
    }
  });
});
