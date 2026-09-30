import type { PortalLanguage } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const labels: Record<PortalLanguage, string> = { en: 'EN', hi: 'हि', mr: 'म' };

export function LanguageSwitcher() {
  const { language, setLanguage } = usePatientPortal();
  return (
    <select
      value={language}
      onChange={(e) => setLanguage(e.target.value as PortalLanguage)}
      aria-label="Language"
      className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
    >
      {(Object.keys(labels) as PortalLanguage[]).map((lang) => (
        <option key={lang} value={lang}>{labels[lang]}</option>
      ))}
    </select>
  );
}
