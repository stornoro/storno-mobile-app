import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import '../../pos/__tests__/setup';
import { SegmentedControl } from '../SegmentedControl';

const options = [
  { value: 'all', label: 'All' },
  { value: 'sent', label: 'Sent' },
  { value: 'late', label: 'Late' },
];

describe('SegmentedControl', () => {
  it('marks only the current value as selected', () => {
    render(<SegmentedControl options={options} value="sent" onChange={jest.fn()} />);
    expect(screen.getByRole('tab', { name: 'Sent' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('tab', { name: 'All' }).props.accessibilityState.selected).toBe(false);
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });

  it('calls onChange with the tapped value', () => {
    const onChange = jest.fn();
    render(<SegmentedControl options={options} value="all" onChange={onChange} />);
    fireEvent.press(screen.getByRole('tab', { name: 'Late' }));
    expect(onChange).toHaveBeenCalledWith('late');
  });

  it('does not call onChange for the selected segment', () => {
    const onChange = jest.fn();
    render(<SegmentedControl options={options} value="all" onChange={onChange} />);
    fireEvent.press(screen.getByRole('tab', { name: 'All' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
