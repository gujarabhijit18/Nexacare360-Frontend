import { useState } from 'react';
import { Pill, Upload } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { ocrKpis, prescriptionScans, ocrPreviewText, ocrRecommendations, ocrActivity } from '@/data/aiOCR';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIPrescriptionOCRPage() {
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);

  const handleUpload = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      setScanned(true);
    }, 1500);
  };

  return (
    <AIModulePageShell
      title="AI Prescription Digitization"
      subtitle="OCR prescription scanning and medicine extraction"
      icon={Pill}
      lastUpdated={new Date().toLocaleString()}
      kpis={ocrKpis}
      main={
        <>
          <div
            onClick={handleUpload}
            className="rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-12 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors"
          >
            <Upload className="h-10 w-10 text-neutral-400 mx-auto mb-3" />
            <p className="font-semibold text-neutral-700">{scanning ? 'Scanning...' : 'Drop prescription image or click to upload'}</p>
            <p className="text-xs text-neutral-500 mt-1">Simulated OCR — no file uploaded</p>
          </div>
          {(scanned || !scanning) && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-3">OCR Preview</h3>
              <pre className="text-xs text-neutral-700 whitespace-pre-wrap font-mono bg-neutral-50 p-4 rounded-xl border border-neutral-100">{ocrPreviewText}</pre>
            </div>
          )}
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Medicine List</h3>
            <table className="w-full min-w-[720px] table-auto text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-neutral-500 border-b">
                  <th className="pb-2">Patient</th>
                  <th className="pb-2">Medicines</th>
                  <th className="pb-2">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {prescriptionScans.map((s) => (
                  <tr key={s.id} className="border-b border-neutral-100">
                    <td className="py-3 font-medium">{s.patient}</td>
                    <td className="py-3 text-neutral-600">{s.medicines.join(', ')}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs font-bold">{s.confidence}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      sidebar={
        <>
          <AIRecommendationPanel recommendations={ocrRecommendations} />
          <AIActivityFeed items={ocrActivity} title="Recent Scans" />
        </>
      }
    />
  );
}
