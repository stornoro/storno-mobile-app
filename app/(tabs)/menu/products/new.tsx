import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View, Pressable } from 'react-native';
import { Switch } from '../../../../src/components/ui/Switch';
import { showToast } from '../../../../src/utils/feedback';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { productApi } from '../../../../src/api/products';
import client from '../../../../src/api/client';
import { LoadingScreen } from '../../../../src/components/ui/LoadingScreen';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { productCategoryApi } from '../../../../src/api/productCategories';
import { invoiceDefaultsApi } from '../../../../src/api/invoiceDefaults';
import { useCompanyStore } from '../../../../src/stores/companyStore';
import { spacing, iconSizes } from '../../../../src/theme';
import { useTheme } from '../../../../src/hooks/useTheme';
import { FormScreen } from '../../../../src/components/shared/FormScreen';
import { FormModal } from '../../../../src/components/shared/FormModal';
import { PickerSheet } from '../../../../src/components/shared/PickerSheet';
import { Button } from '../../../../src/components/ui/Button';
import { Icon } from '../../../../src/components/ui/Icon';
import { IconButton } from '../../../../src/components/ui/IconButton';
import { ListRow } from '../../../../src/components/ui/ListRow';
import { Section } from '../../../../src/components/ui/Section';
import { decimalInput, formatVatRate, sanitizeDecimal } from '../../../../src/utils/money';
import { SearchInput } from '../../../../src/components/ui/SearchInput';
import { TextField } from '../../../../src/components/ui/TextField';
import { ThemedText } from '../../../../src/components/ui/ThemedText';
import type { NcCode, CpvCode, ProductCategory } from '../../../../src/types';

type PickerType = 'currency' | 'unitOfMeasure' | 'vatRate' | 'usage' | 'ncCode' | 'cpvCode' | 'category' | null;

// Category colours are data stored with the category, not theme colours.
const CATEGORY_PALETTE = [
  '#1e40af', '#0284c7', '#16a34a', '#d97706',
  '#dc2626', '#7c3aed', '#0891b2', '#db2777',
  '#475569', '#84cc16', '#f59e0b', '#ec4899',
];

const USAGE_OPTIONS = [
  { value: 'sales', labelKey: 'products.usageSales' },
  { value: 'purchases', labelKey: 'products.usagePurchases' },
  { value: 'both', labelKey: 'products.usageBoth' },
  { value: 'internal', labelKey: 'products.usageInternal' },
];

export default function NewProductScreen() {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;

  const { data: existing, isLoading: existingLoading, isError: existingError, refetch: refetchExisting } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productApi.detail(id!).then((r) => r.data),
    enabled: isEdit,
  });

  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
  });

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [unitOfMeasure, setUnitOfMeasure] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('');
  const [vatRate, setVatRate] = useState('');
  const [isService, setIsService] = useState(false);
  const [usage, setUsage] = useState('both');
  const [ncCode, setNcCode] = useState<string | null>(null);
  const [ncCodeLabel, setNcCodeLabel] = useState<string | null>(null);
  const [ncSearchTerm, setNcSearchTerm] = useState('');
  const [ncSearchResults, setNcSearchResults] = useState<NcCode[]>([]);
  const [ncSearchLoading, setNcSearchLoading] = useState(false);
  const [cpvCode, setCpvCode] = useState<string | null>(null);
  const [cpvCodeLabel, setCpvCodeLabel] = useState<string | null>(null);
  const [cpvSearchTerm, setCpvSearchTerm] = useState('');
  const [cpvSearchResults, setCpvSearchResults] = useState<CpvCode[]>([]);
  const [cpvSearchLoading, setCpvSearchLoading] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [activePicker, setActivePicker] = useState<PickerType>(null);

  const { data: categoriesResp } = useQuery({
    queryKey: ['product-categories', selectedCompanyId],
    queryFn: () => productCategoryApi.list().then(r => r.data),
    enabled: !!selectedCompanyId,
  });
  const categories: ProductCategory[] = categoriesResp?.data ?? [];
  const selectedCategory = categories.find((c: ProductCategory) => c.id === categoryId);
  const categoryLabel = selectedCategory?.name ?? t('products.noCategory');

  // Quick-create category from inside the product form
  const [newCategoryModalOpen, setNewCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState<string | null>(null);
  const createCategoryMutation = useMutation({
    mutationFn: () =>
      productCategoryApi.create({
        name: newCategoryName.trim(),
        color: newCategoryColor,
        sortOrder: categories.length,
      }),
    onSuccess: (res) => {
      const created = res.data;
      queryClient.invalidateQueries({ queryKey: ['product-categories', selectedCompanyId] });
      setCategoryId(created.id);
      setNewCategoryModalOpen(false);
      setNewCategoryName('');
      setNewCategoryColor(null);
      showToast.success(t('productCategories.title'), t('productCategories.createSuccess'));
    },
    onError: () => {
      showToast.error(t('common.error'), t('productCategories.createError'));
    },
  });

  function openNewCategory() {
    setNewCategoryName('');
    setNewCategoryColor(null);
    setActivePicker(null);
    setNewCategoryModalOpen(true);
  }

  // Set defaults once loaded
  React.useEffect(() => {
    if (defaults) {
      if (!unitOfMeasure) setUnitOfMeasure(defaults.defaultUnitOfMeasure || 'buc');
      if (!currency) setCurrency(defaults.defaultCurrency || 'RON');
      const defaultVat = defaults.vatRates.find((v: any) => v.default);
      if (!vatRate && defaultVat) setVatRate(defaultVat.rate);
    }
  }, [defaults]);

  // NC code search
  React.useEffect(() => {
    if (!ncSearchTerm || ncSearchTerm.length < 2) {
      setNcSearchResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      setNcSearchLoading(true);
      try {
        const res = await productApi.searchNcCodes(ncSearchTerm, 30);
        setNcSearchResults(res.data);
      } catch {
        setNcSearchResults([]);
      } finally {
        setNcSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [ncSearchTerm]);

  // CPV code search
  React.useEffect(() => {
    if (!cpvSearchTerm || cpvSearchTerm.length < 2) {
      setCpvSearchResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      setCpvSearchLoading(true);
      try {
        const res = await productApi.searchCpvCodes(cpvSearchTerm, 30);
        setCpvSearchResults(res.data);
      } catch {
        setCpvSearchResults([]);
      } finally {
        setCpvSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [cpvSearchTerm]);

  const prefilled = React.useRef(false);
  React.useEffect(() => {
    if (!existing || prefilled.current) return;
    prefilled.current = true;
    setName(existing.name);
    setCode(existing.code ?? '');
    setDescription(existing.description ?? '');
    setUnitOfMeasure(existing.unitOfMeasure);
    setPrice(existing.defaultPrice);
    setCurrency(existing.currency);
    setVatRate(String(parseFloat(existing.vatRate)));
    setIsService(existing.isService);
    setUsage(existing.usage || 'both');
    setNcCode(existing.ncCode);
    setNcCodeLabel(existing.ncCode);
    setCpvCode(existing.cpvCode);
    setCpvCodeLabel(existing.cpvCode);
    setCategoryId(existing.category?.id ?? null);
  }, [existing]);

  const createMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        code: code.trim() || undefined,
        description: description.trim() || undefined,
        unitOfMeasure,
        defaultPrice: price || '0',
        currency,
        vatRate: vatRate || '21',
        isService,
        usage,
        ncCode: ncCode || null,
        cpvCode: cpvCode || null,
        categoryId: categoryId || null,
      };
      return isEdit ? client.patch(`/v1/products/${id}`, { ...payload, code: code.trim() || null, description: description.trim() || null }) : productApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      if (id) queryClient.invalidateQueries({ queryKey: ['product', id] });
      showToast.success(t('products.title'), isEdit ? t('products.updateSuccess') : t('products.createSuccess'));
      router.back();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? (isEdit ? t('products.updateError') : t('products.createError'));
      showToast.error(t('common.error'), msg);
    },
  });

  const canSubmit = name.trim().length > 0 && !!unitOfMeasure && !!vatRate && price !== '' && !createMutation.isPending;

  if (isEdit && existingLoading) return <LoadingScreen />;
  if (isEdit && (existingError || !existing)) return <ErrorScreen onRetry={refetchExisting} />;
  // Resolve display labels
  const currencyLabel = currency || '-';
  const uomItem = (defaults?.unitsOfMeasure ?? []).find((u: any) => u.value === unitOfMeasure);
  const uomLabel = uomItem?.label ?? (unitOfMeasure || '-');
  const vatItem = (defaults?.vatRates ?? []).find((v: any) => v.rate === vatRate);
  const vatLabel = vatItem?.label ?? (vatRate ? formatVatRate(vatRate, i18n.language) : '-');
  const usageItem = USAGE_OPTIONS.find(u => u.value === usage);
  const usageLabel = usageItem ? t(usageItem.labelKey) : '-';

  return (
    <>
      {isEdit && <Stack.Screen options={{ title: t('products.editProduct') }} />}
      <FormScreen
        footer={
          <View style={styles.actions}>
            <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} style={styles.cancel} />
            <Button
              title={createMutation.isPending ? t('common.loading') : isEdit ? t('common.save') : t('products.createProduct')}
              icon="checkmark-circle-outline"
              onPress={() => createMutation.mutate()}
              disabled={!canSubmit}
              loading={createMutation.isPending}
              style={styles.submit}
            />
          </View>
        }
      >
        <Section title={t('products.name')}>
          <TextField
            variant="row"
            label={t('products.name')}
            value={name}
            onChangeText={setName}
            placeholder={t('products.namePlaceholder')}
            autoFocus={!isEdit}
          />
          <TextField
            variant="row"
            label={t('products.code')}
            value={code}
            onChangeText={setCode}
            placeholder={t('products.codePlaceholder')}
          />
          <ListRow
            title={t('products.isService')}
            subtitle={isService ? t('products.service') : t('products.goods')}
            trailing={
              <Switch
                value={isService}
                onValueChange={setIsService}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={t('products.isService')}
              />
            }
          />
        </Section>

        <Section title={t('products.defaultPrice')}>
          <TextField
            variant="row"
            label={t('products.defaultPrice')}
            value={decimalInput(price)}
            onChangeText={(v) => setPrice(sanitizeDecimal(v))}
            placeholder="0,00"
            keyboardType="decimal-pad"
          />
          <ListRow title={t('common.currency')} value={currencyLabel} chevron onPress={() => setActivePicker('currency')} />
          <ListRow title={t('products.vatRate')} value={vatLabel} chevron onPress={() => setActivePicker('vatRate')} />
          <ListRow title={t('products.unitOfMeasure')} value={uomLabel} chevron onPress={() => setActivePicker('unitOfMeasure')} />
        </Section>

        <Section title={t('products.usage')}>
          <ListRow title={t('products.category')} value={categoryLabel} chevron onPress={() => setActivePicker('category')} />
          <ListRow title={t('products.usage')} value={usageLabel} chevron onPress={() => setActivePicker('usage')} />
          <ListRow
            title={t('products.ncCode')}
            value={ncCode ? (ncCodeLabel || ncCode) : t('products.ncCodeNone')}
            chevron={!ncCode}
            trailing={
              ncCode ? (
                <IconButton
                  icon="close-circle"
                  size={36}
                  accessibilityLabel={t('products.ncCodeNone')}
                  onPress={() => { setNcCode(null); setNcCodeLabel(null); }}
                />
              ) : undefined
            }
            onPress={() => { setNcSearchTerm(''); setActivePicker('ncCode'); }}
          />
          <ListRow
            title={t('products.cpvCode')}
            value={cpvCode ? (cpvCodeLabel || cpvCode) : t('products.cpvCodeNone')}
            chevron={!cpvCode}
            trailing={
              cpvCode ? (
                <IconButton
                  icon="close-circle"
                  size={36}
                  accessibilityLabel={t('products.cpvCodeNone')}
                  onPress={() => { setCpvCode(null); setCpvCodeLabel(null); }}
                />
              ) : undefined
            }
            onPress={() => { setCpvSearchTerm(''); setActivePicker('cpvCode'); }}
          />
        </Section>

        <Section title={t('products.description')}>
          <TextField
            variant="row"
            label={t('products.description')}
            value={description}
            onChangeText={setDescription}
            placeholder={t('products.descriptionPlaceholder')}
            multiline
          />
        </Section>
      </FormScreen>

      <PickerSheet
        visible={activePicker === 'currency'}
        title={t('common.currency')}
        options={(defaults?.currencies ?? ['RON', 'EUR', 'USD']).map((c: string) => ({ value: c, label: c }))}
        selected={currency}
        onClose={() => setActivePicker(null)}
        onSelect={(c) => { setCurrency(c); setActivePicker(null); }}
      />

      <PickerSheet
        visible={activePicker === 'unitOfMeasure'}
        title={t('products.unitOfMeasure')}
        options={(defaults?.unitsOfMeasure ?? []).map((u: any) => ({ value: u.value, label: u.label ?? u.value, subtitle: u.value }))}
        selected={unitOfMeasure}
        searchable
        onClose={() => setActivePicker(null)}
        onSelect={(v) => { setUnitOfMeasure(v); setActivePicker(null); }}
      />

      <PickerSheet
        visible={activePicker === 'usage'}
        title={t('products.usage')}
        options={USAGE_OPTIONS.map((u) => ({ value: u.value, label: t(u.labelKey) }))}
        selected={usage}
        onClose={() => setActivePicker(null)}
        onSelect={(v) => { setUsage(v); setActivePicker(null); }}
      />

      <PickerSheet
        visible={activePicker === 'category'}
        title={t('products.category')}
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
        selected={categoryId}
        clearLabel={t('products.noCategory')}
        onClear={() => { setCategoryId(null); setActivePicker(null); }}
        onClose={() => setActivePicker(null)}
        onSelect={(v) => { setCategoryId(v); setActivePicker(null); }}
        extra={
          <View style={styles.addCategory}>
            <Section>
              <ListRow
                title={t('productCategories.add')}
                leading={<Icon name="add" size={iconSizes.lg} color={colors.primaryText} />}
                onPress={openNewCategory}
              />
            </Section>
          </View>
        }
      />

      <PickerSheet
        visible={activePicker === 'vatRate'}
        title={t('products.vatRate')}
        options={(defaults?.vatRates ?? []).map((v: any) => ({
          value: v.rate,
          label: v.label,
          subtitle: v.categoryCode ? `${t('products.vatCategory')}: ${v.categoryCode}` : undefined,
        }))}
        selected={vatRate}
        onClose={() => setActivePicker(null)}
        onSelect={(v) => { setVatRate(v); setActivePicker(null); }}
      />

      {/* NC code search */}
      <FormModal visible={activePicker === 'ncCode'} title={t('products.ncCode')} onClose={() => setActivePicker(null)} closeLabel={t('common.close')} bare>
        <SearchInput value={ncSearchTerm} onChangeText={setNcSearchTerm} placeholder={t('products.ncCodePlaceholder')} />
        <CodeResults
          loading={ncSearchLoading}
          term={ncSearchTerm}
          results={ncSearchResults.map((nc) => ({ code: nc.cod, name: nc.denumire }))}
          selected={ncCode}
          onSelect={(c, label) => { setNcCode(c); setNcCodeLabel(label); setActivePicker(null); }}
        />
      </FormModal>

      {/* CPV code search */}
      <FormModal visible={activePicker === 'cpvCode'} title={t('products.cpvCode')} onClose={() => setActivePicker(null)} closeLabel={t('common.close')} bare>
        <SearchInput value={cpvSearchTerm} onChangeText={setCpvSearchTerm} placeholder={t('products.cpvCodePlaceholder')} />
        <CodeResults
          loading={cpvSearchLoading}
          term={cpvSearchTerm}
          results={cpvSearchResults.map((cpv) => ({ code: cpv.cod, name: cpv.denumire }))}
          selected={cpvCode}
          onSelect={(c, label) => { setCpvCode(c); setCpvCodeLabel(label); setActivePicker(null); }}
        />
      </FormModal>

      {/* Quick-create category, opened from inside the category picker */}
      <FormModal
        visible={newCategoryModalOpen}
        title={t('productCategories.add')}
        onClose={() => setNewCategoryModalOpen(false)}
        footer={
          <Button
            title={t('common.save')}
            onPress={() => createCategoryMutation.mutate()}
            disabled={!newCategoryName.trim()}
            loading={createCategoryMutation.isPending}
          />
        }
      >
        <Section>
          <TextField
            variant="row"
            label={t('productCategories.name')}
            value={newCategoryName}
            onChangeText={setNewCategoryName}
            placeholder={t('productCategories.namePlaceholder')}
            autoFocus
          />
        </Section>
        <Section title={t('productCategories.color')}>
          <View style={styles.paletteRow}>
            {CATEGORY_PALETTE.map((hex) => {
              const selected = newCategoryColor === hex;
              return (
                <Pressable
                  key={hex}
                  onPress={() => setNewCategoryColor(selected ? null : hex)}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={hex}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.swatch,
                    { backgroundColor: hex, borderColor: colors.text },
                    selected && styles.swatchSelected,
                    pressed && styles.swatchPressed,
                  ]}
                >
                  {selected ? <Icon name="checkmark" size={iconSizes.md} color={colors.onPrimary} /> : null}
                </Pressable>
              );
            })}
          </View>
        </Section>
      </FormModal>
    </>
  );
}

/** Results of an NC or CPV search as grouped rows. */
function CodeResults({ loading, term, results, selected, onSelect }: {
  loading: boolean;
  term: string;
  results: { code: string; name: string }[];
  selected: string | null;
  onSelect: (code: string, label: string) => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (loading) return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  if (term.length >= 2 && results.length === 0) {
    return (
      <ThemedText variant="secondary" style={styles.empty}>
        {t('common.noResults')}
      </ThemedText>
    );
  }
  if (results.length === 0) return null;

  return (
    <View style={styles.results}>
      <Section>
        {results.map((r) => (
          <ListRow
            key={r.code}
            title={r.code}
            subtitle={r.name}
            trailing={r.code === selected ? <Icon name="checkmark" size={iconSizes.lg} color={colors.primary} /> : null}
            onPress={() => onSelect(r.code, `${r.code} - ${r.name}`)}
          />
        ))}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  cancel: { flex: 1 },
  submit: { flex: 2 },
  addCategory: { marginTop: spacing.mdl },
  loading: { marginTop: spacing.lg },
  empty: { textAlign: 'center', marginTop: spacing.lg },
  results: { paddingHorizontal: spacing.md },
  paletteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.smd, padding: spacing.md },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  swatchSelected: { borderWidth: 2 },
  swatchPressed: { opacity: 0.7 },
});
