import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  ScrollView,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { useTheme } from '../../../src/hooks/useTheme';
import { spacing, borderRadius, shadows, type ThemeColors } from '../../../src/theme';
import { useDebouncedValue } from '../../../src/hooks/useDebouncedValue';
import { useIsTablet } from '../../../src/hooks/useIsTablet';
import { triggerHaptic } from '../../../src/hooks/useHaptic';
import { confirm, showToast } from '../../../src/utils/feedback';
import { formatMoney } from '../../../src/utils/money';
import { tabEvents } from '../../../src/utils/tabEvents';

import { invoiceDefaultsApi } from '../../../src/api/invoiceDefaults';
import { bankAccountApi } from '../../../src/api/bankAccounts';
import { productCategoryApi } from '../../../src/api/productCategories';
import { useOfflineProducts } from '../../../src/hooks/useOfflineProducts';
import { documentSeriesApi } from '../../../src/api/documentSeries';
import { useCompanyStore } from '../../../src/stores/companyStore';
import { useCartStore } from '../../../src/stores/cartStore';
import { CompanyPicker } from '../../../src/components/menu/CompanyPicker';
import { Button } from '../../../src/components/ui/Button';
import { Chip } from '../../../src/components/ui/Chip';
import { EmptyState } from '../../../src/components/ui/EmptyState';
import { Icon } from '../../../src/components/ui/Icon';
import { IconButton } from '../../../src/components/ui/IconButton';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { SearchInput } from '../../../src/components/ui/SearchInput';
import { ThemedText } from '../../../src/components/ui/ThemedText';
import { CartSheet } from '../../../src/components/pos/CartSheet';
import { CartPanel } from '../../../src/components/pos/CartPanel';
import { DiscountSheet } from '../../../src/components/pos/DiscountSheet';
import { BulkDiscountSheet } from '../../../src/components/pos/BulkDiscountSheet';
import { EditPriceSheet } from '../../../src/components/pos/EditPriceSheet';
import { BarcodeScannerSheet } from '../../../src/components/pos/BarcodeScannerSheet';
import { QuickAddSheet } from '../../../src/components/pos/QuickAddSheet';
import { CheckoutSheet, type SaleOutcome } from '../../../src/components/pos/CheckoutSheet';
import { SaleCompleteSheet } from '../../../src/components/pos/SaleCompleteSheet';
import { PendingSalesSheet } from '../../../src/components/pos/PendingSalesSheet';
import { usePendingSalesStore } from '../../../src/stores/pendingSalesStore';
import {
  applyBulkDiscount,
  clearAllDiscounts,
  computeTotals,
  lineFromProduct,
  recomputeSgrLine,
  rescaleDiscount,
  type CartLine,
} from '../../../src/components/pos/types';
import type { Product } from '../../../src/types';

const PAGE_SIZE = 50;

export default function PosScreen() {
  const { colors } = useTheme();
  const isTablet = useIsTablet();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const selectedCompanyId = useCompanyStore((s) => s.selectedCompanyId);

  // Cart store (per-company persistence)
  const cartLoaded = useCartStore((s) => s.loaded);
  const loadCart = useCartStore((s) => s.load);
  const cartByCompany = useCartStore((s) => s.cartByCompany);
  const updateCartStore = useCartStore((s) => s.updateCart);
  const clearCartStore = useCartStore((s) => s.clear);

  const cart = useMemo<CartLine[]>(() => {
    if (!selectedCompanyId) return [];
    return cartByCompany[selectedCompanyId] ?? [];
  }, [cartByCompany, selectedCompanyId]);

  useEffect(() => {
    if (!cartLoaded) void loadCart();
  }, [cartLoaded, loadCart]);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const [showCart, setShowCart] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [discountLine, setDiscountLine] = useState<CartLine | null>(null);
  const [editPriceLine, setEditPriceLine] = useState<CartLine | null>(null);
  const [showBulkDiscount, setShowBulkDiscount] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showPending, setShowPending] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<
    | { kind: 'issued'; id: string; number: string; total: number }
    | { kind: 'queued'; id: string; total: number }
    | null
  >(null);

  const pendingCount = usePendingSalesStore(
    (s) => (selectedCompanyId ? s.sales.filter((sale) => sale.companyId === selectedCompanyId).length : 0),
  );

  const totals = useMemo(() => computeTotals(cart), [cart]);

  const {
    data: productsData,
    isLoading: productsLoading,
    isOfflineCache,
  } = useOfflineProducts({
    companyId: selectedCompanyId,
    search: debouncedSearch,
    pageSize: PAGE_SIZE,
  });

  const allProducts = productsData?.data ?? [];
  const products = useMemo(() => {
    if (!selectedCategoryId) return allProducts;
    return allProducts.filter((p) => p.category?.id === selectedCategoryId);
  }, [allProducts, selectedCategoryId]);

  const { data: defaults } = useQuery({
    queryKey: ['invoice-defaults', selectedCompanyId],
    queryFn: () => invoiceDefaultsApi.get().then((r) => r.data),
    enabled: !!selectedCompanyId,
    staleTime: 5 * 60 * 1000,
  });

  const { data: seriesData } = useQuery({
    queryKey: ['document-series', selectedCompanyId],
    queryFn: () => documentSeriesApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
  });

  // Fetch the company's cash bank account so each POS receipt can be stamped
  // with the till name + IBAN/serial — keeps the cash-register ledger and the
  // receipt's payment-info section linked.
  const { data: bankAccountsData } = useQuery({
    queryKey: ['bank-accounts', selectedCompanyId],
    queryFn: () => bankAccountApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
    staleTime: 5 * 60 * 1000,
  });

  const cashAccount = useMemo(
    () => bankAccountsData?.find((a) => a.type === 'cash') ?? null,
    [bankAccountsData],
  );

  const { data: categoriesData } = useQuery({
    queryKey: ['product-categories', selectedCompanyId],
    queryFn: () => productCategoryApi.list().then((r) => r.data.data),
    enabled: !!selectedCompanyId,
    staleTime: 5 * 60 * 1000,
  });
  const categories = categoriesData ?? [];

  const receiptSeries = useMemo(() => {
    if (!seriesData) return [];
    return seriesData
      .filter((s) => s.active && s.type === 'receipt')
      .sort((a, b) => {
        const order = (src: string) => (src === 'efactura' ? 0 : src === 'default' ? 1 : 2);
        return order(a.source) - order(b.source);
      });
  }, [seriesData]);

  const currency = defaults?.defaultCurrency ?? 'RON';

  useEffect(() => {
    return tabEvents.on('pos', () => {
      setSearch('');
    });
  }, []);

  const sgrLabel = t('pos.sgrDeposit');

  const addToCart = useCallback(
    (product: Product) => {
      if (!selectedCompanyId) return;
      triggerHaptic('selection');
      updateCartStore(selectedCompanyId, (prev) => {
        const existing = prev.find((l) => l.productId === product.id);
        const next = existing
          ? prev.map((l) => (l.key === existing.key ? { ...l, quantity: l.quantity + 1 } : l))
          : [...prev, lineFromProduct(product)];
        return recomputeSgrLine(next, sgrLabel);
      });
    },
    [selectedCompanyId, updateCartStore, sgrLabel],
  );

  const updateLine = useCallback(
    (key: string, patch: Partial<CartLine>) => {
      if (!selectedCompanyId) return;
      updateCartStore(selectedCompanyId, (prev) =>
        recomputeSgrLine(
          prev.map((l) => (l.key === key ? { ...l, ...patch } : l)),
          sgrLabel,
        ),
      );
    },
    [selectedCompanyId, updateCartStore, sgrLabel],
  );

  const removeLine = useCallback(
    (key: string) => {
      if (!selectedCompanyId) return;
      updateCartStore(selectedCompanyId, (prev) =>
        recomputeSgrLine(prev.filter((l) => l.key !== key), sgrLabel),
      );
    },
    [selectedCompanyId, updateCartStore, sgrLabel],
  );

  const addQuickItem = useCallback(
    (line: Omit<CartLine, 'key'>) => {
      if (!selectedCompanyId) return;
      updateCartStore(selectedCompanyId, (prev) =>
        recomputeSgrLine(
          [...prev, { ...line, key: `q-${Date.now()}-${Math.random()}` }],
          sgrLabel,
        ),
      );
      triggerHaptic('success');
    },
    [selectedCompanyId, updateCartStore, sgrLabel],
  );

  const clearCart = useCallback(async () => {
    if (!selectedCompanyId) return;
    const ok = await confirm({
      title: t('pos.cartClear'),
      message: t('pos.cartClearConfirm'),
      confirmLabel: t('pos.cartClear'),
      destructive: true,
    });
    if (ok) clearCartStore(selectedCompanyId);
  }, [selectedCompanyId, clearCartStore, t]);

  const handleCharge = useCallback(() => {
    if (cart.length === 0) return;
    if (receiptSeries.length === 0) {
      showToast.warning(t('pos.noSeries'), t('pos.configureSeries'));
      return;
    }
    triggerHaptic('medium');
    setShowCart(false);
    setShowCheckout(true);
  }, [cart.length, receiptSeries.length, t]);

  const handleSaleComplete = useCallback(
    (outcome: SaleOutcome) => {
      setShowCheckout(false);
      if (selectedCompanyId) clearCartStore(selectedCompanyId);
      setCompletedReceipt(outcome);
      triggerHaptic('success');
      if (outcome.kind === 'queued') {
        showToast.success(t('pos.pending.saveQueuedSuccess'));
      }
    },
    [selectedCompanyId, clearCartStore, t],
  );

  const cartCountLabel = totals.itemCount === 1
    ? t('pos.cartItem', { count: 1 })
    : t('pos.cartItem_other', { count: totals.itemCount });

  const handleBarcodeScanned = useCallback(
    (data: string) => {
      setShowScanner(false);
      const code = data.trim();
      // Match against cached product codes (case-insensitive). For longer
      // catalogs that aren't paged in, falling back to a server search by
      // code is a Phase 2 follow-up — for the MVP, the local-cache hit
      // covers the typical "scan something I sell often" path.
      const product = allProducts.find(
        (p) => p.code && p.code.toLowerCase() === code.toLowerCase(),
      );
      if (product) {
        addToCart(product);
        return;
      }
      // No match — surface the scanned code so the cashier can decide what to do.
      // Pre-fill search so search-side product lookup runs against the API.
      setSearch(code);
      showToast.warning(t('pos.scanner.noMatch'), code);
    },
    [allProducts, addToCart, t],
  );

  const numColumns = isTablet ? 3 : 2;

  const renderProduct = useCallback(
    ({ item }: { item: Product }) => {
      const inCart = cart.find((l) => l.productId === item.id);
      return (
        <ProductCard
          product={item}
          inCartCount={inCart?.quantity ?? 0}
          onPress={() => addToCart(item)}
          colors={colors}
          currency={currency}
          large={isTablet}
        />
      );
    },
    [cart, addToCart, colors, currency, isTablet],
  );

  const showCartBar = !isTablet && totals.itemCount > 0;
  const listBottomPadding = showCartBar ? 96 : spacing.lg;

  // Header (shared phone+tablet)
  const header = (
    <View>
      <ScreenHeader
        title={t('pos.title')}
        subtitle={totals.itemCount > 0 ? `${cartCountLabel} · ${formatMoney(totals.total, currency)}` : undefined}
        actions={
          <>
            {pendingCount > 0 && (
              <Chip
                selected
                icon="cloud-upload-outline"
                label={t('pos.pending.countLabel', { count: pendingCount })}
                accessibilityLabel={t('pos.pending.title')}
                onPress={() => setShowPending(true)}
              />
            )}
            <IconButton
              icon="flash-outline"
              variant="filled"
              color={colors.primaryText}
              onPress={() => setShowQuickAdd(true)}
              accessibilityLabel={t('pos.quickAdd')}
            />
            {!isTablet && cart.length > 0 && (
              <IconButton
                icon="trash-outline"
                variant="filled"
                color={colors.error}
                onPress={clearCart}
                accessibilityLabel={t('pos.cartClear')}
              />
            )}
          </>
        }
      />
      <View style={styles.headerCompanyRow}>
        <CompanyPicker />
      </View>
    </View>
  );

  // Search row (shared)
  const searchRow = (
    <View style={styles.searchRow}>
      <View style={styles.searchInput}>
        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('pos.searchProducts')}
        />
      </View>
      <IconButton
        icon="barcode-outline"
        variant="filled"
        color={colors.primaryText}
        onPress={() => setShowScanner(true)}
        accessibilityLabel={t('pos.scanner.title')}
      />
    </View>
  );

  const categoryStrip = categories.length > 0 ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipStripContent}
      style={styles.chipStrip}
      keyboardShouldPersistTaps="handled"
    >
      <Chip
        label={t('pos.allCategories')}
        selected={selectedCategoryId === null}
        onPress={() => setSelectedCategoryId(null)}
      />
      {categories.map((cat) => (
        <Chip
          key={cat.id}
          label={cat.name}
          selected={selectedCategoryId === cat.id}
          dotColor={isValidHex(cat.color) ? cat.color : undefined}
          onPress={() => setSelectedCategoryId(cat.id)}
        />
      ))}
    </ScrollView>
  ) : null;

  // Product grid (shared)
  const productGrid = (
    <View style={styles.flex}>
      {productsLoading && products.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : products.length === 0 ? (
        <EmptyState
          icon="cube-outline"
          title={t('pos.noProducts')}
          description={t('pos.noProductsHint')}
          action={
            <Button
              title={t('pos.addProduct')}
              icon="add"
              onPress={() => router.push('/(tabs)/menu/products/new')}
            />
          }
        />
      ) : (
        <FlashList
          key={`grid-${numColumns}`}
          data={products}
          keyExtractor={(item) => item.id}
          renderItem={renderProduct}
          numColumns={numColumns}
          contentContainerStyle={{
            paddingHorizontal: spacing.sm,
            paddingTop: spacing.sm,
            paddingBottom: listBottomPadding,
          }}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      {isTablet ? (
        // Tablet: side-by-side product grid + always-visible cart panel
        <View style={styles.tabletRoot}>
          <View style={styles.tabletLeft}>
            {header}
            {searchRow}
            {categoryStrip}
            {productGrid}
          </View>
          <View style={styles.tabletRight}>
            <CartPanel
              cart={cart}
              totals={totals}
              currency={currency}
              onUpdate={updateLine}
              onRemove={removeLine}
              onCharge={handleCharge}
              onClear={clearCart}
              onAddQuick={() => setShowQuickAdd(true)}
              onEditDiscount={(line) => setDiscountLine(line)}
              onEditPrice={(line) => setEditPriceLine(line)}
              onBulkDiscount={() => setShowBulkDiscount(true)}
            />
          </View>
        </View>
      ) : (
        // Phone: stacked layout + cart bar + bottom-sheet cart
        <>
          {header}
          {searchRow}
          {categoryStrip}
          {productGrid}
          {showCartBar && (
            <View style={styles.cartBar} pointerEvents="box-none">
              <Button
                title={`${cartCountLabel} · ${formatMoney(totals.total, currency)}`}
                icon="cart-outline"
                onPress={() => setShowCart(true)}
                fullWidth
                style={shadows.raised}
              />
            </View>
          )}
          <CartSheet
            visible={showCart}
            onClose={() => setShowCart(false)}
            cart={cart}
            totals={totals}
            currency={currency}
            onUpdate={updateLine}
            onRemove={removeLine}
            onCharge={handleCharge}
            onClear={clearCart}
            onAddQuick={() => {
              setShowCart(false);
              setShowQuickAdd(true);
            }}
            onEditDiscount={(line) => {
              setShowCart(false);
              setDiscountLine(line);
            }}
            onEditPrice={(line) => {
              setShowCart(false);
              setEditPriceLine(line);
            }}
            onBulkDiscount={() => {
              setShowCart(false);
              setShowBulkDiscount(true);
            }}
          />
        </>
      )}

      {/* Shared modals */}
      <QuickAddSheet
        visible={showQuickAdd}
        onClose={() => setShowQuickAdd(false)}
        defaultCurrency={currency}
        defaultUnit={defaults?.defaultUnitOfMeasure ?? 'buc'}
        vatRates={defaults?.vatRates ?? []}
        onAdd={(line) => {
          addQuickItem(line);
          setShowQuickAdd(false);
        }}
      />

      <CheckoutSheet
        visible={showCheckout}
        onClose={() => setShowCheckout(false)}
        cart={cart}
        totals={totals}
        currency={currency}
        companyId={selectedCompanyId ?? undefined}
        documentSeriesId={receiptSeries[0]?.id}
        cashRegisterName={cashAccount?.bankName ?? undefined}
        fiscalNumber={cashAccount?.iban ?? undefined}
        onComplete={handleSaleComplete}
      />

      <SaleCompleteSheet
        outcome={completedReceipt}
        currency={currency}
        onClose={() => setCompletedReceipt(null)}
        onView={(id) => {
          setCompletedReceipt(null);
          router.push(`/(tabs)/receipts/${id}`);
        }}
      />

      <PendingSalesSheet
        visible={showPending}
        onClose={() => setShowPending(false)}
        companyId={selectedCompanyId ?? undefined}
      />

      <BarcodeScannerSheet
        visible={showScanner}
        onClose={() => setShowScanner(false)}
        onScanned={handleBarcodeScanned}
      />

      <DiscountSheet
        visible={!!discountLine}
        line={discountLine}
        currency={currency}
        onClose={() => setDiscountLine(null)}
        onApply={(key, result) => {
          updateLine(key, { discount: result.discount, discountPercent: result.discountPercent });
          setDiscountLine(null);
        }}
      />

      <BulkDiscountSheet
        visible={showBulkDiscount}
        totalGross={totals.total + totals.discountTotal}
        hasExistingDiscount={totals.discountTotal > 0}
        currency={currency}
        onClose={() => setShowBulkDiscount(false)}
        onApply={(result) => {
          if (!selectedCompanyId) return;
          updateCartStore(selectedCompanyId, (prev) => applyBulkDiscount(prev, result.kind, result.value));
          setShowBulkDiscount(false);
        }}
        onClear={() => {
          if (!selectedCompanyId) return;
          updateCartStore(selectedCompanyId, (prev) => clearAllDiscounts(prev));
          setShowBulkDiscount(false);
        }}
      />

      <EditPriceSheet
        visible={!!editPriceLine}
        line={editPriceLine}
        currency={currency}
        onClose={() => setEditPriceLine(null)}
        onApply={(key, newUnitPrice) => {
          if (!selectedCompanyId) return;
          updateCartStore(selectedCompanyId, (prev) =>
            prev.map((l) => {
              if (l.key !== key) return l;
              const next: CartLine = { ...l, unitPrice: newUnitPrice };
              return rescaleDiscount(next);
            }),
          );
          setEditPriceLine(null);
        }}
      />
    </View>
  );
}

interface ProductCardProps {
  product: Product;
  inCartCount: number;
  onPress: () => void;
  colors: ThemeColors;
  currency: string;
  large?: boolean;
}

function ProductCard({ product, inCartCount, onPress, colors, currency, large }: ProductCardProps) {
  const styles = useMemo(() => createCardStyles(colors, !!large), [colors, large]);
  const initial = (product.name || '?').trim().charAt(0).toUpperCase();
  const swatchColor = isValidHex(product.color)
    ? product.color!
    : isValidHex(product.category?.color)
      ? product.category!.color!
      : swatchFor(product.id, colors);
  const price = parseFloat(product.defaultPrice) || 0;
  return (
    <View style={styles.cardWrap}>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={product.name}
      >
        <View style={[styles.thumb, { backgroundColor: swatchColor + '22' }]}>
          {product.isService ? (
            <Icon name="construct" size={large ? 26 : 20} color={swatchColor} />
          ) : (
            <ThemedText variant={large ? 'title' : 'rowTitle'} style={{ color: swatchColor }}>{initial}</ThemedText>
          )}
        </View>
        <ThemedText variant="rowTitle" numberOfLines={2}>
          {product.name}
        </ThemedText>
        {product.code && (
          <ThemedText variant="footnote" color="tertiary" numberOfLines={1}>
            {product.code}
          </ThemedText>
        )}
        <ThemedText variant="rowTitle" color="primary" tabular style={styles.price}>
          {formatMoney(price, currency)}
        </ThemedText>
        {inCartCount > 0 && (
          <View style={styles.cartBadge}>
            <ThemedText variant="footnote" tabular style={{ color: colors.onPrimary }}>{inCartCount}</ThemedText>
          </View>
        )}
      </Pressable>
    </View>
  );
}

function swatchFor(id: string, colors: ThemeColors): string {
  const palette = [
    colors.primary,
    colors.info,
    colors.success,
    colors.warning,
    colors.error,
    colors.primaryLight,
    colors.infoLight,
    colors.successLight,
  ];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return palette[Math.abs(h) % palette.length];
}

function isValidHex(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.groupedBackground,
    },
    flex: { flex: 1 },
    tabletRoot: {
      flex: 1,
      flexDirection: 'row',
    },
    tabletLeft: {
      flex: 1.7,
    },
    tabletRight: {
      flex: 1,
      maxWidth: 420,
      paddingTop: spacing.md,
      paddingRight: spacing.md,
      paddingBottom: spacing.md,
    },
    headerCompanyRow: {
      width: '100%',
      paddingHorizontal: spacing.md,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      // Same right margin as the header actions above.
      paddingRight: spacing.md,
    },
    searchInput: { flex: 1 },
    chipStrip: {
      flexGrow: 0,
      marginBottom: spacing.xs,
    },
    chipStripContent: {
      paddingHorizontal: spacing.md,
      gap: spacing.sm,
      alignItems: 'center',
    },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    cartBar: {
      position: 'absolute',
      left: spacing.md,
      right: spacing.md,
      bottom: spacing.sm,
    },
  });
}

function createCardStyles(colors: ThemeColors, large: boolean) {
  return StyleSheet.create({
    cardWrap: {
      flex: 1,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.xs,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.group,
      padding: large ? spacing.md : spacing.smd,
      minHeight: large ? 168 : 138,
    },
    cardPressed: {
      transform: [{ scale: 0.97 }],
      opacity: 0.85,
    },
    thumb: {
      width: large ? 48 : 36,
      height: large ? 48 : 36,
      borderRadius: large ? 12 : 10,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.xs,
    },
    price: {
      marginTop: 'auto',
      paddingTop: spacing.xs,
    },
    cartBadge: {
      position: 'absolute',
      top: spacing.sm,
      right: spacing.sm,
      minWidth: large ? 24 : 20,
      height: large ? 24 : 20,
      paddingHorizontal: 6,
      borderRadius: 12,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
}
