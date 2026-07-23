import { useState, useMemo } from 'react';
import type { Appointment, ConsultationType } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, SuccessDialog } from '../components';
import { Button } from '@/components/ui/button';
import { patientCard, patientInput, patientSelect } from '../styles';

export function PatientBookAppointmentPage() {
  const { hospitals, departments, doctors, bookAppointment } = usePatientPortal();
  const [hospitalId, setHospitalId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [appointmentType, setAppointmentType] = useState<ConsultationType>('In-Person');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [reason, setReason] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [successOpen, setSuccessOpen] = useState(false);
  const [bookedAppt, setBookedAppt] = useState<Appointment | null>(null);

  const filteredDepts = useMemo(
    () => departments.filter((d) => !hospitalId || d.hospitalId === hospitalId),
    [departments, hospitalId]
  );

  const filteredDoctors = useMemo(
    () => doctors.filter((d) => !departmentId || d.departmentId === departmentId),
    [doctors, departmentId]
  );

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const selectedDept = departments.find((d) => d.id === departmentId);
  const selectedHospital = hospitals.find((h) => h.id === hospitalId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hospitalId || !departmentId || !doctorId || !date || !time) return;
    const appt = bookAppointment({
      hospitalId,
      departmentId,
      doctorId,
      appointmentType,
      date,
      time,
      symptoms,
      reason,
      documentName: documentName || undefined,
    });
    setBookedAppt(appt);
    setSuccessOpen(true);
    setHospitalId('');
    setDepartmentId('');
    setDoctorId('');
    setDate('');
    setTime('');
    setSymptoms('');
    setReason('');
    setDocumentName('');
  };

  return (
    <div className="space-y-6">
      <PatientPageHeader title="Book Appointment" subtitle="Schedule a new consultation" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} className={`lg:col-span-2 space-y-4 ${patientCard} p-6`}>
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Hospital</label>
            <select value={hospitalId} onChange={(e) => { setHospitalId(e.target.value); setDepartmentId(''); setDoctorId(''); }} className={patientSelect} required>
              <option value="">Select hospital</option>
              {hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Department</label>
            <select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setDoctorId(''); }} className={patientSelect} required disabled={!hospitalId}>
              <option value="">Select department</option>
              {filteredDepts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Doctor</label>
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={patientSelect} required disabled={!departmentId}>
              <option value="">Select doctor</option>
              {filteredDoctors.map((d) => <option key={d.id} value={d.id}>{d.name} — Rs. {d.fee}</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Appointment Type</label>
            <select value={appointmentType} onChange={(e) => setAppointmentType(e.target.value as ConsultationType)} className={patientSelect}>
              <option value="In-Person">In-Person</option>
              <option value="Video">Video</option>
              <option value="Follow-up">Follow-up</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={patientInput} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Time Slot</label>
              <select value={time} onChange={(e) => setTime(e.target.value)} className={patientSelect} required disabled={!doctorId}>
                <option value="">Select time</option>
                {(selectedDoctor?.availableSlots ?? []).map((slot) => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Symptoms</label>
            <textarea value={symptoms} onChange={(e) => setSymptoms(e.target.value)} rows={2} className={patientSelect} placeholder="Describe your symptoms..." />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Reason for Visit</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Follow-up consultation" className={patientInput} />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Upload Document (optional)</label>
            <input type="file" onChange={(e) => setDocumentName(e.target.files?.[0]?.name ?? '')} className={patientInput} />
            {documentName && <p className="text-xs text-slate-500 mt-1">Selected: {documentName}</p>}
          </div>

          <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700">Book Appointment</Button>
        </form>

        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-6 h-fit sticky top-24 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4">Summary</h3>
          {selectedDoctor ? (
            <div className="space-y-3 text-sm text-slate-700">
              <img src={selectedDoctor.photo} alt="" className="h-16 w-16 rounded-xl object-cover border border-white shadow-sm" />
              <p><strong>Doctor:</strong> {selectedDoctor.name}</p>
              <p><strong>Department:</strong> {selectedDept?.name ?? '—'}</p>
              <p><strong>Hospital:</strong> {selectedHospital?.name ?? '—'}</p>
              <p><strong>Date:</strong> {date || '—'}</p>
              <p><strong>Time:</strong> {time || '—'}</p>
              <p><strong>Fee:</strong> Rs. {selectedDoctor.fee}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Select hospital, department, and doctor to see summary.</p>
          )}
        </div>
      </div>

      <SuccessDialog open={successOpen} onClose={() => setSuccessOpen(false)} appointment={bookedAppt} />
    </div>
  );
}
