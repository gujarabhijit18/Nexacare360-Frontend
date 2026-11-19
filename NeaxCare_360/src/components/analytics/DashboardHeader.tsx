import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';

interface DashboardHeaderProps {
  lastUpdated?: number;
  isRefreshing: boolean;
  onRefresh: () => void;
}

function dateLocale(lng: string) {
  if (lng.startsWith('hi')) return 'hi-IN';
  if (lng.startsWith('mr')) return 'mr-IN';
  return 'en-IN';
}

function formatLastUpdated(timestamp: number | undefined, lng: string, waitingLabel: string) {
  if (!timestamp) return waitingLabel;
  return new Date(timestamp).toLocaleString(dateLocale(lng), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function DashboardHeader({ lastUpdated, isRefreshing, onRefresh }: DashboardHeaderProps) {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <PageHeader
        title={t('analyticsReportsPage.title')}
        subtitle={t('analyticsReportsPage.subtitle')}
      />
      <div className="flex items-center gap-3">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs shadow-sm">
          <p className="font-semibold text-neutral-700 dark:text-neutral-300">{t('analyticsReportsPage.lastUpdated')}</p>
          <p className="text-neutral-500 dark:text-neutral-400">
            {formatLastUpdated(lastUpdated, i18n.language, t('analyticsReportsPage.waitingForData'))}
          </p>
        </div>
        <RefreshButton
          onRefresh={onRefresh}
          loading={isRefreshing}
        />
      </div>
    </div>
  );
}
