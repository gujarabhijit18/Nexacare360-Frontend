import { FileText, Scan, CheckCircle2 } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface AIReportWidgetProps {
  title?: string;
  summary?: string;
  confidence?: number;
  showOcr?: boolean;
  onScan?: () => void;
}

export function AIReportWidget({ title = 'AI Smart Report', summary = 'Automated analysis ready for review.', confidence = 92, showOcr = false, onScan }: AIReportWidgetProps) {
  return (
    <GlassCard glow="blue">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <FileText className="text-blue-400" size={20} />
          <h4 className="font-bold text-sm uppercase tracking-wider text-white">{title}</h4>
        </div>
        <Badge variant="ai">{confidence}%</Badge>
      </div>
      <p className="text-sm text-neutral-400 mt-3">{summary}</p>
      {showOcr && (
        <div className="mt-4 p-4 rounded-xl border border-dashed border-cyan-500/30 bg-cyan-500/5 text-center">
          <Scan className="mx-auto text-cyan-400 mb-2" size={32} />
          <p className="text-xs text-neutral-400 mb-3">Drop prescription or lab report for AI OCR</p>
          <Button size="sm" variant="secondary" onClick={onScan}>Simulate OCR Scan</Button>
        </div>
      )}
      <div className="flex items-center gap-2 mt-4 text-xs text-emerald-400">
        <CheckCircle2 size={14} />
        <span>AI verification complete</span>
      </div>
    </GlassCard>
  );
}
