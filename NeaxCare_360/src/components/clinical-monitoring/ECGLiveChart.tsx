import { memo, useMemo } from 'react';

interface ECGLiveChartProps {
  samples: number[];
  samplingHz: number;
  className?: string;
}

export const ECGLiveChart = memo(function ECGLiveChart({
  samples,
  samplingHz,
  className = '',
}: ECGLiveChartProps) {
  const path = useMemo(() => {
    if (!samples.length) return '';

    const width = 640;
    const height = 96;
    const padding = 8;
    const min = Math.min(...samples);
    const max = Math.max(...samples);
    const range = max - min || 1;

    const points = samples.map((value, index) => {
      const x = padding + (index / Math.max(samples.length - 1, 1)) * (width - padding * 2);
      const normalized = (value - min) / range;
      const y = height - padding - normalized * (height - padding * 2);
      return `${x},${y}`;
    });

    return `M ${points.join(' L ')}`;
  }, [samples]);

  return (
    <div className={`rounded-xl border border-neutral-200 bg-neutral-950 p-3 ${className}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          Live ECG Waveform
        </p>
        <p className="text-[10px] font-mono text-neutral-400">
          {samplingHz} Hz · {samples.length} samples
        </p>
      </div>

      {samples.length === 0 ? (
        <div className="h-24 flex items-center justify-center text-xs text-neutral-500">
          No ECG samples available
        </div>
      ) : (
        <svg viewBox="0 0 640 96" className="w-full h-24" preserveAspectRatio="none">
          <defs>
            <linearGradient id="ecgGlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <path
            d={path}
            fill="none"
            stroke="url(#ecgGlow)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
});
