import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { useTheme } from '../../../src/hooks/useTheme';
import { spacing } from '../../../src/theme';
import {
  BottomActionBar,
  Button,
  Chip,
  Fab,
  IconButton,
  KeyValueRow,
  ListRow,
  ScreenHeader,
  Section,
  SegmentedControl,
  StatusPill,
  TextField,
  ThemedText,
  type ButtonSize,
  type ButtonVariant,
  type TextColor,
  type TextVariant,
} from '../../../src/components/ui';
import { Icon } from '../../../src/components/ui/Icon';
import { EmptyState } from '../../../src/components/ui/EmptyState';

const noop = () => {};
const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'destructive', 'destructiveTinted'];
const SIZES: ButtonSize[] = ['sm', 'md', 'lg'];
const TEXT_VARIANTS: TextVariant[] = [
  'largeTitle', 'title', 'sectionTitle', 'bodyLarge', 'rowTitle', 'body', 'bodyMedium', 'secondary',
  'bodySmall', 'footnote', 'groupLabel', 'label', 'caption', 'tabLabel', 'buttonLabel', 'money', 'moneyLarge',
];
const TEXT_COLORS: TextColor[] = ['default', 'secondary', 'tertiary', 'primary', 'success', 'warning', 'error'];

function Gallery() {
  const { colors } = useTheme();
  const [segment, setSegment] = useState('all');
  const [chips, setChips] = useState<string[]>(['sent']);
  const [text, setText] = useState('');
  const [password, setPassword] = useState('secret');
  const [loading, setLoading] = useState(false);

  const toggleChip = (k: string) =>
    setChips((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));

  return (
    <View style={[styles.screen, { backgroundColor: colors.groupedBackground }]}>
      <Stack.Screen options={{ title: 'UI gallery', headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title="UI gallery"
          subtitle="13 componente · 48.210,00 RON"
          onBack={noop}
          actions={
            <>
              <IconButton icon="options-outline" variant="filled" accessibilityLabel="Filters" onPress={noop} />
              <IconButton icon="add" variant="primary" accessibilityLabel="Add" onPress={noop} />
            </>
          }
          style={styles.headerBleed}
        />

        <Section title="Button: variants x sizes">
          <View style={styles.pad}>
            {VARIANTS.map((v) => (
              <View key={v} style={styles.wrapRow}>
                {SIZES.map((s) => (
                  <Button key={s} title={`${v} ${s}`} variant={v} size={s} onPress={noop} />
                ))}
              </View>
            ))}
          </View>
        </Section>

        <Section title="Button: states">
          <View style={styles.pad}>
            <Button title="With icon" icon="send-outline" onPress={noop} />
            <Button title="Loading (tap does nothing)" loading onPress={noop} />
            <Button title="Loading secondary" variant="secondary" loading onPress={noop} />
            <Button title="Disabled" disabled onPress={noop} />
            <Button title="Disabled tinted" variant="secondary" disabled onPress={noop} />
            <Button title="Full width" fullWidth variant="secondary" icon="add" onPress={noop} />
            <Button
              title={loading ? 'Saving' : 'Tap to load 2s'}
              loading={loading}
              onPress={() => {
                setLoading(true);
                setTimeout(() => setLoading(false), 2000);
              }}
            />
          </View>
        </Section>

        <Section title="IconButton">
          <View style={[styles.pad, styles.wrapRow]}>
            {(['plain', 'filled', 'primary'] as const).map((v) => (
              <React.Fragment key={v}>
                <IconButton icon="search" variant={v} size={44} accessibilityLabel={`${v} 44`} onPress={noop} />
                <IconButton icon="search" variant={v} size={36} accessibilityLabel={`${v} 36`} onPress={noop} />
              </React.Fragment>
            ))}
            <IconButton icon="notifications-outline" variant="filled" badge={3} accessibilityLabel="Notifications 3" onPress={noop} />
            <IconButton icon="notifications-outline" variant="filled" badge={120} accessibilityLabel="Notifications 99+" onPress={noop} />
            <IconButton icon="trash-outline" variant="filled" disabled accessibilityLabel="Disabled" onPress={noop} />
          </View>
        </Section>

        <Section title="ThemedText: variants">
          <View style={styles.pad}>
            {TEXT_VARIANTS.map((v) => (
              <ThemedText key={v} variant={v}>
                {v} 1.234,50 RON
              </ThemedText>
            ))}
          </View>
        </Section>

        <Section title="ThemedText: colors and tabular">
          <View style={styles.pad}>
            {TEXT_COLORS.map((c) => (
              <ThemedText key={c} variant="bodyLarge" color={c}>
                {c}
              </ThemedText>
            ))}
            <ThemedText variant="bodyLarge">1111,11 proportional</ThemedText>
            <ThemedText variant="bodyLarge" tabular>1111,11 tabular</ThemedText>
            <ThemedText variant="bodyLarge" tabular>8888,88 tabular</ThemedText>
          </View>
        </Section>

        <Section title="SegmentedControl">
          <View style={styles.pad}>
            <SegmentedControl
              value={segment}
              onChange={setSegment}
              options={[
                { value: 'all', label: 'Toate' },
                { value: 'out', label: 'Emise' },
                { value: 'in', label: 'Primite' },
                { value: 'late', label: 'Restante' },
              ]}
            />
            <SegmentedControl
              value="b"
              onChange={noop}
              options={[
                { value: 'a', label: 'One' },
                { value: 'b', label: 'Two' },
              ]}
            />
          </View>
        </Section>

        <Section title="Chip">
          <View style={[styles.pad, styles.wrapRow]}>
            <Chip label="Toate" selected={chips.includes('all')} onPress={() => toggleChip('all')} />
            <Chip label="Trimise" dotColor={colors.success} selected={chips.includes('sent')} onPress={() => toggleChip('sent')} />
            <Chip label="Restante" dotColor={colors.error} selected={chips.includes('late')} onPress={() => toggleChip('late')} />
            <Chip label="Disabled" disabled />
          </View>
        </Section>

        <Section title="StatusPill">
          <View style={[styles.pad, styles.wrapRow]}>
            <StatusPill tone="success" label="Platita" icon="checkmark-circle" />
            <StatusPill tone="warning" label="In asteptare" icon="time-outline" />
            <StatusPill tone="error" label="Restanta" icon="alert-circle" />
            <StatusPill tone="info" label="Trimisa" />
            <StatusPill tone="neutral" label="Ciorna" />
          </View>
        </Section>

        <Section title="Section and ListRow" footer="Footer text explains the group above it.">
          <ListRow title="Plain row" />
          <ListRow title="With subtitle" subtitle="ATN-0042 · 4 dec." onPress={noop} chevron />
          <ListRow title="Value and chevron" value="Romana" onPress={noop} chevron />
          <ListRow
            title="Leading icon"
            subtitle="Subtitle"
            leading={<Icon name="business-outline" size={22} color={colors.primary} />}
            trailing={<StatusPill tone="success" label="Platita" />}
            onPress={noop}
          />
          <ListRow title="Disabled row" disabled onPress={noop} chevron />
          <ListRow title="Destructive row" destructive onPress={noop} />
          <ListRow title="A very long title that has to truncate instead of pushing the value out of the row" value="1.234,50" onPress={noop} />
        </Section>

        <Section title="KeyValueRow">
          <KeyValueRow label="Client" value="Atelier Verde SRL" />
          <KeyValueRow label="Total" value="1.234,50 RON" tabular strong />
          <KeyValueRow label="Adresa" value="Strada Exemplu 12, bloc A, scara 3, apartament 45, sector 2, Bucuresti" />
        </Section>

        <Section title="EmptyState with action">
          <EmptyState icon="document-text-outline" title="Nicio factura" description="Facturile emise apar aici." actionLabel="Factura noua" onAction={noop} />
        </Section>

        <Section title="TextField">
          <View style={styles.pad}>
            <TextField label="Nume" value={text} onChangeText={setText} placeholder="Nume client" helper="Cum apare pe factura." />
            <TextField label="Cauta" leadingIcon="search" value="" onChangeText={noop} placeholder="Client, numar sau CUI" />
            <TextField label="Parola" secureToggle value={password} onChangeText={setPassword} />
            <TextField label="Email" value="nu-este-email" onChangeText={noop} error="Adresa de email nu este valida." />
            <TextField label="Dezactivat" editable={false} value="Nu se poate edita" onChangeText={noop} />
          </View>
        </Section>

        <View style={styles.pad}>
          <ThemedText variant="groupLabel">BottomActionBar (below)</ThemedText>
        </View>
        <BottomActionBar style={styles.inlineBar}>
          <Button title="Emite factura" fullWidth onPress={noop} />
          <Button title="Salveaza ciorna" variant="secondary" fullWidth onPress={noop} />
        </BottomActionBar>
        <View style={{ height: 96 }} />
      </ScrollView>
      <Fab accessibilityLabel="Add" onPress={noop} />
    </View>
  );
}

export default function UiGalleryScreen() {
  if (!__DEV__) return <Redirect href="/(tabs)/menu" />;
  return <Gallery />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.md },
  headerBleed: { marginHorizontal: -spacing.md },
  pad: { padding: spacing.md, gap: spacing.smd },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  inlineBar: { marginTop: spacing.sm },
});
