import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '@/context/AppContext';
import {
  RefreshCw,
  FileText,
  FileSpreadsheet,
  List,
  Download,
  Building2,
  TrendingUp,
  Calendar,
  Stethoscope,
  Users,
  Bot,
  PhoneCall,
  MessageCircle,
  Target,
  Activity,
} from 'lucide-react';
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
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

interface SectionHeaderProps {
  title: string;
}

const SECTION_CONFIG: Record<
  string,
  {
    icon: React.ElementType;
    titleKey: string;
    descKey: string;
    badgeStyle: string;
    iconBg: string;
  }
> = {
  'Hospital Overview': {
    icon: Building2,
    titleKey: 'analyticsReportsPage.tabs.hospitalOverview',
    descKey: 'analyticsReportsPage.sections.hospitalOverview',
    badgeStyle: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
    iconBg: 'bg-indigo-600 text-white',
  },
  'Revenue Analytics': {
    icon: TrendingUp,
    titleKey: 'analyticsReportsPage.tabs.revenueAnalytics',
    descKey: 'analyticsReportsPage.sections.revenueAnalytics',
    badgeStyle: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
    iconBg: 'bg-emerald-600 text-white',
  },
  'Appointment Analytics': {
    icon: Calendar,
    titleKey: 'analyticsReportsPage.tabs.appointmentAnalytics',
    descKey: 'analyticsReportsPage.sections.appointmentAnalytics',
    badgeStyle: 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    iconBg: 'bg-blue-600 text-white',
  },
  'Doctor Analytics': {
    icon: Stethoscope,
    titleKey: 'analyticsReportsPage.tabs.doctorAnalytics',
    descKey: 'analyticsReportsPage.sections.doctorAnalytics',
    badgeStyle: 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 border-violet-200 dark:border-violet-800',
    iconBg: 'bg-violet-600 text-white',
  },
  'Patient Analytics': {
    icon: Users,
    titleKey: 'analyticsReportsPage.tabs.patientAnalytics',
    descKey: 'analyticsReportsPage.sections.patientAnalytics',
    badgeStyle: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800',
    iconBg: 'bg-rose-600 text-white',
  },
  'AI Chatbot Analytics': {
    icon: Bot,
    titleKey: 'analyticsReportsPage.tabs.aiChatbotAnalytics',
    descKey: 'analyticsReportsPage.sections.aiChatbotAnalytics',
    badgeStyle: 'bg-fuchsia-50 dark:bg-fuchsia-900/30 text-fuchsia-700 dark:text-fuchsia-400 border-fuchsia-200 dark:border-fuchsia-800',
    iconBg: 'bg-fuchsia-600 text-white',
  },
  'Voice Reminder Analytics': {
    icon: PhoneCall,
    titleKey: 'analyticsReportsPage.tabs.voiceReminderAnalytics',
    descKey: 'analyticsReportsPage.sections.voiceReminderAnalytics',
    badgeStyle: 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800',
    iconBg: 'bg-sky-600 text-white',
  },
  'WhatsApp Analytics': {
    icon: MessageCircle,
    titleKey: 'analyticsReportsPage.tabs.whatsappAnalytics',
    descKey: 'analyticsReportsPage.sections.whatsappAnalytics',
    badgeStyle: 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800',
    iconBg: 'bg-green-600 text-white',
  },
  'KPI List': {
    icon: Target,
    titleKey: 'analyticsReportsPage.tabs.kpiList',
    descKey: 'analyticsReportsPage.sections.kpiList',
    badgeStyle: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800',
    iconBg: 'bg-amber-600 text-white',
  },
  'Analytics Section': {
    icon: FileText,
    titleKey: 'analyticsReportsPage.tabs.analyticsSection',
    descKey: 'analyticsReportsPage.sections.analyticsSection',
    badgeStyle: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
    iconBg: 'bg-indigo-600 text-white',
  },
};

const REPORT_TABS = [
  { id: 'Hospital Overview', labelKey: 'analyticsReportsPage.tabs.hospitalOverview', icon: Building2 },
  { id: 'Revenue Analytics', labelKey: 'analyticsReportsPage.tabs.revenueAnalytics', icon: TrendingUp },
  { id: 'Appointment Analytics', labelKey: 'analyticsReportsPage.tabs.appointmentAnalytics', icon: Calendar },
  { id: 'Doctor Analytics', labelKey: 'analyticsReportsPage.tabs.doctorAnalytics', icon: Stethoscope },
  { id: 'Patient Analytics', labelKey: 'analyticsReportsPage.tabs.patientAnalytics', icon: Users },
  { id: 'AI Chatbot Analytics', labelKey: 'analyticsReportsPage.tabs.aiChatbotAnalytics', icon: Bot },
  { id: 'Voice Reminder Analytics', labelKey: 'analyticsReportsPage.tabs.voiceReminderAnalytics', icon: PhoneCall },
  { id: 'WhatsApp Analytics', labelKey: 'analyticsReportsPage.tabs.whatsappAnalytics', icon: MessageCircle },
  { id: 'KPI List', labelKey: 'analyticsReportsPage.tabs.kpiList', icon: Target },
  { id: 'Analytics Section', labelKey: 'analyticsReportsPage.tabs.analyticsSection', icon: FileText },
  { id: 'All', labelKey: 'analyticsReportsPage.tabs.all', icon: Activity },
];

const SectionHeader = ({ title }: SectionHeaderProps) => {
  const { t } = useTranslation();
  const config = SECTION_CONFIG[title] || {
    icon: Activity,
    titleKey: '',
    descKey: 'analyticsReportsPage.sectionFallbackDescription',
    badgeStyle: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800',
    iconBg: 'bg-neutral-700 text-white',
  };
  const Icon = config.icon;
  const heading = config.titleKey ? t(config.titleKey) : title;
  const description = t(config.descKey);

  return (
    <div className="mt-6 mb-6 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-neutral-50 dark:from-neutral-900 via-indigo-50/20 dark:via-indigo-900/20 to-white dark:to-neutral-900 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className={`p-2.5 rounded-lg shadow-xs ${config.iconBg}`}>
            <Icon size={20} className="stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                {heading}
              </h2>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${config.badgeStyle}`}>
                {t('analyticsReportsPage.sectionBadge')}
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {description}
            </p>
          </div>
        </div>
      </div>
      <div className="relative pt-1">
        <hr className="border-t-2 border-neutral-200/90 dark:border-neutral-800" />
      </div>
    </div>
  );
};

export const ReportsPage = () => {
  const { theme } = useApp();
  const { t } = useTranslation();
  const {
    data: dashboard,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    dataUpdatedAt,
  } = useAnalyticsDashboard();

  const [activeTab, setActiveTab] = useState<string>('Hospital Overview');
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

  const renderSectionContent = (tabId: string) => {
    switch (tabId) {
      case 'Hospital Overview':
        return (
          <>
            <SectionHeader title="Hospital Overview" />
            {isLoading ? (
              <DashboardSkeleton />
            ) : isError ? (
              <Card className="border-rose-500/30 bg-rose-500/10">
                <CardHeader>
                  <CardTitle className="text-rose-200">{t('analyticsReportsPage.unableToLoadDashboard')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-rose-100/90">
                    {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      void refetch();
                    }}
                  >
                    <RefreshCw className="h-4 w-4" />
                    {t('analyticsReportsPage.retry')}
                  </Button>
                </CardContent>
              </Card>
            ) : dashboard ? (
              <KPIGrid dashboard={dashboard} />
            ) : null}
          </>
        );
      case 'Revenue Analytics':
        return (
          <>
            <SectionHeader title="Revenue Analytics" />
            <RevenueAnalyticsSection />
          </>
        );
      case 'Appointment Analytics':
        return (
          <>
            <SectionHeader title="Appointment Analytics" />
            <AppointmentAnalyticsSection />
          </>
        );
      case 'Doctor Analytics':
        return (
          <>
            <SectionHeader title="Doctor Analytics" />
            <DoctorAnalyticsSection />
          </>
        );
      case 'Patient Analytics':
        return (
          <>
            <SectionHeader title="Patient Analytics" />
            <PatientAnalyticsSection />
          </>
        );
      case 'AI Chatbot Analytics':
        return (
          <>
            <SectionHeader title="AI Chatbot Analytics" />
            <AiChatbotAnalyticsSection />
          </>
        );
      case 'Voice Reminder Analytics':
        return (
          <>
            <SectionHeader title="Voice Reminder Analytics" />
            <VoiceReminderAnalyticsSection />
          </>
        );
      case 'WhatsApp Analytics':
        return (
          <>
            <SectionHeader title="WhatsApp Analytics" />
            <WhatsappAnalyticsSection />
          </>
        );
      case 'KPI List':
        return (
          <>
            <SectionHeader title="KPI List" />
            <KpiListAnalyticsSection />
          </>
        );
      case 'Analytics Section':
        return (
          <>
            <SectionHeader title="Analytics Section" />
            <ReportsAnalyticsSection />
          </>
        );
      case 'All':
        return (
          <>
            <SectionHeader title="Hospital Overview" />
            {isLoading ? (
              <DashboardSkeleton />
            ) : isError ? (
              <Card className="border-rose-500/30 bg-rose-500/10">
                <CardHeader>
                  <CardTitle className="text-rose-200">{t('analyticsReportsPage.unableToLoadDashboard')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-rose-100/90">
                    {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      void refetch();
                    }}
                  >
                    <RefreshCw className="h-4 w-4" />
                    {t('analyticsReportsPage.retry')}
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
          </>
        );
      default:
        return null;
    }
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <DashboardHeader
        lastUpdated={dataUpdatedAt || undefined}
        isRefreshing={isFetching}
        onRefresh={() => {
          void refetch();
        }}
      />

      {/* Top Action & Export Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-neutral-900 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
        <Button 
          variant="outline" 
          className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 shadow-sm"
          onClick={() => handleOpenExportDialog('pdf')}
        >
          <FileText size={16} className="mr-2 text-indigo-600 dark:text-indigo-400" /> {t('analyticsReportsPage.exportPdf')}
        </Button>
        <Button 
          variant="outline" 
          className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 shadow-sm"
          onClick={() => handleOpenExportDialog('excel')}
        >
          <FileSpreadsheet size={16} className="mr-2 text-emerald-600 dark:text-emerald-400" /> {t('analyticsReportsPage.exportExcel')}
        </Button>
        <Button 
          variant="outline" 
          className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 shadow-sm"
          onClick={() => handleOpenExportDialog('list')}
        >
          <List size={16} className="mr-2 text-amber-600 dark:text-amber-400" /> {t('analyticsReportsPage.listExport')}
        </Button>
        <Button 
          variant="outline" 
          className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 shadow-sm"
          onClick={() => handleOpenExportDialog('download')}
        >
          <Download size={16} className="mr-2 text-cyan-600" /> {t('analyticsReportsPage.downloadExport')}
        </Button>
      </div>

      {/* Horizontal Tab Navigation Bar */}
      <div className="bg-white dark:bg-neutral-900 p-2 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-500/20 scale-[1.02]'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100/80 dark:hover:bg-neutral-800/80 font-medium'
                }`}
              >
                <Icon size={15} className={isActive ? 'text-white' : 'text-neutral-500 dark:text-neutral-400'} />
                <span>{t(tab.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Display */}
      <div className="transition-all duration-200">
        {renderSectionContent(activeTab)}
      </div>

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
    </ResponsiveLayout>
  );
};
