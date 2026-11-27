import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  FileText,
  FlaskConical,
  Pill,
  Receipt,
  FolderOpen,
  ClipboardCheck,
  Activity,
  Bell,
  User,
  Settings,
  LogOut,
  Heart,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { getInitials } from '../services/patientPortalApi';

const navGroups = [
  {
    title: 'Overview',
    items: [
      { to: '/patient/dashboard', icon: LayoutDashboard, key: 'dashboard' as const },
      { to: '/patient/appointments', icon: Calendar, key: 'appointments' as const },
      { to: '/patient/health-summary', icon: Activity, key: 'healthSummary' as const },
    ],
  },
  {
    title: 'Medical Care',
    items: [
      { to: '/patient/prescriptions', icon: Pill, key: 'prescriptions' as const },
      { to: '/patient/lab-reports', icon: FlaskConical, key: 'labReports' as const },
      { to: '/patient/records', icon: FileText, key: 'records' as const },
      { to: '/patient/discharge-summary', icon: ClipboardCheck, key: 'dischargeSummary' as const },
      { to: '/patient/documents', icon: FolderOpen, key: 'documents' as const },
    ],
  },
  {
    title: 'Finance & Tools',
    items: [
      { to: '/patient/billing', icon: Receipt, key: 'billing' as const },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/patient/notifications', icon: Bell, key: 'notifications' as const },
      { to: '/patient/profile', icon: User, key: 'profile' as const },
      { to: '/patient/settings', icon: Settings, key: 'settings' as const },
    ],
  },
];

interface PatientSidebarProps {
  mobile?: boolean;
  onNavigate?: () => void;
}

export function PatientSidebar({ mobile, onNavigate }: PatientSidebarProps) {
  const { t, logout, unreadCount, patient, switchPatient, availablePatientsForHospital } = usePatientPortal();
  const displayName = patient.fullName || 'Patient';
  const initials = getInitials(displayName);
  const hasMultiple = availablePatientsForHospital.length > 1;

  return (
    <aside
      className={`${
        mobile ? 'w-full h-full min-h-0' : 'w-64 xl:w-72 shrink-0 h-screen'
      } sticky top-0 flex flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-md min-w-0 select-none shadow-[2px_0_12px_rgba(15,23,42,0.02)]`}
    >
      {/* Brand logo header */}
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Heart className="text-white fill-white/20" size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-base tracking-tight text-slate-900">NexaCare</span>
              <span className="px-1.5 py-0.2 rounded-md bg-indigo-50 border border-indigo-100/80 text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                360
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-400">Patient Portal</p>
          </div>
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-6 scrollbar-thin scrollbar-thumb-slate-200">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              {group.title}
            </p>
            {group.items.map(({ to, icon: Icon, key }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/20'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={18}
                      className={`shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                        isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-600'
                      }`}
                    />
                    <span className="flex-1 min-w-0 truncate">{t.nav[key]}</span>
                    {key === 'notifications' && unreadCount > 0 && (
                      <span
                        className={`h-5 min-w-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center transition-colors ${
                          isActive
                            ? 'bg-white text-indigo-700'
                            : 'bg-rose-500 text-white shadow-sm'
                        }`}
                      >
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                    {isActive && (
                      <ChevronRight size={14} className="text-white/70 shrink-0" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Active Patient Widget & Logout */}
      <div className="p-3 border-t border-slate-100 space-y-2 bg-slate-50/50">
        <div className="rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            {patient.photoUrl ? (
              <img
                src={patient.photoUrl}
                alt={displayName}
                className="h-8 w-8 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{displayName}</p>
              <p className="text-[10px] text-slate-400 font-mono truncate">
                {patient.uhid ? `UHID: ${patient.uhid}` : 'Active Patient'}
              </p>
            </div>
            {hasMultiple && (
              <button
                type="button"
                onClick={() => {
                  switchPatient();
                  onNavigate?.();
                }}
                title="Switch Patient"
                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors shrink-0"
              >
                <RefreshCw size={13} />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            onNavigate?.();
          }}
          className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors"
        >
          <LogOut size={16} className="shrink-0" />
          <span>{t.nav.logout}</span>
        </button>
      </div>
    </aside>
  );
}
