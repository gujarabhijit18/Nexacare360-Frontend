import { useState, useEffect, useMemo } from 'react';
import { useApp } from '@/context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Search, X, Activity, Phone, Mail, Clock, MessageCircle, 
  Bell, UserCheck, Users, Heart, ShieldAlert, Edit2, Trash2, 
  MapPin, User, FileText, Eye, LayoutList, Grid, LayoutGrid
} from 'lucide-react';
import type { Patient } from '@/data/patients';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import {
  getPatientGrowthSeries,
  getGenderDistribution,
  getAgeGroupDistribution,
  getPatientCategoryBreakdown,
} from '@/utils/chartData';

interface ExtendedPatient extends Patient {
  medicalHistory?: string;
}

export function PatientsPage() {
  const { patients: initialPatients } = useApp();
  
  // Local state to manage CRUD locally to avoid modifying global AppContext
  const [patients, setPatients] = useState<ExtendedPatient[]>(() => {
    const local = localStorage.getItem('nexacare_local_patients');
    if (local) {
      try {
        return JSON.parse(local);
      } catch (e) {
        return initialPatients;
      }
    }
    return initialPatients;
  });

  // Sync state changes with localStorage
  useEffect(() => {
    localStorage.setItem('nexacare_local_patients', JSON.stringify(patients));
  }, [patients]);

  // Tab View Selection (Only Table, Card, and Grid Views)
  const [activeView, setActiveView] = useState<'table' | 'card' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [riskFilter, setRiskFilter] = useState<string>('All');
  
  // Detailed sliding drawer state
  const [selectedPatient, setSelectedPatient] = useState<ExtendedPatient | null>(null);

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string } | null>(null);

  // Form Field states
  const [name, setName] = useState('');
  const [age, setAge] = useState<number>(30);
  const [gender, setGender] = useState('Male');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [status, setStatus] = useState<Patient['status']>('Inpatient');
  const [bloodType, setBloodType] = useState('O+');
  const [room, setRoom] = useState('Ward-101');
  const [primaryDoctor, setPrimaryDoctor] = useState('Dr. Alexander Ross');
  const [heartRate, setHeartRate] = useState<number>(72);
  const [bloodPressure, setBloodPressure] = useState('120/80');
  const [temperature, setTemperature] = useState('98.6°F');
  const [oxygenLevel, setOxygenLevel] = useState<number>(98);

  // Inline forms inside detailed drawer
  const [newTimelineEvent, setNewTimelineEvent] = useState('');
  const [newPrescriptionName, setNewPrescriptionName] = useState('');
  const [newPrescriptionDosage, setNewPrescriptionDosage] = useState('');
  const [newPrescriptionFreq, setNewPrescriptionFreq] = useState('');

  // Handle Search by ID, Name, and Phone
  const filtered = patients.filter(p => {
    const term = search.toLowerCase();
    const matchSearch = 
      p.name.toLowerCase().includes(term) || 
      p.id.toLowerCase().includes(term) || 
      p.phone.toLowerCase().includes(term);
    const matchStatus = statusFilter === 'All' || p.status === statusFilter;
    const matchRisk = riskFilter === 'All' || p.aiRiskLevel === riskFilter;
    return matchSearch && matchStatus && matchRisk;
  });

  const patientGrowthData = useMemo(() => getPatientGrowthSeries(patients), [patients]);
  const genderData = useMemo(() => getGenderDistribution(patients), [patients]);
  const ageGroupData = useMemo(() => getAgeGroupDistribution(patients), [patients]);
  const categoryData = useMemo(() => getPatientCategoryBreakdown(patients), [patients]);

  // Table Data Mapping
  const tableData = filtered.map(p => ({
    id: p.id,
    name: p.name,
    age: p.age,
    gender: p.gender,
    phone: p.phone,
    status: p.status,
    room: p.room,
    doctor: p.primaryDoctor,
    risk: p.aiRiskLevel || 'low',
    lastVisit: p.lastVisit || 'May 20, 2026',
    critical: p.aiRiskLevel === 'high',
  }));

  const openAddModal = () => {
    setModalMode('add');
    setEditingPatientId(null);
    setName('');
    setAge(30);
    setGender('Male');
    setPhone('');
    setAddress('');
    setMedicalHistory('');
    setStatus('Inpatient');
    setBloodType('O+');
    setRoom('Ward-101');
    setPrimaryDoctor('Dr. Alexander Ross');
    setHeartRate(72);
    setBloodPressure('120/80');
    setTemperature('98.6°F');
    setOxygenLevel(98);
    setShowModal(true);
  };

  const openEditModal = (patient: ExtendedPatient) => {
    setModalMode('edit');
    setEditingPatientId(patient.id);
    setName(patient.name);
    setAge(patient.age);
    setGender(patient.gender);
    
    // Sanitize phone to strictly match the 10-digit 6-9 starting validation
    let cleanPhone = patient.phone.replace(/\D/g, '');
    if (cleanPhone.length === 11 && cleanPhone.startsWith('1')) {
      cleanPhone = cleanPhone.substring(1);
    }
    if (cleanPhone.length > 10) {
      cleanPhone = cleanPhone.slice(-10);
    }
    if (!['6', '7', '8', '9'].includes(cleanPhone[0])) {
      cleanPhone = '';
    }
    setPhone(cleanPhone);
    
    setAddress(patient.address);
    setMedicalHistory(patient.medicalHistory || '');
    setStatus(patient.status);
    setBloodType(patient.bloodType || 'O+');
    setRoom(patient.room || 'Ward-101');
    setPrimaryDoctor(patient.primaryDoctor || 'Dr. Alexander Ross');
    setHeartRate(patient.vitals?.heartRate || 72);
    setBloodPressure(patient.vitals?.bloodPressure || '120/80');
    setTemperature(patient.vitals?.temperature || '98.6°F');
    setOxygenLevel(patient.vitals?.oxygenLevel || 98);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) return;

    if (phone.length !== 10) {
      alert('Phone number must be exactly 10 digits starting with 6-9.');
      return;
    }

    if (modalMode === 'add') {
      const newId = `P-${1000 + patients.length + 1}`;
      const newPatient: ExtendedPatient = {
        id: newId,
        name,
        age: Number(age),
        gender,
        bloodType,
        phone,
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
        address,
        medicalHistory,
        lastVisit: new Date().toISOString().split('T')[0],
        status,
        room,
        primaryDoctor,
        vitals: {
          heartRate: Number(heartRate),
          bloodPressure,
          temperature,
          oxygenLevel: Number(oxygenLevel)
        },
        symptoms: medicalHistory ? [medicalHistory] : [],
        allergies: [],
        medications: [],
        aiRiskLevel: 'low',
        timeline: [
          { date: new Date().toISOString().split('T')[0], event: 'Registered & Medical History Recorded', type: 'admission' }
        ]
      };
      setPatients(prev => [newPatient, ...prev]);
    } else if (modalMode === 'edit' && editingPatientId) {
      setPatients(prev => prev.map(p => {
        if (p.id === editingPatientId) {
          const updated: ExtendedPatient = {
            ...p,
            name,
            age: Number(age),
            gender,
            bloodType,
            phone,
            address,
            medicalHistory,
            status,
            room,
            primaryDoctor,
            vitals: {
              heartRate: Number(heartRate),
              bloodPressure,
              temperature,
              oxygenLevel: Number(oxygenLevel)
            }
          };
          if (selectedPatient?.id === editingPatientId) {
            setSelectedPatient(updated);
          }
          return updated;
        }
        return p;
      }));
    }

    setShowModal(false);
  };

  const requestDelete = (id: string) => {
    const patient = patients.find(p => p.id === id);
    setDeleteConfirm({
      id,
      label: patient?.name ?? id,
    });
  };

  const executeConfirmedDelete = () => {
    if (!deleteConfirm) return;
    setPatients(prev => prev.filter(p => p.id !== deleteConfirm.id));
    if (selectedPatient?.id === deleteConfirm.id) {
      setSelectedPatient(null);
    }
    setDeleteConfirm(null);
  };

  // Helper to add timeline event inside detailed drawer
  const handleAddTimelineEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTimelineEvent || !selectedPatient) return;

    const updatedTimeline = [
      ...(selectedPatient.timeline || []),
      {
        date: new Date().toISOString().split('T')[0],
        event: newTimelineEvent,
        type: 'clinical'
      }
    ];

    const updatedPatient = {
      ...selectedPatient,
      timeline: updatedTimeline
    };

    setPatients(prev => prev.map(p => p.id === selectedPatient.id ? updatedPatient : p));
    setSelectedPatient(updatedPatient);
    setNewTimelineEvent('');
  };

  // Helper to add prescription/medication inside detailed drawer
  const handleAddPrescription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrescriptionName || !newPrescriptionDosage || !newPrescriptionFreq || !selectedPatient) return;

    const updatedMedications = [
      ...(selectedPatient.medications || []),
      {
        name: newPrescriptionName,
        dosage: newPrescriptionDosage,
        frequency: newPrescriptionFreq
      }
    ];

    const updatedPatient = {
      ...selectedPatient,
      medications: updatedMedications
    };

    setPatients(prev => prev.map(p => p.id === selectedPatient.id ? updatedPatient : p));
    setSelectedPatient(updatedPatient);
    setNewPrescriptionName('');
    setNewPrescriptionDosage('');
    setNewPrescriptionFreq('');
  };

  return (
    <div className="space-y-6 text-slate-800">
      
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Patient Registry Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">Manage, track and register patient clinical profiles</p>
        </div>

        {/* View Mode Switching Tabs (Clean Simple Style) */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-xs">
          {[
            { id: 'table', label: 'List View', icon: LayoutList },
            { id: 'card', label: 'Card View', icon: Grid },
            { id: 'grid', label: 'Grid View', icon: LayoutGrid },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  active 
                    ? 'bg-white text-cyan-600 shadow-xs border border-slate-200/50' 
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/40'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Stats Row (Clean light theme aesthetic) */}
      <BentoGrid>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><Users size={20} /></div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Total Patients</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{patients.length}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
            <div className="p-3 bg-rose-50 text-rose-600 rounded-xl"><Heart size={20} /></div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">ICU Admissions</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{patients.filter(p => p.status === 'ICU').length}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl"><ShieldAlert size={20} /></div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">High AI Risk</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{patients.filter(p => p.aiRiskLevel === 'high').length}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl"><Activity size={20} /></div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Inpatients</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{patients.filter(p => p.status === 'Inpatient').length}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

      {/* Patient Analytics Charts */}
      <BentoGrid>
        <BentoCell span={2}>
          <ChartCardShell
            title="Patient Growth"
            subtitle="Registrations by month (last visit)"
            variant="light"
            isEmpty={patientGrowthData.length === 0}
          >
            <LineAnalyticsChart
              data={patientGrowthData}
              xKey="month"
              lines={[{ dataKey: 'patients', name: 'Patients', color: '#0891b2' }]}
              variant="light"
              showLegend={false}
            />
          </ChartCardShell>
        </BentoCell>
        <BentoCell>
          <ChartCardShell
            title="Gender Distribution"
            subtitle="Patient demographics"
            variant="light"
            isEmpty={genderData.length === 0}
          >
            <PieAnalyticsChart data={genderData} variant="light" donut />
          </ChartCardShell>
        </BentoCell>
        <BentoCell>
          <ChartCardShell
            title="Age Groups"
            subtitle="Population by age bracket"
            variant="light"
            isEmpty={ageGroupData.every((d) => d.count === 0)}
          >
            <BarAnalyticsChart
              data={ageGroupData}
              xKey="group"
              bars={[{ dataKey: 'count', name: 'Patients', color: '#3b82f6' }]}
              variant="light"
              showLegend={false}
            />
          </ChartCardShell>
        </BentoCell>
        <BentoCell>
          <ChartCardShell
            title="Patient Categories"
            subtitle="Status breakdown"
            variant="light"
            isEmpty={categoryData.length === 0}
          >
            <PieAnalyticsChart data={categoryData} variant="light" donut />
          </ChartCardShell>
        </BentoCell>
      </BentoGrid>

      {/* Global Filter Bar */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input 
            className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400" 
            placeholder="Search by ID, name, or phone..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
          />
        </div>
        <select 
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-cyan-500" 
          value={statusFilter} 
          onChange={e => setStatusFilter(e.target.value)}
        >
          {['All', 'ICU', 'Inpatient', 'Outpatient', 'Discharged'].map(s => <option key={s} value={s}>{s} Status</option>)}
        </select>
        <select 
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-cyan-500" 
          value={riskFilter} 
          onChange={e => setRiskFilter(e.target.value)}
        >
          {['All', 'low', 'medium', 'high'].map(s => <option key={s} value={s}>Risk: {s}</option>)}
        </select>
        <Button onClick={openAddModal} className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto">
          <Plus size={14} className="mr-1" /> Add Patient
        </Button>
      </div>

      {/* Dynamic Views Switcher */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          
          {/* ==================== 1. LIST VIEW (TABLE) ==================== */}
          {activeView === 'table' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <AISmartTable
                title=""
                columns={[
                  { key: 'id', label: 'ID' },
                  { key: 'name', label: 'Name' },
                  { key: 'age', label: 'Age' },
                  { key: 'gender', label: 'Gender' },
                  { key: 'phone', label: 'Phone' },
                  { 
                    key: 'status', 
                    label: 'Status', 
                    render: (r) => (
                      <Badge 
                        variant={
                          r.status === 'ICU' 
                            ? 'destructive' 
                            : r.status === 'Inpatient' 
                            ? 'secondary' 
                            : r.status === 'Outpatient'
                            ? 'secondary'
                            : 'success'
                        }
                      >
                        {String(r.status)}
                      </Badge>
                    ) 
                  },
                  { key: 'room', label: 'Room' },
                  { key: 'doctor', label: 'Doctor' },
                  { 
                    key: 'risk', 
                    label: 'AI Risk', 
                    render: (r) => (
                      <Badge variant={r.risk === 'high' ? 'destructive' : r.risk === 'medium' ? 'warning' : 'success'}>
                        {String(r.risk)}
                      </Badge>
                    ) 
                  },
                  { key: 'lastVisit', label: 'Last Visit' },
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => {
                      const fullPatient = patients.find(p => p.id === r.id);
                      return (
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => fullPatient && setSelectedPatient(fullPatient)} 
                            className="p-1 text-slate-500 hover:text-cyan-600 hover:bg-slate-100 rounded-md transition"
                            title="View Detail"
                          >
                            <Eye size={14} />
                          </button>
                          <button 
                            onClick={() => fullPatient && openEditModal(fullPatient)} 
                            className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded-md transition"
                            title="Edit Patient"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button 
                            onClick={() => requestDelete(String(r.id))} 
                            className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-md transition"
                            title="Delete Patient"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    }
                  }
                ]}
                data={tableData}
                aiBadgeKey="critical"
              />
            </div>
          )}

          {/* ==================== 2. CARD VIEW ==================== */}
          {activeView === 'card' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filtered.map(patient => (
                <div key={patient.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between hover:border-cyan-500/50 hover:shadow-md transition-all duration-300 group">
                  <div>
                    {/* Header and status */}
                    <div className="flex justify-between items-start">
                      <img 
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(patient.name)}&background=e0f2fe&color=0369a1`} 
                        alt="" 
                        className="h-11 w-11 rounded-xl border border-slate-100" 
                      />
                      <Badge variant={patient.status === 'ICU' ? 'destructive' : patient.status === 'Inpatient' ? 'secondary' : 'success'}>
                        {patient.status}
                      </Badge>
                    </div>

                    <div className="mt-3">
                      <h3 className="font-bold text-slate-800 text-sm leading-snug">{patient.name}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">{patient.id} · {patient.age} Yrs · {patient.gender}</p>
                    </div>

                    {/* Vitals Summary / Contact details */}
                    <div className="space-y-1.5 text-xs text-slate-600 pt-3 mt-3 border-t border-slate-100">
                      <p className="flex items-center gap-1.5"><Phone size={12} className="text-slate-400" /> {patient.phone}</p>
                      <p className="flex items-center gap-1.5"><User size={12} className="text-slate-400" /> {patient.primaryDoctor}</p>
                      <p className="flex items-center gap-1.5"><MapPin size={12} className="text-slate-400" /> {patient.room}</p>
                    </div>
                  </div>

                  {/* Footer details */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] text-slate-400 font-bold block uppercase">AI Risk</span>
                      <Badge variant={patient.aiRiskLevel === 'high' ? 'destructive' : patient.aiRiskLevel === 'medium' ? 'warning' : 'success'}>
                        {patient.aiRiskLevel || 'low'}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => setSelectedPatient(patient)}
                        className="p-1.5 text-slate-500 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition"
                      >
                        <Eye size={13} />
                      </button>
                      <button 
                        onClick={() => openEditModal(patient)}
                        className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-slate-50 rounded-lg transition"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button 
                        onClick={() => requestDelete(patient.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {filtered.length === 0 && (
                <div className="col-span-full text-center py-12 text-slate-400 italic">No patients found.</div>
              )}
            </div>
          )}

          {/* ==================== 3. GRID VIEW ==================== */}
          {activeView === 'grid' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {filtered.map(patient => (
                <div key={patient.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex gap-4 hover:shadow-xs transition duration-200 group">
                  <div className="flex flex-col items-center">
                    <img 
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(patient.name)}&background=e0f2fe&color=0369a1`} 
                      alt="" 
                      className="h-12 w-12 rounded-xl border border-slate-100" 
                    />
                    <span className="text-[10px] text-slate-400 font-bold mt-1.5">{patient.id}</span>
                  </div>

                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <h4 className="font-bold text-slate-800 text-sm leading-tight">{patient.name}</h4>
                        <Badge variant={patient.status === 'ICU' ? 'destructive' : patient.status === 'Inpatient' ? 'secondary' : 'success'}>
                          {patient.status}
                        </Badge>
                      </div>
                      <p className="text-slate-500 text-xs mt-1">Room {patient.room} · Doc {patient.primaryDoctor}</p>
                      <div className="flex gap-2 items-center mt-2">
                        <span className="text-[9px] text-slate-400 font-bold uppercase">Risk:</span>
                        <Badge variant={patient.aiRiskLevel === 'high' ? 'destructive' : patient.aiRiskLevel === 'medium' ? 'warning' : 'success'}>
                          {patient.aiRiskLevel || 'low'}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 mt-3 pt-2 border-t border-slate-100">
                      <button 
                        onClick={() => setSelectedPatient(patient)}
                        className="p-1 text-slate-500 hover:text-cyan-600 hover:bg-slate-50 rounded-md transition"
                      >
                        <Eye size={13} />
                      </button>
                      <button 
                        onClick={() => openEditModal(patient)}
                        className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-50 rounded-md transition"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button 
                        onClick={() => requestDelete(patient.id)}
                        className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-50 rounded-md transition"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {filtered.length === 0 && (
                <div className="col-span-full text-center py-12 text-slate-400 italic">No patients found.</div>
              )}
            </div>
          )}

        </motion.div>
      </AnimatePresence>

      {/* ==================== DETAILED DRAWER (SLIDING SIDE PANEL) ==================== */}
      <AnimatePresence>
        {selectedPatient && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setSelectedPatient(null)} />
            
            <motion.div initial={{ x: 450 }} animate={{ x: 0 }} exit={{ x: 450 }} className="relative w-full max-w-lg h-full bg-white border-l border-slate-200 p-6 overflow-y-auto shadow-2xl flex flex-col gap-5 text-slate-800">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => openEditModal(selectedPatient)}
                    className="border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button 
                    size="sm" 
                    variant="destructive" 
                    onClick={() => requestDelete(selectedPatient.id)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                  >
                    <Trash2 size={12} className="mr-1" /> Delete
                  </Button>
                </div>
                <button onClick={() => setSelectedPatient(null)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition">
                  <X size={18} />
                </button>
              </div>

              {/* Bio Profile */}
              <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <img 
                  src={`https://ui-avatars.com/api/?name=${encodeURIComponent(selectedPatient.name)}&background=e0f2fe&color=0369a1`} 
                  alt="" 
                  className="h-14 w-14 rounded-xl border border-slate-200" 
                />
                <div>
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">{selectedPatient.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedPatient.id} · Age {selectedPatient.age} · {selectedPatient.gender}</p>
                  <div className="mt-1.5 flex gap-1.5">
                    <Badge variant="secondary">{selectedPatient.status}</Badge>
                    {selectedPatient.bloodType && <Badge variant="secondary">{selectedPatient.bloodType}</Badge>}
                  </div>
                </div>
              </div>

              {/* Vitals Summary */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Live Vitals</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] text-slate-500 font-bold uppercase">Heart Rate</p>
                    <p className="text-xs font-bold text-cyan-600 mt-0.5">{selectedPatient.vitals?.heartRate || '--'} bpm</p>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] text-slate-500 font-bold uppercase">BP Systolic</p>
                    <p className="text-xs font-bold text-emerald-600 mt-0.5">{selectedPatient.vitals?.bloodPressure || '--'}</p>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] text-slate-500 font-bold uppercase">Oxygen SpO2</p>
                    <p className="text-xs font-bold text-amber-600 mt-0.5">{selectedPatient.vitals?.oxygenLevel || '--'}%</p>
                  </div>
                </div>
              </div>

              {/* Medical notes */}
              {selectedPatient.medicalHistory && (
                <div className="space-y-1.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1"><FileText size={11} /> Diagnoses & Notes</h4>
                  <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed whitespace-pre-line">
                    {selectedPatient.medicalHistory}
                  </p>
                </div>
              )}

              {/* Medical History Timeline */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1"><Clock size={11} /> Activity & Timeline Log</h4>
                
                {selectedPatient.timeline && selectedPatient.timeline.length > 0 ? (
                  <ul className="space-y-3 border-l border-slate-200 pl-4 ml-1.5 max-h-36 overflow-y-auto">
                    {selectedPatient.timeline.map((t, i) => (
                      <li key={i} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-300 border border-white" />
                        <p className="text-[9px] text-slate-400">{t.date}</p>
                        <p className="text-xs text-slate-700 leading-snug">{t.event}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-400 italic">No events logged.</p>
                )}

                <form onSubmit={handleAddTimelineEvent} className="flex gap-2 pt-1">
                  <Input 
                    placeholder="Log clinical event or update..." 
                    value={newTimelineEvent}
                    onChange={e => setNewTimelineEvent(e.target.value)}
                    className="flex-1 text-xs bg-slate-50 border-slate-200"
                    required
                  />
                  <Button type="submit" size="sm" className="bg-slate-800 hover:bg-slate-900 text-white text-xs">Add</Button>
                </form>
              </div>

              {/* Prescriptions */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1"><Activity size={11} /> Prescriptions</h4>
                
                {selectedPatient.medications && selectedPatient.medications.length > 0 ? (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {selectedPatient.medications.map((med, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-xl border border-slate-100">
                        <div>
                          <p className="text-xs font-bold text-slate-800">{med.name}</p>
                          <p className="text-[10px] text-slate-500">{med.dosage} · {med.frequency}</p>
                        </div>
                        <Badge variant="secondary">Active</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No active prescriptions.</p>
                )}

                <form onSubmit={handleAddPrescription} className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <p className="text-[9px] font-bold text-slate-400 uppercase">New Medication</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Input 
                      placeholder="Medication Name" 
                      value={newPrescriptionName}
                      onChange={e => setNewPrescriptionName(e.target.value)}
                      className="text-xs bg-white border-slate-200"
                      required
                    />
                    <Input 
                      placeholder="Dosage" 
                      value={newPrescriptionDosage}
                      onChange={e => setNewPrescriptionDosage(e.target.value)}
                      className="text-xs bg-white border-slate-200"
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Frequency (e.g. Once daily)" 
                      value={newPrescriptionFreq}
                      onChange={e => setNewPrescriptionFreq(e.target.value)}
                      className="flex-1 text-xs bg-white border-slate-200"
                      required
                    />
                    <Button type="submit" size="sm" className="bg-slate-800 hover:bg-slate-900 text-white text-xs">Prescribe</Button>
                  </div>
                </form>
              </div>

              {/* Footer info */}
              <div className="mt-auto pt-4 border-t border-slate-100 text-xs text-slate-400 space-y-1.5">
                <p className="flex items-center gap-1.5"><Phone size={12} /> {selectedPatient.phone}</p>
                <p className="flex items-center gap-1.5"><MapPin size={12} /> {selectedPatient.address || 'NexaCare Health District'}</p>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== REGISTER & UPDATE MODAL ==================== */}
      <AnimatePresence>
        {showModal && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <User className="text-cyan-600" />
                  {modalMode === 'add' ? 'Register New Patient' : 'Update Patient Record'}
                </h3>
                <button onClick={() => setShowModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                
                {/* Form Fields Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Full Name *</label>
                    <Input 
                      placeholder="e.g. John Doe" 
                      value={name} 
                      onChange={e => setName(e.target.value)} 
                      required 
                      className="bg-slate-50 border-slate-200 text-slate-800 focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Phone Number *</label>
                    <Input 
                      type="tel"
                      placeholder="e.g. 9876543210" 
                      value={phone} 
                      onChange={e => {
                        const val = e.target.value;
                        const digits = val.replace(/\D/g, '');
                        if (digits.length > 0) {
                          const firstDigit = digits[0];
                          if (!['6', '7', '8', '9'].includes(firstDigit)) {
                            return;
                          }
                        }
                        if (digits.length <= 10) {
                          setPhone(digits);
                        }
                      }} 
                      required 
                      className={`bg-slate-50 border-slate-200 text-slate-800 focus:border-cyan-500 ${
                        phone && phone.length !== 10 ? 'border-rose-300 focus:border-rose-500' : ''
                      }`}
                    />
                    {phone && phone.length < 10 && (
                      <p className="text-[10px] text-rose-500 mt-1">Must be a 10-digit number starting with 6-9 (currently {phone.length}/10 digits)</p>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Age</label>
                    <Input 
                      type="number" 
                      placeholder="Age" 
                      value={age} 
                      onChange={e => setAge(Number(e.target.value))} 
                      className="bg-slate-50 border-slate-200 text-slate-800 focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Gender</label>
                    <select 
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-cyan-500" 
                      value={gender} 
                      onChange={e => setGender(e.target.value)}
                    >
                      {['Male', 'Female', 'Other'].map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Blood Type</label>
                    <select 
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-cyan-500" 
                      value={bloodType} 
                      onChange={e => setBloodType(e.target.value)}
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Status</label>
                    <select 
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-cyan-500" 
                      value={status} 
                      onChange={e => setStatus(e.target.value as Patient['status'])}
                    >
                      {['Inpatient', 'Outpatient', 'ICU', 'Discharged'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Assigned Room</label>
                    <Input 
                      placeholder="e.g. Ward-302" 
                      value={room} 
                      onChange={e => setRoom(e.target.value)} 
                      className="bg-slate-50 border-slate-200 text-slate-800 focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Primary Doctor</label>
                    <Input 
                      placeholder="Dr. Alexander Ross" 
                      value={primaryDoctor} 
                      onChange={e => setPrimaryDoctor(e.target.value)} 
                      className="bg-slate-50 border-slate-200 text-slate-800 focus:border-cyan-500"
                    />
                  </div>
                </div>

                {/* Vitals Form Grid */}
                <div className="border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Vitals Limits</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Heart Rate (bpm)</label>
                      <Input 
                        type="number" 
                        value={heartRate} 
                        onChange={e => setHeartRate(Number(e.target.value))} 
                        className="text-xs bg-slate-50 border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Blood Pressure</label>
                      <Input 
                        placeholder="120/80" 
                        value={bloodPressure} 
                        onChange={e => setBloodPressure(e.target.value)} 
                        className="text-xs bg-slate-50 border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Temp (°F)</label>
                      <Input 
                        placeholder="98.6°F" 
                        value={temperature} 
                        onChange={e => setTemperature(e.target.value)} 
                        className="text-xs bg-slate-50 border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Oxygen SpO2 (%)</label>
                      <Input 
                        type="number" 
                        value={oxygenLevel} 
                        onChange={e => setOxygenLevel(Number(e.target.value))} 
                        className="text-xs bg-slate-50 border-slate-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Address & Medical History fields */}
                <div className="space-y-4 border-t border-slate-100 pt-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Home Address</label>
                    <Input 
                      placeholder="e.g. 742 Evergreen Terrace, Springfield" 
                      value={address} 
                      onChange={e => setAddress(e.target.value)} 
                      className="bg-slate-50 border-slate-200 text-slate-800 focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Medical History Notes / Diagnosis Summary</label>
                    <textarea 
                      rows={3}
                      placeholder="Describe primary complaints, chronic diseases, allergy flags, or surgical background details..."
                      value={medicalHistory} 
                      onChange={e => setMedicalHistory(e.target.value)} 
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm text-slate-800 focus:outline-none focus:border-cyan-500 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
                  <Button type="button" variant="secondary" className="px-6 border-slate-200" onClick={() => setShowModal(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" className="px-6 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold shadow-xs">
                    {modalMode === 'add' ? 'Register Patient' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete patient record?"
        description="This will permanently remove the patient record and associated local data. This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete patient"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
