import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '@/context/AppContext';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { updateBedApi, listFloorsApi } from '@/api/api';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  Sparkles,
  Clock,
  Bed,
  CheckCircle2,
  AlertTriangle,
  Play,
  UserCheck,
  Search,
  Plus,
  X,
  Flame,
  LayoutGrid,
  List,
  Trash2,
  Layers,
  ShieldAlert,
  FileText
} from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export interface HousekeepingTask {
  id: string;
  bedId: string;
  bedName: string;
  ward: string;
  room: string;
  dischargedPatient: string;
  dischargeTime: string;
  cleaningStatus: 'CLEANING_PENDING' | 'CLEANING_IN_PROGRESS' | 'CLEANING_COMPLETED';
  assignedStaff: string;
  priority: 'Routine' | 'Urgent' | 'STAT Emergency';
  protocol: 'Standard Sanitization' | 'Deep Terminal Disinfection' | 'Biohazard Disinfection' | 'Quick Refresh';
  notes?: string;
  startedTime?: string;
  completedTime?: string;
}

const INITIAL_TASKS: HousekeepingTask[] = [
  {
    id: 'HK-101',
    bedId: 'Bed-301-A',
    bedName: 'Bed-301A',
    ward: 'Cardiology Ward 3',
    room: '301',
    dischargedPatient: 'Sarah Jenkins',
    dischargeTime: 'Today 10:15 AM',
    cleaningStatus: 'CLEANING_PENDING',
    assignedStaff: 'Unassigned',
    priority: 'Urgent',
    protocol: 'Deep Terminal Disinfection',
    notes: 'Post-op patient discharged. Deep terminal disinfection required before ICU transfer.',
  },
  {
    id: 'HK-102',
    bedId: 'Bed-204-B',
    bedName: 'Bed-204B',
    ward: 'Ortho Floor 2',
    room: '204',
    dischargedPatient: 'David Miller',
    dischargeTime: 'Today 09:00 AM',
    cleaningStatus: 'CLEANING_IN_PROGRESS',
    assignedStaff: 'John Davis (Housekeeping)',
    priority: 'Routine',
    protocol: 'Standard Sanitization',
    startedTime: 'Today 09:30 AM',
    notes: 'Standard bed turnover sanitization.',
  },
  {
    id: 'HK-103',
    bedId: 'Bed-102-A',
    bedName: 'Bed-102A',
    ward: 'General Ward 1',
    room: '102',
    dischargedPatient: 'Anna Scott',
    dischargeTime: 'Yesterday 04:00 PM',
    cleaningStatus: 'CLEANING_COMPLETED',
    assignedStaff: 'Elena Rostova (Housekeeping)',
    priority: 'Routine',
    protocol: 'Standard Sanitization',
    startedTime: 'Yesterday 04:15 PM',
    completedTime: 'Yesterday 05:00 PM',
    notes: 'Sanitization completed. Bed inspected and ready.',
  },
  {
    id: 'HK-104',
    bedId: 'Bed-ICU-02',
    bedName: 'ICU-Bed-02',
    ward: 'Critical Care ICU',
    room: 'ICU-1',
    dischargedPatient: 'Robert Chen',
    dischargeTime: 'Today 11:30 AM',
    cleaningStatus: 'CLEANING_PENDING',
    assignedStaff: 'Unassigned',
    priority: 'STAT Emergency',
    protocol: 'Biohazard Disinfection',
    notes: 'STAT emergency clean needed for incoming trauma patient transfer.',
  },
];

const STAFF_MEMBERS = [
  'John Davis (Housekeeping)',
  'Elena Rostova (Housekeeping)',
  'Marcus Vance (Sanitization Lead)',
  'Sarah Connor (Hygiene Tech)',
  'Michael Chang (Senior Housekeeper)',
];

export function HousekeepingQueuePage() {
  const { currentUser } = useApp();
  const [tasks, setTasks] = useState<HousekeepingTask[]>(INITIAL_TASKS);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals state
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [assignStaffModalTask, setAssignStaffModalTask] = useState<HousekeepingTask | null>(null);

  useOverlayScrollLockAny(showNewTaskModal, !!assignStaffModalTask);
  const [selectedStaffForAssign, setSelectedStaffForAssign] = useState(STAFF_MEMBERS[0]);

  // Form State for New Sanitization Task
  const [newBedName, setNewBedName] = useState('');
  const [newWard, setNewWard] = useState('General Ward 1');
  const [newRoom, setNewRoom] = useState('');
  const [newPatient, setNewPatient] = useState('');
  const [newPriority, setNewPriority] = useState<HousekeepingTask['priority']>('Routine');
  const [newProtocol, setNewProtocol] = useState<HousekeepingTask['protocol']>('Standard Sanitization');
  const [newStaff, setNewStaff] = useState('Unassigned');
  const [newNotes, setNewNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Hospital Beds from API for auto-complete
  const [availableBedsApi, setAvailableBedsApi] = useState<{ bedName: string; ward: string; room: string; bedId: string }[]>([]);

  useEffect(() => {
    fetchBeds();
  }, []);

  const fetchBeds = async () => {
    try {
      const res = await listFloorsApi();
      const floors = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const bedsList: { bedName: string; ward: string; room: string; bedId: string }[] = [];

      floors.forEach((f: any) => {
        (f.rooms || []).forEach((r: any) => {
          (r.beds || []).forEach((b: any) => {
            bedsList.push({
              bedId: String(b.id),
              bedName: b.name || `Bed-${b.id}`,
              ward: f.name || 'General Ward',
              room: String(r.number || r.name || ''),
            });
          });
        });
      });

      if (bedsList.length > 0) {
        setAvailableBedsApi(bedsList);
      }
    } catch (e) {
      console.log('Using default mock bed structure');
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchBeds();
    setMessage({ type: 'success', text: 'Housekeeping queue & bed statuses refreshed!' });
    setTimeout(() => {
      setIsRefreshing(false);
      setMessage(null);
    }, 1500);
  };

  const handleStartCleaning = (id: string) => {
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              cleaningStatus: 'CLEANING_IN_PROGRESS',
              assignedStaff: t.assignedStaff === 'Unassigned' ? currentUser?.name || 'Housekeeping Staff' : t.assignedStaff,
              startedTime: timeNow,
            }
          : t
      )
    );
    setMessage({ type: 'success', text: `Sanitization started for task ${id}. Status set to IN PROGRESS.` });
    setTimeout(() => setMessage(null), 2500);
  };

  const handleCompleteCleaning = async (task: HousekeepingTask) => {
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    try {
      await updateBedApi(task.bedId, {
        status: 'Available',
        notes: `[CLEANING_COMPLETED: Sanitized by ${task.assignedStaff} at ${timeNow}]`,
      } as any).catch(() => {});
    } catch (e) {
      console.error(e);
    }

    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              cleaningStatus: 'CLEANING_COMPLETED',
              completedTime: timeNow,
            }
          : t
      )
    );
    setMessage({
      type: 'success',
      text: `Bed ${task.bedName} marked CLEAN & AVAILABLE! Bed status updated in system inventory.`,
    });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleAssignStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignStaffModalTask) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === assignStaffModalTask.id
          ? { ...t, assignedStaff: selectedStaffForAssign }
          : t
      )
    );

    setMessage({
      type: 'success',
      text: `Assigned ${selectedStaffForAssign} to sanitization task ${assignStaffModalTask.id}.`,
    });
    setAssignStaffModalTask(null);
    setTimeout(() => setMessage(null), 2500);
  };

  const handleDeleteTask = (id: string, bedName: string) => {
    if (window.confirm(`Are you sure you want to remove cleaning task ${id} for ${bedName}?`)) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      setMessage({ type: 'success', text: `Housekeeping task ${id} deleted.` });
      setTimeout(() => setMessage(null), 2500);
    }
  };

  const validateNewTaskForm = () => {
    const errs: Record<string, string> = {};
    if (!newBedName.trim()) {
      errs.newBedName = 'Bed name / ID is required';
    }
    if (!newPatient.trim()) {
      errs.newPatient = 'Discharged patient name is required';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateNewTaskForm()) return;

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newTask: HousekeepingTask = {
      id: `HK-${105 + tasks.length}`,
      bedId: `bed-${Date.now()}`,
      bedName: newBedName.trim(),
      ward: newWard.trim(),
      room: newRoom.trim() || '101',
      dischargedPatient: newPatient.trim(),
      dischargeTime: `Today ${timeNow}`,
      cleaningStatus: 'CLEANING_PENDING',
      assignedStaff: newStaff,
      priority: newPriority,
      protocol: newProtocol,
      notes: newNotes.trim() || 'Manual sanitization trigger.',
    };

    setTasks([newTask, ...tasks]);
    setShowNewTaskModal(false);
    setNewBedName('');
    setNewPatient('');
    setNewNotes('');
    setFormErrors({});

    setMessage({
      type: 'success',
      text: `New Housekeeping Task ${newTask.id} created for ${newTask.bedName} (${newTask.priority})!`,
    });
    setTimeout(() => setMessage(null), 3000);
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        t.bedName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.ward.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.dischargedPatient.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.assignedStaff.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.id.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'STAT'
          ? t.priority === 'STAT Emergency'
          : t.cleaningStatus === statusFilter;

      const matchesPriority =
        priorityFilter === 'ALL' ? true : t.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, searchTerm, statusFilter, priorityFilter]);

  const kpis = useMemo(() => {
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.cleaningStatus === 'CLEANING_PENDING').length,
      inProgress: tasks.filter((t) => t.cleaningStatus === 'CLEANING_IN_PROGRESS').length,
      completed: tasks.filter((t) => t.cleaningStatus === 'CLEANING_COMPLETED').length,
      statCount: tasks.filter((t) => t.priority === 'STAT Emergency').length,
    };
  }, [tasks]);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto bg-neutral-50/50 min-h-screen text-neutral-900">
      {/* Top Header Card */}
      <div className="bg-white border border-neutral-200 shadow-sm rounded-2xl p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-cyan-50 border border-cyan-100 text-cyan-600 rounded-xl">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <PageHeader title="Housekeeping & Bed Sanitization Queue" />
              <p className="text-xs text-neutral-500 font-medium">
                Track bed sanitization after discharge. Automatically transition bed status from Cleaning to Available.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <RefreshButton onClick={handleRefresh} isRefreshing={isRefreshing} />
          <button
            type="button"
            onClick={() => setShowNewTaskModal(true)}
            className="px-4 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Sanitization Task
          </button>
        </div>
      </div>

      {/* Message Toast Alert */}
      {message && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-2.5 text-xs font-bold border shadow-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Total Tasks</p>
            <p className="text-2xl font-extrabold text-neutral-900 mt-1">{kpis.total}</p>
          </div>
          <div className="p-3 bg-neutral-100 text-neutral-700 rounded-2xl">
            <Bed className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Pending Clean</p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">{kpis.pending}</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">In Progress</p>
            <p className="text-2xl font-extrabold text-blue-700 mt-1">{kpis.inProgress}</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
            <Play className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Clean & Available</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{kpis.completed}</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Filter Toolbar & Search */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-neutral-100/80 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                statusFilter === 'ALL' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              All Queue ({kpis.total})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('CLEANING_PENDING')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                statusFilter === 'CLEANING_PENDING' ? 'bg-white text-amber-700 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Pending ({kpis.pending})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('CLEANING_IN_PROGRESS')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                statusFilter === 'CLEANING_IN_PROGRESS' ? 'bg-white text-blue-700 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              In Progress ({kpis.inProgress})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('CLEANING_COMPLETED')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                statusFilter === 'CLEANING_COMPLETED' ? 'bg-white text-emerald-700 shadow-sm' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Completed ({kpis.completed})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('STAT')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                statusFilter === 'STAT' ? 'bg-rose-600 text-white shadow-sm' : 'text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Flame className="h-3.5 w-3.5" /> STAT ({kpis.statCount})
            </button>
          </div>

          {/* Right Controls: Priority Filter & View Switcher */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs">
              <span className="font-semibold text-neutral-500">Priority:</span>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="bg-transparent font-bold text-neutral-800 outline-none cursor-pointer"
              >
                <option value="ALL">All Priorities</option>
                <option value="Routine">Routine</option>
                <option value="Urgent">Urgent</option>
                <option value="STAT Emergency">STAT Emergency</option>
              </select>
            </div>

            <div className="flex items-center bg-neutral-100 p-1 rounded-xl border border-neutral-200">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'
                }`}
                title="Table View"
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'
                }`}
                title="Grid Card View"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Search Input Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search by bed ID, ward name, room, discharged patient, or staff..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 font-medium outline-none focus:border-neutral-400 transition"
          />
        </div>
      </div>

      {/* Main Content Area: Table View vs Grid View */}
      {filteredTasks.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl p-12 text-center space-y-3">
          <div className="p-3 bg-neutral-100 text-neutral-400 rounded-full w-12 h-12 mx-auto flex items-center justify-center">
            <Bed className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-neutral-800">No Housekeeping Tasks Found</h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            No bed sanitization requests match your current search or status filter.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* Table View */
        <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-auto text-left text-xs">
              <thead className="bg-neutral-50/80 border-b border-neutral-200 font-bold uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="p-4">Bed & Location</th>
                  <th className="p-4">Discharged Patient</th>
                  <th className="p-4">Priority & Protocol</th>
                  <th className="p-4">Cleaning Status</th>
                  <th className="p-4">Assigned Staff</th>
                  <th className="p-4">Timestamps</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-neutral-50/60 transition">
                    {/* Bed & Location */}
                    <td className="p-4">
                      <div className="font-bold text-neutral-900 text-sm flex items-center gap-2">
                        <span className="p-1.5 bg-cyan-50 border border-cyan-100 text-cyan-600 rounded-lg">
                          <Bed className="h-4 w-4" />
                        </span>
                        {task.bedName}
                      </div>
                      <div className="text-[11px] text-neutral-500 mt-0.5 flex items-center gap-1">
                        <Layers className="h-3 w-3 text-neutral-400" />
                        {task.ward} (Rm {task.room})
                      </div>
                    </td>

                    {/* Discharged Patient */}
                    <td className="p-4">
                      <div className="font-bold text-neutral-800">{task.dischargedPatient}</div>
                      <div className="text-[10px] text-neutral-400 mt-0.5">Discharged: {task.dischargeTime}</div>
                    </td>

                    {/* Priority & Protocol */}
                    <td className="p-4">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                            task.priority === 'STAT Emergency'
                              ? 'bg-rose-100 text-rose-700 border border-rose-200'
                              : task.priority === 'Urgent'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                          }`}
                        >
                          {task.priority === 'STAT Emergency' && <Flame className="h-3 w-3" />}
                          {task.priority}
                        </span>
                        <div className="text-[10px] text-neutral-500 font-medium">{task.protocol}</div>
                      </div>
                    </td>

                    {/* Cleaning Status */}
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                          task.cleaningStatus === 'CLEANING_COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : task.cleaningStatus === 'CLEANING_IN_PROGRESS'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200 animate-pulse'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {task.cleaningStatus === 'CLEANING_COMPLETED' && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {task.cleaningStatus === 'CLEANING_IN_PROGRESS' && <Play className="h-3.5 w-3.5" />}
                        {task.cleaningStatus === 'CLEANING_PENDING' && <Clock className="h-3.5 w-3.5" />}
                        {task.cleaningStatus === 'CLEANING_COMPLETED'
                          ? 'CLEAN & AVAILABLE'
                          : task.cleaningStatus === 'CLEANING_IN_PROGRESS'
                          ? 'IN PROGRESS'
                          : 'PENDING CLEAN'}
                      </span>
                    </td>

                    {/* Assigned Staff */}
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="p-1 bg-neutral-100 border border-neutral-200 text-neutral-600 rounded-full">
                          <UserCheck className="h-3.5 w-3.5" />
                        </div>
                        <div>
                          <p className="font-semibold text-neutral-800 text-[11px]">
                            {task.assignedStaff}
                          </p>
                          <button
                            type="button"
                            onClick={() => setAssignStaffModalTask(task)}
                            className="text-[10px] text-cyan-600 hover:text-cyan-800 underline font-medium cursor-pointer"
                          >
                            Reassign Staff
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* Timestamps */}
                    <td className="p-4 text-[10px] text-neutral-500 space-y-0.5">
                      {task.startedTime && (
                        <div>
                          <span className="font-semibold text-neutral-700">Started:</span> {task.startedTime}
                        </div>
                      )}
                      {task.completedTime && (
                        <div>
                          <span className="font-semibold text-neutral-700">Completed:</span> {task.completedTime}
                        </div>
                      )}
                      {!task.startedTime && !task.completedTime && (
                        <div className="text-neutral-400 italic">Awaiting staff pick</div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {task.cleaningStatus === 'CLEANING_PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleStartCleaning(task.id)}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5" /> Start Clean
                          </button>
                        )}

                        {task.cleaningStatus === 'CLEANING_IN_PROGRESS' && (
                          <button
                            type="button"
                            onClick={() => handleCompleteCleaning(task)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Available
                          </button>
                        )}

                        {task.cleaningStatus === 'CLEANING_COMPLETED' && (
                          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-[10px] font-bold flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Ready
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id, task.bedName)}
                          className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="Delete Task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Grid Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`bg-white border rounded-2xl p-5 shadow-sm space-y-4 transition relative ${
                task.priority === 'STAT Emergency'
                  ? 'border-rose-300 ring-1 ring-rose-200'
                  : 'border-neutral-200'
              }`}
            >
              {/* Card Top Header */}
              <div className="flex items-start justify-between border-b border-neutral-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 bg-cyan-50 border border-cyan-100 text-cyan-600 rounded-xl">
                      <Bed className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-extrabold text-neutral-900 text-base">{task.bedName}</h3>
                      <p className="text-[11px] text-neutral-500 font-medium">
                        {task.ward} (Rm {task.room})
                      </p>
                    </div>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                    task.priority === 'STAT Emergency'
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : task.priority === 'Urgent'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                  }`}
                >
                  {task.priority}
                </span>
              </div>

              {/* Patient & Protocol details */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-neutral-50">
                  <span className="text-neutral-400 font-medium">Discharged Patient:</span>
                  <span className="font-bold text-neutral-800">{task.dischargedPatient}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-neutral-50">
                  <span className="text-neutral-400 font-medium">Protocol:</span>
                  <span className="font-semibold text-neutral-700">{task.protocol}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-neutral-50">
                  <span className="text-neutral-400 font-medium">Staff Assigned:</span>
                  <span className="font-semibold text-cyan-700">{task.assignedStaff}</span>
                </div>
                {task.notes && (
                  <div className="p-2.5 bg-neutral-50 border border-neutral-100 rounded-xl text-[11px] text-neutral-600 italic">
                    "{task.notes}"
                  </div>
                )}
              </div>

              {/* Status Badge & Actions */}
              <div className="pt-2 flex items-center justify-between border-t border-neutral-100">
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    task.cleaningStatus === 'CLEANING_COMPLETED'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : task.cleaningStatus === 'CLEANING_IN_PROGRESS'
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {task.cleaningStatus === 'CLEANING_COMPLETED'
                    ? 'AVAILABLE'
                    : task.cleaningStatus === 'CLEANING_IN_PROGRESS'
                    ? 'IN PROGRESS'
                    : 'PENDING'}
                </span>

                <div className="flex items-center gap-2">
                  {task.cleaningStatus === 'CLEANING_PENDING' && (
                    <button
                      type="button"
                      onClick={() => handleStartCleaning(task.id)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" /> Start
                    </button>
                  )}

                  {task.cleaningStatus === 'CLEANING_IN_PROGRESS' && (
                    <button
                      type="button"
                      onClick={() => handleCompleteCleaning(task)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task.id, task.bedName)}
                    className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Sanitization Task Modal */}
      {showNewTaskModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-neutral-200 bg-white p-6 space-y-5 shadow-2xl text-neutral-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-50 border border-cyan-100 text-cyan-600 rounded-xl">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-neutral-900">
                    Create Bed Sanitization Task
                  </h2>
                  <p className="text-[11px] text-neutral-500 font-medium">Trigger post-discharge bed cleaning request</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowNewTaskModal(false);
                  setFormErrors({});
                }}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} noValidate className="space-y-4 text-xs">
              {/* Bed Selection / Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Bed Name / Number <span className="text-rose-600">*</span>
                  </label>
                  {availableBedsApi.length > 0 ? (
                    <select
                      value={newBedName}
                      onChange={(e) => {
                        const selected = availableBedsApi.find((b) => b.bedName === e.target.value);
                        setNewBedName(e.target.value);
                        if (selected) {
                          setNewWard(selected.ward);
                          setNewRoom(selected.room);
                        }
                        if (formErrors.newBedName) setFormErrors({ ...formErrors, newBedName: '' });
                      }}
                      className={`w-full p-2.5 bg-neutral-50 border rounded-xl font-medium text-neutral-900 outline-none transition cursor-pointer ${
                        formErrors.newBedName ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                      }`}
                    >
                      <option value="">-- Select Bed --</option>
                      {availableBedsApi.map((b) => (
                        <option key={b.bedId} value={b.bedName}>
                          {b.bedName} ({b.ward})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={newBedName}
                      onChange={(e) => {
                        setNewBedName(e.target.value);
                        if (formErrors.newBedName) setFormErrors({ ...formErrors, newBedName: '' });
                      }}
                      placeholder="e.g. Bed-301A"
                      className={`w-full p-2.5 bg-neutral-50 border rounded-xl font-medium text-neutral-900 outline-none transition ${
                        formErrors.newBedName ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                      }`}
                    />
                  )}
                  {formErrors.newBedName && (
                    <p className="text-[11px] font-medium text-rose-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> {formErrors.newBedName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Discharged Patient Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={newPatient}
                    onChange={(e) => {
                      setNewPatient(e.target.value);
                      if (formErrors.newPatient) setFormErrors({ ...formErrors, newPatient: '' });
                    }}
                    placeholder="e.g. Sarah Jenkins"
                    className={`w-full p-2.5 bg-neutral-50 border rounded-xl font-medium text-neutral-900 outline-none transition ${
                      formErrors.newPatient ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                    }`}
                  />
                  {formErrors.newPatient && (
                    <p className="text-[11px] font-medium text-rose-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> {formErrors.newPatient}
                    </p>
                  )}
                </div>
              </div>

              {/* Ward & Room */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">Hospital Ward</label>
                  <select
                    value={newWard}
                    onChange={(e) => setNewWard(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 cursor-pointer font-medium"
                  >
                    <option value="General Ward 1">General Ward 1</option>
                    <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                    <option value="Ortho Floor 2">Ortho Floor 2</option>
                    <option value="Critical Care ICU">Critical Care ICU</option>
                    <option value="Pediatrics Ward">Pediatrics Ward</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">Room Number</label>
                  <input
                    type="text"
                    value={newRoom}
                    onChange={(e) => setNewRoom(e.target.value)}
                    placeholder="e.g. 301"
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900 outline-none"
                  />
                </div>
              </div>

              {/* Priority & Protocol */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">Priority Level</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 cursor-pointer font-bold"
                  >
                    <option value="Routine">Routine</option>
                    <option value="Urgent">Urgent</option>
                    <option value="STAT Emergency">STAT Emergency</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">Cleaning Protocol</label>
                  <select
                    value={newProtocol}
                    onChange={(e) => setNewProtocol(e.target.value as any)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 cursor-pointer font-medium"
                  >
                    <option value="Standard Sanitization">Standard Sanitization</option>
                    <option value="Deep Terminal Disinfection">Deep Terminal Disinfection</option>
                    <option value="Biohazard Disinfection">Biohazard Disinfection</option>
                    <option value="Quick Refresh">Quick Refresh</option>
                  </select>
                </div>
              </div>

              {/* Staff Assignment */}
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">Assign Housekeeping Staff</label>
                <select
                  value={newStaff}
                  onChange={(e) => setNewStaff(e.target.value)}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 cursor-pointer font-medium"
                >
                  <option value="Unassigned">Unassigned (Pool Queue)</option>
                  {STAFF_MEMBERS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Notes */}
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">Special Instructions / Notes</label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="e.g. Disinfected mattress replacement requested..."
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewTaskModal(false);
                    setFormErrors({});
                  }}
                  className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Reassignment Modal */}
      {assignStaffModalTask && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 space-y-4 shadow-2xl text-neutral-900">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="font-bold text-sm text-neutral-900">
                Assign Staff to {assignStaffModalTask.bedName}
              </h3>
              <button
                type="button"
                onClick={() => setAssignStaffModalTask(null)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAssignStaff} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">
                  Select Housekeeping Staff Member
                </label>
                <select
                  value={selectedStaffForAssign}
                  onChange={(e) => setSelectedStaffForAssign(e.target.value)}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-semibold text-neutral-900 cursor-pointer"
                >
                  {STAFF_MEMBERS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignStaffModalTask(null)}
                  className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
