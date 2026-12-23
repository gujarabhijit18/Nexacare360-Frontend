import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus, Calendar, Trash2, Clock, ShieldAlert,
  Loader2, RefreshCw, AlertCircle, Pencil, Search, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/Pagination';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  listStaffApi,
  getStaffScheduleApi,
  addStaffScheduleApi,
  updateStaffScheduleSlotApi,
  deleteStaffScheduleApi,
  deleteStaffScheduleSlotApi,
  getApiErrorMessage,
} from '@/api/api';
import type { Staff, StaffScheduleSlot, PaginatedStaff } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const DAY_FULL_NAMES: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

const DAY_TO_API: Record<string, number> = {
  Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6,
};

function formatShiftTime(timeValue?: string): string {
  if (!timeValue) return '—';
  if (timeValue.includes('T')) {
    try {
      const date = new Date(timeValue);
      if (!isNaN(date.getTime())) {
        return new Intl.DateTimeFormat('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: 'UTC',
        }).format(date);
      }
    } catch {
      // fallback
    }
  }
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return timeValue;
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

function formatShiftRange(slot: StaffScheduleSlot): string {
  return `${formatShiftTime(slot.start_time)} - ${formatShiftTime(slot.end_time)}`;
}

function extractTimeHHMM(timeValue?: string): string {
  if (!timeValue) return '09:00';
  if (timeValue.includes('T')) {
    try {
      const date = new Date(timeValue);
      if (!isNaN(date.getTime())) {
        const hours = String(date.getUTCHours()).padStart(2, '0');
        const minutes = String(date.getUTCMinutes()).padStart(2, '0');
        return `${hours}:${minutes}`;
      }
    } catch {
      // fallback
    }
  }
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    const hours = match[1].padStart(2, '0');
    const minutes = match[2].padStart(2, '0');
    return `${hours}:${minutes}`;
  }
  return '09:00';
}

function formatScheduleTime(timeValue: string): string {
  if (!timeValue) return '09:00:00.000Z';
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) {
    return '09:00:00.000Z';
  }
  const hours = match[1].padStart(2, '0');
  const minutes = match[2].padStart(2, '0');
  const seconds = (match[3] ?? '00').padStart(2, '0');
  return `${hours}:${minutes}:${seconds}.000Z`;
}

function timeToMinutes(timeValue: string): number {
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function deduplicateSlots(slots: StaffScheduleSlot[]): StaffScheduleSlot[] {
  const seen = new Set<string>();
  return slots.filter((slot) => {
    const start = slot.start_time ? slot.start_time.trim().substring(0, 5) : '';
    const end = slot.end_time ? slot.end_time.trim().substring(0, 5) : '';
    const key = `${slot.day_of_week}-${start}-${end}-${slot.slot_duration_minutes}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function getSlotsForDay(slots: StaffScheduleSlot[], dayLabel: string) {
  const apiDay = DAY_TO_API[dayLabel];
  return slots.filter((s) => s.day_of_week === apiDay);
}

interface StaffScheduleManagementProps {
  staffList?: Staff[];
  selectedStaffId?: number | null;
  onSelectStaff?: (staffId: number) => void;
  isAdmin?: boolean;
  defaultPageSize?: number;
}

export function StaffScheduleManagement({
  staffList: propStaffList,
  selectedStaffId: initialStaffId,
  onSelectStaff,
  isAdmin = true,
  defaultPageSize = 20,
}: StaffScheduleManagementProps) {
  const { t } = useTranslation();
  const dayName = (day: string) => t(`staffManagementPage.schedule.days.${day}`);
  const dayShortName = (day: string) => t(`staffManagementPage.schedule.shortDays.${day}`);
  const roleName = (role: string) => {
    const roleKeys: Record<string, string> = {
      Nurse: 'nurse',
      Reception: 'receptionist',
      Receptionist: 'receptionist',
      Accountant: 'accountant',
      Pharmacy: 'pharmacist',
      Pharmacist: 'pharmacist',
      Lab: 'labTechnician',
      'Lab Technician': 'labTechnician',
    };
    const roleKey = roleKeys[role];
    return roleKey ? t(`staffManagementPage.roles.${roleKey}`) : role;
  };
  // API-backed staff list and pagination state
  const [apiStaffList, setApiStaffList] = useState<Staff[]>([]);
  const [staffListLoaded, setStaffListLoaded] = useState(false);
  const [settledStaffRequestKey, setSettledStaffRequestKey] = useState('');
  const [staffTotal, setStaffTotal] = useState(0);
  const [staffPages, setStaffPages] = useState(1);
  const [staffCounts, setStaffCounts] = useState({ total: 0, active: 0, inactive: 0 });

  // Filter & Search State
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const staffRequestKey = JSON.stringify([currentPage, pageSize, debouncedSearch, statusFilter]);
  const staffListLoading =
    settledStaffRequestKey !== staffRequestKey || searchQuery.trim() !== debouncedSearch;

  // Search and paginate on the server so filters cover the complete staff directory.
  useEffect(() => {
    let active = true;

    const params: { page: number; size: number; q?: string; status?: number } = {
      page: currentPage,
      size: pageSize,
    };
    if (debouncedSearch) params.q = debouncedSearch;
    if (statusFilter !== 'All') params.status = statusFilter === 'Active' ? 1 : 0;

    listStaffApi(params)
      .then((res) => {
        if (!active) return;
        const data = (res?.data ?? res) as PaginatedStaff & {
          total_staff?: number;
          active_staff?: number;
          inactive_staff?: number;
        };
        const items = Array.isArray(data.items) ? data.items : [];
        const pages = data.pages ?? Math.max(1, Math.ceil(items.length / pageSize));
        setApiStaffList(items);
        setStaffTotal(data.total ?? items.length);
        setStaffPages(pages);
        if (currentPage > pages) setCurrentPage(pages);
        setStaffCounts({
          total: data.total_staff ?? data.total ?? items.length,
          active: data.active_staff ?? items.filter((staff) => staff.status === 1).length,
          inactive: data.inactive_staff ?? items.filter((staff) => staff.status !== 1).length,
        });
        setStaffListLoaded(true);
        setSettledStaffRequestKey(staffRequestKey);
      })
      .catch((err) => {
        if (!active) return;
        setApiStaffList([]);
        setStaffTotal(0);
        setStaffPages(1);
        setStaffListLoaded(true);
        setSettledStaffRequestKey(staffRequestKey);
        showApiError(err, t('staffManagementPage.schedule.loadFailed'));
      });

    return () => {
      active = false;
    };
  }, [currentPage, pageSize, debouncedSearch, statusFilter, staffRequestKey, t]);

  // Use the provided list while the first API request is loading.
  const effectiveStaffList = useMemo(
    () => staffListLoaded ? apiStaffList : propStaffList ?? [],
    [apiStaffList, propStaffList, staffListLoaded]
  );

  // Keep the client-side check while search input is debouncing or using fallback props.
  const filteredStaffList = useMemo(() => {
    return effectiveStaffList.filter((staff) => {
      if (statusFilter === 'Active' && staff.status !== 1) return false;
      if (statusFilter === 'Inactive' && staff.status === 1) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const searchableFields = [staff.full_name, staff.staff_code, staff.role_name, staff.email, staff.phone];
        const matchesQuery = searchableFields.some((value) =>
          String(value ?? '').toLowerCase().includes(query)
        );
        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [effectiveStaffList, statusFilter, searchQuery]);

  const totalItems = staffListLoaded ? staffTotal : filteredStaffList.length;
  const totalPages = staffListLoaded
    ? Math.max(1, staffPages)
    : Math.max(1, Math.ceil(totalItems / pageSize));
  const activeStaffCount = staffListLoaded
    ? staffCounts.active
    : effectiveStaffList.filter((staff) => staff.status === 1).length;
  const inactiveStaffCount = staffListLoaded
    ? staffCounts.inactive
    : effectiveStaffList.filter((staff) => staff.status !== 1).length;

  const paginatedStaffList = useMemo(() => {
    if (staffListLoaded) return filteredStaffList;
    const start = (currentPage - 1) * pageSize;
    return filteredStaffList.slice(start, start + pageSize);
  }, [filteredStaffList, currentPage, pageSize, staffListLoaded]);

  const [activeStaffId, setActiveStaffId] = useState<number | null>(
    initialStaffId ?? (effectiveStaffList.length > 0 ? effectiveStaffList[0].id : null)
  );

  const [schedulesByStaffId, setSchedulesByStaffId] = useState<Record<string, StaffScheduleSlot[]>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Slot Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<number | null>(null);
  const [modalStaffId, setModalStaffId] = useState<number | null>(null);
  const [scheduleDay, setScheduleDay] = useState<number>(0);
  const [selectedDays, setSelectedDays] = useState<number[]>([1]);
  const [scheduleStart, setScheduleStart] = useState('09:00');
  const [scheduleEnd, setScheduleEnd] = useState('17:00');
  const [scheduleSlotMinutes, setScheduleSlotMinutes] = useState(30);
  const [scheduleIsActive, setScheduleIsActive] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Confirmation Modals State
  const [slotDeleteConfirm, setSlotDeleteConfirm] = useState<{
    staffId: number;
    slotId: number;
    dayLabel: string;
    slotLabel: string;
  } | null>(null);
  const [allDeleteConfirm, setAllDeleteConfirm] = useState<{ staffId: number; staffName: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();

  // Keep activeStaffId in sync if prop or effective staff list changes
  useEffect(() => {
    if (initialStaffId !== undefined && initialStaffId !== null) {
      Promise.resolve().then(() => setActiveStaffId(initialStaffId));
    } else {
      Promise.resolve().then(() => {
        setActiveStaffId((prev) =>
          effectiveStaffList.some((staff) => staff.id === prev)
            ? prev
            : effectiveStaffList[0]?.id ?? null
        );
      });
    }
  }, [initialStaffId, effectiveStaffList]);

  // Fetch Schedules for all staff members
  const fetchAllSchedules = useCallback(async (staffToFetch = effectiveStaffList) => {
    if (staffToFetch.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        staffToFetch.map(async (s) => {
          try {
            const res = await getStaffScheduleApi(s.id);
            const slots = Array.isArray(res?.data) ? res.data : [];
            return { id: s.id, slots: deduplicateSlots(slots) };
          } catch {
            return { id: s.id, slots: [] };
          }
        })
      );
      const newMap: Record<string, StaffScheduleSlot[]> = {};
      results.forEach((r) => {
        newMap[String(r.id)] = r.slots;
      });
      setSchedulesByStaffId(newMap);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg || 'Unable to load schedule.');
      showApiError(err, t('staffManagementPage.schedule.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [effectiveStaffList]);

  useEffect(() => {
    let isMounted = true;
    if (!staffListLoaded || effectiveStaffList.length === 0) return;
    
    Promise.resolve().then(() => {
      if (isMounted) {
        fetchAllSchedules(effectiveStaffList);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [fetchAllSchedules, effectiveStaffList, staffListLoaded]);

  // Reload single staff schedule
  const reloadStaffSchedule = async (staffId: number) => {
    try {
      const res = await getStaffScheduleApi(staffId);
      const slots = Array.isArray(res?.data) ? res.data : [];
      const deduplicated = deduplicateSlots(slots);
      setSchedulesByStaffId((prev) => ({ ...prev, [String(staffId)]: deduplicated }));
    } catch (err) {
      console.error('Failed to reload schedule for staff', staffId, err);
    }
  };

  // Active Staff object
  const currentStaff = useMemo(
    () => effectiveStaffList.find((s) => s.id === activeStaffId) || null,
    [effectiveStaffList, activeStaffId]
  );

  const activeStaffSlots = useMemo(
    () => (activeStaffId ? schedulesByStaffId[String(activeStaffId)] ?? [] : []),
    [schedulesByStaffId, activeStaffId]
  );

  // Group active staff schedule by day (0..6)
  const activeStaffScheduleByDay = useMemo(() => {
    const map = new Map<number, StaffScheduleSlot[]>();
    for (let day = 0; day <= 6; day++) {
      map.set(day, []);
    }
    for (const slot of activeStaffSlots) {
      const list = map.get(slot.day_of_week) ?? [];
      list.push(slot);
      map.set(slot.day_of_week, list);
    }
    return map;
  }, [activeStaffSlots]);

  // Open Add Schedule Modal
  const openAddModal = (staffId: number, dayLabel?: string) => {
    setEditingSlotId(null);
    setModalStaffId(staffId);
    if (dayLabel && DAY_TO_API[dayLabel] !== undefined) {
      setScheduleDay(DAY_TO_API[dayLabel]);
      setSelectedDays([DAY_TO_API[dayLabel]]);
    } else {
      setScheduleDay(0);
      setSelectedDays([0]);
    }
    setScheduleStart('09:00');
    setScheduleEnd('17:00');
    setScheduleSlotMinutes(30);
    setScheduleIsActive(true);
    setFormErrors({});
    setShowAddModal(true);
  };

  // Open Edit Schedule Slot Modal
  const openEditModal = (staffId: number, slot: StaffScheduleSlot) => {
    if (!slot.id) return;
    setEditingSlotId(slot.id);
    setModalStaffId(staffId);
    setScheduleDay(slot.day_of_week);
    setScheduleStart(extractTimeHHMM(slot.start_time));
    setScheduleEnd(extractTimeHHMM(slot.end_time));
    setScheduleSlotMinutes(slot.slot_duration_minutes ?? 30);
    setScheduleIsActive(slot.is_active ?? true);
    setFormErrors({});
    setShowAddModal(true);
  };

  // Save/Update Schedule Submit & Validations
  const handleAddScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modalStaffId === null) return;

    const errors: Record<string, string> = {};

    const daysToSubmit = editingSlotId !== null ? [scheduleDay] : selectedDays;

    if (daysToSubmit.length === 0 || daysToSubmit.some((day) => day < 0 || day > 6)) {
      errors.day_of_week = t('staffManagementPage.schedule.dayRequired');
    }
    if (!scheduleStart) {
      errors.start_time = t('staffManagementPage.schedule.startRequired');
    }
    if (!scheduleEnd) {
      errors.end_time = t('staffManagementPage.schedule.endRequired');
    }
    if (!scheduleSlotMinutes || scheduleSlotMinutes <= 0) {
      errors.slot_duration_minutes = t('staffManagementPage.schedule.durationRequired');
    }

    const startMins = timeToMinutes(scheduleStart);
    const endMins = timeToMinutes(scheduleEnd);

    if (scheduleStart && scheduleEnd && endMins <= startMins) {
      errors.end_time = t('staffManagementPage.schedule.endAfterStart');
    }

    // Check duplicate or overlapping slots for each selected day.
    const existingSlots = schedulesByStaffId[String(modalStaffId)] ?? [];
    for (const day of daysToSubmit) {
      const daySlots = existingSlots.filter(
        (s) => s.day_of_week === day && s.id !== editingSlotId
      );

      for (const s of daySlots) {
        const sStart = timeToMinutes(extractTimeHHMM(s.start_time));
        const sEnd = timeToMinutes(extractTimeHHMM(s.end_time));

        if (sStart === startMins && sEnd === endMins) {
          errors.duplicate = t('staffManagementPage.schedule.duplicate');
          break;
        }

        if (
          (startMins >= sStart && startMins < sEnd) ||
          (endMins > sStart && endMins <= sEnd) ||
          (startMins <= sStart && endMins >= sEnd)
        ) {
          errors.overlap = t('staffManagementPage.schedule.overlap');
          break;
        }
      }

      if (errors.duplicate || errors.overlap) break;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        start_time: formatScheduleTime(scheduleStart),
        end_time: formatScheduleTime(scheduleEnd),
        slot_duration_minutes: scheduleSlotMinutes,
        is_active: scheduleIsActive,
      };

      if (editingSlotId !== null) {
        await updateStaffScheduleSlotApi(modalStaffId, editingSlotId, {
          ...payload,
          day_of_week: scheduleDay,
        });
        toast.success(t('staffManagementPage.schedule.slotUpdated'));
      } else {
        await Promise.all(
          daysToSubmit.map((day) => addStaffScheduleApi(modalStaffId, {
            ...payload,
            day_of_week: day,
          }))
        );
        toast.success(t('staffManagementPage.schedule.scheduleAdded'));
      }

      setShowAddModal(false);
      await reloadStaffSchedule(modalStaffId);
    } catch (err) {
      showApiError(
        err,
        editingSlotId !== null ? t('staffManagementPage.schedule.updateFailed') : t('staffManagementPage.schedule.createFailed')
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Individual Slot
  const requestRemoveSlot = (staffId: number, slot: StaffScheduleSlot, dayLabel: string) => {
    if (!slot.id) {
      toast.error(t('staffManagementPage.schedule.noRemovableSlot'));
      return;
    }
    setSlotDeleteConfirm({
      staffId,
      slotId: slot.id,
      dayLabel,
      slotLabel: formatShiftRange(slot),
    });
  };

  const handleRemoveSlotConfirmed = async () => {
    if (!slotDeleteConfirm) return;
    const { staffId, slotId } = slotDeleteConfirm;
    setDeleting(true);
    try {
      await deleteStaffScheduleSlotApi(staffId, slotId);
      toast.success(t('staffManagementPage.schedule.slotRemoved'));
      await reloadStaffSchedule(staffId);
    } catch (err) {
      showApiError(err, t('staffManagementPage.schedule.deleteFailed'));
    } finally {
      setDeleting(false);
      setSlotDeleteConfirm(null);
    }
  };

  // Delete All Slots for a Staff Member
  const requestRemoveAll = (staffId: number, staffName: string) => {
    setAllDeleteConfirm({ staffId, staffName });
  };

  const handleRemoveAllConfirmed = async () => {
    if (!allDeleteConfirm) return;
    const { staffId } = allDeleteConfirm;
    setDeleting(true);
    try {
      await deleteStaffScheduleApi(staffId);
      setSchedulesByStaffId((prev) => ({ ...prev, [String(staffId)]: [] }));
      toast.success(t('staffManagementPage.schedule.allSlotsRemoved'));
    } catch (err) {
      showApiError(err, t('staffManagementPage.schedule.deleteFailed'));
    } finally {
      setDeleting(false);
      setAllDeleteConfirm(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Status Filter Bar */}
      <div className="min-w-0 bg-white border border-neutral-200 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-xs flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex min-w-0 w-full flex-wrap items-center gap-3 xl:flex-1">
          {/* Search Box */}
          <div className="relative w-full min-w-0 sm:flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-10 bg-neutral-50 border-neutral-200 text-neutral-800 placeholder:text-neutral-400 focus-visible:ring-emerald-500 text-xs rounded-xl"
              placeholder={t('staffManagementPage.schedule.search')}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {/* Status Filter Select */}
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-neutral-500 whitespace-nowrap">{t('staffManagementPage.schedule.statusFilter')}</span>
            <select
              className="min-w-0 max-w-full flex-1 sm:flex-none rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 focus:outline-none focus:border-emerald-500 cursor-pointer"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | 'Active' | 'Inactive');
                setCurrentPage(1);
              }}
            >
              <option value="All">{t('staffManagementPage.schedule.allStatusesCount', { count: staffCounts.total || effectiveStaffList.length })}</option>
              <option value="Active">{t('staffManagementPage.schedule.activeCount', { count: activeStaffCount })}</option>
              <option value="Inactive">{t('staffManagementPage.schedule.inactiveCount', { count: inactiveStaffCount })}</option>
            </select>
          </div>

          {(searchQuery || statusFilter !== 'All') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
                setCurrentPage(1);
              }}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-1 cursor-pointer"
            >
              {t('staffManagementPage.schedule.clearFilters')} <X size={12} />
            </button>
          )}
        </div>

        {/* Quick Count Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
            {t('staffManagementPage.schedule.activeCountLabel', { count: activeStaffCount })}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-600 font-bold border border-neutral-200">
            {t('staffManagementPage.schedule.inactiveCountLabel', { count: inactiveStaffCount })}
          </span>
        </div>
      </div>

      {/* Weekly Availability Matrix */}
      <div className="min-w-0 bg-white border border-neutral-200 rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 border-b border-neutral-100 pb-3">
          <div className="min-w-0">
            <h3 className="font-extrabold text-sm text-neutral-900 uppercase tracking-wider flex items-center gap-2">
              <Calendar size={16} className="text-emerald-600" /> {t('staffManagementPage.schedule.matrixTitle')}
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">{t('staffManagementPage.schedule.matrixSubtitle')}</p>
          </div>
        </div>

        {loading || staffListLoading ? (
          <MatrixSkeleton />
        ) : (
          <div className="max-w-full overflow-x-auto overscroll-x-contain">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-100 text-[10px] uppercase font-bold text-neutral-400 tracking-wider">
                  <th className="p-4">{t('staffManagementPage.schedule.staffMember')}</th>
                  {DAYS.map((d) => (
                    <th key={d} className="p-4 text-center">
                      {dayShortName(d)}
                    </th>
                  ))}
                  <th className="p-4 text-center">{t('staffManagementPage.schedule.status')}</th>
                  <th className="p-4 text-right">{t('staffManagementPage.schedule.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700">
                {filteredStaffList.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-neutral-400 italic">
                      {t('staffManagementPage.schedule.noMatches')}
                    </td>
                  </tr>
                ) : (
                  paginatedStaffList.map((staff) => {
                    const slots = schedulesByStaffId[String(staff.id)] ?? [];
                    const isActiveSelected = staff.id === activeStaffId;

                    return (
                      <tr
                        key={staff.id}
                        onClick={() => {
                          setActiveStaffId(staff.id);
                          if (onSelectStaff) onSelectStaff(staff.id);
                        }}
                        className={`hover:bg-neutral-50/50 transition-colors cursor-pointer ${
                          isActiveSelected ? 'bg-emerald-50/30' : ''
                        }`}
                      >
                        <td className="p-4 cursor-default" onClick={(e) => e.stopPropagation()}>
                          <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                            {staff.full_name}
                          </div>
                          <div className="text-[10px] text-neutral-400 font-mono">
                            {staff.staff_code} • {roleName(staff.role_name)}
                          </div>
                        </td>

                        {DAYS.map((d) => {
                          const daySlots = getSlotsForDay(slots, d);
                          return (
                            <td key={d} className="p-3 text-center align-top min-w-[110px] relative group/cell">
                              {daySlots.length === 0 ? (
                                <button
                                  type="button"
                                  title={t('staffManagementPage.schedule.addSlotTitle', { day: dayName(d) })}
                                  disabled={!isAdmin}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openAddModal(staff.id, d);
                                  }}
                                  className="inline-flex items-center justify-center rounded-lg border border-transparent px-2 py-1.5 text-[11px] font-medium text-neutral-400 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50 disabled:pointer-events-none"
                                >
                                  {t('staffManagementPage.schedule.off')}
                                </button>
                              ) : (
                                <div className="flex flex-col gap-1 items-stretch">
                                  {daySlots.map((slot) => (
                                    <div
                                      key={slot.id ?? `${slot.start_time}-${slot.end_time}`}
                                      className="group/slot flex items-center gap-1"
                                    >
                                      <button
                                        type="button"
                                        title={`Edit ${formatShiftRange(slot)}`}
                                        disabled={!isAdmin}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (isAdmin && slot.id) {
                                            openEditModal(staff.id, slot);
                                          }
                                        }}
                                        className="min-w-0 flex-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-1 text-[10px] font-semibold text-emerald-700 leading-tight whitespace-normal break-words hover:bg-emerald-500/20 hover:border-emerald-500/50 disabled:opacity-50 disabled:pointer-events-none text-left"
                                      >
                                        ✓ {formatShiftRange(slot)}
                                      </button>
                                      {isAdmin && (
                                        <>
                                          <button
                                            type="button"
                                            title={`Edit ${formatShiftRange(slot)}`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (slot.id) {
                                                openEditModal(staff.id, slot);
                                              }
                                            }}
                                            className="inline-flex h-8 w-8 sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full border border-cyan-200 bg-white text-cyan-600 shadow-sm transition-all duration-200 opacity-100 sm:opacity-0 sm:group-hover/slot:opacity-100 hover:bg-cyan-50 hover:border-cyan-300"
                                          >
                                            <Pencil size={10} />
                                          </button>
                                          <button
                                            type="button"
                                            title={`Remove ${formatShiftRange(slot)}`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              requestRemoveSlot(staff.id, slot, dayName(d));
                                            }}
                                            className="inline-flex h-8 w-8 sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-500 shadow-sm transition-all duration-200 opacity-100 sm:opacity-0 sm:group-hover/slot:opacity-100 hover:bg-rose-50 hover:border-rose-300"
                                          >
                                            <Trash2 size={10} />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}

                        <td className="p-4 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                              staff.status === 1
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-neutral-100 border-neutral-200 text-neutral-500'
                            }`}
                          >
                            {staff.status === 1 ? t('staffManagementPage.stats.active') : t('staffManagementPage.stats.inactive')}
                          </span>
                        </td>

                        <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                          {slots.length > 0 && isAdmin ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-[10px] h-7 border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300"
                              onClick={() => requestRemoveAll(staff.id, staff.full_name)}
                            >
                              <Trash2 size={11} className="mr-0.5" /> {t('staffManagementPage.schedule.deleteAll')}
                            </Button>
                          ) : (
                            <span className="text-[10px] text-neutral-400 italic">{t('staffManagementPage.schedule.noSchedule')}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {!staffListLoading && totalItems > 0 && (
          <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-neutral-500 font-medium">
              {t('staffManagementPage.schedule.showing', {
                from: totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1,
                to: Math.min(currentPage * pageSize, totalItems),
                count: totalItems,
              })}
            </div>
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              alwaysShow
              pageSizeOptions={[10, 20, 50, 100]}
              onPageChange={(p) => setCurrentPage(p)}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setCurrentPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Modal: Add Schedule Slot */}
      <Sheet open={showAddModal} onOpenChange={(open) => { if (!open) setShowAddModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editingSlotId ? t('staffManagementPage.schedule.editSlot') : t('staffManagementPage.schedule.addSchedule')}</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form noValidate onSubmit={handleAddScheduleSubmit} className="space-y-4 text-xs">
              {/* Day of Week */}
              <div className="space-y-1">
                <label className="font-semibold text-neutral-500">
                  {t('staffManagementPage.schedule.dayOfWeek')} <span className="text-rose-500">*</span>
                </label>
                {editingSlotId === null ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={`w-full rounded-xl bg-neutral-50 border px-3 py-2 text-left text-neutral-800 focus:outline-none focus:border-emerald-500 ${
                          formErrors.day_of_week ? 'border-rose-400' : 'border-neutral-200'
                        }`}
                      >
                        {selectedDays.length > 0
                          ? selectedDays
                              .map((day) => Object.entries(DAY_TO_API).find(([, value]) => value === day)?.[0])
                              .map((day) => day && dayName(day))
                              .join(', ')
                          : t('staffManagementPage.schedule.selectDays')}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-[--radix-dropdown-menu-trigger-width] !bg-white !text-neutral-700 p-1 shadow-md">
                      {(() => {
                        const existingDays = modalStaffId && schedulesByStaffId[modalStaffId] 
                          ? schedulesByStaffId[modalStaffId].map(s => s.day_of_week) 
                          : [];
                        const availableDays = DAYS.map(d => DAY_TO_API[d]).filter(d => !existingDays.includes(d));
                        const allAvailableSelected = availableDays.length > 0 && availableDays.every(d => selectedDays.includes(d));

                        return (
                          <>
                            {availableDays.length > 1 && (
                              <DropdownMenuItem
                                onSelect={(event) => {
                                  event.preventDefault();
                                  if (allAvailableSelected) {
                                    setSelectedDays(selectedDays.filter(d => !availableDays.includes(d)));
                                  } else {
                                    setSelectedDays(Array.from(new Set([...selectedDays, ...availableDays])).sort((a, b) => a - b));
                                  }
                                  if (formErrors.day_of_week) {
                                    setFormErrors((previous) => {
                                      const next = { ...previous };
                                      delete next.day_of_week;
                                      return next;
                                    });
                                  }
                                }}
                                className="flex items-center gap-2 px-2 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-50 focus:bg-neutral-50 focus:outline-none cursor-pointer border-b border-neutral-100 mb-1"
                              >
                                <input type="checkbox" checked={allAvailableSelected} readOnly className="h-3.5 w-3.5 accent-cyan-600" />
                                <span>{t('staffManagementPage.schedule.selectAllAvailable')}</span>
                              </DropdownMenuItem>
                            )}
                            {DAYS.map((day) => {
                              const dayValue = DAY_TO_API[day];
                              const checked = selectedDays.includes(dayValue);
                              const isDisabled = existingDays.includes(dayValue);

                              return (
                                <DropdownMenuItem
                                  key={day}
                                  disabled={isDisabled}
                                  onSelect={(event) => {
                                    event.preventDefault();
                                    if (isDisabled) return;
                                    setSelectedDays((previous) => checked
                                      ? previous.filter((value) => value !== dayValue)
                                      : [...previous, dayValue].sort((a, b) => a - b));
                                    if (formErrors.day_of_week) {
                                      setFormErrors((previous) => {
                                        const next = { ...previous };
                                        delete next.day_of_week;
                                        return next;
                                      });
                                    }
                                  }}
                                  className={`flex items-center gap-2 px-2 py-1.5 text-xs focus:outline-none ${isDisabled ? 'opacity-50 cursor-not-allowed text-neutral-400' : 'text-neutral-700 hover:bg-neutral-50 focus:bg-neutral-50 cursor-pointer'}`}
                                >
                                  <input type="checkbox" checked={checked} disabled={isDisabled} readOnly className={`h-3.5 w-3.5 ${isDisabled ? 'accent-neutral-400' : 'accent-cyan-600'}`} />
                                  <span>{dayName(day)} {isDisabled && t('staffManagementPage.schedule.scheduled')}</span>
                                </DropdownMenuItem>
                              );
                            })}
                          </>
                        );
                      })()}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <select
                    className={`w-full rounded-xl bg-neutral-50 border px-3 py-2 text-neutral-800 focus:outline-none focus:border-emerald-500 ${
                      formErrors.day_of_week ? 'border-rose-400' : 'border-neutral-200'
                    }`}
                    value={scheduleDay}
                    onChange={(e) => setScheduleDay(Number(e.target.value))}
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={DAY_TO_API[d]}>
                        {dayName(d)} ({d})
                      </option>
                    ))}
                  </select>
                )}
                {formErrors.day_of_week && (
                  <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.day_of_week}</p>
                )}
              </div>

              {/* Start & End Times */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500">
                    {t('staffManagementPage.schedule.startTime')} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="time"
                    value={scheduleStart}
                    onChange={(e) => {
                      setScheduleStart(e.target.value);
                      if (formErrors.start_time || formErrors.end_time) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.start_time;
                          delete next.end_time;
                          return next;
                        });
                      }
                    }}
                    className={`bg-neutral-50 ${
                      formErrors.start_time ? 'border-rose-400' : 'border-neutral-200'
                    }`}
                    required
                  />
                  {formErrors.start_time && (
                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.start_time}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500">
                    {t('staffManagementPage.schedule.endTime')} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="time"
                    value={scheduleEnd}
                    onChange={(e) => {
                      setScheduleEnd(e.target.value);
                      if (formErrors.end_time) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.end_time;
                          return next;
                        });
                      }
                    }}
                    className={`bg-neutral-50 ${
                      formErrors.end_time ? 'border-rose-400' : 'border-neutral-200'
                    }`}
                    required
                  />
                  {formErrors.end_time && (
                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.end_time}</p>
                  )}
                </div>
              </div>

              {/* Slot Duration & Active Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500">
                    {t('staffManagementPage.schedule.slotDuration')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className={`w-full rounded-xl bg-neutral-50 border px-3 py-2 text-neutral-800 focus:outline-none focus:border-emerald-500 ${
                      formErrors.slot_duration_minutes ? 'border-rose-400' : 'border-neutral-200'
                    }`}
                    value={scheduleSlotMinutes}
                    onChange={(e) => {
                      setScheduleSlotMinutes(Number(e.target.value));
                      if (formErrors.slot_duration_minutes) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.slot_duration_minutes;
                          return next;
                        });
                      }
                    }}
                  >
                    <option value={15}>{t('staffManagementPage.schedule.minutes', { count: 15 })}</option>
                    <option value={30}>{t('staffManagementPage.schedule.minutes', { count: 30 })}</option>
                    <option value={45}>{t('staffManagementPage.schedule.minutes', { count: 45 })}</option>
                    <option value={60}>{t('staffManagementPage.schedule.minutes', { count: 60 })}</option>
                  </select>
                  {formErrors.slot_duration_minutes && (
                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                      {formErrors.slot_duration_minutes}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500">{t('staffManagementPage.schedule.activeToggle')}</label>
                  <div className="pt-1.5 flex items-center gap-3">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scheduleIsActive}
                        onChange={(e) => setScheduleIsActive(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600" />
                    </label>
                    <span className="text-xs font-semibold text-neutral-700">
                      {scheduleIsActive ? t('staffManagementPage.stats.active') : t('staffManagementPage.stats.inactive')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Overlap / Duplicate Error Alerts */}
              {formErrors.duplicate && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0 text-rose-600" />
                  <span>{formErrors.duplicate}</span>
                </div>
              )}
              {formErrors.overlap && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0 text-rose-600" />
                  <span>{formErrors.overlap}</span>
                </div>
              )}

              {/* Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddModal(false)}
                  className="border-neutral-200 text-neutral-700"
                >
                  {t('staffManagementPage.actions.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={12} className="animate-spin" />}
                  {submitting
                    ? editingSlotId !== null
                      ? t('staffManagementPage.schedule.updating')
                      : t('staffManagementPage.schedule.saving')
                    : editingSlotId !== null
                    ? t('staffManagementPage.schedule.updateSchedule')
                    : t('staffManagementPage.schedule.saveSchedule')}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Confirmation Dialog: Delete Individual Slot */}
      <ConfirmDeleteDialog
        open={slotDeleteConfirm !== null}
        title={t('staffManagementPage.schedule.deleteSlotTitle')}
        description={t('staffManagementPage.schedule.deleteSlotDescription')}
        itemLabel={slotDeleteConfirm ? `${slotDeleteConfirm.dayLabel}: ${slotDeleteConfirm.slotLabel}` : undefined}
        confirmLabel={deleting ? t('staffManagementPage.schedule.deleting') : t('staffManagementPage.schedule.delete')}
        onConfirm={handleRemoveSlotConfirmed}
        onCancel={() => setSlotDeleteConfirm(null)}
      />

      {/* Confirmation Dialog: Delete All Schedules */}
      <ConfirmDeleteDialog
        open={allDeleteConfirm !== null}
        title={t('staffManagementPage.schedule.deleteAllTitle')}
        description={t('staffManagementPage.schedule.deleteAllDescription')}
        itemLabel={allDeleteConfirm?.staffName}
        confirmLabel={deleting ? t('staffManagementPage.schedule.deleting') : t('staffManagementPage.schedule.deleteAll')}
        onConfirm={handleRemoveAllConfirmed}
        onCancel={() => setAllDeleteConfirm(null)}
      />
    </div>
  );
}

function ScheduleSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="h-32 bg-neutral-100 rounded-2xl p-4 space-y-3">
          <div className="h-4 bg-neutral-200 rounded w-1/3" />
          <div className="h-3 bg-neutral-200 rounded w-2/3" />
          <div className="h-3 bg-neutral-200 rounded w-1/2" />
        </div>
      ))}
    </div>
  );
}

function MatrixSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-10 bg-neutral-100 rounded-xl" />
      ))}
    </div>
  );
}
