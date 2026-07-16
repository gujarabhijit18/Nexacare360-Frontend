import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, X, Edit2, Trash2, Eye, FileText, ClipboardList, AlertCircle, Upload, Loader2, Download, RefreshCw } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/Pagination';
import { useApp } from '@/context/AppContext';
import {
  uploadMedicalRecordApi,
  listMedicalRecordsApi,
  listPatientsApi,
  listDoctorsApi,
  listAppointmentsApi,
  getApiErrorMessage,
  downloadMedicalRecordReportApi,
  getMedicalRecordByIdApi,
  updateMedicalRecordApi,
  deleteMedicalRecordApi
} from '@/api/api';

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

  const loggedInDoctorId = useMemo(() => {
    if (!currentUser || currentUser.role !== 'doctor') return null;
    const match = doctorsList.find(
      (d) =>
        (d.email || '').toLowerCase() === (currentUser.email || '').toLowerCase() ||
        `${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase() === (currentUser.name || '').toLowerCase() ||
        (d.name || '').toLowerCase() === (currentUser.name || '').toLowerCase()
    );
    return match ? String(match.id) : null;
  }, [currentUser, doctorsList]);

  // Pre-fill doctor ID
  useEffect(() => {
    if (loggedInDoctorId) {
      setSelectedDoctorId(loggedInDoctorId);
    }
  }, [loggedInDoctorId]);

  // Fetch patient appointments
  useEffect(() => {
    setSelectedAppointmentId('');
    if (!selectedPatientId) {
      setAppointmentsList([]);
      return;
    }

    const fetchPatientAppointments = async () => {
      try {
        const res = await listAppointmentsApi({ patient_id: Number(selectedPatientId) });
        if (res?.success && res?.data) {
          const data = res.data as any;
          const items = Array.isArray(data) ? data : (data.items || data.data || []);
          setAppointmentsList(items);
          if (items.length > 0) {
            setSelectedAppointmentId(String(items[0].id));
          }
        }
      } catch (err) {
        console.error('Failed to fetch patient appointments:', err);
      }
    };

    fetchPatientAppointments();
  }, [selectedPatientId]);

  // Confirmation & Toast
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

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
      showToast(getApiErrorMessage(err) || 'Failed to download medical document', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadSelectorOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const [patientsRes, doctorsRes] = await Promise.allSettled([
        listPatientsApi({ page: 1, size: 1000 }),
        listDoctorsApi({ page: 1, size: 1000 })
      ]);

      if (patientsRes.status === 'fulfilled' && patientsRes.value?.success) {
        setPatientsList(parseListItems(patientsRes.value.data));
      }

      if (doctorsRes.status === 'fulfilled' && doctorsRes.value?.success) {
        setDoctorsList(parseListItems(doctorsRes.value.data));
      }
    } catch (err) {
      console.error('Error loading selector options:', err);
    } finally {
      setLoadingOptions(false);
    }
  }, []);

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
          page: data.page || 1,
          size: data.size || 20,
          total: data.total || 0,
          pages: data.pages || 1,
        }));
      } else {
        setRecords([]);
      }
    } catch (err) {
      console.error('Failed to load medical records:', err);
      setRecords([]);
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
        showToast(getApiErrorMessage(err), 'error');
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
        showToast(getApiErrorMessage(err), 'error');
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
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };



  return (
    <div className="space-y-6 text-slate-800">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Medical Records
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Maintain and review comprehensive patient medical files
          </p>
        </div>
        <button
          onClick={() => {
            loadSelectorOptions();
            fetchRecords();
          }}
          disabled={loadingOptions || loadingRecords}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={12} className={(loadingOptions || loadingRecords) ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
            placeholder="Search by patient name or diagnosis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          onClick={openAddModal}
          className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto"
        >
          <Plus size={14} className="mr-1" /> Add Record
        </Button>
      </div>

      {/* List/Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <AISmartTable
          title=""
          columns={[
            { key: 'patientName', label: 'Patient Name' },
            { key: 'diagnosis', label: 'Diagnosis' },
            {
              key: 'treatmentNotes',
              label: 'Treatment Notes',
              render: (row: MedicalRecord) => (
                <span className="truncate max-w-[200px] block text-slate-300" title={row.treatmentNotes}>
                  {row.treatmentNotes}
                </span>
              )
            },
            { key: 'createdDate', label: 'Created Date' },
            {
              key: 'actions',
              label: 'Actions',
              render: (row: MedicalRecord) => (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openViewModal(row)}
                    className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="View Details"
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    onClick={() => openEditModal(row)}
                    className="p-1 text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="Edit"
                  >
                    <Edit2 size={14} />
                  </button>
                  {row.reportsRef && row.reportsRef !== '—' && (
                    <button
                      onClick={() => handleDownload(row)}
                      disabled={downloadingId === row.id}
                      className="p-1 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Download Report"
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
                    className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            }
          ]}
          data={filteredRecords}
        />
        {filteredRecords.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            <ClipboardList className="mx-auto mb-2 text-slate-300" size={32} />
            <p className="text-sm font-semibold">No medical records found</p>
            <p className="text-xs mt-1">Try adjusting search query or create a new profile record.</p>
          </div>
        )}
      </div>

      {!loadingRecords && pagination.total > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          pageSize={pagination.size}
          onPageChange={(nextPage) =>
            setPagination((p) => ({ ...p, page: nextPage }))
          }
        />
      )}

      {/* Add/Edit Sheet */}
      <Sheet open={showFormModal} onOpenChange={(open) => { if (!open) setShowFormModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <FileText className="text-cyan-600 dark:text-cyan-400" />
                {modalMode === 'add' ? 'Add Medical Record' : 'Edit Medical Record'}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {modalMode === 'add' ? (
                  <>
                    <div>
                      <label className="font-semibold text-slate-500 block mb-1">
                        Patient Name <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={selectedPatientId}
                        onChange={(e) => {
                          setSelectedPatientId(e.target.value);
                          const pat = patientsList.find(p => String(p.id) === e.target.value);
                          if (pat) {
                            setPatientName(`${pat.first_name || ''} ${pat.last_name || ''}`.trim());
                          }
                        }}
                        className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${formErrors.patientName ? 'border-rose-400' : 'border-slate-200'
                          }`}
                        required
                      >
                        <option value="">Select Patient</option>
                        {patientsList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {`${p.first_name || ''} ${p.last_name || ''}`.trim() || `Patient #${p.id}`}
                          </option>
                        ))}
                      </select>
                      {formErrors.patientName && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.patientName}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="font-semibold text-slate-500 block mb-1">
                          Appointment <span className="text-rose-600">*</span>
                        </label>
                        <select
                          value={selectedAppointmentId}
                          onChange={(e) => setSelectedAppointmentId(e.target.value)}
                          className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${formErrors.appointment ? 'border-rose-400' : 'border-slate-200'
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
                        <label className="font-semibold text-slate-500 block mb-1">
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
                          className="bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed font-medium"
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
                    <label className="font-semibold text-slate-500 block mb-1">
                      Patient Name
                    </label>
                    <Input
                      value={patientName}
                      disabled
                      className="bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed font-medium"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Report Title
                    </label>
                    <Input
                      value={reportTitle}
                      onChange={(e) => setReportTitle(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                      placeholder="e.g. Throat X-ray"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Report Type
                    </label>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                      className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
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
                          className={`bg-slate-50 ${formErrors.reportType ? 'border-rose-400' : 'border-slate-200'}`}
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
                    <label className="font-semibold text-slate-500 block mb-1">
                      Diagnosis {modalMode === 'add' && <span className="text-rose-600">*</span>}
                    </label>
                    <Input
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      className={`bg-slate-50 ${formErrors.diagnosis ? 'border-rose-400' : 'border-slate-200'}`}
                      placeholder="e.g. Essential Hypertension"
                      required={modalMode === 'add'}
                    />
                    {formErrors.diagnosis && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.diagnosis}</p>
                    )}
                  </div>

                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Symptoms
                    </label>
                    <Input
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                      placeholder="e.g. Cough, Fever, Nausea"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Reports / Documents Reference
                  </label>
                  <div className="flex flex-col gap-2">
                    {reportsRef ? (
                      <div className="flex items-center justify-between bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 min-w-0">
                          <FileText size={16} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                          <span className="truncate font-semibold">{reportsRef}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReportsRef('');
                            setSelectedFile(null);
                          }}
                          className="p-1 hover:bg-slate-200 dark:hover:bg-white/10 text-rose-500 rounded-lg transition-colors cursor-pointer"
                          title="Remove File"
                          disabled={submitting}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="relative group flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-white/10 rounded-xl p-4 bg-slate-50 hover:bg-slate-100/50 dark:bg-white/[0.02] dark:hover:bg-white/[0.04] transition-colors cursor-pointer text-center">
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
                        <Upload size={20} className="text-slate-400 mb-1" />
                        <span className="text-slate-600 dark:text-slate-400 font-semibold text-[10px]">
                          Choose file or drag & drop here
                        </span>
                        <span className="text-slate-400 text-[9px] mt-0.5">
                          PDF, PNG, JPG, or DOC (Max 10MB)
                        </span>
                      </div>
                    )}
                    {submitting && uploadProgress > 0 && (
                      <div className="w-full bg-slate-150 rounded-full h-1.5 mt-2 overflow-hidden">
                        <div
                          className="bg-cyan-600 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
                        <span className="text-[10px] text-slate-500 mt-1 block text-right font-medium">
                          Uploading: {uploadProgress}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>



                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Treatment Notes
                  </label>
                  <textarea
                    value={treatmentNotes}
                    onChange={(e) => setTreatmentNotes(e.target.value)}
                    className={`w-full min-h-[90px] rounded-xl bg-slate-50 border p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 ${formErrors.treatmentNotes ? 'border-rose-400' : 'border-slate-200'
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
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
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
              <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-white/5 p-4 rounded-xl border border-slate-150 dark:border-white/5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient Name</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{selectedRecord.patientName}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Record ID</span>
                    <span className="text-sm font-mono font-semibold text-indigo-500 dark:text-cyan-400">{selectedRecord.id}</span>
                  </div>
                  {selectedRecordDoctorName && (
                    <div className="col-span-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Doctor</span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{selectedRecordDoctorName}</span>
                    </div>
                  )}
                  <div className="col-span-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Created Date</span>
                    <span className="text-slate-800 dark:text-slate-200">{selectedRecord.createdDate}</span>
                  </div>
                  {selectedRecord.reportTitle && (
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Report Title</span>
                      <span className="text-slate-850 dark:text-slate-200 font-semibold">{selectedRecord.reportTitle}</span>
                    </div>
                  )}
                  {selectedRecord.reportType && (
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Report Type</span>
                      <span className="text-slate-850 dark:text-slate-200 font-semibold">{selectedRecord.reportType}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Diagnosis</span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedRecord.diagnosis}</p>
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Symptoms</span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedRecord.symptoms || '—'}</p>
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Reports / Documents Reference</span>
                  <p className="text-slate-800 dark:text-slate-200 font-medium">{selectedRecord.reportsRef || 'No associated documents reference.'}</p>
                </div>

                <div className="space-y-1 border-t border-slate-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Treatment Notes</span>
                  <p className="text-xs leading-relaxed text-slate-655 dark:text-slate-350 whitespace-pre-line bg-slate-50 dark:bg-black/20 p-3 rounded-lg border border-slate-100 dark:border-white/5">
                    {selectedRecord.treatmentNotes}
                  </p>
                </div>

                <div className="flex justify-end">
                  <Button
                    onClick={() => setShowViewModal(false)}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    Close
                  </Button>
                </div>
              </div>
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

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${toast.type === 'success'
          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 dark:bg-emerald-500/20'
          : 'bg-rose-500/10 border-rose-500/20 text-rose-400 dark:bg-rose-500/20'
          }`}>
          {toast.type === 'error' && <AlertCircle size={14} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
