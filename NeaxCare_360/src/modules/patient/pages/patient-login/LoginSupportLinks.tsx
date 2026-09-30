import { PATIENT_LOGIN_SUPPORT } from './assets';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


type Tone = 'light' | 'dark';

export function LoginSupportLinks({ tone }: { tone: Tone }) {
  const isLight = tone === 'light';
  const linkClass = isLight
    ? 'min-h-[44px] text-xs font-medium text-white/90 underline-offset-2 hover:text-white hover:underline sm:text-sm'
    : 'min-h-[44px] shrink-0 text-right text-xs font-medium text-[#374151] sm:text-sm';

  return (
    <a href={PATIENT_LOGIN_SUPPORT.emailHref} className={linkClass}>
      <span className="text-[#6B7280]">Need Help? </span>
      <span className={isLight ? 'font-semibold text-white' : 'font-semibold text-[#0F6FD6] hover:text-[#1677E8]'}>
        Contact Support
      </span>
    </a>
  );
}
