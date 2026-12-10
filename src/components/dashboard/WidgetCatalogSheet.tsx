import React, { useMemo, useCallback } from 'react';
import {
  View,
  Modal,
  FlatList,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { Icon } from '../ui/Icon';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { spacing } from '../../theme';
import { Section } from '../ui/Section';
import { ListRow } from '../ui/ListRow';
import { ThemedText } from '../ui/ThemedText';
import { IconButton } from '../ui/IconButton';
import { useDashboardConfigStore, selectHiddenWidgets } from '../../stores/dashboardConfigStore';
import { useModules } from '../../hooks/useModules';
import type { WidgetConfigItem } from '../../api/dashboardConfig';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function WidgetCatalogSheet({ visible, onClose }: Props) {
  const { colors, commonStyles } = useTheme();
  const styles = useMemo(() => createStyles(), []);
  const { t } = useTranslation();

  const widgets = useDashboardConfigStore((s) => s.widgets);
  const { isModuleEnabled } = useModules();
  const hiddenWidgets = useMemo(() => selectHiddenWidgets(widgets, isModuleEnabled), [widgets, isModuleEnabled]);
  const catalog = useDashboardConfigStore((s) => s.catalog);
  const toggleWidget = useDashboardConfigStore((s) => s.toggleWidget);

  const handleAdd = useCallback(
    (id: string) => {
      toggleWidget(id);
      // If this was the last hidden widget close automatically
      if (hiddenWidgets.length <= 1) {
        onClose();
      }
    },
    [toggleWidget, hiddenWidgets.length, onClose],
  );

  // Build display items, attaching catalog metadata for name/description
  const catalogMap = useMemo(
    () => new Map(catalog.map((c) => [c.id, c])),
    [catalog],
  );

  // Group hidden widgets by category
  const groups = useMemo(() => {
    const map = new Map<string, WidgetConfigItem[]>();
    for (const w of hiddenWidgets) {
      const cat = catalogMap.get(w.id)?.category ?? 'general';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(w);
    }
    return Array.from(map.entries());
  }, [hiddenWidgets, catalogMap]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[commonStyles.screen, styles.sheet]}>
        <View style={styles.sheetHeader}>
          <ThemedText variant="title" accessibilityRole="header">{t('dashboard.addWidget')}</ThemedText>
          <IconButton icon="close" variant="filled" accessibilityLabel={t('common.close')} onPress={onClose} />
        </View>

        {hiddenWidgets.length === 0 ? (
          <View style={commonStyles.center}>
            <Icon name="checkmark-circle-outline" size={48} color={colors.success} />
            <ThemedText variant="bodyLarge" color="secondary" style={styles.emptyText}>{t('dashboard.allWidgetsAdded')}</ThemedText>
          </View>
        ) : (
          <FlatList
            data={groups}
            keyExtractor={([cat]) => cat}
            contentContainerStyle={styles.list}
            renderItem={({ item: [category, widgets] }) => (
              <Section
                style={styles.group}
                title={t(`dashboard.widgetCategory.${category}`, { defaultValue: category })}
              >
                {widgets.map((w) => {
                  const meta = catalogMap.get(w.id);
                  const nameKey = meta?.name_key ?? `dashboard.widgets.${w.id}.name`;
                  const descKey = meta?.description_key ?? `dashboard.widgets.${w.id}.description`;
                  const desc = t(descKey as any, { defaultValue: '' });
                  return (
                    <ListRow
                      key={w.id}
                      title={t(nameKey as any, { defaultValue: w.id })}
                      subtitle={desc || undefined}
                      onPress={() => handleAdd(w.id)}
                      trailing={<Icon name="add-circle" size={24} color={colors.primaryText} />}
                    />
                  );
                })}
              </Section>
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

function createStyles() {
  return StyleSheet.create({
    sheet: {},
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
    },
    list: {
      padding: spacing.md,
      paddingBottom: spacing.xl,
    },
    group: {
      marginBottom: spacing.sm,
    },
    emptyText: {
      marginTop: spacing.md,
    },
  });
}
