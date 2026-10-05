import { patientActionRow, patientPageHeading } from '../styles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function PatientPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 min-w-0">
      <div className="min-w-0">
        <h1 className={patientPageHeading}>{title}</h1>
        {subtitle && (
          <p className="text-neutral-500 text-sm mt-1 break-words [overflow-wrap:anywhere]">{subtitle}</p>
        )}
      </div>
      {action && <div className={patientActionRow}>{action}</div>}
    </div>
  );
}
