import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  Search,
  Clock,
  User,
  ChevronLeft,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  X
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
import { Appointment, mapApiAppointmentToFrontend } from '../data/appointments';
import { PageHeader } from '@/components/layout/PageHeader';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Pagination } from '@/components/ui/Pagination';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import {
  listAppointmentsApi,
  listPatientsApi,
  listDoctorsApi,
  getPatientByIdApi,
  getDoctorByIdApi,
  getAppointmentByIdApi,
} from '../api/api';

const PAGE_SIZE = 20;

const parseListItems = (data: unknown): any[] => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const record = data as { items?: unknown[]; data?: unknown[] };
    if (Array.isArray(record.items)) return record.items;
    if (Array.isArray(record.data)) return record.data;
  }
  return [];
};

const resolvePersonName = (
  person: { first_name?: string; last_name?: string; full_name?: string; name?: string } | undefined,
  label: 'Patient' | 'Doctor',
  id?: string | number
): string => {
  if (person) {
    const fromParts = `${person.first_name || ''} ${person.last_name || ''}`.trim();
    const raw = fromParts || person.full_name || person.name || '';
    if (raw) {
      if (label === 'Doctor' && !raw.toLowerCase().startsWith('dr.')) {
        return `Dr. ${raw}`;
      }
      return raw;
    }
  }
  if (id && String(id) !== 'undefined') {
    return `${label} #${id}`;
  }
  return `Unknown ${label}`;
};

const resolveAppointmentDisplay = (
  appt: Appointment,
  patients: any[],
  doctors: any[]
): Appointment => {
  const patient = patients.find((p) => String(p.id) === String(appt.patientId));
  const doctor = doctors.find((d) => String(d.id) === String(appt.doctorId));

  const patientName = patient
    ? resolvePersonName(patient, 'Patient', appt.patientId)
    : appt.patientName && appt.patientName !== 'Unknown Patient'
      ? appt.patientName
      : resolvePersonName(undefined, 'Patient', appt.patientId);

  const doctorName = doctor
    ? resolvePersonName(doctor, 'Doctor', appt.doctorId)
    : appt.doctorName && appt.doctorName !== 'Unknown Doctor'
      ? appt.doctorName
      : resolvePersonName(undefined, 'Doctor', appt.doctorId);

  const specialty =
    doctor?.specialization ||
    appt.specialty ||
    'General Medicine';

  return { ...appt, patientName, doctorName, specialty };
};

const normalizeSearch = (value: string) => value.toLowerCase().trim();

const appointmentMatchesSearch = (
  appt: Appointment,
  query: string,
  patients: any[],
  doctors: any[]
): boolean => {
  const q = normalizeSearch(query);
  if (!q) return true;

  const patient = patients.find((p) => String(p.id) === String(appt.patientId));
  const doctor = doctors.find((d) => String(d.id) === String(appt.doctorId));

  const searchableFields = [
    appt.id,
    appt.patientId,
    appt.doctorId,
    appt.patientName,
    appt.doctorName,
    appt.specialty,
    appt.date,
    appt.time,
    appt.status,
    appt.notes,
    appt.symptoms,
    patient?.patient_code,
    patient?.phone,
    patient?.email,
    patient?.first_name,
    patient?.last_name,
    patient ? `${patient.first_name || ''} ${patient.last_name || ''}`.trim() : '',
    doctor?.first_name,
    doctor?.last_name,
    doctor?.email,
    doctor?.specialization,
    doctor ? `${doctor.first_name || ''} ${doctor.last_name || ''}`.trim() : '',
    `PT-${appt.patientId}`,
    `#${appt.id}`,
  ];

  return searchableFields.some((field) =>
    String(field ?? '').toLowerCase().includes(q)
  );
};

const ageFromDob = (dob?: string): string => {
  if (!dob) return 'N/A';
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return `${Math.max(0, age)} Yrs`;
};

const generateReportHtml = (appt: Appointment, pat: any, detail?: any): string => {
  const ageVal = detail?.age != null && detail?.age !== 0 ? `${detail.age} Yrs` : (pat ? ageFromDob(pat.dob) : 'N/A');
  const genderVal = pat?.gender || 'N/A';
  const phoneVal = pat?.phone || 'N/A';
  const codeVal = pat?.patient_code || `PT-${detail?.patient_id || appt.patientId}`;
  const apptNoVal = detail?.appointment_number || detail?.appointmentNumber || `#NCR-${appt.id}`;
  const tokenVal = detail?.token_number || detail?.tokenNumber || detail?.queue_token || 'N/A';
  const consultTypeVal = detail?.consultation_type || detail?.consultationType || detail?.appointment_type || 'OPD';
  const checkInVal = detail?.check_in_time ? new Date(detail.check_in_time).toLocaleString() : 'N/A';
  const checkOutVal = detail?.check_out_time ? new Date(detail.check_out_time).toLocaleString() : 'N/A';
  const symptomsVal = detail?.symptoms || appt.symptoms || 'No symptoms reported.';
  const notesVal = detail?.notes || appt.notes || 'No notes recorded.';
  const statusVal = detail?.appointment_status || detail?.appointmentStatus || appt.status;
  
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Clinical Visit Report - ${detail?.patient_name || appt.patientName}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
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
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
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
      letter-spacing: -0.025em;
      color: #0f172a;
    }
    .header h1 span {
      color: #4f46e5;
    }
    .header p {
      margin: 4px 0 0 0;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.1em;
      color: #64748b;
      text-transform: uppercase;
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
    .special-value {
      color: #4f46e5;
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
      font-family: inherit;
      margin-top: 6px;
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
    .signature-box {
      text-align: center;
    }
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
      body {
        background-color: transparent;
        padding: 0;
      }
      .report-card {
        border: none;
        box-shadow: none;
        padding: 0;
      }
    }
  </style>
</head>
<body>
  <div class="report-card">
    <div class="header">
      <h1>NEXACARE <span>360</span></h1>
      <p>AI-Optimized Healthcare Suite</p>
      <div class="ref-id">Report Ref ID: ${apptNoVal}</div>
    </div>
    
    <div class="section-title">Patient Profile</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Patient Name</div>
        <div class="info-value">${detail?.patient_name || appt.patientName}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Patient Code</div>
        <div class="info-value">${codeVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Age / Gender</div>
        <div class="info-value">${ageVal} / ${genderVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Contact Info</div>
        <div class="info-value">${phoneVal}</div>
      </div>
    </div>

    <div class="section-title">Visit & Queue Details</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Consulting Doctor</div>
        <div class="info-value">${appt.doctorName}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Specialty / Dept.</div>
        <div class="info-value special-value">${appt.specialty}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Consultation Type</div>
        <div class="info-value">${consultTypeVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Token Number</div>
        <div class="info-value">${tokenVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Scheduled Date & Time</div>
        <div class="info-value">${detail?.appointment_date || appt.date} @ ${detail?.appointment_time || appt.time}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Status</div>
        <div class="info-value">
          <span class="badge">${statusVal}</span>
        </div>
      </div>
      <div class="info-item">
        <div class="info-label">Check-In Time</div>
        <div class="info-value">${checkInVal}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Check-Out Time</div>
        <div class="info-value">${checkOutVal}</div>
      </div>
    </div>

    <div class="section-title">Symptoms Presentation</div>
    <div class="notes-box">${symptomsVal}</div>

    <div class="section-title">Clinical Notes & Prescriptions</div>
    <div class="notes-box">${notesVal}</div>

    <div class="footer">
      <div>
        <span class="badge">Verified API Record</span>
        <div style="font-size: 9px; color: #94a3b8; margin-top: 6px;">Generated: ${new Date().toLocaleString()}</div>
      </div>
      <div class="signature-box">
        <div class="signature-line"></div>
        <div class="signature-label">Authorized Signature</div>
      </div>
    </div>
  </div>
</body>
</html>`;
};

export const ConfirmVisitListPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, activeRole } = useApp();
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal View state & API Detail state
  const [selectedReportAppointment, setSelectedReportAppointment] = useState<Appointment | null>(null);
  const [appointmentDetail, setAppointmentDetail] = useState<any | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Lists for dropdown options
  const [dbPatients, setDbPatients] = useState<any[]>([]);
  const [dbDoctors, setDbDoctors] = useState<any[]>([]);

  const loggedInDoctorId = useMemo(() => {
    if (!currentUser || currentUser.role !== 'doctor') return null;
    const match = dbDoctors.find(
      (d) =>
        (d.email || '').toLowerCase() === (currentUser.email || '').toLowerCase() ||
        `${d.first_name} ${d.last_name}`.toLowerCase() === (currentUser.name || '').toLowerCase()
    );
    return match ? String(match.id) : null;
  }, [currentUser, dbDoctors]);

  const isDoctorAppointment = (appt: Appointment) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    const docId = String(appt.doctorId || '');
    if (loggedInDoctorId && docId === loggedInDoctorId) return true;

    const docObj = dbDoctors.find((d) => String(d.id) === docId);
    if (docObj && (docObj.email || '').toLowerCase() === (currentUser.email || '').toLowerCase()) {
      return true;
    }

    const docName = (appt.doctorName || '').toLowerCase();
    const curName = (currentUser.name || '').toLowerCase();
    if (
      docName &&
      (docName.includes(curName) || curName.includes(docName.replace('dr.', '').trim()))
    ) {
      return true;
    }

    return false;
  };

  // Load patient and doctor data for name mapping
  useEffect(() => {
    const loadLookupData = async () => {
      try {
        const [patRes, docRes] = await Promise.all([
          listPatientsApi({ page: 1, size: 1000 }),
          listDoctorsApi({ page: 1, size: 1000 }),
        ]);
        if (patRes?.success && patRes?.data) {
          setDbPatients(parseListItems(patRes.data));
        }
        if (docRes?.success && docRes?.data) {
          setDbDoctors(parseListItems(docRes.data));
        }
      } catch (err) {
        console.error('Failed to load lookup data:', err);
      }
    };
    loadLookupData();
  }, []);

  // Fetch missing patient/doctor records referenced by appointments
  useEffect(() => {
    if (appointmentsList.length === 0) return;

    const hydrateMissingLookups = async () => {
      const missingPatientIds = [
        ...new Set(
          appointmentsList
            .filter(
              (appt) =>
                appt.patientId &&
                String(appt.patientId) !== 'undefined' &&
                String(appt.patientId) !== '190' &&
                (!appt.patientName || appt.patientName === 'Unknown Patient') &&
                !dbPatients.some((p) => String(p.id) === String(appt.patientId))
            )
            .map((appt) => String(appt.patientId))
        ),
      ];

      const missingDoctorIds = [
        ...new Set(
          appointmentsList
            .filter(
              (appt) =>
                appt.doctorId &&
                String(appt.doctorId) !== 'undefined' &&
                String(appt.doctorId) !== '52' &&
                (!appt.doctorName || appt.doctorName === 'Unknown Doctor') &&
                !dbDoctors.some((d) => String(d.id) === String(appt.doctorId))
            )
            .map((appt) => String(appt.doctorId))
        ),
      ];

      if (missingPatientIds.length === 0 && missingDoctorIds.length === 0) return;

      const [patientResults, doctorResults] = await Promise.all([
        Promise.allSettled(missingPatientIds.map((id) => getPatientByIdApi(id))),
        Promise.allSettled(missingDoctorIds.map((id) => getDoctorByIdApi(id))),
      ]);

      const newPatients = patientResults
        .filter((res): res is PromiseFulfilledResult<any> => res.status === 'fulfilled')
        .map((res) => res.value?.data)
        .filter(Boolean);

      const newDoctors = doctorResults
        .filter((res): res is PromiseFulfilledResult<any> => res.status === 'fulfilled')
        .map((res) => res.value?.data)
        .filter(Boolean);

      if (newPatients.length > 0) {
        setDbPatients((prev) => {
          const existing = new Set(prev.map((p) => String(p.id)));
          return [...prev, ...newPatients.filter((p) => !existing.has(String(p.id)))];
        });
      }
      if (newDoctors.length > 0) {
        setDbDoctors((prev) => {
          const existing = new Set(prev.map((d) => String(d.id)));
          return [...prev, ...newDoctors.filter((d) => !existing.has(String(d.id)))];
        });
      }
    };

    hydrateMissingLookups();
  }, [appointmentsList, dbPatients, dbDoctors]);

  const handleRefresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const params: { page: number; size: number; doctor_id?: string } = {
        page: 1,
        size: 1000,
      };
      if (currentUser?.role === 'doctor' && loggedInDoctorId) {
        params.doctor_id = loggedInDoctorId;
      }

      const [res, patRes, docRes] = await Promise.all([
        listAppointmentsApi(params),
        listPatientsApi({ page: 1, size: 1000 }).catch(() => null),
        listDoctorsApi({ page: 1, size: 1000 }).catch(() => null),
      ]);

      if (patRes?.success && patRes?.data) {
        setDbPatients(parseListItems(patRes.data));
      }
      if (docRes?.success && docRes?.data) {
        setDbDoctors(parseListItems(docRes.data));
      }

      if (res?.success && res?.data) {
        const items = Array.isArray(res.data)
          ? res.data
          : res.data.items || [];
        const mapped = items.map((item: any) => mapApiAppointmentToFrontend(item));
        setAppointmentsList(mapped);
      } else {
        setError(res?.message || 'Failed to fetch confirmed visits.');
      }
    } catch (err: any) {
      setError(err?.message || 'An error occurred while fetching confirmed visits.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.role === 'doctor' && dbDoctors.length === 0) return;
    handleRefresh();
  }, [currentUser?.role, loggedInDoctorId, dbDoctors.length]);

  const enrichedAppointments = useMemo(
    () => appointmentsList.map((appt) => resolveAppointmentDisplay(appt, dbPatients, dbDoctors)),
    [appointmentsList, dbPatients, dbDoctors]
  );

  const confirmedVisits = useMemo(
    () => enrichedAppointments.filter((a) => a.status === 'Completed'),
    [enrichedAppointments]
  );

  const filteredAppointments = useMemo(() => {
    return confirmedVisits
      .filter((a) => isDoctorAppointment(a))
      .filter((a) => appointmentMatchesSearch(a, search, dbPatients, dbDoctors));
  }, [confirmedVisits, search, currentUser, loggedInDoctorId, dbDoctors, dbPatients]);

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / PAGE_SIZE));

  const paginatedAppointments = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredAppointments.slice(start, start + PAGE_SIZE);
  }, [filteredAppointments, page]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const handleViewAppointment = async (appt: Appointment) => {
    setSelectedReportAppointment(appt);
    setViewLoading(true);
    setAppointmentDetail(null);
    try {
      const res = await getAppointmentByIdApi(appt.id);
      const rawData = res?.data || res;
      const detailObj = (rawData && typeof rawData === 'object' && 'id' in rawData) 
        ? rawData 
        : (rawData?.data && typeof rawData.data === 'object' ? rawData.data : null);
      if (detailObj) {
        setAppointmentDetail(detailObj);
      }
    } catch (err) {
      console.warn('Failed to fetch appointment details from API:', err);
    } finally {
      setViewLoading(false);
    }
  };

  const handlePrintReport = (appt: Appointment) => {
    const pat = dbPatients.find((p) => String(p.id) === String(appt.patientId));
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const reportHtml = generateReportHtml(appt, pat, appointmentDetail);
    printWindow.document.write(reportHtml);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handleDownloadReport = (appt: Appointment) => {
    const pat = dbPatients.find((p) => String(p.id) === String(appt.patientId));
    const reportHtml = generateReportHtml(appt, pat, appointmentDetail);
    const blob = new Blob([reportHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NexaCare_Visit_Report_${(appt.patientName || 'Patient').replace(/\s+/g, '_')}_${appt.id}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-left relative font-sans">
      {/* Header Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(`/${activeRole}/appointments`)}
          className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-600 shadow-xs cursor-pointer shrink-0"
          title="Back to Appointments"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex-1">
          <PageHeader
            title="Confirm Visit List"
            subtitle="View and download reports for all confirmed visits from the Appointments page"
            action={
              <RefreshButton
                onRefresh={handleRefresh}
                loading={loading}
              />
            }
          />
        </div>
      </div>

      {/* Success/Error Banners */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-600 font-semibold">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-rose-500" />
            {error}
          </div>
          <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80 group">
          <Search size={14} className="absolute left-3.5 top-3.5 text-slate-500 transition-colors group-focus-within:text-indigo-400" />
          <input
            type="text"
            placeholder="Search patient, physician, specialty..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 outline-none rounded-xl text-xs transition-all bg-white border border-slate-200 text-slate-900 focus:border-indigo-500 placeholder-slate-400 shadow-sm"
          />
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-3 p-0.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Patients List Grid/Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">APPT ID</th>
                <th className="py-3.5 px-4">Patient</th>
                <th className="py-3.5 px-4">Doctor / Specialty</th>
                <th className="py-3.5 px-4">Schedule</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {loading && appointmentsList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-semibold">
                    <RefreshCw size={20} className="animate-spin mx-auto mb-2 text-indigo-500" />
                    Loading patient list...
                  </td>
                </tr>
              ) : filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-semibold">
                    <User size={20} className="mx-auto mb-2 text-slate-300" />
                    {search.trim()
                      ? `No visits match "${search.trim()}". Try another search term.`
                      : 'No confirmed visits yet. Confirm visits from the Appointments page.'}
                  </td>
                </tr>
              ) : (
                paginatedAppointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-4 font-extrabold text-slate-900">#{appt.id}</td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[10px] font-extrabold text-indigo-600">
                          {(appt.patientName || '?').charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800"><ExpandableText text={appt.patientName} maxLength={22} /></p>
                          <p className="text-[10px] text-slate-400">ID: {appt.patientId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div>
                        <p className="font-semibold text-slate-800"><ExpandableText text={appt.doctorName} maxLength={22} /></p>
                        <p className="text-[10px] text-indigo-600 font-medium"><ExpandableText text={appt.specialty} maxLength={20} /></p>
                      </div>
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Clock size={11} className="text-slate-400" />
                        {appt.date ? `${appt.date} · ` : ''}{appt.time}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full border ${
                        appt.status === 'Completed'
                          ? 'bg-emerald-50 border-emerald-100 text-emerald-600 font-bold'
                          : appt.status === 'Cancelled'
                          ? 'bg-rose-50 border-rose-100 text-rose-600 font-bold'
                          : 'bg-indigo-50 border-indigo-100 text-indigo-600 font-bold'
                      }`}>
                        {appt.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <ViewActionButton
                          onClick={() => handleViewAppointment(appt)}
                          title="View Report & API Details"
                          size={12}
                        />
                        <button
                          onClick={() => handleDownloadReport(appt)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-600 shadow-sm cursor-pointer inline-flex items-center gap-1 font-bold text-[10px]"
                          title="Download Report"
                        >
                          <Download size={12} />
                          Download
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && filteredAppointments.length > 0 && (
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filteredAppointments.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Report Sheet */}
      <Sheet open={!!selectedReportAppointment} onOpenChange={(open) => { if (!open) { setSelectedReportAppointment(null); setAppointmentDetail(null); } }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="font-extrabold text-xs text-slate-800 tracking-tight uppercase">Clinical Visit Report & API Details</span>
              </div>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {viewLoading ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <RefreshCw size={24} className="animate-spin text-indigo-500 mb-3" />
                <p className="text-xs font-semibold">Fetching appointment details from API...</p>
              </div>
            ) : selectedReportAppointment && (() => {
              const appt = selectedReportAppointment;
              const detail = appointmentDetail || {};
              const pat = dbPatients.find(p => String(p.id) === String(appt.patientId));

              const formatTimeStr = (str?: string) => {
                if (!str) return 'N/A';
                try {
                  const d = new Date(str);
                  if (isNaN(d.getTime())) return str;
                  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
                } catch {
                  return str;
                }
              };

              return (
                <DetailViewBody showClose={false}>
                <div className="space-y-6 text-slate-800 text-xs">
                  {/* Hospital Branding */}
                  <div className="text-center pb-4 border-b border-slate-100 space-y-1">
                    <h2 className="text-lg font-extrabold text-slate-900 tracking-wider">NEXACARE 360 AI HEALTHCARE</h2>
                    <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest">Medical Records & Patient Portal</p>
                    <div className="flex items-center justify-center gap-2 mt-1 flex-wrap">
                      <span className="text-[10px] text-slate-600 font-mono bg-slate-100 px-2 py-0.5 rounded font-semibold">Ref ID: #NCR-{appt.id}</span>
                      {(detail.appointment_number || detail.appointmentNumber) && (
                        <span className="text-[10px] text-indigo-600 font-mono bg-indigo-50 px-2 py-0.5 rounded font-bold">Appt No: {detail.appointment_number || detail.appointmentNumber}</span>
                      )}
                    </div>
                  </div>

                  <DetailViewGrid>
                    <DetailViewField label="Patient Name" value={detail.patient_name || detail.patientName || appt.patientName} fullWidth />
                    <DetailViewField label="Patient Code" value={pat?.patient_code || `PT-${detail.patient_id || appt.patientId}`} variant="highlight" />
                    <DetailViewField label="Age / Gender" value={`${detail.age != null && detail.age !== 0 ? `${detail.age} Yrs` : ageFromDob(pat?.dob)} / ${pat?.gender || 'N/A'}`} />
                    <DetailViewField label="Contact Info" value={pat?.phone || 'N/A'} variant="mono" />
                    <DetailViewField label="Consulting Doctor" value={appt.doctorName} />
                    <DetailViewField label="Specialization" value={appt.specialty} />
                    <DetailViewField label="Consultation Type" value={detail.consultation_type || detail.consultationType || detail.appointment_type || 'OPD'} />
                    <DetailViewField label="Token Number" value={detail.token_number || detail.tokenNumber || detail.queue_token || 'N/A'} variant="mono" />
                    <DetailViewField label="Scheduled Date & Time" value={`${detail.appointment_date || appt.date} · ${detail.appointment_time || appt.time}`} variant="mono" fullWidth />
                    <DetailViewField label="Check-In Time" value={formatTimeStr(detail.check_in_time || detail.checkInTime)} variant="mono" />
                    <DetailViewField label="Check-Out Time" value={formatTimeStr(detail.check_out_time || detail.checkOutTime)} variant="mono" />
                    <DetailViewField
                      label="Visit Status"
                      value={detail.appointment_status || detail.appointmentStatus || appt.status}
                      variant="badge"
                      badgeActive={(detail.appointment_status || appt.status) === 'Completed'}
                    />
                    {detail.queue_status && (
                      <DetailViewField label="Queue Status" value={detail.queue_status} variant="highlight" />
                    )}
                    {detail.reminder_sent != null && (
                      <DetailViewField label="Reminder Sent" value={detail.reminder_sent ? 'Yes' : 'No'} />
                    )}
                  </DetailViewGrid>

                  {/* Symptoms & Notes */}
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-bold text-[10px] text-indigo-600 uppercase tracking-widest mb-1 border-b border-slate-100 pb-1">Symptoms Presentation</h4>
                      <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                        {detail.symptoms || appt.symptoms || 'No symptoms specified.'}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-[10px] text-indigo-600 uppercase tracking-widest mb-1 border-b border-slate-100 pb-1">Clinical Notes & Prescriptions</h4>
                      <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100 leading-relaxed whitespace-pre-wrap">
                        <ExpandableText text={detail.notes || appt.notes || 'No notes available.'} maxLength={100} />
                      </div>
                    </div>

                    {detail.cancellation_reason && (
                      <div>
                        <h4 className="font-bold text-[10px] text-rose-600 uppercase tracking-widest mb-1 border-b border-slate-100 pb-1">Cancellation Reason</h4>
                        <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-100 leading-relaxed">
                          {detail.cancellation_reason}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Audit Timestamps */}
                  {(detail.created_at || detail.updated_at) && (
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex flex-wrap justify-between gap-2 text-[10px] text-slate-500 font-mono">
                      {detail.created_at && <span>Created: {formatTimeStr(detail.created_at)}</span>}
                      {detail.updated_at && <span>Updated: {formatTimeStr(detail.updated_at)}</span>}
                    </div>
                  )}

                  {/* Signature & Seal */}
                  <div className="pt-6 flex justify-between items-end border-t border-slate-100">
                    <div className="space-y-1">
                      <span className="inline-flex px-2.5 py-1 bg-emerald-50 border border-emerald-100 rounded-lg text-emerald-600 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                        <CheckCircle2 size={12} />
                        Verified API Record
                      </span>
                      <p className="text-[9px] text-slate-400">Generated on {new Date().toLocaleString()}</p>
                    </div>
                    <div className="text-center space-y-1">
                      <div className="w-32 border-b border-slate-300 mx-auto h-8 flex items-center justify-center text-[10px] text-slate-400 italic">
                        NexaCare 360 AI
                      </div>
                      <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-wider">Authorized Signature</span>
                    </div>
                  </div>
                </div>
                </DetailViewBody>
              );
            })()}
          </SheetBody>

          <div className="flex justify-end gap-3 pt-4">
            <button
              onClick={() => selectedReportAppointment && handlePrintReport(selectedReportAppointment)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer flex items-center gap-1.5"
            >
              <Printer size={12} />
              Print / Save PDF
            </button>
            <button
              onClick={() => { setSelectedReportAppointment(null); setAppointmentDetail(null); }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-600/10 cursor-pointer"
            >
              Close
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};
