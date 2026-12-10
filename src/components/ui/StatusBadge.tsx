import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DocumentStatus, DocumentStatusColor } from '../../types/enums';
import { borderRadius, spacing } from '../../theme';
import { useTranslation } from 'react-i18next';

interface Props {
  status: DocumentStatus;
}

export function StatusBadge({ status }: Props) {
  const { t } = useTranslation();
  const bgColor = DocumentStatusColor[status] ?? '#9ca3af';

  return (
    <View style={[styles.badge, { backgroundColor: bgColor + '20' }]}>
      <View style={[styles.dot, { backgroundColor: bgColor }]} />
      <Text style={[styles.text, { color: bgColor }]}>
        {t(`documentStatus.${status}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
