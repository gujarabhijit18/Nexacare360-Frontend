import { useState } from 'react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, LanguageSwitcher } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { patientCard, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Globe, Bell, Shield, Info, LogOut, CheckCircle2, ShieldCheck, User } from 'lucide-react';

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0 min-w-0">
      <div className="min-w-0 flex-1 pr-4">
        <span className="text-sm font-semibold text-slate-800 block">{label}</span>
        {description && <span className="text-xs text-slate-400 block mt-0.5">{description}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 ${
          checked ? 'bg-indigo-600' : 'bg-slate-200'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  );
}

function SettingsSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Globe;
  children: React.ReactNode;
}) {
  return (
    <div className={`${patientCard} p-5 sm:p-6 min-w-0 border-slate-200/80 shadow-xs`}>
      <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
        <div className="h-8 w-8 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
          <Icon size={16} />
        </div>
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export function PatientSettingsPage() {
  const { settings, updateSettings, refreshPortalData, isRefreshing, authAccount, logout } = usePatientPortal();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  return (
    <ResponsiveLayout className="space-y-6 w-full max-w-2xl mx-auto min-w-0 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Account Preferences"
        subtitle="Manage communication channels, language, regional settings & security"
        badge="Portal Settings"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      <SettingsSection title="General & Regional" icon={Globe}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-3 border-b border-slate-100 min-w-0">
          <div>
            <span className="text-sm font-semibold text-slate-800 block">Language Preference</span>
            <span className="text-xs text-slate-400 block mt-0.5">Switch portal display language</span>
          </div>
          <LanguageSwitcher />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-3 min-w-0">
          <div>
            <span className="text-sm font-semibold text-slate-800 block">Time Zone</span>
            <span className="text-xs text-slate-400 block mt-0.5">For appointment reminders & timestamps</span>
          </div>
          <select
            value={settings.timezone}
            onChange={(e) => updateSettings({ timezone: e.target.value })}
            className="w-full sm:w-auto min-w-0 max-w-full text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 shadow-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST · UTC+5:30)</option>
            <option value="Asia/Dubai">Asia/Dubai (GST · UTC+4:00)</option>
            <option value="UTC">UTC (Coordinated Universal Time)</option>
          </select>
        </div>
      </SettingsSection>

      <SettingsSection title="Communication & Notifications" icon={Bell}>
        <Toggle
          checked={settings.smsNotifications}
          onChange={(v) => updateSettings({ smsNotifications: v })}
          label="SMS Reminders"
          description="Receive SMS alerts for upcoming appointments & lab results"
        />
        <Toggle
          checked={settings.emailNotifications}
          onChange={(v) => updateSettings({ emailNotifications: v })}
          label="Email Notifications"
          description="Receive clinical summaries & billing invoices via email"
        />
        <Toggle
          checked={settings.pushNotifications}
          onChange={(v) => updateSettings({ pushNotifications: v })}
          label="Portal In-App Alerts"
          description="Receive instant alerts inside the patient portal header"
        />
      </SettingsSection>

      <SettingsSection title="Security & Verified Session" icon={Shield}>
        <div className="space-y-3.5">
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/80 border border-emerald-100 text-xs text-emerald-800">
            <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold">Verified Session Active</p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                Authenticated via OTP verification
                {authAccount?.email || authAccount?.phone ? ` (${authAccount.email || authAccount.phone})` : ''}.
              </p>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">Sign out from this browser session anytime.</p>
            <Button
              variant="destructive"
              size="sm"
              onClick={logout}
              className="rounded-xl text-xs font-semibold"
            >
              <LogOut size={13} className="mr-1.5" />
              Sign Out Session
            </Button>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Hospital Terms & Privacy" icon={Info}>
        <p className="text-xs text-slate-500">
          NexaCare 360 Patient Portal · Version 2.0 (High Security Healthcare Edition)
        </p>
        <div className="flex flex-wrap gap-2.5 mt-4">
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs rounded-xl"
            onClick={() => setPrivacyOpen(true)}
          >
            Privacy Policy
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs rounded-xl"
            onClick={() => setTermsOpen(true)}
          >
            Terms & Conditions
          </Button>
        </div>
      </SettingsSection>

      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">Privacy & Health Record Security</DialogTitle>
          </DialogHeader>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
            Your medical records and personal health information are encrypted at rest and in transit.
            Access is strictly governed by HIPAA and NABH guidelines, and records are isolated exclusively
            to your authenticated patient profile and authorized care teams.
          </p>
        </DialogContent>
      </Dialog>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">Terms of Clinical Portal Access</DialogTitle>
          </DialogHeader>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
            By utilizing the NexaCare Patient Portal, you confirm that you are the patient or an authorized
            guardian. Online consultation appointments are subject to clinic scheduling confirmations, and
            emergency medical situations require immediate in-person hospital attention.
          </p>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
