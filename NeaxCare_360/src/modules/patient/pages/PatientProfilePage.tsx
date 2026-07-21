import { useState } from 'react';
import { Download, Edit } from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader } from '../components';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { patientCard, patientInput } from '../styles';

function InfoRow({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-slate-900 mt-0.5">{value || '—'}</p>
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={`${patientCard} p-6`}>
      <h3 className="text-sm font-bold text-slate-900 mb-4">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
    </div>
  );
}

export function PatientProfilePage() {
  const { patient, updateProfile, showToast } = usePatientPortal();
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: patient.fullName,
    email: patient.email,
    phone: patient.phone,
    address: patient.address,
    allergies: patient.allergies,
    currentMedications: patient.currentMedications,
  });

  const handleSave = () => {
    const [firstName, ...rest] = form.fullName.split(' ');
    updateProfile({
      fullName: form.fullName,
      firstName: firstName || patient.firstName,
      lastName: rest.join(' ') || patient.lastName,
      email: form.email,
      phone: form.phone,
      address: form.address,
      allergies: form.allergies,
      currentMedications: form.currentMedications,
    });
    setEditOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PatientPageHeader title="My Profile" subtitle="Personal and medical information" />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="border-slate-200 bg-white" onClick={() => setEditOpen(true)}>
            <Edit size={14} /> Edit Profile
          </Button>
          <Button variant="outline" size="sm" className="border-slate-200 bg-white" onClick={() => { window.print(); showToast('Profile ready to print'); }}>
            <Download size={14} /> Download
          </Button>
        </div>
      </div>

      <div className={`flex items-center gap-4 p-6 ${patientCard}`}>
        <img src={patient.photoUrl} alt="" className="h-20 w-20 rounded-2xl border-2 border-indigo-100" />
        <div>
          <h2 className="text-xl font-bold text-slate-900">{patient.fullName}</h2>
          <p className="text-sm text-slate-500 font-mono">{patient.patientId}</p>
        </div>
      </div>

      <SectionCard title="Personal Information">
        <InfoRow label="Full Name" value={patient.fullName} />
        <InfoRow label="Gender" value={patient.gender} />
        <InfoRow label="Age" value={`${patient.age} years`} />
        <InfoRow label="Date of Birth" value={patient.dateOfBirth} />
        <InfoRow label="Blood Group" value={patient.bloodGroup} />
        <InfoRow label="Marital Status" value={patient.maritalStatus} />
      </SectionCard>

      <SectionCard title="Contact Information">
        <InfoRow label="Mobile" value={patient.phone} />
        <InfoRow label="Email" value={patient.email} />
        <InfoRow label="Address" value={patient.address} />
        <InfoRow label="City" value={patient.city} />
        <InfoRow label="State" value={patient.state} />
        <InfoRow label="Country" value={patient.country} />
      </SectionCard>

      <SectionCard title="Emergency Contact">
        <InfoRow label="Name" value={patient.emergencyContactName} />
        <InfoRow label="Relationship" value={patient.emergencyContactRelationship} />
        <InfoRow label="Phone" value={patient.emergencyContactPhone} />
      </SectionCard>

      <SectionCard title="Medical Information">
        <InfoRow label="Allergies" value={patient.allergies} />
        <InfoRow label="Chronic Diseases" value={patient.chronicDiseases} />
        <InfoRow label="Current Medications" value={patient.currentMedications} />
        <InfoRow label="Insurance Provider" value={patient.insuranceProvider} />
        <InfoRow label="Insurance Number" value={patient.insuranceNumber} />
      </SectionCard>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader><DialogTitle className="text-slate-900">Edit Profile</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {(['fullName', 'email', 'phone', 'address', 'allergies', 'currentMedications'] as const).map((field) => (
              <div key={field}>
                <label className="text-xs text-slate-600 capitalize">{field.replace(/([A-Z])/g, ' $1')}</label>
                <input
                  value={form[field]}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  className={patientInput}
                />
              </div>
            ))}
            <Button className="w-full bg-indigo-600 hover:bg-indigo-700" onClick={handleSave}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
