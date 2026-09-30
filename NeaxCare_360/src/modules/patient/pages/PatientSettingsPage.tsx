import { useState } from 'react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, LanguageSwitcher } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { patientCard, patientInput, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-3 border-b border-neutral-100 last:border-0 cursor-pointer min-w-0">
      <span className="text-sm text-neutral-700 break-words">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-indigo-600' : 'bg-neutral-300'}`}
      >
        <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </button>
    </label>
  );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={`${patientCard} p-4 sm:p-5 min-w-0`}>
      <h3 className="text-sm font-bold text-neutral-900 mb-2">{title}</h3>
      {children}
    </div>
  );
}

export function PatientSettingsPage() {
  const { settings, updateSettings, showToast, logout } = usePatientPortal();
  const [pinOpen, setPinOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [newPin, setNewPin] = useState('');

  return (
    <ResponsiveLayout className="space-y-6 w-full max-w-2xl mx-auto min-w-0" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Settings"
        subtitle="Manage your preferences"
        action={<RefreshButton />}
      />

      <SettingsSection title="General">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-3 border-b border-neutral-100 min-w-0">
          <span className="text-sm text-neutral-700">Language</span>
          <LanguageSwitcher />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-3 min-w-0">
          <span className="text-sm text-neutral-700">Time Zone</span>
          <select
            value={settings.timezone}
            onChange={(e) => updateSettings({ timezone: e.target.value })}
            className="w-full sm:w-auto min-w-0 max-w-full text-sm rounded-lg border border-neutral-200 bg-white px-2 py-1 text-neutral-900 shadow-sm"
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="Asia/Dubai">Asia/Dubai (GST)</option>
            <option value="UTC">UTC</option>
          </select>
        </div>
      </SettingsSection>

      <SettingsSection title="Notifications">
        <Toggle checked={settings.smsNotifications} onChange={(v) => updateSettings({ smsNotifications: v })} label="SMS Notifications" />
        <Toggle checked={settings.emailNotifications} onChange={(v) => updateSettings({ emailNotifications: v })} label="Email Notifications" />
        <Toggle checked={settings.pushNotifications} onChange={(v) => updateSettings({ pushNotifications: v })} label="Push Notifications" />
      </SettingsSection>

      <SettingsSection title="Security">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setPinOpen(true)}>Change PIN</Button>
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => showToast('Logged out from all devices (demo)')}>
            Logout All Devices
          </Button>
          <Button variant="destructive" size="sm" onClick={logout}>Logout</Button>
        </div>
      </SettingsSection>

      <SettingsSection title="About">
        <p className="text-sm text-neutral-500">Version 1.0.0</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setPrivacyOpen(true)}>Privacy Policy</Button>
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setTermsOpen(true)}>Terms & Conditions</Button>
        </div>
      </SettingsSection>

      <Dialog open={pinOpen} onOpenChange={setPinOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">Change PIN</DialogTitle></DialogHeader>
          <input type="password" value={newPin} onChange={(e) => setNewPin(e.target.value)} placeholder="Enter new 6-digit PIN" maxLength={6} className={patientInput} />
          <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={() => { showToast('PIN updated (demo)'); setPinOpen(false); setNewPin(''); }}>Save PIN</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">Privacy Policy</DialogTitle></DialogHeader>
          <p className="text-sm text-neutral-600">Your health data is encrypted and never shared without consent. Demo portal only.</p>
        </DialogContent>
      </Dialog>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">Terms & Conditions</DialogTitle></DialogHeader>
          <p className="text-sm text-neutral-600">By using NexaCare Patient Portal you agree to our terms of service. Demo portal only.</p>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
