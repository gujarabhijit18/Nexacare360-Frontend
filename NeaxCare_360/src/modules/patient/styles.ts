import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

/** Shared premium modern light-theme class tokens for the patient portal */
export const patientShell = 'min-h-screen bg-slate-50/90 text-slate-900 selection:bg-indigo-100 selection:text-indigo-900';

export const patientCard = 
  'rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] backdrop-blur-sm min-w-0 transition-all duration-200';

export const patientCardHover =
  'rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] hover:border-indigo-200/80 transition-all duration-200 min-w-0';

export const patientCardInteractive =
  'rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_rgba(79,70,229,0.1)] hover:border-indigo-300 hover:-translate-y-0.5 transition-all duration-200 min-w-0 cursor-pointer';

export const patientGlassCard =
  'rounded-2xl border border-white/60 bg-white/80 shadow-[0_4px_20px_rgba(15,23,42,0.05)] backdrop-blur-md min-w-0';

export const patientInput =
  'flex h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-150';

export const patientSelect =
  'w-full min-w-0 max-w-full sm:max-w-xs rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-150';

export const patientMuted = 'text-slate-500';
export const patientTitle = 'text-slate-900 font-semibold';
export const patientSectionTitle = 'text-sm font-bold text-slate-900 tracking-tight';

/** Horizontal scroll container for wide tables — never scrolls the whole page */
export const patientTableWrap = 'w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-xl border border-slate-100';

export const patientDialogContent =
  'w-[min(34rem,calc(100vw-2rem))] max-h-[min(90dvh,calc(100vh-1.5rem))] overflow-y-auto rounded-3xl p-6 shadow-2xl border border-slate-100 bg-white';

export const patientPageHeading =
  'text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight break-words [overflow-wrap:anywhere]';

export const patientBreakWords = 'break-words [overflow-wrap:anywhere]';
export const patientSectionHeader = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-w-0';
export const patientActionRow = 'flex flex-wrap items-center gap-2.5 w-full sm:w-auto min-w-0 [&_button]:max-w-full';

export const patientStatCard =
  'rounded-2xl border border-slate-200/70 bg-gradient-to-br from-white to-slate-50/50 p-4 sm:p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:shadow-md transition-shadow min-w-0';
