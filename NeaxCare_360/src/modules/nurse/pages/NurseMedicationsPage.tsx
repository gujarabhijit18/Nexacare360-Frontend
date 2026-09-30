import { useState, useEffect, useMemo, useCallback } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  Pill,
  AlertCircle,
  Clock,
  Search,
  Plus,
  FileText,
  ClipboardCheck,
  UserCheck,
  FileSpreadsheet,
  Trash2,
  Loader2,
} from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Pagination } from '@/components/ui/Pagination';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  listNursePrescriptionsApi,
  createNursePrescriptionApi,
  deleteNursePrescriptionApi,
  logNurseMedicationApi,
  deleteNurseMedicationLogApi,
  listNurseMedicationSchedulesApi,
  listPatientsApi,
  listDoctorsApi,
  listNursePatientsApi,
  listPrescriptionsApi,
  listMedicinesApi,
  getNurseDashboardApi,
  parseNurseId,
} from '@/api/api';

interface PatientOption {
  id: number;
  name: string;
  patientCode: string;
  room: string;
}

interface DoctorOption {
  id: number;
  name: string;
  specialization?: string;
}

export function NurseMedicationsPage() {
  const { currentUser } = useApp();
  const { toast } = useToast();

  const nurseId = parseNurseId(
    (currentUser as any)?.nurseId ||
    (currentUser as any)?.nurse_id ||
    currentUser?.dbId ||
    currentUser?.id ||
    1
  );

  // Backend Entities (Strictly Live from API)
  const [backendPatients, setBackendPatients] = useState<any[]>([]);
  const [backendDoctors, setBackendDoctors] = useState<any[]>([]);
  const [backendMedicines, setBackendMedicines] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [apiSchedules, setApiSchedules] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'schedule' | 'ehr'>('schedule');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [schedulePage, setSchedulePage] = useState(1);
  const [prescriptionPage, setPrescriptionPage] = useState(1);
  const pageSize = 20;

  // Modals
  const [showLogModal, setShowLogModal] = useState(false);
  const [showAddMedModal, setShowAddMedModal] = useState(false);
  const [selectedMedDetail, setSelectedMedDetail] = useState<any | null>(null);
  const [selectedLogDetail, setSelectedLogDetail] = useState<any | null>(null);

  // Custom Log Form State
  const [logForm, setLogForm] = useState({
    medicationId: '',
    nurseId: String(nurseId || ''),
    status: 'Administered' as 'Administered' | 'Missed',
    notes: '',
  });

  // Custom Prescription Form State
  const [prescriptionForm, setPrescriptionForm] = useState({
    patientId: '',
    medicineName: '',
    dosage: '',
    frequency: 'Twice Daily',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    doctorId: '',
    doctorName: '',
    mealTiming: 'after_food',
    timeOfDay: ['Morning', 'Night'] as string[],
    times: {
      Morning: '08:00',
      Afternoon: '13:00',
      Evening: '17:00',
      Night: '20:00',
      Bedtime: '22:00',
    } as Record<string, string>,
    durationValue: '7',
    durationUnit: 'Days',
    specialInstructions: '',
  });

  // Extract list helper to safely handle arrays or wrapped backend responses
  const unwrapList = useCallback((res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.items)) return res.data.items;
    if (Array.isArray(res.data?.data)) return res.data.data;
    if (Array.isArray(res.data?.data?.items)) return res.data.data.items;
    if (Array.isArray(res.items)) return res.items;
    if (Array.isArray(res.results)) return res.results;
    if (Array.isArray(res.result)) return res.result;
    return [];
  }, []);

  // Load real backend patients, doctors, and medicines inventory
  useEffect(() => {
    let isMounted = true;
    async function loadMetadata() {
      try {
        const [patRes, docRes, nursePatRes, medRes] = await Promise.allSettled([
          listPatientsApi({ page: 1, size: 200 }),
          listDoctorsApi({ page: 1, size: 200 }),
          listNursePatientsApi(nurseId, { page: 1, size: 100 }),
          listMedicinesApi({ page: 1, size: 200 }),
        ]);

        if (!isMounted) return;

        const patMap = new Map<number, any>();

        if (nursePatRes.status === 'fulfilled') {
          const items = unwrapList(nursePatRes.value);
          items.forEach(p => {
            const numId = Number(p.id || p.dbId || p.patient_id);
            if (numId) patMap.set(numId, p);
          });
        }

        if (patRes.status === 'fulfilled') {
          const items = unwrapList(patRes.value);
          items.forEach(p => {
            const numId = Number(p.id || p.dbId || p.patient_id);
            if (numId && !patMap.has(numId)) patMap.set(numId, p);
          });
        }

        setBackendPatients(Array.from(patMap.values()));

        if (docRes.status === 'fulfilled') {
          const docItems = unwrapList(docRes.value);
          if (docItems.length > 0) {
            setBackendDoctors(docItems);
          }
        }

        if (medRes.status === 'fulfilled') {
          const medItems = unwrapList(medRes.value);
          if (medItems.length > 0) {
            setBackendMedicines(medItems);
          }
        }
      } catch (err) {
        console.warn('Failed to load metadata in NurseMedicationsPage:', err);
      }
    }
    loadMetadata();
    return () => {
      isMounted = false;
    };
  }, [nurseId, unwrapList]);

  // Compute patient options strictly from backend data
  const patientOptions: PatientOption[] = useMemo(() => {
    const list: PatientOption[] = [];
    const seen = new Set<number>();

    backendPatients.forEach(p => {
      const numId = Number(p.id || p.dbId || p.patient_id);
      if (numId && !seen.has(numId)) {
        seen.add(numId);
        list.push({
          id: numId,
          name: p.first_name ? `${p.first_name} ${p.last_name || ''}`.trim() : (p.name || `Patient #${numId}`),
          patientCode: p.patient_code || (p.id ? `P-${p.id}` : `PAT-${numId}`),
          room: p.room || p.bed || p.ward || (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : 'Inpatient Ward'),
        });
      }
    });

    return list;
  }, [backendPatients]);

  // Compute doctor options strictly from backend data
  const doctorOptions: DoctorOption[] = useMemo(() => {
    const list: DoctorOption[] = [];
    const seen = new Set<number>();

    backendDoctors.forEach(d => {
      const numId = Number(d.id || d.dbId);
      if (numId && !seen.has(numId)) {
        seen.add(numId);
        list.push({
          id: numId,
          name: d.first_name ? `Dr. ${d.first_name} ${d.last_name || ''}`.trim() : (d.name?.startsWith('Dr.') ? d.name : `Dr. ${d.name || 'Staff'}`),
          specialization: d.specialization || d.department_name || 'General Medicine',
        });
      }
    });

    return list;
  }, [backendDoctors]);

  // Fast map of medicine ID to name strictly from backend medicines inventory
  const medicinesMap = useMemo(() => {
    const map: Record<string, string> = {};
    backendMedicines.forEach(m => {
      if (m.id) map[String(m.id)] = m.name || m.medicine_name || `Medicine #${m.id}`;
    });
    return map;
  }, [backendMedicines]);

  // Sync form defaults once live options load
  useEffect(() => {
    if (patientOptions.length > 0 && !prescriptionForm.patientId) {
      setPrescriptionForm(f => ({ ...f, patientId: String(patientOptions[0].id) }));
    }
  }, [patientOptions, prescriptionForm.patientId]);

  useEffect(() => {
    if (doctorOptions.length > 0 && !prescriptionForm.doctorId) {
      setPrescriptionForm(f => ({
        ...f,
        doctorId: String(doctorOptions[0].id),
        doctorName: doctorOptions[0].name,
      }));
    }
  }, [doctorOptions, prescriptionForm.doctorId]);

  // Generate scheduled dose records from active prescriptions
  const generateScheduleFromPrescriptions = useCallback((prescList: any[], rawSchedules: any[] = []) => {
    const schedules: any[] = [];

    prescList.forEach((p, pIdx) => {
      const prescId = p.id || pIdx + 1;
      const medCode = p.medication_id || `MED-${String(prescId).padStart(3, '0')}`;
      const patId = p.patient_id;
      const patName = p.patient_name || patientOptions.find(opt => opt.id === patId)?.name || `Patient #${patId}`;
      const patRoom = p.room || patientOptions.find(opt => opt.id === patId)?.room || 'Inpatient Ward';

      // Determine time slots
      let slots: string[] = Array.isArray(p.time_of_day) && p.time_of_day.length > 0 ? p.time_of_day : [];
      if (slots.length === 0) {
        const freqLower = String(p.frequency || '').toLowerCase();
        if (freqLower.includes('twice') || freqLower.includes('12') || freqLower.includes('bd')) {
          slots = ['Morning', 'Night'];
        } else if (freqLower.includes('three') || freqLower.includes('8') || freqLower.includes('tds')) {
          slots = ['Morning', 'Afternoon', 'Night'];
        } else if (freqLower.includes('four') || freqLower.includes('6') || freqLower.includes('q6h')) {
          slots = ['Morning', 'Afternoon', 'Evening', 'Night'];
        } else if (freqLower.includes('need') || freqLower.includes('prn')) {
          slots = ['As Needed'];
        } else {
          slots = ['Morning'];
        }
      }

      const defaultTimes: Record<string, string> = {
        Morning: '08:00 AM',
        Afternoon: '01:00 PM',
        Evening: '05:00 PM',
        Night: '08:00 PM',
        Bedtime: '10:00 PM',
        'As Needed': 'PRN',
      };

      slots.forEach((slot, sIdx) => {
        const schedTime = p.times?.[slot] || defaultTimes[slot] || '09:00 AM';
        const doseKey = `${prescId}-${slot.toLowerCase()}`;

        // Look for matching log
        const matchingLog = Array.isArray(p.logs)
          ? p.logs.find((l: any) => String(l.time_of_day_slot || '').toLowerCase() === slot.toLowerCase())
          : rawSchedules.find((s: any) => String(s.prescription_db_id || s.prescription_id) === String(prescId) && String(s.time_of_day_slot || '').toLowerCase() === slot.toLowerCase());

        const isGiven = matchingLog?.status === 'Administered' || matchingLog?.status === 'Given';
        const isMissed = matchingLog?.status === 'Missed';

        schedules.push({
          id: `sched-${doseKey}`,
          admin_id: `ADM-${String(prescId).padStart(3, '0')}-${sIdx + 1}`,
          medication_id: medCode,
          prescription_db_id: prescId,
          time_of_day_slot: slot,
          patient_id: patId,
          patientName: patName,
          room: patRoom,
          medicine_name: p.medicine_name,
          dosage: p.dosage,
          scheduledTime: schedTime,
          nurse_name: matchingLog?.nurse_name || (isGiven ? (currentUser?.name || 'Duty Nurse') : '—'),
          nurse_id: matchingLog?.nurse_id || (isGiven ? 'NUR' : '—'),
          administered_time: matchingLog?.timestamp ? new Date(matchingLog.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (isGiven ? 'Done' : '—'),
          status: isGiven ? 'Administered' : isMissed ? 'Missed' : 'Due',
          log_id: matchingLog?.id || matchingLog?.log_id,
          special_instructions: p.special_instructions,
          meal_timing: p.meal_timing,
        });
      });
    });

    return schedules;
  }, [patientOptions, currentUser]);

  // Main fetch function strictly retrieving all records from the backend
  const fetchPrescriptionsAndSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const [nursePrescRes, hospPrescRes, schedRes, nurseDashRes] = await Promise.allSettled([
        listNursePrescriptionsApi(),
        listPrescriptionsApi({ page: 1, size: 200 }),
        listNurseMedicationSchedulesApi(),
        getNurseDashboardApi(),
      ]);

      let parsedPrescriptions: any[] = [];
      const seenIds = new Set<string>();
      const seenPatientMeds = new Set<string>();

      // 1. Process Nurse Prescriptions (/api/v1/nurses/prescriptions)
      if (nursePrescRes.status === 'fulfilled') {
        const rawNursePrescs = unwrapList(nursePrescRes.value);
        rawNursePrescs.forEach((p: any, idx: number) => {
          const id = p.id || p.medication_id || idx + 1;
          const key = String(id);
          if (!seenIds.has(key)) {
            seenIds.add(key);
            const patId = Number(p.patient_id || 1);
            const matchedPat = patientOptions.find(opt => opt.id === patId);
            const medName = p.medicine_name || (p.medicine_id ? medicinesMap[String(p.medicine_id)] : '') || 'Prescribed Medicine';
            seenPatientMeds.add(`${patId}-${medName.toLowerCase().trim()}`);
            parsedPrescriptions.push({
              id,
              medication_id: p.medication_id || `MED-${String(id).padStart(3, '0')}`,
              patient_id: patId,
              patient_name: p.patient_name || matchedPat?.name || `Patient #${patId}`,
              room: matchedPat?.room || p.room || 'Inpatient Ward',
              doctor_id: Number(p.doctor_id || 1),
              doctor_name: p.doctor_name || doctorOptions.find(d => d.id === Number(p.doctor_id))?.name || 'Physician',
              medicine_name: medName,
              dosage: p.dosage || 'Standard dose',
              frequency: p.frequency || 'Once Daily',
              start_date: p.start_date || new Date().toISOString().split('T')[0],
              end_date: p.end_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
              meal_timing: p.meal_timing || 'after_food',
              time_of_day: Array.isArray(p.time_of_day) && p.time_of_day.length > 0 ? p.time_of_day : ['Morning'],
              times: p.times || { Morning: '08:00 AM' },
              duration_value: p.duration_value || '7',
              duration_unit: p.duration_unit || 'Days',
              special_instructions: p.special_instructions || '',
              logs: Array.isArray(p.logs) ? p.logs : [],
            });
          }
        });
      }

      // 2. Process Hospital / Pharmacy Prescriptions (/api/v1/pharmacy/prescriptions)
      if (hospPrescRes.status === 'fulfilled') {
        const rawHospPrescs = unwrapList(hospPrescRes.value);
        rawHospPrescs.forEach((hp: any, hpIdx: number) => {
          const patId = Number(hp.patient_id || 1);
          const matchedPat = patientOptions.find(opt => opt.id === patId);
          const docId = Number(hp.doctor_id || 1);
          const matchedDoc = doctorOptions.find(d => d.id === docId);

          if (Array.isArray(hp.items) && hp.items.length > 0) {
            hp.items.forEach((item: any, itIdx: number) => {
              const prescKey = `hosp-${hp.id || hpIdx}-${itIdx}`;
              if (!seenIds.has(prescKey)) {
                seenIds.add(prescKey);
                const medName =
                  item.medicine_name ||
                  medicinesMap[String(item.medicine_id)] ||
                  item.name ||
                  `Medicine #${item.medicine_id || itIdx + 1}`;
                seenPatientMeds.add(`${patId}-${medName.toLowerCase().trim()}`);
                parsedPrescriptions.push({
                  id: hp.id || hpIdx + 100,
                  medication_id: `MED-HP-${hp.id || hpIdx}-${itIdx + 1}`,
                  patient_id: patId,
                  patient_name: matchedPat?.name || `Patient #${patId}`,
                  room: matchedPat?.room || 'Inpatient Ward',
                  doctor_id: docId,
                  doctor_name: matchedDoc?.name || hp.doctor_name || 'Physician',
                  medicine_name: medName,
                  dosage: item.dosage || '1 dose',
                  frequency: item.frequency || 'Twice Daily',
                  start_date: hp.created_at ? hp.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
                  end_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                  meal_timing: 'after_food',
                  time_of_day: ['Morning', 'Night'],
                  times: { Morning: '08:00 AM', Night: '08:00 PM' },
                  duration_value: String(item.duration_days || '7'),
                  duration_unit: 'Days',
                  special_instructions: item.instructions || hp.instructions || '',
                  logs: [],
                });
              }
            });
          }
        });
      }

      // 3. Process Nurse Dashboard Upcoming Medications (/api/v1/nurses/dashboard)
      if (nurseDashRes.status === 'fulfilled') {
        const dashData = nurseDashRes.value?.data || nurseDashRes.value;
        const upcoming = Array.isArray(dashData?.upcoming_medications) ? dashData.upcoming_medications : [];
        upcoming.forEach((um: any, uIdx: number) => {
          const patId = Number(um.patient_id || uIdx + 1);
          const matchedPat = patientOptions.find(opt => opt.id === patId);
          const medName = um.medicine_name || 'Prescribed Medicine';
          const patientMedKey = `${patId}-${medName.toLowerCase().trim()}`;
          if (!seenPatientMeds.has(patientMedKey)) {
            seenPatientMeds.add(patientMedKey);
            const dashKey = `dash-med-${patId}-${uIdx}`;
            seenIds.add(dashKey);
            parsedPrescriptions.push({
              id: 700 + uIdx,
              medication_id: `MED-DASH-${String(700 + uIdx)}`,
              patient_id: patId,
              patient_name: um.patient_name || matchedPat?.name || `Patient #${patId}`,
              room: matchedPat?.room || 'Inpatient Ward',
              doctor_id: 1,
              doctor_name: doctorOptions[0]?.name || 'Duty Physician',
              medicine_name: medName,
              dosage: um.dosage || 'Standard dose',
              frequency: 'Twice Daily',
              start_date: new Date().toISOString().split('T')[0],
              end_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
              meal_timing: 'after_food',
              time_of_day: ['Morning', 'Night'],
              times: { Morning: um.scheduled_time || '08:00 AM', Night: '08:00 PM' },
              duration_value: '7',
              duration_unit: 'Days',
              special_instructions: 'Inpatient station scheduled medication',
              logs: [],
            });
          }
        });
      }

      // Strictly set backend data
      setMedications(parsedPrescriptions);

      const rawApiSchedules = schedRes.status === 'fulfilled' ? unwrapList(schedRes.value) : [];
      setApiSchedules(rawApiSchedules);
    } catch (err) {
      console.error('Failed to load medication/prescription data from backend API:', err);
      setMedications([]);
    } finally {
      setLoading(false);
    }
  }, [unwrapList, patientOptions, doctorOptions, medicinesMap]);

  useEffect(() => {
    fetchPrescriptionsAndSchedules();
  }, [fetchPrescriptionsAndSchedules]);

  // Generate enriched scheduled records from active prescriptions
  const enrichedMeds = useMemo(() => {
    return generateScheduleFromPrescriptions(medications, apiSchedules);
  }, [generateScheduleFromPrescriptions, medications, apiSchedules]);

  const dueCount = enrichedMeds.filter(m => m.status === 'Due').length;
  const adminCount = enrichedMeds.filter(m => m.status === 'Administered').length;
  const missedCount = enrichedMeds.filter(m => m.status === 'Missed').length;

  // Filter schedules
  const filteredSchedules = enrichedMeds.filter(m => {
    const matchSearch =
      m.patientName.toLowerCase().includes(search.toLowerCase()) ||
      m.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
      m.medication_id.toLowerCase().includes(search.toLowerCase()) ||
      m.admin_id.toLowerCase().includes(search.toLowerCase());

    const matchFilter = filter === 'All' || m.status === filter;
    return matchSearch && matchFilter;
  });

  // Filter EHR prescriptions
  const filteredPrescriptions = medications.filter(m => {
    const matchSearch =
      m.patient_name.toLowerCase().includes(search.toLowerCase()) ||
      m.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
      m.medication_id.toLowerCase().includes(search.toLowerCase()) ||
      String(m.patient_id).toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const scheduleTotalPages = Math.max(1, Math.ceil(filteredSchedules.length / pageSize));
  const prescriptionTotalPages = Math.max(1, Math.ceil(filteredPrescriptions.length / pageSize));

  const paginatedSchedules = filteredSchedules.slice(
    (schedulePage - 1) * pageSize,
    schedulePage * pageSize
  );
  const paginatedPrescriptions = filteredPrescriptions.slice(
    (prescriptionPage - 1) * pageSize,
    prescriptionPage * pageSize
  );

  useEffect(() => {
    setSchedulePage(1);
    setPrescriptionPage(1);
  }, [search, filter, activeTab]);

  useEffect(() => {
    if (schedulePage > scheduleTotalPages) {
      setSchedulePage(scheduleTotalPages);
    }
  }, [schedulePage, scheduleTotalPages]);

  useEffect(() => {
    if (prescriptionPage > prescriptionTotalPages) {
      setPrescriptionPage(prescriptionTotalPages);
    }
  }, [prescriptionPage, prescriptionTotalPages]);

  // Administration Logging Handlers
  const handleMarkGiven = async (id: string) => {
    const sched = enrichedMeds.find(s => s.id === id);
    if (!sched) return;
    try {
      await logNurseMedicationApi(sched.prescription_db_id, {
        status: 'Administered',
        time_of_day_slot: sched.time_of_day_slot,
        notes: 'Administered on time',
        timestamp: new Date().toISOString(),
      });
      toast.success(`Administered ${sched.medicine_name} for ${sched.patientName}!`);
      // Optimistic update
      setMedications(prev =>
        prev.map(p => {
          if (String(p.id) === String(sched.prescription_db_id)) {
            const logs = Array.isArray(p.logs) ? p.logs : [];
            return {
              ...p,
              logs: [
                ...logs.filter((l: any) => l.time_of_day_slot?.toLowerCase() !== sched.time_of_day_slot?.toLowerCase()),
                {
                  id: Date.now(),
                  time_of_day_slot: sched.time_of_day_slot,
                  status: 'Administered',
                  nurse_name: currentUser?.name || 'Duty Nurse',
                  timestamp: new Date().toISOString(),
                }
              ]
            };
          }
          return p;
        })
      );
    } catch (err) {
      console.error('Failed to log medication:', err);
      showApiError(err, 'Failed to mark medication as given.');
    }
  };

  const handleMarkMissed = async (id: string) => {
    const sched = enrichedMeds.find(s => s.id === id);
    if (!sched) return;
    try {
      await logNurseMedicationApi(sched.prescription_db_id, {
        status: 'Missed',
        time_of_day_slot: sched.time_of_day_slot,
        notes: 'Marked as missed by nurse',
        timestamp: new Date().toISOString(),
      });
      toast.info(`Marked dose of ${sched.medicine_name} as missed.`);
      setMedications(prev =>
        prev.map(p => {
          if (String(p.id) === String(sched.prescription_db_id)) {
            const logs = Array.isArray(p.logs) ? p.logs : [];
            return {
              ...p,
              logs: [
                ...logs.filter((l: any) => l.time_of_day_slot?.toLowerCase() !== sched.time_of_day_slot?.toLowerCase()),
                {
                  id: Date.now(),
                  time_of_day_slot: sched.time_of_day_slot,
                  status: 'Missed',
                  nurse_name: currentUser?.name || 'Duty Nurse',
                  timestamp: new Date().toISOString(),
                }
              ]
            };
          }
          return p;
        })
      );
    } catch (err) {
      console.error('Failed to log medication:', err);
      showApiError(err, 'Failed to mark medication as missed.');
    }
  };

  const handleDeleteLog = async (id: string) => {
    const sched = enrichedMeds.find(s => s.id === id);
    if (!sched) return;
    try {
      if (sched.log_id) {
        await deleteNurseMedicationLogApi(sched.prescription_db_id, sched.log_id);
      }
      toast.success('Medication administration status reset to Due!');
      setMedications(prev =>
        prev.map(p => {
          if (String(p.id) === String(sched.prescription_db_id)) {
            return {
              ...p,
              logs: (p.logs || []).filter((l: any) => l.time_of_day_slot?.toLowerCase() !== sched.time_of_day_slot?.toLowerCase())
            };
          }
          return p;
        })
      );
    } catch (err) {
      console.error('Failed to delete log:', err);
      showApiError(err, 'Failed to reset status.');
    }
  };

  const handleDeletePrescription = async (id: number) => {
    try {
      await deleteNursePrescriptionApi(id);
      toast.success('Prescription deleted successfully!');
      setMedications(prev => prev.filter(m => Number(m.id) !== Number(id)));
    } catch (err) {
      console.error('Failed to delete prescription:', err);
      showApiError(err, 'Failed to delete prescription.');
    }
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.medicationId) return;

    const matchedPresc = medications.find(
      m => String(m.id) === String(logForm.medicationId) || m.medication_id === logForm.medicationId
    );
    if (!matchedPresc) return;

    try {
      await logNurseMedicationApi(matchedPresc.id, {
        status: logForm.status,
        time_of_day_slot: 'Morning',
        notes: logForm.notes || 'Administered via Medication Log',
        timestamp: new Date().toISOString(),
      });
      toast.success(`Medication ${matchedPresc.medicine_name} successfully logged!`);
      setShowLogModal(false);
      setLogForm({ medicationId: '', nurseId: String(nurseId || ''), status: 'Administered', notes: '' });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error('Failed to log medication:', err);
      showApiError(err, 'Failed to log medication.');
    }
  };

  // Helper string generator for instructions
  const getMedInstructionString = (med: any) => {
    const dosage = med.dosage || '';
    const freq = med.frequency || '';

    let mealStr = '';
    if (med.meal_timing) {
      const mapping: Record<string, string> = {
        before_food: 'before food',
        after_food: 'after food',
        with_food: 'with food',
        empty_stomach: 'on an empty stomach',
        anytime: 'anytime'
      };
      mealStr = mapping[med.meal_timing] || med.meal_timing.replace('_', ' ');
    }

    let timeStr = '';
    if (med.time_of_day && med.time_of_day.length > 0) {
      const list = med.time_of_day.map((t: string) => {
        const exactTime = med.times?.[t];
        return exactTime ? `${t.toLowerCase()} (${exactTime})` : t.toLowerCase();
      });

      if (list.length === 1) {
        timeStr = `in the ${list[0]}`;
      } else if (list.length === 2) {
        timeStr = `in the ${list[0]} and ${list[1]}`;
      } else {
        timeStr = `in the ${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
      }
    }

    const durStr = med.duration_value ? ` for ${med.duration_value} ${med.duration_unit || 'days'}` : '';
    const inst = `Take ${dosage} ${freq.toLowerCase()} ${mealStr} ${timeStr}${durStr}.`.replace(/\s+/g, ' ').trim();
    return (inst.charAt(0).toUpperCase() + inst.slice(1)).replace(/\.\./g, '.');
  };

  // Submit new prescription to backend
  const handleAddMedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionForm.medicineName.trim() || !prescriptionForm.dosage.trim()) {
      toast.error('Please specify both medicine name and dosage.');
      return;
    }

    const exactTimesMap: Record<string, string> = {};
    const effectiveSlots = prescriptionForm.timeOfDay.length > 0 ? prescriptionForm.timeOfDay : ['Morning'];

    effectiveSlots.forEach(t => {
      const timeVal = prescriptionForm.times[t] || '08:00';
      const [hour, minute] = timeVal.split(':');
      const h = parseInt(hour || '8', 10);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const formattedHour = h % 12 || 12;
      exactTimesMap[t] = `${formattedHour}:${minute || '00'} ${ampm}`;
    });

    const parsedPatId = parseInt(String(prescriptionForm.patientId).replace(/\D/g, '') || '1', 10);
    const parsedDocId = parseInt(String(prescriptionForm.doctorId).replace(/\D/g, '') || '1', 10);
    const selectedPat = patientOptions.find(p => p.id === parsedPatId);

    const payload = {
      patient_id: parsedPatId,
      doctor_id: parsedDocId,
      doctor_name: prescriptionForm.doctorName || doctorOptions.find(d => d.id === parsedDocId)?.name || 'Physician',
      medicine_name: prescriptionForm.medicineName.trim(),
      dosage: prescriptionForm.dosage.trim(),
      frequency: prescriptionForm.frequency,
      start_date: prescriptionForm.startDate,
      end_date: prescriptionForm.endDate,
      meal_timing: prescriptionForm.mealTiming,
      time_of_day: effectiveSlots,
      times: exactTimesMap,
      duration_value: prescriptionForm.durationValue || '7',
      duration_unit: prescriptionForm.durationUnit || 'Days',
      special_instructions: prescriptionForm.specialInstructions.trim() || null,
    };

    try {
      const res = await createNursePrescriptionApi(payload);

      toast.success(`Prescription for ${payload.medicine_name} created successfully!`);
      setShowAddMedModal(false);

      // Create rich object for state immediately
      const newMedId = res?.data?.id || res?.id || Date.now();
      const newPrescRecord = {
        id: newMedId,
        medication_id: `MED-${String(newMedId).slice(-4)}`,
        patient_id: parsedPatId,
        patient_name: selectedPat?.name || `Patient #${parsedPatId}`,
        room: selectedPat?.room || 'Inpatient Ward',
        doctor_id: parsedDocId,
        doctor_name: payload.doctor_name,
        medicine_name: payload.medicine_name,
        dosage: payload.dosage,
        frequency: payload.frequency,
        start_date: payload.start_date,
        end_date: payload.end_date,
        meal_timing: payload.meal_timing,
        time_of_day: effectiveSlots,
        times: exactTimesMap,
        duration_value: payload.duration_value,
        duration_unit: payload.duration_unit,
        special_instructions: payload.special_instructions,
        logs: [],
      };

      setMedications(prev => [newPrescRecord, ...prev]);

      // Reset form
      setPrescriptionForm({
        patientId: String(patientOptions[0]?.id || ''),
        medicineName: '',
        dosage: '',
        frequency: 'Twice Daily',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        doctorId: String(doctorOptions[0]?.id || ''),
        doctorName: doctorOptions[0]?.name || '',
        mealTiming: 'after_food',
        timeOfDay: ['Morning', 'Night'],
        times: {
          Morning: '08:00',
          Afternoon: '13:00',
          Evening: '17:00',
          Night: '20:00',
          Bedtime: '22:00',
        },
        durationValue: '7',
        durationUnit: 'Days',
        specialInstructions: '',
      });
    } catch (err) {
      console.error('Failed to create prescription:', err);
      showApiError(err, 'Failed to record prescription.');
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-800" fullWidth padding="none" noOverflow>
      {/* Header section with light theme capability */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-neutral-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl md:text-3xl font-extrabold text-neutral-900 tracking-tight">
              Medication Management Station
            </h1>
            {loading && (
              <span className="flex items-center text-[11px] text-cyan-600 gap-1 bg-cyan-50 px-2.5 py-0.5 rounded-full border border-cyan-200 font-medium">
                <Loader2 size={11} className="animate-spin" /> Syncing...
              </span>
            )}
          </div>
          <p className="text-neutral-500 text-sm mt-1">
            View prescribed medicines, schedules, log given medications, and track missed doses
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <RefreshButton onRefresh={fetchPrescriptionsAndSchedules} />

          <Button
            size="sm"
            onClick={() => setShowLogModal(true)}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm cursor-pointer"
          >
            <ClipboardCheck size={14} className="mr-1.5" /> Log Given Medication
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddMedModal(true)}
            className="border-cyan-500 text-cyan-700 bg-cyan-50 hover:bg-cyan-100 text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus size={14} className="mr-1.5 text-cyan-600" /> Record New Prescription
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 flex items-center justify-between bg-white border border-neutral-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Total Prescriptions</p>
            <h3 className="text-2xl font-black text-neutral-900">{medications.length}</h3>
            <p className="text-[9px] text-neutral-400">Active prescription records</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <FileSpreadsheet size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-neutral-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Given Today</p>
            <h3 className="text-2xl font-black text-emerald-600">{adminCount}</h3>
            <p className="text-[9px] text-neutral-400">Doses administered today</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <UserCheck size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-neutral-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Pending / Due Doses</p>
            <h3 className="text-2xl font-black text-amber-600">{dueCount}</h3>
            <p className="text-[9px] text-neutral-400">Awaiting nurse action</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-neutral-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Missed Doses</p>
            <h3 className="text-2xl font-black text-rose-600">{missedCount}</h3>
            <p className="text-[9px] text-neutral-400">Missed/delayed doses</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
            <AlertCircle size={20} />
          </div>
        </div>
      </div>

      {/* Tabs switches */}
      <div className="flex border-b border-neutral-200 gap-4">
        <button
          onClick={() => { setActiveTab('schedule'); setSearch(''); }}
          className={`pb-3 px-1 font-bold text-sm border-b-2 transition-all cursor-pointer ${activeTab === 'schedule'
            ? 'border-cyan-600 text-cyan-600'
            : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
        >
          Active Medication Schedule ({enrichedMeds.length})
        </button>
        <button
          onClick={() => { setActiveTab('ehr'); setSearch(''); }}
          className={`pb-3 px-1 font-bold text-sm border-b-2 transition-all cursor-pointer ${activeTab === 'ehr'
            ? 'border-cyan-600 text-cyan-600'
            : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
        >
          Active Prescriptions ({medications.length})
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white border border-neutral-200 p-4 rounded-2xl shadow-sm">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder={activeTab === 'schedule' ? "Search patient, medicine, IDs..." : "Search prescriptions..."}
            className="pl-9 pr-4 py-2 w-full bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {activeTab === 'schedule' && (
          <div className="flex gap-1.5 w-full sm:w-auto overflow-x-auto">
            {['All', 'Due', 'Administered', 'Missed'].map(opt => (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${filter === opt
                  ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                  : 'bg-neutral-50 text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
              >
                {opt === 'Administered' ? 'Given' : opt}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Tables */}
      {activeTab === 'schedule' ? (
        <>
          <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <table className="w-full min-w-[720px] table-auto text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 border-b border-neutral-200 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Log ID</th>
                  <th className="py-3.5 px-4">Medication ID</th>
                  <th className="py-3.5 px-4">Patient</th>
                  <th className="py-3.5 px-4">Medicine & Dosage</th>
                  <th className="py-3.5 px-4 text-center">Scheduled Time</th>
                  <th className="py-3.5 px-4">Given By</th>
                  <th className="py-3.5 px-4">Given Time</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-neutral-700">
                {filteredSchedules.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center text-neutral-400 space-y-2">
                        <Pill size={28} className="text-neutral-300" />
                        <p className="font-semibold text-neutral-600 text-xs">No scheduled medication doses found</p>
                        <p className="text-[11px] text-neutral-400">All data is fetched from the server. Click "+ Record New Prescription" to add a prescription.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedSchedules.map(row => (
                    <tr key={row.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-neutral-500">{row.admin_id}</td>
                      <td className="py-3.5 px-4 font-mono text-neutral-500">{row.medication_id}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-900">{row.patientName}</div>
                        <div className="text-[10px] text-neutral-400">{row.room} · ID: {row.patient_id}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-800 flex items-center gap-1.5">
                          <Pill size={12} className="text-cyan-500" /> {row.medicine_name}
                        </div>
                        <div className="text-[10px] text-neutral-400">Dosage: {row.dosage}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-lg bg-neutral-100 font-medium font-mono text-neutral-700">
                          {row.scheduledTime}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600">
                        {row.nurse_name !== '—' ? (
                          <div>
                            <span className="font-semibold text-neutral-800">{row.nurse_name}</span>
                            <span className="block text-[9px] text-neutral-400">Code: {row.nurse_id}</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-neutral-500">{row.administered_time}</td>
                      <td className="py-3.5 px-4 text-center">
                        {row.status === 'Administered' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-emerald-50 border-emerald-200 text-emerald-700">
                            Given
                          </span>
                        ) : row.status === 'Missed' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-rose-50 border-rose-200 text-rose-700">
                            Missed
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-amber-50 border-amber-200 text-amber-700">
                            Due
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {row.status === 'Administered' || row.status === 'Missed' ? (
                          <div className="flex gap-2 justify-end items-center">
                            <ViewActionButton
                              onClick={() => setSelectedLogDetail(row)}
                              title="View Log Details"
                              size={16}
                            />
                            <button
                              onClick={() => handleDeleteLog(row.id)}
                              title="Reset Status to Due"
                              className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-neutral-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1 justify-end">
                            <button
                              onClick={() => handleMarkGiven(row.id)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xs transition-colors cursor-pointer"
                            >
                              Give
                            </button>
                            <button
                              onClick={() => handleMarkMissed(row.id)}
                              className="border border-neutral-200 hover:bg-neutral-50 text-rose-600 text-[10px] font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer"
                            >
                              Miss
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={schedulePage}
            totalPages={scheduleTotalPages}
            totalItems={filteredSchedules.length}
            pageSize={pageSize}
            onPageChange={setSchedulePage}
            className="border-neutral-200"
          />
        </>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <table className="w-full min-w-[720px] table-auto text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 border-b border-neutral-200 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Medication ID</th>
                  <th className="py-3.5 px-4">Patient Name & ID</th>
                  <th className="py-3.5 px-4">Medicine & Dosage</th>
                  <th className="py-3.5 px-4">Frequency</th>
                  <th className="py-3.5 px-4">Start Date</th>
                  <th className="py-3.5 px-4">End Date</th>
                  <th className="py-3.5 px-4">Prescribed By</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-neutral-700">
                {filteredPrescriptions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center text-neutral-400 space-y-2">
                        <FileText size={28} className="text-neutral-300" />
                        <p className="font-semibold text-neutral-600 text-xs">No active prescription records found</p>
                        <p className="text-[11px] text-neutral-400">All data is fetched from the server. Click "+ Record New Prescription" to create one.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedPrescriptions.map(row => (
                    <tr key={row.medication_id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-neutral-900">{row.medication_id}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-900">{row.patient_name}</div>
                        <div className="text-[10px] text-neutral-400">ID: {row.patient_id}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-800 flex items-center gap-1.5">
                          <Pill size={12} className="text-cyan-500" /> {row.medicine_name}
                        </div>
                        <div className="text-[10px] text-neutral-400">Dosage: {row.dosage}</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-neutral-700">{row.frequency}</td>
                      <td className="py-3.5 px-4 font-mono text-neutral-500">{row.start_date}</td>
                      <td className="py-3.5 px-4 font-mono text-neutral-500">{row.end_date}</td>
                      <td className="py-3.5 px-4 font-medium text-neutral-800">
                        {row.doctor_name}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex gap-2 justify-end items-center">
                          <ViewActionButton
                            onClick={() => setSelectedMedDetail(row)}
                            title="View Details"
                            size={16}
                          />
                          <button
                            onClick={() => handleDeletePrescription(row.id)}
                            title="Delete Prescription"
                            className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-neutral-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={prescriptionPage}
            totalPages={prescriptionTotalPages}
            totalItems={filteredPrescriptions.length}
            pageSize={pageSize}
            onPageChange={setPrescriptionPage}
            className="border-neutral-200"
          />
        </>
      )}

      {/* Log Administration Modal */}
      <Sheet open={showLogModal} onOpenChange={(val) => { if (!val) setShowLogModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-sm">
              <ClipboardCheck className="text-cyan-500" size={16} /> Log Medication Given
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleLogSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">Select Patient Medication *</label>
                <select
                  required
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={logForm.medicationId}
                  onChange={e => setLogForm({ ...logForm, medicationId: e.target.value })}
                >
                  <option value="">-- Choose Active Prescription --</option>
                  {enrichedMeds.map(m => (
                    <option key={m.id} value={m.prescription_db_id}>
                      {m.patientName} — {m.medicine_name} ({m.dosage}) [{m.time_of_day_slot}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">Duty Nurse *</label>
                  <input
                    type="text"
                    disabled
                    className="w-full bg-neutral-100 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-600"
                    value={currentUser?.name || 'Duty Nurse'}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">Status *</label>
                  <select
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={logForm.status}
                    onChange={e => setLogForm({ ...logForm, status: e.target.value as any })}
                  >
                    <option value="Administered">Administered (Given)</option>
                    <option value="Missed">Missed / Delayed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">Administration Notes</label>
                <textarea
                  placeholder="e.g., Patient ingested full oral dose with water, vitals stable."
                  rows={3}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={logForm.notes}
                  onChange={e => setLogForm({ ...logForm, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowLogModal(false)} className="text-xs font-semibold">
                  Cancel
                </Button>
                <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                  Save Administration Log
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Record Prescription Modal */}
      <Sheet open={showAddMedModal} onOpenChange={(val) => { if (!val) setShowAddMedModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-sm font-bold text-neutral-900">
              <Pill className="text-cyan-500" size={16} /> Record New Prescription
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleAddMedSubmit} className="space-y-4">
              {/* Patient & Doctor Select */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Select Inpatient *
                  </label>
                  <select
                    required
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                    value={prescriptionForm.patientId}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, patientId: e.target.value })}
                  >
                    {patientOptions.length === 0 ? (
                      <option value="">No inpatients found</option>
                    ) : (
                      patientOptions.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {p.room} ({p.patientCode})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Prescribing Doctor *
                  </label>
                  <select
                    required
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                    value={prescriptionForm.doctorId}
                    onChange={e => {
                      const doc = doctorOptions.find(d => String(d.id) === e.target.value);
                      setPrescriptionForm({
                        ...prescriptionForm,
                        doctorId: e.target.value,
                        doctorName: doc?.name || prescriptionForm.doctorName,
                      });
                    }}
                  >
                    {doctorOptions.length === 0 ? (
                      <option value="">No doctors found</option>
                    ) : (
                      doctorOptions.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.name} {d.specialization ? `(${d.specialization})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Quick Select from Live Pharmacy Medicines Inventory */}
              {backendMedicines.length > 0 && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                    Quick Select From Hospital Pharmacy Inventory:
                  </label>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {backendMedicines.slice(0, 10).map((med: any) => {
                      const mName = med.name || med.medicine_name || `Medicine #${med.id}`;
                      const mDosage = med.dosage || med.strength || '1 tablet';
                      return (
                        <button
                          key={med.id || mName}
                          type="button"
                          onClick={() => {
                            setPrescriptionForm(f => ({
                              ...f,
                              medicineName: mName,
                              dosage: mDosage,
                            }));
                          }}
                          className="px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-cyan-50 hover:text-cyan-700 border border-neutral-200 text-[10px] font-medium text-neutral-600 transition-colors cursor-pointer"
                        >
                          + {mName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Medicine Name & Dosage */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Medicine Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Paracetamol 500mg IV"
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.medicineName}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, medicineName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Dosage / Strength *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 500 mg, 10 Units, 1 g"
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.dosage}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, dosage: e.target.value })}
                  />
                </div>
              </div>

              {/* Frequency, Start Date, End Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Frequency *
                  </label>
                  <select
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                    value={prescriptionForm.frequency}
                    onChange={e => {
                      const freq = e.target.value;
                      let slots = ['Morning'];
                      if (freq.includes('Twice') || freq.includes('12')) slots = ['Morning', 'Night'];
                      else if (freq.includes('Three') || freq.includes('8')) slots = ['Morning', 'Afternoon', 'Night'];
                      else if (freq.includes('Four') || freq.includes('6')) slots = ['Morning', 'Afternoon', 'Evening', 'Night'];
                      else if (freq.includes('As Needed')) slots = ['Morning'];
                      setPrescriptionForm({
                        ...prescriptionForm,
                        frequency: freq,
                        timeOfDay: slots,
                      });
                    }}
                  >
                    <option value="Once Daily">Once Daily (OD)</option>
                    <option value="Twice Daily">Twice Daily (BD)</option>
                    <option value="Three Times Daily">Three Times Daily (TDS)</option>
                    <option value="Every 6 Hours">Every 6 Hours (Q6H)</option>
                    <option value="Every 8 Hours">Every 8 Hours (Q8H)</option>
                    <option value="Every 12 Hours">Every 12 Hours (Q12H)</option>
                    <option value="Weekly">Weekly</option>
                    <option value="As Needed (PRN)">As Needed (PRN)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.startDate}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.endDate}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, endDate: e.target.value })}
                  />
                </div>
              </div>

              {/* Medicine Instructions (Meal Timing & Time of Day) */}
              <div className="border-t border-neutral-100 pt-3">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Administration Schedule & Meal Instructions
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                      Meal Timing *
                    </label>
                    <select
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                      value={prescriptionForm.mealTiming}
                      onChange={e => setPrescriptionForm({ ...prescriptionForm, mealTiming: e.target.value })}
                    >
                      <option value="before_food">Before Food</option>
                      <option value="after_food">After Food</option>
                      <option value="with_food">With Food</option>
                      <option value="empty_stomach">Empty Stomach</option>
                      <option value="anytime">Anytime</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                      Scheduled Time Slots *
                    </label>
                    <div className="space-y-2 bg-neutral-50 border border-neutral-200 p-2.5 rounded-xl text-xs max-h-48 overflow-y-auto">
                      {['Morning', 'Afternoon', 'Evening', 'Night', 'Bedtime'].map(time => {
                        const isChecked = prescriptionForm.timeOfDay.includes(time);
                        return (
                          <div key={time} className="flex flex-col gap-1 p-1.5 rounded-lg hover:bg-neutral-100/70 transition-colors">
                            <label className="flex items-center gap-2 cursor-pointer font-medium text-neutral-700">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={e => {
                                  const updated = e.target.checked
                                    ? [...prescriptionForm.timeOfDay, time]
                                    : prescriptionForm.timeOfDay.filter(t => t !== time);
                                  setPrescriptionForm({ ...prescriptionForm, timeOfDay: updated });
                                }}
                                className="rounded border-neutral-300 text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5 cursor-pointer"
                              />
                              <span className="font-semibold text-neutral-800">{time}</span>
                              <span className="text-[10px] text-neutral-400">
                                {time === 'Morning' && '(08:00 AM · Breakfast)'}
                                {time === 'Afternoon' && '(01:00 PM · Lunch)'}
                                {time === 'Evening' && '(05:00 PM · Tea)'}
                                {time === 'Night' && '(08:00 PM · Dinner)'}
                                {time === 'Bedtime' && '(10:00 PM · Sleep)'}
                              </span>
                            </label>

                            {isChecked && (
                              <div className="pl-6 flex items-center gap-2">
                                <span className="text-[10px] text-neutral-400 uppercase font-semibold">Dose Time:</span>
                                <input
                                  type="time"
                                  value={prescriptionForm.times[time]}
                                  onChange={ev => {
                                    setPrescriptionForm({
                                      ...prescriptionForm,
                                      times: { ...prescriptionForm.times, [time]: ev.target.value }
                                    });
                                  }}
                                  className="bg-white border border-neutral-200 rounded-md px-2 py-0.5 text-xs text-neutral-700 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Duration and Special Instructions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-neutral-100 pt-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Duration (Optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g., 7"
                      className="w-1/2 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={prescriptionForm.durationValue}
                      onChange={e => setPrescriptionForm({ ...prescriptionForm, durationValue: e.target.value })}
                    />
                    <select
                      className="w-1/2 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                      value={prescriptionForm.durationUnit}
                      onChange={e => setPrescriptionForm({ ...prescriptionForm, durationUnit: e.target.value })}
                    >
                      <option value="Days">Days</option>
                      <option value="Weeks">Weeks</option>
                      <option value="Months">Months</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Special Instructions
                  </label>
                  <textarea
                    placeholder="e.g., Monitor blood pressure and SpO2 after infusion."
                    rows={2}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.specialInstructions}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, specialInstructions: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                <Button type="button" variant="outline" onClick={() => setShowAddMedModal(false)} className="text-xs font-semibold cursor-pointer">
                  Cancel
                </Button>
                <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs cursor-pointer shadow-sm">
                  Save Prescription
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Prescription Details Drawer / Modal */}
      <Sheet open={!!selectedMedDetail} onOpenChange={(val) => { if (!val) setSelectedMedDetail(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FileText className="text-cyan-500" size={16} /> Prescription Record Details
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedMedDetail && (
              <DetailViewBody onClose={() => setSelectedMedDetail(null)}>
                <DetailViewGrid>
                  <DetailViewField label="Medication ID" value={selectedMedDetail.medication_id} variant="highlight" />
                  <DetailViewField label="Patient ID" value={String(selectedMedDetail.patient_id)} variant="mono" />
                  <DetailViewField label="Patient Name" value={selectedMedDetail.patient_name} fullWidth />
                  <DetailViewField label="Prescribed By" value={selectedMedDetail.doctor_name} />
                  <DetailViewField label="Doctor ID" value={String(selectedMedDetail.doctor_id)} variant="mono" />
                  <DetailViewField label="Medicine Name" value={selectedMedDetail.medicine_name} />
                  <DetailViewField label="Dosage" value={selectedMedDetail.dosage} />
                  <DetailViewField label="Frequency" value={selectedMedDetail.frequency} />
                  <DetailViewField label="Start Date" value={selectedMedDetail.start_date} variant="mono" />
                  <DetailViewField label="End Date" value={selectedMedDetail.end_date} variant="mono" />
                  <DetailViewField
                    label="Meal Timing"
                    value={selectedMedDetail.meal_timing?.replace('_', ' ')}
                  />
                  <DetailViewField label="Duration" value={`${selectedMedDetail.duration_value || '7'} ${selectedMedDetail.duration_unit || 'Days'}`} />
                </DetailViewGrid>

                {(selectedMedDetail.meal_timing || selectedMedDetail.time_of_day) && (
                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Sig / Clinical Instructions
                    </span>
                    <p className="text-cyan-800 bg-cyan-50/50 p-2.5 rounded-xl border border-cyan-100/50 font-medium leading-relaxed text-xs">
                      {getMedInstructionString(selectedMedDetail)}
                    </p>
                  </div>
                )}

                {selectedMedDetail.special_instructions && (
                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Special Notes
                    </span>
                    <p className="text-neutral-700 bg-neutral-50 p-2.5 rounded-lg border border-neutral-100 italic text-xs">
                      {selectedMedDetail.special_instructions}
                    </p>
                  </div>
                )}
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Log Details Modal */}
      <Sheet open={!!selectedLogDetail} onOpenChange={(val) => { if (!val) setSelectedLogDetail(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FileText className="text-cyan-500" size={16} /> Medication Log Details
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedLogDetail && (
              <DetailViewBody onClose={() => setSelectedLogDetail(null)}>
                <DetailViewGrid>
                  <DetailViewField label="Log ID" value={selectedLogDetail.admin_id} variant="highlight" />
                  <DetailViewField label="Medication ID" value={selectedLogDetail.medication_id} variant="mono" />
                  <DetailViewField label="Patient" value={selectedLogDetail.patientName} fullWidth />
                  <DetailViewField label="Medicine Name" value={selectedLogDetail.medicine_name} />
                  <DetailViewField label="Dosage" value={selectedLogDetail.dosage} />
                  <DetailViewField label="Scheduled Time" value={selectedLogDetail.scheduledTime} />
                  <DetailViewField
                    label="Status"
                    value={selectedLogDetail.status === 'Administered' ? 'Given' : selectedLogDetail.status === 'Missed' ? 'Missed' : 'Due'}
                    variant="badge"
                    badgeActive={selectedLogDetail.status === 'Administered'}
                  />
                  <DetailViewField label="Given By" value={selectedLogDetail.nurse_name} />
                  <DetailViewField label="Given Time" value={selectedLogDetail.administered_time} variant="mono" />
                </DetailViewGrid>

                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Notes</span>
                  <p className="text-neutral-700 bg-neutral-50 p-2.5 rounded-lg border border-neutral-100 italic text-xs">
                    <ExpandableText text={selectedLogDetail.special_instructions || selectedLogDetail.notes || 'No notes recorded.'} maxLength={100} />
                  </p>
                </div>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

    </ResponsiveLayout>
  );
}
