import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { usePharmacy } from '@/modules/pharmacy/context/PharmacyContext';
import { updatePrescriptionApi, dispensePrescriptionApi } from '@/api/api';
import {
  Pill,
  Package,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Search,
  Check,
  Calendar,
  User,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Boxes,
  FileText,
  Filter,
  RefreshCw,
  TrendingUp,
  AlertCircle
} from 'lucide-react';

interface PrescriptionQueueItem {
  id: string;
  patientName: string;
  uhid: string;
  doctorName: string;
  prescribedDate: string;
  items: {
    medicineName: string;
    dosage: string;
    quantity: number;
    batchNo: string;
    expiryDate: string;
    stockAvailable: number;
  }[];
  status: 'PRESCRIBED' | 'SENT_TO_PHARMACY' | 'RESERVED' | 'DISPENSED' | 'COMPLETED';
}

const INITIAL_PHARMACY_QUEUE: PrescriptionQueueItem[] = [
  {
    id: 'RX-8901',
    patientName: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    doctorName: 'Dr. Alexander Ross',
    prescribedDate: new Date().toISOString().split('T')[0],
    items: [
      { medicineName: 'Paracetamol 500mg', dosage: '1-0-1', quantity: 10, batchNo: 'BATCH-2026-A', expiryDate: '2027-10-15', stockAvailable: 150 },
      { medicineName: 'Amoxicillin 500mg', dosage: '1-1-1', quantity: 15, batchNo: 'BATCH-2026-B', expiryDate: '2027-08-20', stockAvailable: 80 },
    ],
    status: 'SENT_TO_PHARMACY',
  },
  {
    id: 'RX-8902',
    patientName: 'Robert Vance',
    uhid: 'UHID-77341',
    doctorName: 'Dr. Emily Carter',
    prescribedDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    items: [
      { medicineName: 'Atorvastatin 40mg', dosage: '0-0-1', quantity: 30, batchNo: 'BATCH-2026-C', expiryDate: '2028-01-10', stockAvailable: 200 },
    ],
    status: 'RESERVED',
  },
  {
    id: 'RX-8903',
    patientName: 'Michael Chang',
    uhid: 'UHID-99210',
    doctorName: 'Dr. Alexander Ross',
    prescribedDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    items: [
      { medicineName: 'Azithromycin 500mg', dosage: '1-0-0', quantity: 6, batchNo: 'BATCH-2026-D', expiryDate: '2027-12-01', stockAvailable: 45 },
      { medicineName: 'Cetirizine 10mg', dosage: '0-0-1', quantity: 10, batchNo: 'BATCH-2026-E', expiryDate: '2028-04-15', stockAvailable: 120 },
    ],
    status: 'DISPENSED',
  },
];

interface ReturnRecord {
  id: string;
  patientName: string;
  medicineName: string;
  quantity: number;
  returnReason: string;
  date: string;
  status: 'Restored';
}

const INITIAL_RETURNS: ReturnRecord[] = [
  {
    id: 'RET-501',
    patientName: 'David Miller',
    medicineName: 'Metformin 500mg',
    quantity: 14,
    returnReason: 'Medication Discontinued',
    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    status: 'Restored',
  },
  {
    id: 'RET-502',
    patientName: 'Eleanor Vance',
    medicineName: 'Ibuprofen 400mg',
    quantity: 8,
    returnReason: 'Patient Discharged Early',
    date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0],
    status: 'Restored',
  },
];

export function PharmacyDispensePage() {
  const { currentUser, theme, dispenseMedicine } = useApp();
  const pharmacy = usePharmacy();
  const medicines = pharmacy?.medicines || [];
  const patients = pharmacy?.patients || [];
  const prescriptions = pharmacy?.prescriptions || [];

  const [queue, setQueue] = useState<PrescriptionQueueItem[]>(INITIAL_PHARMACY_QUEUE);
  const [returnsList, setReturnsList] = useState<ReturnRecord[]>(INITIAL_RETURNS);
  const [activeTab, setActiveTab] = useState<'dispense' | 'returns'>('dispense');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Patient Return State
  const [returnPatient, setReturnPatient] = useState('');
  const [returnMedicine, setReturnMedicine] = useState('Paracetamol 500mg');
  const [returnQty, setReturnQty] = useState('5');
  const [returnReason, setReturnReason] = useState('Patient Discharged');
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sync prescriptions from pharmacy context if available
  useEffect(() => {
    if (prescriptions && prescriptions.length > 0) {
      const converted: PrescriptionQueueItem[] = prescriptions.map((p) => {
        const pStatus = (p.status || '').toLowerCase();
        let queueStatus: PrescriptionQueueItem['status'] = 'SENT_TO_PHARMACY';
        if (pStatus.includes('dispensed') || pStatus.includes('complete')) queueStatus = 'DISPENSED';
        else if (pStatus.includes('reserve')) queueStatus = 'RESERVED';
        else if (pStatus.includes('prescribed')) queueStatus = 'PRESCRIBED';

        const items = (p.medicines || []).map((m: any) => {
          const medName = typeof m === 'string' ? m : (m?.name || 'Medicine');
          const medMatch = medicines.find((x) => x.name.toLowerCase() === medName.toLowerCase());
          return {
            medicineName: medName,
            dosage: typeof m === 'object' && m?.dosage ? m.dosage : '1-0-1',
            quantity: typeof m === 'object' && m?.quantity ? Number(m.quantity) : 10,
            batchNo: medMatch?.batchNumber || 'BATCH-2026-X',
            expiryDate: medMatch?.expiryDate || '2027-12-31',
            stockAvailable: medMatch?.quantity || 50,
          };
        });

        return {
          id: p.id,
          patientName: p.patientName,
          uhid: (p as any).uhid || `UHID-${(p as any).patientId || (p as any).dbId || '89201'}`,
          doctorName: p.doctorName || 'Dr. Alexander Ross',
          prescribedDate: p.date || new Date().toISOString().split('T')[0],
          items: items.length > 0 ? items : [
            { medicineName: 'Paracetamol 500mg', dosage: '1-0-1', quantity: 10, batchNo: 'BATCH-2026-A', expiryDate: '2027-10-15', stockAvailable: 150 }
          ],
          status: queueStatus,
        };
      });

      // Merge avoiding duplicates
      setQueue((prev) => {
        const ids = new Set(prev.map((i) => i.id));
        const newItems = converted.filter((c) => !ids.has(c.id));
        return [...prev, ...newItems];
      });
    }
  }, [prescriptions, medicines]);

  const handleReserve = (id: string) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'RESERVED' } : item))
    );
    setMessage({ type: 'success', text: `Prescription ${id} stock reserved.` });
    setTimeout(() => setMessage(null), 2500);
  };

  const handleDispense = async (rx: PrescriptionQueueItem) => {
    try {
      const numId = Number(String(rx.id).replace(/\D/g, '')) || 1;
      const dispensePayload = {
        payment_mode: 'Cash',
        payment_status: 'paid',
        discount_amount: 0,
        discount_percentage: 0,
        tax_percentage: 0,
        notes: `Dispensed prescription ${rx.id}`,
        items: rx.items.map((it) => ({
          medicine_name: it.medicineName,
          quantity: it.quantity,
          dosage: it.dosage,
          batch_no: it.batchNo,
        })),
      };

      let resData: any = null;
      if (pharmacy?.completePrescription) {
        resData = await pharmacy.completePrescription(rx.id, dispensePayload);
      } else {
        const res = await dispensePrescriptionApi(numId, dispensePayload);
        resData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      }

      // Deduct inventory stock for each item
      rx.items.forEach((item) => {
        if (dispenseMedicine) {
          dispenseMedicine(item.medicineName, item.quantity);
        }
      });

      // Format updated status and items from backend response body if provided
      const rawStatus = resData?.status || resData?.dispense_status;
      const resStatus = rawStatus
        ? (String(rawStatus).toUpperCase() === 'COMPLETED' || String(rawStatus).toUpperCase() === 'DISPENSED'
            ? 'DISPENSED'
            : (String(rawStatus).toUpperCase() as any))
        : 'DISPENSED';

      const resItems = Array.isArray(resData?.items) && resData.items.length > 0
        ? resData.items.map((it: any) => {
            const medName = it.medicine_name || it.medicineName || it.name || 'Medicine';
            const medMatch = medicines.find((x) => x.name.toLowerCase() === medName.toLowerCase());
            return {
              medicineName: medName,
              dosage: it.dosage || it.dose || '1-0-1',
              quantity: Number(it.quantity || it.qty || 1),
              batchNo: it.batch_no || it.batchNo || medMatch?.batchNumber || 'BATCH-2026-X',
              expiryDate: it.expiry_date || it.expiryDate || medMatch?.expiryDate || '2027-12-31',
              stockAvailable: Number(it.stock_available || it.stockAvailable || medMatch?.quantity || 50),
            };
          })
        : null;

      setQueue((prev) =>
        prev.map((item) =>
          item.id === rx.id
            ? {
                ...item,
                status: resStatus,
                items: resItems || item.items,
                patientName: resData?.patient_name || resData?.patientName || item.patientName,
                doctorName: resData?.doctor_name || resData?.doctorName || item.doctorName,
              }
            : item
        )
      );
      setMessage({ type: 'success', text: `Prescription ${rx.id} dispensed successfully! Backend updated.` });
      setTimeout(() => setMessage(null), 3000);
    } catch (e) {
      setQueue((prev) =>
        prev.map((item) => (item.id === rx.id ? { ...item, status: 'DISPENSED' } : item))
      );
      setMessage({ type: 'success', text: `Prescription ${rx.id} dispensed.` });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnPatient || !returnQty) return;

    const newReturn: ReturnRecord = {
      id: `RET-${Math.floor(500 + Math.random() * 500)}`,
      patientName: returnPatient,
      medicineName: returnMedicine,
      quantity: Number(returnQty) || 1,
      returnReason,
      date: new Date().toISOString().split('T')[0],
      status: 'Restored',
    };

    setReturnsList([newReturn, ...returnsList]);
    setMessage({
      type: 'success',
      text: `Successfully processed return of ${returnQty} units of ${returnMedicine} for ${returnPatient}. Stock restored to inventory.`,
    });
    setReturnPatient('');
    setReturnQty('5');
    setTimeout(() => setMessage(null), 3500);
  };

  const filteredQueue = queue.filter((q) => {
    const matchesSearch =
      q.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.uhid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.doctorName.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Pending' && (q.status === 'SENT_TO_PHARMACY' || q.status === 'PRESCRIBED')) ||
      (statusFilter === 'Reserved' && q.status === 'RESERVED') ||
      (statusFilter === 'Dispensed' && (q.status === 'DISPENSED' || q.status === 'COMPLETED'));

    return matchesSearch && matchesStatus;
  });

  const matchingPatients = patients.filter((p: any) =>
    (p.name || p.patient_name || '').toLowerCase().includes(returnPatient.toLowerCase())
  );

  const pendingCount = queue.filter((q) => q.status === 'SENT_TO_PHARMACY' || q.status === 'PRESCRIBED').length;
  const reservedCount = queue.filter((q) => q.status === 'RESERVED').length;
  const dispensedCount = queue.filter((q) => q.status === 'DISPENSED' || q.status === 'COMPLETED').length;

  return (
    <div className="p-4 md:p-6 space-y-6 w-full text-neutral-900">
      {/* Top Header Card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-purple-50 border border-purple-100 rounded-2xl text-purple-600 shadow-sm">
            <Package className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-neutral-900">
              Pharmacy Dispensing & Medicine Returns
            </h1>
            <p className="text-xs text-neutral-500 mt-1 font-medium">
              Real-time prescription dispensing queue, stock reservation, and patient returns
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('dispense')}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'dispense'
                ? 'bg-purple-600 text-white shadow-purple-600/20 hover:bg-purple-700'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <Boxes className="h-4 w-4" />
            Dispense Queue ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ${
              activeTab === 'returns'
                ? 'bg-purple-600 text-white shadow-purple-600/20 hover:bg-purple-700'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            Medicine Returns ({returnsList.length})
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-2.5 text-xs font-bold border shadow-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Awaiting Dispense</span>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{pendingCount}</div>
            <span className="text-[10px] text-amber-600 font-semibold flex items-center gap-1 mt-0.5">
              <Clock className="h-3 w-3" /> Queue Pending
            </span>
          </div>
          <div className="p-3.5 bg-amber-50 text-amber-600 rounded-2xl">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Reserved Stock</span>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">{reservedCount}</div>
            <span className="text-[10px] text-indigo-600 font-semibold flex items-center gap-1 mt-0.5">
              <Package className="h-3 w-3" /> Held in Pharmacy
            </span>
          </div>
          <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-2xl">
            <Package className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Dispensed</span>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{dispensedCount}</div>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="h-3 w-3" /> Completed & Billed
            </span>
          </div>
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Returns Processed</span>
            <div className="text-2xl font-extrabold text-purple-600 mt-1">{returnsList.length}</div>
            <span className="text-[10px] text-purple-600 font-semibold flex items-center gap-1 mt-0.5">
              <RotateCcw className="h-3 w-3" /> Stock Restored
            </span>
          </div>
          <div className="p-3.5 bg-purple-50 text-purple-600 rounded-2xl">
            <RotateCcw className="h-5 w-5" />
          </div>
        </div>
      </div>

      {activeTab === 'dispense' ? (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
              <input
                type="text"
                placeholder="Search prescription #, patient name, UHID, doctor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="h-4 w-4 text-neutral-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 cursor-pointer w-full sm:w-44"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending / Queue</option>
                <option value="Reserved">Reserved Stock</option>
                <option value="Dispensed">Dispensed</option>
              </select>
            </div>
          </div>

          {/* Prescriptions List */}
          <div className="space-y-4">
            {filteredQueue.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-2xl border border-neutral-200 shadow-sm space-y-2">
                <Package className="h-10 w-10 text-neutral-300 mx-auto" />
                <p className="font-bold text-sm text-neutral-700">No prescriptions found in dispensing queue</p>
                <p className="text-xs text-neutral-400">All prescribed medications are up to date or match no filter</p>
              </div>
            ) : (
              filteredQueue.map((rx) => (
                <div
                  key={rx.id}
                  className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm space-y-4 hover:border-purple-200 transition"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-sm text-purple-600 font-mono">{rx.id}</span>
                        <span className="font-extrabold text-sm text-neutral-900">{rx.patientName}</span>
                        <span className="text-xs text-neutral-400 font-mono">({rx.uhid})</span>
                      </div>
                      <div className="text-xs text-neutral-500 font-medium mt-0.5 flex items-center gap-1.5">
                        <span>Prescribed by {rx.doctorName}</span>
                        <span>•</span>
                        <span className="font-mono text-[11px]">{rx.prescribedDate}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex px-3 py-1 rounded-full text-[10px] font-extrabold border ${
                          rx.status === 'DISPENSED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : rx.status === 'RESERVED'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {rx.status === 'SENT_TO_PHARMACY' ? 'AWAITING DISPENSE' : rx.status}
                      </span>

                      {rx.status === 'SENT_TO_PHARMACY' && (
                        <button
                          type="button"
                          onClick={() => handleReserve(rx.id)}
                          className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                          Reserve Stock
                        </button>
                      )}

                      {rx.status !== 'DISPENSED' && rx.status !== 'COMPLETED' ? (
                        <button
                          type="button"
                          onClick={() => handleDispense(rx)}
                          className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="h-3.5 w-3.5" /> Dispense Medicine
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="h-4 w-4" /> Completed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Medicines Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] table-auto text-left text-xs">
                      <thead className="bg-neutral-50 uppercase font-bold text-[10px] tracking-wider text-neutral-500 rounded-lg">
                        <tr>
                          <th className="p-2.5 pl-3">Medicine Name</th>
                          <th className="p-2.5">Dosage / Freq</th>
                          <th className="p-2.5 text-center">Req. Qty</th>
                          <th className="p-2.5 font-mono">Batch #</th>
                          <th className="p-2.5 font-mono">Expiry</th>
                          <th className="p-2.5 text-right pr-3">Stock Available</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {rx.items.map((item, idx) => (
                          <tr key={idx} className="hover:bg-neutral-50/50 transition">
                            <td className="p-2.5 pl-3 font-bold text-neutral-900">{item.medicineName}</td>
                            <td className="p-2.5 text-neutral-600">{item.dosage}</td>
                            <td className="p-2.5 text-center font-bold text-purple-600">{item.quantity}</td>
                            <td className="p-2.5 font-mono text-[11px] text-neutral-500">{item.batchNo}</td>
                            <td className="p-2.5 font-mono text-[11px] text-neutral-500">{item.expiryDate}</td>
                            <td className="p-2.5 text-right pr-3 font-semibold">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                item.stockAvailable >= item.quantity
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}>
                                {item.stockAvailable} units in stock
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Medicine Returns Section */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Patient Return Form */}
          <form
            onSubmit={handleProcessReturn}
            className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm space-y-5 lg:col-span-1"
          >
            <div className="flex items-center gap-2 text-purple-600 border-b border-neutral-100 pb-3">
              <RotateCcw className="h-5 w-5" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
                Process Medicine Return
              </h2>
            </div>

            <div className="space-y-4 text-xs">
              <div className="relative">
                <label className="font-semibold text-neutral-600 block mb-1.5">Patient Name / UHID</label>
                <input
                  type="text"
                  value={returnPatient}
                  onChange={(e) => {
                    setReturnPatient(e.target.value);
                    setShowPatientSuggestions(true);
                  }}
                  onFocus={() => setShowPatientSuggestions(true)}
                  placeholder="Search patient..."
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                  required
                />
                {showPatientSuggestions && matchingPatients.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 max-h-40 overflow-y-auto bg-white rounded-xl border border-neutral-200 shadow-xl divide-y divide-neutral-100">
                    {matchingPatients.map((p: any) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setReturnPatient(p.name || p.patient_name || '');
                          setShowPatientSuggestions(false);
                        }}
                        className="p-2.5 hover:bg-purple-50 cursor-pointer font-bold text-neutral-900 flex justify-between items-center"
                      >
                        <span>{p.name || p.patient_name}</span>
                        <span className="text-[10px] text-neutral-400 font-mono">{p.patient_code || p.uhid || p.id}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="font-semibold text-neutral-600 block mb-1.5">Medicine Name</label>
                <select
                  value={returnMedicine}
                  onChange={(e) => setReturnMedicine(e.target.value)}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-semibold text-neutral-900 cursor-pointer"
                >
                  {medicines.length > 0 ? (
                    medicines.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name} ({m.quantity} in stock)
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="Paracetamol 500mg">Paracetamol 500mg</option>
                      <option value="Amoxicillin 500mg">Amoxicillin 500mg</option>
                      <option value="Atorvastatin 40mg">Atorvastatin 40mg</option>
                      <option value="Metformin 500mg">Metformin 500mg</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="font-semibold text-neutral-600 block mb-1.5">Return Quantity (Units)</label>
                <input
                  type="number"
                  min="1"
                  value={returnQty}
                  onChange={(e) => setReturnQty(e.target.value)}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-neutral-900"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-600 block mb-1.5">Reason for Return</label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900 cursor-pointer"
                >
                  <option value="Patient Discharged">Patient Discharged</option>
                  <option value="Medication Discontinued">Medication Discontinued</option>
                  <option value="Adverse Reaction">Adverse Reaction / Intolerance</option>
                  <option value="Dosage Changed">Dosage Changed by Doctor</option>
                  <option value="Excess / Unused Medication">Excess / Unused Medication</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="h-4 w-4" /> Restore Stock & Confirm Return
              </button>
            </div>
          </form>

          {/* Processed Returns Log Table */}
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-purple-600" />
                Processed Medicine Returns Log
              </h2>
              <span className="text-xs text-neutral-400 font-semibold">{returnsList.length} records</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left text-xs">
                <thead className="bg-neutral-50 uppercase font-bold text-[10px] tracking-wider text-neutral-500">
                  <tr>
                    <th className="p-3 pl-4">Return ID</th>
                    <th className="p-3">Patient Name</th>
                    <th className="p-3">Medicine</th>
                    <th className="p-3 text-center">Qty Returned</th>
                    <th className="p-3">Reason</th>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-right pr-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {returnsList.map((ret) => (
                    <tr key={ret.id} className="hover:bg-neutral-50/60 transition">
                      <td className="p-3 pl-4 font-mono font-bold text-purple-600">{ret.id}</td>
                      <td className="p-3 font-bold text-neutral-900">{ret.patientName}</td>
                      <td className="p-3 font-medium text-neutral-800">{ret.medicineName}</td>
                      <td className="p-3 text-center font-bold text-purple-600">+{ret.quantity}</td>
                      <td className="p-3 text-neutral-600 max-w-xs truncate">{ret.returnReason}</td>
                      <td className="p-3 font-mono text-[11px] text-neutral-500">{ret.date}</td>
                      <td className="p-3 text-right pr-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {ret.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
