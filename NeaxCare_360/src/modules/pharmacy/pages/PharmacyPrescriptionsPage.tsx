import { useState } from 'react';
import { X, CheckCircle, AlertCircle, ShoppingCart } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { DataTable, SearchFilterBar, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import type { Prescription } from '../types';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { ExpandableText } from '@/components/ui/expandable-text';

export function PharmacyPrescriptionsPage() {
  const { medicines, prescriptions, patients, doctors, getPrescription, loadAllData, loading } = usePharmacy();
  const { role } = useParams<{ role: string }>();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState<Prescription | null>(null);

  const getPatientDisplayName = (row: { patientId?: string; patientName: string }) => {
    const matched = patients.find((p: any) =>
      (row.patientId && (String(p.id) === String(row.patientId) || String(p.patient_id) === String(row.patientId) || String(p.user_id) === String(row.patientId))) ||
      (p.patient_code && (p.patient_code.toLowerCase() === row.patientName.toLowerCase() || p.patient_code.replace(/^PAT-?/i, '').toLowerCase() === row.patientName.replace(/^PAT-?/i, '').toLowerCase())) ||
      (row.patientName.startsWith('PAT-') && String(p.id) === row.patientName.replace(/^PAT-?/i, '')) ||
      (row.patientName.startsWith('Patient #') && String(p.id) === row.patientName.replace(/\D/g, ''))
    );
    return matched
      ? (matched.name || `${matched.first_name || ''} ${matched.last_name || ''}`.trim() || matched.user?.name || row.patientName)
      : row.patientName;
  };

  const getDoctorDisplayName = (row: { doctorId?: string; doctorName: string }) => {
    const matched = doctors.find((d: any) =>
      (row.doctorId && (String(d.id) === String(row.doctorId) || String(d.doctor_id) === String(row.doctorId) || String(d.user_id) === String(row.doctorId) || String(d.user?.id) === String(row.doctorId))) ||
      (row.doctorName.includes('#') && (
        String(d.id) === row.doctorName.replace(/\D/g, '') ||
        String(d.doctor_id) === row.doctorName.replace(/\D/g, '') ||
        String(d.user_id) === row.doctorName.replace(/\D/g, '') ||
        String(d.user?.id) === row.doctorName.replace(/\D/g, '')
      )) ||
      (row.doctorName.startsWith('DOC-') && (
        String(d.id) === row.doctorName.replace(/^DOC-?/i, '') ||
        String(d.doctor_id) === row.doctorName.replace(/^DOC-?/i, '') ||
        String(d.user_id) === row.doctorName.replace(/^DOC-?/i, '') ||
        String(d.user?.id) === row.doctorName.replace(/^DOC-?/i, '')
      ))
    );
    let displayName = matched
      ? (matched.name || `${matched.first_name || ''} ${matched.last_name || ''}`.trim() || matched.user?.name || row.doctorName)
      : row.doctorName;
    if (displayName && !displayName.startsWith('Dr.') && !displayName.startsWith('Doctor #')) {
      displayName = `Dr. ${displayName}`;
    }
    return displayName;
  };

  const handleViewDetails = async (row: Prescription) => {
    setSelected(row);
    if (getPrescription) {
      try {
        console.log(`Fetching GET /api/v1/pharmacy/prescriptions for ID: ${row.id}`);
        const detail = await getPrescription(row.id);
        if (detail) {
          setSelected((prev) => (prev ? { ...prev, ...detail } : prev));
        }
      } catch (err) {
        console.warn(`Failed to fetch prescription details for ID ${row.id}:`, err);
      }
    }
  };

  const rows = prescriptions
    .filter((item) => statusFilter === 'All' || item.status === statusFilter)
    .filter((item) => {
      const pName = getPatientDisplayName(item);
      const dName = getDoctorDisplayName(item);
      const matchesSearch =
        item.id.toLowerCase().includes(search.toLowerCase()) ||
        item.patientName.toLowerCase().includes(search.toLowerCase()) ||
        pName.toLowerCase().includes(search.toLowerCase()) ||
        item.doctorName.toLowerCase().includes(search.toLowerCase()) ||
        dName.toLowerCase().includes(search.toLowerCase());
      return matchesSearch;
    });

  const getMedicineValidation = (name: string) => {
    const med = medicines.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (!med) {
      return { status: 'Not Found', text: 'Not Found in Catalog', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20', valid: false };
    }
    if (med.status === 'Expired') {
      return { status: 'Expired', text: `Expired (${med.expiryDate})`, color: 'text-rose-400 bg-rose-500/10 border-rose-500/20', valid: false };
    }
    if (med.quantity <= 0) {
      return { status: 'Out of Stock', text: 'Out of Stock', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20', valid: false };
    }
    if (med.status === 'Low Stock') {
      return { status: 'Low Stock', text: `Low Stock (${med.quantity} left)`, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20', valid: true };
    }
    return { status: 'Available', text: `Available (${med.quantity} left)`, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', valid: true };
  };

  const handleValidateAndBill = (prescription: Prescription) => {
    const invoiceItems = prescription.medicines.map((medName) => {
      const med = medicines.find((m) => m.name.toLowerCase() === medName.toLowerCase());
      return {
        medicineId: med?.id ?? `MED-TEMP-${Date.now()}`,
        medicineName: med?.name ?? medName,
        unitPrice: med?.price ?? 50,
        quantity: 1,
      };
    });

    const patDisplayName = getPatientDisplayName(prescription);
    const patientObj = patients.find(
      (p: any) => (p.name || `${p.first_name} ${p.last_name}`).toLowerCase() === patDisplayName.toLowerCase()
    );
    const prefilledPatientName = patientObj
      ? `${patientObj.name || `${patientObj.first_name} ${patientObj.last_name}`} (#${patientObj.id})`
      : patDisplayName;

    navigate(`/${role}/pharmacy-billing`, {
      state: {
        prefilledInvoice: {
          patientName: prefilledPatientName,
          items: invoiceItems,
          prescriptionId: prescription.id,
        },
      },
    });
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PageHeader
        title="Prescription Management"
        subtitle="Validate and complete prescriptions with medicine mapping"
        action={<RefreshButton onRefresh={() => loadAllData()} loading={loading} />}
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search prescription, patient, doctor..."
        filterLabel="Status"
        filterValue={statusFilter}
        filterOptions={['All', 'Approved', 'Pending', 'Completed']}
        onFilterChange={setStatusFilter}
      />

      <DataTable
        rows={rows}
        columns={[
          {
            key: 'id',
            header: 'Prescription',
            render: (row) => (
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 shadow-sm">
                {row.id}
              </span>
            ),
          },
          {
            key: 'patient',
            header: 'Patient',
            render: (row) => <span className="font-medium text-slate-200">{getPatientDisplayName(row)}</span>,
          },
          {
            key: 'doctor',
            header: 'Doctor',
            render: (row) => getDoctorDisplayName(row),
          },
          { key: 'date', header: 'Date', render: (row) => row.date },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <ViewActionButton
                onClick={() => handleViewDetails(row)}
                title="View Details"
                size={12}
              />
            ),
          },
        ]}
      />

      {selected && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setSelected(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[520px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white">Prescription Details</h3>
              <button type="button" onClick={() => setSelected(null)} className="p-1 rounded hover:bg-white/5 text-slate-300">
                <X size={15} />
              </button>
            </div>
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 text-slate-300 bg-white/5 p-3 rounded-xl border border-white/5">
                <p>Prescription Number: <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold text-indigo-400 bg-indigo-500/20 border border-indigo-500/30">{selected.id}</span></p>
                <p>Date: <span className="text-white">{selected.date}</span></p>
                <p>Patient: <span className="text-white font-semibold">{getPatientDisplayName(selected)}</span></p>
                <p>Doctor: <span className="text-white">{getDoctorDisplayName(selected)}</span></p>
              </div>

              <div className="space-y-2">
                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Prescribed Medicines & Stock Validation</p>
                <div className="space-y-2">
                  {selected.medicines.map((medicineName) => {
                    const validation = getMedicineValidation(medicineName);
                    return (
                      <ResponsiveLayout
                        className="min-h-full space-y-6 text-slate-800 p-4 md:p-6 flex justify-between items-center bg-black/30 p-2.5 rounded-lg border border-white/5"
                        fullWidth
                        padding="none"
                      >
                        <div className="flex items-center gap-2">
                          {validation.valid ? (
                            <CheckCircle size={14} className="text-emerald-500 shrink-0" />
                          ) : (
                            <AlertCircle size={14} className="text-rose-500 shrink-0" />
                          )}
                          <span className="text-white font-medium">{medicineName}</span>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold ${validation.color}`}>
                          {validation.text}
                        </span>
                      </ResponsiveLayout>
                    );
                  })}
                </div>
              </div>

              <p className="text-slate-400">
                Notes: <span className="text-white"><ExpandableText text={selected.notes || '—'} maxLength={100} /></span>
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-white/5">
                <div>
                  <span className="text-slate-450 mr-2 text-[10px] uppercase font-bold">Status:</span>
                  <StatusBadge status={selected.status} />
                </div>
                {selected.status !== 'Completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleValidateAndBill(selected);
                      setSelected(null);
                    }}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold text-xs shadow-md"
                  >
                    <ShoppingCart size={13} />
                    Validate & Create Bill
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </ResponsiveLayout>
  );
}
