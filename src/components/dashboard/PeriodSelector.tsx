import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from '../ui/Chip';
import { DatePickerModal } from '../ui/DatePickerModal';
import { FilterSheet, FilterGroup } from '../lists/FilterSheet';
import { DatePresetChips } from '../lists/DatePresetChips';
import { parseIsoDate } from '../../utils/datePresets';
import { spacing } from '../../theme';
import { QUICK_PRESETS, type DateRange, type PresetKey } from '../../hooks/usePeriodSelector';

/** The sheet slides out in about 300 ms; a second modal opened sooner is dropped on iOS. */
const MODAL_HANDOFF_MS = 350;

interface Props {
  selectedPreset: PresetKey;
  /** The period in force, in words. Shown on the last chip when it is not one of the quick ones. */
  displayLabel: string;
  customRange: DateRange | null;
  onSelect: (preset: PresetKey) => void;
  onCustomRange: (from: Date, to: Date) => void;
}

/**
 * Period filter of the dashboard: one chip that opens every period (week, quarter, a chosen
 * month, a range picked by hand), then four quick chips.
 */
export function PeriodSelector({ selectedPreset, displayLabel, customRange, onSelect, onCustomRange }: Props) {
  const { t } = useTranslation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pickerStep, setPickerStep] = useState<'from' | 'to' | null>(null);
  const pickedFrom = useRef<Date>(new Date());

  const isQuick = (QUICK_PRESETS as readonly string[]).includes(selectedPreset);
  const quickLabel = (key: string) =>
    key === 'all' ? t('dashboard.period.allTime') : t(`invoices.datePresets.${key}`);

  const pickFromSheet = (preset: string) => {
    onSelect(preset);
    setSheetOpen(false);
  };

  const openRangePicker = () => {
    setSheetOpen(false);
    setTimeout(() => setPickerStep('from'), MODAL_HANDOFF_MS);
  };

  const today = new Date();

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        style={styles.scroll}
        accessibilityLabel={t('dashboard.period.label')}
      >
        {/* First in the row, so it stays on screen: the quick chips after it scroll off on a phone. */}
        <Chip
          icon="calendar-outline"
          label={isQuick ? t('dashboard.period.other') : displayLabel}
          selected={!isQuick}
          onPress={() => setSheetOpen(true)}
          accessibilityLabel={isQuick ? t('dashboard.period.other') : `${t('dashboard.period.label')}: ${displayLabel}`}
        />
        {QUICK_PRESETS.map((key) => (
          <Chip key={key} label={quickLabel(key)} selected={selectedPreset === key} onPress={() => onSelect(key)} />
        ))}
      </ScrollView>

      <FilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('dashboard.period.label')}
        doneLabel={t('common.done')}
        resetLabel={t('common.reset')}
        onReset={selectedPreset !== 'thisMonth' ? () => pickFromSheet('thisMonth') : undefined}
      >
        <DatePresetChips active={selectedPreset} onSelect={pickFromSheet} specific />
        <FilterGroup title={t('dashboard.period.custom')}>
          <Chip
            icon="calendar-outline"
            label={selectedPreset === 'custom' ? displayLabel : t('invoices.dateRangeAction')}
            selected={selectedPreset === 'custom'}
            onPress={openRangePicker}
          />
          <Chip label={t('dashboard.period.allTime')} selected={selectedPreset === 'all'} onPress={() => pickFromSheet('all')} />
        </FilterGroup>
      </FilterSheet>

      {pickerStep === 'from' && (
        <DatePickerModal
          title={t('invoices.dateFrom')}
          value={customRange ? parseIsoDate(customRange.dateFrom) : today}
          maximumDate={today}
          onCancel={() => setPickerStep(null)}
          onConfirm={(d) => {
            pickedFrom.current = d;
            setPickerStep(null);
            setTimeout(() => setPickerStep('to'), MODAL_HANDOFF_MS);
          }}
        />
      )}
      {pickerStep === 'to' && (
        <DatePickerModal
          title={t('invoices.dateTo')}
          value={customRange && parseIsoDate(customRange.dateTo) >= pickedFrom.current ? parseIsoDate(customRange.dateTo) : today}
          minimumDate={pickedFrom.current}
          maximumDate={today}
          onCancel={() => setPickerStep(null)}
          onConfirm={(d) => {
            onCustomRange(pickedFrom.current, d);
            setPickerStep(null);
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, marginBottom: spacing.xs },
  row: { paddingHorizontal: spacing.md, gap: spacing.sm, alignItems: 'center' },
});
