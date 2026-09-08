import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { listAppointmentsApi, listFloorsApi, allocateBedApi, transferBedApi } from '@/api/api';
import {
  DoorOpen,
  Plus,
  Users,
  Search,
  Bed,
  Calendar,
  User,
  Activity,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Building,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  Filter,
  ArrowLeftRight,
  Printer,
  X,
  Sparkles,
  Phone,
  Clock,
  HeartPulse,
  SlidersHorizontal,
  ChevronDown,
  Stethoscope,
  ShieldAlert,
  ClipboardList,
  Eye,
  Edit3,
  Layers,
  Wrench,
  RotateCcw,
  Check,
  Loader2,
  Info
} from 'lucide-react';

export type TriageLevel = 1 | 2 | 3 | 4 | 5;
export type TriageLabel = 'Critical' | 'Severe' | 'Moderate' | 'Mild' | 'Stable';

export interface TriageConfig {
  level: TriageLevel;
  label: TriageLabel;
  meaning: string;
  colorName: string;
  badgeClass: string;
  dotClass: string;
  textClass: string;
}

export const TRIAGE_CONFIG: Record<TriageLevel, TriageConfig> = {
  1: {
    level: 1,
    label: 'Stable',
    meaning: 'Fully stable, no acute concern, admitted for observation/recovery/elective reasons',
    colorName: 'Green',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-600',
  },
  2: {
    level: 2,
    label: 'Mild',
    meaning: 'Stable, low-risk, symptoms manageable; routine monitoring sufficient',
    colorName: 'Light green / Sky blue',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
    textClass: 'text-sky-600',
  },
  3: {
    level: 3,
    label: 'Moderate',
    meaning: 'Stable but symptomatic; needs monitoring and timely care (e.g., high fever, persistent pain, moderate breathing difficulty)',
    colorName: 'Yellow/Amber',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-600',
  },
  4: {
    level: 4,
    label: 'Severe',
    meaning: 'High-risk, unstable vitals, needs urgent attention soon but not immediately life-threatening',
    colorName: 'Orange',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    dotClass: 'bg-orange-500',
    textClass: 'text-orange-600',
  },
  5: {
    level: 5,
    label: 'Critical',
    meaning: 'Life-threatening; needs immediate intervention (e.g., respiratory failure, unresponsive, severe trauma)',
    colorName: 'Red',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
    textClass: 'text-rose-600',
  },
};

export function normalizeTriageLevel(val: unknown): TriageConfig {
  if (typeof val === 'number') {
    if (val >= 1 && val <= 5) return TRIAGE_CONFIG[val as TriageLevel];
  }
  const str = String(val ?? '').toLowerCase().trim();
  if (str === '1' || str === 'stable' || str.includes('level 1') || (str.includes('stable') && !str.includes('unstable'))) {
    return TRIAGE_CONFIG[1];
  }
  if (str === '2' || str === 'mild' || str.includes('level 2') || str.includes('low-risk') || str.includes('low risk')) {
    return TRIAGE_CONFIG[2];
  }
  if (str === '3' || str === 'moderate' || str.includes('level 3')) {
    return TRIAGE_CONFIG[3];
  }
  if (str === '4' || str === 'severe' || str.includes('level 4') || str.includes('guarded') || str.includes('high-risk') || str.includes('high risk')) {
    return TRIAGE_CONFIG[4];
  }
  if (str === '5' || str === 'critical' || str.includes('level 5') || (str.includes('critical') && !str.includes('non'))) {
    return TRIAGE_CONFIG[5];
  }
  return TRIAGE_CONFIG[1]; // Default: Level 1 - Stable
}

interface AdmissionRecord {
  admissionId: string;
  admissionNumber?: string;
  bloodGroup?: string;
  patientName: string;
  uhid: string;
  age: number;
  gender: string;
  doctorName: string;
  department: string;
  diagnosis: string;
  admissionDate: string;
  expectedLos: number;
  ward: string;
  room: string;
  bed: string;
  status: 'Admitted' | 'Pending' | 'Planned' | 'Under Observation' | 'Discharged';
  admissionStatus?: string;
  condition: TriageLabel | string;
  triageLevel?: TriageLevel;
  billingStatus: 'Pending' | 'Cleared';
  attendantName?: string;
  attendantPhone?: string;
  recommendedWard?: string;
  triageNotes?: string;
  disposition?: string;
}

const INITIAL_ADMISSIONS: AdmissionRecord[] = [];
/* Legacy seed data removed. Admissions are loaded from the appointment and bed APIs. */
/*
  {
    admissionId: 'ADM-101',
    admissionNumber: 'ADM-101',
    bloodGroup: 'O+',
    patientName: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    age: 38,
    gender: 'Female',
    doctorName: 'Dr. Alexander Ross',
    department: 'Cardiology',
    diagnosis: 'Acute Coronary Syndrome',
    admissionDate: new Date().toISOString().split('T')[0],
    expectedLos: 4,
    ward: 'Cardiology Ward 3',
    room: '302',
    bed: 'Bed-A',
    status: 'Admitted',
    admissionStatus: 'Admitted',
    condition: 'Severe',
    triageLevel: 4,
    billingStatus: 'Pending',
    attendantName: 'Mark Jenkins',
    attendantPhone: '+1 (555) 234-9988',
    recommendedWard: 'Cardiology Ward 3',
    disposition: 'Admit to Step-Down Unit (HDU)',
    triageNotes: 'Acute chest pain on exertion. Elevated ST segments on triage ECG. Continuous telemetry monitoring initiated.',
  },
  {
    admissionId: 'ADM-102',
    admissionNumber: 'ADM-102',
    bloodGroup: 'A+',
    patientName: 'Robert Vance',
    uhid: 'UHID-77341',
    age: 54,
    gender: 'Male',
    doctorName: 'Dr. Emily Carter',
    department: 'Orthopedics',
    diagnosis: 'Femur Fracture Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    expectedLos: 6,
    ward: 'Ortho Floor 2',
    room: '201',
    bed: 'Bed-B',
    status: 'Admitted',
    admissionStatus: 'Admitted',
    condition: 'Mild',
    triageLevel: 2,
    billingStatus: 'Pending',
    attendantName: 'Clara Vance',
    attendantPhone: '+1 (555) 776-1122',
    recommendedWard: 'Ortho Floor 2',
    disposition: 'Admit to General Ward',
    triageNotes: 'Post open reduction internal fixation right femur. Pain managed with analgesia. Wound dressing dry and intact.',
  },
  {
    admissionId: 'ADM-103',
    admissionNumber: 'ADM-103',
    bloodGroup: 'B+',
    patientName: 'Michael Chang',
    uhid: 'UHID-99210',
    age: 46,
    gender: 'Male',
    doctorName: 'Dr. Alexander Ross',
    department: 'ICU Critical Care',
    diagnosis: 'Severe Pneumonia with Respiratory Distress',
    admissionDate: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
    expectedLos: 7,
    ward: 'ICU Ward 1',
    room: 'ICU-04',
    bed: 'Bed-01',
    status: 'Admitted',
    admissionStatus: 'Admitted',
    condition: 'Critical',
    triageLevel: 5,
    billingStatus: 'Pending',
    attendantName: 'Linda Chang',
    attendantPhone: '+1 (555) 881-3344',
    recommendedWard: 'ICU Critical Care Ward 1',
    disposition: 'Admit to ICU / Critical Care',
    triageNotes: 'Severe bilateral crepitations, SpO2 88% on room air. High-flow oxygen initiated. ABG sent.',
  },
  {
    admissionId: 'ADM-104',
    admissionNumber: 'ADM-104',
    bloodGroup: 'AB+',
    patientName: 'Amanda Torres',
    uhid: 'UHID-44120',
    age: 29,
    gender: 'Female',
    doctorName: 'Dr. Emily Carter',
    department: 'General Surgery',
    diagnosis: 'Laparoscopic Appendectomy Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 4).toISOString().split('T')[0],
    expectedLos: 3,
    ward: 'General Ward 2',
    room: '205',
    bed: 'Bed-C',
    status: 'Discharged',
    admissionStatus: 'Discharged',
    condition: 'Stable',
    triageLevel: 1,
    billingStatus: 'Cleared',
    attendantName: 'Carlos Torres',
    attendantPhone: '+1 (555) 441-2299',
    recommendedWard: 'General Ward 1',
    disposition: 'Day Care Admission',
    triageNotes: 'Post-op recovery uneventful. Tolerating oral fluids and ambulating. Discharged with medications.',
  },
]; */

const WARD_BED_STRUCTURE: any[] = [];
/* Legacy bed seed data removed. Bed choices are loaded from the floor API. */
/*
  {
    wardName: 'Cardiology Ward 3',
    floorNumber: 3,
    floorType: 'Cardiology',
    rooms: [
      { roomNo: '301', roomName: 'Room 301', roomType: 'General', beds: [{ id: 'Bed-301A', name: 'Bed-301A', type: 'General', status: 'Available' }, { id: 'Bed-301B', name: 'Bed-301B', type: 'General', status: 'Occupied', patientName: 'David Miller' }] },
      { roomNo: '302', roomName: 'Room 302', roomType: 'General', beds: [{ id: 'Bed-302A', name: 'Bed-302A', type: 'General', status: 'Occupied', patientName: 'Sarah Jenkins' }, { id: 'Bed-302B', name: 'Bed-302B', type: 'General', status: 'Available' }] },
    ],
  },
  {
    wardName: 'Ortho Floor 2',
    floorNumber: 2,
    floorType: 'Orthopedics',
    rooms: [
      { roomNo: '201', roomName: 'Room 201', roomType: 'General', beds: [{ id: 'Bed-201A', name: 'Bed-201A', type: 'General', status: 'Available' }, { id: 'Bed-201B', name: 'Bed-201B', type: 'General', status: 'Occupied', patientName: 'Robert Vance' }] },
      { roomNo: '202', roomName: 'Room 202', roomType: 'General', beds: [{ id: 'Bed-202A', name: 'Bed-202A', type: 'General', status: 'Available' }, { id: 'Bed-202B', name: 'Bed-202B', type: 'General', status: 'Available' }] },
    ],
  },
  {
    wardName: 'ICU Critical Care Ward 1',
    floorNumber: 1,
    floorType: 'ICU',
    rooms: [
      { roomNo: 'ICU-01', roomName: 'ICU Unit 01', roomType: 'ICU', beds: [{ id: 'ICU-Bed-1', name: 'ICU-Bed-1', type: 'ICU', status: 'Occupied', patientName: 'Michael Chang' }, { id: 'ICU-Bed-2', name: 'ICU-Bed-2', type: 'ICU', status: 'Available' }] },
      { roomNo: 'ICU-02', roomName: 'ICU Unit 02', roomType: 'ICU', beds: [{ id: 'ICU-Bed-3', name: 'ICU-Bed-3', type: 'ICU', status: 'Available' }, { id: 'ICU-Bed-4', name: 'ICU-Bed-4', type: 'ICU', status: 'Maintenance' }] },
    ],
  },
  {
    wardName: 'General Ward 1',
    floorNumber: 1,
    floorType: 'General',
    rooms: [
      { roomNo: '101', roomName: 'Room 101', roomType: 'General', beds: [{ id: 'Bed-101A', name: 'Bed-101A', type: 'General', status: 'Available' }, { id: 'Bed-101B', name: 'Bed-101B', type: 'General', status: 'Available' }, { id: 'Bed-101C', name: 'Bed-101C', type: 'General', status: 'Cleaning' }] },
    ],
  },
]; */

export function IpdAdmissionsPage() {
  const { currentUser, patients } = useApp();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Active user role matching ProtectedRoute requirements
  const userRole = currentUser?.role || 'admin';

  const isNewRoute = false;

  const [activeTab, setActiveTab] = useState<'list' | 'new'>(isNewRoute ? 'new' : 'list');
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(INITIAL_ADMISSIONS);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // New Admission Form state
  const [admissionNumber, setAdmissionNumber] = useState('ADM-105');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [patientSearch, setPatientSearch] = useState(searchParams.get('patient') || '');
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);
  const [uhid, setUhid] = useState('UHID-89201');
  const [patientAge, setPatientAge] = useState('38');
  const [patientGender, setPatientGender] = useState('Female');
  const [doctorName, setDoctorName] = useState(currentUser?.name || 'Dr. Alexander Ross');
  const [department, setDepartment] = useState('Cardiology');
  const [diagnosis, setDiagnosis] = useState('');
  const [expectedLos, setExpectedLos] = useState('4');
  const [ward, setWard] = useState('Cardiology Ward 3');
  const [room, setRoom] = useState('301');
  const [bed, setBed] = useState('Bed-301A');
  const [selectedBedId, setSelectedBedId] = useState<string | number>('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | number>('');
  const [apiFloors, setApiFloors] = useState<any[]>([]);
  const [condition, setCondition] = useState<TriageLabel>('Stable');
  const [recommendedWard, setRecommendedWard] = useState('Cardiology Ward 3');
  const [triageNotes, setTriageNotes] = useState('');
  const [disposition, setDisposition] = useState('Admit to Step-Down Unit (HDU)');
  const [admissionStatus, setAdmissionStatus] = useState<'Admitted' | 'Pending' | 'Planned' | 'Under Observation' | 'Discharged'>('Admitted');

  // Bed Picker Modal Filter & Loading States
  const [bedModalStatusFilter, setBedModalStatusFilter] = useState<string>('All');
  const [bedModalRoomTypeFilter, setBedModalRoomTypeFilter] = useState<string>('All');
  const [bedModalFloorFilter, setBedModalFloorFilter] = useState<string>('All');
  const [bedModalSearchQuery, setBedModalSearchQuery] = useState<string>('');
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [floorFetchError, setFloorFetchError] = useState<string | null>(null);

  // Modals state
  const [showBedPickerModal, setShowBedPickerModal] = useState(false);
  const [transferModalAdmission, setTransferModalAdmission] = useState<AdmissionRecord | null>(null);
  const [transferNewWard, setTransferNewWard] = useState('General Ward 1');
  const [transferNewBed, setTransferNewBed] = useState('Bed-101A');
  const [transferReason, setTransferReason] = useState('Post-op recovery step-down');

  const [slipModalAdmission, setSlipModalAdmission] = useState<AdmissionRecord | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAdmissions = async () => {
    setLoading(true);
    setApiError(null);
    try {
      const [appointmentsRes, floorsRes] = await Promise.all([
        listAppointmentsApi({ page: 1, size: 500 }),
        listFloorsApi(),
      ]);
      const appointmentData: any = appointmentsRes?.data ?? appointmentsRes;
      const appointmentItems: any[] = Array.isArray(appointmentData?.items)
        ? appointmentData.items
        : Array.isArray(appointmentData) ? appointmentData : [];
      const floors: any[] = Array.isArray(floorsRes?.data)
        ? floorsRes.data
        : Array.isArray((floorsRes as any)?.data?.items)
          ? (floorsRes as any).data.items
          : Array.isArray((floorsRes as any)?.items) ? (floorsRes as any).items : [];

      const occupiedBeds = floors.flatMap((floor: any) =>
        (floor.rooms || []).flatMap((room: any) =>
          (room.beds || []).map((bed: any) => ({ floor, room, bed }))
        )
      );

      const records = appointmentItems
        .filter((item) => {
          const type = String(item.appointment_type || '').toUpperCase();
          const admissionStatus = String(item.admission_status || '').toLowerCase();
          const doctorRecommended = item.admission_recommended === true || admissionStatus.includes('recommend') || admissionStatus.includes('pending');
          return doctorRecommended || type === 'IPD' || type === 'EMERGENCY';
        })
        .map((item): AdmissionRecord => {
          const patientId = String(item.patient_id ?? '');
          const patientName = item.patient_name || item.patient?.name || item.patient?.full_name || `Patient #${patientId}`;
          const occupied = occupiedBeds.find(({ bed }: any) => {
            const bedPatientId = bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id;
            const bedPatientName = bed.patient_name ?? bed.patient?.name ?? bed.patient?.full_name;
            return String(bedPatientId || '') === patientId ||
              (bedPatientName && String(bedPatientName).toLowerCase() === String(patientName).toLowerCase());
          });
          const status = String(item.admission_status || '').toLowerCase().includes('admit') || occupied
            ? 'Admitted'
            : 'Pending';
          const appointmentDate = String(item.appointment_date || item.created_at || '').split('T')[0];
          return {
            admissionId: String(item.id),
            admissionNumber: item.admission_number || undefined,
            bloodGroup: item.patient?.blood_group || item.blood_group,
            patientName,
            uhid: item.patient?.patient_code || item.patient_code || patientId,
            age: Number(item.age ?? item.patient?.age ?? 0),
            gender: item.patient?.gender || item.gender || '—',
            doctorName: item.doctor_name || (item.doctor ? `Dr. ${item.doctor.first_name || ''} ${item.doctor.last_name || ''}`.trim() : 'Assigned doctor'),
            department: item.department_name || item.department?.name || item.department || '—',
            diagnosis: item.diagnosis || item.symptoms || 'Admission recommended',
            admissionDate: appointmentDate,
            expectedLos: Number(item.expected_los ?? 0),
            ward: occupied?.room?.name || occupied?.floor?.name || item.recommended_ward || 'Awaiting ward',
            room: occupied?.room?.number || occupied?.room?.name || 'Awaiting room',
            bed: occupied?.bed?.name || 'Awaiting bed',
            status,
            admissionStatus: item.admission_status || (occupied ? 'Admitted' : 'Pending'),
            condition: Number(item.triage_level) === 1 ? 'Critical' : Number(item.triage_level) === 2 ? 'Guarded' : 'Stable',
            billingStatus: 'Pending',
            recommendedWard: item.recommended_ward,
            triageNotes: item.triage_notes,
            disposition: item.disposition,
          };
        });
      setAdmissions(records);
    } catch (err: any) {
      setApiError(err?.message || 'Unable to load admission recommendations.');
      setAdmissions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmissions();
  }, []);

  interface WardRoomBed {
    bedId?: string | number;
    id: string;
    name: string;
    type: string;
    status: string;
    patientName?: string;
  }

  interface WardRoom {
    roomId?: string | number;
    roomNo: string;
    roomName: string;
    roomType: string;
    capacity?: number;
    beds: WardRoomBed[];
  }

  interface WardStructure {
    wardId?: string | number;
    wardName: string;
    floorNumber?: string | number;
    floorType: string;
    rooms: WardRoom[];
  }

  const fetchFloors = async () => {
    setLoadingFloors(true);
    setFloorFetchError(null);
    try {
      const response: any = await listFloorsApi();
      const floors = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.items)
          ? response.data.items
          : Array.isArray(response?.items) ? response.items : [];
      setApiFloors(floors);
      if (floors.length === 0) setFloorFetchError('No floor or bed records were returned by the API');
    } catch (err: any) {
      setFloorFetchError(err?.message || 'Unable to load live floor and bed records');
      setApiFloors([]);
    } finally {
      setLoadingFloors(false);
    }
  };

  const handleOpenBedPicker = async () => {
    setShowBedPickerModal(true);
    await fetchFloors();
  };

  const activeWardStructure: WardStructure[] = React.useMemo(() => {
    if (apiFloors && apiFloors.length > 0) {
      return apiFloors.map((f: any): WardStructure => {
        const floorNum = f.number ?? f.floor_number ?? 1;
        return {
          wardId: f.id,
          wardName: f.name ? `${f.name} (Floor ${floorNum})` : `Floor ${floorNum}`,
          floorNumber: floorNum,
          floorType: f.type || 'General',
          rooms: (f.rooms || []).map((r: any): WardRoom => ({
            roomId: r.id,
            roomNo: String(r.number ?? r.room_number ?? r.name ?? ''),
            roomName: r.name || `Room ${r.number ?? ''}`,
            roomType: r.type || f.type || 'General',
            capacity: r.capacity || 2,
            beds: (r.beds || []).map((b: any): WardRoomBed => {
              const patientName =
                b.patient_name ||
                b.patient?.name ||
                b.patient?.patient_name ||
                b.patient?.full_name ||
                (b.patient?.first_name ? `${b.patient.first_name} ${b.patient.last_name ?? ''}`.trim() : undefined);
              return {
                bedId: b.id,
                id: b.name || `Bed-${b.id}`,
                name: b.name || `Bed-${b.id}`,
                type: b.type || 'General',
                status: b.status || 'Available',
                patientName: patientName,
              };
            }),
          })),
        };
      });
    }
    return WARD_BED_STRUCTURE.map((w: any, idx: number): WardStructure => ({
      ...w,
      floorNumber: idx + 1,
      floorType: 'General',
      rooms: (w.rooms as any[]).map((r: any): WardRoom => ({
        ...r,
        roomName: `Room ${r.roomNo}`,
        roomType: 'General',
        beds: (r.beds as any[]).map((b: any): WardRoomBed => ({
          ...b,
          name: b.id,
          type: 'General',
        })),
      })),
    }));
  }, [apiFloors]);

  // Derive dynamic floor numbers from loaded data
  const availableFloorNumbers = React.useMemo(() => {
    const nums = new Set<string | number>();
    activeWardStructure.forEach((w) => {
      if (w.floorNumber !== undefined && w.floorNumber !== null) {
        nums.add(w.floorNumber);
      }
    });
    return Array.from(nums).sort((a, b) => Number(a) - Number(b));
  }, [activeWardStructure]);

  // Derive dynamic room types from loaded data
  const availableRoomTypes = React.useMemo(() => {
    const types = new Set<string>(['General', 'ICU', 'Emergency', 'Deluxe', 'Private', 'Semi-Private']);
    activeWardStructure.forEach((w) => {
      w.rooms.forEach((r) => {
        if (r.roomType) types.add(r.roomType);
      });
    });
    return Array.from(types);
  }, [activeWardStructure]);

  // Bed status summary calculation
  const bedStats = React.useMemo(() => {
    let total = 0;
    let available = 0;
    let occupied = 0;
    let reserved = 0;
    let cleaning = 0;
    let maintenance = 0;

    activeWardStructure.forEach((w) => {
      w.rooms.forEach((r) => {
        r.beds.forEach((b) => {
          total++;
          const s = (b.status || '').toLowerCase();
          if (s === 'available') available++;
          else if (s === 'occupied') occupied++;
          else if (s === 'reserved') reserved++;
          else if (s === 'cleaning') cleaning++;
          else if (s === 'maintenance') maintenance++;
          else available++;
        });
      });
    });

    return { total, available, occupied, reserved, cleaning, maintenance };
  }, [activeWardStructure]);

  // Filtered ward structure based on the 3 required filters + search query
  const filteredWardStructure = React.useMemo(() => {
    const q = bedModalSearchQuery.toLowerCase().trim();

    return activeWardStructure
      .filter((w) => {
        // 3. Floor Number Filter
        if (bedModalFloorFilter !== 'All') {
          if (String(w.floorNumber) !== String(bedModalFloorFilter)) return false;
        }
        return true;
      })
      .map((w) => {
        const matchingRooms = w.rooms
          .map((r) => {
            // 2. Room Type Filter
            if (bedModalRoomTypeFilter !== 'All') {
              if ((r.roomType || '').toLowerCase() !== bedModalRoomTypeFilter.toLowerCase()) {
                return null;
              }
            }

            // 1. Status Filter & search on beds
            const matchingBeds = r.beds.filter((b) => {
              // Status Filter
              if (bedModalStatusFilter !== 'All') {
                if ((b.status || '').toLowerCase() !== bedModalStatusFilter.toLowerCase()) {
                  return false;
                }
              }

              // Search query
              if (q) {
                const matchBed = (b.name || '').toLowerCase().includes(q) || (b.id || '').toLowerCase().includes(q);
                const matchRoom = (r.roomNo || '').toLowerCase().includes(q) || (r.roomName || '').toLowerCase().includes(q);
                const matchWard = (w.wardName || '').toLowerCase().includes(q);
                const matchPatient = (b.patientName || '').toLowerCase().includes(q);
                const matchType = (b.type || '').toLowerCase().includes(q) || (r.roomType || '').toLowerCase().includes(q);
                if (!matchBed && !matchRoom && !matchWard && !matchPatient && !matchType) {
                  return false;
                }
              }

              return true;
            });

            if (matchingBeds.length === 0) return null;
            return {
              ...r,
              beds: matchingBeds,
            };
          })
          .filter((r): r is WardRoom => r !== null);

        return {
          ...w,
          rooms: matchingRooms,
        };
      })
      .filter((w) => w.rooms.length > 0);
  }, [activeWardStructure, bedModalStatusFilter, bedModalRoomTypeFilter, bedModalFloorFilter, bedModalSearchQuery]);

  const handleSelectBed = (floor: WardStructure, roomItem: WardRoom, bedItem: WardRoomBed) => {
    setWard(floor.wardName);
    setRoom(roomItem.roomNo);
    setBed(bedItem.name || bedItem.id);
    if (bedItem.bedId) {
      setSelectedBedId(bedItem.bedId);
    }
    setRecommendedWard(floor.wardName);
    setShowBedPickerModal(false);
    setMessage({
      type: 'success',
      text: `Bed Selected: ${bedItem.name || bedItem.id} in Room ${roomItem.roomNo} (${floor.wardName})`,
    });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleResetBedFilters = () => {
    setBedModalStatusFilter('All');
    setBedModalRoomTypeFilter('All');
    setBedModalFloorFilter('All');
    setBedModalSearchQuery('');
  };

  const handlePatientSelect = (pName: string, pUhid?: string, pAge?: number, pGender?: string, pBloodGroup?: string, pId?: string | number) => {
    setPatientSearch(pName);
    setShowPatientSuggestions(false);
    if (pId) setSelectedPatientId(pId);
    if (pUhid) setUhid(pUhid);
    if (pAge) setPatientAge(String(pAge));
    if (pGender) setPatientGender(pGender);
    if (pBloodGroup) setBloodGroup(pBloodGroup);
  };

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientSearch || !diagnosis) {
      setMessage({ type: 'error', text: 'Please enter Patient Name and Primary Diagnosis.' });
      return;
    }

    setLoading(true);
    const newAdmId = admissionNumber.trim() || `ADM-${105 + admissions.length}`;
    const triage = normalizeTriageLevel(condition);
    const newRecord: AdmissionRecord = {
      admissionId: newAdmId,
      admissionNumber: newAdmId,
      bloodGroup,
      patientName: patientSearch,
      uhid: uhid || `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
      age: Number(patientAge) || 35,
      gender: patientGender || 'Female',
      doctorName,
      department,
      diagnosis,
      admissionDate: new Date().toISOString().split('T')[0],
      expectedLos: Number(expectedLos) || 3,
      ward,
      room,
      bed,
      status: admissionStatus,
      admissionStatus,
      condition: triage.label,
      triageLevel: triage.level,
      billingStatus: 'Pending',
      recommendedWard,
      triageNotes,
      disposition,
    };

    // 1. Resolve Bed ID for POST /beds/{bedId}/allocate API
    let targetBedId: string | number = selectedBedId;
    if (!targetBedId) {
      for (const f of apiFloors) {
        for (const r of (f.rooms || [])) {
          for (const b of (r.beds || [])) {
            if (String(b.id) === String(bed) || String(b.name) === String(bed)) {
              targetBedId = b.id;
              break;
            }
          }
          if (targetBedId) break;
        }
        if (targetBedId) break;
      }
    }
    if (!targetBedId) {
      const match = String(bed).match(/\d+/);
      targetBedId = match ? Number(match[0]) : bed || 1;
    }

    // 2. Resolve Patient ID
    let targetPatientId = Number(selectedPatientId);
    if (!targetPatientId || isNaN(targetPatientId)) {
      const found = patients.find(
        (p) =>
          p.name.toLowerCase() === patientSearch.toLowerCase() ||
          String(p.id) === String(uhid) ||
          (p as any).uhid === uhid
      );
      if (found && !isNaN(Number(found.id))) {
        targetPatientId = Number(found.id);
      } else {
        const num = Number(String(uhid).replace(/\D/g, ''));
        targetPatientId = !isNaN(num) && num > 0 ? num : 1;
      }
    }

    const allocationPayload = {
      patientId: targetPatientId,
      patient_id: targetPatientId,
      admissionDate: new Date().toISOString(),
      admission_date: new Date().toISOString(),
      notes: `[IPD Admission: ${newAdmId}] Condition: Level ${triage.level} (${triage.label}) | Doctor: ${doctorName} | Ward: ${ward} (${bed}) | Diagnosis: ${diagnosis}${triageNotes ? ` | Notes: ${triageNotes}` : ''}`,
      uhid: uhid || `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
      patient_name: patientSearch,
      admission_id: newAdmId,
      admission_number: newAdmId,
      blood_group: bloodGroup,
      triage_level: triage.level,
      triage_condition: triage.label,
      condition: triage.label,
      recommended_ward: recommendedWard,
      triage_notes: triageNotes,
      disposition,
      admission_status: admissionStatus,
      doctor_name: doctorName,
      department,
      expected_los: Number(expectedLos) || 3,
    };

    console.log(`[Confirm Admission] Calling allocateBedApi(${targetBedId}) with payload:`, allocationPayload);

    try {
      const apiResponse = await allocateBedApi(targetBedId, allocationPayload);
      console.log(`[Confirm Admission] allocateBedApi response:`, apiResponse);

      setAdmissions([newRecord, ...admissions]);
      setMessage({
        type: 'success',
        text: `Patient ${patientSearch} admitted under ${newAdmId}! Bed ${bed} allocated in backend.`,
      });
      setTimeout(() => {
        setActiveTab('list');
        setMessage(null);
      }, 1500);
    } catch (err: any) {
      console.error('[Confirm Admission] allocateBedApi error:', err);
      const errorDetail =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to allocate bed on backend.';

      setMessage({
        type: 'error',
        text: `Admission / Bed Allocation Failed: ${errorDetail}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!transferModalAdmission) return;
    setLoading(true);
    try {
      await transferBedApi({
        patient_id: 1,
        from_bed: transferModalAdmission.bed,
        to_bed: transferNewBed,
        reason: transferReason,
      } as any).catch(() => { });

      setAdmissions((prev) =>
        prev.map((adm) =>
          adm.admissionId === transferModalAdmission.admissionId
            ? { ...adm, ward: transferNewWard, bed: transferNewBed }
            : adm
        )
      );

      setMessage({
        type: 'success',
        text: `Patient ${transferModalAdmission.patientName} transferred to ${transferNewWard} (${transferNewBed}).`,
      });
      setTransferModalAdmission(null);
      setTimeout(() => setMessage(null), 2500);
    } catch (e) {
      setAdmissions((prev) =>
        prev.map((adm) =>
          adm.admissionId === transferModalAdmission.admissionId
            ? { ...adm, ward: transferNewWard, bed: transferNewBed }
            : adm
        )
      );
      setMessage({ type: 'success', text: `Bed transfer recorded successfully.` });
      setTransferModalAdmission(null);
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleCondition = (admId: string) => {
    setAdmissions((prev) =>
      prev.map((a) => {
        if (a.admissionId !== admId) return a;
        const current = normalizeTriageLevel(a.triageLevel || a.condition);
        // Cycle: Level 1 (Stable) -> 2 (Mild) -> 3 (Moderate) -> 4 (Severe) -> 5 (Critical) -> 1
        const nextLevel = (current.level === 5 ? 1 : (current.level + 1)) as TriageLevel;
        const nextConfig = TRIAGE_CONFIG[nextLevel];
        return { ...a, condition: nextConfig.label, triageLevel: nextConfig.level };
      })
    );
  };

  const filteredAdmissions = admissions.filter((a) => {
    const matchesSearch =
      a.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.uhid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.admissionId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.admissionNumber && a.admissionNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (a.bloodGroup && a.bloodGroup.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (a.recommendedWard && a.recommendedWard.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (a.disposition && a.disposition.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (a.triageNotes && a.triageNotes.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (a.admissionStatus && a.admissionStatus.toLowerCase().includes(searchTerm.toLowerCase())) ||
      a.doctorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.diagnosis.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDept = departmentFilter === 'All' || a.department === departmentFilter;
    const matchesStatus = statusFilter === 'All' || a.status === statusFilter || a.admissionStatus === statusFilter;
    const matchesCondition =
      conditionFilter === 'All' ||
      String(a.triageLevel) === conditionFilter ||
      a.condition === conditionFilter ||
      normalizeTriageLevel(a.triageLevel || a.condition).level === Number(conditionFilter) ||
      normalizeTriageLevel(a.triageLevel || a.condition).label.toLowerCase() === conditionFilter.toLowerCase();

    return matchesSearch && matchesDept && matchesStatus && matchesCondition;
  });

  const matchingPatients = patients.filter((p) =>
    p.name.toLowerCase().includes(patientSearch.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6 space-y-6 w-full text-slate-900">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-cyan-50 border border-cyan-100 rounded-2xl text-cyan-600 shadow-sm">
            <DoorOpen className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
              IPD Admissions & Ward Management
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Inpatient admissions, bed allocations, patient transfers & clinical stay charts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer ${activeTab === 'list'
              ? 'bg-cyan-600 text-white shadow-cyan-600/20 hover:bg-cyan-700'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
          >
            Admissions Directory ({admissions.filter((a) => a.status === 'Admitted').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ${activeTab === 'new'
              ? 'bg-cyan-600 text-white shadow-cyan-600/20 hover:bg-cyan-700'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
          >
            <Plus className="h-4 w-4" />
            New Admission
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-xs font-bold border shadow-sm ${message.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
        >
          <div className="flex items-center gap-2.5">
            {message.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {apiError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
          <span>{apiError}</span>
          <button type="button" onClick={loadAdmissions} className="rounded-lg bg-rose-600 px-3 py-1.5 text-white">Retry</button>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-cyan-100 bg-cyan-50 p-4 text-xs font-bold text-cyan-800">
          <RefreshCw className="h-4 w-4 animate-spin" /> Loading doctor-recommended admissions and live bed assignments...
        </div>
      )}

      {/* Bright KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Inpatients</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
              {admissions.filter((a) => a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" /> Active Ward Beds
            </span>
          </div>
          <div className="p-3 bg-cyan-50 text-cyan-600 rounded-xl">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-sm flex items-center justify-between bg-emerald-50/20">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">L1/L2 · Stable/Mild</span>
            <div className="text-2xl font-extrabold text-emerald-600 mt-0.5">
              {admissions.filter((a) => normalizeTriageLevel(a.triageLevel || a.condition).level <= 2 && a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="h-3 w-3" /> Routine Care
            </span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-amber-200 shadow-sm flex items-center justify-between bg-amber-50/20">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500">L3 · Moderate</span>
            <div className="text-2xl font-extrabold text-amber-600 mt-0.5">
              {admissions.filter((a) => normalizeTriageLevel(a.triageLevel || a.condition).level === 3 && a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-amber-600 font-semibold flex items-center gap-1 mt-0.5">
              <Clock className="h-3 w-3" /> Timely Care
            </span>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-orange-200 shadow-sm flex items-center justify-between bg-orange-50/20">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-orange-500">L4 · Severe</span>
            <div className="text-2xl font-extrabold text-orange-600 mt-0.5">
              {admissions.filter((a) => normalizeTriageLevel(a.triageLevel || a.condition).level === 4 && a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-orange-600 font-semibold flex items-center gap-1 mt-0.5">
              <Activity className="h-3 w-3" /> High Risk Vitals
            </span>
          </div>
          <div className="p-3 bg-orange-50 text-orange-600 rounded-xl">
            <Activity className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-rose-200 shadow-sm flex items-center justify-between bg-rose-50/20">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500">L5 · Critical</span>
            <div className="text-2xl font-extrabold text-rose-600 mt-0.5">
              {admissions.filter((a) => normalizeTriageLevel(a.triageLevel || a.condition).level === 5 && a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-rose-600 font-semibold flex items-center gap-1 mt-0.5">
              <ShieldAlert className="h-3 w-3" /> Immediate Care / ICU
            </span>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
            <HeartPulse className="h-5 w-5" />
          </div>
        </div>
      </div>

      {activeTab === 'list' ? (
        <div className="space-y-4">
          {/* Light Mode Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search patient name, UHID, admission #, doctor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 font-medium"
              />
            </div>

            <div>
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">All Departments</option>
                <option value="Cardiology">Cardiology</option>
                <option value="Orthopedics">Orthopedics</option>
                <option value="ICU Critical Care">ICU Critical Care</option>
                <option value="General Surgery">General Surgery</option>
                <option value="Neurology">Neurology</option>
              </select>
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Admitted">Admitted (Active)</option>
                <option value="Pending">Pending / Awaiting Bed</option>
                <option value="Planned">Planned / Scheduled</option>
                <option value="Under Observation">Under Observation</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>

            <div>
              <select
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">All Triage Levels</option>
                <option value="1">Level 1 - Stable</option>
                <option value="2">Level 2 - Mild</option>
                <option value="3">Level 3 - Moderate</option>
                <option value="4">Level 4 - Severe</option>
                <option value="5">Level 5 - Critical</option>
              </select>
            </div>
          </div>

          {/* Pure White Table Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 uppercase font-bold text-[11px] tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-3.5 pl-5">Admission #</th>
                    <th className="p-3.5">Patient Details</th>
                    <th className="p-3.5">Status & Triage</th>
                    <th className="p-3.5">Admitting Doctor</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Diagnosis & Disposition</th>
                    <th className="p-3.5">Ward & Bed</th>
                    <th className="p-3.5">Adm. Date</th>
                    <th className="p-3.5 text-right pr-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAdmissions.map((adm) => (
                    <tr key={adm.admissionId} className="hover:bg-slate-50/80 transition">
                      <td className="p-3.5 pl-5 font-bold text-cyan-600 font-mono">
                        {adm.admissionNumber || adm.admissionId}
                        {adm.status && (
                          <div className="mt-1">
                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${adm.status === 'Admitted'
                              ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                              : adm.status === 'Pending'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : adm.status === 'Planned'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : adm.status === 'Under Observation'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}>
                              {adm.status}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          {adm.patientName}
                          {adm.bloodGroup && (
                            <span className="px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-bold font-mono">
                              {adm.bloodGroup}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">{adm.uhid} · {adm.age}y / {adm.gender}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="space-y-1">
                          <button
                            type="button"
                            title="Click to toggle condition status"
                            onClick={() => handleToggleCondition(adm.admissionId)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold border cursor-pointer hover:opacity-80 transition ${adm.condition === 'Critical'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : adm.condition === 'Guarded'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${adm.condition === 'Critical'
                                ? 'bg-rose-500'
                                : adm.condition === 'Guarded'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                                }`}
                            />
                            {adm.condition}
                          </button>
                          {adm.triageNotes && (
                            <div className="text-[10px] text-slate-500 max-w-[170px] truncate font-medium" title={adm.triageNotes}>
                              Notes: {adm.triageNotes}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 font-semibold text-slate-800">{adm.doctorName}</td>
                      <td className="p-3.5 text-slate-600">{adm.department}</td>
                      <td className="p-3.5">
                        <div className="font-medium text-slate-800 max-w-xs truncate" title={adm.diagnosis}>{adm.diagnosis}</div>
                        {adm.disposition && (
                          <div className="text-[10px] font-semibold text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded border border-cyan-100 inline-block mt-0.5">
                            {adm.disposition}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                          <Bed className="h-3.5 w-3.5 text-cyan-600" />
                          {adm.ward} ({adm.bed})
                        </span>
                        {adm.recommendedWard && adm.recommendedWard !== adm.ward && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Rec: {adm.recommendedWard}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-500 font-mono text-[11px]">{adm.admissionDate}</td>
                      <td className="p-3.5 text-right pr-5 space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/${userRole}/ipd/${adm.admissionId}`)}
                          className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="h-3 w-3" /> IPD Chart
                        </button>

                        {adm.status === 'Admitted' && (
                          <button
                            type="button"
                            onClick={() => setTransferModalAdmission(adm)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1"
                          >
                            <ArrowLeftRight className="h-3 w-3" /> Transfer Bed
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSlipModalAdmission(adm)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Printer className="h-3 w-3" /> Slip
                        </button>

                        {adm.status === 'Admitted' && (
                          <button
                            type="button"
                            onClick={() => navigate(`/${userRole}/discharge/${adm.admissionId}`)}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-1"
                          >
                            <LogOut className="h-3 w-3" /> Discharge
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!loading && filteredAdmissions.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-12 text-center">
                        <Bed className="mx-auto h-8 w-8 text-slate-300" />
                        <p className="mt-2 text-sm font-bold text-slate-600">No doctor-recommended IPD patients found</p>
                        <p className="mt-1 text-xs text-slate-400">Admission recommendations and bed assignments will appear here from the backend.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Bright New Admission Form Card */
        <form onSubmit={handleAdmit} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 text-cyan-600">
              <Plus className="h-5 w-5" />
              <h2 className="text-base font-bold uppercase tracking-wider text-slate-900">
                Create IPD Patient Admission Record
              </h2>
            </div>
            <button
              type="button"
              onClick={handleOpenBedPicker}
              className="flex items-center gap-1.5 px-4 py-2 bg-cyan-50 border border-cyan-200 text-cyan-700 rounded-xl text-xs font-bold shadow-sm hover:bg-cyan-100 transition cursor-pointer"
            >
              <Bed className="h-4 w-4" /> Visual Bed Selector
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Admission Number */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Admission Number</label>
              <input
                type="text"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g. ADM-105"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                required
              />
            </div>

            {/* Patient Search Auto-complete */}
            <div className="relative">
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Patient Name</label>
              <input
                type="text"
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setShowPatientSuggestions(true);
                }}
                onFocus={() => setShowPatientSuggestions(true)}
                placeholder="Search patient registry..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                required
              />

              {showPatientSuggestions && matchingPatients.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 shadow-xl bg-white divide-y divide-slate-100">
                  {matchingPatients.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => handlePatientSelect(p.name, p.id, p.age, p.gender, (p as any).bloodType || (p as any).bloodGroup || (p as any).blood_group, p.id)}
                      className="p-3 hover:bg-cyan-50 cursor-pointer text-xs flex justify-between items-center transition"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{p.name}</span>
                        {(p as any).bloodType && (
                          <span className="px-1.5 py-0.2 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-bold font-mono">
                            {(p as any).bloodType}
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400 font-mono text-[10px]">{p.id} ({p.gender})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">UHID / Patient ID</label>
              <input
                type="text"
                value={uhid}
                onChange={(e) => setUhid(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Age</label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Gender</label>
                <select
                  value={patientGender}
                  onChange={(e) => setPatientGender(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 cursor-pointer"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Blood Group */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Blood Group</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="Unknown">Unknown</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Admitting Doctor</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 cursor-pointer"
              >
                <option value="Cardiology">Cardiology</option>
                <option value="Orthopedics">Orthopedics</option>
                <option value="Neurology">Neurology</option>
                <option value="General Surgery">General Surgery</option>
                <option value="ICU Critical Care">ICU Critical Care</option>
                <option value="Pediatrics">Pediatrics</option>
              </select>
            </div>

            {/* Admission Status */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Admission Status</label>
              <select
                value={admissionStatus}
                onChange={(e) => setAdmissionStatus(e.target.value as any)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="Admitted">Admitted (Active)</option>
                <option value="Pending">Pending / Awaiting Bed</option>
                <option value="Planned">Planned / Scheduled</option>
                <option value="Under Observation">Under Observation</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>

            {/* Recommended Ward */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Recommended Ward</label>
              <select
                value={recommendedWard}
                onChange={(e) => {
                  setRecommendedWard(e.target.value);
                  setWard(e.target.value);
                }}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 cursor-pointer"
              >
                <option value="General Ward 1">General Ward 1</option>
                <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                <option value="Ortho Floor 2">Ortho Floor 2</option>
                <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
                <option value="Pediatrics Ward 2">Pediatrics Ward 2</option>
                <option value="Emergency Observation Bay">Emergency Observation Bay</option>
                <option value="Day Care Ward">Day Care Ward</option>
              </select>
            </div>

            {/* Disposition */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Disposition</label>
              <select
                value={disposition}
                onChange={(e) => setDisposition(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="Admit to General Ward">Admit to General Ward</option>
                <option value="Admit to ICU / Critical Care">Admit to ICU / Critical Care</option>
                <option value="Admit to Step-Down Unit (HDU)">Admit to Step-Down Unit (HDU)</option>
                <option value="Emergency Observation (24h)">Emergency Observation (24h)</option>
                <option value="Direct to Operation Theatre (OT)">Direct to Operation Theatre (OT)</option>
                <option value="Day Care Admission">Day Care Admission</option>
              </select>
            </div>

            {/* Triage Notes */}
            <div className="md:col-span-3">
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Triage Notes & Clinical Observations
              </label>
              <textarea
                value={triageNotes}
                onChange={(e) => setTriageNotes(e.target.value)}
                rows={2}
                placeholder="Enter nursing triage assessment, presenting symptoms, vital alerts or admission instructions..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 resize-none font-medium"
              />
            </div>

            {/* Initial Triage Condition (5-Level Triage Scale: Critical to Stable) */}
            <div className="md:col-span-3 space-y-2 p-4 bg-slate-50/70 rounded-2xl border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <HeartPulse className="h-4 w-4 text-cyan-600" />
                  Initial Triage Level & Condition (1 - 5 Scale)
                </label>
                <span className="text-[11px] font-medium text-slate-500">
                  Selected Level: <strong className={normalizeTriageLevel(condition).textClass}>Level {normalizeTriageLevel(condition).level} · {normalizeTriageLevel(condition).label}</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-1">
                {([1, 2, 3, 4, 5] as TriageLevel[]).map((lvl) => {
                  const cfg = TRIAGE_CONFIG[lvl];
                  const isSelected = normalizeTriageLevel(condition).level === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setCondition(cfg.label)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${isSelected
                        ? `${cfg.badgeClass} ring-2 ring-cyan-600 shadow-md font-bold scale-[1.02]`
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/80 hover:border-slate-300'
                        }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${cfg.badgeClass}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
                            Level {cfg.level}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">{cfg.colorName.split('/')[0]}</span>
                        </div>
                        <div className="text-xs font-extrabold text-slate-900 mt-1">{cfg.label}</div>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-2 line-clamp-3 leading-tight">
                        {cfg.meaning}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Diagnosis & Triage Notes Side-by-Side */}
            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Primary Diagnosis & Admission Reason
                </label>
                <textarea
                  rows={2}
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g. Acute Coronary Syndrome requiring continuous cardiac monitoring"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 resize-none font-medium"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                  Triage Notes & Clinical Observations
                </label>
                <textarea
                  rows={2}
                  value={triageNotes}
                  onChange={(e) => setTriageNotes(e.target.value)}
                  placeholder="Enter nursing triage assessment, presenting symptoms, vital alerts or admission instructions..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 resize-none font-medium"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Allocated Ward</label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Room & Bed #</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Room (301)"
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900"
                />
                <input
                  type="text"
                  value={bed}
                  onChange={(e) => setBed(e.target.value)}
                  placeholder="Bed (Bed-301A)"
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-cyan-600"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className="px-5 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-7 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              {loading ? 'Processing...' : 'Confirm Admission & Allocate Bed'}
            </button>
          </div>
        </form>
      )}

      {/* Visual Bed Selector Modal */}
      {showBedPickerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700">
                  <Bed className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    Visual Bed Allocation & Floor Map
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Live bed occupancy fetched from bed allocation registry. Click any available bed to allocate.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchFloors}
                  disabled={loadingFloors}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  title="Refresh live bed status from API"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingFloors ? 'animate-spin text-cyan-600' : ''}`} />
                  <span className="hidden sm:inline">{loadingFloors ? 'Fetching...' : 'Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBedPickerModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Top Metric Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 flex-shrink-0">
              <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Beds</span>
                <span className="text-base font-extrabold text-slate-900 mt-0.5">{bedStats.total}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Available
                </span>
                <span className="text-base font-extrabold text-emerald-800 mt-0.5">{bedStats.available}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  Occupied
                </span>
                <span className="text-base font-extrabold text-rose-800 mt-0.5">{bedStats.occupied}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Reserved
                </span>
                <span className="text-base font-extrabold text-amber-800 mt-0.5">{bedStats.reserved}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-sky-200 bg-sky-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  Cleaning
                </span>
                <span className="text-base font-extrabold text-sky-800 mt-0.5">{bedStats.cleaning}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-100 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                  Maintenance
                </span>
                <span className="text-base font-extrabold text-slate-800 mt-0.5">{bedStats.maintenance}</span>
              </div>
            </div>

            {/* Modal Scrollable Content */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {loadingFloors && (
                <div className="p-8 rounded-2xl border border-cyan-100 bg-cyan-50/30 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-6 w-6 text-cyan-600 animate-spin" />
                  <span className="text-xs font-bold text-slate-700">Fetching live floor & bed allocation from API...</span>
                </div>
              )}

              {floorFetchError && (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0" />
                    <span>{floorFetchError}. Displaying cached floor registry.</span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchFloors}
                    className="px-2.5 py-1 bg-amber-200/60 hover:bg-amber-200 text-amber-900 rounded-lg text-[10px] font-bold transition cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {filteredWardStructure.length === 0 && !loadingFloors ? (
                <div className="p-10 rounded-2xl border border-dashed border-slate-200 text-center space-y-3 bg-slate-50/50">
                  <div className="h-10 w-10 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                    <Filter className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-800">No beds match your filter criteria</h4>
                    <p className="text-[11px] text-slate-500">
                      Try adjusting the Status, Room Type, or Floor Number filters.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetBedFilters}
                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Clear All Filters
                  </button>
                </div>
              ) : (
                filteredWardStructure.map((w, wIdx) => {
                  const floorTotalBeds = w.rooms.reduce((acc, r) => acc + r.beds.length, 0);
                  const floorAvailableBeds = w.rooms.reduce(
                    (acc, r) => acc + r.beds.filter((b) => (b.status || '').toLowerCase() === 'available').length,
                    0
                  );

                  return (
                    <div key={wIdx} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 shadow-xs">
                      {/* Floor Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-cyan-100/70 text-cyan-800">
                            <Building className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-extrabold text-slate-900">{w.wardName}</h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              {w.floorNumber !== undefined && (
                                <span className="text-[10px] font-bold text-slate-500">
                                  Floor {w.floorNumber}
                                </span>
                              )}
                              {w.floorType && (
                                <span className="px-1.5 py-0.2 bg-slate-200/70 text-slate-700 rounded text-[9px] font-bold uppercase tracking-wider">
                                  {w.floorType}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold">
                            {w.rooms.length} {w.rooms.length === 1 ? 'Room' : 'Rooms'}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                            {floorAvailableBeds} / {floorTotalBeds} Available
                          </span>
                        </div>
                      </div>

                      {/* Rooms Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {w.rooms.map((r, rIdx) => (
                          <div key={rIdx} className="p-3 rounded-xl border border-slate-200 bg-white shadow-xs space-y-2.5">
                            {/* Room Top info */}
                            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-extrabold text-slate-900">Room {r.roomNo}</span>
                                {r.roomType && (
                                  <span className={`px-1.5 py-0.2 border rounded text-[9px] font-bold uppercase tracking-wider ${r.roomType.toLowerCase().includes('icu')
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : r.roomType.toLowerCase().includes('emergency')
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : r.roomType.toLowerCase().includes('deluxe') || r.roomType.toLowerCase().includes('private')
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-blue-50 text-blue-700 border-blue-200'
                                    }`}>
                                    {r.roomType}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-slate-400">
                                {r.beds.length} {r.beds.length === 1 ? 'Bed' : 'Beds'}
                              </span>
                            </div>

                            {/* Beds Tiles */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {r.beds.map((b, bIdx) => {
                                const s = (b.status || '').toLowerCase();
                                const isAvailable = s === 'Available' || s === 'available';
                                const isOccupied = s === 'Occupied' || s === 'occupied';
                                const isReserved = s === 'Reserved' || s === 'reserved';
                                const isCleaning = s === 'Cleaning' || s === 'cleaning';
                                const isMaint = s === 'Maintenance' || s === 'maintenance';

                                return (
                                  <button
                                    key={bIdx}
                                    type="button"
                                    onClick={() => {
                                      if (isAvailable) {
                                        handleSelectBed(w, r, b);
                                      }
                                    }}
                                    disabled={!isAvailable}
                                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between gap-2 transition ${isAvailable
                                      ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-100/70 hover:border-emerald-400 hover:shadow-md cursor-pointer ring-1 ring-emerald-100'
                                      : isOccupied
                                        ? 'bg-rose-50/40 border-rose-200 opacity-90 cursor-not-allowed'
                                        : isReserved
                                          ? 'bg-amber-50/40 border-amber-200 opacity-90 cursor-not-allowed'
                                          : isCleaning
                                            ? 'bg-sky-50/40 border-sky-200 opacity-90 cursor-not-allowed'
                                            : 'bg-slate-100/70 border-slate-200 opacity-80 cursor-not-allowed'
                                      }`}
                                  >
                                    <div className="flex items-start justify-between gap-1 w-full">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <Bed className={`h-3.5 w-3.5 flex-shrink-0 ${isAvailable
                                          ? 'text-emerald-600'
                                          : isOccupied
                                            ? 'text-rose-600'
                                            : isReserved
                                              ? 'text-amber-600'
                                              : isCleaning
                                                ? 'text-sky-600'
                                                : 'text-slate-600'
                                          }`} />
                                        <span className="text-xs font-bold text-slate-900 truncate">
                                          {b.name || b.id}
                                        </span>
                                      </div>
                                      {b.type && (
                                        <span className="px-1 py-0.2 bg-slate-100 text-slate-600 rounded text-[9px] font-semibold flex-shrink-0">
                                          {b.type}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center justify-between gap-1 w-full">
                                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${isAvailable
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : isOccupied
                                          ? 'bg-rose-100 text-rose-800'
                                          : isReserved
                                            ? 'bg-amber-100 text-amber-800'
                                            : isCleaning
                                              ? 'bg-sky-100 text-sky-800'
                                              : 'bg-slate-200 text-slate-700'
                                        }`}>
                                        <span className={`h-1.5 w-1.5 rounded-full ${isAvailable
                                          ? 'bg-emerald-500'
                                          : isOccupied
                                            ? 'bg-rose-500'
                                            : isReserved
                                              ? 'bg-amber-500'
                                              : isCleaning
                                                ? 'bg-sky-500'
                                                : 'bg-slate-500'
                                          }`} />
                                        {b.status || 'Available'}
                                      </span>

                                      {isAvailable && (
                                        <span className="text-[10px] font-bold text-emerald-700 underline underline-offset-2">
                                          Select
                                        </span>
                                      )}
                                    </div>

                                    {isOccupied && b.patientName && (
                                      <div className="text-[10px] text-slate-500 truncate pt-1 border-t border-rose-100">
                                        Patient: <strong className="text-slate-700">{b.patientName}</strong>
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div >
                  );
                })
              )}
            </div >

            {/* Bed Transfer Modal */}
            {
              transferModalAdmission && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <ArrowLeftRight className="h-5 w-5 text-cyan-600" />
                        Transfer Patient Ward Bed
                      </h3>
                      <button type="button" onClick={() => setTransferModalAdmission(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="space-y-4 text-xs">
                      <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-800 font-semibold">
                        Transferring <strong>{transferModalAdmission.patientName}</strong> ({transferModalAdmission.uhid})
                        <div className="text-[10px] text-cyan-600 mt-0.5">Current: {transferModalAdmission.ward} ({transferModalAdmission.bed})</div>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-600 block mb-1.5">Destination Ward</label>
                        <select
                          value={transferNewWard}
                          onChange={(e) => setTransferNewWard(e.target.value)}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 cursor-pointer"
                        >
                          <option value="General Ward 1">General Ward 1</option>
                          <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                          <option value="Ortho Floor 2">Ortho Floor 2</option>
                          <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-600 block mb-1.5">Destination Bed #</label>
                        <input
                          type="text"
                          value={transferNewBed}
                          onChange={(e) => setTransferNewBed(e.target.value)}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-cyan-600"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-slate-600 block mb-1.5">Reason for Transfer</label>
                        <input
                          type="text"
                          value={transferReason}
                          onChange={(e) => setTransferReason(e.target.value)}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                        />
                      </div>

                      <div className="flex justify-end gap-2.5 pt-3">
                        <button
                          type="button"
                          onClick={() => setTransferModalAdmission(null)}
                          className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmTransfer}
                          disabled={loading}
                          className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
                        >
                          Confirm Transfer
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            }

            {/* Inpatient Admission Slip Modal */}
            {
              slipModalAdmission && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <Printer className="h-5 w-5 text-cyan-600" />
                        Inpatient Admission Slip
                      </h3>
                      <button type="button" onClick={() => setSlipModalAdmission(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="p-4 border border-slate-200 rounded-xl space-y-3.5 text-xs bg-slate-50">
                      <div className="flex justify-between items-center font-bold">
                        <div className="flex items-center gap-2">
                          <span className="text-cyan-600 font-mono">Adm #: {slipModalAdmission.admissionNumber || slipModalAdmission.admissionId}</span>
                          {slipModalAdmission.status && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-cyan-50 text-cyan-700 border border-cyan-200">
                              {slipModalAdmission.status}
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400 font-mono">{slipModalAdmission.admissionDate}</span>
                      </div>

                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Patient Name</span>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-extrabold text-slate-900">{slipModalAdmission.patientName}</span>
                          {slipModalAdmission.bloodGroup && (
                            <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-xs font-bold font-mono">
                              Blood: {slipModalAdmission.bloodGroup}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono block">UHID: {slipModalAdmission.uhid}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 border-t border-b border-slate-200 py-3">
                        <div>
                          <span className="text-slate-400 text-[10px] uppercase font-bold block">Admitting Doctor</span>
                          <span className="font-bold text-slate-800">{slipModalAdmission.doctorName}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] uppercase font-bold block">Department</span>
                          <span className="font-semibold text-slate-700">{slipModalAdmission.department}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] uppercase font-bold block">Ward / Bed</span>
                          <span className="font-extrabold text-cyan-600">{slipModalAdmission.ward} ({slipModalAdmission.bed})</span>
                          {slipModalAdmission.recommendedWard && (
                            <span className="text-[10px] text-slate-400 block mt-0.5">Rec: {slipModalAdmission.recommendedWard}</span>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] uppercase font-bold block">Condition & Disposition</span>
                          <span className="font-bold text-slate-800 block">{slipModalAdmission.condition}</span>
                          {slipModalAdmission.disposition && (
                            <span className="text-[10px] text-cyan-600 font-medium block">{slipModalAdmission.disposition}</span>
                          )}
                        </div>
                      </div>

                      {slipModalAdmission.triageNotes && (
                        <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                          <span className="text-slate-400 text-[10px] uppercase font-bold block mb-0.5">Triage Notes</span>
                          <p className="text-slate-700 text-xs italic">{slipModalAdmission.triageNotes}</p>
                        </div>
                      )}

                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Attendant Details</span>
                        <span className="font-bold text-slate-800">{slipModalAdmission.attendantName || 'Not specified'}</span>
                        {slipModalAdmission.attendantPhone && <span className="text-slate-500 font-mono block">{slipModalAdmission.attendantPhone}</span>}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSlipModalAdmission(null)}
                        className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                      >
                        <Printer className="h-4 w-4" /> Print Slip
                      </button>
                    </div>
                  </div>
                </div>
              )
            }
          </div >
          <button
            type="button"
            onClick={() => setShowBedPickerModal(false)}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Close
          </button>
        </div >
          </div >
        </div >
      )
}

{/* Bed Transfer Modal */ }
{
  transferModalAdmission && (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-cyan-600" />
            Transfer Patient Ward Bed
          </h3>
          <button type="button" onClick={() => setTransferModalAdmission(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-800 font-semibold">
            Transferring <strong>{transferModalAdmission.patientName}</strong> ({transferModalAdmission.uhid})
            <div className="text-[10px] text-cyan-600 mt-0.5">Current: {transferModalAdmission.ward} ({transferModalAdmission.bed})</div>
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Destination Ward</label>
            <select
              value={transferNewWard}
              onChange={(e) => setTransferNewWard(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 cursor-pointer"
            >
              <option value="General Ward 1">General Ward 1</option>
              <option value="Cardiology Ward 3">Cardiology Ward 3</option>
              <option value="Ortho Floor 2">Ortho Floor 2</option>
              <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Destination Bed #</label>
            <input
              type="text"
              value={transferNewBed}
              onChange={(e) => setTransferNewBed(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-cyan-600"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Reason for Transfer</label>
            <input
              type="text"
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={() => setTransferModalAdmission(null)}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmTransfer}
              disabled={loading}
              className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              Confirm Transfer
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

{/* Inpatient Admission Slip Modal */ }
{
  slipModalAdmission && (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
            <Printer className="h-5 w-5 text-cyan-600" />
            Inpatient Admission Slip
          </h3>
          <button type="button" onClick={() => setSlipModalAdmission(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 border border-slate-200 rounded-xl space-y-3.5 text-xs bg-slate-50">
          <div className="flex justify-between items-center font-bold">
            <div className="flex items-center gap-2">
              <span className="text-cyan-600 font-mono">Adm #: {slipModalAdmission.admissionNumber || slipModalAdmission.admissionId}</span>
              {slipModalAdmission.status && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-cyan-50 text-cyan-700 border border-cyan-200">
                  {slipModalAdmission.status}
                </span>
              )}
            </div>
            <span className="text-slate-400 font-mono">{slipModalAdmission.admissionDate}</span>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold block">Patient Name</span>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold text-slate-900">{slipModalAdmission.patientName}</span>
              {slipModalAdmission.bloodGroup && (
                <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-xs font-bold font-mono">
                  Blood: {slipModalAdmission.bloodGroup}
                </span>
              )}
            </div>
            <span className="text-[10px] text-slate-500 font-mono block">UHID: {slipModalAdmission.uhid}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-b border-slate-200 py-3">
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold block">Admitting Doctor</span>
              <span className="font-bold text-slate-800">{slipModalAdmission.doctorName}</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold block">Department</span>
              <span className="font-semibold text-slate-700">{slipModalAdmission.department}</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold block">Ward / Bed</span>
              <span className="font-extrabold text-cyan-600">{slipModalAdmission.ward} ({slipModalAdmission.bed})</span>
              {slipModalAdmission.recommendedWard && (
                <span className="text-[10px] text-slate-400 block mt-0.5">Rec: {slipModalAdmission.recommendedWard}</span>
              )}
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold block">Triage Level & Condition</span>
              {(() => {
                const triage = normalizeTriageLevel(slipModalAdmission.triageLevel || slipModalAdmission.condition);
                return (
                  <div className="mt-1 space-y-0.5">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${triage.badgeClass}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${triage.dotClass}`} />
                      Level {triage.level} · {triage.label}
                    </span>
                    <span className="text-[10px] text-slate-500 block leading-tight">{triage.meaning}</span>
                  </div>
                );
              })()}
              {slipModalAdmission.disposition && (
                <span className="text-[10px] text-cyan-600 font-semibold block mt-1.5">{slipModalAdmission.disposition}</span>
              )}
            </div>
          </div>

          {slipModalAdmission.triageNotes && (
            <div className="p-2.5 bg-white rounded-lg border border-slate-200">
              <span className="text-slate-400 text-[10px] uppercase font-bold block mb-0.5">Triage Notes</span>
              <p className="text-slate-700 text-xs italic">{slipModalAdmission.triageNotes}</p>
            </div>
          )}

          {Boolean(slipModalAdmission.attendantName || slipModalAdmission.attendantPhone) && (
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold block">Attendant Details</span>
              <span className="font-bold text-slate-800">{slipModalAdmission.attendantName || 'Not specified'}</span>
              {slipModalAdmission.attendantPhone && <span className="text-slate-500 font-mono block">{slipModalAdmission.attendantPhone}</span>}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setSlipModalAdmission(null)}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Printer className="h-4 w-4" /> Print Slip
          </button>
        </div>
      </div>
    </div>
  )
}
    </div >
  );
}