import { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, X, Edit2, Trash2, FileText, ClipboardList, Upload, Loader2, Download } from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/Pagination';
import { useApp } from '@/context/AppContext';
import {
  uploadMedicalRecordApi,
  listMedicalRecordsApi,
  listPatientsApi,
  listDoctorsApi,
  listAppointmentsApi,
  downloadMedicalRecordReportApi,
  getMedicalRecordByIdApi,
  updateMedicalRecordApi,
  deleteMedicalRecordApi
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


interface MedicalRecord {
  id: string;
  patientName: string;
  diagnosis: string;
  treatmentNotes: string;
  reportsRef: string;
  createdDate: string;
  filePath?: string;
  reportTitle?: string;
  reportType?: string;
  patientId?: number;
  doctorId?: number | null;
  appointmentId?: number | null;
  symptoms?: string | null;
}

const parseListItems = (data: any): any[] => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === 'object') {
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.data)) return data.data;
  }
  return [];
};

const cleanString = (val: any): string => {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  return (str.toLowerCase() === 'null') ? '' : str;
};

export function MedicalRecordsPage() {
  const { t } = useTranslation();
  const { theme, currentUser } = useApp();
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);

  // Form Fields
  const [patientName, setPatientName] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [treatmentNotes, setTreatmentNotes] = useState('');
  const [reportsRef, setReportsRef] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  // API List/Loading states
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loadingRecordDetail, setLoadingRecordDetail] = useState(false);

  // New API Form Fields
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState('Medical Report');
  const [customReportType, setCustomReportType] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const PREDEFINED_REPORT_TYPES = useMemo(() => [
    'X-ray', 'Blood Test', 'MRI', 'CT Scan', 'Ultrasound', 'ECG', 'Medical Report', 'Lab Report', 'Prescription', 'Discharge Summary'
  ], []);

  const [allAppointmentsList, setAllAppointmentsList] = useState<any[]>([]);

  const loggedInDoctorId = useMemo(() => {
    if (!currentUser || currentUser.role !== 'doctor') return null;
    const curEmail = (currentUser.email || '').toLowerCase().trim();
    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();

    const match = doctorsList.find(
      (d) => {
        const dEmail = (d.email || '').toLowerCase().trim();
        if (curEmail && dEmail && curEmail === dEmail) return true;

        const dFullName = `${d.first_name || ''} ${d.last_name || ''}`.toLowerCase().replace(/^dr\.\s*/i, '').trim();
        if (curNameClean && dFullName && (dFullName === curNameClean || dFullName.includes(curNameClean) || curNameClean.includes(dFullName))) return true;

        const dNameClean = (d.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
        if (curNameClean && dNameClean && (dNameClean === curNameClean || dNameClean.includes(curNameClean) || curNameClean.includes(dNameClean))) return true;

        if (currentUser.id && String(d.id) === String(currentUser.id)) return true;
        if ((currentUser as any).doctor_id && String(d.id) === String((currentUser as any).doctor_id)) return true;

        return false;
      }
    );

    if (match) return String(match.id);
    return (currentUser as any).doctor_id ? String((currentUser as any).doctor_id) : currentUser.id ? String(currentUser.id) : null;
  }, [currentUser, doctorsList]);

  // Helper: check if an appointment belongs to the logged-in doctor
  const isAppointmentForDoctor = useCallback((a: any) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    const docId = String(a.doctor_id || a.doctorId || a.doctor?.id || '');
    if (loggedInDoctorId && docId && docId === String(loggedInDoctorId)) return true;
    if (currentUser.id && docId === String(currentUser.id)) return true;
    if ((currentUser as any).doctor_id && docId === String((currentUser as any).doctor_id)) return true;

    const curEmail = (currentUser.email || '').toLowerCase().trim();
    if (curEmail && a.doctor?.email && String(a.doctor.email).toLowerCase().trim() === curEmail) return true;

    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    const apptDocName = String(a.doctor_name || a.doctorName || a.doctor?.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    if (curNameClean && apptDocName && (apptDocName.includes(curNameClean) || curNameClean.includes(apptDocName))) return true;

    return false;
  }, [currentUser, loggedInDoctorId]);

  // Doctor Role: Filter patients list to show only patients with at least one COMPLETED appointment for logged-in doctor
  const filteredPatientsList = useMemo(() => {
    if (currentUser?.role !== 'doctor') {
      return patientsList;
    }

    const doctorCompletedPatientIds = new Set<string>();
    const doctorCompletedPatientNames = new Set<string>();
    const dynamicPatientsFromAppts: any[] = [];

    allAppointmentsList.forEach((a: any) => {
      if (!isAppointmentForDoctor(a)) return;

      const st = String(a.appointment_status || a.status || a.visit_status || a.visitStatus || '').trim().toLowerCase();
      const qSt = String(a.queue_status || a.queueStatus || a.token_status || a.tokenStatus || '').trim().toLowerCase();
      const notes = String(a.notes || a.case_notes || a.caseNotes || '').trim().toLowerCase();

      // STRICTLY INCLUDE COMPLETED QUEUE/APPOINTMENT STATUS ONLY
      const isCompleted =
        qSt === 'completed' ||
        qSt === 'done' ||
        qSt.includes('completed') ||
        st === 'completed' ||
        st === 'done' ||
        st === 'attended' ||
        st === 'visited' ||
        st === 'fulfilled' ||
        st === 'served' ||
        st.includes('completed') ||
        notes.includes('visit_status:completed') ||
        notes.includes('completed');

      if (!isCompleted) return;

      const patId = String(a.patient_id || a.patientId || a.patient?.id || '');
      if (patId) {
        doctorCompletedPatientIds.add(patId);
      }

      const patName = String(
        a.patient_name ||
        a.patientName ||
        (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
        ''
      ).toLowerCase().replace(/^patient\s*#/i, '').trim();

      if (patName) {
        doctorCompletedPatientNames.add(patName);
      }

      if (patId && !dynamicPatientsFromAppts.some((p: any) => String(p.id) === patId)) {
        const rawPatName =
          a.patient_name ||
          a.patientName ||
          (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
          `Patient #${patId}`;
        const parts = rawPatName.split(' ');
        dynamicPatientsFromAppts.push({
          id: patId,
          first_name: parts[0] || rawPatName,
          last_name: parts.slice(1).join(' ') || '',
          name: rawPatName,
        });
      }
    });

    const matchedFromMain = patientsList.filter((p: any) => {
      const pId = String(p.id);

      if (modalMode === 'edit' && selectedPatientId && String(selectedPatientId) === pId) {
        return true;
      }

      if (doctorCompletedPatientIds.has(pId)) {
        return true;
      }

      const pFullName = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().trim();
      const pName = (p.name || '').toLowerCase().trim();

      if (pFullName && doctorCompletedPatientNames.has(pFullName)) return true;
      if (pName && doctorCompletedPatientNames.has(pName)) return true;

      for (const name of doctorCompletedPatientNames) {
        if (pFullName && (pFullName.includes(name) || name.includes(pFullName))) return true;
        if (pName && (pName.includes(name) || name.includes(pName))) return true;
      }

      return false;
    });

    const existingIds = new Set(matchedFromMain.map((p: any) => String(p.id)));
    const extraPatients = dynamicPatientsFromAppts.filter((p: any) => !existingIds.has(String(p.id)));

    return [...matchedFromMain, ...extraPatients];
  }, [currentUser, isAppointmentForDoctor, patientsList, allAppointmentsList, selectedPatientId, modalMode]);

  const patientSelectOptions = useMemo(() => {
    return filteredPatientsList.map((p: any) => {
      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${p.id}`;
      return {
        value: String(p.id),
        label: name,
      };
    });
  }, [filteredPatientsList]);

  // Pre-fill doctor ID
  useEffect(() => {
    if (loggedInDoctorId) {
      setSelectedDoctorId(loggedInDoctorId);
    }
  }, [loggedInDoctorId]);

  // Fetch patient appointments for selected patient + logged-in doctor + COMPLETED status only
  useEffect(() => {
    setSelectedAppointmentId('');
    if (!selectedPatientId) {
      setAppointmentsList([]);
      return;
    }

    const fetchPatientAppointments = async () => {
      try {
        const params: any = { patient_id: Number(selectedPatientId) };
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          params.doctor_id = Number(loggedInDoctorId);
        }
        const res = await listAppointmentsApi(params);
        let items: any[] = [];
        if (res?.success && res?.data) {
          const data = res.data as any;
          items = parseListItems(data);
        }

        // If backend query returns empty with params, attempt fallback load from allAppointmentsList
        if (items.length === 0 && allAppointmentsList.length > 0) {
          items = allAppointmentsList.filter((a: any) => String(a.patient_id || a.patientId || '') === String(selectedPatientId));
        }

        // Filter: Selected Patient + Logged-in Doctor + Completed status ONLY
        const filtered = items.filter((a: any) => {
          if (String(a.patient_id || a.patientId || '') !== String(selectedPatientId)) return false;

          if (currentUser?.role === 'doctor' && !isAppointmentForDoctor(a)) {
            return false;
          }

          const st = String(a.appointment_status || a.status || a.visit_status || a.visitStatus || '').trim().toLowerCase();
          const qSt = String(a.queue_status || a.queueStatus || a.token_status || a.tokenStatus || '').trim().toLowerCase();
          const notes = String(a.notes || a.case_notes || a.caseNotes || '').trim().toLowerCase();

          const isCompleted =
            qSt === 'completed' ||
            qSt === 'done' ||
            qSt.includes('completed') ||
            st === 'completed' ||
            st === 'done' ||
            st === 'attended' ||
            st === 'visited' ||
            st === 'fulfilled' ||
            st === 'served' ||
            st.includes('completed') ||
            notes.includes('visit_status:completed') ||
            notes.includes('completed');

          return isCompleted;
        });

        setAppointmentsList(filtered);
        if (filtered.length > 0) {
          setSelectedAppointmentId(String(filtered[0].id));
        }
      } catch (err) {
        console.error('Failed to fetch patient appointments:', err);
      }
    };

    fetchPatientAppointments();
  }, [selectedPatientId, currentUser, loggedInDoctorId, isAppointmentForDoctor, allAppointmentsList]);

  // Confirmation
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string } | null>(null);
  const { toast } = useToast();

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (record: MedicalRecord) => {
    if (!record.reportsRef || record.reportsRef === '—' || !record.filePath) {
      showToast('No report document associated with this record', 'error');
      return;
    }
    setDownloadingId(record.id);
    try {
      // Real download for database records
      const dbId = record.id.replace('REC-', '');
      const blob = await downloadMedicalRecordReportApi(dbId);
      const downloadUrl = URL.createObjectURL(blob);
      const element = document.createElement("a");
      element.href = downloadUrl;
      element.download = record.reportsRef;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      URL.revokeObjectURL(downloadUrl);
      showToast('Document downloaded successfully', 'success');
    } catch (err) {
      console.error('Failed to download document:', err);
      showApiError(err, 'Failed to download medical document');
    } finally {
      setDownloadingId(null);
    }
  };

  const loadSelectorOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const apptParams: any = { page: 1, size: 1000 };
      if (currentUser?.role === 'doctor' && loggedInDoctorId) {
        apptParams.doctor_id = Number(loggedInDoctorId);
      }

      const [patientsRes, doctorsRes, appointmentsRes] = await Promise.allSettled([
        listPatientsApi({ page: 1, size: 1000 }),
        listDoctorsApi({ page: 1, size: 1000 }),
        listAppointmentsApi(apptParams)
      ]);

      if (patientsRes.status === 'fulfilled' && patientsRes.value?.success) {
        setPatientsList(parseListItems(patientsRes.value.data));
      }

      if (doctorsRes.status === 'fulfilled' && doctorsRes.value?.success) {
        setDoctorsList(parseListItems(doctorsRes.value.data));
      }

      let appts: any[] = [];
      if (appointmentsRes.status === 'fulfilled' && appointmentsRes.value?.success) {
        appts = parseListItems(appointmentsRes.value.data);
      }
      if (appts.length === 0) {
        try {
          const fallbackRes = await listAppointmentsApi({ page: 1, size: 1000 });
          if (fallbackRes?.success && fallbackRes?.data) {
            appts = parseListItems(fallbackRes.data);
          }
        } catch (e) { }
      }
      setAllAppointmentsList(appts);
    } catch (err) {
      console.error('Error loading selector options:', err);
    } finally {
      setLoadingOptions(false);
    }
  }, [currentUser, loggedInDoctorId]);

  const fetchRecords = useCallback(async () => {
    setLoadingRecords(true);
    try {
      const res = await listMedicalRecordsApi({
        page: pagination.page,
        size: pagination.size,
      });
      if (res?.success && res?.data) {
        const data = res.data;
        const backendItems = parseListItems(data);
        const mappedBackend: MedicalRecord[] = backendItems.map((r: any) => ({
          id: `REC-${r.id}`,
          patientName: cleanString(r.patient_name) || `Patient #${r.patient_id}`,
          diagnosis: cleanString(r.diagnosis) || '—',
          treatmentNotes: cleanString(r.notes) || '—',
          reportsRef: cleanString(r.file_name) || '—',
          createdDate: r.created_at ? r.created_at.split('T')[0] : '—',
          filePath: cleanString(r.file_path),
          reportTitle: cleanString(r.report_title),
          reportType: cleanString(r.report_type),
          patientId: r.patient_id,
          doctorId: r.doctor_id,
          appointmentId: r.appointment_id,
          symptoms: cleanString(r.symptoms)
        }));

        setRecords(mappedBackend);
        setPagination((prev) => ({
          ...prev,
          page: data.page ?? prev.page,
          size: data.size ?? prev.size,
          total: data.total ?? 0,
          pages: data.pages ?? 1,
        }));
      } else {
        setRecords([]);
        setPagination((prev) => ({ ...prev, total: 0, pages: 1 }));
      }
    } catch (err) {
      console.error('Failed to load medical records:', err);
      setRecords([]);
      setPagination((prev) => ({ ...prev, total: 0, pages: 1 }));
    } finally {
      setLoadingRecords(false);
    }
  }, [pagination.page, pagination.size]);

  useEffect(() => {
    loadSelectorOptions();
  }, [loadSelectorOptions]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        r.patientName.toLowerCase().includes(q) ||
        r.diagnosis.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery]);

  const resetForm = () => {
    setPatientName('');
    setDiagnosis('');
    setSymptoms('');
    setTreatmentNotes('');
    setReportsRef('');
    setSelectedPatientId('');
    setSelectedDoctorId(loggedInDoctorId || '');
    setSelectedAppointmentId('');
    setReportTitle('');
    setReportType('Medical Report');
    setCustomReportType('');
    setSelectedFile(null);
    setUploadProgress(0);
    setFormErrors({});
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    resetForm();

    if (loggedInDoctorId) {
      setSelectedDoctorId(loggedInDoctorId);
    }

    setShowFormModal(true);
  };

  const openEditModal = (r: MedicalRecord) => {
    setModalMode('edit');
    setEditingId(r.id);
    setPatientName(r.patientName);
    setDiagnosis(r.diagnosis);
    setSymptoms(r.symptoms || '');
    setTreatmentNotes(r.treatmentNotes);
    setReportsRef(r.reportsRef === '—' ? '' : r.reportsRef);
    setSelectedPatientId(r.patientId ? String(r.patientId) : '');
    setSelectedDoctorId(r.doctorId ? String(r.doctorId) : '');
    setSelectedAppointmentId(r.appointmentId ? String(r.appointmentId) : '');
    setReportTitle(r.reportTitle || '');

    const rType = r.reportType || 'Medical Report';
    if (PREDEFINED_REPORT_TYPES.includes(rType)) {
      setReportType(rType);
      setCustomReportType('');
    } else {
      setReportType('Other');
      setCustomReportType(rType);
    }

    setSelectedFile(null);
    setFormErrors({});
    setShowFormModal(true);
  };

  const selectedRecordDoctorName = useMemo(() => {
    if (!selectedRecord || !(selectedRecord as any).doctorId) return '';
    const docId = String((selectedRecord as any).doctorId);
    const doc = doctorsList.find(d => String(d.id) === docId);
    return doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : `Doctor #${docId}`;
  }, [selectedRecord, doctorsList]);

  const openViewModal = async (r: MedicalRecord) => {
    setSelectedRecord(r);
    setShowViewModal(true);
    setLoadingRecordDetail(true);
    try {
      const dbId = r.id.replace('REC-', '');
      const res = await getMedicalRecordByIdApi(dbId);
      if (res?.success && res?.data) {
        const d = res.data;
        const detailedRecord: MedicalRecord & { symptoms?: string | null; doctorId?: number | null; patientId?: number } = {
          id: `REC-${d.id}`,
          patientName: cleanString(d.patient_name) || `Patient #${d.patient_id}`,
          diagnosis: cleanString(d.diagnosis) || '—',
          treatmentNotes: cleanString(d.notes) || '—',
          reportsRef: cleanString(d.file_name) || '—',
          createdDate: d.created_at ? d.created_at.split('T')[0] : '—',
          filePath: cleanString(d.file_path),
          symptoms: cleanString(d.symptoms),
          doctorId: d.doctor_id || null,
          patientId: d.patient_id,
          reportTitle: cleanString(d.report_title),
          reportType: cleanString(d.report_type)
        };
        setSelectedRecord(detailedRecord);
      }
    } catch (err) {
      console.error('Failed to load medical record details:', err);
    } finally {
      setLoadingRecordDetail(false);
    }
  };

  const validateForm = () => {
    const errors: Record<string, string | undefined> = {};

    if (modalMode === 'add') {
      if (!selectedPatientId) {
        errors.patientName = 'Patient selection is required.';
      }
      if (!selectedAppointmentId) {
        errors.appointment = 'Appointment selection is required.';
      }
      if (!selectedDoctorId) {
        errors.doctor = 'Doctor selection is required.';
      }
    } else {
      if (!patientName.trim()) {
        errors.patientName = 'Patient name is required.';
      } else if (!/^[a-zA-Z\s.-]+$/.test(patientName.trim())) {
        errors.patientName = 'Patient name must contain letters and spaces only.';
      }
    }

    if (modalMode === 'add') {
      if (!diagnosis.trim()) {
        errors.diagnosis = 'Diagnosis is required.';
      }
    }

    if (reportType === 'Other' && !customReportType.trim()) {
      errors.reportType = 'Report type name is required when choosing Other.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (modalMode === 'add') {
      setSubmitting(true);
      setUploadProgress(0);
      try {
        const formData = new FormData();
        formData.append('patient_id', String(selectedPatientId));
        formData.append('appointment_id', String(selectedAppointmentId));
        formData.append('doctor_id', String(selectedDoctorId));
        formData.append('diagnosis', diagnosis.trim());
        formData.append('symptoms', symptoms.trim());
        formData.append('report_title', reportTitle.trim());
        formData.append('report_type', reportType === 'Other' ? customReportType.trim() : reportType.trim());
        formData.append('notes', treatmentNotes.trim());

        if (selectedFile) {
          formData.append('file', selectedFile);
        }

        const res = await uploadMedicalRecordApi(formData, (ev) => {
          if (ev.total) {
            setUploadProgress(Math.round((ev.loaded * 100) / ev.total));
          }
        });

        if (res?.success && res?.data) {
          const apiRecord = res.data;
          const newRecord: MedicalRecord = {
            id: `REC-${apiRecord.id}`,
            patientName: cleanString(apiRecord.patient_name) || patientName || `Patient #${apiRecord.patient_id}`,
            diagnosis: cleanString(apiRecord.diagnosis) || diagnosis.trim(),
            treatmentNotes: cleanString(apiRecord.notes) || treatmentNotes.trim(),
            reportsRef: cleanString(apiRecord.file_name) || reportsRef || '—',
            createdDate: apiRecord.created_at ? apiRecord.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
            filePath: cleanString(apiRecord.file_path),
            symptoms: cleanString(apiRecord.symptoms) || symptoms.trim(),
            reportTitle: cleanString(apiRecord.report_title) || reportTitle.trim(),
            reportType: cleanString(apiRecord.report_type) || (reportType === 'Other' ? customReportType.trim() : reportType.trim())
          };
          setRecords(prev => [newRecord, ...prev]);
          showToast(res.message || 'Medical record and report uploaded successfully', 'success');
          setShowFormModal(false);
          resetForm();
        } else {
          showToast(res?.message || 'Failed to upload medical record', 'error');
        }
      } catch (err) {
        showApiError(err);
      } finally {
        setSubmitting(false);
        setUploadProgress(0);
      }
    } else if (editingId) {
      setSubmitting(true);
      setUploadProgress(0);
      try {
        const dbId = editingId.replace('REC-', '');
        const formData = new FormData();
        formData.append('report_title', reportTitle.trim());
        formData.append('report_type', reportType === 'Other' ? customReportType.trim() : reportType.trim());
        formData.append('diagnosis', diagnosis.trim());
        formData.append('symptoms', symptoms.trim());
        formData.append('notes', treatmentNotes.trim());

        if (selectedFile) {
          formData.append('file', selectedFile);
        }

        const res = await updateMedicalRecordApi(dbId, formData);

        if (res?.success && res?.data) {
          const apiRecord = res.data;
          setRecords(prev =>
            prev.map(r =>
              r.id === editingId
                ? {
                  ...r,
                  patientName: cleanString(apiRecord.patient_name) || patientName || `Patient #${apiRecord.patient_id}`,
                  diagnosis: cleanString(apiRecord.diagnosis) || diagnosis.trim(),
                  treatmentNotes: cleanString(apiRecord.notes) || treatmentNotes.trim(),
                  reportsRef: cleanString(apiRecord.file_name) || reportsRef || '—',
                  filePath: cleanString(apiRecord.file_path),
                  reportTitle: cleanString(apiRecord.report_title) || reportTitle.trim(),
                  reportType: cleanString(apiRecord.report_type) || (reportType === 'Other' ? customReportType.trim() : reportType.trim()),
                  patientId: apiRecord.patient_id,
                  doctorId: apiRecord.doctor_id,
                  appointmentId: apiRecord.appointment_id,
                  symptoms: cleanString(apiRecord.symptoms) || symptoms.trim()
                }
                : r
            )
          );
          showToast(res.message || 'Medical record updated successfully', 'success');
          setShowFormModal(false);
          resetForm();
        } else {
          showToast(res?.message || 'Failed to update medical record', 'error');
        }
      } catch (err) {
        showApiError(err);
      } finally {
        setSubmitting(false);
      }
    }
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const dbId = deleteConfirm.id.replace('REC-', '');
      const res = await deleteMedicalRecordApi(dbId);
      if (res?.success) {
        setRecords(prev => prev.filter(r => r.id !== deleteConfirm.id));
        showToast(res.message || 'Medical record deleted successfully', 'success');
      } else {
        showToast(res?.message || 'Failed to delete medical record', 'error');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setDeleteConfirm(null);
    }
  };



  return (
    <ResponsiveLayout className="space-y-6 text-neutral-800 dark:text-white" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-neutral-200 dark:border-white/10 pb-4">
        <div>
          <PageHeader title={t('medicalRecords.pageTitle')} />
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">
            {t('medicalRecords.pageSubtitle')}
          </p>
        </div>
        <RefreshButton
          onRefresh={async () => {
            await loadSelectorOptions();
            await fetchRecords();
          }}
          loading={loadingOptions || loadingRecords}
        />
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
          <Input
            className="pl-10 bg-neutral-50 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
            placeholder={t('medicalRecords.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          onClick={openAddModal}
          className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto"
        >
          <Plus size={14} className="mr-1" /> {t('medicalRecords.uploadRecord')}
        </Button>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
          {t('medicalRecords.showingText')} <span className="font-bold text-neutral-800 dark:text-white">{filteredRecords.length}</span> {t('medicalRecords.ofText')}{' '}
          <span className="font-bold text-neutral-800 dark:text-white">{pagination.total}</span> {t('medicalRecords.recordsText')}
        </p>
        <p className="text-xs text-neutral-400 dark:text-neutral-500 font-mono">
          {t('medicalRecords.pageText')} {pagination.page} / {pagination.pages}
        </p>
      </div>

      {/* List/Table */}
      <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
        {loadingRecords && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-[#0b0f19]/70 backdrop-blur-xs z-10">
            <Loader2 className="animate-spin text-cyan-600" size={32} />
          </div>
        )}
        <AISmartTable
          title=""
          columns={[
            { key: 'patientName', label: t('medicalRecords.table.patientName') },
            { key: 'diagnosis', label: t('medicalRecords.table.diagnosis') },
            {
              key: 'treatmentNotes',
              label: t('medicalRecords.table.treatmentNotes'),
              render: (row: MedicalRecord) => (
                <span className="truncate max-w-[200px] block text-neutral-600 dark:text-neutral-300" title={row.treatmentNotes}>
                  {row.treatmentNotes}
                </span>
              )
            },
            { key: 'createdDate', label: t('medicalRecords.table.date') },
            {
              key: 'actions',
              label: t('medicalRecords.table.actions'),
              render: (row: MedicalRecord) => (
                <div className="flex items-center gap-2">
                  <ViewActionButton
                    onClick={() => openViewModal(row)}
                    title={t('medicalRecords.actions.viewDetails')}
                    size={14}
                  />
                  <button
                    onClick={() => openEditModal(row)}
                    className="p-1 text-neutral-500 hover:text-cyan-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title={t('medicalRecords.actions.edit')}
                  >
                    <Edit2 size={14} />
                  </button>
                  {row.reportsRef && row.reportsRef !== '—' && (
                    <button
                      onClick={() => handleDownload(row)}
                      disabled={downloadingId === row.id}
                      className="p-1 text-neutral-500 hover:text-emerald-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title={t('medicalRecords.actions.download')}
                    >
                      {downloadingId === row.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Download size={14} />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => setDeleteConfirm({ id: row.id, label: `Record for ${row.patientName}` })}
                    className="p-1 text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title={t('medicalRecords.actions.delete')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            }
          ]}
          data={filteredRecords}
          hidePagination
        />
        {filteredRecords.length === 0 && !loadingRecords && (
          <div className="p-8 text-center text-neutral-500 dark:text-neutral-400">
            <ClipboardList className="mx-auto mb-2 text-neutral-300 dark:text-neutral-600" size={32} />
            <p className="text-sm font-semibold">{t('medicalRecords.noRecordsFound')}</p>
            <p className="text-xs mt-1">{t('medicalRecords.noRecordsDescription')}</p>
          </div>
        )}
        {pagination.total > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            pageSize={pagination.size}
            onPageChange={(newPage) => setPagination((p) => ({ ...p, page: newPage }))}
            onPageSizeChange={(newSize) => setPagination((p) => ({ ...p, page: 1, size: newSize }))}
            className="border-t border-neutral-100 dark:border-white/5"
          />
        )}
      </div>


      {/* Add/Edit Sheet */}
      <Sheet open={showFormModal} onOpenChange={(open) => { if (!open) setShowFormModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <FileText className="text-cyan-600 dark:text-cyan-400" />
                {modalMode === 'add' ? t('medicalRecords.uploadRecordTitle') : t('medicalRecords.editRecordTitle')}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {modalMode === 'add' ? (
                <>
                  <div>
                    <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                      Patient Name <span className="text-rose-600">*</span>
                    </label>
                    <SearchableSelect
                      options={patientSelectOptions}
                      value={selectedPatientId}
                      onChange={(val) => {
                        setSelectedPatientId(val);
                        const pat = filteredPatientsList.find(p => String(p.id) === val);
                        if (pat) {
                          setPatientName(`${pat.first_name || ''} ${pat.last_name || ''}`.trim() || pat.name || '');
                        } else {
                          setPatientName('');
                        }
                      }}
                      placeholder="Select Patient"
                      searchPlaceholder="Search patient by name..."
                      className="w-full text-xs"
                    />
                    {formErrors.patientName && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.patientName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Appointment <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={selectedAppointmentId}
                        onChange={(e) => setSelectedAppointmentId(e.target.value)}
                        className={`w-full h-10 rounded-xl bg-neutral-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 ${formErrors.appointment ? 'border-rose-400' : 'border-neutral-200'
                          }`}
                        required
                      >
                        <option value="">Select Appointment</option>
                        {appointmentsList.map((a) => {
                          const datePart = a.appointment_date ? a.appointment_date.split('T')[0] : a.date || '';
                          const timePart = a.appointment_time || a.time || '';
                          const displayLabel = timePart ? `${datePart} - ${timePart}` : datePart;
                          return (
                            <option key={a.id} value={a.id}>
                              {displayLabel || 'N/A'}
                            </option>
                          );
                        })}
                      </select>
                      {formErrors.appointment && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.appointment}</p>
                      )}
                      {selectedPatientId && appointmentsList.length === 0 && (
                        <p className="text-amber-600 text-[10px] mt-0.5">No appointments found for this patient.</p>
                      )}
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Doctor <span className="text-rose-600">*</span>
                      </label>
                      <Input
                        type="text"
                        value={(() => {
                          const doc = doctorsList.find(d => String(d.id) === String(selectedDoctorId));
                          if (doc) {
                            return `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() || doc.name;
                          }
                          return currentUser?.name ? `Dr. ${currentUser.name}` : '';
                        })()}
                        className="bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400 cursor-not-allowed font-medium"
                        disabled
                        readOnly
                      />
                      {formErrors.doctor && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.doctor}</p>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Patient Name
                  </label>
                  <Input
                    value={patientName}
                    disabled
                    className="bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 cursor-not-allowed font-medium"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Report Title
                  </label>
                  <Input
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    className="bg-neutral-50 border-neutral-200"
                    placeholder="e.g. Throat X-ray"
                  />
                </div>

                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Report Type
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white"
                  >
                    <option value="">Select Type</option>
                    <option value="X-ray">X-ray</option>
                    <option value="Blood Test">Blood Test</option>
                    <option value="MRI">MRI</option>
                    <option value="CT Scan">CT Scan</option>
                    <option value="Ultrasound">Ultrasound</option>
                    <option value="ECG">ECG</option>
                    <option value="Medical Report">Medical Report</option>
                    <option value="Lab Report">Lab Report</option>
                    <option value="Prescription">Prescription</option>
                    <option value="Discharge Summary">Discharge Summary</option>
                    <option value="Other">Other</option>
                  </select>
                  {reportType === 'Other' && (
                    <div className="mt-2">
                      <Input
                        value={customReportType}
                        onChange={(e) => setCustomReportType(e.target.value)}
                        className={`bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 ${formErrors.reportType ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                        placeholder="Enter report type name"
                      />
                      {formErrors.reportType && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.reportType}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Diagnosis {modalMode === 'add' && <span className="text-rose-600">*</span>}
                  </label>
                  <Input
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className={`bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 ${formErrors.diagnosis ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    placeholder="e.g. Essential Hypertension"
                    required={modalMode === 'add'}
                  />
                  {formErrors.diagnosis && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.diagnosis}</p>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Symptoms
                  </label>
                  <Input
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    className="bg-neutral-50 border-neutral-200"
                    placeholder="e.g. Cough, Fever, Nausea"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Reports / Documents Reference
                </label>
                <div className="flex flex-col gap-2">
                  {reportsRef ? (
                    <div className="flex items-center justify-between bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300 min-w-0">
                        <FileText size={16} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                        <span className="truncate font-semibold">{reportsRef}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReportsRef('');
                          setSelectedFile(null);
                        }}
                        className="p-1 hover:bg-neutral-200 dark:hover:bg-white/10 text-rose-500 rounded-lg transition-colors cursor-pointer"
                        title="Remove File"
                        disabled={submitting}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="relative group flex flex-col items-center justify-center border-2 border-dashed border-neutral-200 dark:border-white/10 rounded-xl p-4 bg-neutral-50 hover:bg-neutral-100/50 dark:bg-white/[0.02] dark:hover:bg-white/[0.04] transition-colors cursor-pointer text-center">
                      <input
                        type="file"
                        id="reports-file-upload"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setSelectedFile(file);
                            setReportsRef(file.name);
                            if (!reportTitle && modalMode === 'add') {
                              const titleWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
                              setReportTitle(titleWithoutExt);
                            }
                          }
                        }}
                        disabled={submitting}
                      />
                      <Upload size={20} className="text-neutral-400 mb-1" />
                      <span className="text-neutral-600 dark:text-neutral-400 font-semibold text-[10px]">
                        Choose file or drag & drop here
                      </span>
                      <span className="text-neutral-400 text-[9px] mt-0.5">
                        PDF, PNG, JPG, or DOC (Max 10MB)
                      </span>
                    </div>
                  )}
                  {submitting && uploadProgress > 0 && (
                    <div className="w-full bg-neutral-150 rounded-full h-1.5 mt-2 overflow-hidden">
                      <div
                        className="bg-cyan-600 h-1.5 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                      <span className="text-[10px] text-neutral-500 mt-1 block text-right font-medium">
                        Uploading: {uploadProgress}%
                      </span>
                    </div>
                  )}
                </div>
              </div>



              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Treatment Notes
                </label>
                <textarea
                  value={treatmentNotes}
                  onChange={(e) => setTreatmentNotes(e.target.value)}
                  className={`w-full min-h-[90px] rounded-xl bg-neutral-50 border p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 ${formErrors.treatmentNotes ? 'border-rose-400' : 'border-neutral-200'
                    }`}
                  placeholder="Describe diagnostic outcome, medicines prescribed, and recovery steps..."
                  disabled={submitting}
                />
                {formErrors.treatmentNotes && (
                  <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.treatmentNotes}</p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowFormModal(false)}
                  className="border-neutral-200 text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-1.5"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    modalMode === 'add' ? 'Save' : 'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* View Details Sheet */}
      <Sheet open={showViewModal && !!selectedRecord} onOpenChange={(open) => { if (!open) setShowViewModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <FileText className="text-cyan-600 dark:text-cyan-400" />
                Medical Record Detail
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedRecord && (
              <DetailViewBody onClose={() => setShowViewModal(false)}>
                <DetailViewGrid>
                  <DetailViewField label="Patient Name" value={selectedRecord.patientName} fullWidth />
                  <DetailViewField label="Record ID" value={selectedRecord.id} variant="highlight" />
                  {selectedRecordDoctorName && (
                    <DetailViewField label="Doctor" value={selectedRecordDoctorName} fullWidth />
                  )}
                  <DetailViewField label="Created Date" value={selectedRecord.createdDate} variant="mono" fullWidth />
                  {selectedRecord.reportTitle && (
                    <DetailViewField label="Report Title" value={selectedRecord.reportTitle} />
                  )}
                  {selectedRecord.reportType && (
                    <DetailViewField label="Report Type" value={selectedRecord.reportType} />
                  )}
                </DetailViewGrid>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Diagnosis</span>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">{selectedRecord.diagnosis}</p>
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Symptoms</span>
                  <p className="text-sm font-semibold text-neutral-900">{selectedRecord.symptoms || '—'}</p>
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Reports / Documents Reference</span>
                  <p className="text-neutral-800 dark:text-neutral-200 font-medium">{selectedRecord.reportsRef || 'No associated documents reference.'}</p>
                </div>

                <div className="space-y-1 border-t border-neutral-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Treatment Notes</span>
                  <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line bg-neutral-50 dark:bg-white/5 p-3 rounded-lg border border-neutral-100 dark:border-white/5">
                    {selectedRecord.treatmentNotes}
                  </p>
                </div>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete Medical Record"
        description="Are you sure you want to delete this medical record profile? This profile will be permanently removed."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

    </ResponsiveLayout>
  );
}
