import { useState } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  Download,
  Edit,
  User,
  Phone,
  Mail,
  MapPin,
  Droplets,
  Users,
  Calendar,
  IdCard,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import type { PatientProfile } from '../types';
import { PatientPageHeader } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { patientCard, patientInput, patientSelect, patientDialogContent } from '../styles';
import { getInitials } from '../services/patientPortalApi';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

function formatDob(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function calcAge(dateOfBirth: string): number {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

function InfoCell({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value?: React.ReactNode;
  icon?: typeof User;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 p-3.5">
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-neutral-400">
        {Icon && <Icon size={11} className={accent ?? 'text-neutral-400'} />}
        {label}
      </p>
      <p className="mt-1.5 text-sm font-semibold text-neutral-900 break-words">{value || '—'}</p>
    </div>
  );
}

function SectionCard({
  title,
  icon: Icon,
  iconClass,
  children,
  cols = 2,
}: {
  title: string;
  icon: typeof User;
  iconClass: string;
  children: React.ReactNode;
  cols?: 2 | 3;
}) {
  return (
    <section className={`${patientCard} overflow-hidden`}>
      <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconClass}`}>
          <Icon size={15} />
        </div>
        <h3 className="text-sm font-bold text-neutral-900">{title}</h3>
      </div>
      <div
        className={`grid grid-cols-1 gap-3 p-5 ${
          cols === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        {children}
      </div>
    </section>
  );
}

function EditField({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-neutral-600">
        {label}
      </label>
      {children}
    </div>
  );
}

function EditSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-500">{title}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

type ProfileForm = {
  fullName: string;
  gender: string;
  dateOfBirth: string;
  bloodGroup: string;
  maritalStatus: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  country: string;
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;
};

function profileToForm(patient: Partial<PatientProfile> & {
  fullName: string;
  gender: string;
  dateOfBirth: string;
  bloodGroup: string;
  phone: string;
}): ProfileForm {
  return {
    fullName: patient.fullName || '',
    gender: patient.gender || 'Male',
    dateOfBirth: patient.dateOfBirth || '',
    bloodGroup: patient.bloodGroup || '',
    maritalStatus: patient.maritalStatus || 'Single',
    phone: patient.phone || '',
    email: patient.email || '',
    address: patient.address || '',
    city: patient.city || '',
    state: patient.state || '',
    country: patient.country || 'India',
    emergencyContactName: patient.emergencyContactName || '',
    emergencyContactRelationship: patient.emergencyContactRelationship || '',
    emergencyContactPhone: patient.emergencyContactPhone || '',
  };
}

export function PatientProfilePage() {
  const { patient, updateProfile, refreshPortalData, isRefreshing, showToast } = usePatientPortal();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProfileForm>(() => profileToForm(patient));

  const setField = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openEdit = () => {
    setForm(profileToForm(patient));
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const [firstName, ...rest] = form.fullName.trim().split(/\s+/);
    const age = calcAge(form.dateOfBirth) || patient.age;
    try {
      setSaving(true);
      const ok = await updateProfile({
        fullName: form.fullName.trim(),
        firstName: firstName || patient.firstName,
        lastName: rest.join(' ') || patient.lastName,
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
        age,
        bloodGroup: form.bloodGroup,
        maritalStatus: form.maritalStatus,
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim(),
        emergencyContactName: form.emergencyContactName.trim(),
        emergencyContactRelationship: form.emergencyContactRelationship.trim(),
        emergencyContactPhone: form.emergencyContactPhone.trim(),
      });
      if (ok) setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="My Profile"
        subtitle="Personal and medical information"
        action={
          <>
            <RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />
            <Button
              variant="outline"
              size="sm"
              className="border-neutral-200 bg-white"
              onClick={openEdit}
            >
              <Edit size={14} /> Edit Profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-neutral-200 bg-white"
              onClick={() => {
                window.print();
                showToast('Profile ready to print');
              }}
            >
              <Download size={14} /> Download
            </Button>
          </>
        }
      />

      {/* Identity hero */}
      <div className={`${patientCard} overflow-hidden`}>
        <div className="h-20 bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-500" />
        <div className="relative px-5 pb-5 pt-0 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="-mt-10 shrink-0">
                {patient.photoUrl ? (
                  <img
                    src={patient.photoUrl}
                    alt={patient.fullName}
                    className="h-24 w-24 rounded-2xl border-4 border-white object-cover shadow-md"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-indigo-50 text-2xl font-bold text-indigo-600 shadow-md">
                    {getInitials(patient.fullName)}
                  </div>
                )}
              </div>
              <div className="pb-1">
                <h2 className="text-xl font-bold text-neutral-900 sm:text-2xl break-words">{patient.fullName}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-mono text-neutral-500">
                  <IdCard size={12} className="text-neutral-400" />
                  {patient.patientId}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-rose-100 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                    <Droplets size={11} />
                    {patient.bloodGroup}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-semibold text-neutral-700">
                    {patient.age} yrs · {patient.gender}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                    {patient.maritalStatus}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:w-64">
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Phone</p>
                <p className="mt-1 truncate text-xs font-semibold text-neutral-900">{patient.phone}</p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">City</p>
                <p className="mt-1 truncate text-xs font-semibold text-neutral-900">{patient.city}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <SectionCard title="Personal Information" icon={User} iconClass="bg-indigo-50 text-indigo-600">
          <InfoCell label="Full Name" value={patient.fullName} icon={User} />
          <InfoCell label="Gender" value={patient.gender} />
          <InfoCell label="Age" value={`${patient.age} years`} />
          <InfoCell
            label="Date of Birth"
            value={formatDob(patient.dateOfBirth)}
            icon={Calendar}
          />
          <InfoCell
            label="Blood Group"
            value={patient.bloodGroup}
            icon={Droplets}
            accent="text-rose-500"
          />
          <InfoCell label="Marital Status" value={patient.maritalStatus} />
        </SectionCard>

        <SectionCard title="Contact Information" icon={Phone} iconClass="bg-sky-50 text-sky-600">
          <InfoCell label="Mobile" value={patient.phone} icon={Phone} />
          <InfoCell label="Email" value={patient.email} icon={Mail} />
          <InfoCell label="Address" value={<ExpandableText text={patient.address} maxLength={100} />} icon={MapPin} />
          <InfoCell label="City" value={patient.city} />
          <InfoCell label="State" value={patient.state} />
          <InfoCell label="Country" value={patient.country} />
        </SectionCard>

        <SectionCard
          title="Emergency Contact"
          icon={Users}
          iconClass="bg-rose-50 text-rose-600"
          cols={3}
        >
          <InfoCell label="Name" value={patient.emergencyContactName} icon={User} />
          <InfoCell label="Relationship" value={patient.emergencyContactRelationship} />
          <InfoCell label="Phone" value={patient.emergencyContactPhone} icon={Phone} />
        </SectionCard>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className={`${patientDialogContent} max-w-2xl border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">Edit Profile</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            <EditSection title="Personal Information">
              <EditField id="profile-fullName" label="Full Name">
                <input
                  id="profile-fullName"
                  value={form.fullName}
                  onChange={(e) => setField('fullName', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-gender" label="Gender">
                <select
                  id="profile-gender"
                  value={form.gender}
                  onChange={(e) => setField('gender', e.target.value)}
                  className={patientSelect}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </EditField>
              <EditField id="profile-dob" label="Date of Birth">
                <input
                  id="profile-dob"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setField('dateOfBirth', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-blood" label="Blood Group">
                <select
                  id="profile-blood"
                  value={form.bloodGroup}
                  onChange={(e) => setField('bloodGroup', e.target.value)}
                  className={patientSelect}
                >
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </EditField>
              <EditField id="profile-marital" label="Marital Status">
                <select
                  id="profile-marital"
                  value={form.maritalStatus}
                  onChange={(e) => setField('maritalStatus', e.target.value)}
                  className={patientSelect}
                >
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Divorced">Divorced</option>
                  <option value="Widowed">Widowed</option>
                </select>
              </EditField>
              <EditField id="profile-age" label="Age (auto)">
                <input
                  id="profile-age"
                  value={`${calcAge(form.dateOfBirth) || patient.age} years`}
                  disabled
                  className={`${patientInput} opacity-70`}
                />
              </EditField>
            </EditSection>

            <EditSection title="Contact Information">
              <EditField id="profile-phone" label="Mobile">
                <input
                  id="profile-phone"
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-email" label="Email">
                <input
                  id="profile-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <div className="sm:col-span-2">
                <EditField id="profile-address" label="Address">
                  <input
                    id="profile-address"
                    value={form.address}
                    onChange={(e) => setField('address', e.target.value)}
                    className={patientInput}
                  />
                </EditField>
              </div>
              <EditField id="profile-city" label="City">
                <input
                  id="profile-city"
                  value={form.city}
                  onChange={(e) => setField('city', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-state" label="State">
                <input
                  id="profile-state"
                  value={form.state}
                  onChange={(e) => setField('state', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-country" label="Country">
                <input
                  id="profile-country"
                  value={form.country}
                  onChange={(e) => setField('country', e.target.value)}
                  className={patientInput}
                />
              </EditField>
            </EditSection>

            <EditSection title="Emergency Contact">
              <EditField id="profile-emg-name" label="Name">
                <input
                  id="profile-emg-name"
                  value={form.emergencyContactName}
                  onChange={(e) => setField('emergencyContactName', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-emg-rel" label="Relationship">
                <input
                  id="profile-emg-rel"
                  value={form.emergencyContactRelationship}
                  onChange={(e) => setField('emergencyContactRelationship', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-emg-phone" label="Phone">
                <input
                  id="profile-emg-phone"
                  value={form.emergencyContactPhone}
                  onChange={(e) => setField('emergencyContactPhone', e.target.value)}
                  className={patientInput}
                />
              </EditField>
            </EditSection>

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
              <Button
                variant="outline"
                size="sm"
                className="border-neutral-200 bg-white"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" disabled={saving} onClick={handleSave}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
