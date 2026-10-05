import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
/** Shared light-theme class tokens for the patient portal */
export const patientShell = 'min-h-screen bg-neutral-100 text-neutral-900';
export const patientCard = 'rounded-2xl border border-neutral-200 bg-white shadow-sm min-w-0';
export const patientCardHover =
  'rounded-2xl border border-neutral-200 bg-white shadow-sm hover:shadow-md transition-shadow min-w-0';
export const patientInput =
  'flex h-11 w-full min-w-0 max-w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300';
export const patientSelect =
  'w-full min-w-0 max-w-full sm:max-w-xs rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300';
export const patientMuted = 'text-neutral-500';
export const patientTitle = 'text-neutral-900';
export const patientSectionTitle = 'text-sm font-bold text-neutral-900';
/** Horizontal scroll container for wide tables — never scrolls the whole page */
export const patientTableWrap = 'w-full min-w-0 overflow-x-auto overscroll-x-contain';
export const patientDialogContent =
  'w-[min(32rem,calc(100vw-2rem))] max-h-[min(90dvh,calc(100vh-1.5rem))] overflow-y-auto';
export const patientPageHeading =
  'text-xl sm:text-2xl md:text-3xl font-bold text-neutral-900 break-words [overflow-wrap:anywhere]';
export const patientBreakWords = 'break-words [overflow-wrap:anywhere]';
export const patientSectionHeader = 'flex flex-wrap items-center justify-between gap-x-3 gap-y-2 min-w-0';
export const patientActionRow = 'flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0 [&_button]:max-w-full';
