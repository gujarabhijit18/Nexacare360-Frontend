import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, X, Edit2, Trash2, Eye, FileText, ClipboardList, AlertCircle, Upload } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { Badge } from '@/components/ui/badge';
import { useApp } from '@/context/AppContext';

interface MedicalRecord {
  id: string;
  patientName: string;
  diagnosis: string;
  treatmentNotes: string;
  reportsRef: string;
  status: 'Finalized' | 'Draft' | 'Confidential';
  createdDate: string;
}

const INITIAL_RECORDS: MedicalRecord[] = [
  {
    id: 'REC-001',
    patientName: 'John Doe',
    diagnosis: 'Type 2 Diabetes Mellitus',
    treatmentNotes: 'Initiated Metformin therapy. Advised low glycemic diet and daily blood sugar tracking.',
    reportsRef: 'HbA1c Lab Report (June 2026)',
    status: 'Finalized',
    createdDate: '2026-06-15'
  },
  {
    id: 'REC-002',
    patientName: 'Jane Smith',
    diagnosis: 'Acute Bronchitis',
    treatmentNotes: 'Prescribed Amoxicillin and cough syrup. Rest for 3 days and stay hydrated.',
    reportsRef: 'Chest X-Ray Ref: CXR-904',
    status: 'Finalized',
    createdDate: '2026-06-14'
  },
  {
    id: 'REC-003',
    patientName: 'Robert Johnson',
    diagnosis: 'Essential Hypertension',
    treatmentNotes: 'Continued Lisinopril. Recommended sodium reduction and cardiovascular exercise.',
    reportsRef: 'Cardiology ECG Report (May 2026)',
    status: 'Confidential',
    createdDate: '2026-06-12'
  },
  {
    id: 'REC-004',
    patientName: 'Emily Davis',
    diagnosis: 'Lumbar Radiculopathy',
    treatmentNotes: 'Scheduled physical therapy. Prescribed Ibuprofen for acute pain management.',
    reportsRef: 'MRI Lumbar Spine Ref: MRI-102',
    status: 'Draft',
    createdDate: '2026-06-10'
  }
];

export function MedicalRecordsPage() {
  const { theme } = useApp();
  const [records, setRecords] = useState<MedicalRecord[]>(INITIAL_RECORDS);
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
  const [treatmentNotes, setTreatmentNotes] = useState('');
  const [reportsRef, setReportsRef] = useState('');
  const [status, setStatus] = useState<MedicalRecord['status']>('Finalized');
  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  // Confirmation & Toast
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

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
    setTreatmentNotes('');
    setReportsRef('');
    setStatus('Finalized');
    setFormErrors({});
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    resetForm();
    setShowFormModal(true);
  };

  const openEditModal = (r: MedicalRecord) => {
    setModalMode('edit');
    setEditingId(r.id);
    setPatientName(r.patientName);
    setDiagnosis(r.diagnosis);
    setTreatmentNotes(r.treatmentNotes);
    setReportsRef(r.reportsRef);
    setStatus(r.status);
    setFormErrors({});
    setShowFormModal(true);
  };

  const openViewModal = (r: MedicalRecord) => {
    setSelectedRecord(r);
    setShowViewModal(true);
  };

  const validateForm = () => {
    const errors: Record<string, string | undefined> = {};

    if (!patientName.trim()) {
      errors.patientName = 'Patient name is required.';
    } else if (!/^[a-zA-Z\s.-]+$/.test(patientName.trim())) {
      errors.patientName = 'Patient name must contain letters and spaces only.';
    }

    if (!diagnosis.trim()) {
      errors.diagnosis = 'Diagnosis is required.';
    }

    if (!treatmentNotes.trim()) {
      errors.treatmentNotes = 'Treatment notes are required.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (modalMode === 'add') {
      const newRecord: MedicalRecord = {
        id: `REC-${String(records.length + 1).padStart(3, '0')}`,
        patientName: patientName.trim(),
        diagnosis: diagnosis.trim(),
        treatmentNotes: treatmentNotes.trim(),
        reportsRef: reportsRef.trim(),
        status,
        createdDate: new Date().toISOString().split('T')[0]
      };
      setRecords(prev => [newRecord, ...prev]);
      showToast('Medical record created successfully', 'success');
    } else if (editingId) {
      setRecords(prev =>
        prev.map(r =>
          r.id === editingId
            ? {
                ...r,
                patientName: patientName.trim(),
                diagnosis: diagnosis.trim(),
                treatmentNotes: treatmentNotes.trim(),
                reportsRef: reportsRef.trim(),
                status
              }
            : r
        )
      );
      showToast('Medical record updated successfully', 'success');
    }

    setShowFormModal(false);
    resetForm();
  };

  const executeConfirmedDelete = () => {
    if (!deleteConfirm) return;
    setRecords(prev => prev.filter(r => r.id !== deleteConfirm.id));
    showToast('Medical record deleted successfully', 'success');
    setDeleteConfirm(null);
  };

  const getStatusBadgeVariant = (s: MedicalRecord['status']) => {
    switch (s) {
      case 'Finalized': return 'success';
      case 'Draft': return 'warning';
      case 'Confidential': return 'destructive';
      default: return 'secondary';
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
            {
              key: 'patientName',
              label: 'Patient Name',
              render: (row: MedicalRecord) => (
                <span className="font-semibold text-slate-900 dark:text-white">
                  {row.patientName}
                </span>
              )
            },
            { key: 'diagnosis', label: 'Diagnosis' },
            {
              key: 'treatmentNotes',
              label: 'Treatment Notes',
              render: (row: MedicalRecord) => (
                <span className="truncate max-w-[200px] block text-slate-550 dark:text-slate-400" title={row.treatmentNotes}>
                  {row.treatmentNotes}
                </span>
              )
            },
            { key: 'createdDate', label: 'Created Date' },
            {
              key: 'status',
              label: 'Status',
              render: (row: MedicalRecord) => (
                <Badge variant={getStatusBadgeVariant(row.status)}>
                  {row.status}
                </Badge>
              )
            },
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

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showFormModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 dark:text-white">
                  <FileText className="text-cyan-600 dark:text-cyan-400" />
                  {modalMode === 'add' ? 'Add Medical Record' : 'Edit Medical Record'}
                </h3>
                <button onClick={() => setShowFormModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Patient Name <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className={`bg-slate-50 ${formErrors.patientName ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="e.g. John Doe"
                    required
                  />
                  {formErrors.patientName && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.patientName}</p>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Diagnosis <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className={`bg-slate-50 ${formErrors.diagnosis ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="e.g. Essential Hypertension"
                    required
                  />
                  {formErrors.diagnosis && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.diagnosis}</p>
                  )}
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
                          onClick={() => setReportsRef('')}
                          className="p-1 hover:bg-slate-200 dark:hover:bg-white/10 text-rose-500 rounded-lg transition-colors cursor-pointer"
                          title="Remove File"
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
                              setReportsRef(file.name);
                            }
                          }}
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
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Status</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                  >
                    <option value="Finalized">Finalized</option>
                    <option value="Draft">Draft</option>
                    <option value="Confidential">Confidential</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Treatment Notes <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    value={treatmentNotes}
                    onChange={(e) => setTreatmentNotes(e.target.value)}
                    className={`w-full min-h-[90px] rounded-xl bg-slate-50 border p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 ${
                      formErrors.treatmentNotes ? 'border-rose-400' : 'border-slate-200'
                    }`}
                    placeholder="Describe diagnostic outcome, medicines prescribed, and recovery steps..."
                    required
                  />
                  {formErrors.treatmentNotes && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.treatmentNotes}</p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-white/5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowFormModal(false)}
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    {modalMode === 'add' ? 'Save' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* View Details Modal */}
      <AnimatePresence>
        {showViewModal && selectedRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 dark:text-white">
                  <FileText className="text-cyan-600 dark:text-cyan-400" />
                  Medical Record Detail
                </h3>
                <button onClick={() => setShowViewModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>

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
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Created Date</span>
                    <span className="text-slate-800 dark:text-slate-200">{selectedRecord.createdDate}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span>
                    <Badge variant={getStatusBadgeVariant(selectedRecord.status)}>
                      {selectedRecord.status}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Diagnosis</span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedRecord.diagnosis}</p>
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

                <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-white/5">
                  <Button
                    onClick={() => setShowViewModal(false)}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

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
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${
          toast.type === 'success' 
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
