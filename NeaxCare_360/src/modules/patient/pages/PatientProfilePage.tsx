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
  ShieldCheck,
  Building2,
  HeartPulse,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import type { PatientProfile } from '../types';
import { PatientPageHeader, SkeletonList } from '../components';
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
    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors">
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {Icon && <Icon size={12} className={accent ?? 'text-slate-400'} />}
        {label}
      </p>
      <p className="mt-1 text-sm font-bold text-slate-900 break-words">{value || '—'}</p>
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
    <section className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
      <div className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl border ${iconClass}`}>
          <Icon size={15} />
        </div>
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">{title}</h3>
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
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

function EditSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">{title}</p>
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
    gender: patient.gender && patient.gender !== '—' ? patient.gender : '',
    dateOfBirth: patient.dateOfBirth || '',
    bloodGroup: patient.bloodGroup && patient.bloodGroup !== '—' ? patient.bloodGroup : '',
    maritalStatus: patient.maritalStatus && patient.maritalStatus !== '—' ? patient.maritalStatus : '',
    phone: patient.phone || '',
    email: patient.email || '',
    address: patient.address || '',
    city: patient.city || '',
    state: patient.state || '',
    country: patient.country || '',
    emergencyContactName: patient.emergencyContactName || '',
    emergencyContactRelationship: patient.emergencyContactRelationship || '',
    emergencyContactPhone: patient.emergencyContactPhone || '',
  };
}

export function PatientProfilePage() {
  const { patient, isLoading, updateProfile, refreshPortalData, isRefreshing, showToast } = usePatientPortal();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProfileForm>(() => profileToForm(patient));

  if (isLoading) return <SkeletonList count={3} />;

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
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Personal & Medical Profile"
        subtitle="Identity verification, contact details & emergency care contacts"
        badge="Patient Identity"
        action={
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />
            <Button
              variant="outline"
              size="sm"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl font-semibold text-xs h-9 px-3"
              onClick={openEdit}
            >
              <Edit size={13} className="mr-1.5" /> Edit Profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl font-semibold text-xs h-9 px-3"
              onClick={() => {
                window.print();
                showToast('Profile ready to print');
              }}
            >
              <Download size={13} className="mr-1.5" /> Print Card
            </Button>
          </div>
        }
      />

      {/* Identity hero banner */}
      <div className={`${patientCard} overflow-hidden border-slate-200 shadow-xs`}>
        <div className="h-28 bg-gradient-to-r from-indigo-600 via-indigo-700 to-sky-600 relative overflow-hidden" />
        <div className="relative px-5 pb-6 pt-0 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="-mt-14 shrink-0">
                {patient.photoUrl ? (
                  <img
                    src={patient.photoUrl}
                    alt={patient.fullName}
                    className="h-28 w-28 rounded-3xl border-4 border-white object-cover shadow-lg"
                  />
                ) : (
                  <div className="flex h-28 w-28 items-center justify-center rounded-3xl border-4 border-white bg-gradient-to-tr from-indigo-600 to-cyan-500 text-3xl font-black text-white shadow-lg">
                    {getInitials(patient.fullName)}
                  </div>
                )}
              </div>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight break-words">
                    {patient.fullName}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    <ShieldCheck size={12} /> Verified Patient
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-mono font-medium text-slate-500">
                  <IdCard size={13} className="text-slate-400" />
                  UHID: <span className="font-bold text-slate-800">{patient.patientId}</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 rounded-xl border border-rose-200/80 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                    <Droplets size={12} />
                    Blood: {patient.bloodGroup || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                    {patient.age > 0 ? `${patient.age} Yrs` : 'Age —'} · {patient.gender || '—'}
                  </span>
                  {patient.maritalStatus && patient.maritalStatus !== '—' && (
                    <span className="inline-flex items-center gap-1 rounded-xl border border-indigo-200/80 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                      {patient.maritalStatus}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:w-64">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Primary Phone</p>
                <p className="mt-1 truncate text-xs font-bold text-slate-900">{patient.phone || '—'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">City / State</p>
                <p className="mt-1 truncate text-xs font-bold text-slate-900">{patient.city || '—'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <SectionCard title="Personal Information" icon={User} iconClass="bg-indigo-50 text-indigo-600 border-indigo-100">
          <InfoCell label="Full Name" value={patient.fullName} icon={User} />
          <InfoCell label="Gender" value={patient.gender} />
          <InfoCell label="Age" value={patient.age > 0 ? `${patient.age} years` : '—'} />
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

        <SectionCard title="Contact Information" icon={Phone} iconClass="bg-sky-50 text-sky-600 border-sky-100">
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
          iconClass="bg-rose-50 text-rose-600 border-rose-100"
          cols={3}
        >
          <InfoCell label="Contact Name" value={patient.emergencyContactName} icon={User} />
          <InfoCell label="Relationship" value={patient.emergencyContactRelationship} />
          <InfoCell label="Emergency Phone" value={patient.emergencyContactPhone} icon={Phone} />
        </SectionCard>
      </div>

      {/* Edit Profile Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className={`${patientDialogContent} max-w-2xl border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">Update Profile Details</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 mt-2">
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
                  <option value="">Select Gender</option>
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
                  <option value="">Select Blood Group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </EditField>
            </EditSection>

            <EditSection title="Contact Information">
              <EditField id="profile-phone" label="Phone">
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
              <EditField id="profile-address" label="Address">
                <input
                  id="profile-address"
                  value={form.address}
                  onChange={(e) => setField('address', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-city" label="City">
                <input
                  id="profile-city"
                  value={form.city}
                  onChange={(e) => setField('city', e.target.value)}
                  className={patientInput}
                />
              </EditField>
            </EditSection>

            <EditSection title="Emergency Contact">
              <EditField id="profile-em-name" label="Contact Name">
                <input
                  id="profile-em-name"
                  value={form.emergencyContactName}
                  onChange={(e) => setField('emergencyContactName', e.target.value)}
                  className={patientInput}
                />
              </EditField>
              <EditField id="profile-em-phone" label="Contact Phone">
                <input
                  id="profile-em-phone"
                  value={form.emergencyContactPhone}
                  onChange={(e) => setField('emergencyContactPhone', e.target.value)}
                  className={patientInput}
                />
              </EditField>
            </EditSection>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-4">
            <Button variant="outline" onClick={() => setEditOpen(false)} className="rounded-xl">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">
              {saving ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
