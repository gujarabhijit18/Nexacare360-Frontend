import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { VoiceConfiguration } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface VoicePreviewProps {
  config: VoiceConfiguration;
}

export function VoicePreview({ config }: VoicePreviewProps) {
  const [playing, setPlaying] = useState(false);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 24 }, () => 8));

  useEffect(() => {
    if (!playing) {
      setBars(Array.from({ length: 24 }, () => 8 + Math.round(Math.random() * 10)));
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    const interval = window.setInterval(() => {
      setBars(Array.from({ length: 24 }, () => 6 + Math.round(Math.random() * 28)));
    }, 120);

    return () => window.clearInterval(interval);
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    const timeout = window.setTimeout(() => setPlaying(false), 3500);
    return () => window.clearTimeout(timeout);
  }, [playing]);

  return (
    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 md:p-6 shadow-sm h-full flex flex-col">
      <div>
        <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">AI Voice Preview</h3>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              config.aiStatus === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'
            )}
            aria-hidden
          />
          {config.aiStatus === 'Active' ? 'AI Assistant Online' : 'AI Assistant Offline'}
        </p>
      </div>

      <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-3">
          <dt className="text-neutral-500 dark:text-neutral-400 text-xs">Provider</dt>
          <dd className="font-semibold mt-1 text-neutral-900 dark:text-neutral-100">{config.provider}</dd>
        </div>
        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-3">
          <dt className="text-neutral-500 dark:text-neutral-400 text-xs">Voice</dt>
          <dd className="font-semibold mt-1 text-neutral-900 dark:text-neutral-100">{config.voiceProfile}</dd>
        </div>
        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-3">
          <dt className="text-neutral-500 dark:text-neutral-400 text-xs">Language</dt>
          <dd className="font-semibold mt-1 text-neutral-900 dark:text-neutral-100">{config.defaultLanguage}</dd>
        </div>
        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-3">
          <dt className="text-neutral-500 dark:text-neutral-400 text-xs">Speaking style</dt>
          <dd className="font-semibold mt-1 text-neutral-900 dark:text-neutral-100">{config.voiceGender}</dd>
        </div>
      </dl>

      <div className="mt-6 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-4">
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-3">Reception number</p>
        <p className="font-mono text-sm text-neutral-900 dark:text-neutral-100">{config.receptionNumber}</p>
        <div
          className="mt-4 flex items-end gap-1 h-16"
          role="img"
          aria-label={playing ? 'Voice waveform playing' : 'Voice waveform idle'}
        >
          {bars.map((height, index) => (
            <span
              key={index}
              className={cn(
                'flex-1 rounded-sm transition-all duration-100',
                playing ? 'bg-indigo-500' : 'bg-indigo-300'
              )}
              style={{ height: `${height}px` }}
            />
          ))}
        </div>
      </div>

      <div className="mt-auto pt-6 space-y-2">
        <Button type="button" onClick={() => setPlaying((prev) => !prev)} className="w-full" aria-pressed={playing}>
          {playing ? <Pause size={16} className="mr-2" /> : <Play size={16} className="mr-2" />}
          {playing ? 'Stop Preview' : 'Play Preview'}
        </Button>
        <p className="text-center text-xs text-neutral-500 dark:text-neutral-400" aria-live="polite">
          {playing ? 'Playing preview...' : 'Simulate AI greeting playback'}
        </p>
      </div>
    </div>
  );
}
