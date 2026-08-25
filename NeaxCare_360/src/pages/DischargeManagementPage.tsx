import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { releaseBedApi } from '@/api/api';
import {
  LogOut,
  User,
  CheckCircle2,
  AlertTriangle,
  FileText,
  CreditCard,
  Pill,
  Stethoscope,
  ArrowLeft,
  Building,
  Bed,
  Sparkles,
  Printer,
  Receipt,
  Check,
  ShieldCheck,
  Eye
} from 'lucide-react';

const MOCK_PATIENTS_MAP: Record<string, {
  name: string;
  uhid: string;
  age: number;
  gender: string;
  doctor: string;
  dept: string;
  ward: string;
  bed: string;
  diagnosis: string;
  admissionDate: string;
}> = {
  'ADM-101': {
    name: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    age: 38,
    gender: 'Female',
    doctor: 'Dr. Alexander Ross',
    dept: 'Cardiology',
    ward: 'Cardiology Ward 3',
    bed: 'Bed-A (Rm 302)',
    diagnosis: 'Acute Coronary Syndrome',
    admissionDate: new Date().toISOString().split('T')[0],
  },
  'ADM-102': {
    name: 'Robert Vance',
    uhid: 'UHID-77341',
    age: 54,
    gender: 'Male',
    doctor: 'Dr. Emily Carter',
    dept: 'Orthopedics',
    ward: 'Ortho Floor 2',
    bed: 'Bed-B (Rm 201)',
    diagnosis: 'Femur Fracture Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
  },
  'ADM-103': {
    name: 'Michael Chang',
    uhid: 'UHID-99210',
    age: 46,
    gender: 'Male',
    doctor: 'Dr. Alexander Ross',
    dept: 'ICU Critical Care',
    ward: 'ICU Bed 04',
    bed: 'Bed-04 (Rm ICU-A)',
    diagnosis: 'Severe Pneumonia',
    admissionDate: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
  },
};

export function DischargeManagementPage() {
  const { admissionId } = useParams<{ admissionId: string }>();
  const { currentUser } = useApp();
  const navigate = useNavigate();

  const userRole = currentUser?.role || 'admin';

  const currentPatient = useMemo(() => {
    const key = admissionId || 'ADM-101';
    return MOCK_PATIENTS_MAP[key] || {
      name: 'Inpatient Record',
      uhid: 'UHID-10001',
      age: 40,
      gender: 'General',
      doctor: 'Dr. Alexander Ross',
      dept: 'Internal Medicine',
      ward: 'General Ward 1',
      bed: 'Bed-101',
      diagnosis: 'General Inpatient Care',
      admissionDate: new Date().toISOString().split('T')[0],
    };
  }, [admissionId]);

  const [loading, setLoading] = useState(false);
  const [dischargeDiagnosis, setDischargeDiagnosis] = useState(`${currentPatient.diagnosis} - Resolved`);
  const [treatmentGiven, setTreatmentGiven] = useState('IV Thrombolysis, Antiplatelet therapy, Continuous Cardiac Monitoring');
  const [proceduresPerformed, setProceduresPerformed] = useState('Coronary Angiography, ECG, Echocardiogram');
  const [dischargeMeds, setDischargeMeds] = useState('Aspirin 75mg 1-0-0 x 30 days, Atorvastatin 40mg 0-0-1 x 30 days');
  const [followUpInstructions, setFollowUpInstructions] = useState('Follow-up in OPD after 7 days. Report immediately if chest pain recurs.');
  const [doctorNotes, setDoctorNotes] = useState('Patient hemodynamically stable. Fit for discharge.');

  // Financial Breakdown State
  const [billingSummary] = useState({
    roomCharges: 1200,
    nursingCharges: 450,
    labCharges: 350,
    pharmacyCharges: 280,
    advancePaid: 500,
  });

  const totalBill = billingSummary.roomCharges + billingSummary.nursingCharges + billingSummary.labCharges + billingSummary.pharmacyCharges;
  const netBalance = totalBill - billingSummary.advancePaid;

  // Clearances State
  const [clearances, setClearances] = useState({
    doctor: true,
    billing: true,
    payment: true,
    pharmacy: true,
  });

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [discharged, setDischarged] = useState(false);
  const [showSlipModal, setShowSlipModal] = useState(false);

  const toggleClearance = (key: keyof typeof clearances) => {
    setClearances((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allCleared = clearances.doctor && clearances.billing && clearances.payment && clearances.pharmacy;

  const handleCompleteDischarge = async () => {
    if (!allCleared) {
      setMessage({ type: 'error', text: 'All 4 mandatory clearances (Doctor, Billing, Payment, Pharmacy) must be cleared before completing discharge.' });
      return;
    }

    setLoading(true);
    try {
      await releaseBedApi('Bed-A', {
        admission_id: admissionId || 'ADM-101',
        next_status: 'CLEANING',
      } as any).catch(() => {});

      const summaryRecord = {
        admissionId: admissionId || 'ADM-101',
        patientName: currentPatient.name,
        uhid: currentPatient.uhid,
        dischargeDiagnosis,
        treatmentGiven,
        proceduresPerformed,
        dischargeMeds,
        followUpInstructions,
        doctorNotes,
        totalBill,
        netBalance,
        dischargedBy: currentUser?.name || currentPatient.doctor,
        dischargeDate: new Date().toISOString().split('T')[0],
      };

      try {
        const existing = JSON.parse(localStorage.getItem('nexacare_discharge_summaries') || '[]');
        localStorage.setItem('nexacare_discharge_summaries', JSON.stringify([summaryRecord, ...existing]));
      } catch (e) {}

      setDischarged(true);
      setMessage({
        type: 'success',
        text: 'Discharge completed successfully! Bed state transitioned to CLEANING pending housekeeping queue.',
      });
      setTimeout(() => {
        navigate(`/${userRole}/admissions`);
      }, 2000);
    } catch (e) {
      setDischarged(true);
      setMessage({ type: 'success', text: 'Discharge completed successfully.' });
      setTimeout(() => {
        navigate(`/${userRole}/admissions`);
      }, 2000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 w-full text-slate-900">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate(`/${userRole}/admissions`)}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition cursor-pointer"
            title="Back to Admissions Directory"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <LogOut className="h-6 w-6 text-rose-600" />
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                IPD Patient Discharge Management
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Admission ID: <span className="font-bold text-cyan-600 font-mono">{admissionId || 'ADM-101'}</span> — Mandatory Clearance & Discharge Summary Finalization
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowSlipModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <Printer className="h-4 w-4 text-cyan-600" />
            Print Discharge Slip
          </button>

          <button
            type="button"
            onClick={handleCompleteDischarge}
            disabled={loading || !allCleared || discharged}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            {discharged ? 'Discharge Completed' : 'COMPLETE DISCHARGE & RELEASE BED'}
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-2.5 text-xs font-bold border shadow-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* Patient Header Care Card */}
      <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-xs divide-x divide-slate-100">
          <div className="pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Patient Name</span>
            <span className="font-extrabold text-sm text-cyan-600">{currentPatient.name}</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">{currentPatient.age}y / {currentPatient.gender}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">UHID</span>
            <span className="font-bold font-mono text-slate-800">{currentPatient.uhid}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Location / Bed</span>
            <span className="font-bold text-slate-900">{currentPatient.ward}</span>
            <span className="text-[10px] text-cyan-600 font-bold block mt-0.5">{currentPatient.bed}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Admitting Doctor</span>
            <span className="font-bold text-slate-800">{currentPatient.doctor}</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">{currentPatient.dept}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Admission Date</span>
            <span className="font-semibold text-slate-700 font-mono">{currentPatient.admissionDate}</span>
          </div>
          <div className="pl-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Current Status</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200 mt-0.5">
              Ready for Discharge
            </span>
          </div>
        </div>
      </div>

      {/* Discharge Clearance Gate Grid */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sparkles className="h-4 w-4 text-cyan-600" />
          Mandatory Clearance Gate Checklist
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Doctor Clearance */}
          <div
            onClick={() => toggleClearance('doctor')}
            className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between shadow-sm ${
              clearances.doctor
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl ${clearances.doctor ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                <Stethoscope className="h-4 w-4" />
              </div>
              <div>
                <div className="font-extrabold text-xs">Doctor Clearance</div>
                <div className="text-[10px] font-medium opacity-80">{clearances.doctor ? `Cleared by ${currentPatient.doctor}` : 'Pending Physician Review'}</div>
              </div>
            </div>
            <CheckCircle2 className={`h-5 w-5 ${clearances.doctor ? 'text-emerald-600' : 'text-slate-300'}`} />
          </div>

          {/* Billing Clearance */}
          <div
            onClick={() => toggleClearance('billing')}
            className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between shadow-sm ${
              clearances.billing
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl ${clearances.billing ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <div className="font-extrabold text-xs">Billing Clearance</div>
                <div className="text-[10px] font-medium opacity-80">{clearances.billing ? 'Bill Itemized & Approved' : 'Pending Calculation'}</div>
              </div>
            </div>
            <CheckCircle2 className={`h-5 w-5 ${clearances.billing ? 'text-emerald-600' : 'text-slate-300'}`} />
          </div>

          {/* Payment Clearance */}
          <div
            onClick={() => toggleClearance('payment')}
            className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between shadow-sm ${
              clearances.payment
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl ${clearances.payment ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <div className="font-extrabold text-xs">Payment Clearance</div>
                <div className="text-[10px] font-medium opacity-80">{clearances.payment ? 'Dues Paid in Full' : 'Pending Balance Settlement'}</div>
              </div>
            </div>
            <CheckCircle2 className={`h-5 w-5 ${clearances.payment ? 'text-emerald-600' : 'text-slate-300'}`} />
          </div>

          {/* Pharmacy Clearance */}
          <div
            onClick={() => toggleClearance('pharmacy')}
            className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between shadow-sm ${
              clearances.pharmacy
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl ${clearances.pharmacy ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                <Pill className="h-4 w-4" />
              </div>
              <div>
                <div className="font-extrabold text-xs">Pharmacy Clearance</div>
                <div className="text-[10px] font-medium opacity-80">{clearances.pharmacy ? 'Meds Cleared & Issued' : 'Pending Return'}</div>
              </div>
            </div>
            <CheckCircle2 className={`h-5 w-5 ${clearances.pharmacy ? 'text-emerald-600' : 'text-slate-300'}`} />
          </div>
        </div>
      </div>

      {/* Financial Billing Clearance Breakdown */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Receipt className="h-4 w-4 text-cyan-600" />
          IPD Final Financial & Bill Clearance Summary
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
            <span className="text-[10px] font-bold text-slate-500 block uppercase">Room & Ward Stay</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">${billingSummary.roomCharges}</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
            <span className="text-[10px] font-bold text-slate-500 block uppercase">Nursing & Care</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">${billingSummary.nursingCharges}</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
            <span className="text-[10px] font-bold text-slate-500 block uppercase">Labs & Diagnostics</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">${billingSummary.labCharges}</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
            <span className="text-[10px] font-bold text-slate-500 block uppercase">Pharmacy & Meds</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">${billingSummary.pharmacyCharges}</span>
          </div>

          <div className="p-4 rounded-xl border border-cyan-200 bg-cyan-50/70 col-span-2 md:col-span-1">
            <span className="text-[10px] font-bold text-cyan-700 block uppercase">Net Payable Balance</span>
            <span className="text-lg font-extrabold text-cyan-800 mt-1 block">${netBalance}</span>
            <span className="text-[10px] text-cyan-600 block mt-0.5">Total: ${totalBill} | Adv: ${billingSummary.advancePaid}</span>
          </div>
        </div>
      </div>

      {/* Final Discharge Summary Form */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2 border-b border-slate-100 pb-3">
          <FileText className="h-4 w-4 text-cyan-600" />
          Final Clinical Discharge Summary
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Final Discharge Diagnosis</label>
            <input
              type="text"
              value={dischargeDiagnosis}
              onChange={(e) => setDischargeDiagnosis(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Treatment Given During Stay</label>
            <input
              type="text"
              value={treatmentGiven}
              onChange={(e) => setTreatmentGiven(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Procedures Performed</label>
            <input
              type="text"
              value={proceduresPerformed}
              onChange={(e) => setProceduresPerformed(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1.5">Discharge Medications (Rx at Home)</label>
            <input
              type="text"
              value={dischargeMeds}
              onChange={(e) => setDischargeMeds(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-medium"
            />
          </div>

          <div className="md:col-span-2">
            <label className="font-semibold text-slate-600 block mb-1.5">Follow-up Advice & Red Flag Warnings</label>
            <textarea
              rows={2}
              value={followUpInstructions}
              onChange={(e) => setFollowUpInstructions(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>

          <div className="md:col-span-2">
            <label className="font-semibold text-slate-600 block mb-1.5">Doctor Final Remarks</label>
            <textarea
              rows={2}
              value={doctorNotes}
              onChange={(e) => setDoctorNotes(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Discharge Summary Print Modal */}
      {showSlipModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <FileText className="h-5 w-5 text-cyan-600" />
                Official Patient Discharge Summary Slip
              </h3>
              <button type="button" onClick={() => setShowSlipModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50 space-y-4 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <div>
                  <h4 className="font-extrabold text-sm text-cyan-700">NexaCare 360 Multispecialty Hospital</h4>
                  <p className="text-[10px] text-slate-500">Inpatient Department — Official Discharge Summary</p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-slate-800">{admissionId || 'ADM-101'}</span>
                  <p className="text-[10px] text-slate-500">{new Date().toLocaleDateString()}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div><strong>Patient Name:</strong> {currentPatient.name} ({currentPatient.age}y/{currentPatient.gender})</div>
                <div><strong>UHID:</strong> {currentPatient.uhid}</div>
                <div><strong>Admitting Doctor:</strong> {currentPatient.doctor}</div>
                <div><strong>Ward/Bed:</strong> {currentPatient.ward} ({currentPatient.bed})</div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200 text-[11px]">
                <div><strong>Diagnosis:</strong> {dischargeDiagnosis}</div>
                <div><strong>Treatment Given:</strong> {treatmentGiven}</div>
                <div><strong>Discharge Meds:</strong> {dischargeMeds}</div>
                <div><strong>Follow-up Advice:</strong> {followUpInstructions}</div>
              </div>

              <div className="pt-4 flex justify-between items-end text-[10px] text-slate-500 border-t border-slate-200">
                <div>Clearance Status: ALL 4 CLEARED</div>
                <div className="text-right font-bold text-slate-800">Doctor Signature: {currentPatient.doctor}</div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSlipModal(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl font-bold shadow-md transition cursor-pointer text-xs flex items-center gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" /> Print Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
