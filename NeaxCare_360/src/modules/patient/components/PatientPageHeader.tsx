import { patientActionRow, patientPageHeading } from '../styles';

export function PatientPageHeader({
  title,
  subtitle,
  badge,
  action,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between min-w-0">
      <div className="min-w-0 flex-1">
        {badge && (
          <div className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-100 text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
            {badge}
          </div>
        )}
        <h1 className={patientPageHeading}>{title}</h1>
        {subtitle && (
          <p className="text-slate-500 text-xs sm:text-sm mt-1 font-medium break-words [overflow-wrap:anywhere]">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className={patientActionRow}>{action}</div>}
    </div>
  );
}
