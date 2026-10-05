import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { useApp } from '@/context/AppContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  Radio,
  Clock,
  Activity,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  User,
  Plus,
  Search,
  Download,
  Check
} from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface RadiologyOrder {
  id: string;
  patientName: string;
  uhid: string;
  modality: 'X-Ray' | 'CT Scan' | 'MRI' | 'Ultrasound' | 'Mammography' | 'PET-CT';
  bodyPart: string;
  orderingDoctor: string;
  priority: 'Routine' | 'Urgent' | 'STAT';
  orderDate: string;
  status: 'ORDERED' | 'SCHEDULED' | 'PATIENT_READY' | 'SCAN_COMPLETED' | 'RESULT_ENTERED' | 'VERIFIED' | 'REPORT_READY';
  findings?: string;
  impression?: string;
  technician?: string;
}

const INITIAL_RADIOLOGY_ORDERS: RadiologyOrder[] = [
  {
    id: 'RAD-101',
    patientName: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    modality: 'X-Ray',
    bodyPart: 'Chest AP/Lateral',
    orderingDoctor: 'Dr. Alexander Ross',
    priority: 'Urgent',
    orderDate: new Date().toISOString().split('T')[0],
    status: 'ORDERED',
  },
  {
    id: 'RAD-102',
    patientName: 'Robert Vance',
    uhid: 'UHID-77341',
    modality: 'CT Scan',
    bodyPart: 'Brain Non-Contrast',
    orderingDoctor: 'Dr. Emily Carter',
    priority: 'STAT',
    orderDate: new Date().toISOString().split('T')[0],
    status: 'SCHEDULED',
    technician: 'Tech Michael',
  },
  {
    id: 'RAD-103',
    patientName: 'Michael Chang',
    uhid: 'UHID-99210',
    modality: 'MRI',
    bodyPart: 'Lumbar Spine',
    orderingDoctor: 'Dr. Ross',
    priority: 'Routine',
    orderDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    status: 'REPORT_READY',
    findings: 'No significant disc herniation. Mild facet arthropathy at L4-L5.',
    impression: 'Unremarkable MRI Lumbar Spine.',
    technician: 'Tech Sarah',
  },
];

export function RadiologyModulePage() {
  const { currentUser, theme } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const userRole = currentUser?.role || 'radiology';

  const pathPage = location.pathname.split('/').pop() || 'radiology-orders';
  const [activeTab, setActiveTab] = useState<string>(
    pathPage.startsWith('radiology-') ? pathPage : 'radiology-orders'
  );

  const [orders, setOrders] = useState<RadiologyOrder[]>(INITIAL_RADIOLOGY_ORDERS);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<RadiologyOrder | null>(null);

  useOverlayScrollLock(!!selectedOrder);

  // Result entry form
  const [findings, setFindings] = useState('');
  const [impression, setImpression] = useState('');

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleStatusTransition = (id: string, newStatus: RadiologyOrder['status']) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: newStatus } : o))
    );
    setMessage({ type: 'success', text: `Radiology Order ${id} updated to ${newStatus}!` });
    setTimeout(() => setMessage(null), 2000);
  };

  const handleSaveResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !findings || !impression) return;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === selectedOrder.id
          ? {
              ...o,
              findings,
              impression,
              status: 'REPORT_READY',
            }
          : o
      )
    );

    setSelectedOrder(null);
    setFindings('');
    setImpression('');
    setMessage({ type: 'success', text: `Radiology report finalized and set to REPORT_READY!` });
    setTimeout(() => setMessage(null), 2500);
  };

  const filteredOrders = orders.filter(
    (o) =>
      o.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.uhid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.modality.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className={`p-4 md:p-6 space-y-6 max-w-7xl mx-auto ${theme === 'dark' ? 'text-white' : 'text-neutral-900'}`}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-6 w-6 text-cyan-500" />
            <PageHeader title="Radiology & Imaging Sub-System" />
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Workflow: ORDERED → SCHEDULED → PATIENT_READY → SCAN_COMPLETED → RESULT_ENTERED → VERIFIED → REPORT_READY.
          </p>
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

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800 space-x-4 text-xs font-bold">
        {[
          { id: 'radiology-orders', label: 'Radiology Orders', icon: Radio },
          { id: 'radiology-schedule', label: 'Modality Schedule', icon: Clock },
          { id: 'radiology-processing', label: 'Acquisition & Processing', icon: Activity },
          { id: 'radiology-reports', label: 'Reports & DICOM Findings', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                navigate(`/${userRole}/${tab.id}`);
              }}
              className={`pb-2 border-b-2 flex items-center gap-1.5 transition ${
                activeTab === tab.id
                  ? 'border-cyan-500 text-cyan-500'
                  : 'border-transparent text-neutral-500 hover:text-neutral-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Table & Actions */}
      <div className="space-y-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search patient, UHID or modality..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border text-xs bg-transparent border-neutral-300 dark:border-neutral-700"
          />
        </div>

        <div className={`overflow-x-auto rounded-xl border shadow-sm ${theme === 'dark' ? 'bg-neutral-900/60 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <table className="w-full min-w-[720px] table-auto text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-800/50 uppercase font-bold text-neutral-500 border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="p-3">Order ID</th>
                <th className="p-3">Patient & UHID</th>
                <th className="p-3">Modality & Body Part</th>
                <th className="p-3">Ordering Doctor</th>
                <th className="p-3">Priority</th>
                <th className="p-3">Workflow Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30">
                  <td className="p-3 font-bold text-cyan-500">{o.id}</td>
                  <td className="p-3">
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100">{o.patientName}</div>
                    <div className="text-[10px] text-neutral-500">{o.uhid}</div>
                  </td>
                  <td className="p-3">
                    <span className="font-bold text-neutral-800 dark:text-neutral-200">{o.modality}</span>
                    <div className="text-[10px] text-neutral-500">{o.bodyPart}</div>
                  </td>
                  <td className="p-3 text-neutral-600 dark:text-neutral-300">{o.orderingDoctor}</td>
                  <td className="p-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                        o.priority === 'STAT'
                          ? 'bg-rose-500/10 text-rose-500'
                          : o.priority === 'Urgent'
                          ? 'bg-amber-500/10 text-amber-500'
                          : 'bg-neutral-500/10 text-neutral-500'
                      }`}
                    >
                      {o.priority}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-500">
                      {o.status}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    {o.status === 'ORDERED' && (
                      <button
                        type="button"
                        onClick={() => handleStatusTransition(o.id, 'SCHEDULED')}
                        className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-700 text-white rounded text-[10px] font-bold"
                      >
                        Schedule Slot
                      </button>
                    )}
                    {o.status === 'SCHEDULED' && (
                      <button
                        type="button"
                        onClick={() => handleStatusTransition(o.id, 'SCAN_COMPLETED')}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold"
                      >
                        Mark Scan Done
                      </button>
                    )}
                    {o.status === 'SCAN_COMPLETED' && (
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[10px] font-bold"
                      >
                        Enter Findings
                      </button>
                    )}
                    {o.status === 'REPORT_READY' && (
                      <button
                        type="button"
                        onClick={() => alert(`Radiology Report for ${o.patientName}:\nFindings: ${o.findings}\nImpression: ${o.impression}`)}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold flex items-center gap-1 ml-auto"
                      >
                        <FileText className="h-3 w-3" /> View Report
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Result Entry Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-xl border p-6 space-y-4 ${theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'}`}>
            <h2 className="text-base font-bold uppercase tracking-wider text-cyan-500 flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Enter Radiology Findings — {selectedOrder.modality} ({selectedOrder.patientName})
            </h2>

            <form onSubmit={handleSaveResult} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-neutral-500 block mb-1">Radiological Findings</label>
                <textarea
                  rows={4}
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  placeholder="Enter detailed radiological findings..."
                  className="w-full p-2.5 rounded-lg border bg-transparent border-neutral-300 dark:border-neutral-700"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-500 block mb-1">Radiologist Impression</label>
                <textarea
                  rows={2}
                  value={impression}
                  onChange={(e) => setImpression(e.target.value)}
                  placeholder="Summary diagnostic impression..."
                  className="w-full p-2.5 rounded-lg border bg-transparent border-neutral-300 dark:border-neutral-700 font-bold"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow"
                >
                  Finalize & Sign Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
