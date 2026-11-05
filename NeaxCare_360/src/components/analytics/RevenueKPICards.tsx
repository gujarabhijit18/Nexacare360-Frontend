import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, IndianRupee, Wallet } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { RevenueAnalytics } from '@/types/analytics';
import { formatCurrencyINR } from '@/utils/analyticsFormat';

interface RevenueKPICardsProps {
  revenue: RevenueAnalytics;
}

export function RevenueKPICards({ revenue }: RevenueKPICardsProps) {
  const { t } = useTranslation();
  const collectionRate = useMemo(() => {
    if (revenue.total_revenue <= 0) return 0;
    return Math.round((revenue.paid_amount / revenue.total_revenue) * 100);
  }, [revenue.paid_amount, revenue.total_revenue]);

  const cards = useMemo(
    () => [
      {
        title: t('analyticsReportsPage.revenue.totalRevenue'),
        value: formatCurrencyINR(revenue.total_revenue, 2),
        subtitle: t('analyticsReportsPage.revenue.grossBilling'),
        Icon: IndianRupee,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: t('analyticsReportsPage.revenue.paidAmount'),
        value: formatCurrencyINR(revenue.paid_amount),
        subtitle: t('analyticsReportsPage.revenue.collectionRate', { rate: collectionRate }),
        Icon: CheckCircle2,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: t('analyticsReportsPage.revenue.pendingAmount'),
        value: formatCurrencyINR(revenue.pending_amount, 2),
        subtitle: t('analyticsReportsPage.revenue.outstandingReceivables'),
        Icon: Wallet,
        iconClassName: 'text-amber-600 dark:text-amber-400',
        iconContainerClassName: 'bg-amber-50 dark:bg-amber-900/30',
        showAlertDot: revenue.pending_amount > 0,
      },
    ],
    [collectionRate, revenue, t]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-neutral-50 dark:from-neutral-900 via-emerald-50/20 to-white dark:to-neutral-900 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-600 text-white shadow-xs">
            <IndianRupee size={18} className="stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                {t('analyticsReportsPage.revenue.summaryTitle')}
              </h3>
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                {t('analyticsReportsPage.common.summary')}
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('analyticsReportsPage.revenue.summaryDescription')}</p>
          </div>
        </div>
        {revenue.pending_amount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 px-2.5 py-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
            <AlertCircle className="h-3 w-3" />
            {t('analyticsReportsPage.revenue.pendingFollowUp')}
          </div>
        )}
      </div>
      {/* Horizontal Divider / Separator Line */}
      <div className="relative pt-1 pb-1">
        <hr className="border-t-2 border-neutral-200/90 dark:border-neutral-800" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
