import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, CheckCircle, AlertCircle, ShoppingCart, ClipboardList, Clock, Download, Loader2 } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { DataTable, SearchFilterBar, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { resolvePositiveDbId, sanitizeBatchNumber } from '../services/pharmacyInvoicePayload';
import { downloadPrescriptionApi } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import type { Prescription } from '../types';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { ExpandableText } from '@/components/ui/expandable-text';
import { demoPatients } from '@/data/patients';
import { demoDoctors } from '@/data/doctors';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function PharmacyPrescriptionsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { medicines, prescriptions, patients, doctors, getPrescription, loadAllData, loading } = usePharmacy();
  const { role } = useParams<{ role: string }>();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState<Prescription | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    loadAllData({ force: true });
  }, []);

  useOverlayScrollLock(!!selected);

  const getPatientDisplayName = (row: any) => {
    if (!row) return 'Patient';

    const rawName = String(
      row.patientName ||
      row.patient_name ||
      row.patient_full_name ||
      (row.patient && typeof row.patient === 'object' ? (row.patient.name || row.patient.full_name || `${row.patient.first_name || ''} ${row.patient.last_name || ''}`.trim() || row.patient.user?.name) : '') ||
      (row.appointment && typeof row.appointment === 'object' ? (row.appointment.patient_name || row.appointment.patientName) : '') ||
      ''
    ).trim();

    const isIdPattern = !rawName ||
      /^(PAT-?|Patient\s*#?|\d+$)/i.test(rawName) ||
      rawName.toLowerCase() === 'patient';

    const rawId = String(row.patientId || row.patient_id || row.patient?.id || '').trim();
    const cleanId = rawId.replace(/\D/g, '') || rawName.replace(/\D/g, '');
    const code = String(row.patient_code || (rawName.toUpperCase().startsWith('PAT-') ? rawName : '')).toLowerCase().trim();
    const cleanCode = code.replace(/^pat-?/i, '');

    const matched = patients.find((p: any) => {
      if (!p) return false;
      const pId = String(p.id ?? p.patient_id ?? p.user_id ?? p.user?.id ?? '').trim();
      const cleanPId = pId.replace(/\D/g, '');
      const pCode = String(p.patient_code ?? p.code ?? p.patientCode ?? '').toLowerCase().trim();
      const cleanPCode = pCode.replace(/^pat-?/i, '');

      if (rawId && (pId === rawId || cleanPId === cleanId)) return true;
      if (cleanId && cleanPId && cleanPId === cleanId) return true;
      if (code && pCode && (pCode === code || cleanPCode === cleanCode)) return true;
      if (cleanCode && cleanPCode && cleanPCode === cleanCode) return true;
      return false;
    });

    if (matched) {
      const name = matched.name ||
        matched.full_name ||
        matched.patient_name ||
        `${matched.first_name || ''} ${matched.last_name || ''}`.trim() ||
        matched.user?.name ||
        matched.user?.full_name ||
        `${matched.user?.first_name || ''} ${matched.user?.last_name || ''}`.trim();
      if (name && !/^(PAT-?|Patient\s*#?|\d+$)/i.test(name)) return name;
    }

    const demoMatch = demoPatients.find((p: any) => {
      const pId = String(p.id).trim();
      const cleanPId = pId.replace(/\D/g, '');
      if (rawId && (pId === rawId || cleanPId === cleanId)) return true;
      if (cleanId && cleanPId && cleanPId === cleanId) return true;
      return false;
    });
    if (demoMatch?.name) return demoMatch.name;

    if (rawName && !isIdPattern) {
      return rawName;
    }

    return cleanId ? `Patient #${cleanId}` : (rawName || 'Patient');
  };

  const getDoctorDisplayName = (row: any) => {
    if (!row) return 'Dr. Attending Physician';

    const rawName = String(
      row.doctorName ||
      row.doctor_name ||
      row.doctor_full_name ||
      row.prescribed_by_name ||
      (row.doctor && typeof row.doctor === 'object' ? (row.doctor.name || row.doctor.full_name || `${row.doctor.first_name || ''} ${row.doctor.last_name || ''}`.trim() || row.doctor.user?.name) : '') ||
      (row.appointment && typeof row.appointment === 'object' ? (row.appointment.doctor_name || row.appointment.doctorName) : '') ||
      ''
    ).trim();

    const isIdPattern = !rawName ||
      /^(Dr\.\s*)?(Doctor\s*#?|DOC-?|\d+$)/i.test(rawName) ||
      rawName.toLowerCase() === 'doctor';

    const rawId = String(row.doctorId || row.doctor_id || row.doctor?.id || row.prescribed_by || '').trim();
    const cleanId = rawId.replace(/\D/g, '') || rawName.replace(/\D/g, '');

    const matched = doctors.find((d: any) => {
      if (!d) return false;
      const dId = String(d.id ?? d.doctor_id ?? d.user_id ?? d.user?.id ?? '').trim();
      const cleanDId = dId.replace(/\D/g, '');
      if (rawId && (dId === rawId || cleanDId === cleanId)) return true;
      if (cleanId && cleanDId && cleanDId === cleanId) return true;
      return false;
    });

    if (matched) {
      let name = matched.name ||
        matched.full_name ||
        matched.doctor_name ||
        `${matched.first_name || ''} ${matched.last_name || ''}`.trim() ||
        matched.user?.name ||
        matched.user?.full_name ||
        `${matched.user?.first_name || ''} ${matched.user?.last_name || ''}`.trim();
      if (name && !/^(Dr\.\s*)?(Doctor\s*#?|DOC-?|\d+$)/i.test(name)) {
        if (!name.startsWith('Dr.') && !name.startsWith('Doctor #')) {
          name = `Dr. ${name}`;
        }
        return name;
      }
    }

    const demoMatch = demoDoctors.find((d: any) => {
      const dId = String(d.id).trim();
      const cleanDId = dId.replace(/\D/g, '');
      if (rawId && (dId === rawId || cleanDId === cleanId)) return true;
      if (cleanId && cleanDId && cleanDId === cleanId) return true;
      return false;
    });
    if (demoMatch?.name) {
      const name = demoMatch.name;
      return name.startsWith('Dr.') ? name : `Dr. ${name}`;
    }

    if (rawName && !isIdPattern) {
      return rawName.startsWith('Dr.') ? rawName : `Dr. ${rawName}`;
    }

    return cleanId ? `Dr. Doctor #${cleanId}` : (rawName || 'Dr. Attending Physician');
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

  const handleDownloadPrescription = async (row: Prescription) => {
    const matched = prescriptions.find((p) => p.id === row.id);
    const numericId =
      resolvePositiveDbId(row.dbId) ??
      resolvePositiveDbId(matched?.dbId) ??
      resolvePositiveDbId(row.id);

    if (!numericId) {
      toast.error(
        t('pharmacyPrescriptions.messages.invalidIdForDownload', 'Unable to download prescription: missing numeric prescription ID.')
      );
      return;
    }

    setDownloadingId(row.id);
    try {
      const result = await downloadPrescriptionApi(numericId);
      const blob = result?.blob;
      if (!(blob instanceof Blob) || blob.size === 0) {
        throw { message: 'Received empty PDF file from server.' };
      }

      if (blob.type && blob.type.includes('json')) {
        const text = await blob.text();
        let errMessage = 'Failed to download prescription PDF.';
        try {
          const parsed = JSON.parse(text);
          errMessage = parsed?.message || parsed?.detail || errMessage;
        } catch {
          // Keep default error message
        }
        throw { message: errMessage };
      }

      const filename = result?.filename || `prescription_${row.id || numericId}.pdf`;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(
        t('pharmacyPrescriptions.messages.downloadSuccess', `Prescription downloaded successfully (${row.id}).`)
      );
    } catch (err: any) {
      const message =
        (typeof err?.detail === 'string' && err.detail) ||
        err?.message ||
        t('pharmacyPrescriptions.messages.downloadError', 'Failed to download prescription PDF.');
      toast.error(message);
    } finally {
      setDownloadingId((prev) => (prev === row.id ? null : prev));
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
      return { status: 'Not Found', text: 'Not Found in Catalog', color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20', valid: false };
    }
    if (med.status === 'Expired') {
      return { status: 'Expired', text: `Expired (${med.expiryDate})`, color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20', valid: false };
    }
    if (med.quantity <= 0) {
      return { status: 'Out of Stock', text: 'Out of Stock', color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20', valid: false };
    }
    if (med.status === 'Low Stock') {
      return { status: 'Low Stock', text: `Low Stock (${med.quantity} left)`, color: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20', valid: true };
    }
    return { status: 'Available', text: `Available (${med.quantity} left)`, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20', valid: true };
  };

  const handleValidateAndBill = (prescription: Prescription) => {
    const invoiceItems = prescription.medicines.map((medName) => {
      const med = medicines.find((m) => m.name.toLowerCase() === medName.toLowerCase());
      return {
        medicineId: med?.id ?? '',
        medicineName: med?.name ?? medName,
        unitPrice: med?.price ?? 0,
        quantity: 1,
        batchNumber: sanitizeBatchNumber(med?.batchNumber ?? (med as any)?.batch_number) ?? undefined,
        ...(!med
          ? {
              isNotAvailable: true,
              availabilityError: `Medicine '${medName}' is not in system or not available`,
            }
          : {}),
      };
    });

    const patDisplayName = getPatientDisplayName(prescription);
    const patientObj =
      (prescription.patientId
        ? patients.find((p: any) => (resolvePositiveDbId(p.dbId) ?? resolvePositiveDbId(p.id ?? p.patient_id)) === prescription.patientId)
        : undefined) ||
      patients.find(
        (p: any) =>
          String(p.name || p.full_name || `${p.first_name || ''} ${p.last_name || ''}`).trim().toLowerCase() ===
          patDisplayName.trim().toLowerCase()
      );
    const resolvedPatientId =
      resolvePositiveDbId(patientObj?.dbId ?? patientObj?.id ?? patientObj?.patient_id ?? prescription.patientId) ??
      undefined;
    const prefilledPatientName = patientObj
      ? `${patientObj.name || patientObj.full_name || `${patientObj.first_name || ''} ${patientObj.last_name || ''}`.trim()}${resolvedPatientId ? ` (#${resolvedPatientId})` : ''}`
      : patDisplayName;

    navigate(`/${role}/pharmacy-billing`, {
      state: {
        prefilledInvoice: {
          patientId: resolvedPatientId,
          patientName: prefilledPatientName,
          items: invoiceItems,
          prescriptionId: prescription.id,
          prescriptionDbId: prescription.dbId,
        },
      },
    });
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PageHeader
        title={t('pharmacyPrescriptions.pageTitle', 'Prescription Management')}
        subtitle={t('pharmacyPrescriptions.pageSubtitle', 'Validate and complete prescriptions with medicine mapping')}
        action={<RefreshButton onRefresh={() => loadAllData()} loading={loading} />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('pharmacyPrescriptions.stats.total', 'Total Prescriptions')}
          value={prescriptions.length}
          hint={t('pharmacyPrescriptions.stats.totalHint', 'Queue and history total')}
          icon={ClipboardList}
          color="indigo"
          className="h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
          onClick={() => setStatusFilter('All')}
        />
        <StatCard
          title={t('pharmacyPrescriptions.stats.approved', 'Approved')}
          value={prescriptions.filter((p) => p.status === 'Approved').length}
          hint={t('pharmacyPrescriptions.stats.approvedHint', 'Ready for dispensing')}
          icon={CheckCircle}
          color="emerald"
          className={`h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all ${statusFilter === 'Approved' ? 'ring-2 ring-emerald-500 shadow-md' : ''}`}
          onClick={() => setStatusFilter((prev) => (prev === 'Approved' ? 'All' : 'Approved'))}
        />
        <StatCard
          title={t('pharmacyPrescriptions.stats.pending', 'Pending')}
          value={prescriptions.filter((p) => p.status === 'Pending').length}
          hint={t('pharmacyPrescriptions.stats.pendingHint', 'Awaiting verification')}
          icon={Clock}
          color="amber"
          className={`h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all ${statusFilter === 'Pending' ? 'ring-2 ring-amber-500 shadow-md' : ''}`}
          onClick={() => setStatusFilter((prev) => (prev === 'Pending' ? 'All' : 'Pending'))}
        />
        <StatCard
          title={t('pharmacyPrescriptions.stats.completed', 'Completed')}
          value={prescriptions.filter((p) => p.status === 'Completed').length}
          hint={t('pharmacyPrescriptions.stats.completedHint', 'Dispensed to patient')}
          icon={ShoppingCart}
          color="blue"
          className={`h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all ${statusFilter === 'Completed' ? 'ring-2 ring-blue-500 shadow-md' : ''}`}
          onClick={() => setStatusFilter((prev) => (prev === 'Completed' ? 'All' : 'Completed'))}
        />
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder={t('pharmacyPrescriptions.filters.searchPlaceholder', 'Search prescription, patient, doctor...')}
        filterLabel={t('pharmacyPrescriptions.filters.statusLabel', 'Status')}
        filterValue={statusFilter}
        filterOptions={['All', 'Approved', 'Pending', 'Completed']}
        onFilterChange={setStatusFilter}
      />

      <DataTable
        rows={rows}
        pageSize={20}
        pageSizeOptions={[10, 20, 50, 100]}
        emptyText={t('pharmacyPrescriptions.table.emptyText', 'No prescriptions found in queue.')}
        columns={[
          {
            key: 'id',
            header: t('pharmacyPrescriptions.table.prescriptionId', 'Prescription'),
            render: (row) => (
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 shadow-sm">
                {row.id}
              </span>
            ),
          },
          {
            key: 'patient',
            header: t('pharmacyPrescriptions.table.patient', 'Patient'),
            render: (row) => <span className="font-semibold text-neutral-900 dark:text-white">{getPatientDisplayName(row)}</span>,
          },
          {
            key: 'doctor',
            header: t('pharmacyPrescriptions.table.prescribedBy', 'Doctor'),
            render: (row) => <span className="text-neutral-700 dark:text-slate-200">{getDoctorDisplayName(row)}</span>,
          },
          { key: 'date', header: t('pharmacyPrescriptions.table.date', 'Date'), render: (row) => <span className="font-mono text-neutral-700 dark:text-slate-200 whitespace-nowrap">{row.date}</span> },
          { key: 'status', header: t('pharmacyPrescriptions.table.status', 'Status'), render: (row) => <StatusBadge status={row.status} /> },
          {
            key: 'actions',
            header: t('pharmacyPrescriptions.table.actions', 'Actions'),
            render: (row) => (
              <div className="flex items-center gap-1.5">
                <ViewActionButton
                  onClick={() => handleViewDetails(row)}
                  title={t('pharmacyPrescriptions.table.viewDetails', 'View Details')}
                  size={12}
                />
                <button
                  type="button"
                  onClick={() => handleDownloadPrescription(row)}
                  disabled={downloadingId === row.id}
                  title={t('common.download', 'Download')}
                  aria-label={t('common.download', 'Download')}
                  className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {downloadingId === row.id ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Download size={12} />
                  )}
                </button>
              </div>
            ),
          },
        ]}
      />

      {selected && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setSelected(null)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[90vh] overflow-y-auto w-[92%] sm:w-[520px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 text-neutral-800 dark:text-neutral-200 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{t('pharmacyPrescriptions.details.title', 'Prescription Details')}</h3>
              <button type="button" onClick={() => setSelected(null)} className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-300 cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-white/5 p-3 rounded-xl border border-neutral-200 dark:border-white/10">
                <p>{t('pharmacyPrescriptions.table.prescriptionId', 'Prescription')}: <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/30">{selected.id}</span></p>
                <p>{t('pharmacyPrescriptions.table.date', 'Date')}: <span className="text-neutral-900 dark:text-white font-medium">{selected.date}</span></p>
                <p>{t('pharmacyPrescriptions.details.patientName', 'Patient')}: <span className="text-neutral-900 dark:text-white font-semibold">{getPatientDisplayName(selected)}</span></p>
                <p>{t('pharmacyPrescriptions.details.doctorName', 'Doctor')}: <span className="text-neutral-900 dark:text-white font-medium">{getDoctorDisplayName(selected)}</span></p>
              </div>

              <div className="space-y-2">
                <p className="text-neutral-500 dark:text-neutral-400 font-bold uppercase tracking-wider text-[10px]">
                  {t('pharmacyPrescriptions.details.medicinesHeader', 'Prescribed Medicines & Stock Validation')}
                </p>
                <div className="space-y-2">
                  {selected.medicines.map((medicineName) => {
                    const validation = getMedicineValidation(medicineName);
                    return (
                      <div
                        key={medicineName}
                        className="flex flex-wrap justify-between items-center gap-2 bg-neutral-50 dark:bg-white/5 px-3 py-2.5 rounded-lg border border-neutral-200 dark:border-white/10"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {validation.valid ? (
                            <CheckCircle size={14} className="text-emerald-500 shrink-0" />
                          ) : (
                            <AlertCircle size={14} className="text-rose-500 shrink-0" />
                          )}
                          <span className="text-neutral-900 dark:text-white font-medium break-words">{medicineName}</span>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold shrink-0 ${validation.color}`}>
                          {validation.text}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="text-neutral-600 dark:text-neutral-400">
                {t('pharmacyPrescriptions.details.notes', 'Notes')}: <span className="text-neutral-900 dark:text-white"><ExpandableText text={selected.notes || '—'} maxLength={100} /></span>
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-white/10">
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 mr-2 text-[10px] uppercase font-bold">{t('pharmacyPrescriptions.table.status', 'Status')}:</span>
                  <StatusBadge status={selected.status} />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadPrescription(selected)}
                    disabled={downloadingId === selected.id}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {downloadingId === selected.id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Download size={13} />
                    )}
                    {t('common.download', 'Download')}
                  </button>
                  {selected.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => {
                        handleValidateAndBill(selected);
                        setSelected(null);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 font-bold text-xs shadow-md cursor-pointer"
                      style={{ color: '#ffffff' }}
                    >
                      <ShoppingCart size={13} />
                      {t('pharmacyPrescriptions.table.validateAndBill', 'Validate & Create Bill')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </ResponsiveLayout>
  );
}
