import { useMemo, useState, useEffect } from 'react';
import { Loader2, Plus, RefreshCw, Trash2, Pencil, X, Power, AlertTriangle, Clock, CheckCircle } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { getApiErrorMessage, getMedicineByIdApi, getPharmacyMedicineByIdApi, hasApiAccessToken } from '@/api/api';
import { DataTable, MedicineFormModal, SearchFilterBar, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { pharmacyMedicines } from '../data';
import type { Medicine, MedicineStatus } from '../types';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const MEDICINE_STATUSES: MedicineStatus[] = ['In Stock', 'Low Stock', 'Out of Stock', 'Expiring Soon', 'Expired'];

function normalizeStatus(value?: string): MedicineStatus {
  const normalized = value?.replace(/_/g, ' ').toLowerCase().trim();
  return MEDICINE_STATUSES.find((status) => status.toLowerCase() === normalized) ?? 'In Stock';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function getMedicineAlertStatus(row: Medicine) {
  const qty = Number(row.quantity ?? 0);
  const reorder = Number(row.reorderLevel ?? 20);

  let isOutOfStock = qty === 0;
  let isLowStock = qty <= reorder;

  let isExpired = false;
  let isExpiringSoon = false;
  let daysLeft: number | null = null;

  if (row.expiryDate && row.expiryDate !== '-' && row.expiryDate !== '—') {
    const exp = new Date(row.expiryDate);
    if (!isNaN(exp.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      exp.setHours(0, 0, 0, 0);
      const diffTime = exp.getTime() - today.getTime();
      daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (daysLeft <= 0) {
        isExpired = true;
      } else if (daysLeft <= 30) {
        isExpiringSoon = true;
      }
    }
  }

  if (row.status === 'Expired') isExpired = true;
  if (row.status === 'Expiring Soon') isExpiringSoon = true;
  if (row.status === 'Low Stock') isLowStock = true;
  if (row.status === 'Out of Stock') isOutOfStock = true;

  return { isOutOfStock, isLowStock, isExpired, isExpiringSoon, daysLeft, qty, reorder };
}

function mapMedicine(item: any): Medicine {
  return {
    id: String(item.id),
    name: item.name ?? item.medicine_name ?? 'Unnamed medicine',
    genericName: item.generic_name ?? item.genericName ?? '',
    barcode: item.barcode ?? item.sku ?? '',
    category: item.category ?? 'General',
    unit: item.unit ?? 'Strip',
    batchNumber: item.batchNumber ?? item.batch_number ?? '-',
    expiryDate: item.expiryDate ?? item.expiry_date ?? '-',
    price: toNumber(item.unit_price ?? item.price),
    quantity: toNumber(item.stock_quantity ?? item.quantity),
    reorderLevel: toNumber(item.reorder_level ?? item.reorderLevel, 20),
    supplier: item.manufacturer ?? item.supplier ?? item.supplier_name ?? 'Cipla',
    status: normalizeStatus(item.status),
    description: item.description ?? '',
    isActive: item.is_active !== false,
  };
}

function toMedicinePayload(medicine: Medicine): Partial<any> {
  return {
    name: medicine.name,
    generic_name: medicine.genericName || medicine.name,
    barcode: medicine.barcode || `MED${String(Date.now()).slice(-7)}`,
    category: medicine.category,
    unit: medicine.unit || 'Strip',
    unit_price: Number(medicine.price),
    stock_quantity: Number(medicine.quantity),
    reorder_level: Number(medicine.reorderLevel || 20),
    expiry_date: medicine.expiryDate,
    batch_number: medicine.batchNumber,
    batchNumber: medicine.batchNumber,
    manufacturer: medicine.supplier || 'Cipla',
    description: medicine.description || 'Used for fever and pain relief',
  };
}

interface PharmacyMedicinesPageProps {
  hideHeader?: boolean;
}

function parseMedicineIntId(id?: string | number, dbId?: number): number | undefined {
  if (typeof dbId === 'number' && !isNaN(dbId) && dbId > 0 && dbId < 100000000) {
    return dbId;
  }
  if (id === undefined || id === null) return undefined;
  const idStr = String(id).trim();
  if (!idStr) return undefined;

  let digitsStr = '';
  if (/^\d+$/.test(idStr)) {
    digitsStr = idStr;
  } else {
    const cleaned = idStr.replace(/^MED-?/i, '');
    if (/^\d+$/.test(cleaned)) {
      digitsStr = cleaned;
    }
  }

  if (digitsStr) {
    const num = Number(digitsStr);
    if (!isNaN(num) && num > 0 && num < 100000000) {
      return num;
    }
  }
  return undefined;
}

export function PharmacyMedicinesPage({ hideHeader }: PharmacyMedicinesPageProps = {}) {
  const { medicines, loading, error, addMedicine, updateMedicine, deleteMedicine, loadAllData } = usePharmacy();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [alertFilter, setAlertFilter] = useState<'All' | 'Low Stock' | 'Expiry Alerts'>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [viewing, setViewing] = useState<Medicine | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleViewDetails = async (row: Medicine) => {
    setViewing(row);
    let targetId: number | undefined = row.dbId;
    const parsed = parseMedicineIntId(row.id, row.dbId);
    if (parsed && parsed < 100000000) {
      targetId = parsed;
    }

    if (!targetId || targetId >= 100000000) {
      const extractedNum = String(row.id).replace(/\D/g, '');
      const parsedNum = Number(extractedNum);
      if (!isNaN(parsedNum) && parsedNum > 0 && parsedNum < 100000000) {
        targetId = parsedNum;
      } else {
        const matched = medicines.find(
          (m) =>
            m.name.toLowerCase().trim() === row.name.toLowerCase().trim() &&
            m.dbId &&
            m.dbId < 100000000
        );
        targetId = matched?.dbId || 1;
      }
    }

    try {
      console.log(`Fetching GET /api/v1/pharmacy/medicines/${targetId}`);
      const res = await (getPharmacyMedicineByIdApi ? getPharmacyMedicineByIdApi(targetId) : getMedicineByIdApi(targetId));
      const resData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      if (resData && (resData.name || resData.id !== undefined)) {
        const detailed = mapMedicine(resData);
        setViewing((prev) => (prev ? { ...prev, ...detailed } : prev));
      }
    } catch (err) {
      console.warn("API GET medicine details failed for ID " + targetId + ":", err);
    }
  };

  useEffect(() => {
    if (pageError) {
      const timer = setTimeout(() => {
        setPageError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [pageError]);

  const saveMedicine = async (medicine: Medicine) => {
    const next = { ...medicine, id: medicine.id || `MED-${Date.now()}` };
    setSaving(true);
    setPageError(null);
    try {
      if (editing) {
        await updateMedicine(next);
      } else {
        await addMedicine(next);
      }
      await loadAllData();
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setPageError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMedicine = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError(null);
    try {
      await deleteMedicine(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleMedicineActive = async (medicine: Medicine) => {
    const nextActive = medicine.isActive === false ? true : false;
    setTogglingId(medicine.id);
    setPageError(null);
    try {
      await updateMedicine({
        ...medicine,
        isActive: nextActive,
      });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    set.add('All');
    medicines.forEach((m) => {
      if (m.category && m.category.trim()) {
        set.add(m.category.trim());
      }
    });
    return Array.from(set);
  }, [medicines]);

  const filtered = useMemo(
    () =>
      medicines.filter((m) => {
        const matchesSearch =
          !search.trim() ||
          m.name.toLowerCase().includes(search.toLowerCase()) ||
          (m.batchNumber || '').toLowerCase().includes(search.toLowerCase()) ||
          (m.supplier || '').toLowerCase().includes(search.toLowerCase());
        const matchesCategory =
          categoryFilter === 'All' ||
          (m.category || '').toLowerCase() === categoryFilter.toLowerCase();

        const { isLowStock, isOutOfStock, isExpired, isExpiringSoon } = getMedicineAlertStatus(m);

        let matchesAlert = true;
        if (alertFilter === 'Low Stock') {
          matchesAlert = isLowStock || isOutOfStock;
        } else if (alertFilter === 'Expiry Alerts') {
          matchesAlert = isExpired || isExpiringSoon;
        }

        return matchesSearch && matchesCategory && matchesAlert;
      }),
    [medicines, search, categoryFilter, alertFilter]
  );

  const lowStockCount = useMemo(
    () => medicines.filter((m) => getMedicineAlertStatus(m).isLowStock || getMedicineAlertStatus(m).isOutOfStock).length,
    [medicines]
  );

  const expiryAlertCount = useMemo(
    () => medicines.filter((m) => getMedicineAlertStatus(m).isExpired || getMedicineAlertStatus(m).isExpiringSoon).length,
    [medicines]
  );

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {!hideHeader ? (
        <PageHeader
          title="Medicine Management"
          subtitle="Manage medicine catalog, stock and expiry status"
          action={
            <div className="flex items-center gap-2">
              <RefreshButton />
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-sm hover:from-indigo-600 cursor-pointer"
              >
                <Plus size={14} />
                Add Medicine
              </button>
            </div>
          }
        />
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-650"
          >
            <Plus size={14} />
            Add Medicine
          </button>
        </div>
      )}

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Could not sync medicines with API: {error}. Showing local/cached data.</span>
          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg border border-amber-300/20 px-3 py-1.5 font-bold"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {pageError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="p-1 hover:bg-white/5 rounded text-rose-300 shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search medicine, batch, supplier..."
        filterLabel="Category"
        filterValue={categoryFilter}
        filterOptions={categoryOptions}
        onFilterChange={(val) => {
          setCategoryFilter(val);
          if (val !== 'All') {
            loadAllData({ category: val });
          } else {
            loadAllData();
          }
        }}
      />

      {/* Quick Alert Filter Toggles */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
        <span className="text-xs font-bold text-slate-500 mr-1">Filter Alerts:</span>
        <button
          type="button"
          onClick={() => setAlertFilter('All')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            alertFilter === 'All'
              ? 'bg-slate-800 text-white shadow-2xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All Medicines ({medicines.length})
        </button>
        <button
          type="button"
          onClick={() => setAlertFilter((prev) => (prev === 'Low Stock' ? 'All' : 'Low Stock'))}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            alertFilter === 'Low Stock'
              ? 'bg-amber-500 text-white shadow-2xs ring-2 ring-amber-500/30'
              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
          }`}
        >
          <AlertTriangle size={13} />
          Low Stock ({lowStockCount})
        </button>
        <button
          type="button"
          onClick={() => setAlertFilter((prev) => (prev === 'Expiry Alerts' ? 'All' : 'Expiry Alerts'))}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            alertFilter === 'Expiry Alerts'
              ? 'bg-rose-600 text-white shadow-2xs ring-2 ring-rose-600/30'
              : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
          }`}
        >
          <Clock size={13} />
          Expiry Alerts ({expiryAlertCount})
        </button>
      </div>

      <DataTable
        rows={filtered}
        pageSize={20}
        emptyText={loading ? 'Loading medicines...' : 'No medicines found.'}
        columns={[
          {
            key: 'medicine',
            header: 'Medicine',
            render: (row) => (
              <div>
                <p className="font-semibold text-slate-900">{row.name}</p>
                <p className="text-[10px] text-slate-500 font-medium">{row.category}</p>
              </div>
            ),
          },
          { key: 'batch', header: 'Batch', render: (row) => <span className="font-mono text-slate-700">{row.batchNumber}</span> },
          { key: 'expiry', header: 'Expiry', render: (row) => <span className="font-mono text-slate-700">{row.expiryDate}</span> },
          { key: 'price', header: 'Price', render: (row) => <span className="font-mono font-bold text-emerald-600">Rs. {row.price}</span> },
          { key: 'qty', header: 'Qty', render: (row) => <span className="font-mono font-semibold text-slate-800">{row.quantity}</span> },
          {
            key: 'alerts',
            header: 'Alerts / Status',
            render: (row) => {
              const { isOutOfStock, isLowStock, isExpired, isExpiringSoon, daysLeft, qty, reorder } = getMedicineAlertStatus(row);

              return (
                <div className="flex flex-wrap items-center gap-1">
                  {isExpired && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                      <Clock size={11} /> EXPIRED
                    </span>
                  )}
                  {isExpiringSoon && !isExpired && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      <Clock size={11} /> Expiring ({daysLeft !== null ? `${daysLeft}d` : 'Soon'})
                    </span>
                  )}
                  {isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                      <AlertTriangle size={11} /> Out of Stock
                    </span>
                  )}
                  {isLowStock && !isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                      <AlertTriangle size={11} /> Low Stock (Limit: {reorder})
                    </span>
                  )}
                  {!isExpired && !isExpiringSoon && !isLowStock && !isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle size={11} /> In Stock
                    </span>
                  )}
                </div>
              );
            },
          },
          { key: 'supplier', header: 'Supplier', render: (row) => <span className="text-slate-700">{row.supplier}</span> },

          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-2">
                <ViewActionButton
                  onClick={() => handleViewDetails(row)}
                  title="View Details"
                  size={13}
                />
                <button
                  type="button"
                  onClick={() => {
                    setEditing(row);
                    setModalOpen(true);
                  }}
                  className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all cursor-pointer"
                  title="Edit Medicine"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer"
                  title="Delete Medicine"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ),
          },
        ]}
      />

      <MedicineFormModal
        open={modalOpen}
        initialValue={editing}
        onClose={() => setModalOpen(false)}
        onSave={saveMedicine}
        saving={saving}
      />

      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setDeleteTarget(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[400px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <h3 className="text-sm font-bold text-slate-900">Delete Medicine</h3>
            <p className="text-xs text-slate-600 mt-2">
              Are you sure you want to delete <span className="font-bold text-slate-900">{deleteTarget.name}</span>?
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteMedicine}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </>
      )}

      {viewing && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setViewing(null)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[85vh] overflow-y-auto w-[92%] sm:w-[500px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                Medicine Details
              </h3>
              <button type="button" onClick={() => setViewing(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <DetailViewBody onClose={() => setViewing(null)}>
              <DetailViewGrid>
                <DetailViewField label="Medicine Name" value={viewing.name} fullWidth />
                <DetailViewField label="Generic Name" value={viewing.genericName} />
                <DetailViewField label="Barcode" value={viewing.barcode} variant="highlight" />
                <DetailViewField label="Batch Number" value={viewing.batchNumber} variant="mono" />
                <DetailViewField label="Category" value={viewing.category} />
                <DetailViewField label="Unit" value={viewing.unit || 'Strip'} />
                <DetailViewField
                  label="Stock Quantity"
                  value={`${viewing.quantity} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField label="Unit Price" value={`Rs. ${viewing.price}`} />
                <DetailViewField
                  label="Reorder Level"
                  value={`${viewing.reorderLevel} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField
                  label="Expiry Date"
                  value={formatDetailDate(viewing.expiryDate)}
                  variant="mono"
                />
                <DetailViewField label="Manufacturer" value={viewing.supplier} />
                <DetailViewField
                  label="Description"
                  value={<ExpandableText text={viewing.description || 'No description provided.'} maxLength={100} />}
                  fullWidth
                />
              </DetailViewGrid>
            </DetailViewBody>
          </div>
        </>
      )}
    </ResponsiveLayout>
  );
}
