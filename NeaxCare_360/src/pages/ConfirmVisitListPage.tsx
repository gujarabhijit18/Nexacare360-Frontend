import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  Search,
  Clock,
  User,
  ChevronLeft,
  AlertTriangle,
  CheckCircle2,
  Printer,
  X,
  Filter,
  Calendar,
  Building2,
  Stethoscope,
  Eye,
  RefreshCw
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { PageHeader } from '@/components/layout/PageHeader';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Pagination } from '@/components/ui/Pagination';
import {
  getConfirmedVisitsApi,
  listDoctorsApi,
  listDepartmentsApi,
  getAppointmentByIdApi,
} from '../api/api';

import { AppTheme } from '@/theme/AppTheme';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export interface ConfirmedVisitItem {
  appointment_id: number;
  appointment_number: string;
  patient_id: number;
  patient_name: string;
  doctor_id?: number | null;
  doctor_name: string;
  department_id?: number | null;
  department_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  queue_status?: string | null;
  token_number?: number | string | null;
  symptoms?: string | null;
  notes?: string | null;
  consultation_type?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  cancellation_reason?: string | null;
}

const formatDateDisplay = (dateStr?: string): string => {
  if (!dateStr) return 'N/A';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const dateObj = new Date(year, month, day);
      if (!isNaN(dateObj.getTime())) {
        return dateObj.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
      }
    }
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    }
  } catch {
    // fallback
  }
  return dateStr;
};

const formatTimeDisplay = (timeStr?: string): string => {
  if (!timeStr) return 'N/A';
  const clean = timeStr.trim();
  const match12 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (match12) {
    const hrs = match12[1].padStart(2, '0');
    const mins = match12[2];
    const ampm = match12[3].toUpperCase();
    return `${hrs}:${mins} ${ampm}`;
  }
  const match24 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    let hrs = parseInt(match24[1], 10);
    const mins = match24[2];
    const ampm = hrs >= 12 ? 'PM' : 'AM';
    if (hrs > 12) hrs -= 12;
    if (hrs === 0) hrs = 12;
    return `${String(hrs).padStart(2, '0')}:${mins} ${ampm}`;
  }
  return timeStr;
};

const formatDateTimeDisplay = (dtStr?: string | null): string => {
  if (!dtStr) return 'Not Checked In';
  try {
    const d = new Date(dtStr);
    if (isNaN(d.getTime())) return dtStr;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return dtStr;
  }
};

const getStatusBadgeStyle = (statusStr?: string) => {
  const s = (statusStr || '').toLowerCase();
  if (s === 'confirmed' || s === 'completed') {
    return 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold';
  }
  if (s === 'scheduled' || s === 'checked_in') {
    return 'bg-blue-50 border-blue-200 text-blue-700 font-bold';
  }
  if (s === 'cancelled') {
    return 'bg-rose-50 border-rose-200 text-rose-700 font-bold';
  }
  if (s === 'no_show' || s === 'pending') {
    return 'bg-amber-50 border-amber-200 text-amber-700 font-bold';
  }
  return 'bg-neutral-100 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-bold';
};

const getQueueStatusStyle = (qStatus?: string | null) => {
  if (!qStatus) return 'bg-neutral-100 text-neutral-600 dark:text-neutral-500';
  const q = qStatus.toLowerCase();
  if (q.includes('waiting') || q.includes('queue')) {
    return 'bg-amber-50 border border-amber-200 text-amber-700 font-semibold';
  }
  if (q.includes('called') || q.includes('in_progress')) {
    return 'bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold';
  }
  if (q.includes('completed')) {
    return 'bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold';
  }
  return 'bg-neutral-100 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold';
};

const generateVisitReportHtml = (item: ConfirmedVisitItem, detail?: any, t?: any): string => {
  const apptNo = item.appointment_number || `#${item.appointment_id}`;
  const patName = item.patient_name || 'N/A';
  const patId = item.patient_id ? `#${item.patient_id}` : 'N/A';
  const docName = item.doctor_name || 'N/A';
  const deptName = item.department_name || 'N/A';
  const dateVal = formatDateDisplay(item.appointment_date);
  const timeVal = formatTimeDisplay(item.appointment_time);
  const statusVal = item.status ? (t ? t('status.' + item.status.toLowerCase().replace(/_([a-z])/g, g => g[1].toUpperCase()), { defaultValue: item.status }) : item.status) : (t ? t('confirmVisitList.status.confirmed') : 'Confirmed');
  const checkInVal = formatDateTimeDisplay(item.check_in_time);
  const queueVal = item.queue_status || 'N/A';
  const symptomsVal = detail?.symptoms || item.symptoms || 'No symptoms specified.';
  const notesVal = detail?.notes || item.notes || 'No clinical notes recorded.';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Confirmed Visit Report - ${patName}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    body {
      font-family: 'Inter', sans-serif;
      margin: 0;
      padding: 40px;
      color: #1e293b;
      background-color: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .report-card {
      max-width: 800px;
      margin: 0 auto;
      background: #ffffff;
      padding: 40px;
      border-radius: 16px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 24px;
      margin-bottom: 30px;
    }
    .header h1 {
      margin: 0;
      font-size: 26px;
      font-weight: 800;
      color: #0f172a;
    }
    .header h1 span { color: #4f46e5; }
    .header p {
      margin: 4px 0 0 0;
      font-size: 11px;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }
    .ref-id {
      display: inline-block;
      margin-top: 10px;
      background: #f1f5f9;
      color: #334155;
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 6px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #4f46e5;
      text-transform: uppercase;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
      margin-top: 30px;
      margin-bottom: 16px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }
    .info-item {
      display: flex;
      flex-direction: column;
    }
    .info-label {
      font-size: 10px;
      font-weight: 600;
      color: #94a3b8;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .info-value {
      font-size: 13px;
      font-weight: 600;
      color: #1e293b;
    }
    .notes-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      padding: 16px;
      border-radius: 10px;
      font-size: 12px;
      line-height: 1.6;
      color: #334155;
      white-space: pre-wrap;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 8px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #065f46;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      border-radius: 9999px;
    }
    .footer {
      margin-top: 50px;
      border-top: 1px solid #e2e8f0;
      padding-top: 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .signature-box { text-align: center; }
    .signature-line {
      width: 160px;
      border-bottom: 1px dashed #cbd5e1;
      margin-bottom: 6px;
      height: 30px;
    }
    .signature-label {
      font-size: 10px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
    }
    @media print {
      body { background-color: transparent; padding: 0; }
      .report-card { border: none; box-shadow: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="report-card">
    <div class="header">
      <h1>NEXACARE <span>360</span></h1>
      <p>${t ? t('confirmVisitList.details.headerSubtitle') : 'Confirmed Clinical Visit Record'}</p>
      <div class="ref-id">${t ? t('confirmVisitList.details.apptNo') : 'Appt No'}: ${apptNo}</div>
    </div>
    
    <div class="section-title">Patient & Doctor Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.details.patientName') : 'Patient Name'}</div>
        <div class="info-value">${patName}</div>
      </div>
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.details.patientId') : 'Patient ID'}</div>
        <div class="info-value">${patId}</div>
      </div>
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.details.doctorName') : 'Attending Doctor'}</div>
        <div class="info-value">${docName}</div>
      </div>
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.details.departmentName') : 'Department'}</div>
        <div class="info-value">${deptName}</div>
      </div>
    </div>

    <div class="section-title">Visit Schedule & Status</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.details.appointmentDate') : 'Appointment Date'} & Time</div>
        <div class="info-value">${dateVal} @ ${timeVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.table.status') : 'Status'}</div>
        <div class="info-value"><span class="badge">${statusVal}</span></div>
      </div>
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.table.checkInTime') : 'Check-in Time'}</div>
        <div class="info-value">${checkInVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">${t ? t('confirmVisitList.table.queueStatus') : 'Queue Status'}</div>
        <div class="info-value">${queueVal}</div>
      </div>
    </div>

    <div class="section-title">${t ? t('confirmVisitList.details.symptomsTitle') : 'Symptoms Presentation'}</div>
    <div class="notes-box">${symptomsVal}</div>

    <div class="section-title">${t ? t('confirmVisitList.details.notesTitle') : 'Clinical Notes'}</div>
    <div class="notes-box">${notesVal}</div>

    <div class="footer">
      <div>
        <span class="badge">${t ? t('confirmVisitList.details.verifiedRecord') : 'Verified Backend Record'}</span>
        <div style="font-size: 9px; color: #94a3b8; margin-top: 6px;">Generated: ${new Date().toLocaleString()}</div>
      </div>
      <div class="signature-box">
        <div class="signature-line"></div>
        <div class="signature-label">${t ? t('confirmVisitList.details.authorizedSignature') : 'Authorized Signature'}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
};

export const ConfirmVisitListPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeRole } = useApp();

  // API List Data State
  const [visitsList, setVisitsList] = useState<ConfirmedVisitItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pagination State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filter States
  const [search, setSearch] = useState('');
  const [doctorId, setDoctorId] = useState<string>('');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [appointmentDate, setAppointmentDate] = useState<string>('');

  // Dropdowns lists
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);

  // Merged doctor list: API doctors + unique doctors from visits data
  const mergedDoctorsList = useMemo(() => {
    const map = new Map<string, any>();
    for (const doc of doctorsList) {
      const key = String(doc.id);
      if (!map.has(key)) {
        map.set(key, doc);
      }
    }
    for (const visit of visitsList) {
      if (visit.doctor_id && visit.doctor_name) {
        const key = String(visit.doctor_id);
        if (!map.has(key)) {
          map.set(key, {
            id: visit.doctor_id,
            first_name: visit.doctor_name.replace(/^Dr\.\s*/i, '').split(' ')[0] || '',
            last_name: visit.doctor_name.replace(/^Dr\.\s*/i, '').split(' ').slice(1).join(' ') || '',
          });
        }
      }
    }
    return Array.from(map.values());
  }, [doctorsList, visitsList]);

  // Merged department list: API departments + unique departments from visits data
  const mergedDepartmentsList = useMemo(() => {
    const map = new Map<string, any>();
    for (const dept of departmentsList) {
      const key = String(dept.department_id || dept.id);
      if (!map.has(key)) {
        map.set(key, dept);
      }
    }
    for (const visit of visitsList) {
      if (visit.department_id && visit.department_name) {
        const key = String(visit.department_id);
        if (!map.has(key)) {
          map.set(key, {
            id: visit.department_id,
            department_id: visit.department_id,
            department_name: visit.department_name,
          });
        }
      }
    }
    return Array.from(map.values());
  }, [departmentsList, visitsList]);

  // Selected visit details drawer state
  const [selectedVisit, setSelectedVisit] = useState<ConfirmedVisitItem | null>(null);
  const [visitDetail, setVisitDetail] = useState<any | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Debounced search trigger state
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 400);
    return () => clearTimeout(handler);
  }, [search]);

  // Load Doctors and Departments dropdowns on mount
  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [docsRes, deptsRes] = await Promise.all([
          listDoctorsApi({ page: 1, size: 1000 }).catch(() => null),
          listDepartmentsApi({ page: 1, size: 1000 }).catch(() => null),
        ]);

        if (docsRes?.success && docsRes?.data) {
          const items = Array.isArray(docsRes.data)
            ? docsRes.data
            : docsRes.data.items || [];
          setDoctorsList(items);
        }

        if (deptsRes?.success && deptsRes?.data) {
          const items = Array.isArray(deptsRes.data)
            ? deptsRes.data
            : deptsRes.data.items || (deptsRes as any).items || [];
          setDepartmentsList(items);
        }
      } catch (err) {
        console.error('Failed to load doctors/departments for filter:', err);
      }
    };
    fetchDropdowns();
  }, []);

  // Main API Fetch function
  const fetchConfirmedVisits = useCallback(
    async (overridePage?: number, overrideLimit?: number) => {
      setLoading(true);
      setError(null);

      const currentPage = overridePage ?? page;
      const currentLimit = overrideLimit ?? limit;

      const params: any = {
        page: currentPage,
        limit: currentLimit,
      };

      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (doctorId) params.doctor_id = doctorId;
      if (departmentId) params.department_id = departmentId;
      if (appointmentDate) params.appointment_date = appointmentDate;

      try {
        const res = await getConfirmedVisitsApi(params);
        if (res?.success && res?.data) {
          const items = Array.isArray(res.data.items)
            ? res.data.items
            : Array.isArray(res.data)
            ? res.data
            : [];
          setVisitsList(items);
          setTotalItems(res.data.total ?? items.length);
          setTotalPages(res.data.pages ?? 1);
        } else {
          setError(res?.message || t('confirmVisitList.errors.loadFailed'));
          setVisitsList([]);
        }
      } catch (err: any) {
        setError(err?.message || t('confirmVisitList.errors.loadFailed'));
        setVisitsList([]);
      } finally {
        setLoading(false);
      }
    },
    [page, limit, debouncedSearch, doctorId, departmentId, appointmentDate]
  );

  // Trigger API fetch on page, limit, or filter changes
  useEffect(() => {
    fetchConfirmedVisits();
  }, [fetchConfirmedVisits]);

  // Handle Search or Filter changes by resetting to Page 1
  const handleFilterChange = () => {
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setDoctorId('');
    setDepartmentId('');
    setAppointmentDate('');
    setPage(1);
  };

  const handleRefresh = async () => {
    await fetchConfirmedVisits();
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handleLimitChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newLimit = parseInt(e.target.value, 10);
    setLimit(newLimit);
    setPage(1);
  };

  // View Visit details action
  const handleViewVisit = async (visitItem: ConfirmedVisitItem) => {
    setSelectedVisit(visitItem);
    setViewLoading(true);
    setVisitDetail(null);
    try {
      const res = await getAppointmentByIdApi(visitItem.appointment_id);
      const rawData = res?.data || res;
      const detailObj =
        rawData && typeof rawData === 'object' && 'id' in rawData
          ? rawData
          : rawData?.data && typeof rawData.data === 'object'
          ? rawData.data
          : null;
      if (detailObj) {
        setVisitDetail(detailObj);
      }
    } catch (err) {
      console.warn('Failed to fetch visit detail:', err);
    } finally {
      setViewLoading(false);
    }
  };

  const handlePrintReport = (visitItem: ConfirmedVisitItem) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const reportHtml = generateVisitReportHtml(visitItem, visitDetail, t);
    printWindow.document.write(reportHtml);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(doctorId) ||
    Boolean(departmentId) ||
    Boolean(appointmentDate);

  return (
    <ResponsiveLayout
      className="w-full min-w-0 max-w-full space-y-4 sm:space-y-5 lg:space-y-6 text-left relative font-sans px-3 sm:px-4 lg:px-6"
      fullWidth
      padding="none"
      noOverflow
    >
      {/* Header Area */}
      <div className="flex items-start gap-2 sm:gap-3 min-w-0 w-full">
        <button
          onClick={() => navigate(`/${activeRole}/appointments`)}
          className="p-2 sm:p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all text-neutral-600 dark:text-neutral-500 shadow-xs cursor-pointer shrink-0"
          title="Back to Appointments"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title={t("confirmVisitList.title")}
            subtitle={t("confirmVisitList.subtitle")}
            action={
              <RefreshButton
                onRefresh={handleRefresh}
                loading={loading}
              />
            }
          />
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 sm:px-4 py-3 text-xs text-rose-600 font-semibold min-w-0 w-full">
          <div className="flex items-start gap-2 min-w-0 break-words">
            <AlertTriangle size={14} className="text-rose-500 shrink-0 mt-0.5" />
            <span className="min-w-0">{error}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => fetchConfirmedVisits()}
              className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-bold text-[10px] hover:bg-rose-700 cursor-pointer whitespace-nowrap"
            >
              {t("common.refresh") || "Try Again"}
            </button>
            <button
              onClick={() => setError(null)}
              className="text-rose-500 hover:text-rose-700 font-bold text-[10px] whitespace-nowrap"
            >
              {t("common.close") || "Dismiss"}
            </button>
          </div>
        </div>
      )}

      {/* Filter Toolbar Card */}
      <div className="p-3 sm:p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-3 min-w-0 max-w-full w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700 dark:text-neutral-300 min-w-0">
            <Filter size={14} className="text-indigo-600 shrink-0" />
            <span>{t("confirmVisitList.filters.title")}</span>
          </div>
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="text-[11px] sm:text-xs text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer shrink-0"
            >
              Clear Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 min-w-0 w-full">
          {/* Search Input */}
          <div className="relative group min-w-0 sm:col-span-2 lg:col-span-1 w-full">
            <Search
              size={14}
              className="absolute left-3 top-3 text-neutral-400 dark:text-neutral-500 group-focus-within:text-indigo-500 transition-colors"
            />
            <input
              type="text"
              placeholder={t("confirmVisitList.filters.searchPlaceholder")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                handleFilterChange();
              }}
              className="w-full min-w-0 pl-9 pr-8 py-2 rounded-xl text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 outline-none focus:border-indigo-500 focus:bg-white dark:bg-neutral-900 transition-all placeholder-neutral-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  handleFilterChange();
                }}
                className="absolute right-2.5 top-2.5 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:text-neutral-500"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Doctor Filter Dropdown */}
          <div className="relative min-w-0">
            <select
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                handleFilterChange();
              }}
              className="w-full min-w-0 pr-9 px-3 py-2 rounded-xl text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 outline-none focus:border-indigo-500 focus:bg-white dark:bg-neutral-900 transition-all appearance-none font-medium cursor-pointer truncate"
            >
              <option value="">{t("confirmVisitList.filters.allDoctors")}</option>
              {mergedDoctorsList.map((doc) => (
                <option key={doc.id} value={String(doc.id)}>
                  Dr. {doc.first_name || ''} {doc.last_name || doc.name || ''}
                </option>
              ))}
            </select>
            <Stethoscope
              size={12}
              className="absolute right-3 top-3 text-neutral-400 dark:text-neutral-500 pointer-events-none"
            />
          </div>

          {/* Department Filter Dropdown */}
          <div className="relative min-w-0">
            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                handleFilterChange();
              }}
              className="w-full min-w-0 pr-9 px-3 py-2 rounded-xl text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 outline-none focus:border-indigo-500 focus:bg-white dark:bg-neutral-900 transition-all appearance-none font-medium cursor-pointer truncate"
            >
              <option value="">{t("confirmVisitList.filters.allDepartments")}</option>
              {mergedDepartmentsList.map((dept) => (
                <option key={dept.department_id || dept.id} value={String(dept.department_id || dept.id)}>
                  {dept.department_name || dept.name}
                </option>
              ))}
            </select>
            <Building2
              size={12}
              className="absolute right-3 top-3 text-neutral-400 dark:text-neutral-500 pointer-events-none"
            />
          </div>

          {/* Date Filter Picker */}
          <div className="relative min-w-0 w-full">
            <input
              type="date"
              value={appointmentDate}
              onChange={(e) => {
                setAppointmentDate(e.target.value);
                handleFilterChange();
              }}
              className="w-full min-w-0 pr-9 px-3 py-2 rounded-xl text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 outline-none focus:border-indigo-500 focus:bg-white dark:bg-neutral-900 transition-all font-medium cursor-pointer"
            />
            <Calendar
              size={12}
              className="absolute right-3 top-3 text-neutral-400 dark:text-neutral-500 pointer-events-none"
            />
          </div>
        </div>
      </div>

      {/* Confirmed Visits Data Table */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-sm min-w-0 max-w-full w-full">
        <div className="w-full overflow-x-auto min-w-0 table-scroll-safe">
          <table className="w-full min-w-[56rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/80 text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider sticky top-0 z-10">
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 w-10 sm:w-12 whitespace-nowrap">{t("confirmVisitList.table.srNo")}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[7rem]">{t("confirmVisitList.table.appointment")}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[8rem]">{t("confirmVisitList.table.patient")}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[8rem]">{t("confirmVisitList.table.doctorDept")}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[9rem]">{t("confirmVisitList.table.dateTime")}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[5.5rem]">${t ? t('confirmVisitList.table.status') : 'Status'}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[6rem]">${t ? t('confirmVisitList.table.queueStatus') : 'Queue Status'}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 min-w-[7rem]">${t ? t('confirmVisitList.table.checkInTime') : 'Check-in Time'}</th>
                <th className="py-3 px-2 sm:py-3.5 sm:px-4 text-right min-w-[4.5rem] whitespace-nowrap">{t("confirmVisitList.table.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-[11px] sm:text-xs text-neutral-700 dark:text-neutral-300">
              {loading ? (
                // Loading Skeleton Rows
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-4">
                      <div className="h-3 bg-neutral-200 rounded w-8"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3 bg-neutral-200 rounded w-20 mb-1"></div>
                      <div className="h-2.5 bg-neutral-100 rounded w-14"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3 bg-neutral-200 rounded w-28 mb-1"></div>
                      <div className="h-2.5 bg-neutral-100 rounded w-16"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3 bg-neutral-200 rounded w-24 mb-1"></div>
                      <div className="h-2.5 bg-neutral-100 rounded w-20"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3 bg-neutral-200 rounded w-20 mb-1"></div>
                      <div className="h-2.5 bg-neutral-100 rounded w-16"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 bg-neutral-200 rounded-full w-16"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 bg-neutral-100 rounded-full w-16"></div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3 bg-neutral-200 rounded w-24"></div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="h-6 bg-neutral-200 rounded w-12 ml-auto"></div>
                    </td>
                  </tr>
                ))
              ) : visitsList.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan={9} className="py-12 px-4 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-2">
                      <div className="h-12 w-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-500 mb-1">
                        <User size={24} />
                      </div>
                      <h3 className="font-extrabold text-neutral-800 dark:text-neutral-200 text-sm">
                        {t("confirmVisitList.table.emptyTitle")}
                      </h3>
                      <p className="text-xs text-neutral-400 dark:text-neutral-500 max-w-[250px] mx-auto">
                        {t("confirmVisitList.table.emptySubtitle")}
                      </p>
                      {hasActiveFilters && (
                        <button
                          onClick={handleClearFilters}
                          className="mt-2 px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer w-full sm:w-auto"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                // Data Rows
                visitsList.map((item, index) => {
                  const statusBadgeClass = getStatusBadgeStyle(item.status);
                  const queueBadgeClass = getQueueStatusStyle(item.queue_status);
                  const srNo = (page - 1) * limit + index + 1;
                  return (
                    <tr
                      key={item.appointment_id}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-800/80 transition-colors"
                    >
                      {/* Sr No */}
                      <td className="py-4 px-4 text-center">
                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-500">{srNo}</span>
                      </td>

                      {/* Appointment Column */}
                      <td className="py-4 px-4">
                        <p className="font-extrabold text-neutral-900 dark:text-neutral-100">
                          {item.appointment_number || `#${item.appointment_id}`}
                        </p>
                      </td>

                      {/* Patient Column */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[10px] font-extrabold text-indigo-600 shrink-0">
                            {(item.patient_name || '?').charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-neutral-800 dark:text-neutral-200">
                              <ExpandableText text={item.patient_name || 'N/A'} maxLength={22} />
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Doctor & Department */}
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                            <ExpandableText text={item.doctor_name || 'N/A'} maxLength={22} />
                          </p>
                          <p className="text-[10px] text-indigo-600 font-medium">
                            <ExpandableText text={item.department_name || 'General'} maxLength={20} />
                          </p>
                        </div>
                      </td>

                      {/* Appointment Date & Time */}
                      <td className="py-4 px-4 font-semibold text-neutral-600 dark:text-neutral-500">
                        <div className="flex items-center gap-1">
                          <Clock size={11} className="text-neutral-400 dark:text-neutral-500" />
                          <span>
                            {formatDateDisplay(item.appointment_date)} · {formatTimeDisplay(item.appointment_time)}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4">
                        <span
                          className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${statusBadgeClass}`}
                        >
                          {item.status ? t(`status.${item.status.toLowerCase().replace(/_([a-z])/g, g => g[1].toUpperCase())}`, item.status) : t("confirmVisitList.status.confirmed")}
                        </span>
                      </td>

                      {/* Queue Status */}
                      <td className="py-4 px-4">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-lg ${queueBadgeClass}`}
                        >
                          {item.queue_status || t("confirmVisitList.status.notStarted")}
                        </span>
                      </td>

                      {/* Check-in Time */}
                      <td className="py-4 px-4 font-mono text-[11px] text-neutral-600 dark:text-neutral-500">
                        {formatDateTimeDisplay(item.check_in_time)}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <ViewActionButton
                            onClick={() => handleViewVisit(item)}
                            title={t("common.view")}
                            size={12}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Toolbar */}
        {!loading && totalItems > 0 && (
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={limit}
            onPageChange={handlePageChange}
          />
        )}
      </div>

      {/* Visit Details Drawer / Sheet */}
      <Sheet
        open={!!selectedVisit}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedVisit(null);
            setVisitDetail(null);
          }
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                <span className="font-extrabold text-xs text-neutral-800 dark:text-neutral-200 tracking-tight uppercase truncate">
                  Confirmed Visit Details & API Data
                </span>
              </div>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {viewLoading ? (
              <div className="flex flex-col items-center justify-center py-16 text-neutral-400 dark:text-neutral-500">
                <RefreshCw size={24} className="animate-spin text-indigo-500 mb-3" />
                <p className="text-xs font-semibold">
                  {t("confirmVisitList.details.fetching")}
                </p>
              </div>
            ) : (
              selectedVisit &&
              (() => {
                const item = selectedVisit;
                const detail = visitDetail || {};

                return (
                  <DetailViewBody showClose={false}>
                    <div className="space-y-6 text-neutral-800 dark:text-neutral-200 text-xs w-full min-w-0 overflow-x-hidden">
                      {/* Header Info */}
                      <div className="text-center pb-4 border-b border-neutral-100 dark:border-neutral-800 space-y-1 w-full min-w-0">
                        <h2 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-neutral-100 tracking-wider truncate px-2">
                          NEXACARE 360 HEALTHCARE
                        </h2>
                        <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-semibold uppercase tracking-widest">
                          Confirmed Visit Details
                        </p>
                        <div className="flex items-center justify-center gap-2 mt-1 flex-wrap px-2">
                          <span className="text-[10px] text-indigo-600 font-mono bg-indigo-50 px-2 py-0.5 rounded font-bold break-all text-center">
                            ${t ? t('confirmVisitList.details.apptNo') : 'Appt No'}: {item.appointment_number || `#${item.appointment_id}`}
                          </span>
                        </div>
                      </div>

                      <DetailViewGrid>
                        <DetailViewField
                          label={t("confirmVisitList.details.appointmentId")}
                          value={`#${item.appointment_id}`}
                          variant="mono"
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.appointmentNumber")}
                          value={item.appointment_number || 'N/A'}
                          variant="mono"
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.patientName")}
                          value={item.patient_name}
                          fullWidth
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.patientId")}
                          value={`#${item.patient_id}`}
                          variant="highlight"
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.doctorName")}
                          value={item.doctor_name}
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.departmentName")}
                          value={item.department_name}
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.appointmentDate")}
                          value={formatDateDisplay(item.appointment_date)}
                          variant="mono"
                        />
                        <DetailViewField
                          label={t("confirmVisitList.details.appointmentTime")}
                          value={formatTimeDisplay(item.appointment_time)}
                          variant="mono"
                        />
                        <DetailViewField
                          label={t("confirmVisitList.table.status")}
                          value={item.status ? t(`status.${item.status.toLowerCase().replace(/_([a-z])/g, g => g[1].toUpperCase())}`, item.status) : t("confirmVisitList.status.confirmed")}
                          variant="badge"
                          badgeActive={item.status?.toLowerCase() === 'confirmed' || item.status?.toLowerCase() === 'completed'}
                        />
                        <DetailViewField
                          label={t("confirmVisitList.table.queueStatus")}
                          value={item.queue_status || t("confirmVisitList.status.notStarted")}
                          variant="highlight"
                        />
                        <DetailViewField
                          label={t("confirmVisitList.table.checkInTime")}
                          value={formatDateTimeDisplay(item.check_in_time)}
                          variant="mono"
                          fullWidth
                        />
                      </DetailViewGrid>

                      {/* Clinical Notes & Symptoms */}
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-bold text-[10px] text-indigo-600 uppercase tracking-widest mb-1 border-b border-neutral-100 dark:border-neutral-800 pb-1">
                            Symptoms Presentation
                          </h4>
                          <p className="text-xs text-neutral-600 dark:text-neutral-500 bg-neutral-50 dark:bg-neutral-800 p-2.5 rounded-lg border border-neutral-100 dark:border-neutral-800 leading-relaxed">
                            {detail.symptoms || item.symptoms || t("confirmVisitList.details.noSymptoms")}
                          </p>
                        </div>

                        <div>
                          <h4 className="font-bold text-[10px] text-indigo-600 uppercase tracking-widest mb-1 border-b border-neutral-100 dark:border-neutral-800 pb-1">
                            Clinical Notes
                          </h4>
                          <div className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800 p-3 rounded-lg border border-neutral-100 dark:border-neutral-800 leading-relaxed whitespace-pre-wrap">
                            <ExpandableText
                              text={detail.notes || item.notes || t('confirmVisitList.details.noNotes')}
                              maxLength={100}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Verification Badge */}
                      <div className="pt-6 flex justify-between items-end border-t border-neutral-100 dark:border-neutral-800">
                        <div className="space-y-1">
                          <span className="inline-flex px-2.5 py-1 bg-emerald-50 border border-emerald-100 rounded-lg text-emerald-600 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                            <CheckCircle2 size={12} />
                            Verified API Record
                          </span>
                        </div>
                        <div className="text-center space-y-1">
                          <div className="w-32 border-b border-neutral-300 mx-auto h-8 flex items-center justify-center text-[10px] text-neutral-400 dark:text-neutral-500 italic">
                            NexaCare 360
                          </div>
                          <span className="block text-[9px] text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider">
                            Authorized Signature
                          </span>
                        </div>
                      </div>
                    </div>
                  </DetailViewBody>
                );
              })()
            )}
          </SheetBody>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 pt-4 mt-2">
            <button
              onClick={() => selectedVisit && handlePrintReport(selectedVisit)}
              className="w-full sm:w-auto px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-300 shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Printer size={12} className="shrink-0" />
              <span>{t("confirmVisitList.details.printBtn")}</span>
            </button>
            <button
              onClick={() => {
                setSelectedVisit(null);
                setVisitDetail(null);
              }}
              className="w-full sm:w-auto px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-600/10 cursor-pointer text-center"
            >
              Close
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
};
