import { FileBarChart, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { cmsReportsKpis, cmsReportTypes } from '@/data/cms';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/useToast';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function CmsReportsPage() {
  const { toast } = useToast();

  const handleExport = (reportName: string, format: string) => {
    toast.info(`Generating "${reportName}" as ${format}...`);
  };

  return (
    <AIModulePageShell
      title="Clinical Reports"
      subtitle="Patient, ICU occupancy, alert, vital trends, and device performance reports"
      icon={FileBarChart}
      statusLabel="Report Engine Ready"
      lastUpdated={new Date().toLocaleString()}
      kpis={cmsReportsKpis}
      main={
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Available Reports</h3>
          <div className="space-y-4">
            {cmsReportTypes.map((report) => (
              <div
                key={report.id}
                className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-sm text-neutral-900">{report.name}</p>
                  <p className="text-xs text-neutral-500 mt-0.5"><ExpandableText text={report.description} maxLength={50} /></p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => handleExport(report.name, 'PDF')}>
                    <FileText size={14} className="mr-1" />
                    PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleExport(report.name, 'Excel')}>
                    <FileSpreadsheet size={14} className="mr-1" />
                    Excel
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleExport(report.name, 'CSV')}>
                    <Download size={14} className="mr-1" />
                    CSV
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      }
      sidebar={
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-3">Report Notes</h3>
          <ul className="space-y-2 text-xs text-neutral-600">
            <li className="p-2 rounded-lg bg-neutral-50">
              <span className="font-bold text-neutral-800">ICU Occupancy</span> — pulls data from existing Bed Allocation module
            </li>
            <li className="p-2 rounded-lg bg-neutral-50">
              <span className="font-bold text-neutral-800">Device Performance</span> — connectivity and uptime for ICU devices
            </li>
            <li className="p-2 rounded-lg bg-neutral-50">
              <span className="font-bold text-neutral-800">Audit</span> — reports include generated_by and timestamp (FR-09)
            </li>
          </ul>
        </div>
      }
    />
  );
}
