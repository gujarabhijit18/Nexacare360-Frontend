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
      className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
    >
      {(Object.keys(labels) as PortalLanguage[]).map((lang) => (
        <option key={lang} value={lang}>{labels[lang]}</option>
      ))}
    </select>
  );
}
