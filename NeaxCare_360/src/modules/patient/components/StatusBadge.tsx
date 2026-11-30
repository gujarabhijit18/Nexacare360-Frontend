import type { AppointmentStatus, LabReportStatus } from '../types';

const statusConfigs: Record<
  string,
  { bg: string; text: string; border: string; dot: string; pulse?: boolean }
> = {
  Upcoming: {
    bg: 'bg-blue-50/90',
    text: 'text-blue-700',
    border: 'border-blue-200/80',
    dot: 'bg-blue-500',
    pulse: true,
  },
  Today: {
    bg: 'bg-indigo-50/90',
    text: 'text-indigo-700',
    border: 'border-indigo-200/80',
    dot: 'bg-indigo-600',
    pulse: true,
  },
  Completed: {
    bg: 'bg-emerald-50/90',
    text: 'text-emerald-700',
    border: 'border-emerald-200/80',
    dot: 'bg-emerald-500',
  },
  Active: {
    bg: 'bg-emerald-50/90',
    text: 'text-emerald-700',
    border: 'border-emerald-200/80',
    dot: 'bg-emerald-500',
    pulse: true,
  },
  Paid: {
    bg: 'bg-emerald-50/90',
    text: 'text-emerald-700',
    border: 'border-emerald-200/80',
    dot: 'bg-emerald-500',
  },
  Discharged: {
    bg: 'bg-teal-50/90',
    text: 'text-teal-700',
    border: 'border-teal-200/80',
    dot: 'bg-teal-500',
  },
  Cancelled: {
    bg: 'bg-rose-50/90',
    text: 'text-rose-700',
    border: 'border-rose-200/80',
    dot: 'bg-rose-500',
  },
  Inactive: {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
  },
  Pending: {
    bg: 'bg-amber-50/90',
    text: 'text-amber-700',
    border: 'border-amber-200/80',
    dot: 'bg-amber-500',
    pulse: true,
  },
  'Partially Paid': {
    bg: 'bg-amber-50/90',
    text: 'text-amber-700',
    border: 'border-amber-200/80',
    dot: 'bg-amber-500',
  },
  'Under Treatment': {
    bg: 'bg-indigo-50/90',
    text: 'text-indigo-700',
    border: 'border-indigo-200/80',
    dot: 'bg-indigo-500',
    pulse: true,
  },
};

export function StatusBadge({ status }: { status: AppointmentStatus | LabReportStatus | string }) {
  const normalizedKey =
    Object.keys(statusConfigs).find(
      (k) => k.toLowerCase() === String(status || '').trim().toLowerCase()
    ) || status;

  const config =
    statusConfigs[normalizedKey] ?? {
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      border: 'border-slate-200',
      dot: 'bg-slate-400',
    };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shadow-xs ${config.bg} ${config.text} ${config.border} select-none transition-colors`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {config.pulse && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${config.dot}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${config.dot}`} />
      </span>
      <span>{status}</span>
    </span>
  );
}
