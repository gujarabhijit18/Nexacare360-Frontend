import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, IndianRupee, Wallet } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { RevenueAnalytics } from '@/types/analytics';
import { formatCurrencyINR } from '@/utils/analyticsFormat';

interface RevenueKPICardsProps {
  revenue: RevenueAnalytics;
}

export function RevenueKPICards({ revenue }: RevenueKPICardsProps) {
  const collectionRate = useMemo(() => {
    if (revenue.total_revenue <= 0) return 0;
    return Math.round((revenue.paid_amount / revenue.total_revenue) * 100);
  }, [revenue.paid_amount, revenue.total_revenue]);

  const cards = useMemo(
    () => [
      {
        title: 'Total Revenue',
        value: formatCurrencyINR(revenue.total_revenue, 2),
        subtitle: 'Gross billing for selected period',
        Icon: IndianRupee,
        iconClassName: 'text-emerald-600',
        iconContainerClassName: 'bg-emerald-50',
      },
      {
        title: 'Paid Amount',
        value: formatCurrencyINR(revenue.paid_amount),
        subtitle: `${collectionRate}% collection rate`,
        Icon: CheckCircle2,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: 'Pending Amount',
        value: formatCurrencyINR(revenue.pending_amount, 2),
        subtitle: 'Outstanding receivables',
        Icon: Wallet,
        iconClassName: 'text-amber-600',
        iconContainerClassName: 'bg-amber-50',
        showAlertDot: revenue.pending_amount > 0,
      },
    ],
    [collectionRate, revenue]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-neutral-50 via-emerald-50/20 to-white p-3.5 rounded-xl border border-neutral-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-600 text-white shadow-xs">
            <IndianRupee size={18} className="stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-bold text-neutral-900 tracking-tight">
                Revenue Summary
              </h3>
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Summary
              </span>
            </div>
            <p className="text-xs text-neutral-500">Gross billing, collection rate, and outstanding receivables</p>
          </div>
        </div>
        {revenue.pending_amount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
            <AlertCircle className="h-3 w-3" />
            Pending collections need follow-up
          </div>
        )}
      </div>
      {/* Horizontal Divider / Separator Line */}
      <div className="relative pt-1 pb-1">
        <hr className="border-t-2 border-neutral-200/90" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
