import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Search, X, Activity, Phone, Mail, Clock, Edit2, Trash2, 
  User, Building, LayoutList, Grid, Calendar, CheckCircle2, ChevronRight,
  UserCheck, Shield, Bookmark, MapPin, Check
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';

// Department Interface
interface Department {
  department_id: string; // PK
  department_name: string;
}

// Doctor/Staff Interface
interface DoctorStaff {
  doctor_id: string; // PK
  name: string;
  specialization: string;
  phone: string;
  email: string;
  department_id: string; // FK
  role: 'Doctor' | 'Nurse' | 'Reception' | 'Accountant' | 'Pharmacy' | 'Lab';
  shift: string; // e.g. "07:00 - 15:00"
  status: 'on-duty' | 'off-duty' | 'break';
  availability: string[]; // e.g. ["Mon", "Tue", "Wed"]
}

const STAFF_ROLES: DoctorStaff['role'][] = ['Nurse', 'Reception', 'Accountant', 'Pharmacy', 'Lab'];

export function StaffManagementPage() {
  const isDoctorPage = false;
  const pageBg = 'bg-emerald-50';
  const pageTitle = 'Staff Management';
  const pageSubtitle = 'Admin Portal • Manage nurses, admin, lab and support staff';
  const totalCountLabel = 'Total Staff';
  const roleOptions: DoctorStaff['role'][] = STAFF_ROLES;
  // ----------------------------------------------------
  // Initial Demo Data
  // ----------------------------------------------------
  const initialDepartments: Department[] = [
    { department_id: 'DEP-101', department_name: 'Cardiology' },
    { department_id: 'DEP-102', department_name: 'ICU & Critical Care' },
    { department_id: 'DEP-103', department_name: 'Emergency' },
    { department_id: 'DEP-104', department_name: 'Pediatrics' },
    { department_id: 'DEP-105', department_name: 'Neurology' },
    { department_id: 'DEP-106', department_name: 'General Ward' },
    { department_id: 'DEP-107', department_name: 'Front Desk & Admin' }
  ];

  const initialDoctorsStaff: DoctorStaff[] = [
    {
      doctor_id: 'DOC-001',
      name: 'Dr. Alexander Ross',
      specialization: 'Interventional Cardiology',
      phone: '9876543210',
      email: 'ross@nexacare.ai',
      department_id: 'DEP-101',
      role: 'Doctor',
      shift: '07:00 - 15:00',
      status: 'on-duty',
      availability: ['Mon', 'Tue', 'Wed', 'Thu']
    },
    {
      doctor_id: 'STF-001',
      name: 'Nurse Clara Oswald',
      specialization: 'Critical Care & Emergency',
      phone: '8765432109',
      email: 'clara@nexacare.ai',
      department_id: 'DEP-102',
      role: 'Nurse',
      shift: '07:00 - 19:00',
      status: 'on-duty',
      availability: ['Mon', 'Wed', 'Fri']
    },
    {
      doctor_id: 'STF-002',
      name: 'Emily Watson',
      specialization: 'Patient Coordination',
      phone: '7654321098',
      email: 'emily@nexacare.ai',
      department_id: 'DEP-107',
      role: 'Reception',
      shift: '08:00 - 16:00',
      status: 'on-duty',
      availability: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    },
    {
      doctor_id: 'DOC-002',
      name: 'Dr. Sarah Vance',
      specialization: 'Emergency Medicine',
      phone: '9123456789',
      email: 'sarah@nexacare.ai',
      department_id: 'DEP-103',
      role: 'Doctor',
      shift: '15:00 - 23:00',
      status: 'break',
      availability: ['Tue', 'Thu', 'Sat', 'Sun']
    },
    {
      doctor_id: 'STF-003',
      name: 'James Miller',
      specialization: 'Pediatric Care',
      phone: '8123456789',
      email: 'james@nexacare.ai',
      department_id: 'DEP-104',
      role: 'Nurse',
      shift: '19:00 - 07:00',
      status: 'on-duty',
      availability: ['Wed', 'Thu', 'Fri', 'Sat']
    },
    {
      doctor_id: 'STF-004',
      name: 'Christian Bale',
      specialization: 'Medical Billing',
      phone: '7123456789',
      email: 'christian@nexacare.ai',
      department_id: 'DEP-107',
      role: 'Accountant',
      shift: '09:00 - 17:00',
      status: 'on-duty',
      availability: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    }
  ];

  // ----------------------------------------------------
  // Persistent States
  // ----------------------------------------------------
  const [departments, setDepartments] = useState<Department[]>(() => {
    const local = localStorage.getItem('nexacare_local_departments');
    return local ? JSON.parse(local) : initialDepartments;
  });

  const [doctorsAndStaff, setDoctorsAndStaff] = useState<DoctorStaff[]>(() => {
    const local = localStorage.getItem('nexacare_local_doctors_staff');
    return local ? JSON.parse(local) : initialDoctorsStaff;
  });

  useEffect(() => {
    localStorage.setItem('nexacare_local_departments', JSON.stringify(departments));
  }, [departments]);

  useEffect(() => {
    localStorage.setItem('nexacare_local_doctors_staff', JSON.stringify(doctorsAndStaff));
  }, [doctorsAndStaff]);


  // Tab selections
  const [activeTab, setActiveTab] = useState<'staff' | 'departments' | 'schedule'>('staff');
  
  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Drawer selected staff
  const [selectedStaff, setSelectedStaff] = useState<DoctorStaff | null>(null);

  // Modals state
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'add' | 'edit'>('add');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);

  const [showDeptModal, setShowDeptModal] = useState(false);
  const [deptModalMode, setDeptModalMode] = useState<'add' | 'edit'>('add');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);

  // Staff Form fields
  const [staffIdInput, setStaffIdInput] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffSpecialization, setStaffSpecialization] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffDeptId, setStaffDeptId] = useState('');
  const [staffRole, setStaffRole] = useState<'Doctor' | 'Nurse' | 'Reception' | 'Accountant' | 'Pharmacy' | 'Lab'>('Doctor');
  const [staffShift, setStaffShift] = useState('07:00 - 15:00');
  const [staffStatus, setStaffStatus] = useState<'on-duty' | 'off-duty' | 'break'>('on-duty');
  const [staffAvailability, setStaffAvailability] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);

  // Department Form fields
  const [deptIdInput, setDeptIdInput] = useState('');
  const [deptNameInput, setDeptNameInput] = useState('');

  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'staff' | 'dept';
    id: string;
    label: string;
  } | null>(null);

  const [staffFormErrors, setStaffFormErrors] = useState<{ phone?: string; email?: string }>({});

  // Days list helper
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const getPhoneError = (number: string): string | undefined => {
    if (!number.trim()) return 'Mobile number is required.';
    if (!/^\d{10}$/.test(number)) {
      if (!/^\d+$/.test(number)) return 'Only digits allowed — no letters or symbols.';
      if (number.length < 10) return 'Enter exactly 10 digits.';
      return 'Enter exactly 10 digits.';
    }
    if (!/^[6-9]/.test(number)) return 'Number must start with 6, 7, 8, or 9 (not 1–5).';
    return undefined;
  };

  const getEmailError = (email: string): string | undefined => {
    const trimmed = email.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) return 'Enter a valid email (e.g. name@gmail.com).';
    return undefined;
  };

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    if (digits.length > 0 && !['6', '7', '8', '9'].includes(digits[0])) {
      return;
    }
    setStaffPhone(digits);
    if (staffFormErrors.phone) {
      setStaffFormErrors(prev => ({ ...prev, phone: undefined }));
    }
  };

  const handleEmailChange = (value: string) => {
    setStaffEmail(value);
    if (staffFormErrors.email) {
      setStaffFormErrors(prev => ({ ...prev, email: undefined }));
    }
  };

  // ----------------------------------------------------
  // Staff CRUD Handlers
  // ----------------------------------------------------
  const openAddStaffModal = () => {
    setStaffModalMode('add');
    setEditingStaffId(null);
    const defaultRole: DoctorStaff['role'] = isDoctorPage ? 'Doctor' : 'Nurse';
    setStaffRole(defaultRole);
    const newIdNum = doctorsAndStaff.length + 1;
    setStaffIdInput(defaultRole === 'Doctor' ? `DOC-${String(newIdNum).padStart(3, '0')}` : `STF-${String(newIdNum).padStart(3, '0')}`);
    setStaffName('');
    setStaffSpecialization('');
    setStaffPhone('');
    setStaffEmail('');
    setStaffDeptId(departments[0]?.department_id || '');
    setStaffShift('07:00 - 15:00');
    setStaffStatus('on-duty');
    setStaffAvailability(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    setStaffFormErrors({});
    setShowStaffModal(true);
  };

  const openEditStaffModal = (staff: DoctorStaff, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setStaffModalMode('edit');
    setEditingStaffId(staff.doctor_id);
    setStaffIdInput(staff.doctor_id);
    setStaffName(staff.name);
    setStaffSpecialization(staff.specialization);
    
    // clean phone if needed
    let cleanPhone = staff.phone.replace(/\D/g, '');
    if (cleanPhone.length > 10) cleanPhone = cleanPhone.slice(-10);
    setStaffPhone(cleanPhone);
    
    setStaffEmail(staff.email);
    setStaffDeptId(staff.department_id);
    setStaffRole(staff.role);
    setStaffShift(staff.shift);
    setStaffStatus(staff.status);
    setStaffAvailability(staff.availability);
    setStaffFormErrors({});
    setShowStaffModal(true);
  };

  const handleStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const phoneError = getPhoneError(staffPhone);
    const emailError = getEmailError(staffEmail);
    if (phoneError || emailError) {
      setStaffFormErrors({ phone: phoneError, email: emailError });
      return;
    }

    if (!staffName || !staffSpecialization || !staffDeptId) {
      alert('Please fill out all required fields.');
      return;
    }

    if (staffModalMode === 'add') {
      // Check duplicate ID
      if (doctorsAndStaff.some(d => d.doctor_id.toLowerCase() === staffIdInput.toLowerCase())) {
        alert('Doctor/Staff ID already exists. Please use a unique ID.');
        return;
      }
      const newStaff: DoctorStaff = {
        doctor_id: staffIdInput || `STF-${Date.now().toString().slice(-3)}`,
        name: staffName,
        specialization: staffSpecialization,
        phone: staffPhone,
        email: staffEmail.trim(),
        department_id: staffDeptId,
        role: staffRole,
        shift: staffShift,
        status: staffStatus,
        availability: staffAvailability
      };
      setDoctorsAndStaff(prev => [...prev, newStaff]);
    } else {
      setDoctorsAndStaff(prev => prev.map(s => {
        if (s.doctor_id === editingStaffId) {
          const updated = {
            ...s,
            name: staffName,
            specialization: staffSpecialization,
            phone: staffPhone,
            email: staffEmail.trim(),
            department_id: staffDeptId,
            role: staffRole,
            shift: staffShift,
            status: staffStatus,
            availability: staffAvailability
          };
          if (selectedStaff?.doctor_id === editingStaffId) {
            setSelectedStaff(updated);
          }
          return updated;
        }
        return s;
      }));
    }
    setShowStaffModal(false);
  };

  const requestStaffDelete = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const staff = doctorsAndStaff.find(s => s.doctor_id === id);
    setDeleteConfirm({
      type: 'staff',
      id,
      label: staff?.name ?? id,
    });
  };

  const executeConfirmedDelete = () => {
    if (!deleteConfirm) return;

    if (deleteConfirm.type === 'staff') {
      setDoctorsAndStaff(prev => prev.filter(s => s.doctor_id !== deleteConfirm.id));
      if (selectedStaff?.doctor_id === deleteConfirm.id) {
        setSelectedStaff(null);
      }
    } else {
      setDepartments(prev => prev.filter(d => d.department_id !== deleteConfirm.id));
    }

    setDeleteConfirm(null);
  };

  // Toggle availability days helper
  const handleDayToggle = (day: string) => {
    setStaffAvailability(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  // ----------------------------------------------------
  // Department CRUD Handlers
  // ----------------------------------------------------
  const openAddDeptModal = () => {
    setDeptModalMode('add');
    setEditingDeptId(null);
    setDeptIdInput(`DEP-${101 + departments.length}`);
    setDeptNameInput('');
    setShowDeptModal(true);
  };

  const openEditDeptModal = (dept: Department) => {
    setDeptModalMode('edit');
    setEditingDeptId(dept.department_id);
    setDeptIdInput(dept.department_id);
    setDeptNameInput(dept.department_name);
    setShowDeptModal(true);
  };

  const handleDeptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptNameInput || !deptIdInput) return;

    if (deptModalMode === 'add') {
      if (departments.some(d => d.department_id.toLowerCase() === deptIdInput.toLowerCase())) {
        alert('Department ID already exists. Please use a unique ID.');
        return;
      }
      const newDept: Department = {
        department_id: deptIdInput,
        department_name: deptNameInput
      };
      setDepartments(prev => [...prev, newDept]);
    } else {
      setDepartments(prev => prev.map(d => d.department_id === editingDeptId ? { ...d, department_name: deptNameInput } : d));
    }
    setShowDeptModal(false);
  };

  const requestDeptDelete = (id: string) => {
    const staffCount = doctorsAndStaff.filter(s => s.department_id === id).length;
    if (staffCount > 0) {
      alert(`Cannot delete department. There are currently ${staffCount} staff members assigned to it. Reassign them first.`);
      return;
    }
    const dept = departments.find(d => d.department_id === id);
    setDeleteConfirm({
      type: 'dept',
      id,
      label: dept?.department_name ?? id,
    });
  };

  // ----------------------------------------------------
  // Filtered Lists & KPIs
  // ----------------------------------------------------
  const scopedList = isDoctorPage
    ? doctorsAndStaff.filter((s) => s.role === 'Doctor')
    : doctorsAndStaff.filter((s) => s.role !== 'Doctor');

  const filteredDoctorsStaff = scopedList.filter(staff => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      staff.name.toLowerCase().includes(query) ||
      staff.doctor_id.toLowerCase().includes(query) ||
      staff.specialization.toLowerCase().includes(query) ||
      staff.phone.includes(query) ||
      staff.email.toLowerCase().includes(query);

    const matchesRole = roleFilter === 'All' || staff.role === roleFilter;
    const matchesDept = deptFilter === 'All' || staff.department_id === deptFilter;
    const matchesStatus = statusFilter === 'All' || staff.status === statusFilter;

    return matchesSearch && matchesRole && matchesDept && matchesStatus;
  });

  const totalCliniciansOnDuty = scopedList.filter(s => s.status === 'on-duty').length;
  const breakClinicians = scopedList.filter(s => s.status === 'break').length;

  return (
    <div className={`min-h-full space-y-6 ${pageBg} p-4 md:p-6 text-slate-800`}>
      
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            {pageTitle}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {pageSubtitle}
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
          {[
            { id: 'staff', label: 'Roster Directory', icon: UserCheck },
            { id: 'departments', label: 'Departments', icon: Building },
            { id: 'schedule', label: 'Duty Schedule', icon: Calendar },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  active 
                    ? 'bg-white text-cyan-600 shadow-sm border border-slate-200/50' 
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI metrics row */}
      <BentoGrid>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><UserCheck size={20} /></div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{totalCountLabel}</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{scopedList.length}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl"><CheckCircle2 size={20} /></div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">On-Duty Today</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{totalCliniciansOnDuty}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl"><Clock size={20} /></div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">On Active Break</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{breakClinicians}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl"><Building size={20} /></div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Active Departments</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{departments.length}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

      {/* ======================================================================
          TAB 1: STAFF ROSTER DIRECTORY
          ====================================================================== */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input 
                className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400" 
                placeholder={isDoctorPage ? 'Search doctors by ID, name, specialty, email...' : 'Search staff by ID, name, role, email...'} 
                value={searchQuery} 
                onChange={e => setSearchQuery(e.target.value)} 
              />
            </div>
            
            {!isDoctorPage && (
              <select 
                className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500" 
                value={roleFilter} 
                onChange={e => setRoleFilter(e.target.value)}
              >
                <option value="All">All Roles</option>
                {STAFF_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            )}

            <select 
              className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500" 
              value={deptFilter} 
              onChange={e => setDeptFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {departments.map(d => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
            </select>

            <select 
              className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500" 
              value={statusFilter} 
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="on-duty">On Duty</option>
              <option value="off-duty">Off Duty</option>
              <option value="break">On Break</option>
            </select>

            <Button onClick={openAddStaffModal} className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto">
              <Plus size={14} className="mr-1" /> {isDoctorPage ? 'Add Doctor' : 'Add Staff Member'}
            </Button>
          </div>

          {/* Grid Cards of Staff */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDoctorsStaff.map(staff => {
              const dept = departments.find(d => d.department_id === staff.department_id);
              return (
                <div 
                  key={staff.doctor_id} 
                  onClick={() => setSelectedStaff(staff)}
                  className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-cyan-500/40 hover:shadow-md transition-all duration-300 group cursor-pointer relative"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="h-12 w-12 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold text-sm shrink-0 border border-cyan-100">
                        {staff.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">{staff.name}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">{staff.doctor_id} • {staff.role}</p>
                      </div>
                    </div>

                    <Badge 
                      variant={
                        staff.status === 'on-duty' 
                          ? 'success' 
                          : staff.status === 'break' 
                          ? 'warning' 
                          : 'secondary'
                      }
                      className="capitalize"
                    >
                      {staff.status.replace('-', ' ')}
                    </Badge>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2"><Building size={12} className="text-slate-400 shrink-0" /> <span className="font-medium text-slate-800">{dept?.department_name || 'Unassigned'}</span></p>
                    <p className="flex items-center gap-2"><Bookmark size={12} className="text-slate-400 shrink-0" /> <span>{staff.specialization || 'Clinical Generalist'}</span></p>
                    <p className="flex items-center gap-2"><Phone size={12} className="text-slate-400 shrink-0" /> <span>{staff.phone}</span></p>
                    <p className="flex items-center gap-2"><Mail size={12} className="text-slate-400 shrink-0" /> <span className="truncate">{staff.email}</span></p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock size={12} />
                      <span>{staff.shift}</span>
                    </div>

                    <div className="flex gap-1">
                      <button 
                        onClick={(e) => openEditStaffModal(staff, e)}
                        className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition"
                        title="Edit Details"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button 
                        onClick={(e) => requestStaffDelete(staff.doctor_id, e)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition"
                        title="Delete Profile"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredDoctorsStaff.length === 0 && (
              <div className="col-span-full text-center py-16 bg-white border border-dashed border-slate-200 rounded-2xl text-slate-400">
                <Search size={36} className="mx-auto text-slate-300 mb-2" />
                <p className="italic">No roster members match your filters.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================
          TAB 2: DEPARTMENTS MANAGEMENT
          ====================================================================== */}
      {activeTab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Departments List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg text-slate-900">Active Departments</h3>
              <Button onClick={openAddDeptModal} className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-1.5 px-3">
                <Plus size={14} className="mr-1" /> Add Department
              </Button>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="p-4">Dept ID (PK)</th>
                    <th className="p-4">Department Name</th>
                    <th className="p-4">Clinician Count</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {departments.map(dept => {
                    const staffCount = doctorsAndStaff.filter(s => s.department_id === dept.department_id).length;
                    return (
                      <tr key={dept.department_id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4 font-mono text-cyan-600 font-bold">{dept.department_id}</td>
                        <td className="p-4 font-semibold text-slate-900">{dept.department_name}</td>
                        <td className="p-4">
                          <Badge variant="secondary" className="px-2 py-0.5">
                            {staffCount} Clinicians
                          </Badge>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-1.5">
                            <button 
                              onClick={() => openEditDeptModal(dept)}
                              className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-100 rounded-lg transition"
                              title="Edit Department"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button 
                              onClick={() => requestDeptDelete(dept.department_id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                              title="Delete Department"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Help & Analytics */}
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-[#5B2D6E]/10 to-cyan-500/10 border border-[#5B2D6E]/20 p-5 rounded-2xl">
              <h4 className="font-bold text-sm text-[#5B2D6E] flex items-center gap-1.5"><Shield size={16} /> Relational Integrity Safeguard</h4>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                NexaCare 360 enforces active relational mapping. You cannot delete an active clinical department if staff roster members are currently linked as foreign keys (FK) to it. 
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="secondary">PK: department_id</Badge>
                <Badge variant="secondary">FK: doctor_id &rarr; department_id</Badge>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
              <h4 className="font-bold text-sm text-slate-900 mb-3">Roster Distribution</h4>
              <div className="space-y-3">
                {departments.map(d => {
                  const count = doctorsAndStaff.filter(s => s.department_id === d.department_id).length;
                  const percent = doctorsAndStaff.length ? Math.round((count / doctorsAndStaff.length) * 100) : 0;
                  return (
                    <div key={d.department_id} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700">{d.department_name}</span>
                        <span className="text-slate-400">{count} ({percent}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-cyan-500 h-full rounded-full" style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          TAB 3: DUTY SCHEDULES & AVAILABILITY CALENDAR
          ====================================================================== */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Weekly Availability Matrix</h3>
              <p className="text-xs text-slate-500 mt-0.5">Toggle availability and manage shift timings directly on the roster grid.</p>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="p-4">Clinician</th>
                    <th className="p-4">Shift Hours</th>
                    {DAYS.map(d => <th key={d} className="p-4 text-center">{d}</th>)}
                    <th className="p-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {scopedList.map(staff => (
                    <tr key={staff.doctor_id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-slate-900">{staff.name}</div>
                        <div className="text-[10px] text-slate-400">{staff.role} • {staff.specialization}</div>
                      </td>
                      <td className="p-4 font-mono font-bold text-slate-500">
                        {staff.shift}
                      </td>
                      {DAYS.map(d => {
                        const isAvailable = staff.availability.includes(d);
                        return (
                          <td key={d} className="p-4 text-center">
                            <button
                              onClick={() => {
                                const newAvail = isAvailable 
                                  ? staff.availability.filter(day => day !== d)
                                  : [...staff.availability, d];
                                setDoctorsAndStaff(prev => prev.map(s => s.doctor_id === staff.doctor_id ? { ...s, availability: newAvail } : s));
                              }}
                              className={`h-7 w-7 rounded-full inline-flex items-center justify-center border transition-all ${
                                isAvailable 
                                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-600 font-bold' 
                                  : 'bg-slate-50 border-slate-200 text-slate-300 hover:border-slate-300'
                              }`}
                            >
                              {isAvailable ? <Check size={12} strokeWidth={3} /> : d[0]}
                            </button>
                          </td>
                        );
                      })}
                      <td className="p-4 text-center">
                        <select
                          value={staff.status}
                          onChange={(e) => {
                            const newStatus = e.target.value as any;
                            setDoctorsAndStaff(prev => prev.map(s => s.doctor_id === staff.doctor_id ? { ...s, status: newStatus } : s));
                          }}
                          className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <option value="on-duty">On Duty</option>
                          <option value="off-duty">Off Duty</option>
                          <option value="break">Break</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          SLIDING SIDE PANEL DRAWER (Clinician Profile details)
          ====================================================================== */}
      <AnimatePresence>
        {selectedStaff && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setSelectedStaff(null)} />
            
            <motion.div initial={{ x: 450 }} animate={{ x: 0 }} exit={{ x: 450 }} className="relative w-full max-w-md h-full bg-white border-l border-slate-200 p-6 overflow-y-auto shadow-2xl flex flex-col gap-6 text-slate-800">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-900">Roster Profile</h3>
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => openEditStaffModal(selectedStaff)}
                    className="border-slate-200 hover:bg-slate-50 text-slate-700"
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button 
                    size="sm" 
                    variant="destructive" 
                    onClick={() => requestStaffDelete(selectedStaff.doctor_id)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                  >
                    <Trash2 size={12} className="mr-1" /> Remove
                  </Button>
                  <button onClick={() => setSelectedStaff(null)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition">
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Bio details card */}
              <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center font-bold text-lg border border-slate-200 shadow-sm">
                  {selectedStaff.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">{selectedStaff.name}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">{selectedStaff.doctor_id} • {selectedStaff.role}</p>
                  <div className="mt-2 flex gap-1.5">
                    <Badge variant={selectedStaff.status === 'on-duty' ? 'success' : selectedStaff.status === 'break' ? 'warning' : 'secondary'}>
                      {selectedStaff.status.replace('-', ' ')}
                    </Badge>
                    <Badge variant="secondary">Shift: {selectedStaff.shift}</Badge>
                  </div>
                </div>
              </div>

              {/* Department assignment and FK details */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Clinical Assignments</h4>
                <div className="space-y-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Department Name:</span>
                    <span className="font-semibold text-slate-800">
                      {departments.find(d => d.department_id === selectedStaff.department_id)?.department_name || 'None Assigned'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Department ID (FK):</span>
                    <span className="font-mono font-bold text-cyan-600">{selectedStaff.department_id}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Specialization:</span>
                    <span className="font-semibold text-slate-800">{selectedStaff.specialization || 'Clinical Generalist'}</span>
                  </div>
                </div>
              </div>

              {/* Roster / Availability schedule */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5"><Calendar size={12} /> Weekly Roster Days</h4>
                <div className="grid grid-cols-7 gap-1 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  {DAYS.map(day => {
                    const isAvailable = selectedStaff.availability.includes(day);
                    return (
                      <div 
                        key={day} 
                        className={`py-2 text-center rounded-xl font-bold text-xs ${
                          isAvailable 
                            ? 'bg-cyan-500/10 text-cyan-600 border border-cyan-500/20' 
                            : 'text-slate-400 bg-slate-100'
                        }`}
                      >
                        {day}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contact info card */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Records</h4>
                <div className="space-y-2 bg-slate-50 border border-slate-100 p-4 rounded-2xl text-xs">
                  <p className="flex items-center gap-2.5"><Phone size={13} className="text-slate-400" /> <span className="font-semibold">{selectedStaff.phone}</span></p>
                  <p className="flex items-center gap-2.5"><Mail size={13} className="text-slate-400" /> <span className="font-semibold truncate">{selectedStaff.email}</span></p>
                </div>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          MODAL: ADD & EDIT STAFF ROSTER MEMBER
          ====================================================================== */}
      <AnimatePresence>
        {showStaffModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
              
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-950">
                  {staffModalMode === 'add' ? 'Add Roster Member' : 'Edit Roster Member'}
                </h3>
                <button onClick={() => setShowStaffModal(false)} className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleStaffSubmit} className="space-y-4 pt-4 text-xs">
                {/* ID and Role Row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Role Assign</label>
                    <select
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800"
                      value={staffRole}
                      disabled={isDoctorPage}
                      onChange={(e) => {
                        const newRole = e.target.value as DoctorStaff['role'];
                        setStaffRole(newRole);
                        // Auto generate ID based on role if adding
                        if (staffModalMode === 'add') {
                          const newIdNum = doctorsAndStaff.length + 1;
                          setStaffIdInput(newRole === 'Doctor' ? `DOC-${String(newIdNum).padStart(3, '0')}` : `STF-${String(newIdNum).padStart(3, '0')}`);
                        }
                      }}
                    >
                      {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">ID ({staffRole === 'Doctor' ? 'doctor_id PK' : 'staff_id PK'})</label>
                    <Input
                      className="bg-slate-50 border-slate-200 font-mono"
                      value={staffIdInput}
                      onChange={e => setStaffIdInput(e.target.value)}
                      disabled={staffModalMode === 'edit'}
                      required
                    />
                  </div>
                </div>

                {/* Name & Specialization */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Full Name</label>
                    <Input
                      placeholder="e.g. Dr. Alexander Ross"
                      value={staffName}
                      onChange={e => setStaffName(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Specialization / Role Detail</label>
                    <Input
                      placeholder="e.g. Cardiology, Billing..."
                      value={staffSpecialization}
                      onChange={e => setStaffSpecialization(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                      required
                    />
                  </div>
                </div>

                {/* Phone & Email */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Phone (10 digits, starts 6–9)</label>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="e.g. 9876543210"
                      value={staffPhone}
                      onChange={e => handlePhoneChange(e.target.value)}
                      onBlur={() => setStaffFormErrors(prev => ({ ...prev, phone: getPhoneError(staffPhone) }))}
                      maxLength={10}
                      className={`bg-slate-50 ${staffFormErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.phone && (
                      <p className="text-[10px] text-rose-600 font-medium mt-0.5">{staffFormErrors.phone}</p>
                    )}
                    {!staffFormErrors.phone && staffPhone.length > 0 && staffPhone.length < 10 && (
                      <p className="text-[10px] text-slate-400 mt-0.5">{10 - staffPhone.length} digit(s) remaining</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Email Address</label>
                    <Input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="e.g. name@gmail.com"
                      value={staffEmail}
                      onChange={e => handleEmailChange(e.target.value)}
                      onBlur={() => setStaffFormErrors(prev => ({ ...prev, email: getEmailError(staffEmail) }))}
                      className={`bg-slate-50 ${staffFormErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.email && (
                      <p className="text-[10px] text-rose-600 font-medium mt-0.5">{staffFormErrors.email}</p>
                    )}
                  </div>
                </div>

                {/* Department FK Assign & Shift */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Department Assign (department_id FK)</label>
                    <select
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800"
                      value={staffDeptId}
                      onChange={e => setStaffDeptId(e.target.value)}
                    >
                      {departments.map(dept => (
                        <option key={dept.department_id} value={dept.department_id}>
                          {dept.department_name} ({dept.department_id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Shift Roster Hours</label>
                    <select
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800"
                      value={staffShift}
                      onChange={e => setStaffShift(e.target.value)}
                    >
                      <option value="07:00 - 15:00">Morning (07:00 - 15:00)</option>
                      <option value="15:00 - 23:00">Afternoon (15:00 - 23:00)</option>
                      <option value="19:00 - 07:00">Night (19:00 - 07:00)</option>
                      <option value="09:00 - 17:00">General (09:00 - 17:00)</option>
                      <option value="07:00 - 19:00">Long Shift (07:00 - 19:00)</option>
                    </select>
                  </div>
                </div>

                {/* Status Assignment */}
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Roster Duty Status</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800"
                    value={staffStatus}
                    onChange={e => setStaffStatus(e.target.value as any)}
                  >
                    <option value="on-duty">On Duty</option>
                    <option value="off-duty">Off Duty</option>
                    <option value="break">On Break</option>
                  </select>
                </div>

                {/* Availability Checklist */}
                <div className="space-y-2">
                  <label className="font-semibold text-slate-500">Availability Days</label>
                  <p className="text-[10px] text-slate-400">Tap a day to toggle — selected days are highlighted.</p>
                  <div className="grid grid-cols-7 gap-2">
                    {DAYS.map(day => {
                      const selected = staffAvailability.includes(day);
                      return (
                        <button
                          type="button"
                          key={day}
                          onClick={() => handleDayToggle(day)}
                          aria-pressed={selected}
                          className={`min-w-0 py-2.5 rounded-xl border text-[11px] font-bold transition-all duration-200 ${
                            selected
                              ? 'bg-cyan-600 border-cyan-600 text-white shadow-md shadow-cyan-600/25 scale-[1.02]'
                              : 'bg-white border-slate-200 text-slate-500 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Submit footer */}
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button type="button" variant="outline" onClick={() => setShowStaffModal(false)} className="border-slate-200 text-slate-700">
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold">
                    {staffModalMode === 'add' ? 'Confirm Addition' : 'Save Changes'}
                  </Button>
                </div>

              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          MODAL: ADD & EDIT DEPARTMENT
          ====================================================================== */}
      <AnimatePresence>
        {showDeptModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl p-6">
              
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-950">
                  {deptModalMode === 'add' ? 'Add Department' : 'Edit Department'}
                </h3>
                <button onClick={() => setShowDeptModal(false)} className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleDeptSubmit} className="space-y-4 pt-4 text-xs">
                
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Department ID (department_id PK)</label>
                  <Input
                    placeholder="e.g. DEP-108"
                    value={deptIdInput}
                    onChange={e => setDeptIdInput(e.target.value)}
                    disabled={deptModalMode === 'edit'}
                    className="bg-slate-50 border-slate-200 font-mono"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Department Name</label>
                  <Input
                    placeholder="e.g. Oncology, Nephrology..."
                    value={deptNameInput}
                    onChange={e => setDeptNameInput(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                    required
                  />
                </div>

                {/* Submit footer */}
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button type="button" variant="outline" onClick={() => setShowDeptModal(false)} className="border-slate-200 text-slate-700">
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold">
                    {deptModalMode === 'add' ? 'Create' : 'Save Changes'}
                  </Button>
                </div>

              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title={deleteConfirm?.type === 'dept' ? 'Delete department?' : 'Remove roster member?'}
        description={
          deleteConfirm?.type === 'dept'
            ? 'This will permanently remove the department from your hospital directory. This action cannot be undone.'
            : 'This will permanently remove this doctor or staff member from the roster. This action cannot be undone.'
        }
        itemLabel={deleteConfirm?.label}
        confirmLabel={deleteConfirm?.type === 'dept' ? 'Delete department' : 'Remove member'}
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

    </div>
  );
}

