import React from 'react';
import { useTranslation } from 'react-i18next';
import { RecentList } from '../RecentList';
import type { DashboardRecentInvoice } from '../../../types';

interface Props {
  recentActivity: DashboardRecentInvoice[];
  onItemPress?: (id: string) => void;
  onViewAll?: () => void;
}

export function ActivityWidget({ recentActivity, onItemPress, onViewAll }: Props) {
  const { t } = useTranslation();
  return (
    <RecentList
      title={t('dashboard.widgets.activity-card.name')}
      items={recentActivity}
      onItemPress={onItemPress}
      onViewAll={onViewAll}
    />
  );
}
