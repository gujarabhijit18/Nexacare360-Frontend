import { useState, useMemo, useEffect } from 'react';
import { Search, FlaskConical, Printer, Check, Info, Calendar, Clock, User, RefreshCw, Layers, Trash2, Eye } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { hasApiAccessToken } from '@/api/api';

const isScanOrRay = (type: string) => {
  if (!type) return false;
  const t = type.toLowerCase();
  return t.includes('x-ray') || t.includes('x ray') || t.includes('mri') || t.includes('ct scan');
};

export function LabSampleCollectionPage() {
  const { samples, collectSample, updateSampleStatus, refreshOrders, loading, getSample, deleteSample } = useLab();

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [fetchedSampleDetails, setFetchedSampleDetails] = useState<any>(null);
  const [selectedSample, setSelectedSample] = useState<any>(null);

  // Form State
  const [collectedBy, setCollectedBy] = useState('Sarah Jenkins');
  const [quantity, setQuantity] = useState('5 mL');
  const [condition, setCondition] = useState<any>('Good');
  const [sampleType, setSampleType] = useState<any>('Blood');

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    const initLoad = async () => {
      if (hasApiAccessToken()) {
        try {
          await refreshOrders();
        } catch (err) {
          console.error('Failed to load initial samples:', err);
        }
      }
    };
    initLoad();
  }, []);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleViewDetails = async (sampleId: string) => {
    try {
      const details = await getSample(sampleId);
      if (details) {
        setFetchedSampleDetails(details);
        setShowDetailModal(true);
      } else {
        showToast('Sample details not found.', 'error');
      }
    } catch (err) {
      showToast('Failed to fetch sample details.', 'error');
    }
  };

  const handleDeleteSample = async (sampleId: string) => {
    if (window.confirm(`Are you sure you want to delete sample ${sampleId}?`)) {
      try {
        await deleteSample(sampleId);
        showToast(`Sample ${sampleId} deleted successfully.`, 'success');
      } catch (err) {
        showToast('Failed to delete sample.', 'error');
      }
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSample) return;

    try {
      await collectSample(selectedSample.id, collectedBy, quantity, condition, sampleType);
      showToast(`Sample ${selectedSample.id} collected successfully!`, 'success');
      setShowCollectModal(false);
      
      // Auto-trigger label print preview
      const updated = {
        ...selectedSample,
        collectedBy,
        quantity,
        condition,
        sampleType,
        collectionDate: new Date().toISOString().split('T')[0],
        collectionTime: new Date().toTimeString().split(' ')[0].substring(0, 5),
        status: 'Collected',
      };
      setSelectedSample(updated);
      setShowLabelModal(true);
    } catch (err) {
      showToast('Failed to record collection.', 'error');
    }
  };

  const handleSendToLab = (sampleId: string) => {
    try {
      updateSampleStatus(sampleId, 'Sent to Lab');
      showToast(`Sample ${sampleId} marked as Sent to Lab.`, 'success');
    } catch (err) {
      showToast('Failed to update status.', 'error');
    }
  };

  const filteredSamples = useMemo(() => {
    return samples.filter(s => {
      const matchSearch =
        s.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.orderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.sampleType.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Awaiting Collection' && s.status === 'Pending Collection') ||
        (statusFilter === 'Collected' && s.status === 'Collected') ||
        (statusFilter === 'Sent to Lab' && s.status === 'Sent to Lab') ||
        (statusFilter === 'Processing' && s.status === 'Processing') ||
        (statusFilter === 'Completed' && s.status === 'Completed');

      return matchSearch && matchStatus;
    });
  }, [samples, searchQuery, statusFilter]);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Completed': return 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20';
      case 'Processing': return 'bg-purple-500/10 text-purple-500 border border-purple-500/20';
      case 'Sent to Lab': return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
      case 'Collected': return 'bg-cyan-500/10 text-cyan-500 border border-cyan-500/20';
      default: return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
    }
  };

  return (
    <div className="space-y-6 text-slate-100">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Sample Collection & Tracking</h1>
          <p className="text-slate-400 text-sm mt-0.5">Collect specimen tubes, label vials, and track clinical lab logistics.</p>
        </div>
        <Button
          onClick={refreshOrders}
          disabled={loading}
          variant="outline"
          className="bg-white/5 border-white/10 hover:bg-[#151b2c] hover:border-white/20 text-slate-300 hover:text-white text-xs font-semibold py-1.5 px-3 flex items-center gap-1.5 rounded-xl transition-all"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9 bg-white/5 border-white/10 text-white text-xs placeholder:text-slate-400"
              placeholder="Search by Sample ID, patient, or order ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {['All', 'Awaiting Collection', 'Collected', 'Sent to Lab', 'Processing', 'Completed'].map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  statusFilter === status
                    ? 'bg-cyan-500 border-cyan-500 text-white'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Samples Table */}
        <div className="overflow-hidden">
          <AISmartTable
            title=""
            columns={[
              { key: 'id', label: 'Sample ID' },
              { key: 'orderId', label: 'Order ID' },
              { key: 'patientName', label: 'Patient Name' },
              { key: 'sampleType', label: 'Sample Type' },
              {
                key: 'collectionDateTime',
                label: 'Collected Date/Time',
                render: (row) => row.collectionDate ? `${row.collectionDate} ${row.collectionTime}` : '—'
              },
              {
                key: 'condition',
                label: 'Condition',
                render: (row) => (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                    row.condition === 'Good' ? 'text-emerald-400 bg-emerald-500/10' : 'text-rose-400 bg-rose-500/10'
                  }`}>
                    {row.condition}
                  </span>
                )
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold ${getStatusBadgeClass(row.status)}`}>
                    {row.status}
                  </span>
                )
              },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => (
                  <div className="flex gap-2 items-center">
                    <button
                      onClick={() => handleViewDetails(row.id)}
                      className="p-1 hover:bg-white/10 rounded-lg text-slate-300"
                      title="View Details"
                    >
                      <Eye size={12} />
                    </button>
                    {row.status === 'Pending Collection' ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedSample(row);
                          setSampleType(row.sampleType);
                          setQuantity(row.quantity || (isScanOrRay(row.sampleType) ? '1 Scan' : '5 mL'));
                          setShowCollectModal(true);
                        }}
                        className="bg-cyan-500 hover:bg-cyan-600 text-white text-[9px] h-6 px-2.5 font-bold"
                      >
                        <FlaskConical size={10} className="mr-1" />
                        Collect
                      </Button>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setSelectedSample(row);
                            setShowLabelModal(true);
                          }}
                          className="p-1 hover:bg-white/10 rounded-lg text-cyan-400"
                          title="Print Barcode Label"
                        >
                          <Printer size={12} />
                        </button>
                        {row.status === 'Collected' && (
                          <Button
                            size="sm"
                            onClick={() => handleSendToLab(row.id)}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-[9px] h-6 px-2.5 font-bold"
                          >
                            Send to Lab
                          </Button>
                        )}
                      </>
                    )}
                    <button
                      onClick={() => handleDeleteSample(row.id)}
                      className="p-1 hover:bg-white/10 rounded-lg text-rose-400 hover:text-rose-500"
                      title="Delete Sample"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )
              }
            ]}
            data={filteredSamples}
          />
        </div>
      </GlassCard>

      {/* Record Collection Modal */}
      <Sheet open={showCollectModal && !!selectedSample} onOpenChange={(val) => { if (!val) setShowCollectModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FlaskConical className="text-cyan-400" size={16} />
              Record Sample Collection
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedSample && (
              <form onSubmit={handleCollect} className="space-y-4 text-xs">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5 space-y-1">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Patient</div>
                  <div className="text-sm font-bold text-white">{selectedSample.patientName}</div>
                  <div className="text-[10px] text-slate-500">Order ID: {selectedSample.orderId}</div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Specimen Type</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={sampleType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSampleType(val as any);
                      if (isScanOrRay(val)) {
                        setQuantity('1 Scan');
                      } else if (quantity === '1 Scan') {
                        setQuantity('5 mL');
                      }
                    }}
                  >
                    <option className="bg-[#0b0f19]" value="Blood">Blood</option>
                    <option className="bg-[#0b0f19]" value="Urine">Urine</option>
                    <option className="bg-[#0b0f19]" value="Stool">Stool</option>
                    <option className="bg-[#0b0f19]" value="Saliva">Saliva</option>
                    <option className="bg-[#0b0f19]" value="Sputum">Sputum</option>
                    <option className="bg-[#0b0f19]" value="Tissue">Tissue</option>
                    <option className="bg-[#0b0f19]" value="X-Ray">X-Ray (Film)</option>
                    <option className="bg-[#0b0f19]" value="MRI">MRI Scan</option>
                    <option className="bg-[#0b0f19]" value="CT Scan">CT Scan</option>
                    <option className="bg-[#0b0f19]" value="Other">Other</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Quantity / Volume</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      placeholder="E.g., 5 mL or 2 tubes"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      required={!isScanOrRay(sampleType)}
                      disabled={isScanOrRay(sampleType)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Vial Condition</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as any)}
                    >
                      <option className="bg-[#0b0f19]" value="Good">Good / Intact</option>
                      <option className="bg-[#0b0f19]" value="Leaking">Leaking</option>
                      <option className="bg-[#0b0f19]" value="Contaminated">Contaminated</option>
                      <option className="bg-[#0b0f19]" value="Insufficient">Insufficient Qty</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 text-xs">
                  <Button variant="outline" size="sm" type="button" onClick={() => setShowCollectModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                    Cancel
                  </Button>
                  <Button size="sm" type="submit" className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    Confirm Collection
                  </Button>
                </div>
              </form>
            )}
          </SheetBody>
          </SheetContent>
        </Sheet>

      {/* View Details Modal */}
      <Sheet open={showDetailModal && !!fetchedSampleDetails} onOpenChange={(val) => { if (!val) setShowDetailModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FlaskConical className="text-cyan-400" size={16} />
              Sample Specimen Information
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody className="text-xs space-y-4">
            {fetchedSampleDetails && (
              <div className="space-y-3">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-cyan-400 font-bold uppercase">Sample Code: {fetchedSampleDetails.id}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${getStatusBadgeClass(fetchedSampleDetails.status)}`}>
                      {fetchedSampleDetails.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block font-semibold">PATIENT</span>
                    <span className="font-bold text-white text-xs">{fetchedSampleDetails.patientName}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block font-semibold">LAB ORDER ID</span>
                    <span className="text-white font-mono text-xs">{fetchedSampleDetails.orderId}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 p-3 bg-white/5 rounded-xl border border-white/5 text-[10px] text-slate-300">
                  <div><span className="font-bold text-slate-400">Specimen Type:</span> {fetchedSampleDetails.sampleType}</div>
                  <div><span className="font-bold text-slate-400">Quantity:</span> {fetchedSampleDetails.quantity || '—'}</div>
                  <div><span className="font-bold text-slate-400">Condition:</span> {fetchedSampleDetails.condition || 'Good'}</div>
                  <div><span className="font-bold text-slate-400">Collected By:</span> {fetchedSampleDetails.collectedBy || '—'}</div>
                </div>

                {(fetchedSampleDetails.collectionDate) && (
                  <div className="p-3 bg-white/5 rounded-xl border border-white/5 text-[10px] text-slate-300">
                    <div><span className="font-bold text-slate-400">Collected On:</span> {fetchedSampleDetails.collectionDate} {fetchedSampleDetails.collectionTime}</div>
                  </div>
                )}
                
                <div className="flex justify-end pt-2">
                  <Button size="sm" onClick={() => setShowDetailModal(false)} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    Close
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Vial Barcode Sticker Modal */}
      <Sheet open={showLabelModal && !!selectedSample} onOpenChange={(val) => { if (!val) setShowLabelModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <Printer className="text-cyan-400" size={16} />
              Print Barcode Sticker
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedSample && (
              <>
                {/* Barcode label visual sticker */}
                <div className="p-4 bg-white flex justify-center rounded-lg border border-slate-200 mb-4">
                  <div className="w-[240px] border-2 border-slate-900 p-3 bg-white text-slate-900 font-mono text-[9px] rounded shadow-sm leading-tight select-none">
                    <div className="flex justify-between font-bold border-b border-slate-400 pb-1 mb-1.5 text-[10px]">
                      <span>{selectedSample.sampleType.toUpperCase()}</span>
                      <span>{selectedSample.id}</span>
                    </div>
                    <div><span className="font-bold">PATIENT:</span> {selectedSample.patientName}</div>
                    <div><span className="font-bold">ORDER ID:</span> {selectedSample.orderId}</div>
                    <div><span className="font-bold">COLLECTED:</span> {selectedSample.collectionDate || new Date().toISOString().split('T')[0]} {selectedSample.collectionTime || '08:30'}</div>
                    <div><span className="font-bold">BY:</span> {selectedSample.collectedBy || 'Sarah Jenkins'}</div>
                    
                    {/* barcode graphic lines */}
                    <div className="mt-3 pt-2 border-t border-slate-200 flex flex-col items-center gap-1">
                      <div className="h-6 w-full bg-slate-950 flex gap-[1.5px] items-stretch px-1">
                        {Array.from({ length: 42 }).map((_, i) => (
                          <div key={i} className="bg-white flex-1" style={{ opacity: i % 3 === 0 || i % 7 === 0 ? 0 : 1 }} />
                        ))}
                      </div>
                      <span className="text-[7px] text-slate-500 font-bold">{selectedSample.id}</span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 text-xs">
                  <Button variant="outline" size="sm" onClick={() => setShowLabelModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                    Close
                  </Button>
                  <Button size="sm" onClick={() => {
                    window.print();
                  }} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    Print Sticker
                  </Button>
                </div>
              </>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
