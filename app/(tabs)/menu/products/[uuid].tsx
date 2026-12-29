import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { productApi } from '../../../../src/api/products';
import { ErrorScreen } from '../../../../src/components/ui/ErrorScreen';
import { KeyValueRow } from '../../../../src/components/ui/KeyValueRow';
import { Section } from '../../../../src/components/ui/Section';
import { SkeletonCard } from '../../../../src/components/ui/Skeleton';
import {
  DetailHeader,
  DetailScreen,
  DetailSkeletonFrame,
  MainActionRow,
  TextBlock,
  type MainAction,
} from '../../../../src/components/shared/DetailBlocks';
import { formatMoney, formatVatRate } from '../../../../src/utils/money';
import { usePermissions } from '../../../../src/hooks/usePermissions';
import { P } from '../../../../src/utils/permissions';

export default function ProductDetailScreen() {
  const { uuid } = useLocalSearchParams<{ uuid: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { can } = usePermissions();

  const { data: product, isLoading, isRefetching, isError, refetch } = useQuery({
    queryKey: ['product', uuid],
    queryFn: () => productApi.detail(uuid!).then((r) => r.data),
    enabled: !!uuid,
  });

  if (isLoading) {
    return (
      <DetailSkeletonFrame>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={5} />
      </DetailSkeletonFrame>
    );
  }

  if (isError || !product) return <ErrorScreen onRetry={refetch} />;

  const mainActions: MainAction[] = can(P.PRODUCT_EDIT)
    ? [{
        title: t('common.edit'),
        icon: 'pencil-outline',
        onPress: () => router.push({ pathname: '/(tabs)/menu/products/new', params: { id: product.id } } as any),
      }]
    : [];

  return (
    <DetailScreen refreshing={isRefetching} onRefresh={refetch}>
      <DetailHeader
        eyebrow={product.code || undefined}
        title={product.name}
        amount={product.defaultPrice}
        currency={product.currency}
        pills={[
          { tone: product.isService ? 'info' : 'neutral', label: product.isService ? t('products.service') : t('products.goods') },
          product.isActive
            ? { tone: 'success', label: t('common.active') }
            : { tone: 'neutral', label: t('common.inactive') },
        ]}
      />

      <MainActionRow actions={mainActions} />

      {product.description ? (
        <Section title={t('products.description')}>
          <TextBlock text={product.description} />
        </Section>
      ) : null}

      <Section title={t('common.details')}>
        {product.code ? <KeyValueRow label={t('products.code')} value={product.code} /> : null}
        <KeyValueRow label={t('products.unitOfMeasure')} value={product.unitOfMeasure} />
        <KeyValueRow label={t('products.defaultPrice')} value={formatMoney(product.defaultPrice, product.currency)} tabular />
        <KeyValueRow label={t('products.vatRate')} value={formatVatRate(product.vatRate, i18n.language)} tabular />
        <KeyValueRow label={t('products.vatCategory')} value={product.vatCategoryCode} />
      </Section>
    </DetailScreen>
  );
}
