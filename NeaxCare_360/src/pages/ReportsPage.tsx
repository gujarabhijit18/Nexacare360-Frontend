import { useState } from 'react';
import { RefreshCw, FileText, FileSpreadsheet, List, Download } from 'lucide-react';
import { DashboardHeader } from '@/components/analytics/DashboardHeader';
import { DashboardSkeleton } from '@/components/analytics/DashboardSkeleton';
import { KPIGrid } from '@/components/analytics/KPIGrid';
import { RevenueAnalyticsSection } from '@/components/analytics/RevenueAnalyticsSection';
import { AppointmentAnalyticsSection } from '@/components/analytics/AppointmentAnalyticsSection';
import { DoctorAnalyticsSection } from '@/components/analytics/DoctorAnalyticsSection';
import { PatientAnalyticsSection } from '@/components/analytics/PatientAnalyticsSection';
import { AiChatbotAnalyticsSection } from '@/components/analytics/AiChatbotAnalyticsSection';
import { VoiceReminderAnalyticsSection } from '@/components/analytics/VoiceReminderAnalyticsSection';
import { WhatsappAnalyticsSection } from '@/components/analytics/WhatsappAnalyticsSection';
import { KpiListAnalyticsSection } from '@/components/analytics/KpiListAnalyticsSection';
import { ReportsAnalyticsSection } from '@/components/analytics/ReportsAnalyticsSection';
import { ExportReportDialog } from '@/components/analytics/ExportReportDialog';
import { ExportListDialog } from '@/components/analytics/ExportListDialog';
import { DownloadExportDialog } from '@/components/analytics/DownloadExportDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAnalyticsDashboard } from '@/hooks/useAnalyticsDashboard';

const SectionHeader = ({ title }: { title: string }) => (
  <div className="mt-8 mb-6 border-b border-slate-200 pb-3">
    <h2 className="text-lg font-bold text-slate-900 border-l-4 border-indigo-600 pl-3">
      {title}
    </h2>
  </div>
);

export const ReportsPage = () => {
  const {
    data: dashboard,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    dataUpdatedAt,
  } = useAnalyticsDashboard();

  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [isExportListOpen, setIsExportListOpen] = useState(false);
  const [isDownloadExportOpen, setIsDownloadExportOpen] = useState(false);
  const [exportType, setExportType] = useState<'pdf' | 'excel' | 'list' | 'download' | null>(null);

  const handleOpenExportDialog = (type: 'pdf' | 'excel' | 'list' | 'download') => {
    if (type === 'list') {
      setIsExportListOpen(true);
    } else if (type === 'download') {
      setIsDownloadExportOpen(true);
    } else {
      setExportType(type);
      setIsExportDialogOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        lastUpdated={dataUpdatedAt || undefined}
        isRefreshing={isFetching}
        onRefresh={() => {
          void refetch();
        }}
      />

      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <Button 
          variant="outline" 
          className="border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm"
          onClick={() => handleOpenExportDialog('pdf')}
        >
          <FileText size={16} className="mr-2 text-indigo-600" /> Export PDF
        </Button>
        <Button 
          variant="outline" 
          className="border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm"
          onClick={() => handleOpenExportDialog('excel')}
        >
          <FileSpreadsheet size={16} className="mr-2 text-emerald-600" /> Export Excel
        </Button>
        <Button 
          variant="outline" 
          className="border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm"
          onClick={() => handleOpenExportDialog('list')}
        >
          <List size={16} className="mr-2 text-amber-600" /> List Export
        </Button>
        <Button 
          variant="outline" 
          className="border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm"
          onClick={() => handleOpenExportDialog('download')}
        >
          <Download size={16} className="mr-2 text-cyan-600" /> Download Export
        </Button>
      </div>

      <SectionHeader title="Hospital Overview" />
      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardHeader>
            <CardTitle className="text-rose-200">Unable to load analytics dashboard.</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void refetch();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : dashboard ? (
        <KPIGrid dashboard={dashboard} />
      ) : null}

      <SectionHeader title="Revenue Analytics" />
      <RevenueAnalyticsSection />

      <SectionHeader title="Appointment Analytics" />
      <AppointmentAnalyticsSection />

      <SectionHeader title="Doctor Analytics" />
      <DoctorAnalyticsSection />

      <SectionHeader title="Patient Analytics" />
      <PatientAnalyticsSection />

      <SectionHeader title="AI Chatbot Analytics" />
      <AiChatbotAnalyticsSection />

      <SectionHeader title="Voice Reminder Analytics" />
      <VoiceReminderAnalyticsSection />

      <SectionHeader title="WhatsApp Analytics" />
      <WhatsappAnalyticsSection />

      <SectionHeader title="KPI List" />
      <KpiListAnalyticsSection />

      <SectionHeader title="Analytics Section" />
      <ReportsAnalyticsSection />

      <ExportReportDialog 
        open={isExportDialogOpen} 
        onOpenChange={setIsExportDialogOpen} 
        exportType={exportType}
      />
      
      <ExportListDialog 
        open={isExportListOpen}
        onOpenChange={setIsExportListOpen}
      />
      
      <DownloadExportDialog
        open={isDownloadExportOpen}
        onOpenChange={setIsDownloadExportOpen}
      />
    </div>
  );
};
