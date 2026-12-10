import React from 'react';
import { StyleSheet } from 'react-native';
import { SegmentedControl } from '../ui/SegmentedControl';
import { spacing } from '../../theme';
import type { PresetKey } from '../../hooks/usePeriodSelector';

interface Props {
  presets: { label: string; shortLabel?: string; value: PresetKey }[];
  selectedPreset: PresetKey;
  onSelect: (preset: PresetKey) => void;
}

export function PeriodSelector({ presets, selectedPreset, onSelect }: Props) {
  return (
    <SegmentedControl
      options={presets.map((p) => ({ value: p.value, label: p.shortLabel ?? p.label }))}
      value={selectedPreset}
      onChange={onSelect}
      style={styles.control}
    />
  );
}

const styles = StyleSheet.create({
  control: { marginHorizontal: spacing.md, marginBottom: spacing.xs },
});
