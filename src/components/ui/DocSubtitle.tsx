import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemedText } from './ThemedText';

export interface DocSubtitleProps {
  /** Document number. Gives way first, with a middle ellipsis. */
  number: string;
  /** Date or other short fixed part. Always shown in full. */
  date: string;
  /** Anything after the date, cut at the tail before the date is. */
  rest?: string;
}

const DATE_ONLY = /^\d{2}\.\d{2}\.\d{4}$/;

/** "number · date · more" on one line where the number is the part that shrinks. */
export function DocSubtitle({ number, date, rest }: DocSubtitleProps) {
  // A second date is as short and fixed as the first one: it never gives way to the number.
  const restIsDate = !!rest && DATE_ONLY.test(rest);
  return (
    <View style={styles.row} accessible={false}>
      <ThemedText variant="footnote" numberOfLines={1} ellipsizeMode="middle" style={styles.number}>
        {number}
      </ThemedText>
      <ThemedText variant="footnote" numberOfLines={1} style={styles.date}>
        {` · ${date}`}
      </ThemedText>
      {rest ? (
        <ThemedText variant="footnote" numberOfLines={1} ellipsizeMode="tail" style={restIsDate ? styles.date : styles.rest}>
          {` · ${rest}`}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, minWidth: 0 },
  number: { flexShrink: 3 },
  date: { flexShrink: 0 },
  rest: { flexShrink: 1 },
});
