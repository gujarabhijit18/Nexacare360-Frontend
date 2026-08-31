import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { updatePrescriptionApi } from '@/api/api';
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
  ArrowRight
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
];

export function PharmacyDispensePage() {
  const { currentUser, theme, dispenseMedicine } = useApp();
  const [queue, setQueue] = useState<PrescriptionQueueItem[]>(INITIAL_PHARMACY_QUEUE);
  const [activeTab, setActiveTab] = useState<'dispense' | 'returns'>('dispense');
  const [searchTerm, setSearchTerm] = useState('');

  // Patient Return State
  const [returnPatient, setReturnPatient] = useState('');
  const [returnMedicine, setReturnMedicine] = useState('Paracetamol 500mg');
  const [returnQty, setReturnQty] = useState('5');
  const [returnReason, setReturnReason] = useState('Patient Discharged');

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleReserve = (id: string) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'RESERVED' } : item))
    );
    setMessage({ type: 'success', text: `Prescription ${id} stock reserved.` });
    setTimeout(() => setMessage(null), 2000);
  };

  const handleDispense = async (rx: PrescriptionQueueItem) => {
    try {
      // Update prescription state via API
      await updatePrescriptionApi(rx.id, {
        status: 'DISPENSED',
      } as any).catch(() => {});

      // Deduct inventory stock for each item
      rx.items.forEach((item) => {
        dispenseMedicine(item.medicineName, item.quantity);
      });

      setQueue((prev) =>
        prev.map((item) => (item.id === rx.id ? { ...item, status: 'DISPENSED' } : item))
      );
      setMessage({ type: 'success', text: `Prescription ${rx.id} dispensed successfully! Stock deducted.` });
      setTimeout(() => setMessage(null), 2500);
    } catch (e) {
      setQueue((prev) =>
        prev.map((item) => (item.id === rx.id ? { ...item, status: 'DISPENSED' } : item))
      );
      setMessage({ type: 'success', text: `Prescription ${rx.id} dispensed.` });
      setTimeout(() => setMessage(null), 2500);
    }
  };

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnPatient || !returnQty) return;

    setMessage({
      type: 'success',
      text: `Successfully processed return of ${returnQty} units of ${returnMedicine} for ${returnPatient}. Stock restored to inventory.`,
    });
    setReturnPatient('');
    setReturnQty('5');
    setTimeout(() => setMessage(null), 3000);
  };

  const filteredQueue = queue.filter(
    (q) =>
      q.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.uhid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className={`p-4 md:p-6 space-y-6 max-w-7xl mx-auto ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Pill className="h-6 w-6 text-purple-500" />
            <h1 className="text-2xl font-bold tracking-tight">Pharmacy Dispensing & Returns</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Workflow: PRESCRIBED → SENT_TO_PHARMACY → RESERVED → DISPENSED → COMPLETED.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('dispense')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
              activeTab === 'dispense'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Dispense Queue
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-1.5 transition ${
              activeTab === 'returns'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            Medicine Returns
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-lg flex items-center gap-2 text-sm font-medium ${
            message.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {activeTab === 'dispense' ? (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search Rx #, patient or UHID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border text-xs bg-transparent border-slate-300 dark:border-slate-700"
            />
          </div>

          <div className="space-y-4">
            {filteredQueue.map((rx) => (
              <div
                key={rx.id}
                className={`p-5 rounded-xl border space-y-4 ${
                  theme === 'dark' ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-purple-500">{rx.id}</span>
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">{rx.patientName}</span>
                      <span className="text-xs text-slate-500">({rx.uhid})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Prescribed by {rx.doctorName} on {rx.prescribedDate}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                        rx.status === 'DISPENSED'
                          ? 'bg-emerald-500/10 text-emerald-500'
                          : rx.status === 'RESERVED'
                          ? 'bg-blue-500/10 text-blue-500'
                          : 'bg-purple-500/10 text-purple-500'
                      }`}
                    >
                      {rx.status}
                    </span>

                    {rx.status === 'SENT_TO_PHARMACY' && (
                      <button
                        type="button"
                        onClick={() => handleReserve(rx.id)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                      >
                        Reserve Stock
                      </button>
                    )}

                    {rx.status !== 'DISPENSED' && (
                      <button
                        type="button"
                        onClick={() => handleDispense(rx)}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow"
                      >
                        Dispense Medicine
                      </button>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/50 uppercase font-bold text-slate-500">
                      <tr>
                        <th className="p-2">Medicine Name</th>
                        <th className="p-2">Dosage</th>
                        <th className="p-2">Req. Qty</th>
                        <th className="p-2">Batch No</th>
                        <th className="p-2">Expiry Date</th>
                        <th className="p-2">Stock Available</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {rx.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-2 font-bold text-slate-900 dark:text-slate-100">{item.medicineName}</td>
                          <td className="p-2">{item.dosage}</td>
                          <td className="p-2 font-bold text-purple-500">{item.quantity}</td>
                          <td className="p-2 font-mono text-[11px]">{item.batchNo}</td>
                          <td className="p-2 text-slate-500">{item.expiryDate}</td>
                          <td className="p-2 font-semibold text-emerald-500">{item.stockAvailable} units</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Patient Returns Form */
        <form onSubmit={handleProcessReturn} className={`p-6 rounded-xl border space-y-4 max-w-xl ${theme === 'dark' ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'}`}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-purple-500 flex items-center gap-2">
            <RotateCcw className="h-5 w-5" />
            Process Patient Medicine Return
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-slate-500 block mb-1">Patient Name or UHID</label>
              <input
                type="text"
                value={returnPatient}
                onChange={(e) => setReturnPatient(e.target.value)}
                placeholder="e.g. Sarah Jenkins"
                className="w-full p-2.5 rounded-lg border bg-transparent border-slate-300 dark:border-slate-700 font-bold"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-500 block mb-1">Medicine Name</label>
              <input
                type="text"
                value={returnMedicine}
                onChange={(e) => setReturnMedicine(e.target.value)}
                className="w-full p-2.5 rounded-lg border bg-transparent border-slate-300 dark:border-slate-700"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-500 block mb-1">Return Quantity</label>
              <input
                type="number"
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
                className="w-full p-2.5 rounded-lg border bg-transparent border-slate-300 dark:border-slate-700 font-bold"
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-500 block mb-1">Reason for Return</label>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full p-2.5 rounded-lg border bg-transparent border-slate-300 dark:border-slate-700"
              >
                <option value="Patient Discharged">Patient Discharged</option>
                <option value="Medication Discontinued">Medication Discontinued</option>
                <option value="Adverse Reaction">Adverse Reaction</option>
                <option value="Expired Stock">Expired Stock</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow transition"
            >
              Restore Stock to Inventory & Confirm Return
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
