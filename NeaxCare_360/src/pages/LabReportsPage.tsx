import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Eye, ClipboardList, AlertCircle, FlaskConical, CheckCircle } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { useApp } from '@/context/AppContext';

interface LabReport {
  id: string;
  patientName: string;
  testName: string;
  result: string;
  status: 'Normal' | 'Abnormal' | 'Critical';
  reportDate: string;
  remarks: string;
  specimen: string;
  range: string;
  technician: string;
}

const INITIAL_REPORTS: LabReport[] = [
  {
    id: 'LAB-001',
    patientName: 'Jane Smith',
    testName: 'Complete Blood Count (CBC)',
    result: 'WBC: 11.2 x10^3/uL (High)',
    status: 'Abnormal',
    reportDate: '2026-06-15',
    remarks: 'Slightly elevated white blood cell count. Suggest monitoring for symptoms of mild infection.',
    specimen: 'Blood (Whole)',
    range: '4.5 - 11.0 x10^3/uL',
    technician: 'Sarah Jenkins'
  },
  {
    id: 'LAB-002',
    patientName: 'John Doe',
    testName: 'Lipid Panel',
    result: 'Cholesterol: 245 mg/dL (High), LDL: 160 mg/dL',
    status: 'Critical',
    reportDate: '2026-06-14',
    remarks: 'High total and LDL cholesterol. Patient advised dietary correction and medication review.',
    specimen: 'Blood (Serum)',
    range: 'Total < 200 mg/dL',
    technician: 'David Miller'
  },
  {
    id: 'LAB-003',
    patientName: 'Robert Johnson',
    testName: 'Basic Metabolic Panel (BMP)',
    result: 'Glucose: 98 mg/dL, Creatinine: 0.9 mg/dL',
    status: 'Normal',
    reportDate: '2026-06-12',
    remarks: 'All metabolic parameters are within normal healthy reference limits.',
    specimen: 'Blood (Plasma)',
    range: 'Glucose: 70 - 100 mg/dL',
    technician: 'Sarah Jenkins'
  },
  {
    id: 'LAB-004',
    patientName: 'Emily Davis',
    testName: 'Thyroid Stimulating Hormone (TSH)',
    result: 'TSH: 2.1 uIU/mL',
    status: 'Normal',
    reportDate: '2026-06-10',
    remarks: 'Thyroid function remains stable and normal.',
    specimen: 'Blood (Serum)',
    range: '0.4 - 4.0 uIU/mL',
    technician: 'David Miller'
  }
];

export function LabReportsPage() {
  const { theme } = useApp();
  const [reports, setReports] = useState<LabReport[]>(INITIAL_REPORTS);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<LabReport | null>(null);

  // Form Fields
  const [remarks, setRemarks] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        r.patientName.toLowerCase().includes(q) ||
        r.testName.toLowerCase().includes(q)
      );
    });
  }, [reports, searchQuery]);

  const openRemarkModal = (r: LabReport) => {
    setSelectedReport(r);
    setRemarks(r.remarks);
    setFormErrors({});
    setShowRemarkModal(true);
  };

  const openViewModal = (r: LabReport) => {
    setSelectedReport(r);
    setShowViewModal(true);
  };

  const validateForm = () => {
    const errors: Record<string, string | undefined> = {};
    if (!remarks.trim()) {
      errors.remarks = 'Remarks/comments are required.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitRemark = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm() || !selectedReport) return;

    setReports(prev =>
      prev.map(r =>
        r.id === selectedReport.id
          ? { ...r, remarks: remarks.trim() }
          : r
      )
    );
    showToast('Doctor remarks saved successfully', 'success');
    setShowRemarkModal(false);
  };

  const getStatusBadgeVariant = (s: LabReport['status']) => {
    switch (s) {
      case 'Normal': return 'success';
      case 'Abnormal': return 'warning';
      case 'Critical': return 'destructive';
      default: return 'secondary';
    }
  };

  return (
    <div className="space-y-6 text-slate-800">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Lab Reports
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Monitor diagnostics, test results, and add clinical remarks
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
            placeholder="Search by patient name or test name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* List/Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <AISmartTable
          title=""
          columns={[
            {
              key: 'patientName',
              label: 'Patient Name',
              render: (row: LabReport) => (
                <span className="font-semibold text-slate-900 dark:text-white">
                  {row.patientName}
                </span>
              )
            },
            { key: 'testName', label: 'Test Name' },
            { 
              key: 'result', 
              label: 'Result',
              render: (row: LabReport) => (
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {row.result}
                </span>
              )
            },
            {
              key: 'status',
              label: 'Status',
              render: (row: LabReport) => (
                <Badge variant={getStatusBadgeVariant(row.status)}>
                  {row.status}
                </Badge>
              )
            },
            { key: 'reportDate', label: 'Report Date' },
            {
              key: 'actions',
              label: 'Actions',
              render: (row: LabReport) => (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openViewModal(row)}
                    className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="View Report"
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    onClick={() => openRemarkModal(row)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-bold transition-colors shadow-xs cursor-pointer"
                    title="Add/Edit Remark"
                  >
                    <ClipboardList size={10} />
                    Remark
                  </button>
                </div>
              )
            }
          ]}
          data={filteredReports}
        />
        {filteredReports.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            <FlaskConical className="mx-auto mb-2 text-slate-300" size={32} />
            <p className="text-sm font-semibold">No lab reports found</p>
            <p className="text-xs mt-1">Try adapting your search parameters.</p>
          </div>
        )}
      </div>

      {/* Add Remark Modal */}
      <AnimatePresence>
        {showRemarkModal && selectedReport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 dark:text-white">
                  <ClipboardList className="text-cyan-600 dark:text-cyan-400" />
                  Add/Update Remarks
                </h3>
                <button onClick={() => setShowRemarkModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmitRemark} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-white/5 p-4 rounded-xl border border-slate-150 dark:border-white/5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient</span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">{selectedReport.patientName}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Name</span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">{selectedReport.testName}</span>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Doctor's Remarks <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className={`w-full min-h-[120px] rounded-xl bg-slate-50 border p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 ${
                      formErrors.remarks ? 'border-rose-400' : 'border-slate-200'
                    }`}
                    placeholder="Enter diagnostic assessments, therapy changes, or patient instructions based on these values..."
                    required
                  />
                  {formErrors.remarks && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.remarks}</p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-white/5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowRemarkModal(false)}
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    Save Remark
                  </Button>
                </div>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* View Details Modal */}
      <AnimatePresence>
        {showViewModal && selectedReport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 dark:text-white">
                  <FlaskConical className="text-cyan-600 dark:text-cyan-400" />
                  Diagnostic Lab Report Detail
                </h3>
                <button onClick={() => setShowViewModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-white/5 p-4 rounded-xl border border-slate-150 dark:border-white/5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient Name</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{selectedReport.patientName}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Report ID</span>
                    <span className="text-sm font-mono font-semibold text-indigo-500 dark:text-cyan-400">{selectedReport.id}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Report Date</span>
                    <span className="text-slate-800 dark:text-slate-200">{selectedReport.reportDate}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span>
                    <Badge variant={getStatusBadgeVariant(selectedReport.status)}>
                      {selectedReport.status}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-3 p-3.5 bg-slate-50/50 dark:bg-black/10 rounded-xl border border-slate-100 dark:border-white/5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Name</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedReport.testName}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Specimen</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedReport.specimen}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Result Values</span>
                      <span className="text-slate-900 dark:text-white font-semibold">{selectedReport.result}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Ref Range</span>
                      <span className="text-slate-905 dark:text-slate-350">{selectedReport.range}</span>
                    </div>
                  </div>
                  <div className="border-t border-slate-100 dark:border-white/5 pt-2 mt-2">
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">Logged By Technician</span>
                    <span className="text-slate-600 dark:text-slate-400">{selectedReport.technician}</span>
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Clinical Remarks</span>
                  <p className="text-xs leading-relaxed text-slate-655 dark:text-slate-350 whitespace-pre-line bg-slate-50 dark:bg-black/20 p-3 rounded-lg border border-slate-100 dark:border-white/5">
                    {selectedReport.remarks || 'No clinical remarks recorded for this report.'}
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
