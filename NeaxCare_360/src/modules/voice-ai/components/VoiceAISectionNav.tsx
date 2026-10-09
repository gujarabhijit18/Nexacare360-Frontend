import { cn } from '@/lib/utils';
import type { VoiceAiSectionId } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const VOICE_AI_SECTIONS: Array<{ id: VoiceAiSectionId; label: string }> = [
  { id: 'voice-configuration', label: 'Voice Configuration' },
  { id: 'faqs', label: 'FAQs' },
  { id: 'policies', label: 'Policies' },
  { id: 'documents', label: 'Documents' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'callback-tickets', label: 'Callback Tickets' },
];

interface VoiceAISectionNavProps {
  activeSection: VoiceAiSectionId;
  onNavigate: (id: VoiceAiSectionId) => void;
}

export function VoiceAISectionNav({ activeSection, onNavigate }: VoiceAISectionNavProps) {
  return (
    <nav
      aria-label="Voice AI sections"
      className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/95 backdrop-blur-sm shadow-sm px-3 py-2.5"
    >
      <div className="flex gap-2 overflow-x-auto scrollbar-thin">
        {VOICE_AI_SECTIONS.map((section) => {
          const isActive = activeSection === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onNavigate(section.id)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'
              )}
              aria-current={isActive ? 'true' : undefined}
            >
              {section.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
