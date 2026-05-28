import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bed, Layers, Home, Search, Filter, Download, Plus, Edit2, Trash2,
  ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, Wrench,
  Info, UserPlus, UserMinus, Move, X,
  TrendingUp, Activity, BadgeCheck, Clock
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend
} from 'recharts';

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
export type BedType = 'Standard' | 'ICU' | 'Ventilator' | 'Pediatric' | 'Emergency';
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
    type: roomType === 'ICU' ? 'ICU' : 'Standard',
    status: 'Available' as BedStatus
  }));

export interface ActivityLog {
  id: string;
  type: 'allocation' | 'release' | 'transfer' | 'crud';
  message: string;
  timestamp: string;
}

// --- DUMMY INITIAL STRUCTURE & DATA ---
const INITIAL_STRUCTURE: Floor[] = [
  {
    id: 'floor-1',
    number: 1,
    name: 'General Ward',
    type: 'General',
    description: 'Main medical & surgical general ward',
    rooms: [
      {
        id: 'room-101',
        number: '101',
        name: 'Room 101',
        type: 'General',
        capacity: 3,
        description: 'Standard multi-bed general room',
        beds: [
          { id: 'bed-A1', name: 'Bed A1', type: 'Standard', status: 'Available' },
          { 
            id: 'bed-A2', 
            name: 'Bed A2', 
            type: 'Standard', 
            status: 'Occupied', 
            patient: { id: 'PAT-1001', name: 'Rahul Sharma', age: 45, disease: 'Dengue', admissionDate: '2026-05-20', notes: 'Hydration therapy ongoing. Platelets monitoring.' },
            allocationTime: '10:30 AM',
            admissionDate: '2026-05-20'
          },
          { id: 'bed-A3', name: 'Bed A3', type: 'Standard', status: 'Cleaning' }
        ]
      },
      {
        id: 'room-102',
        number: '102',
        name: 'Room 102',
        type: 'General',
        capacity: 2,
        description: 'Standard double-bed general room',
        beds: [
          { id: 'bed-B1', name: 'Bed B1', type: 'Standard', status: 'Reserved' },
          { id: 'bed-B2', name: 'Bed B2', type: 'Standard', status: 'Available' }
        ]
      }
    ]
  },
  {
    id: 'floor-2',
    number: 2,
    name: 'ICU Department',
    type: 'ICU',
    description: 'Intensive care department with critical life support',
    rooms: [
      {
        id: 'room-201',
        number: '201',
        name: 'ICU Room 201',
        type: 'ICU',
        capacity: 3,
        description: 'High dependency ICU unit',
        beds: [
          { 
            id: 'bed-ICU-1', 
            name: 'ICU Bed 1', 
            type: 'ICU', 
            status: 'Occupied', 
            patient: { id: 'PAT-1002', name: 'Priya Patel', age: 32, disease: 'Pneumonia', admissionDate: '2026-05-22', notes: 'High flow oxygen mask support. Vitals stable.' },
            allocationTime: '08:15 AM',
            admissionDate: '2026-05-22'
          },
          { id: 'bed-ICU-2', name: 'ICU Bed 2', type: 'ICU', status: 'Maintenance' },
          { id: 'bed-ICU-3', name: 'ICU Bed 3', type: 'ICU', status: 'Available' }
        ]
      },
      {
        id: 'room-202',
        number: '202',
        name: 'ICU Room 202',
        type: 'ICU',
        capacity: 2,
        description: 'Cardiac intensive care ICU unit',
        beds: [
          { 
            id: 'bed-ICU-4', 
            name: 'ICU Bed 4', 
            type: 'ICU', 
            status: 'Occupied', 
            patient: { id: 'PAT-1003', name: 'Amit Verma', age: 60, disease: 'Cardiac Observation', admissionDate: '2026-05-24', notes: 'Continuous ECG and blood pressure observation.' },
            allocationTime: '02:00 PM',
            admissionDate: '2026-05-24'
          },
          { id: 'bed-ICU-5', name: 'ICU Bed 5', type: 'ICU', status: 'Available' }
        ]
      }
    ]
  },
  {
    id: 'floor-3',
    number: 3,
    name: 'Deluxe Rooms',
    type: 'Deluxe',
    description: 'Premium suite single-patient deluxe rooms',
    rooms: [
      {
        id: 'room-301',
        number: '301',
        name: 'Deluxe Room 301',
        type: 'Deluxe',
        capacity: 1,
        description: 'Executive deluxe private room',
        beds: [
          { id: 'bed-Deluxe-1', name: 'Deluxe Bed 1', type: 'Standard', status: 'Available' }
        ]
      },
      {
        id: 'room-302',
        number: '302',
        name: 'Deluxe Room 302',
        type: 'Deluxe',
        capacity: 1,
        description: 'Super deluxe suite private room',
        beds: [
          { 
            id: 'bed-Deluxe-2', 
            name: 'Deluxe Bed 2', 
            type: 'Standard', 
            status: 'Occupied', 
            patient: { id: 'PAT-1004', name: 'Sneha Joshi', age: 29, disease: 'Recovery', admissionDate: '2026-05-25', notes: 'Post-operative observation. Physical therapy starts tomorrow.' },
            allocationTime: '11:00 AM',
            admissionDate: '2026-05-25'
          }
        ]
      }
    ]
  }
];

const INITIAL_PATIENTS: PatientInfo[] = [
  { id: 'PAT-1001', name: 'Rahul Sharma', age: 45, disease: 'Dengue' },
  { id: 'PAT-1002', name: 'Priya Patel', age: 32, disease: 'Pneumonia' },
  { id: 'PAT-1003', name: 'Amit Verma', age: 60, disease: 'Cardiac Observation' },
  { id: 'PAT-1004', name: 'Sneha Joshi', age: 29, disease: 'Recovery' },
  { id: 'PAT-1005', name: 'Aarav Kulkarni', age: 35, disease: 'High Fever' },
  { id: 'PAT-1006', name: 'Meera Nair', age: 52, disease: 'Asthma' },
  { id: 'PAT-1007', name: 'Rohan Gupta', age: 48, disease: 'Fractured Leg' }
];

const INITIAL_LOGS: ActivityLog[] = [
  { id: 'log-1', type: 'allocation', message: 'Assigned Rahul Sharma to Bed A2 (Floor 1)', timestamp: '2026-05-20 10:30 AM' },
  { id: 'log-2', type: 'allocation', message: 'Assigned Priya Patel to ICU Bed 1 (Floor 2)', timestamp: '2026-05-22 08:15 AM' },
  { id: 'log-3', type: 'allocation', message: 'Assigned Amit Verma to ICU Bed 4 (Floor 2)', timestamp: '2026-05-24 02:00 PM' },
  { id: 'log-4', type: 'allocation', message: 'Assigned Sneha Joshi to Deluxe Bed 2 (Floor 3)', timestamp: '2026-05-25 11:00 AM' }
];

export function BedAllocationPage() {
  // --- STATE PERSISTENCE ---
  const [floors, setFloors] = useState<Floor[]>(() => {
    const saved = localStorage.getItem('nexacare_bed_structure');
    return saved ? JSON.parse(saved) : INITIAL_STRUCTURE;
  });

  const [patients, setPatients] = useState<PatientInfo[]>(() => {
    const saved = localStorage.getItem('nexacare_patients_waiting');
    return saved ? JSON.parse(saved) : INITIAL_PATIENTS;
  });

  const [logs, setLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('nexacare_bed_logs');
    return saved ? JSON.parse(saved) : INITIAL_LOGS;
  });

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('nexacare_bed_structure', JSON.stringify(floors));
  }, [floors]);

  useEffect(() => {
    localStorage.setItem('nexacare_patients_waiting', JSON.stringify(patients));
  }, [patients]);

  useEffect(() => {
    localStorage.setItem('nexacare_bed_logs', JSON.stringify(logs));
  }, [logs]);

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

  const addActivityLog = (type: ActivityLog['type'], message: string) => {
    const newLog: ActivityLog = {
      id: `log-${Date.now()}`,
      type,
      message,
      timestamp: new Date().toLocaleString('en-IN', {
        dateStyle: 'short',
        timeStyle: 'short'
      })
    };
    setLogs(prev => [newLog, ...prev]);
  };

  const toggleFloor = (id: string) => {
    setExpandedFloors(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // --- KPI CALCULATIONS ---
  const kpis = useMemo(() => {
    let totalFloors = floors.length;
    let totalRooms = 0;
    let totalBeds = 0;
    let occupied = 0;
    let available = 0;
    let reserved = 0;
    let cleaning = 0;
    let maintenance = 0;

    floors.forEach(f => {
      totalRooms += f.rooms.length;
      f.rooms.forEach(r => {
        totalBeds += r.beds.length;
        r.beds.forEach(b => {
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

    return { totalFloors, totalRooms, totalBeds, occupied, available, reserved, cleaning, maintenance };
  }, [floors]);

  // --- MODALS CONTROL STATE ---
  const [floorModal, setFloorModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId?: string } | null>(null);
  const [roomModal, setRoomModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId: string; roomId?: string } | null>(null);
  const [bedModal, setBedModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId: string; roomId: string; bedId?: string } | null>(null);
  const [allocationModal, setAllocationModal] = useState<{ open: boolean; floorId: string; roomId: string; bedId: string } | null>(null);
  const [transferModal, setTransferModal] = useState<{ open: boolean; sourceFloorId: string; sourceRoomId: string; sourceBedId: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'floor' | 'room' | 'bed'; floorId: string; roomId?: string; bedId?: string; title: string } | null>(null);
  const [releaseConfirm, setReleaseConfirm] = useState<{ floorId: string; roomId: string; bedId: string; patientName: string } | null>(null);

  // --- MODAL FIELDS STATE ---
  // Floor Fields
  const [floorName, setFloorName] = useState('');
  const [floorNum, setFloorNum] = useState(1);
  const [floorType, setFloorType] = useState('General');
  const [floorDesc, setFloorDesc] = useState('');
  const [floorRoomCount, setFloorRoomCount] = useState(0);
  const [floorRoomsDraft, setFloorRoomsDraft] = useState<FloorRoomDraft[]>([]);

  // Room Fields
  const [roomName, setRoomName] = useState('');
  const [roomNum, setRoomNum] = useState('');
  const [roomType, setRoomType] = useState<RoomType>('General');
  const [roomCapacity, setRoomCapacity] = useState(2);
  const [roomDesc, setRoomDesc] = useState('');

  // Bed Fields
  const [bedName, setBedName] = useState('');
  const [bedType, setBedType] = useState<BedType>('Standard');
  const [bedStatus, setBedStatus] = useState<BedStatus>('Available');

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

  const buildRoomsFromDrafts = (drafts: FloorRoomDraft[]): Room[] => {
    const roomType = floorTypeToRoomType(floorType);
    return drafts.map((draft, idx) => ({
      id: `room-${Date.now()}-${idx}`,
      number: draft.number.trim(),
      name: draft.name.trim(),
      type: roomType,
      capacity: draft.bedCount,
      description: draft.description.trim() || undefined,
      beds: generateBedsForRoom(draft.number.trim(), draft.bedCount, roomType)
    }));
  };

  // Floor Submit
  const handleFloorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!floorName.trim()) return addToast('Floor name is required', 'error');

    if (floorModal?.mode === 'add') {
      for (let i = 0; i < floorRoomsDraft.length; i++) {
        const draft = floorRoomsDraft[i];
        if (!draft.number.trim() || !draft.name.trim()) {
          return addToast(`Room ${i + 1}: number and name are required`, 'error');
        }
        if (draft.bedCount < 1) {
          return addToast(`Room ${i + 1}: at least 1 bed is required`, 'error');
        }
      }

      const builtRooms = buildRoomsFromDrafts(floorRoomsDraft);
      const totalBeds = builtRooms.reduce((sum, r) => sum + r.beds.length, 0);

      const newFloor: Floor = {
        id: `floor-${Date.now()}`,
        number: Number(floorNum),
        name: floorName,
        type: floorType,
        description: floorDesc,
        rooms: builtRooms
      };
      setFloors(prev => [...prev, newFloor]);
      setExpandedFloors(prev => ({ ...prev, [newFloor.id]: true }));
      if (builtRooms.length > 0) {
        addToast(`Floor ${floorNum} added with ${builtRooms.length} room(s) and ${totalBeds} bed(s)`);
        addActivityLog('crud', `Added Floor ${floorNum} - ${floorName} with ${builtRooms.length} rooms and ${totalBeds} beds`);
      } else {
        addToast(`Floor "${floorName}" successfully added`);
        addActivityLog('crud', `Added Floor ${floorNum} - ${floorName}`);
      }
    } else if (floorModal?.mode === 'edit' && floorModal.floorId) {
      setFloors(prev => prev.map(f => f.id === floorModal.floorId ? {
        ...f,
        name: floorName,
        number: Number(floorNum),
        type: floorType,
        description: floorDesc
      } : f));
      addToast(`Floor "${floorName}" details updated`);
      addActivityLog('crud', `Edited Floor ${floorNum} - ${floorName}`);
    }
    setFloorModal(null);
  };

  // Open Floor Modal
  const openFloorModal = (mode: 'add' | 'edit', floorId?: string) => {
    if (mode === 'add') {
      setFloorName('');
      setFloorNum(floors.length + 1);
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
  const handleRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNum.trim() || !roomName.trim()) return addToast('Room number and name are required', 'error');

    if (roomModal?.mode === 'add') {
      const generatedBeds = generateBedsForRoom(roomNum, roomCapacity, roomType);

      const newRoom: Room = {
        id: `room-${Date.now()}`,
        number: roomNum,
        name: roomName,
        type: roomType,
        capacity: Number(roomCapacity),
        description: roomDesc,
        beds: generatedBeds
      };

      setFloors(prev => prev.map(f => f.id === roomModal.floorId ? {
        ...f,
        rooms: [...f.rooms, newRoom]
      } : f));
      addToast(`Room ${roomNum} added under Floor`);
      addActivityLog('crud', `Added Room ${roomNum} (${roomType})`);
    } else if (roomModal?.mode === 'edit' && roomModal.roomId) {
      setFloors(prev => prev.map(f => f.id === roomModal.floorId ? {
        ...f,
        rooms: f.rooms.map(r => r.id === roomModal.roomId ? {
          ...r,
          number: roomNum,
          name: roomName,
          type: roomType,
          description: roomDesc
        } : r)
      } : f));
      addToast(`Room ${roomNum} details updated`);
      addActivityLog('crud', `Edited Room ${roomNum}`);
    }
    setRoomModal(null);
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
  const handleBedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedName.trim()) return addToast('Bed label is required', 'error');

    if (bedModal?.mode === 'add') {
      const newBed: Bed = {
        id: `bed-${Date.now()}`,
        name: bedName,
        type: bedType,
        status: bedStatus
      };

      setFloors(prev => prev.map(f => f.id === bedModal.floorId ? {
        ...f,
        rooms: f.rooms.map(r => r.id === bedModal.roomId ? {
          ...r,
          beds: [...r.beds, newBed]
        } : r)
      } : f));
      addToast(`Bed "${bedName}" successfully added`);
      addActivityLog('crud', `Added Bed "${bedName}" under Room`);
    } else if (bedModal?.mode === 'edit' && bedModal.bedId) {
      setFloors(prev => prev.map(f => f.id === bedModal.floorId ? {
        ...f,
        rooms: f.rooms.map(r => r.id === bedModal.roomId ? {
          ...r,
          beds: r.beds.map(b => b.id === bedModal.bedId ? {
            ...b,
            name: bedName,
            type: bedType,
            status: bedStatus
          } : b)
        } : r)
      } : f));
      addToast(`Bed "${bedName}" details updated`);
      addActivityLog('crud', `Edited Bed "${bedName}" details`);
    }
    setBedModal(null);
  };

  // Open Bed Modal
  const openBedModal = (mode: 'add' | 'edit', floorId: string, roomId: string, bedId?: string) => {
    if (mode === 'add') {
      setBedName('');
      setBedType('Standard');
      setBedStatus('Available');
      setBedModal({ open: true, mode, floorId, roomId });
    } else if (mode === 'edit' && bedId) {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      const b = r?.beds.find(x => x.id === bedId);
      if (b) {
        setBedName(b.name);
        setBedType(b.type);
        setBedStatus(b.status);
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
  const executeDelete = () => {
    if (!deleteConfirm) return;

    const { type, floorId, roomId, bedId } = deleteConfirm;

    // Safety checks: Prevent deleting elements containing occupied beds
    let hasOccupied = false;
    if (type === 'floor') {
      const f = floors.find(x => x.id === floorId);
      hasOccupied = f?.rooms.some(r => r.beds.some(b => b.status === 'Occupied')) ?? false;
    } else if (type === 'room') {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      hasOccupied = r?.beds.some(b => b.status === 'Occupied') ?? false;
    } else if (type === 'bed') {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      const b = r?.beds.find(x => x.id === bedId);
      hasOccupied = b?.status === 'Occupied';
    }

    if (hasOccupied) {
      addToast('Cannot delete element with occupied beds! Release patient first.', 'error');
      setDeleteConfirm(null);
      return;
    }

    if (type === 'floor') {
      setFloors(prev => prev.filter(f => f.id !== floorId));
      addToast('Floor successfully removed');
      addActivityLog('crud', `Deleted Floor`);
    } else if (type === 'room') {
      setFloors(prev => prev.map(f => f.id === floorId ? {
        ...f,
        rooms: f.rooms.filter(r => r.id !== roomId)
      } : f));
      addToast('Room successfully removed');
      addActivityLog('crud', `Deleted Room`);
    } else if (type === 'bed') {
      setFloors(prev => prev.map(f => f.id === floorId ? {
        ...f,
        rooms: f.rooms.map(r => r.id === roomId ? {
          ...r,
          beds: r.beds.filter(b => b.id !== bedId)
        } : r)
      } : f));
      addToast('Bed successfully removed');
      addActivityLog('crud', `Deleted Bed`);
    }

    setDeleteConfirm(null);
  };

  // --- BED ALLOCATION LOGIC ---

  // Allocate Bed
  const openAllocationModal = (floorId: string, roomId: string, bedId: string) => {
    setSelectedPatientId('');
    setAdmissionDate(new Date().toISOString().split('T')[0]);
    setAllocationNotes('');
    setAllocationModal({ open: true, floorId, roomId, bedId });
  };

  const handleAllocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return addToast('Please select a patient', 'error');
    if (!allocationModal) return;

    const patient = patients.find(p => p.id === selectedPatientId);
    if (!patient) return;

    // Check if patient is already allocated somewhere
    let alreadyAllocated = false;
    floors.forEach(f => {
      f.rooms.forEach(r => {
        r.beds.forEach(b => {
          if (b.patient?.id === selectedPatientId) {
            alreadyAllocated = true;
          }
        });
      });
    });

    if (alreadyAllocated) {
      return addToast(`${patient.name} is already assigned to a bed! Transfer them instead.`, 'error');
    }

    // Allocate patient
    setFloors(prev => prev.map(f => f.id === allocationModal.floorId ? {
      ...f,
      rooms: f.rooms.map(r => r.id === allocationModal.roomId ? {
        ...r,
        beds: r.beds.map(b => b.id === allocationModal.bedId ? {
          ...b,
          status: 'Occupied',
          admissionDate: admissionDate,
          allocationTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          patient: {
            id: patient.id,
            name: patient.name,
            age: patient.age,
            disease: patient.disease,
            notes: allocationNotes,
            admissionDate: admissionDate
          }
        } : b)
      } : r)
    } : f));

    // Remove patient from waiting list
    setPatients(prev => prev.filter(p => p.id !== selectedPatientId));

    addToast(`Successfully allocated ${patient.name} to bed`);
    addActivityLog('allocation', `Allocated ${patient.name} (${patient.id}) to ${allocationModal.bedId}`);
    setAllocationModal(null);
  };

  // Release Bed Confirm
  const triggerReleaseConfirm = (floorId: string, roomId: string, bedId: string, patientName: string) => {
    setReleaseConfirm({ floorId, roomId, bedId, patientName });
  };

  const executeRelease = () => {
    if (!releaseConfirm) return;
    const { floorId, roomId, bedId } = releaseConfirm;

    // Find the patient to return to waiting list
    let releasedPatient: PatientInfo | undefined;
    floors.forEach(f => {
      if (f.id === floorId) {
        f.rooms.forEach(r => {
          if (r.id === roomId) {
            r.beds.forEach(b => {
              if (b.id === bedId) {
                releasedPatient = b.patient;
              }
            });
          }
        });
      }
    });

    setFloors(prev => prev.map(f => f.id === floorId ? {
      ...f,
      rooms: f.rooms.map(r => r.id === roomId ? {
        ...r,
        beds: r.beds.map(b => b.id === bedId ? {
          ...b,
          status: 'Available',
          patient: undefined,
          admissionDate: undefined,
          allocationTime: undefined
        } : b)
      } : r)
    } : f));

    if (releasedPatient) {
      // Add back to waiting list
      setPatients(prev => [...prev, {
        id: releasedPatient!.id,
        name: releasedPatient!.name,
        age: releasedPatient!.age,
        disease: releasedPatient!.disease
      }]);
    }

    addToast(`Successfully released patient from bed`);
    addActivityLog('release', `Released patient from ${bedId}`);
    setReleaseConfirm(null);
  };

  // Transfer Bed
  const openTransferModal = (sourceFloorId: string, sourceRoomId: string, sourceBedId: string) => {
    setTargetFloorId('');
    setTargetRoomId('');
    setTargetBedId('');
    setTransferModal({ open: true, sourceFloorId, sourceRoomId, sourceBedId });
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetFloorId || !targetRoomId || !targetBedId) {
      return addToast('Please select the complete destination location', 'error');
    }
    if (!transferModal) return;

    const { sourceFloorId, sourceRoomId, sourceBedId } = transferModal;

    // Get source patient info
    let patientToTransfer: PatientInfo | undefined;
    let sourceBedName = '';
    floors.forEach(f => {
      if (f.id === sourceFloorId) {
        f.rooms.forEach(r => {
          if (r.id === sourceRoomId) {
            r.beds.forEach(b => {
              if (b.id === sourceBedId) {
                patientToTransfer = b.patient;
                sourceBedName = b.name;
              }
            });
          }
        });
      }
    });

    if (!patientToTransfer) return;

    // Update state: Clear source bed, Populate target bed
    setFloors(prev => prev.map(f => {
      // Process source floor
      let updatedRooms = f.rooms.map(r => {
        let updatedBeds = r.beds.map(b => {
          // If source bed, release it
          if (f.id === sourceFloorId && r.id === sourceRoomId && b.id === sourceBedId) {
            return {
              ...b,
              status: 'Available' as BedStatus,
              patient: undefined,
              admissionDate: undefined,
              allocationTime: undefined
            };
          }
          // If target bed, occupy it
          if (f.id === targetFloorId && r.id === targetRoomId && b.id === targetBedId) {
            return {
              ...b,
              status: 'Occupied' as BedStatus,
              admissionDate: new Date().toISOString().split('T')[0],
              allocationTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
              patient: { ...patientToTransfer! }
            };
          }
          return b;
        });
        return { ...r, beds: updatedBeds };
      });
      return { ...f, rooms: updatedRooms };
    }));

    addToast(`Successfully transferred ${patientToTransfer.name}`);
    addActivityLog('transfer', `Transferred ${patientToTransfer.name} from ${sourceBedId} to ${targetBedId}`);
    setTransferModal(null);
  };

  // --- FILTERS & HIERARCHY TREE LOGIC ---
  const filteredFloors = useMemo(() => {
    return floors.map(f => {
      const matchedRooms = f.rooms.map(r => {
        const matchedBeds = r.beds.filter(b => {
          // Status filter
          if (statusFilter !== 'All' && b.status !== statusFilter) return false;
          
          // Search query match (patient name, patient id, bed ID)
          if (searchQuery.trim()) {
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
        if (searchQuery.trim() && matchedBeds.length === 0) {
          const query = searchQuery.toLowerCase().trim();
          const matchesRoom = r.number.toLowerCase().includes(query) || r.name.toLowerCase().includes(query) || r.type.toLowerCase().includes(query);
          if (!matchesRoom) return null;
        }

        return { ...r, beds: matchedBeds };
      }).filter((r): r is Room => r !== null);

      return { ...f, rooms: matchedRooms };
    }).filter(f => {
      // Only show floor if it matches search or has visible rooms
      if (searchQuery.trim() && f.rooms.length === 0) {
        const query = searchQuery.toLowerCase().trim();
        return f.name.toLowerCase().includes(query) || f.type.toLowerCase().includes(query);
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
    let total = 0;
    let occ = 0;
    floors.forEach(f => {
      f.rooms.forEach(r => {
        if (r.type === 'ICU') {
          r.beds.forEach(b => {
            total++;
            if (b.status === 'Occupied') occ++;
          });
        }
      });
    });
    return [
      { name: 'ICU Beds Occupied', value: occ, color: '#f43f5e' },
      { name: 'ICU Beds Available', value: total - occ, color: '#10b981' }
    ];
  }, [floors]);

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
    <div className="space-y-6 text-slate-800 pb-12">
      {/* Toast notifications display */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              className={`p-4 rounded-xl shadow-lg text-white font-semibold flex items-center gap-2 pointer-events-auto ${
                t.type === 'error' ? 'bg-rose-500' : t.type === 'info' ? 'bg-blue-500' : 'bg-emerald-500'
              }`}
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* --- HEADER SECTION --- */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
            <span>Enterprise ERP</span>
            <ChevronRight className="h-3 w-3" />
            <span>Infrastructure</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Bed Allocation Management
          </h1>
          <p className="text-slate-500 text-sm mt-0.5 font-medium">
            Configure Floors, Rooms, Beds & monitor live patient room placements for NexaCare Multi Speciality Hospital
          </p>
        </div>

        {/* Top actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => openFloorModal('add')}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white text-sm font-bold shadow-md shadow-[#5B2D6E]/10 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Floor
          </button>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold shadow-sm transition-all cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-500" />
            Export Data
          </button>
        </div>
      </div>

      {/* --- KPI STAT CARDS --- */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Floors */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-purple-50 text-[#5B2D6E] rounded-xl">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Floors</span>
            <h3 className="text-lg font-black text-slate-900 leading-none mt-0.5">{kpis.totalFloors}</h3>
          </div>
        </div>

        {/* Rooms */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
            <Home className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Rooms</span>
            <h3 className="text-lg font-black text-slate-900 leading-none mt-0.5">{kpis.totalRooms}</h3>
          </div>
        </div>

        {/* Beds */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
            <Bed className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Beds</span>
            <h3 className="text-lg font-black text-slate-900 leading-none mt-0.5">{kpis.totalBeds}</h3>
          </div>
        </div>

        {/* Occupied */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Occupied</span>
            <h3 className="text-lg font-black text-rose-600 leading-none mt-0.5">{kpis.occupied}</h3>
          </div>
        </div>

        {/* Available */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Available</span>
            <h3 className="text-lg font-black text-emerald-650 leading-none mt-0.5">{kpis.available}</h3>
          </div>
        </div>

        {/* Reserved */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 text-amber-500 rounded-xl">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Reserved</span>
            <h3 className="text-lg font-black text-amber-650 leading-none mt-0.5">{kpis.reserved}</h3>
          </div>
        </div>

        {/* Maintenance / Cleaning */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="p-2.5 bg-slate-100 text-slate-600 rounded-xl">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Maint / Clean</span>
            <h3 className="text-lg font-black text-slate-700 leading-none mt-0.5">{kpis.maintenance + kpis.cleaning}</h3>
          </div>
        </div>
      </div>

      {/* --- DASHBOARD TAB NAVIGATION --- */}
      <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200/60 shadow-inner w-fit">
        <button
          onClick={() => setActiveTab('infrastructure')}
          className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
            activeTab === 'infrastructure'
              ? 'bg-white text-[#5B2D6E] shadow-md'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layers className="h-4 w-4" />
          Hospital Infrastructure Tree
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
            activeTab === 'analytics'
              ? 'bg-white text-[#5B2D6E] shadow-md'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          Occupancy Analytics & Charts
        </button>
      </div>

      {/* --- ANALYTICS VIEW --- */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Bed Occupancy Pie chart */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[350px]">
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-none">Bed Status Breakdown</h3>
              <p className="text-slate-400 text-xs mt-1">Live status ratio of total bed stock</p>
            </div>
            <div className="h-48 relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={occupancyPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {occupancyPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => [`${val} Beds`, 'Status']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute text-center">
                <span className="text-xs text-slate-400 font-bold block uppercase">Total Beds</span>
                <span className="text-3xl font-black text-slate-800">{kpis.totalBeds}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 justify-center">
              {occupancyPieData.map((d, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs font-bold text-slate-650">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  <span>{d.name} ({d.value})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Floor occupancy Bar Chart */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between lg:col-span-2 min-h-[350px]">
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-none">Floor-wise Occupancy</h3>
              <p className="text-slate-400 text-xs mt-1">Bed availability comparison per department floor</p>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={floorwiseOccupancyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} fontWeight="bold" tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} fontWeight="bold" tickLine={false} />
                  <Tooltip formatter={(val) => [`${val} Beds`, '']} />
                  <Legend verticalAlign="top" height={36} iconType="circle" />
                  <Bar dataKey="Beds" fill="#c084fc" radius={[4, 4, 0, 0]} name="Total Capacity" />
                  <Bar dataKey="Occupied" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Occupied Beds" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between items-center border-t border-slate-100 pt-4 text-sm font-semibold text-slate-500">
              <span>Avg Occupancy Rate:</span>
              <span className="text-rose-600 font-bold text-base">
                {kpis.totalBeds > 0 ? Math.round((kpis.occupied / kpis.totalBeds) * 100) : 0}%
              </span>
            </div>
          </div>

          {/* ICU Utilization Stats */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[350px]">
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-none">ICU Specific Utilization</h3>
              <p className="text-slate-400 text-xs mt-1">Life-critical bed load monitor</p>
            </div>
            <div className="h-44 relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={icuBedsStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {icuBedsStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute text-center">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">ICU Load</span>
                <span className="text-2xl font-black text-rose-600">
                  {icuBedsStats[0].value + icuBedsStats[1].value > 0
                    ? Math.round((icuBedsStats[0].value / (icuBedsStats[0].value + icuBedsStats[1].value)) * 100)
                    : 0}%
                </span>
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex justify-between text-xs font-bold text-slate-500">
                <span>ICU Occupied Beds:</span>
                <span className="text-rose-600">{icuBedsStats[0].value} Beds</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-slate-500">
                <span>ICU Available Beds:</span>
                <span className="text-emerald-600">{icuBedsStats[1].value} Beds</span>
              </div>
            </div>
          </div>

          {/* Activity Log / Timeline */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col lg:col-span-2 min-h-[350px]">
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-none">Recent Allocations & Actions</h3>
              <p className="text-slate-400 text-xs mt-1">Live audit timeline of bed operations</p>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto space-y-4 max-h-[220px] pr-2 scrollbar-thin">
              {logs.map((log) => (
                <div key={log.id} className="flex gap-3 items-start border-b border-slate-50 pb-3">
                  <div className={`p-1.5 rounded-lg shrink-0 ${
                    log.type === 'allocation' ? 'bg-rose-50 text-rose-500' :
                    log.type === 'release' ? 'bg-emerald-50 text-emerald-500' :
                    log.type === 'transfer' ? 'bg-blue-50 text-blue-500' : 'bg-slate-50 text-slate-500'
                  }`}>
                    {log.type === 'allocation' ? <UserPlus className="h-4 w-4" /> :
                     log.type === 'release' ? <UserMinus className="h-4 w-4" /> :
                     log.type === 'transfer' ? <Move className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-700 leading-relaxed">{log.message}</p>
                    <span className="text-[10px] text-slate-400 font-medium block mt-0.5">{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* --- INFRASTRUCTURE VIEW --- */}
      {activeTab === 'infrastructure' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Main layout (9 cols): Search / Filter panel + Collapsible Floors */}
          <div className="lg:col-span-9 space-y-6">
            
            {/* Search/Filter Bar */}
            <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search floor, room number, patient name, patient ID, bed..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-[#5B2D6E] transition-all"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-1.5 shrink-0">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 bg-white"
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
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={roomTypeFilter}
                  onChange={(e) => setRoomTypeFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 bg-white"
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
                  className="text-xs font-bold text-rose-500 hover:text-rose-700 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Tree Hierarchy Structure - Floors list */}
            {filteredFloors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm space-y-3">
                <div className="h-16 w-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mx-auto border border-slate-100">
                  <Bed className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-800">No rooms or beds match your filters</h3>
                <p className="text-slate-450 text-sm max-w-sm mx-auto">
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
                    <div key={floor.id} className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden transition-all">
                      {/* Floor Header card */}
                      <div className="p-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/40">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => toggleFloor(floor.id)}
                            className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors"
                          >
                            {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                          </button>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-md">
                                Floor {floor.number}
                              </span>
                              <h3 className="text-lg font-black text-slate-800">{floor.name}</h3>
                            </div>
                            <p className="text-xs text-slate-400 font-semibold mt-0.5">{floor.description || 'No description provided'}</p>
                          </div>
                        </div>

                        {/* Floor statistics & Quick actions */}
                        <div className="flex items-center gap-4 flex-wrap">
                          {/* occupancy progress bar */}
                          <div className="flex items-center gap-2.5 text-xs font-bold text-slate-500 shrink-0">
                            <span>Occupancy:</span>
                            <div className="w-24 bg-slate-200 h-2.5 rounded-full overflow-hidden shadow-inner">
                              <div
                                className={`h-full rounded-full transition-all duration-505 ${
                                  fRate > 80 ? 'bg-rose-500' : fRate > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${fRate}%` }}
                              />
                            </div>
                            <span className="text-slate-800">{fRate}%</span>
                          </div>

                          <div className="h-4 w-px bg-slate-200 hidden sm:block" />

                          {/* Counters */}
                          <div className="text-xs font-bold text-slate-500 shrink-0 flex items-center gap-2">
                            <span>Rooms: <strong className="text-slate-850">{floor.rooms.length}</strong></span>
                            <span>Beds: <strong className="text-slate-850">{fBeds}</strong></span>
                          </div>

                          <div className="h-4 w-px bg-slate-200" />

                          {/* Controls */}
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openRoomModal('add', floor.id)}
                              className="p-1.5 rounded-lg hover:bg-[#5B2D6E]/10 text-[#5B2D6E] transition-colors"
                              title="Add Room under Floor"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openFloorModal('edit', floor.id)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                              title="Edit Floor details"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => triggerDeleteConfirm('floor', floor.id)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 transition-colors"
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
                                  const rRate = rTotal > 0 ? Math.round((rOccupied / rTotal) * 100) : 0;

                                  return (
                                    <div key={room.id} className="border border-slate-200/80 rounded-2xl p-4 space-y-4 hover:border-slate-300 transition-all">
                                      
                                      {/* Room header details */}
                                      <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <span className="text-base font-black text-slate-800">{room.number} - {room.name}</span>
                                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                                              room.type === 'ICU' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                              room.type === 'Deluxe' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                                              'bg-slate-50 text-slate-655 border-slate-150'
                                            }`}>
                                              {room.type} Room
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-400 font-semibold mt-0.5">{room.description || 'No description provided'}</p>
                                        </div>

                                        <div className="flex items-center gap-3">
                                          {/* occupancy bar */}
                                          <div className="w-16 bg-slate-100 h-2 rounded-full overflow-hidden shadow-inner hidden sm:block">
                                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${rRate}%` }} />
                                          </div>

                                          <span className="text-xs font-bold text-slate-500">
                                            Beds: <strong className="text-slate-800">{rOccupied}/{rTotal}</strong>
                                          </span>

                                          <div className="h-3 w-px bg-slate-200" />

                                          {/* Room CRUD quick buttons */}
                                          <div className="flex items-center gap-1">
                                            <button
                                              onClick={() => openBedModal('add', floor.id, room.id)}
                                              className="p-1 rounded-md hover:bg-slate-100 text-[#5B2D6E] transition-colors"
                                              title="Add Bed to Room"
                                            >
                                              <Plus className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                              onClick={() => openRoomModal('edit', floor.id, room.id)}
                                              className="p-1 rounded-md hover:bg-slate-100 text-slate-600 transition-colors"
                                              title="Edit Room metadata"
                                            >
                                              <Edit2 className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                              onClick={() => triggerDeleteConfirm('room', floor.id, room.id)}
                                              className="p-1 rounded-md hover:bg-rose-50 text-rose-500 transition-colors"
                                              title="Delete Room"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Beds list grid inside Room */}
                                      {room.beds.length === 0 ? (
                                        <div className="text-center p-3 text-slate-400 text-xs font-semibold bg-slate-50/50 rounded-xl">
                                          No beds added to this room.
                                        </div>
                                      ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                          {room.beds.map(bed => {
                                            const hasPat = !!bed.patient;
                                            
                                            // Bed status colors
                                            let statusColor = 'border-slate-200 bg-white hover:border-slate-300';
                                            let dotColor = 'bg-slate-400';
                                            let badgeCls = 'bg-slate-50 text-slate-500';

                                            if (bed.status === 'Available') {
                                              statusColor = 'border-emerald-250 bg-emerald-50/20 hover:border-emerald-300';
                                              dotColor = 'bg-emerald-500';
                                              badgeCls = 'bg-emerald-50 text-emerald-600 border-emerald-100';
                                            } else if (bed.status === 'Occupied') {
                                              statusColor = 'border-rose-200 bg-rose-50/10 hover:border-rose-300';
                                              dotColor = 'bg-rose-500';
                                              badgeCls = 'bg-rose-50 text-rose-600 border-rose-100';
                                            } else if (bed.status === 'Reserved') {
                                              statusColor = 'border-amber-200 bg-amber-50/10 hover:border-amber-300';
                                              dotColor = 'bg-amber-500';
                                              badgeCls = 'bg-amber-50 text-amber-600 border-amber-100';
                                            } else if (bed.status === 'Cleaning') {
                                              statusColor = 'border-blue-200 bg-blue-50/10 hover:border-blue-300';
                                              dotColor = 'bg-blue-500';
                                              badgeCls = 'bg-blue-50 text-blue-600 border-blue-100';
                                            } else if (bed.status === 'Maintenance') {
                                              statusColor = 'border-slate-300 bg-slate-50 hover:border-slate-400';
                                              dotColor = 'bg-slate-500';
                                              badgeCls = 'bg-slate-100 text-slate-600 border-slate-200';
                                            }

                                            return (
                                              <div key={bed.id} className={`border rounded-xl p-3 flex flex-col justify-between space-y-3 shadow-xs transition-all ${statusColor}`}>
                                                
                                                {/* Bed Identity Details */}
                                                <div className="flex items-center justify-between">
                                                  <div className="flex items-center gap-1.5">
                                                    <Bed className="h-4 w-4 text-slate-500" />
                                                    <span className="text-sm font-black text-slate-800">{bed.name}</span>
                                                    <span className="text-[10px] text-slate-400 font-semibold font-mono">({bed.type})</span>
                                                  </div>
                                                  <div className="flex items-center gap-1.5">
                                                    {/* Status Badge */}
                                                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border flex items-center gap-1 ${badgeCls}`}>
                                                      <span className={`h-1.5 w-1.5 rounded-full ${dotColor} animate-pulse`} />
                                                      {bed.status}
                                                    </span>
                                                  </div>
                                                </div>

                                                {/* Bed Patient Assignment details if Occupied */}
                                                {hasPat ? (
                                                  <div className="bg-slate-50/60 border border-slate-100 rounded-lg p-2 space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                                      <span className="truncate">{bed.patient?.name}</span>
                                                      <span className="text-[10px] font-semibold font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-500">
                                                        {bed.patient?.id}
                                                      </span>
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-semibold leading-relaxed">
                                                      <div>Age: {bed.patient?.age} yrs | Disease: {bed.patient?.disease}</div>
                                                      <div className="mt-0.5 text-slate-500">Admitted: {bed.admissionDate} ({bed.allocationTime})</div>
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <div className="text-center py-4 text-xs font-semibold text-slate-400">
                                                    {bed.status === 'Available' ? 'Bed is vacant' : `Bed status: ${bed.status}`}
                                                  </div>
                                                )}

                                                {/* Bed Quick Actions Button Grid */}
                                                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                                                  
                                                  {/* Bed Controls Edit/Delete */}
                                                  <div className="flex gap-1.5">
                                                    <button
                                                      onClick={() => openBedModal('edit', floor.id, room.id, bed.id)}
                                                      className="text-slate-400 hover:text-slate-750 transition-colors"
                                                      title="Edit Bed"
                                                    >
                                                      <Edit2 className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                      onClick={() => triggerDeleteConfirm('bed', floor.id, room.id, bed.id)}
                                                      className="text-slate-400 hover:text-rose-600 transition-colors"
                                                      title="Delete Bed"
                                                    >
                                                      <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                  </div>

                                                  {/* Allocation controls */}
                                                  <div className="flex gap-1">
                                                    {bed.status === 'Available' ? (
                                                      <button
                                                        onClick={() => openAllocationModal(floor.id, room.id, bed.id)}
                                                        className="px-2 py-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg font-bold text-[10px] transition-colors cursor-pointer shadow-sm"
                                                      >
                                                        Allocate
                                                      </button>
                                                    ) : bed.status === 'Occupied' ? (
                                                      <div className="flex gap-1">
                                                        <button
                                                          onClick={() => openTransferModal(floor.id, room.id, bed.id)}
                                                          className="p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg"
                                                          title="Transfer Patient to Another Bed"
                                                        >
                                                          <Move className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                          onClick={() => triggerReleaseConfirm(floor.id, room.id, bed.id, bed.patient?.name || '')}
                                                          className="px-2 py-1 bg-rose-500 hover:bg-rose-600 text-white rounded-lg font-bold text-[10px] transition-colors cursor-pointer shadow-sm"
                                                        >
                                                          Release
                                                        </button>
                                                      </div>
                                                    ) : (
                                                      // If Cleaning or Maintenance, allow to mark Available
                                                      <button
                                                        onClick={() => {
                                                          setFloors(prev => prev.map(f => f.id === floor.id ? {
                                                            ...f,
                                                            rooms: f.rooms.map(r => r.id === room.id ? {
                                                              ...r,
                                                              beds: r.beds.map(b => b.id === bed.id ? { ...b, status: 'Available' } : b)
                                                            } : r)
                                                          } : f));
                                                          addToast(`Bed "${bed.name}" marked vacant and available`);
                                                        }}
                                                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[10px] transition-colors"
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

          {/* Sidebar Patient Waiting List panel (3 cols) */}
          <div className="lg:col-span-3 space-y-6 sticky top-24">
            
            {/* Waiting list card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-800 leading-none">Admission Waiting List</h3>
                <p className="text-slate-400 text-[10px] font-semibold mt-1">Patients registered & waiting for bed allocation</p>
              </div>

              {patients.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs font-semibold bg-slate-50/50 rounded-2xl">
                  Waiting list is empty
                </div>
              ) : (
                <div className="space-y-3">
                  {patients.map(p => (
                    <div key={p.id} className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-2 hover:border-slate-250 transition-all text-left">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-sm font-black text-slate-800">{p.name}</h4>
                          <span className="text-[10px] text-slate-450 font-bold font-mono">{p.id} | Age: {p.age}</span>
                        </div>
                        <span className="text-[10px] font-bold py-0.5 px-2 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
                          Waiting
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span className="text-slate-500">Disease: <strong className="text-slate-700">{p.disease}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Patient preset directly */}
              <div className="border-t border-slate-100 pt-3">
                <button
                  onClick={() => {
                    const preset = [
                      { id: `PAT-${Date.now()}`, name: 'Rohan Gupta', age: 48, disease: 'Fractured Leg' },
                      { id: `PAT-${Date.now() + 1}`, name: 'Meera Nair', age: 52, disease: 'Asthma' },
                      { id: `PAT-${Date.now() + 2}`, name: 'Aarav Kulkarni', age: 35, disease: 'High Fever' }
                    ];
                    const random = preset[Math.floor(Math.random() * preset.length)];
                    setPatients(prev => [...prev, random]);
                    addToast(`Added patient ${random.name} to waiting list`);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-dashed border-slate-300 hover:border-indigo-400 hover:text-indigo-650 text-slate-500 text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Patient to List
                </button>
              </div>

            </div>

            {/* Quick guide card */}
            <div className="bg-gradient-to-br from-indigo-900 to-indigo-950 text-white rounded-3xl p-5 shadow-lg relative overflow-hidden text-left">
              <div className="absolute right-0 bottom-0 text-white/5 pointer-events-none">
                <Bed className="h-32 w-32 translate-x-6 translate-y-6" />
              </div>
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <BadgeCheck className="h-4.5 w-4.5 text-cyan-400" />
                Quick Allocation Guide
              </h3>
              <ul className="text-[10px] text-slate-300 font-semibold space-y-2 mt-3 list-disc pl-3">
                <li>Check patient waiting registry in this panel</li>
                <li>Find any <span className="text-emerald-400 font-bold">"Available"</span> bed from hierarchy tree</li>
                <li>Click <span className="text-emerald-400 font-bold">"Allocate"</span> button to assign the patient</li>
                <li>To free up a bed, click <span className="text-rose-400 font-bold">"Release"</span> button on the bed card</li>
                <li>Use transfer <span className="text-cyan-400 font-bold">"Move"</span> button to swap beds directly</li>
              </ul>
            </div>

          </div>

        </div>
      )}

      {/* --- ALL CRUD AND ALLOCATION MODALS --- */}
      
      {/* 1. Floor Add/Edit Modal */}
      {floorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className={`w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4 text-left ${floorModal.mode === 'add' ? 'max-w-lg max-h-[90vh] flex flex-col' : 'max-w-md'}`}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <h3 className="text-lg font-black text-slate-900">
                {floorModal.mode === 'add' ? 'Add Hospital Floor' : 'Edit Floor Details'}
              </h3>
              <button onClick={() => setFloorModal(null)} className="text-slate-400 hover:text-slate-650">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleFloorSubmit} className={`space-y-4 ${floorModal.mode === 'add' ? 'overflow-y-auto flex-1 pr-1' : ''}`}>
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Floor Name</label>
                <input
                  type="text"
                  placeholder="e.g. General Ward, Intensive Care Unit"
                  value={floorName}
                  onChange={(e) => setFloorName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#5B2D6E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Floor Number</label>
                  <input
                    type="number"
                    value={floorNum}
                    onChange={(e) => setFloorNum(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  />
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
                  placeholder="Enter short description of department/floor purpose..."
                  value={floorDesc}
                  onChange={(e) => setFloorDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none"
                />
              </div>

              {floorModal.mode === 'add' && (
                <>
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Number of Rooms</label>
                    <input
                      type="number"
                      min={0}
                      value={floorRoomCount}
                      onChange={(e) => handleFloorRoomCountChange(Number(e.target.value))}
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
                              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Room Number</label>
                              <input
                                type="text"
                                placeholder="e.g. 101"
                                value={draft.number}
                                onChange={(e) => updateFloorRoomDraft(idx, 'number', e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#5B2D6E]"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Room Name</label>
                              <input
                                type="text"
                                placeholder="e.g. Isolation Ward A"
                                value={draft.name}
                                onChange={(e) => updateFloorRoomDraft(idx, 'name', e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#5B2D6E]"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Description</label>
                            <textarea
                              placeholder="Room facilities and details..."
                              value={draft.description}
                              onChange={(e) => updateFloorRoomDraft(idx, 'description', e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none h-14 resize-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Number of Beds</label>
                            <input
                              type="number"
                              min={1}
                              max={6}
                              value={draft.bedCount}
                              onChange={(e) => updateFloorRoomDraft(idx, 'bedCount', Number(e.target.value))}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none"
                            />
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
                  className="flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md"
                >
                  Save Floor
                </button>
                <button
                  type="button"
                  onClick={() => setFloorModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Room Add/Edit Modal */}
      {roomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-black text-slate-900">
                {roomModal.mode === 'add' ? 'Create New Ward Room' : 'Edit Room Settings'}
              </h3>
              <button onClick={() => setRoomModal(null)} className="text-slate-400 hover:text-slate-650">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRoomSubmit} className="space-y-4">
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

              {roomModal.mode === 'add' && (
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Capacity (Auto Bed Count)</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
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
                  className="flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md"
                >
                  Save Room
                </button>
                <button
                  type="button"
                  onClick={() => setRoomModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Bed Add/Edit Modal */}
      {bedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-black text-slate-900">
                {bedModal.mode === 'add' ? 'Register New Bed' : 'Edit Bed details'}
              </h3>
              <button onClick={() => setBedModal(null)} className="text-slate-400 hover:text-slate-650">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleBedSubmit} className="space-y-4">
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
                    <option value="Standard">Standard</option>
                    <option value="ICU">ICU</option>
                    <option value="Ventilator">Ventilator</option>
                    <option value="Pediatric">Pediatric</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Initial Status</label>
                  <select
                    value={bedStatus}
                    onChange={(e) => setBedStatus(e.target.value as BedStatus)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    disabled={bedStatus === 'Occupied'}
                  >
                    <option value="Available">Available</option>
                    <option value="Reserved">Reserved</option>
                    <option value="Cleaning">Cleaning</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md"
                >
                  Save Bed
                </button>
                <button
                  type="button"
                  onClick={() => setBedModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Bed Allocation Modal */}
      {allocationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-black text-slate-900">
                Allocate Patient to Bed
              </h3>
              <button onClick={() => setAllocationModal(null)} className="text-slate-400 hover:text-slate-650">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAllocationSubmit} className="space-y-4">
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Target Location</label>
                <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-600">
                  Bed: {allocationModal.bedId} | Room: {allocationModal.roomId}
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
                  className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm cursor-pointer shadow-md"
                >
                  Confirm Allocation
                </button>
                <button
                  type="button"
                  onClick={() => setAllocationModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Patient Transfer Modal */}
      {transferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-black text-slate-900">
                Transfer Patient to Another Bed
              </h3>
              <button onClick={() => setTransferModal(null)} className="text-slate-400 hover:text-slate-650">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleTransferSubmit} className="space-y-4">
              <div>
                <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Current Placement</label>
                <div className="p-3 bg-rose-50/50 border border-rose-100 text-xs font-bold text-rose-700 rounded-xl">
                  Transferring patient from: {transferModal.sourceBedId}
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
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-750 text-white font-bold text-sm cursor-pointer shadow-md"
                >
                  Confirm Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setTransferModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Release Confirmation Modal */}
      {releaseConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-slate-202 p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-905">Release Patient</h3>
              <p className="text-slate-450 text-xs font-semibold px-2">
                Are you sure you want to release <strong>{releaseConfirm.patientName}</strong> from bed <strong>{releaseConfirm.bedId}</strong>?
              </p>
              <span className="text-[10px] text-amber-500 font-bold block pt-1 bg-amber-50 rounded-lg p-1.5 mt-2 border border-amber-200">
                Patient will be returned to the waiting registry for outpatient checkup or recovery!
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={executeRelease}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
              >
                Confirm Release
              </button>
              <button
                onClick={() => setReleaseConfirm(null)}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-500 font-semibold text-xs rounded-xl cursor-pointer"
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
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
              >
                Delete Now
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-500 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default BedAllocationPage;
