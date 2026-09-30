import { useState } from 'react';
import { ScanLine, Upload } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { documentScans, ocrKpis, ocrPreviewText, ocrActivity } from '@/data/aiOCR';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIDocumentScannerPage() {
  const [selected, setSelected] = useState(documentScans[0]);
  const [scanning, setScanning] = useState(false);

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => setScanning(false), 1200);
  };

  return (
    <AIModulePageShell
      title="AI Document Scanner"
      subtitle="Medical document OCR extraction and file analytics"
      icon={ScanLine}
      lastUpdated={new Date().toLocaleString()}
      kpis={ocrKpis}
      main={
        <>
          <div
            onClick={handleScan}
            className="rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-10 text-center cursor-pointer hover:border-indigo-400 transition-colors"
          >
            <Upload className="h-8 w-8 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-neutral-700">{scanning ? 'Extracting text...' : 'Upload medical document'}</p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-3">Extracted Text</h3>
            <pre className="text-xs text-neutral-700 whitespace-pre-wrap font-mono bg-neutral-50 p-4 rounded-xl max-h-48 overflow-y-auto">{ocrPreviewText}</pre>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">File Analytics</h3>
            <div className="space-y-2">
              {documentScans.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelected(d)}
                  className={`w-full text-left p-3 rounded-xl border ${selected.id === d.id ? 'border-indigo-300 bg-indigo-50' : 'border-neutral-100 bg-neutral-50'}`}
                >
                  <p className="font-bold text-xs">{d.fileName}</p>
                  <p className="text-[10px] text-neutral-500">{d.type} · {d.confidence}% · {d.extractedLines} lines</p>
                </button>
              ))}
            </div>
          </div>
        </>
      }
      sidebar={<AIActivityFeed items={ocrActivity} title="Recent Documents" />}
    />
  );
}
