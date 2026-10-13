import { useState, useMemo, useEffect } from 'react';
import { Search, Beaker, ShieldCheck, X, FileUp, Loader2 } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { motion, AnimatePresence } from 'framer-motion';
import { hasApiAccessToken, listLabResultsApi, enterLabResultApi, updateLabResultApi } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock, useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import { 
  TableLoadingSkeleton,
  EmptyDataState 
} from '@/shared/performance';


export function LabTestProcessingPage() {
  const { testOrders, submitForApproval, refreshOrders, loading } = useLab();
  const { toast } = useToast();

  // State

  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showResultForm, setShowResultForm] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedResultId, setSelectedResultId] = useState<number | null>(null);
  const [sampleId, setSampleId] = useState<string | number>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useOverlayScrollLock(showResultForm && !!selectedOrder);

  // Form Fields
  const [parameterName, setParameterName] = useState('');
  const [resultValue, setResultValue] = useState('');
  const [unit, setUnit] = useState('');
  const [normalRange, setNormalRange] = useState('');
  const [abnormalFlag, setAbnormalFlag] = useState<'Normal' | 'Abnormal' | 'Critical'>('Normal');
  const [remarks, setRemarks] = useState('');

  // Attachment state & file upload
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>>([]);
  const [documentFile, setDocumentFile] = useState<File | null>(null);

  useEffect(() => {
    const initLoad = async () => {
      if (hasApiAccessToken()) {
        try {
          await refreshOrders();
        } catch (err) {
          console.error('Failed to load initial lab results:', err);
        }
      }
    };
    initLoad();
  }, []);

  const handleOpenForm = async (order: any) => {
    setSelectedOrder(order);
    setDocumentFile(null);
    setSelectedResultId(null);
    setSampleId(order.dbId || order.id || '');

    let existingResult: any = null;

    if (hasApiAccessToken()) {
      try {
        const orderId = order.dbId || order.id;
        const res = await listLabResultsApi({ test_order_id: Number(orderId) });
        if (res?.success && res.data?.items && res.data.items.length > 0) {
          existingResult = res.data.items[0];
          setSelectedResultId(existingResult.id);
        }
      } catch (err) {
        console.error('Failed to fetch test result details:', err);
      }
    }

    if (existingResult) {
      setParameterName(existingResult.parameter_name || existingResult.testName || '');
      setResultValue(existingResult.result_value || '');
      setUnit(existingResult.unit || '');
      setNormalRange(existingResult.normal_range || '');
      setAbnormalFlag(existingResult.is_critical ? 'Critical' : 'Normal');
      setRemarks(existingResult.remark || existingResult.remarks || '');
      
      if (existingResult.document_url) {
        setUploadedFiles([{ name: 'Document', type: 'pdf', url: existingResult.document_url }]);
      } else {
        setUploadedFiles([]);
      }
    } else {
      // Clear form
      setParameterName('');
      setResultValue('');
      setUnit('');
      setNormalRange('');
      setAbnormalFlag('Normal');
      setRemarks('');
      setUploadedFiles([]);

      // Auto-prepopulate normal ranges and parameter names based on test names
      const testNameLower = order.testType.toLowerCase();
      if (testNameLower.includes('cbc') || testNameLower.includes('blood count')) {
        setParameterName('Complete Blood Count');
        setNormalRange('WBC: 4.5-11.0 x10^3, Hb: 12.0-15.5 g/dL');
        setUnit('Multi');
      } else if (testNameLower.includes('lipid') || testNameLower.includes('cholesterol')) {
        setParameterName('Lipid Profile');
        setNormalRange('Cholesterol < 200 mg/dL, Triglycerides < 150 mg/dL');
        setUnit('mg/dL');
      } else if (testNameLower.includes('troponin')) {
        setParameterName('Troponin I');
        setNormalRange('< 0.04 ng/mL');
        setUnit('ng/mL');
      } else if (testNameLower.includes('lft') || testNameLower.includes('liver')) {
        setParameterName('Liver Function Test');
        setNormalRange('ALT: 7-56 U/L, AST: 10-40 U/L');
        setUnit('U/L');
      } else if (testNameLower.includes('tsh') || testNameLower.includes('thyroid')) {
        setParameterName('TSH');
        setNormalRange('0.4 - 4.0 mIU/L');
        setUnit('mIU/L');
      } else {
        setParameterName(order.testType);
        setNormalRange('N/A');
        setUnit('');
      }
    }

    setShowResultForm(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setDocumentFile(file);
      const type = file.name.endsWith('.pdf') ? 'pdf' : file.name.match(/\.(jpeg|jpg|png|gif)$/i) ? 'image' : 'scan';

      const newFile = {
        name: file.name,
        type: type as any,
        url: '#', // Mock URL
      };

      setUploadedFiles(prev => [...prev, newFile]);
      toast.success(`Attachment ${file.name} uploaded successfully!`);
    }
  };

  const handleSaveResult = async () => {
    if (!selectedOrder) return;
    setIsSubmitting(true);
    try {
      const payload: any = {
        parameter_name: parameterName,
        result_value: resultValue,
        unit: unit || null,
        normal_range: normalRange || null,
        is_critical: abnormalFlag === 'Critical',
        remark: remarks,
      };

      if (selectedResultId) {
        if (documentFile) payload.document = documentFile;
        await updateLabResultApi(selectedResultId, payload);
        toast.success('Result updated successfully.');
      } else {
        payload.sample_id = sampleId;
        payload.test_order_id = selectedOrder.dbId || selectedOrder.id;
        
        if (documentFile) payload.document = documentFile;

        await enterLabResultApi(payload);
        toast.success('Result draft saved successfully.');
      }
      await refreshOrders();
      setShowResultForm(false);
    } catch (err) {
      showApiError(err, 'Failed to save result.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitApproval = async () => {
    if (!selectedOrder || !resultValue) {
      toast.error('Result value must be filled before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        parameter_name: parameterName,
        result_value: resultValue,
        unit: unit || null,
        normal_range: normalRange || null,
        is_critical: abnormalFlag === 'Critical',
        remark: remarks,
      };

      let resultDbId = selectedResultId;

      if (selectedResultId) {
        if (documentFile) payload.document = documentFile;
        await updateLabResultApi(selectedResultId, payload);
      } else {
        payload.sample_id = sampleId;
        payload.test_order_id = selectedOrder.dbId || selectedOrder.id;
        
        if (documentFile) payload.document = documentFile;

        const res = await enterLabResultApi(payload);
        resultDbId = (res as any)?.data?.id;
      }

      await submitForApproval(selectedOrder.id, resultDbId && !isNaN(Number(resultDbId)) ? Number(resultDbId) : undefined);
      toast.success('Results submitted for doctor review and approval.');
      await refreshOrders();
      setShowResultForm(false);
      setSelectedOrder(null);
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to submit results.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const allOrders = useMemo(() => {
    return testOrders.filter(o => {
      const matchSearch =
        o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.testType.toLowerCase().includes(searchQuery.toLowerCase());

      return matchSearch;
    });
  }, [testOrders, searchQuery]);

  const allOrdersWithSr = useMemo(() => {
    return allOrders.map((order, idx) => ({
      ...order,
      srNo: idx + 1,
    }));
  }, [allOrders]);

  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case 'Critical': return 'bg-rose-500/10 text-rose-500 border border-rose-500/20';
      case 'Urgent': return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
      default: return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Pending':
      case 'Pending Collection':
      case 'Draft':
        return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
      case 'Processing':
      case 'In Progress':
      case 'Sent to Lab':
      case 'Collected':
      case 'Pending Approval':
        return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
      case 'Completed':
      case 'Approved':
        return 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20';
      case 'Rejected':
      case 'Failed':
        return 'bg-rose-500/10 text-rose-500 border border-rose-500/20';
      default:
        return 'bg-neutral-800 text-neutral-300 border border-neutral-700';
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-100" fullWidth padding="none" noOverflow>
      <div className="flex justify-between items-start">
        <PageTitleBlock
          title="Test Processing"
          subtitle="Analyze patient specimens, record diagnostic values, and submit for clinical sign-off."
        />
        <RefreshButton onRefresh={refreshOrders} />
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <h2 className="text-sm font-bold text-white tracking-tight">Lab Test Orders</h2>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-9 bg-white/5 border-white/10 text-white text-xs placeholder:text-neutral-400"
              placeholder="Search patient, order or test..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-hidden">
          {loading && allOrders.length === 0 ? (
            <TableLoadingSkeleton rows={5} columns={6} />
          ) : allOrders.length === 0 ? (
            <EmptyDataState
              icon={<Beaker className="h-8 w-8 text-muted-foreground" />}
              title="No tests available"
              description={searchQuery ? "No tests match your search." : "There are currently no tests available for processing."}
            />
          ) : (
            <AISmartTable
              title=""
              columns={[
                { key: 'srNo', label: 'Sr. No' },
                { key: 'id', label: 'Order ID' },
                { key: 'patientName', label: 'Patient Name' },
                { key: 'testType', label: 'Test Type' },
                { key: 'priority', label: 'Priority', render: (row) => <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${getPriorityBadgeClass(row.priority)}`}>{row.priority}</span> },
                { key: 'status', label: 'Status', render: (row) => <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold ${getStatusBadgeClass(row.status)}`}>{row.status}</span> },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (row) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenForm(row)}
                      className="bg-cyan-500 hover:bg-cyan-600 border-none text-white text-[9px] h-6 px-2.5 font-bold"
                    >
                      <Beaker size={10} className="mr-1" />
                      Process / View
                    </Button>
                  )
                }
              ]}
              data={allOrdersWithSr}
            />
          )}
        </div>
      </GlassCard>

      {/* Results Record Dialog Form */}
      <AnimatePresence>
        {showResultForm && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <Beaker className="text-cyan-400" size={16} />
                  Record Diagnostic Results
                </span>
                <button onClick={() => setShowResultForm(false)} className="text-neutral-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                {/* Order Summary info card */}
                <div className="p-3 bg-white/5 border border-white/5 rounded-xl grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[9px] text-neutral-400 block font-semibold">Patient Name</span>
                    <span className="font-bold text-white text-xs">{selectedOrder.patientName}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-400 block font-semibold">Diagnostic Test</span>
                    <span className="font-bold text-white text-xs">{selectedOrder.testType}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-400 block font-semibold">Order ID</span>
                    <span className="text-white text-xs font-mono">{selectedOrder.id}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-400 block font-semibold">Priority</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold w-fit block ${getPriorityBadgeClass(selectedOrder.priority)}`}>
                      {selectedOrder.priority}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {!selectedResultId && (
                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-400">Sample ID *</label>
                      <Input
                        type="number"
                        className="h-8 text-xs bg-white/5 border-white/10 text-white"
                        placeholder="Enter corresponding Sample ID"
                        value={sampleId}
                        onChange={(e) => setSampleId(e.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Parameter Name *</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white"
                      placeholder="E.g., Hemoglobin, WBC, Cholesterol"
                      value={parameterName}
                      onChange={(e) => setParameterName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Result Value(s) *</label>
                    <textarea
                      className="w-full min-h-[70px] rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Enter specific result details, counts, or findings..."
                      value={resultValue}
                      onChange={(e) => setResultValue(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-400">Unit of Measurement</label>
                      <Input
                        className="h-8 text-xs bg-white/5 border-white/10 text-white"
                        placeholder="E.g., mg/dL, g/dL, U/L"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-400">Reference / Normal Range</label>
                      <Input
                        className="h-8 text-xs bg-white/5 border-white/10 text-neutral-400 cursor-not-allowed opacity-75"
                        placeholder="E.g., 4.5 - 11.0"
                        value={normalRange}
                        readOnly
                        disabled
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Abnormal Indicator</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white bg-[#0b0f19] focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={abnormalFlag}
                      onChange={(e) => setAbnormalFlag(e.target.value as any)}
                    >
                      <option value="Normal">Normal</option>
                      <option value="Abnormal">Abnormal</option>
                      <option value="Critical">Critical (STAT Alert)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Technical Remarks / Remarks</label>
                    <textarea
                      className="w-full min-h-[50px] rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Add any internal remarks or laboratory warnings..."
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </div>

                  {/* Attachment Section */}
                  <div className="space-y-2">
                    <label className="text-[9px] font-semibold text-neutral-400">Lab Reports & Scan Attachments</label>

                    <div className="border border-dashed border-white/10 rounded-xl p-4 flex flex-col items-center justify-center gap-2 bg-white/5 relative">
                      <FileUp size={20} className="text-neutral-400" />
                      <span className="text-[10px] text-neutral-400 text-center">Drag files here or click to upload PDF/Image reports</span>
                      <input
                        type="file"
                        accept="application/pdf,image/*"
                        onChange={handleFileUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>

                    {uploadedFiles.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-semibold text-neutral-500">Uploaded Attachments ({uploadedFiles.length})</p>
                        {uploadedFiles.map((f, i) => (
                          <div key={i} className="flex justify-between items-center p-2 rounded-lg bg-white/5 border border-white/5">
                            <span className="truncate max-w-[200px] text-[10px] text-neutral-300 font-mono">{f.name}</span>
                            <button
                              onClick={() => setUploadedFiles(prev => prev.filter((_, idx) => idx !== i))}
                              className="text-rose-400 hover:text-rose-300"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 border-t border-white/5 bg-white/5 flex justify-between gap-2 text-xs">
                <Button variant="outline" size="sm" onClick={() => setShowResultForm(false)} className="text-neutral-300 border-white/10 hover:bg-white/5">
                  Close
                </Button>
                <div className="flex gap-2">
                  {selectedOrder.status !== 'Approved' && (
                    <Button variant="outline" size="sm" onClick={handleSaveResult} disabled={isSubmitting} className="text-cyan-400 border-cyan-500/20 hover:bg-cyan-500/5">
                      {isSubmitting ? <Loader2 size={13} className="mr-1 animate-spin" /> : null}
                      Save Draft
                    </Button>
                  )}
                  {selectedOrder.status !== 'Approved' ? (
                    <Button size="sm" onClick={handleSubmitApproval} disabled={isSubmitting} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                      {isSubmitting ? <Loader2 size={13} className="mr-1 animate-spin" /> : <ShieldCheck size={14} className="mr-1" />}
                      Submit for Approval
                    </Button>
                  ) : (
                    <div className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg flex items-center">
                      Report Approved
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ResponsiveLayout>
  );
}
