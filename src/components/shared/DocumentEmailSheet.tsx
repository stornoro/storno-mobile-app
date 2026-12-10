import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { ThemedText } from '../ui/ThemedText';
import { FormSheet } from './FormSheet';
import { iconSizes, spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import type { EmailTemplate } from '../../types';

export interface EmailSheetPayload {
  to: string;
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body?: string;
  templateId?: string;
}

export interface EmailSheetOpenOptions {
  to?: string;
  subject?: string;
  body?: string;
  templateId?: string | null;
  templates?: EmailTemplate[];
  variables?: string[];
}

export interface EmailSheetHandle {
  open: (options?: EmailSheetOpenOptions) => void;
  close: () => void;
}

interface Props {
  title: string;
  /** Called with the cleaned fields once the address is valid. The sheet closes first. */
  onSubmit: (payload: EmailSheetPayload) => void;
  sending?: boolean;
}

const INVOICE_VARS = ['[[invoice_number]]', '[[total]]', '[[balance]]', '[[currency]]', '[[issue_date]]', '[[due_date]]'];
const CLIENT_VARS = ['[[client_name]]', '[[company_name]]'];

function splitAddresses(value: string): string[] {
  return value.split(',').map((s) => s.trim()).filter((s) => s.includes('@'));
}

/** Send-by-email sheet shared by invoices, receipts and delivery notes. */
export const DocumentEmailSheet = forwardRef<EmailSheetHandle, Props>(function DocumentEmailSheet(
  { title, onSubmit, sending },
  ref,
) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const subjectRef = useRef<TextInput>(null);
  const bodyRef = useRef<TextInput>(null);
  const subjectCursor = useRef(0);
  const bodyCursor = useRef(0);

  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeField, setActiveField] = useState<'subject' | 'body'>('body');

  useImperativeHandle(ref, () => ({
    open: (options) => {
      setShowCcBcc(false);
      setPickerOpen(false);
      setCc('');
      setBcc('');
      setTo(options?.to ?? '');
      setSubject(options?.subject ?? '');
      setBody(options?.body ?? '');
      setTemplateId(options?.templateId ?? null);
      setTemplates(options?.templates ?? []);
      setVariables(options?.variables ?? []);
      setVisible(true);
    },
    close: () => setVisible(false),
  }));

  const valid = to.includes('@');

  function selectTemplate(id: string | null) {
    setTemplateId(id);
    if (!id) return;
    const tpl = templates.find((x) => x.id === id);
    if (tpl) {
      setSubject(tpl.subject);
      setBody(tpl.body);
    }
  }

  function insertVariable(variable: string) {
    if (activeField === 'subject') {
      const pos = subjectCursor.current;
      setSubject((prev) => prev.slice(0, pos) + variable + prev.slice(pos));
      subjectCursor.current = pos + variable.length;
      subjectRef.current?.focus();
    } else {
      const pos = bodyCursor.current;
      setBody((prev) => prev.slice(0, pos) + variable + prev.slice(pos));
      bodyCursor.current = pos + variable.length;
      bodyRef.current?.focus();
    }
  }

  function submit() {
    const address = to.trim();
    if (!address || !address.includes('@')) return;
    setVisible(false);
    const ccList = splitAddresses(cc);
    const bccList = splitAddresses(bcc);
    onSubmit({
      to: address,
      subject: subject || undefined,
      body: body || undefined,
      cc: ccList.length > 0 ? ccList : undefined,
      bcc: bccList.length > 0 ? bccList : undefined,
      templateId: templateId || undefined,
    });
  }

  const groups = [
    { label: t('invoices.details'), vars: variables.filter((v) => INVOICE_VARS.includes(v)) },
    { label: t('clients.title'), vars: variables.filter((v) => CLIENT_VARS.includes(v)) },
  ].filter((g) => g.vars.length > 0);

  const selectedName = templateId ? templates.find((x) => x.id === templateId)?.name : undefined;

  return (
    <FormSheet
      compact
      spaced
      visible={visible}
      onClose={() => setVisible(false)}
      title={title}
      footer={
        <Button
          title={t('invoices.emailSend')}
          icon="send-outline"
          onPress={submit}
          disabled={!valid}
          loading={sending}
        />
      }
    >
      {templates.length > 0 ? (
        <Section title={t('invoices.emailTemplate')}>
          <ListRow
            title={selectedName ?? t('invoices.selectTemplate')}
            trailing={<Icon name={pickerOpen ? 'chevron-up' : 'chevron-down'} size={iconSizes.sm} color={colors.textTertiary} />}
            onPress={() => setPickerOpen((v) => !v)}
            accessibilityLabel={t('invoices.emailTemplate')}
          />
          {pickerOpen
            ? templates.map((tpl) => (
                <ListRow
                  key={tpl.id}
                  title={`${tpl.name}${tpl.isDefault ? ` (${t('emailTemplates.isDefault')})` : ''}`}
                  trailing={templateId === tpl.id ? <Icon name="checkmark" size={iconSizes.md} color={colors.primary} /> : undefined}
                  onPress={() => {
                    selectTemplate(tpl.id === templateId ? null : tpl.id);
                    setPickerOpen(false);
                  }}
                />
              ))
            : null}
        </Section>
      ) : null}

      <TextField
        label={t('invoices.emailTo')}
        value={to}
        onChangeText={setTo}
        placeholder="email@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />

      {showCcBcc ? (
        <View style={styles.pair}>
          <TextField
                style={styles.half}
            label={t('invoices.emailCc')}
            value={cc}
            onChangeText={setCc}
            placeholder="cc@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextField
                style={styles.half}
            label={t('invoices.emailBcc')}
            value={bcc}
            onChangeText={setBcc}
            placeholder="bcc@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      ) : (
        <Button title="+ CC / BCC" variant="ghost" size="md" onPress={() => setShowCcBcc(true)} style={styles.ghost} />
      )}

      <TextField
        ref={subjectRef}
        label={t('invoices.emailSubject')}
        value={subject}
        onChangeText={setSubject}
        onFocus={() => setActiveField('subject')}
        onSelectionChange={(e) => {
          subjectCursor.current = e.nativeEvent.selection.start;
        }}
      />

      <TextField
        ref={bodyRef}
        label={t('invoices.emailBody')}
        value={body}
        onChangeText={setBody}
        onFocus={() => setActiveField('body')}
        onSelectionChange={(e) => {
          bodyCursor.current = e.nativeEvent.selection.start;
        }}
        multiline
        numberOfLines={5}
      />

      {groups.length > 0 ? (
        <View style={styles.vars}>
          <ThemedText variant="groupLabel">{t('emailTemplates.variables')}</ThemedText>
          {groups.map((group) => (
            <View key={group.label} style={styles.varGroup}>
              <ThemedText variant="footnote">{group.label}</ThemedText>
              <View style={styles.varRow}>
                {group.vars.map((v) => (
                  <Chip key={v} label={v} onPress={() => insertVariable(v)} />
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </FormSheet>
  );
});

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  ghost: { alignSelf: 'flex-start' },
  vars: { gap: spacing.sm, marginTop: spacing.xs },
  varGroup: { gap: spacing.xs },
  varRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
