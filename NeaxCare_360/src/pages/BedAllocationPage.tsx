import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bed, Layers, Home, Search, Filter, Download, Plus, Edit2, Trash2,
  ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, Wrench,
  Info, UserPlus, UserMinus, Move, X,
  TrendingUp, Activity, BadgeCheck, Clock, Loader2, RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend
} from 'recharts';
import {
  listPatientsApi,
  getApiErrorMessage,
  listFloorsApi,
  createFloorApi,
  updateFloorApi,
  deleteFloorApi,
  createRoomApi,
  updateRoomApi,
  deleteRoomApi,
  createBedApi,
  updateBedApi,
  deleteBedApi,
  allocateBedApi,
  transferBedApi,
  releaseBedApi,
  listBedActivityLogsApi,
  getBedAnalyticsSummaryApi,
  getBedIcuAnalyticsApi,
} from '@/api/api';
import type {
  BedApiFloor,
  BedApiRoom,
  BedApiBed,
  BedActivityLogApi,
  BedAnalyticsSummary,
  BedIcuAnalytics,
  Patient as ApiPatient,
} from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { AddDeviceModal } from '@/components/bed-allocation/AddDeviceModal';
import { BedDeviceInfo } from '@/components/bed-allocation/BedDeviceInfo';
import { ExpandableText } from '@/components/ui/expandable-text';
import { useIcuDeviceMap } from '@/hooks/useIcuDevices';
import type { BedDeviceContext, IcuDevice } from '@/types/icuDevice';

// --- DATA TYPES & INTERFACES ---
export interface PatientInfo {
  id: string;
  name: string;
  age: number;
  disease: string;
  admissionDate?: string;
  notes?: string;
}

export type BedStatus = 'Available' | 'Occupied' | 'Reserved' | 'Cleaning' | 'Maintenance';
export type BedType = 'General' | 'ICU' | 'Ventilator' | 'Deluxe';
export type RoomType = 'General' | 'ICU' | 'Emergency' | 'Deluxe' | 'Private' | 'Semi-Private';

export interface Bed {
  id: string;
  name: string;
  type: BedType;
  status: BedStatus;
  patient?: PatientInfo;
  allocationTime?: string;
  admissionDate?: string;
}

export interface Room {
  id: string;
  number: string;
  name: string;
  type: RoomType;
  capacity: number;
  description?: string;
  beds: Bed[];
}

export interface Floor {
  id: string;
  number: number;
  name: string;
  type: string;
  description?: string;
  rooms: Room[];
}

interface FloorRoomDraft {
  number: string;
  name: string;
  description: string;
  bedCount: number;
}

type FloorFormErrors = {
  floorName?: string;
  floorNum?: string;
  description?: string;
  rooms?: Partial<Record<number, { number?: string; name?: string; bedCount?: string }>>;
};

const FLOOR_DESCRIPTION_MAX = 250;

/** Collapse whitespace and trim for floor description validation/storage. */
function normalizeFloorDescription(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Optional field: empty is valid; otherwise enforce length and allowed characters. */
function validateFloorDescription(value: string): string {
  if (!value) return '';

  const text = normalizeFloorDescription(value);

  if (!text.length) {
    return 'Description cannot contain only spaces.';
  }

  if (text.length < 10) {
    return 'Description must be at least 10 characters.';
  }

  if (text.length > FLOOR_DESCRIPTION_MAX) {
    return 'Description cannot exceed 250 characters.';
  }

  if (!/^[A-Za-z0-9\s.,\-()/&:]+$/.test(text)) {
    return 'Only letters, numbers, spaces and . , - / ( ) & : are allowed.';
  }

  return '';
}

const EMPTY_ROOM_DRAFT = (): FloorRoomDraft => ({
  number: '',
  name: '',
  description: '',
  bedCount: 2
});

const floorTypeToRoomType = (floorType: string): RoomType => {
  if (floorType === 'ICU') return 'ICU';
  if (floorType === 'Emergency') return 'Emergency';
  if (floorType === 'Deluxe') return 'Deluxe';
  return 'General';
};

const generateBedsForRoom = (roomNumber: string, bedCount: number, roomType: RoomType): Bed[] =>
  Array.from({ length: bedCount }).map((_, idx) => ({
    id: `bed-${roomNumber}-${String.fromCharCode(65 + idx)}1`,
    name: `Bed ${String.fromCharCode(65 + idx)}${idx + 1}`,
    type: roomType === 'ICU' ? 'ICU' : 'General',
    status: 'Available' as BedStatus
  }));

export interface ActivityLog {
  id: string;
  type: 'allocation' | 'release' | 'transfer' | 'crud';
  message: string;
  timestamp: string;
}

function unwrapList<T>(res: unknown): T[] {
  const r = res as { data?: T[] | { items?: T[]; total?: number } };
  if (Array.isArray(r?.data)) return r.data;
  const nested = r?.data as { items?: T[]; total?: number } | undefined;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(res)) return res as T[];
  // Handle paginated response at top level: { items: [], total: N }
  const topLevel = res as { items?: T[] };
  if (Array.isArray(topLevel?.items)) return topLevel.items;
  return [];
}

function unwrapObject<T>(res: unknown): T | null {
  const r = res as { data?: T };
  return r?.data ?? (res as T) ?? null;
}

function checkResponse<T>(res: T): T {
  const r = res as any;
  if (r && r.success === false) {
    throw r;
  }
  return res;
}

function calcAgeFromDob(dob?: string): number {
  if (!dob) return 0;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const m = today.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < born.getDate())) age--;
  return Math.max(age, 0);
}

function formatLogType(type: string): ActivityLog['type'] {
  const t = type.toLowerCase();
  if (t.includes('alloc')) return 'allocation';
  if (t.includes('release')) return 'release';
  if (t.includes('transfer')) return 'transfer';
  return 'crud';
}

function normalizeBedStatus(status?: string): BedStatus {
  const valid: BedStatus[] = ['Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance'];
  return valid.includes(status as BedStatus) ? (status as BedStatus) : 'Available';
}

function normalizeBedType(type?: string): BedType {
  const valid: BedType[] = ['General', 'ICU', 'Ventilator', 'Deluxe'];
  return valid.includes(type as BedType) ? (type as BedType) : 'General';
}

function normalizeRoomType(type?: string): RoomType {
  const valid: RoomType[] = ['General', 'ICU', 'Emergency', 'Deluxe', 'Private', 'Semi-Private'];
  return valid.includes(type as RoomType) ? (type as RoomType) : 'General';
}

function mapApiPatientToInfo(p: ApiPatient): PatientInfo {
  // Clean up medical_history which may contain bed allocation log entries like "[Bed Admission]: ..."
  const rawHistory = p.medical_history ?? '';
  const cleanHistory = rawHistory.startsWith('[Bed ')
    ? 'General admission'
    : rawHistory.split('\n')[0].substring(0, 80) || 'General admission';

  return {
    id: String(p.id),
    name: `${p.first_name} ${p.last_name}`.trim(),
    age: calcAgeFromDob(p.dob),
    disease: p.chronic_disease || cleanHistory,
  };
}

function mapApiBedToBed(apiBed: BedApiBed): Bed {
  // patient_id may exist even when patient object is null (e.g. after allocate response)
  const patientId = apiBed.patient_id ?? apiBed.patient?.id ?? apiBed.patient?.patient_id;
  const patientName =
    apiBed.patient_name ??
    apiBed.patient?.name ??
    apiBed.patient?.patient_name ??
    apiBed.patient?.full_name ??
    (apiBed.patient?.first_name
      ? `${apiBed.patient.first_name} ${apiBed.patient.last_name ?? ''}`.trim()
      : undefined);
  const bed: Bed = {
    id: String(apiBed.id),
    name: apiBed.name,
    type: normalizeBedType(apiBed.type),
    status: normalizeBedStatus(apiBed.status),
    allocationTime: apiBed.allocation_time,
    admissionDate: apiBed.admission_date,
  };
  // Only attach patient info when the bed is actually occupied & we have some identifier
  if (normalizeBedStatus(apiBed.status) === 'Occupied' && (patientId || patientName)) {
    bed.patient = {
      id: String(patientId ?? ''),
      name: patientName ?? `Patient #${patientId}`,
      age: apiBed.patient?.age ?? calcAgeFromDob(apiBed.patient?.dob),
      disease:
        apiBed.patient?.disease ??
        apiBed.patient?.chronic_disease ??
        (apiBed.patient?.medical_history
          ? apiBed.patient.medical_history.substring(0, 60)
          : '—'),
      notes: apiBed.notes ?? apiBed.patient?.notes,
      admissionDate: apiBed.admission_date,
    };
  }
  return bed;
}

function mapApiRoomToRoom(apiRoom: BedApiRoom): Room {
  return {
    id: String(apiRoom.id),
    number: String(apiRoom.number),
    name: apiRoom.name,
    type: normalizeRoomType(apiRoom.type),
    capacity: apiRoom.capacity,
    description: apiRoom.description,
    beds: (apiRoom.beds ?? []).map(mapApiBedToBed),
  };
}

function mapApiFloorToFloor(apiFloor: BedApiFloor): Floor {
  return {
    id: String(apiFloor.id),
    number: apiFloor.number,
    name: apiFloor.name,
    type: apiFloor.type,
    description: apiFloor.description,
    rooms: (apiFloor.rooms ?? []).map(mapApiRoomToRoom),
  };
}

function mapApiLogToLog(log: BedActivityLogApi): ActivityLog {
  return {
    id: String(log.id),
    type: formatLogType(log.type),
    message: log.message,
    timestamp: log.timestamp,
  };
}

function getAllocatedPatientIds(floorList: Floor[]): Set<string> {
  const ids = new Set<string>();
  floorList.forEach((f) =>
    f.rooms.forEach((r) =>
      r.beds.forEach((b) => {
        if (b.patient?.id) ids.add(String(b.patient.id));
      })
    )
  );
  return ids;
}


export function BedAllocationPage() {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [patients, setPatients] = useState<PatientInfo[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [analyticsSummary, setAnalyticsSummary] = useState<BedAnalyticsSummary | null>(null);
  const [icuAnalytics, setIcuAnalytics] = useState<BedIcuAnalytics | null>(null);

  // --- FILTERS & SEARCH STATE ---
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [roomTypeFilter, setRoomTypeFilter] = useState<string>('All');
  const [activeTab, setActiveTab] = useState<'infrastructure' | 'analytics'>('infrastructure');

  // Collapse state for floors
  const [expandedFloors, setExpandedFloors] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    floors.forEach(f => {
      initial[f.id] = true;
    });
    return initial;
  });

  // --- TOAST NOTIFICATIONS ---
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'error' | 'info' }[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const toggleFloor = (id: string) => {
    setExpandedFloors(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAllFloors = () => {
    const next: Record<string, boolean> = {};
    floors.forEach(f => {
      next[f.id] = true;
    });
    setExpandedFloors(next);
  };

  const collapseAllFloors = () => {
    const next: Record<string, boolean> = {};
    floors.forEach(f => {
      next[f.id] = false;
    });
    setExpandedFloors(next);
  };

  const refreshFloors = useCallback(async (): Promise<Floor[]> => {
    const res = await listFloorsApi();
    const items = unwrapList<BedApiFloor>(res).map(mapApiFloorToFloor);
    setFloors(items);
    setExpandedFloors((prev) => {
      const next = { ...prev };
      items.forEach((f) => {
        if (next[f.id] === undefined) next[f.id] = true;
      });
      return next;
    });
    return items;
  }, []);

  const refreshLogs = useCallback(async () => {
    const res = await listBedActivityLogsApi();
    setLogs(unwrapList<BedActivityLogApi>(res).map(mapApiLogToLog));
  }, []);

  const refreshAnalytics = useCallback(async () => {
    const [summaryRes, icuRes] = await Promise.all([
      getBedAnalyticsSummaryApi(),
      getBedIcuAnalyticsApi(),
    ]);
    setAnalyticsSummary(unwrapObject<BedAnalyticsSummary>(summaryRes));
    setIcuAnalytics(unwrapObject<BedIcuAnalytics>(icuRes));
  }, []);

  const refreshPatients = useCallback(async (floorList: Floor[]) => {
    const res = await listPatientsApi({ page: 1, size: 200 });
    const items = unwrapList<ApiPatient>(res).filter((p) => !p.is_deleted);
    const allocated = getAllocatedPatientIds(floorList);
    setPatients(
      items
        .filter((p) => !allocated.has(String(p.id)))
        .map(mapApiPatientToInfo)
    );
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const floorList = await refreshFloors();
      await Promise.all([
        refreshLogs(),
        refreshAnalytics(),
        refreshPatients(floorList),
      ]);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [refreshFloors, refreshLogs, refreshAnalytics, refreshPatients]);

  const refreshAfterMutation = useCallback(async () => {
    try {
      const floorList = await refreshFloors();
      await Promise.all([refreshLogs(), refreshAnalytics(), refreshPatients(floorList)]);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  }, [refreshFloors, refreshLogs, refreshAnalytics, refreshPatients]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // --- KPI CALCULATIONS ---
  const kpis = useMemo(() => {
    let totalRooms = 0;
    let totalBeds = 0;
    let occupied = 0;
    let available = 0;
    let reserved = 0;
    let cleaning = 0;
    let maintenance = 0;

    floors.forEach((f) => {
      totalRooms += f.rooms.length;
      f.rooms.forEach((r) => {
        totalBeds += r.beds.length;
        r.beds.forEach((b) => {
          switch (b.status) {
            case 'Occupied': occupied++; break;
            case 'Available': available++; break;
            case 'Reserved': reserved++; break;
            case 'Cleaning': cleaning++; break;
            case 'Maintenance': maintenance++; break;
          }
        });
      });
    });

    return {
      totalFloors: analyticsSummary?.total_floors ?? floors.length,
      totalRooms: analyticsSummary?.total_rooms ?? totalRooms,
      totalBeds: analyticsSummary?.total_beds ?? totalBeds,
      occupied: analyticsSummary?.occupied_beds ?? occupied,
      available: analyticsSummary?.available_beds ?? available,
      reserved,
      cleaning,
      maintenance,
    };
  }, [floors, analyticsSummary]);

  // --- MODALS CONTROL STATE ---
  const [floorModal, setFloorModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId?: string } | null>(null);
  const [roomModal, setRoomModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId: string; roomId?: string } | null>(null);
  const [bedModal, setBedModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId: string; roomId: string; bedId?: string } | null>(null);
  const [allocationModal, setAllocationModal] = useState<{ open: boolean; floorId: string; roomId: string; bedId: string } | null>(null);
  const [transferModal, setTransferModal] = useState<{ open: boolean; sourceFloorId: string; sourceRoomId: string; sourceBedId: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'floor' | 'room' | 'bed'; floorId: string; roomId?: string; bedId?: string; title: string } | null>(null);
  const [releaseConfirm, setReleaseConfirm] = useState<{ floorId: string; roomId: string; bedId: string; patientName: string } | null>(null);
  const [deviceModal, setDeviceModal] = useState<{
    bedContext: BedDeviceContext;
    existingDevice?: IcuDevice | null;
  } | null>(null);

  const { devicesByBedMap } = useIcuDeviceMap();

  // --- MODAL FIELDS STATE ---
  // Floor Fields
  const [floorName, setFloorName] = useState('');
  const [floorNum, setFloorNum] = useState(1);
  const [floorType, setFloorType] = useState('General');
  const [floorDesc, setFloorDesc] = useState('');
  const [floorRoomCount, setFloorRoomCount] = useState(0);
  const [floorRoomsDraft, setFloorRoomsDraft] = useState<FloorRoomDraft[]>([]);
  const [floorFormErrors, setFloorFormErrors] = useState<FloorFormErrors>({});

  // Room Fields
  const [roomName, setRoomName] = useState('');
  const [roomNum, setRoomNum] = useState('');
  const [roomType, setRoomType] = useState<RoomType>('General');
  const [roomCapacity, setRoomCapacity] = useState(2);
  const [roomDesc, setRoomDesc] = useState('');

  // Bed Fields
  const [bedName, setBedName] = useState('');
  const [bedType, setBedType] = useState<BedType>('General');
  const [bedStatus, setBedStatus] = useState<BedStatus>('Available');
  const [bedHasAssignedPatient, setBedHasAssignedPatient] = useState(false);

  // Allocation Fields
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().split('T')[0]);
  const [allocationNotes, setAllocationNotes] = useState('');

  // Transfer Fields
  const [targetFloorId, setTargetFloorId] = useState('');
  const [targetRoomId, setTargetRoomId] = useState('');
  const [targetBedId, setTargetBedId] = useState('');

  // --- CRUD ACTION HANDLERS ---

  const handleFloorRoomCountChange = (count: number) => {
    const safeCount = Math.max(0, count);
    setFloorRoomCount(safeCount);
    setFloorRoomsDraft(prev => {
      if (safeCount <= prev.length) return prev.slice(0, safeCount);
      return [...prev, ...Array.from({ length: safeCount - prev.length }, () => EMPTY_ROOM_DRAFT())];
    });
  };

  const updateFloorRoomDraft = (index: number, field: keyof FloorRoomDraft, value: string | number) => {
    setFloorRoomsDraft(prev => prev.map((room, i) => i === index ? { ...room, [field]: value } : room));
  };

  // Floor Submit
  const handleFloorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: FloorFormErrors = {};
    if (!floorName.trim()) errors.floorName = 'Floor name is required.';

    const excludeFloorId = floorModal?.mode === 'edit' ? floorModal.floorId : undefined;
    const duplicateByNumber = floors.some(
      (f) => Number(f.number) === Number(floorNum) && String(f.id) !== String(excludeFloorId ?? '')
    );
    if (duplicateByNumber) {
      errors.floorNum = 'Floor number already exists.';
    }

    const duplicateByName = floors.some(
      (f) =>
        f.name.trim().toLowerCase() === floorName.trim().toLowerCase() &&
        String(f.id) !== String(excludeFloorId ?? '')
    );
    if (duplicateByName) {
      errors.floorName = 'Floor name already exists.';
    }

    const descriptionError = validateFloorDescription(floorDesc);
    if (descriptionError) {
      errors.description = descriptionError;
    }

    if (floorModal?.mode === 'add') {
      const roomErrors: NonNullable<FloorFormErrors['rooms']> = {};
      for (let i = 0; i < floorRoomsDraft.length; i++) {
        const draft = floorRoomsDraft[i];
        const re: { number?: string; name?: string; bedCount?: string } = {};
        if (!draft.number.trim()) re.number = 'Room number is required.';
        if (!draft.name.trim()) re.name = 'Room name is required.';
        if (draft.bedCount < 1) re.bedCount = 'At least 1 bed is required.';
        if (Object.keys(re).length > 0) roomErrors[i] = re;
      }
      if (Object.keys(roomErrors).length > 0) errors.rooms = roomErrors;
    }

    const hasErrors =
      Boolean(errors.floorName || errors.floorNum || errors.description) ||
      Boolean(errors.rooms && Object.keys(errors.rooms).length > 0);
    if (hasErrors) {
      setFloorFormErrors(errors);
      addToast(
        errors.floorNum
          ? 'Floor number already exists. Use a different floor number.'
          : errors.floorName === 'Floor name already exists.'
            ? 'Floor name already exists. Use a different floor name.'
            : 'Please fix the highlighted fields before saving.',
        'error'
      );
      return;
    }
    setFloorFormErrors({});

    const normalizedDescription = normalizeFloorDescription(floorDesc);
    const payload = {
      number: Number(floorNum),
      name: floorName.trim(),
      type: floorType,
      description: normalizedDescription || undefined,
    };
    console.log('[BedAllocation - FloorSubmit] Request payload:', payload);

    setSubmitting(true);
    let createdFloorId: string | null = null;
    try {
      if (floorModal?.mode === 'add') {
        const floorRes = checkResponse(await createFloorApi(payload));
        console.log('[BedAllocation - CreateFloor] API response:', floorRes);
        const createdFloor = unwrapObject<BedApiFloor>(floorRes);
        const floorId = createdFloor?.id;
        if (!floorId) throw new Error('Floor created but ID missing');
        createdFloorId = String(floorId);

        const roomType = floorTypeToRoomType(floorType);
        let totalBeds = 0;
        for (const draft of floorRoomsDraft) {
          const roomPayload = {
            number: Number(draft.number.trim()) || Date.now(),
            name: draft.name.trim(),
            type: roomType,
            capacity: draft.bedCount,
            description: draft.description.trim() || undefined,
          };
          console.log('[BedAllocation - CreateRoomInFloor] Request payload:', roomPayload);
          const roomRes = checkResponse(await createRoomApi(floorId, roomPayload));
          console.log('[BedAllocation - CreateRoomInFloor] API response:', roomRes);
          const createdRoom = unwrapObject<BedApiRoom>(roomRes);
          const roomId = createdRoom?.id;
          if (!roomId) throw new Error(`Room "${draft.name}" created but ID missing`);

          const existingBeds = createdRoom?.beds?.length ?? 0;
          totalBeds += existingBeds;
          for (let b = existingBeds; b < draft.bedCount; b++) {
            await checkResponse(
              await createBedApi(roomId, {
                name: `Bed ${String.fromCharCode(65 + b)}${b + 1}`,
                type: roomType === 'ICU' ? 'ICU' : 'General',
                status: 'Available',
              })
            );
            totalBeds++;
          }
        }

        if (floorRoomsDraft.length > 0) {
          addToast(`Floor ${floorNum} added with ${floorRoomsDraft.length} room(s) and ${totalBeds} bed(s)`);
        } else {
          addToast(`Floor "${floorName}" successfully added`);
        }
      } else if (floorModal?.mode === 'edit' && floorModal.floorId) {
        console.log('[BedAllocation - UpdateFloor] Request payload:', payload);
        const res = checkResponse(await updateFloorApi(floorModal.floorId, payload));
        console.log('[BedAllocation - UpdateFloor] API response:', res);
        addToast(res?.message ?? `Floor "${floorName}" details updated`);
      }
      setFloorModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - FloorSubmit] Error response:', err);
      if (createdFloorId) {
        await deleteFloorApi(createdFloorId).catch(() => {});
      }
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Floor Modal
  const openFloorModal = (mode: 'add' | 'edit', floorId?: string) => {
    setFloorFormErrors({});
    if (mode === 'add') {
      setFloorName('');
      const nextNum = floors.length > 0 ? Math.max(...floors.map((f) => f.number)) + 1 : 1;
      setFloorNum(nextNum);
      setFloorType('General');
      setFloorDesc('');
      setFloorRoomCount(0);
      setFloorRoomsDraft([]);
      setFloorModal({ open: true, mode });
    } else if (mode === 'edit' && floorId) {
      const f = floors.find(x => x.id === floorId);
      if (f) {
        setFloorName(f.name);
        setFloorNum(f.number);
        setFloorType(f.type);
        setFloorDesc(f.description || '');
        setFloorModal({ open: true, mode, floorId });
      }
    }
  };

  // Room Submit
  const handleRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNum.trim() || !roomName.trim()) return addToast('Room number and name are required', 'error');

    setSubmitting(true);
    try {
      if (roomModal?.mode === 'add') {
        const payload = {
          number: Number(roomNum.trim()) || Date.now(),
          name: roomName.trim(),
          type: roomType,
          capacity: Number(roomCapacity),
          description: roomDesc.trim() || undefined,
        };
        console.log('[BedAllocation - CreateRoom] Request payload:', payload);
        const roomRes = checkResponse(await createRoomApi(roomModal.floorId, payload));
        console.log('[BedAllocation - CreateRoom] API response:', roomRes);
        addToast(`Room ${roomNum} added under Floor`);
      } else if (roomModal?.mode === 'edit' && roomModal.roomId) {
        const payload = {
          name: roomName.trim(),
          capacity: Number(roomCapacity),
          number: Number(roomNum.trim()) || undefined,
          type: roomType,
          description: roomDesc.trim() || undefined,
        };
        console.log('[BedAllocation - UpdateRoom] Request payload:', payload);
        const res = checkResponse(await updateRoomApi(roomModal.roomId, payload));
        console.log('[BedAllocation - UpdateRoom] API response:', res);
        addToast(res?.message ?? `Room ${roomNum} details updated`);
      }
      setRoomModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - RoomSubmit] Error response:', err);
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Room Modal
  const openRoomModal = (mode: 'add' | 'edit', floorId: string, roomId?: string) => {
    if (mode === 'add') {
      setRoomName('');
      setRoomNum('');
      setRoomType('General');
      setRoomCapacity(2);
      setRoomDesc('');
      setRoomModal({ open: true, mode, floorId });
    } else if (mode === 'edit' && roomId) {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      if (r) {
        setRoomName(r.name);
        setRoomNum(r.number);
        setRoomType(r.type);
        setRoomCapacity(r.capacity);
        setRoomDesc(r.description || '');
        setRoomModal({ open: true, mode, floorId, roomId });
      }
    }
  };

  // Bed Submit
  const handleBedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedName.trim()) return addToast('Bed label is required', 'error');

    const payload = {
      name: bedName.trim(),
      type: bedType,
      status: bedStatus,
    };
    setSubmitting(true);
    try {
      if (bedModal?.mode === 'add') {
        console.log('[BedAllocation - CreateBed] Request payload:', payload);
        const res = checkResponse(await createBedApi(bedModal.roomId, payload));
        console.log('[BedAllocation - CreateBed] API response:', res);
        addToast(res?.message ?? `Bed "${bedName}" successfully added`);
      } else if (bedModal?.mode === 'edit' && bedModal.bedId) {
        console.log('[BedAllocation - UpdateBed] Request payload:', payload);
        const res = checkResponse(await updateBedApi(bedModal.bedId, payload));
        console.log('[BedAllocation - UpdateBed] API response:', res);
        addToast(res?.message ?? `Bed "${bedName}" details updated`);
      }
      setBedModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - BedSubmit] Error response:', err);
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Bed Modal
  const openBedModal = (mode: 'add' | 'edit', floorId: string, roomId: string, bedId?: string) => {
    if (mode === 'add') {
      setBedName('');
      setBedType('General');
      setBedStatus('Available');
      setBedHasAssignedPatient(false);
      setBedModal({ open: true, mode, floorId, roomId });
    } else if (mode === 'edit' && bedId) {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      const b = r?.beds.find(x => x.id === bedId);
      if (b) {
        setBedName(b.name);
        setBedType(b.type);
        setBedStatus(b.status);
        setBedHasAssignedPatient(!!b.patient);
        setBedModal({ open: true, mode, floorId, roomId, bedId });
      }
    }
  };

  // Delete Action Confirm Trigger
  const triggerDeleteConfirm = (type: 'floor' | 'room' | 'bed', floorId: string, roomId?: string, bedId?: string) => {
    let title = '';
    if (type === 'floor') {
      const f = floors.find(x => x.id === floorId);
      title = `floor "${f?.name}" and all its rooms`;
    } else if (type === 'room') {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      title = `room "${r?.number} - ${r?.name}" and its beds`;
    } else if (type === 'bed') {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      const b = r?.beds.find(x => x.id === bedId);
      title = `bed "${b?.name}"`;
    }
    setDeleteConfirm({ type, floorId, roomId, bedId, title });
  };

  // Delete Execution
  const executeDelete = async () => {
    if (!deleteConfirm) return;

    const { type, floorId, roomId, bedId } = deleteConfirm;
    console.log('[BedAllocation - Delete] Request:', { type, floorId, roomId, bedId });

    let hasOccupied = false;
    if (type === 'floor') {
      const f = floors.find((x) => x.id === floorId);
      hasOccupied = f?.rooms.some((r) => r.beds.some((b) => b.status === 'Occupied')) ?? false;
    } else if (type === 'room') {
      const f = floors.find((x) => x.id === floorId);
      const r = f?.rooms.find((x) => x.id === roomId);
      hasOccupied = r?.beds.some((b) => b.status === 'Occupied') ?? false;
    } else if (type === 'bed') {
      const f = floors.find((x) => x.id === floorId);
      const r = f?.rooms.find((x) => x.id === roomId);
      const b = r?.beds.find((x) => x.id === bedId);
      hasOccupied = b?.status === 'Occupied';
    }

    if (hasOccupied) {
      addToast('Cannot delete element with occupied beds! Release patient first.', 'error');
      setDeleteConfirm(null);
      return;
    }

    setSubmitting(true);
    try {
      if (type === 'floor') {
        const res = checkResponse(await deleteFloorApi(floorId));
        console.log('[BedAllocation - DeleteFloor] API response:', res);
        addToast(res?.message ?? 'Floor successfully removed');
      } else if (type === 'room' && roomId) {
        const res = checkResponse(await deleteRoomApi(roomId));
        console.log('[BedAllocation - DeleteRoom] API response:', res);
        addToast(res?.message ?? 'Room successfully removed');
      } else if (type === 'bed' && bedId) {
        const res = checkResponse(await deleteBedApi(bedId));
        console.log('[BedAllocation - DeleteBed] API response:', res);
        addToast(res?.message ?? 'Bed successfully removed');
      }
      setDeleteConfirm(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - Delete] Error response:', err);
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // --- BED ALLOCATION LOGIC ---

  // Allocate Bed
  const openAllocationModal = async (floorId: string, roomId: string, bedId: string) => {
    setSelectedPatientId('');
    setAdmissionDate(new Date().toISOString().split('T')[0]);
    setAllocationNotes('');
    setAllocationModal({ open: true, floorId, roomId, bedId });
    try {
      await refreshPatients(floors);
    } catch {
      // waiting list falls back to last loaded patients
    }
  };

  const openDeviceModal = (
    floor: Floor,
    room: Room,
    bed: Bed,
    existingDevice?: IcuDevice | null
  ) => {
    setDeviceModal({
      bedContext: {
        bedId: bed.id,
        bedName: bed.name,
        roomName: `${room.number} - ${room.name}`,
        floorName: `Floor ${floor.number} ${floor.name}`,
      },
      existingDevice,
    });
  };

  const handleAllocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return addToast('Please select a patient', 'error');
    if (!allocationModal) return;

    const patient = patients.find((p) => p.id === selectedPatientId);
    if (!patient) return;

    const allocatedIds = getAllocatedPatientIds(floors);
    if (allocatedIds.has(selectedPatientId)) {
      return addToast(`${patient.name} is already assigned to a bed! Transfer them instead.`, 'error');
    }

    setSubmitting(true);
    try {
      const admissionIso = admissionDate
        ? new Date(`${admissionDate}T00:00:00`).toISOString()
        : new Date().toISOString();
      const payload = {
        patientId: Number(selectedPatientId),
        admissionDate: admissionIso,
        notes: allocationNotes.trim() || undefined,
      };
      console.log('[BedAllocation - AllocateBed] Request payload:', payload);
      const res = checkResponse(await allocateBedApi(allocationModal.bedId, payload));
      console.log('[BedAllocation - AllocateBed] API response:', res);
      addToast(res?.message ?? `Successfully allocated ${patient.name} to bed`);
      setAllocationModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - AllocateBed] Error response:', err);
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Release Bed Confirm
  const triggerReleaseConfirm = (floorId: string, roomId: string, bedId: string, patientName: string) => {
    setReleaseConfirm({ floorId, roomId, bedId, patientName });
  };

  const executeRelease = async () => {
    if (!releaseConfirm) return;
    const { bedId } = releaseConfirm;

    const payload = {
      dischargeNotes: 'Patient released from bed',
    };
    console.log('[BedAllocation - ReleaseBed] Request payload:', payload);
    setSubmitting(true);
    try {
      const res = checkResponse(await releaseBedApi(bedId, payload));
      console.log('[BedAllocation - ReleaseBed] API response:', res);
      addToast(res?.message ?? 'Successfully released patient from bed');
      setReleaseConfirm(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - ReleaseBed] Error response:', err);
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Transfer Bed
  const openTransferModal = (sourceFloorId: string, sourceRoomId: string, sourceBedId: string) => {
    setTargetFloorId('');
    setTargetRoomId('');
    setTargetBedId('');
    setTransferModal({ open: true, sourceFloorId, sourceRoomId, sourceBedId });
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetFloorId || !targetRoomId || !targetBedId) {
      return addToast('Please select the complete destination location', 'error');
    }
    if (!transferModal) return;

    const { sourceBedId } = transferModal;

    const payload = {
      sourceBedId: Number(sourceBedId),
      targetBedId: Number(targetBedId),
    };
    console.log('[BedAllocation - TransferBed] Request payload:', payload);
    setSubmitting(true);
    try {
      const res = checkResponse(await transferBedApi(payload));
      console.log('[BedAllocation - TransferBed] API response:', res);
      addToast(res?.message ?? 'Successfully transferred patient');
      setTransferModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - TransferBed] Error response:', err);
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // --- FILTERS & HIERARCHY TREE LOGIC ---
  const filteredFloors = useMemo(() => {
    return floors.map(f => {
      const floorMatchesQuery = searchQuery.trim()
        ? f.name.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        f.type.toLowerCase().includes(searchQuery.toLowerCase().trim())
        : false;

      const matchedRooms = f.rooms.map(r => {
        const matchedBeds = r.beds.filter(b => {
          // Status filter
          if (statusFilter !== 'All' && b.status !== statusFilter) return false;

          // Search query match (patient name, patient id, bed ID)
          if (searchQuery.trim() && !floorMatchesQuery) {
            const query = searchQuery.toLowerCase().trim();
            const matchesPatient = b.patient?.name.toLowerCase().includes(query) || b.patient?.id.toLowerCase().includes(query);
            const matchesBed = b.name.toLowerCase().includes(query) || b.id.toLowerCase().includes(query);
            if (!matchesPatient && !matchesBed) return false;
          }
          return true;
        });

        // Room Type filter
        if (roomTypeFilter !== 'All' && r.type !== roomTypeFilter) return null;

        // Search query match on room metadata
        if (searchQuery.trim() && !floorMatchesQuery && matchedBeds.length === 0) {
          const query = searchQuery.toLowerCase().trim();
          const matchesRoom = r.number.toLowerCase().includes(query) || r.name.toLowerCase().includes(query) || r.type.toLowerCase().includes(query);
          if (!matchesRoom) return null;
        }

        return { ...r, beds: matchedBeds };
      }).filter((r): r is Room => r !== null);

      return { ...f, rooms: matchedRooms };
    }).filter(f => {
      // Only show floor if it matches search or has visible rooms
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const floorMatches = f.name.toLowerCase().includes(query) || f.type.toLowerCase().includes(query);
        return floorMatches || f.rooms.length > 0;
      }
      return f.rooms.length > 0 || roomTypeFilter === 'All';
    });
  }, [floors, searchQuery, statusFilter, roomTypeFilter]);

  // --- ANALYTICS CHARTS GENERATORS ---
  const occupancyPieData = [
    { name: 'Occupied', value: kpis.occupied, color: '#f43f5e' },
    { name: 'Available', value: kpis.available, color: '#10b981' },
    { name: 'Reserved', value: kpis.reserved, color: '#f59e0b' },
    { name: 'Cleaning', value: kpis.cleaning, color: '#3b82f6' },
    { name: 'Maintenance', value: kpis.maintenance, color: '#64748b' }
  ].filter(d => d.value > 0);

  const floorwiseOccupancyData = floors.map(f => {
    let total = 0;
    let occ = 0;
    f.rooms.forEach(r => {
      r.beds.forEach(b => {
        total++;
        if (b.status === 'Occupied') occ++;
      });
    });
    return {
      name: f.name,
      Beds: total,
      Occupied: occ,
      Rate: total > 0 ? Math.round((occ / total) * 100) : 0
    };
  });

  const icuBedsStats = useMemo(() => {
    if (icuAnalytics) {
      return [
        { name: 'ICU Beds Occupied', value: icuAnalytics.occupied_icu_beds, color: '#f43f5e' },
        { name: 'ICU Beds Available', value: icuAnalytics.available_icu_beds, color: '#10b981' },
      ];
    }
    let total = 0;
    let occ = 0;
    floors.forEach((f) => {
      f.rooms.forEach((r) => {
        r.beds.forEach((b) => {
          if (b.type === 'ICU') {
            total++;
            if (b.status === 'Occupied') occ++;
          }
        });
      });
    });
    return [
      { name: 'ICU Beds Occupied', value: occ, color: '#f43f5e' },
      { name: 'ICU Beds Available', value: total - occ, color: '#10b981' },
    ];
  }, [floors, icuAnalytics]);

  // --- EXPORT TO CSV ---
  const exportToCSV = () => {
    let csvContent = 'Floor,Room Number,Room Type,Bed ID,Bed Type,Status,Patient ID,Patient Name,Disease,Admission Date\n';

    floors.forEach(f => {
      f.rooms.forEach(r => {
        r.beds.forEach(b => {
          const p = b.patient;
          const row = [
            f.name,
            r.number,
            r.type,
            b.id,
            b.type,
            b.status,
            p?.id || '',
            p?.name || '',
            p?.disease || '',
            p?.admissionDate || ''
          ].map(val => `"${val}"`).join(',');
          csvContent += row + '\n';
        });
      });
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `NexaCare_Beds_Report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('Bed inventory report exported successfully!');
  };

  return (
    <ResponsiveLayout className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-slate-800 pb-16" fullWidth padding="none">
      {/* Toast notifications display */}
      <div className="fixed top-5 right-5 z-[100] flex flex-col gap-2 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              className={`p-4 rounded-xl shadow-lg text-white font-semibold flex items-center gap-2 pointer-events-auto ${t.type === 'error' ? 'bg-rose-500' : t.type === 'info' ? 'bg-blue-500' : 'bg-emerald-500'
                }`}
            >
              {t.type === 'error' ? (
                <AlertTriangle className="h-5 w-5 shrink-0" />
              ) : t.type === 'info' ? (
                <Info className="h-5 w-5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              )}
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* --- HEADER SECTION --- */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Bed Allocation Management
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Configure Floors, Rooms, Beds & monitor live patient room placements for NexaCare Multi Speciality Hospital
          </p>
        </div>

        {/* Top actions */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            onClick={refreshAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all font-bold text-xs shadow-sm cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={() => openFloorModal('add')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Floor
          </button>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-400" />
            Export Data
          </button>
        </div>
      </div>

      {loading && (
        <div className="bg-slate-50 border border-slate-200 rounded-3xl p-5 text-center text-sm text-slate-500 font-bold flex items-center justify-center gap-3 shadow-inner animate-pulse">
          <Loader2 className="h-5 w-5 text-[#5B2D6E] animate-spin" />
          <span>Loading floors, beds, analytics, and activity logs...</span>
        </div>
      )}

      {/* --- KPI STAT CARDS --- */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
        {/* Floors */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-[#5B2D6E]" />
          <div className="p-3 bg-purple-50 text-[#5B2D6E] rounded-xl group-hover:scale-110 transition-transform duration-300">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Total Floors</span>
            <h3 className="text-xl font-black text-slate-900 leading-none mt-1">{kpis.totalFloors}</h3>
          </div>
        </div>

        {/* Rooms */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500" />
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl group-hover:scale-110 transition-transform duration-300">
            <Home className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Total Rooms</span>
            <h3 className="text-xl font-black text-slate-900 leading-none mt-1">{kpis.totalRooms}</h3>
          </div>
        </div>

        {/* Beds */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-500" />
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl group-hover:scale-110 transition-transform duration-300">
            <Bed className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Total Beds</span>
            <h3 className="text-xl font-black text-slate-900 leading-none mt-1">{kpis.totalBeds}</h3>
          </div>
        </div>

        {/* Occupied */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-500" />
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl group-hover:scale-110 transition-transform duration-300">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Occupied</span>
            <h3 className="text-xl font-black text-rose-600 leading-none mt-1">{kpis.occupied}</h3>
          </div>
        </div>

        {/* Available */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500" />
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl group-hover:scale-110 transition-transform duration-300">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Available</span>
            <h3 className="text-xl font-black text-emerald-600 leading-none mt-1">{kpis.available}</h3>
          </div>
        </div>

        {/* Reserved */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500" />
          <div className="p-3 bg-amber-50 text-amber-500 rounded-xl group-hover:scale-110 transition-transform duration-300">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Reserved</span>
            <h3 className="text-xl font-black text-amber-600 leading-none mt-1">{kpis.reserved}</h3>
          </div>
        </div>

        {/* Maintenance / Cleaning */}
        <div className="group bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center gap-3.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-slate-400" />
          <div className="p-3 bg-slate-50 text-slate-600 rounded-xl group-hover:scale-110 transition-transform duration-300">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Maint / Clean</span>
            <h3 className="text-xl font-black text-slate-700 leading-none mt-1">{kpis.maintenance + kpis.cleaning}</h3>
          </div>
        </div>
      </div>

      {/* --- DASHBOARD TAB NAVIGATION --- */}
      <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200/60 shadow-inner w-fit">
        <button
          onClick={() => setActiveTab('infrastructure')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-extrabold transition-all duration-300 cursor-pointer ${activeTab === 'infrastructure'
            ? 'bg-white text-[#5B2D6E] shadow-md scale-100'
            : 'text-slate-500 hover:text-slate-900 hover:bg-white/40'
            }`}
        >
          <Layers className="h-4 w-4" />
          Hospital Infrastructure Tree
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-extrabold transition-all duration-300 cursor-pointer ${activeTab === 'analytics'
            ? 'bg-white text-[#5B2D6E] shadow-md scale-100'
            : 'text-slate-500 hover:text-slate-900 hover:bg-white/40'
            }`}
        >
          <TrendingUp className="h-4 w-4" />
          Occupancy Analytics & Charts
        </button>
      </div>      {/* --- ANALYTICS VIEW --- */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Bed Occupancy Pie chart */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between min-h-[380px] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 to-indigo-500" />
            <div>
              <h3 className="text-lg font-black text-slate-800 leading-none">Bed Status Breakdown</h3>
              <p className="text-slate-400 text-xs mt-1.5 font-medium">Live status ratio of total bed stock</p>
            </div>
            <div className="h-52 relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={occupancyPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {occupancyPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => [`${val} Beds`, 'Status']} contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute text-center">
                <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Total Beds</span>
                <span className="text-3xl font-black text-slate-800">{kpis.totalBeds}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-2 justify-center border-t border-slate-50 pt-4">
              {occupancyPieData.map((d, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  <span>{d.name} ({d.value})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Floor occupancy Bar Chart */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between lg:col-span-2 min-h-[380px] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-rose-500 to-orange-500" />
            <div>
              <h3 className="text-lg font-black text-slate-800 leading-none">Floor-wise Occupancy</h3>
              <p className="text-slate-400 text-xs mt-1.5 font-medium">Bed availability comparison per department floor</p>
            </div>
            <div className="h-56 my-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={floorwiseOccupancyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} fontWeight="bold" tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} fontWeight="bold" tickLine={false} />
                  <Tooltip formatter={(val) => [`${val} Beds`, '']} contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                  <Bar dataKey="Beds" fill="#c084fc" radius={[4, 4, 0, 0]} name="Total Capacity" />
                  <Bar dataKey="Occupied" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Occupied Beds" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between items-center border-t border-slate-100 pt-4 text-sm font-semibold text-slate-500">
              <span>Avg Occupancy Rate:</span>
              <span className="text-rose-600 font-black text-lg">
                {analyticsSummary?.utilization_percentage != null
                  ? Math.round(analyticsSummary.utilization_percentage)
                  : kpis.totalBeds > 0
                    ? Math.round((kpis.occupied / kpis.totalBeds) * 100)
                    : 0}%
              </span>
            </div>
          </div>

          {/* ICU Utilization Stats */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between min-h-[380px] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 to-rose-500" />
            <div>
              <h3 className="text-lg font-black text-slate-800 leading-none">ICU Specific Utilization</h3>
              <p className="text-slate-400 text-xs mt-1.5 font-medium">Life-critical bed load monitor</p>
            </div>
            <div className="h-44 relative flex items-center justify-center my-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={icuBedsStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {icuBedsStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute text-center">
                <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">ICU Load</span>
                <span className="text-2xl font-black text-rose-600">
                  {icuAnalytics?.icu_utilization_percentage != null
                    ? Math.round(icuAnalytics.icu_utilization_percentage)
                    : icuBedsStats[0].value + icuBedsStats[1].value > 0
                      ? Math.round((icuBedsStats[0].value / (icuBedsStats[0].value + icuBedsStats[1].value)) * 100)
                      : 0}%
                </span>
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex justify-between text-xs font-bold text-slate-500">
                <span>ICU Occupied Beds:</span>
                <span className="text-rose-600 font-extrabold">{icuBedsStats[0].value} Beds</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-slate-500">
                <span>ICU Available Beds:</span>
                <span className="text-emerald-600 font-extrabold">{icuBedsStats[1].value} Beds</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-slate-600 border-t border-slate-100 pt-2">
                <span>Total ICU Beds:</span>
                <span className="text-indigo-650 font-black">
                  {icuAnalytics ? icuAnalytics.total_icu_beds : icuBedsStats[0].value + icuBedsStats[1].value} Beds
                </span>
              </div>
            </div>
          </div>

          {/* Activity Log / Timeline */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col lg:col-span-2 min-h-[380px] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <div>
              <h3 className="text-lg font-black text-slate-800 leading-none">Recent Allocations & Actions</h3>
              <p className="text-slate-400 text-xs mt-1.5 font-medium">Live audit timeline of bed operations</p>
            </div>
            <div className="mt-5 flex-1 overflow-y-auto space-y-4 max-h-[240px] pr-2 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
              {logs.map((log) => (
                <div key={log.id} className="flex gap-4 items-start border-b border-slate-50 pb-3 hover:bg-slate-50/50 p-2 rounded-xl transition-colors duration-150">
                  <div className={`p-2 rounded-xl shrink-0 ${log.type === 'allocation' ? 'bg-rose-50 text-rose-500 border border-rose-100' :
                    log.type === 'release' ? 'bg-emerald-50 text-emerald-500 border border-emerald-100' :
                      log.type === 'transfer' ? 'bg-blue-50 text-blue-500 border border-blue-100' : 'bg-slate-50 text-slate-500 border border-slate-100'
                    }`}>
                    {log.type === 'allocation' ? <UserPlus className="h-4 w-4" /> :
                      log.type === 'release' ? <UserMinus className="h-4 w-4" /> :
                        log.type === 'transfer' ? <Move className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-700 leading-relaxed">{log.message}</p>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1 flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {log.timestamp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* --- INFRASTRUCTURE VIEW --- */}
      {activeTab === 'infrastructure' && (
        <div className="w-full space-y-6">

          {/* Search/Filter Bar */}
          <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[280px]">
              <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search floor, room number, patient name, patient ID, bed..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-[#5B2D6E] focus:bg-white transition-all shadow-inner placeholder:text-slate-400 font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Status Filter */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-[#5B2D6E] focus-within:bg-white transition-all shadow-inner">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border-none bg-transparent py-0.5 text-xs font-bold text-slate-600 focus:outline-none cursor-pointer"
                >
                  <option value="All">All Bed Status</option>
                  <option value="Available">Available</option>
                  <option value="Occupied">Occupied</option>
                  <option value="Reserved">Reserved</option>
                  <option value="Cleaning">Cleaning</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>

              {/* Room Type Filter */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-[#5B2D6E] focus-within:bg-white transition-all shadow-inner">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={roomTypeFilter}
                  onChange={(e) => setRoomTypeFilter(e.target.value)}
                  className="border-none bg-transparent py-0.5 text-xs font-bold text-slate-600 focus:outline-none cursor-pointer"
                >
                  <option value="All">All Room Types</option>
                  <option value="General">General</option>
                  <option value="ICU">ICU</option>
                  <option value="Emergency">Emergency</option>
                  <option value="Deluxe">Deluxe</option>
                  <option value="Private">Private</option>
                  <option value="Semi-Private">Semi-Private</option>
                </select>
              </div>

              {/* Clear filters */}
              {(searchQuery || statusFilter !== 'All' || roomTypeFilter !== 'All') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                    setRoomTypeFilter('All');
                  }}
                  className="px-4 py-2 border border-rose-200 text-rose-500 hover:bg-rose-50 transition-all font-bold text-xs rounded-xl cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Tree Hierarchy Structure - Floors list */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 px-1">
            <span className="text-xs font-black text-slate-400 uppercase tracking-widest">
              Floor Directory
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={expandAllFloors}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer hover:shadow"
              >
                Expand All
              </button>
              <button
                onClick={collapseAllFloors}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer hover:shadow"
              >
                Collapse All
              </button>
            </div>
          </div>            {filteredFloors.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm space-y-3">
              <div className="h-16 w-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mx-auto border border-slate-100">
                <Bed className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">No rooms or beds match your filters</h3>
              <p className="text-slate-400 text-sm max-w-sm mx-auto font-medium">
                Try adjusting your search keywords, bed status filters, or room category dropdowns to locate beds.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                  setRoomTypeFilter('All');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFloors.map(floor => {
                const isExpanded = !!expandedFloors[floor.id];

                // Compute floor occupied and available count
                let fBeds = 0;
                let fOccupied = 0;
                floor.rooms.forEach(r => {
                  r.beds.forEach(b => {
                    fBeds++;
                    if (b.status === 'Occupied') fOccupied++;
                  });
                });
                const fRate = fBeds > 0 ? Math.round((fOccupied / fBeds) * 100) : 0;

                return (
                  <div key={floor.id} className="bg-white border border-slate-100 rounded-3xl shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
                    {/* Floor Header card */}
                    <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/40">
                      <div className="flex items-center gap-3.5">
                        <button
                          onClick={() => toggleFloor(floor.id)}
                          className="p-2 rounded-xl hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors"
                        >
                          {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                        </button>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg">
                              Floor {floor.number}
                            </span>
                            <h3 className="text-lg font-black text-slate-800">{floor.name}</h3>
                          </div>
                          <p className="text-xs text-slate-400 font-bold mt-1"><ExpandableText text={floor.description || 'No description provided'} maxLength={50} /></p>
                        </div>
                      </div>

                      {/* Floor statistics & Quick actions */}
                      <div className="flex items-center gap-4 flex-wrap md:self-center">
                        {/* occupancy progress bar */}
                        <div className="flex items-center gap-3 text-xs font-bold text-slate-500 shrink-0">
                          <span>Occupancy:</span>
                          <div className="w-28 bg-slate-200 h-3 rounded-full overflow-hidden shadow-inner">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${fRate > 80 ? 'bg-rose-500' : fRate > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                              style={{ width: `${fRate}%` }}
                            />
                          </div>
                          <span className="text-slate-800 font-black">{fRate}%</span>
                        </div>

                        <div className="h-4 w-px bg-slate-200 hidden sm:block" />

                        {/* Counters */}
                        <div className="text-xs font-bold text-slate-500 shrink-0 flex items-center gap-3">
                          <span>Rooms: <strong className="text-slate-800">{floor.rooms.length}</strong></span>
                          <span>Beds: <strong className="text-slate-800">{fBeds}</strong></span>
                        </div>

                        <div className="h-4 w-px bg-slate-200" />

                        {/* Controls */}
                        <div className="flex items-center gap-2 bg-slate-100/60 p-1 rounded-xl">
                          <button
                            onClick={() => openRoomModal('add', floor.id)}
                            className="p-2 rounded-lg hover:bg-white hover:text-[#5B2D6E] text-[#5B2D6E] hover:shadow-xs transition-all"
                            title="Add Room under Floor"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openFloorModal('edit', floor.id)}
                            className="p-2 rounded-lg hover:bg-white hover:text-slate-800 text-slate-600 hover:shadow-xs transition-all"
                            title="Edit Floor details"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => triggerDeleteConfirm('floor', floor.id)}
                            className="p-2 rounded-lg hover:bg-rose-50 hover:text-rose-650 text-rose-500 transition-all"
                            title="Delete Floor"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Floor Content: Rooms list */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: 'auto' }}
                          exit={{ height: 0 }}
                          className="overflow-hidden border-t border-slate-100"
                        >
                          {floor.rooms.length === 0 ? (
                            <div className="p-6 text-center text-slate-400 text-sm font-semibold">
                              No rooms exist on this floor. Click "+" to register rooms.
                            </div>
                          ) : (
                            <div className="p-5 space-y-6">
                              {floor.rooms.map(room => {
                                // Compute room occupancy rate
                                const rTotal = room.beds.length;
                                const rOccupied = room.beds.filter(b => b.status === 'Occupied').length;
                                const rRate = rTotal > 0 ? Math.round((rOccupied / rTotal) * 100) : 0; return (
                                  <div key={room.id} className="border border-slate-100 rounded-2xl p-5 space-y-4 hover:border-slate-200 transition-all duration-300 bg-slate-50/10">

                                    {/* Room header details */}
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                      <div>
                                        <div className="flex items-center gap-2.5">
                                          <span className="text-base font-black text-slate-800">{room.number} - {room.name}</span>
                                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-lg border ${room.type === 'ICU' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                            room.type === 'Deluxe' ? 'bg-purple-50 text-purple-650 border-purple-100' :
                                              'bg-slate-50 text-slate-600 border-slate-200'
                                            }`}>
                                            {room.type} Room
                                          </span>
                                        </div>
                                        <p className="text-xs text-slate-400 font-bold mt-1"><ExpandableText text={room.description || 'No description provided'} maxLength={50} /></p>
                                      </div>

                                      <div className="flex items-center gap-3.5">
                                        {/* occupancy bar */}
                                        <div className="w-20 bg-slate-100 h-2.5 rounded-full overflow-hidden shadow-inner hidden sm:block">
                                          <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${rRate}%` }} />
                                        </div>

                                        <span className="text-xs font-bold text-slate-500">
                                          Beds: <strong className="text-slate-800">{rOccupied}/{rTotal}</strong>
                                        </span>

                                        <div className="h-3 w-px bg-slate-200" />

                                        {/* Room CRUD quick buttons */}
                                        <div className="flex items-center gap-1.5 bg-slate-100/60 p-0.5 rounded-lg">
                                          <button
                                            onClick={() => openBedModal('add', floor.id, room.id)}
                                            className="p-1.5 rounded-md hover:bg-white hover:text-[#5B2D6E] text-[#5B2D6E] transition-all"
                                            title="Add Bed to Room"
                                          >
                                            <Plus className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            onClick={() => openRoomModal('edit', floor.id, room.id)}
                                            className="p-1.5 rounded-md hover:bg-white hover:text-slate-800 text-slate-655 transition-all"
                                            title="Edit Room metadata"
                                          >
                                            <Edit2 className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            onClick={() => triggerDeleteConfirm('room', floor.id, room.id)}
                                            className="p-1.5 rounded-md hover:bg-rose-50 hover:text-rose-650 text-rose-500 transition-all"
                                            title="Delete Room"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Beds list grid inside Room */}
                                    {room.beds.length === 0 ? (
                                      <div className="text-center p-4 text-slate-400 text-xs font-bold bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                                        No beds added to this room.
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {room.beds.map(bed => {
                                          const hasPat = !!bed.patient;
                                          const connectedDevices = devicesByBedMap.get(bed.id) ?? [];

                                          // Bed status colors
                                          let statusColor = 'border-slate-200 bg-white hover:border-slate-300';
                                          let dotColor = 'bg-slate-400';
                                          let badgeCls = 'bg-slate-50 text-slate-500 border-slate-200';

                                          if (bed.status === 'Available') {
                                            statusColor = 'border-emerald-200 bg-emerald-50/5 hover:border-emerald-300 hover:shadow-sm';
                                            dotColor = 'bg-emerald-500';
                                            badgeCls = 'bg-emerald-50 text-emerald-600 border-emerald-100';
                                          } else if (bed.status === 'Occupied') {
                                            statusColor = 'border-rose-200 bg-rose-50/5 hover:border-rose-300 hover:shadow-sm';
                                            dotColor = 'bg-rose-500';
                                            badgeCls = 'bg-rose-50 text-rose-600 border-rose-100';
                                          } else if (bed.status === 'Reserved') {
                                            statusColor = 'border-amber-200 bg-amber-50/5 hover:border-amber-300 hover:shadow-sm';
                                            dotColor = 'bg-amber-500';
                                            badgeCls = 'bg-amber-50 text-amber-600 border-amber-100';
                                          } else if (bed.status === 'Cleaning') {
                                            statusColor = 'border-blue-200 bg-blue-50/5 hover:border-blue-300 hover:shadow-sm';
                                            dotColor = 'bg-blue-500';
                                            badgeCls = 'bg-blue-50 text-blue-600 border-blue-100';
                                          } else if (bed.status === 'Maintenance') {
                                            statusColor = 'border-slate-300 bg-slate-50/80 hover:border-slate-400';
                                            dotColor = 'bg-slate-500';
                                            badgeCls = 'bg-slate-100 text-slate-655 border-slate-200';
                                          }

                                          return (
                                            <div key={bed.id} className={`border rounded-2xl p-4 flex flex-col justify-between space-y-4 transition-all duration-300 ${statusColor}`}>

                                              {/* Bed Identity Details */}
                                              <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                  <Bed className="h-4 w-4 text-slate-450" />
                                                  <span className="text-sm font-black text-slate-800">{bed.name}</span>
                                                  <span className="text-[10px] text-slate-400 font-bold font-mono">({bed.type})</span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                  {/* Status Badge */}
                                                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border flex items-center gap-1 ${badgeCls}`}>
                                                    <span className={`h-1.5 w-1.5 rounded-full ${dotColor} animate-pulse`} />
                                                    {bed.status}
                                                  </span>
                                                </div>
                                              </div>

                                              {/* Bed Patient Assignment details if Occupied */}
                                              {hasPat ? (
                                                <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-3 space-y-2">
                                                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                                    <span className="truncate">{bed.patient?.name}</span>
                                                    <span className="text-[10px] font-bold font-mono bg-slate-205/60 px-2 py-0.5 rounded-lg text-slate-500 border border-slate-200">
                                                      {bed.patient?.id}
                                                    </span>
                                                  </div>
                                                  <div className="text-[10px] text-slate-450 font-bold leading-relaxed space-y-0.5">
                                                    <div>Age: {bed.patient?.age} yrs | Disease: {bed.patient?.disease}</div>
                                                    <div className="text-slate-500 flex items-center gap-1 mt-1">
                                                      <Clock className="h-3 w-3 text-slate-400" />
                                                      Admitted: {bed.admissionDate} ({bed.allocationTime})
                                                    </div>
                                                  </div>
                                                </div>
                                              ) : (
                                                <div className="text-center py-4 text-xs font-bold text-slate-400 bg-slate-50/20 border border-dashed border-slate-100 rounded-xl">
                                                  {bed.status === 'Available' ? 'Bed is vacant' : `Status: ${bed.status}`}
                                                </div>
                                              )}

                                              {connectedDevices.length > 0 && (
                                                <div className="space-y-2">
                                                  {connectedDevices.map((device) => (
                                                    <BedDeviceInfo
                                                      key={device.id}
                                                      device={device}
                                                      onEdit={(selectedDevice) =>
                                                        openDeviceModal(floor, room, bed, selectedDevice)
                                                      }
                                                    />
                                                  ))}
                                                </div>
                                              )}

                                              {/* Bed Quick Actions Button Grid */}
                                              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">

                                                {/* Bed Controls Add Device / Edit / Delete */}
                                                <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-lg">
                                                  <button
                                                    onClick={() => openDeviceModal(floor, room, bed)}
                                                    className="p-1 rounded hover:bg-white text-[#5B2D6E] hover:text-[#4a2459] transition-all"
                                                    title={connectedDevices.length > 0 ? 'Add More Devices' : 'Add Device'}
                                                  >
                                                    <Plus className="h-3.5 w-3.5" />
                                                  </button>
                                                  <button
                                                    onClick={() => openBedModal('edit', floor.id, room.id, bed.id)}
                                                    className="p-1 rounded hover:bg-white text-slate-400 hover:text-slate-700 transition-all"
                                                    title="Edit Bed"
                                                  >
                                                    <Edit2 className="h-3.5 w-3.5" />
                                                  </button>
                                                  <button
                                                    onClick={() => triggerDeleteConfirm('bed', floor.id, room.id, bed.id)}
                                                    className="p-1 rounded hover:bg-white text-slate-400 hover:text-rose-600 transition-all"
                                                    title="Delete Bed"
                                                  >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                  </button>
                                                </div>

                                                {/* Allocation controls */}
                                                <div className="flex gap-1.5">
                                                  {(bed.status === 'Available' || bed.status === 'Reserved') ? (
                                                    <button
                                                      onClick={() => openAllocationModal(floor.id, room.id, bed.id)}
                                                      className={`px-3 py-1.5 text-white rounded-xl font-bold text-[11px] transition-all cursor-pointer shadow-sm ${bed.status === 'Reserved'
                                                        ? 'bg-amber-500 hover:bg-amber-600 hover:shadow'
                                                        : 'bg-emerald-500 hover:bg-emerald-600 hover:shadow'
                                                        }`}
                                                    >
                                                      Allocate
                                                    </button>
                                                  ) : bed.status === 'Occupied' ? (
                                                    <div className="flex items-center gap-1.5">
                                                      <button
                                                        onClick={() => openTransferModal(floor.id, room.id, bed.id)}
                                                        className="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl transition-all"
                                                        title="Transfer Patient to Another Bed"
                                                      >
                                                        <Move className="h-3.5 w-3.5" />
                                                      </button>
                                                      <button
                                                        onClick={() => triggerReleaseConfirm(floor.id, room.id, bed.id, bed.patient?.name || '')}
                                                        className="px-3 py-1.5 bg-rose-500 hover:bg-rose-650 text-white rounded-xl font-bold text-[11px] transition-all shadow-sm hover:shadow"
                                                      >
                                                        Release
                                                      </button>
                                                    </div>
                                                  ) : (
                                                    // If Cleaning or Maintenance, allow to mark Available
                                                    <button
                                                      onClick={async () => {
                                                        try {
                                                          await updateBedApi(bed.id, {
                                                            name: bed.name,
                                                            status: 'Available',
                                                          });
                                                          addToast(`Bed "${bed.name}" marked vacant and available`);
                                                          await refreshAfterMutation();
                                                        } catch (err) {
                                                          addToast(getApiErrorMessage(err), 'error');
                                                        }
                                                      }}
                                                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[11px] transition-all"
                                                    >
                                                      Make Vacant
                                                    </button>
                                                  )}
                                                </div>

                                              </div>

                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* --- ALL CRUD AND ALLOCATION MODALS --- */}

      <AddDeviceModal
        open={!!deviceModal}
        onOpenChange={(open) => !open && setDeviceModal(null)}
        bedContext={deviceModal?.bedContext ?? null}
        existingDevice={deviceModal?.existingDevice}
        onSuccess={(message) => addToast(message)}
        onError={(message) => addToast(message, 'error')}
        onRefresh={refreshAfterMutation}
      />

      {/* 1. Floor Add/Edit Sheet */}
      <Sheet open={!!floorModal} onOpenChange={(open) => { if (!open) setFloorModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Layers className="text-[#5B2D6E] inline mr-2" size={18} />
              {floorModal?.mode === 'add' ? 'Add Hospital Floor' : 'Edit Floor Details'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleFloorSubmit} className="space-y-4 text-xs" noValidate>
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">
                  Floor Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. General Ward, Intensive Care Unit"
                  value={floorName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFloorName(val.startsWith(' ') ? val.trimStart() : val);
                    if (floorFormErrors.floorName) {
                      setFloorFormErrors((prev) => {
                        const next = { ...prev };
                        delete next.floorName;
                        return next;
                      });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                      e.preventDefault();
                    }
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-sm focus:outline-none ${floorFormErrors.floorName ? 'border-red-500 focus:border-red-500' : 'border-slate-200 focus:border-[#5B2D6E]'}`}
                />
                {floorFormErrors.floorName && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.floorName}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">
                    Floor Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={floorNum}
                    onChange={(e) => {
                      setFloorNum(Number(e.target.value.replace(/\s/g, '')));
                      if (floorFormErrors.floorNum) {
                        setFloorFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.floorNum;
                          return next;
                        });
                      }
                    }}
                    onKeyDown={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
                    className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-sm focus:outline-none ${floorFormErrors.floorNum ? 'border-red-500 focus:border-red-500' : 'border-slate-200'}`}
                  />
                  {floorFormErrors.floorNum && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.floorNum}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Floor Type</label>
                  <select
                    value={floorType}
                    onChange={(e) => setFloorType(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  >
                    <option value="General">General</option>
                    <option value="ICU">ICU</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Deluxe">Deluxe</option>
                    <option value="Surgery">Surgery</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Description</label>
                <textarea
                  placeholder="e.g. General patient ward with 20 rooms, nursing station, and emergency access."
                  value={floorDesc}
                  maxLength={FLOOR_DESCRIPTION_MAX}
                  onChange={(e) => {
                    const val = e.target.value;
                    const next = val.startsWith(' ') ? val.trimStart() : val;
                    setFloorDesc(next);
                    const err = validateFloorDescription(next);
                    setFloorFormErrors((prev) => {
                      if (!err && !prev.description) return prev;
                      const { description: _removed, ...rest } = prev;
                      return err ? { ...rest, description: err } : rest;
                    });
                  }}
                  onBlur={() => {
                    const normalized = normalizeFloorDescription(floorDesc);
                    if (normalized !== floorDesc) {
                      setFloorDesc(normalized);
                    }
                    const err = validateFloorDescription(normalized);
                    setFloorFormErrors((prev) => {
                      const { description: _removed, ...rest } = prev;
                      return err ? { ...rest, description: err } : rest;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                      e.preventDefault();
                    }
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none ${
                    floorFormErrors.description
                      ? 'border-red-500 focus:border-red-500'
                      : 'border-slate-200 focus:border-[#5B2D6E]'
                  }`}
                />
                <div className="mt-1 flex items-start justify-between gap-2">
                  <p className="text-[10px] text-slate-400 font-semibold">
                    Briefly describe the purpose or facilities available on this floor.
                  </p>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0 tabular-nums">
                    {floorDesc.length} / {FLOOR_DESCRIPTION_MAX}
                  </span>
                </div>
                {floorFormErrors.description && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.description}</p>
                )}
              </div>

              {floorModal?.mode === 'add' && (
                <>
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Number of Rooms</label>
                    <input
                      type="number"
                      min={0}
                      value={floorRoomCount}
                      onChange={(e) => handleFloorRoomCountChange(Number(e.target.value.replace(/\s/g, '')))}
                      onKeyDown={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-400 font-semibold block mt-1">Set how many rooms to create on this floor</span>
                  </div>

                  {floorRoomsDraft.length > 0 && (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                      {floorRoomsDraft.map((draft, idx) => (
                        <div key={idx} className="border border-slate-200 rounded-xl p-3 space-y-3 bg-slate-50/50">
                          <p className="text-xs font-black text-slate-700">Room {idx + 1}</p>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                                Room Number <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. 101"
                                value={draft.number}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateFloorRoomDraft(idx, 'number', val.startsWith(' ') ? val.trimStart() : val);
                                  if (floorFormErrors.rooms?.[idx]?.number) {
                                    setFloorFormErrors((prev) => {
                                      const next = { ...prev, rooms: { ...prev.rooms } };
                                      if (next.rooms?.[idx]) {
                                        const roomErr = { ...next.rooms[idx] };
                                        delete roomErr.number;
                                        if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                        else next.rooms![idx] = roomErr;
                                      }
                                      return next;
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                                    e.preventDefault();
                                  }
                                }}
                                className={`w-full bg-white border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none ${floorFormErrors.rooms?.[idx]?.number ? 'border-red-500 focus:border-red-500' : 'border-slate-200 focus:border-[#5B2D6E]'}`}
                              />
                              {floorFormErrors.rooms?.[idx]?.number && (
                                <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.number}</p>
                              )}
                            </div>
                            <div>
                              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                                Room Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. Isolation Ward A"
                                value={draft.name}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateFloorRoomDraft(idx, 'name', val.startsWith(' ') ? val.trimStart() : val);
                                  if (floorFormErrors.rooms?.[idx]?.name) {
                                    setFloorFormErrors((prev) => {
                                      const next = { ...prev, rooms: { ...prev.rooms } };
                                      if (next.rooms?.[idx]) {
                                        const roomErr = { ...next.rooms[idx] };
                                        delete roomErr.name;
                                        if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                        else next.rooms![idx] = roomErr;
                                      }
                                      return next;
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                                    e.preventDefault();
                                  }
                                }}
                                className={`w-full bg-white border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none ${floorFormErrors.rooms?.[idx]?.name ? 'border-red-500 focus:border-red-500' : 'border-slate-200 focus:border-[#5B2D6E]'}`}
                              />
                              {floorFormErrors.rooms?.[idx]?.name && (
                                <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.name}</p>
                              )}
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Description</label>
                            <textarea
                              placeholder="Room facilities and details..."
                              value={draft.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateFloorRoomDraft(idx, 'description', val.startsWith(' ') ? val.trimStart() : val);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                                  e.preventDefault();
                                }
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none h-14 resize-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                              Number of Beds <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={draft.bedCount}
                              onChange={(e) => {
                                updateFloorRoomDraft(idx, 'bedCount', Number(e.target.value.replace(/\s/g, '')));
                                if (floorFormErrors.rooms?.[idx]?.bedCount) {
                                  setFloorFormErrors((prev) => {
                                    const next = { ...prev, rooms: { ...prev.rooms } };
                                    if (next.rooms?.[idx]) {
                                      const roomErr = { ...next.rooms[idx] };
                                      delete roomErr.bedCount;
                                      if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                      else next.rooms![idx] = roomErr;
                                    }
                                    return next;
                                  });
                                }
                              }}
                              onKeyDown={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
                              className={`w-full bg-white border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none ${floorFormErrors.rooms?.[idx]?.bedCount ? 'border-red-500 focus:border-red-500' : 'border-slate-200'}`}
                            />
                            {floorFormErrors.rooms?.[idx]?.bedCount && (
                              <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.bedCount}</p>
                            )}
                            <span className="text-[10px] text-slate-400 font-semibold block mt-1">Beds will be auto-generated for this room</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Save Floor
                </button>
                <button
                  type="button"
                  onClick={() => setFloorModal(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 2. Room Add/Edit Sheet */}
      <Sheet open={!!roomModal} onOpenChange={(open) => { if (!open) setRoomModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Home className="text-[#5B2D6E] inline mr-2" size={18} />
              {roomModal?.mode === 'add' ? 'Create New Ward Room' : 'Edit Room Settings'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleRoomSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Room Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 101, ICU-2"
                    value={roomNum}
                    onChange={(e) => setRoomNum(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Room Type</label>
                  <select
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value as RoomType)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  >
                    <option value="General">General</option>
                    <option value="ICU">ICU</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Deluxe">Deluxe</option>
                    <option value="Private">Private</option>
                    <option value="Semi-Private">Semi-Private</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Room Name/Label</label>
                <input
                  type="text"
                  placeholder="e.g. Isolation Ward A, Suite Room"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              {roomModal?.mode === 'add' && (
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Capacity (Auto Bed Count)</label>
                  <input
                    type="number"
                    min={1}
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold block mt-1">This will automatically generate beds inside the room</span>
                </div>
              )}

              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Description</label>
                <textarea
                  placeholder="Enter details about facilities (AC, attached bath, etc.)"
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Save Room
                </button>
                <button
                  type="button"
                  onClick={() => setRoomModal(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 3. Bed Add/Edit Sheet */}
      <Sheet open={!!bedModal} onOpenChange={(open) => { if (!open) setBedModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Bed className="text-[#5B2D6E] inline mr-2" size={18} />
              {bedModal?.mode === 'add' ? 'Register New Bed' : 'Edit Bed Details'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleBedSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Bed Label/Number</label>
                <input
                  type="text"
                  placeholder="e.g. Bed A1, Bed B2, ICU Bed 3"
                  value={bedName}
                  onChange={(e) => setBedName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Bed Type</label>
                  <select
                    value={bedType}
                    onChange={(e) => setBedType(e.target.value as BedType)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  >
                    <option value="General">General</option>
                    <option value="ICU">ICU</option>
                    <option value="Ventilator">Ventilator</option>
                    <option value="Deluxe">Deluxe</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Initial Status</label>
                  <select
                    value={bedStatus}
                    onChange={(e) => setBedStatus(e.target.value as BedStatus)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    disabled={bedHasAssignedPatient}
                  >
                    <option value="Available">Available</option>
                    <option value="Occupied">Occupied</option>
                    <option value="Reserved">Reserved</option>
                    <option value="Cleaning">Cleaning</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                  {bedHasAssignedPatient && (
                    <p className="mt-1 text-[11px] font-medium text-slate-400">
                      Status cannot be changed while a patient is assigned to this bed.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Save Bed
                </button>
                <button
                  type="button"
                  onClick={() => setBedModal(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 4. Bed Allocation Sheet */}
      <Sheet open={!!allocationModal} onOpenChange={(open) => { if (!open) setAllocationModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <UserPlus className="text-emerald-600 inline mr-2" size={18} />
              Allocate Patient to Bed
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleAllocationSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Target Location</label>
                <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-600">
                  {(() => {
                    const fl = floors.find(f => f.rooms.some(r => r.beds.some(b => b.id === allocationModal?.bedId)));
                    const rm = fl?.rooms.find(r => r.id === allocationModal?.roomId);
                    const bd = rm?.beds.find(b => b.id === allocationModal?.bedId);
                    return <span>{bd?.name ?? `Bed #${allocationModal?.bedId}`} &mdash; Room {rm?.number} {rm?.name ?? allocationModal?.roomId}</span>;
                  })()}
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Select Patient</label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.disease})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Admission Date</label>
                <input
                  type="date"
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Admission Notes</label>
                <textarea
                  placeholder="Enter medical instructions, special nursing cares, etc..."
                  value={allocationNotes}
                  onChange={(e) => setAllocationNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Confirm Allocation
                </button>
                <button
                  type="button"
                  onClick={() => setAllocationModal(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 5. Patient Transfer Sheet */}
      <Sheet open={!!transferModal} onOpenChange={(open) => { if (!open) setTransferModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Move className="text-indigo-600 inline mr-2" size={18} />
              Transfer Patient to Another Bed
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleTransferSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Current Placement</label>
                <div className="p-3 bg-rose-50/50 border border-rose-100 text-xs font-bold text-rose-700 rounded-xl">
                  Transferring patient from: {transferModal?.sourceBedId}
                </div>
              </div>

              {/* Destination Floor selection */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Destination Floor</label>
                <select
                  value={targetFloorId}
                  onChange={(e) => {
                    setTargetFloorId(e.target.value);
                    setTargetRoomId('');
                    setTargetBedId('');
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="">-- Select Target Floor --</option>
                  {floors.map(f => (
                    <option key={f.id} value={f.id}>{f.name} (L{f.number})</option>
                  ))}
                </select>
              </div>

              {/* Destination Room selection */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Destination Room</label>
                <select
                  value={targetRoomId}
                  onChange={(e) => {
                    setTargetRoomId(e.target.value);
                    setTargetBedId('');
                  }}
                  disabled={!targetFloorId}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-50"
                >
                  <option value="">-- Select Target Room --</option>
                  {floors.find(f => f.id === targetFloorId)?.rooms.map(r => (
                    <option key={r.id} value={r.id}>Room {r.number} - {r.type}</option>
                  ))}
                </select>
              </div>

              {/* Destination Bed selection */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Destination Bed (Available Only)</label>
                <select
                  value={targetBedId}
                  onChange={(e) => setTargetBedId(e.target.value)}
                  disabled={!targetRoomId}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-50"
                >
                  <option value="">-- Select Available Bed --</option>
                  {floors
                    .find(f => f.id === targetFloorId)
                    ?.rooms.find(r => r.id === targetRoomId)
                    ?.beds.filter(b => b.status === 'Available')
                    .map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.type})</option>
                    ))}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-750 text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Confirm Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setTransferModal(null)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 6. Release Confirmation Modal */}
      {releaseConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-slate-202 p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">Release Patient</h3>
              <p className="text-slate-500 text-xs font-semibold px-2">
                Are you sure you want to release <strong>{releaseConfirm.patientName}</strong> from bed{' '}
                <strong>
                  {(() => {
                    for (const f of floors) {
                      for (const r of f.rooms) {
                        const b = r.beds.find(b => b.id === releaseConfirm.bedId);
                        if (b) return b.name;
                      }
                    }
                    return `#${releaseConfirm.bedId}`;
                  })()}
                </strong>?
              </p>
              <span className="text-[10px] text-amber-500 font-bold block pt-1 bg-amber-50 rounded-lg p-1.5 mt-2 border border-amber-200">
                Patient will be returned to the waiting registry for outpatient checkup or recovery!
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={executeRelease}
                disabled={submitting}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting && <Loader2 className="animate-spin h-3.5 w-3.5" />}
                Confirm Release
              </button>
              <button
                onClick={() => setReleaseConfirm(null)}
                disabled={submitting}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-500 font-semibold text-xs rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Generic Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-slate-202 p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 uppercase">Confirm Deletion</h3>
              <p className="text-slate-500 text-xs font-semibold px-2">
                Are you absolutely sure you want to delete {deleteConfirm.title}? This action is irreversible.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={executeDelete}
                disabled={submitting}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting && <Loader2 className="animate-spin h-3.5 w-3.5" />}
                Delete Now
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                disabled={submitting}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-500 font-semibold text-xs rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </ResponsiveLayout>
  );
}

export default BedAllocationPage;
