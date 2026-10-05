import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Search, Edit2, Trash2, IndianRupee, ArrowLeft, Loader2, BedDouble, CheckCircle2,
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { AppTheme } from '@/theme/AppTheme';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { Pagination } from '@/components/ui/Pagination';
import {
  listRoomTariffsApi,
  getRoomTariffByIdApi,
  createRoomTariffApi,
  updateRoomTariffApi,
  deleteRoomTariffApi,
} from '@/api/api';
import type { RoomTariff } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { useApp } from '@/context/AppContext';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const ROOM_TYPES = ['General', 'General Ward', 'ICU', 'Emergency', 'Deluxe', 'Private', 'Semi-Private', 'Special'] as const;

function unwrapRoomTariffs(res: unknown): RoomTariff[] {
  const data = (res as { data?: unknown })?.data ?? res;
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray((data as { items?: RoomTariff[] }).items)) {
    return (data as { items: RoomTariff[] }).items;
  }
  return [];
}

function getTariffId(tariff: RoomTariff): number {
  return Number((tariff as RoomTariff & { tariff_id?: number }).tariff_id ?? tariff.id);
}

function getDailyRate(t: RoomTariff): number {
  return Number((t as RoomTariff & { daily_rate?: number }).daily_rate ?? t.daily_charge ?? 0);
}
function getNursingCharge(t: RoomTariff): number {
  return Number((t as RoomTariff & { nursing_charge_per_day?: number }).nursing_charge_per_day ?? 0);
}
function getDoctorVisitCharge(t: RoomTariff): number {
  return Number((t as RoomTariff & { doctor_visit_charge?: number }).doctor_visit_charge ?? 0);
}

function formatCurrency(amount?: number) {
  if (amount == null || Number.isNaN(amount)) return '—';
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

function formatDateTime(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function RoomChargesSetupPage() {
  const navigate = useNavigate();
  const { activeRole } = useApp();
  const { toast } = useToast();

  const [tariffs, setTariffs] = useState<RoomTariff[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pagination, setPagination] = useState({ page: 1, size: 20 });

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingTariffId, setEditingTariffId] = useState<number | null>(null);
  const [roomType, setRoomType] = useState<string>('General');
  const [dailyCharge, setDailyCharge] = useState('');
  const [nursingChargePerDay, setNursingChargePerDay] = useState('');
  const [doctorVisitCharge, setDoctorVisitCharge] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [selectedTariffId, setSelectedTariffId] = useState<number | null>(null);
  const [tariffDetail, setTariffDetail] = useState<RoomTariff | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; label: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch]);

  const fetchTariffs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listRoomTariffsApi({ active_only: false });
      setTariffs(unwrapRoomTariffs(res));
    } catch (err) {
      setTariffs([]);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTariffs();
  }, [fetchTariffs]);

  const filteredTariffs = useMemo(() => {
    if (!debouncedSearch.trim()) return tariffs;
    const q = debouncedSearch.toLowerCase().trim();
    return tariffs.filter(
      (t) =>
        t.room_type.toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q) ||
        String(getDailyRate(t)).includes(q) ||
        String(getNursingCharge(t)).includes(q) ||
        String(getDoctorVisitCharge(t)).includes(q)
    );
  }, [tariffs, debouncedSearch]);

  const paginatedTariffs = useMemo(() => {
    const total = filteredTariffs.length;
    const pages = Math.max(1, Math.ceil(total / pagination.size));
    const page = Math.min(pagination.page, pages);
    const startIdx = (page - 1) * pagination.size;
    return {
      items: filteredTariffs.slice(startIdx, startIdx + pagination.size),
      total,
      pages,
      page,
    };
  }, [filteredTariffs, pagination.page, pagination.size]);

  const activeCount = useMemo(
    () => tariffs.filter((t) => t.is_active !== false).length,
    [tariffs]
  );

  const resetForm = () => {
    setRoomType('General');
    setDailyCharge('');
    setNursingChargePerDay('');
    setDoctorVisitCharge('');
    setDescription('');
    setIsActive(true);
    setEditingTariffId(null);
  };

  const openAddModal = () => {
    setModalMode('add');
    resetForm();
    setShowModal(true);
  };

  const openEditModal = async (tariff: RoomTariff) => {
    const id = getTariffId(tariff);
    setModalMode('edit');
    setEditingTariffId(id);
    setRoomType(tariff.room_type);
    setDailyCharge(String(getDailyRate(tariff) || ''));
    setNursingChargePerDay(String(getNursingCharge(tariff) || ''));
    setDoctorVisitCharge(String(getDoctorVisitCharge(tariff) || ''));
    setDescription(tariff.description ?? '');
    setIsActive(tariff.is_active !== false);
    setShowModal(true);

    try {
      const res = await getRoomTariffByIdApi(id);
      const detail = (res as { data?: RoomTariff })?.data ?? (res as RoomTariff);
      if (detail && typeof detail === 'object') {
        setEditingTariffId(getTariffId(detail));
        setRoomType(detail.room_type);
        setDailyCharge(String(getDailyRate(detail) || ''));
        setNursingChargePerDay(String(getNursingCharge(detail) || ''));
        setDoctorVisitCharge(String(getDoctorVisitCharge(detail) || ''));
        setDescription(detail.description ?? '');
        setIsActive(detail.is_active !== false);
      }
    } catch (err) {
      showApiError(err);
    }
  };

  const openViewTariff = async (tariff: RoomTariff) => {
    const id = getTariffId(tariff);
    setSelectedTariffId(id);
    setTariffDetail(tariff);
    setDrawerLoading(true);
    try {
      const res = await getRoomTariffByIdApi(id);
      const detail = (res as { data?: RoomTariff })?.data ?? (res as RoomTariff);
      if (detail && typeof detail === 'object') {
        setTariffDetail(detail);
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const charge = Number(dailyCharge);
    const nursing = Number(nursingChargePerDay || 0);
    const doctor = Number(doctorVisitCharge || 0);
    if (!roomType || Number.isNaN(charge) || charge < 0) {
      toast.warning('Please enter a valid room type and daily rate.');
      return;
    }
    if (Number.isNaN(nursing) || nursing < 0) {
      toast.warning('Please enter a valid nursing charge.');
      return;
    }
    if (Number.isNaN(doctor) || doctor < 0) {
      toast.warning('Please enter a valid doctor visit charge.');
      return;
    }

    const payload = {
      room_type: roomType,
      daily_rate: charge,
      daily_charge: charge,
      nursing_charge_per_day: nursing,
      doctor_visit_charge: doctor,
      description: description.trim() || undefined,
      is_active: isActive,
    };

    setSubmitting(true);
    try {
      if (modalMode === 'add') {
        const res = await createRoomTariffApi(payload);
        toast.success((res as { message?: string })?.message ?? 'Room tariff created successfully');
      } else if (editingTariffId != null) {
        const res = await updateRoomTariffApi(editingTariffId, payload);
        toast.success((res as { message?: string })?.message ?? 'Room tariff updated successfully');
      }
      setShowModal(false);
      await fetchTariffs();
    } catch (err) {
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const requestDelete = (tariff: RoomTariff) => {
    setDeleteConfirm({
      id: getTariffId(tariff),
      label: `${tariff.room_type} — ${formatCurrency(getDailyRate(tariff))}/day`,
    });
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await deleteRoomTariffApi(deleteConfirm.id);
      toast.success((res as { message?: string })?.message ?? 'Room tariff deleted successfully');
      if (selectedTariffId === deleteConfirm.id) {
        setSelectedTariffId(null);
        setTariffDetail(null);
      }
      await fetchTariffs();
    } catch (err) {
      showApiError(err);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const selectedTariff =
    tariffDetail ?? tariffs.find((t) => getTariffId(t) === selectedTariffId) ?? null;

  return (
    <ResponsiveLayout
      className="w-full min-w-0 space-y-4 sm:space-y-5 lg:space-y-6 text-neutral-800 dark:text-neutral-200 px-3 sm:px-4 lg:px-6"
      fullWidth
      padding="none"
      noOverflow
    >
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title="Room Charges Setup"
            subtitle="Configure daily room tariffs for IPD billing"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <button
            onClick={() => navigate(`/${activeRole}/bed-allocation`)}
            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            Back
          </button>
          <RefreshButton onRefresh={fetchTariffs} loading={loading} />
          <button
            onClick={openAddModal}
            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Add Room Tariff
          </button>
        </div>
      </div>

      <BentoGrid className="grid-cols-2 md:grid-cols-2 gap-2.5 lg:gap-3">
        <BentoCell>
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center gap-4 hover:border-[#5B2D6E]/20 transition duration-200">
            <div className="p-3 bg-purple-50 dark:bg-purple-900/30 text-[#5B2D6E] dark:text-purple-400 rounded-xl">
              <BedDouble size={20} />
            </div>
            <div>
              <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider">
                Total Tariffs
              </p>
              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">{tariffs.length}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center gap-4 hover:border-emerald-500/20 transition duration-200">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 rounded-xl">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider">
                Active Tariffs
              </p>
              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">{activeCount}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

      <div className="space-y-4">
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <Input
              className="pl-10 bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:text-neutral-500"
              placeholder="Search by room type, description, or charge..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                <th className="p-4 whitespace-nowrap">Sr No</th>
                <th className="p-4 whitespace-nowrap">Room Type</th>
                <th className="p-4 whitespace-nowrap">Daily Rate</th>
                <th className="p-4 whitespace-nowrap">Nursing / Day</th>
                <th className="p-4 whitespace-nowrap">Doctor Visit</th>
                <th className="p-4">Description</th>
                <th className="p-4 whitespace-nowrap">Status</th>
                <th className="p-4 whitespace-nowrap">Created At</th>
                <th className="p-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700 dark:text-neutral-300">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-neutral-400 dark:text-neutral-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" /> Loading room tariffs...
                    </span>
                  </td>
                </tr>
              ) : paginatedTariffs.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-neutral-400 dark:text-neutral-500 italic">
                    {debouncedSearch.trim()
                      ? 'No room tariffs match your search.'
                      : 'No room tariffs found. Add your first tariff to get started.'}
                  </td>
                </tr>
              ) : (
                paginatedTariffs.items.map((tariff, index) => {
                  const serialNumber = (paginatedTariffs.page - 1) * pagination.size + index + 1;
                  return (
                    <tr
                      key={getTariffId(tariff)}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer"
                      onClick={() => openViewTariff(tariff)}
                    >
                      <td className="p-4 font-semibold text-neutral-700 dark:text-neutral-300">{serialNumber}</td>
                      <td className="p-4 font-semibold text-neutral-900 dark:text-neutral-100">{tariff.room_type}</td>
                      <td className="p-4 font-mono text-[#5B2D6E] dark:text-purple-400 font-bold whitespace-nowrap">
                        {formatCurrency(getDailyRate(tariff))}
                      </td>
                      <td className="p-4 font-mono text-emerald-700 dark:text-emerald-400 font-semibold whitespace-nowrap">
                        {formatCurrency(getNursingCharge(tariff))}
                      </td>
                      <td className="p-4 font-mono text-cyan-700 font-semibold whitespace-nowrap">
                        {formatCurrency(getDoctorVisitCharge(tariff))}
                      </td>
                      <td className="p-4 text-neutral-500 dark:text-neutral-500 min-w-[180px]">
                        <ExpandableText text={tariff.description || '—'} maxLength={40} />
                      </td>
                      <td className="p-4">
                        <Badge
                          variant="secondary"
                          className={
                            tariff.is_active !== false
                              ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50'
                              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-500 border-neutral-200 dark:border-neutral-800'
                          }
                        >
                          {tariff.is_active !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="p-4 text-neutral-500 dark:text-neutral-500 whitespace-nowrap">{formatDateTime(tariff.created_at)}</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          <span onClick={(e) => e.stopPropagation()}>
                            <ViewActionButton
                              onClick={() => openViewTariff(tariff)}
                              title="View Tariff"
                              size={13}
                            />
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(tariff);
                            }}
                            className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-cyan-600 hover:bg-neutral-100 dark:bg-neutral-800 rounded-lg transition"
                            title="Edit Tariff"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDelete(tariff);
                            }}
                            className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 dark:bg-neutral-800 rounded-lg transition"
                            title="Delete Tariff"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
          {!loading && paginatedTariffs.pages > 1 && (
            <Pagination
              page={paginatedTariffs.page}
              totalPages={paginatedTariffs.pages}
              totalItems={paginatedTariffs.total}
              pageSize={pagination.size}
              onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
              onPageSizeChange={(size) => setPagination((p) => ({ ...p, size, page: 1 }))}
            />
          )}
        </div>
      </div>

      <Sheet
        open={selectedTariffId != null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTariffId(null);
            setTariffDetail(null);
          }
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Room Tariff Details</SheetTitle>
            <div className="flex items-center gap-2">
              {selectedTariff && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditModal(selectedTariff)}
                    className="border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => requestDelete(selectedTariff)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                  >
                    <Trash2 size={12} className="mr-1" /> Delete
                  </Button>
                </>
              )}
              <SheetCloseButton />
            </div>
          </SheetHeader>

          <SheetBody>
            {drawerLoading ? (
              <div className="flex justify-center py-12 gap-2 text-neutral-400 dark:text-neutral-500">
                <Loader2 className="animate-spin" size={20} />
                <span className="text-sm">Loading tariff...</span>
              </div>
            ) : selectedTariff ? (
              <DetailViewBody showClose={false}>
                <div className="flex items-center gap-4 bg-neutral-50 dark:bg-neutral-800 p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800">
                  <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center border border-neutral-200 dark:border-neutral-800 shadow-sm">
                    <IndianRupee size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 leading-tight">
                      {selectedTariff.room_type}
                    </h2>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5 font-mono">
                      {formatCurrency(getDailyRate(selectedTariff))} per day • Nursing {formatCurrency(getNursingCharge(selectedTariff))} • Doctor {formatCurrency(getDoctorVisitCharge(selectedTariff))}
                    </p>
                  </div>
                </div>

                <DetailViewGrid>
                  <DetailViewField label="Room Type" value={selectedTariff.room_type} variant="highlight" />
                  <DetailViewField
                    label="Daily Rate"
                    value={formatCurrency(getDailyRate(selectedTariff))}
                    variant="highlight"
                  />
                  <DetailViewField
                    label="Nursing / Day"
                    value={formatCurrency(getNursingCharge(selectedTariff))}
                    variant="highlight"
                  />
                  <DetailViewField
                    label="Doctor Visit"
                    value={formatCurrency(getDoctorVisitCharge(selectedTariff))}
                    variant="highlight"
                  />
                  <DetailViewField
                    label="Status"
                    value={selectedTariff.is_active !== false ? 'Active' : 'Inactive'}
                  />
                  <DetailViewField
                    label="Description"
                    value={selectedTariff.description || '—'}
                    fullWidth
                  />
                  <DetailViewField
                    label="Created At"
                    value={formatDetailDate(selectedTariff.created_at)}
                    variant="mono"
                  />
                  <DetailViewField
                    label="Updated At"
                    value={formatDetailDate(selectedTariff.updated_at)}
                    variant="mono"
                  />
                </DetailViewGrid>
              </DetailViewBody>
            ) : null}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Sheet open={showModal} onOpenChange={(open) => { if (!open) setShowModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {modalMode === 'add' ? 'Add Room Tariff' : 'Edit Room Tariff'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-500">Room Type</label>
                <select
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  className="w-full h-10 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  required
                >
                  {ROOM_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-500">Daily Rate (₹) <span className="text-rose-500">*</span></label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 3500"
                  value={dailyCharge}
                  onChange={(e) => setDailyCharge(e.target.value)}
                  className="h-10 text-xs font-medium bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:text-neutral-500 focus-visible:ring-cyan-500/40"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-500">Nursing / Day (₹) <span className="text-rose-500">*</span></label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="e.g. 600"
                    value={nursingChargePerDay}
                    onChange={(e) => setNursingChargePerDay(e.target.value)}
                    className="h-10 text-xs font-medium bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:text-neutral-500 focus-visible:ring-cyan-500/40"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-500">Doctor Visit (₹) <span className="text-rose-500">*</span></label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="e.g. 600"
                    value={doctorVisitCharge}
                    onChange={(e) => setDoctorVisitCharge(e.target.value)}
                    className="h-10 text-xs font-medium bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:text-neutral-500 focus-visible:ring-cyan-500/40"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-500">Description</label>
                <textarea
                  placeholder="Optional notes about this tariff..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 resize-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is-active"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 text-[#5B2D6E] dark:text-purple-400 focus:ring-[#5B2D6E]"
                />
                <label htmlFor="is-active" className="text-xs font-semibold text-neutral-600 dark:text-neutral-500">
                  Active tariff
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                  className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-semibold"
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 size={14} className="animate-spin" />
                      Saving...
                    </span>
                  ) : modalMode === 'add' ? (
                    'Create'
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete room tariff?"
        description="This will permanently remove the room tariff. This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete tariff"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </ResponsiveLayout>
  );
}

export default RoomChargesSetupPage;
