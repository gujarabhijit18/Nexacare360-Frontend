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
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const navItems = [
  { to: '/patient/dashboard', icon: LayoutDashboard, key: 'dashboard' as const },
  { to: '/patient/appointments', icon: Calendar, key: 'appointments' as const },
  { to: '/patient/records', icon: FileText, key: 'records' as const },
  { to: '/patient/lab-reports', icon: FlaskConical, key: 'labReports' as const },
  { to: '/patient/prescriptions', icon: Pill, key: 'prescriptions' as const },
  { to: '/patient/billing', icon: Receipt, key: 'billing' as const },
  { to: '/patient/documents', icon: FolderOpen, key: 'documents' as const },
  { to: '/patient/discharge-summary', icon: ClipboardCheck, key: 'dischargeSummary' as const },
  { to: '/patient/health-summary', icon: Activity, key: 'healthSummary' as const },
  { to: '/patient/notifications', icon: Bell, key: 'notifications' as const },
  { to: '/patient/profile', icon: User, key: 'profile' as const },
  { to: '/patient/settings', icon: Settings, key: 'settings' as const },
];

interface PatientSidebarProps {
  mobile?: boolean;
  onNavigate?: () => void;
}

export function PatientSidebar({ mobile, onNavigate }: PatientSidebarProps) {
  const { t, logout, unreadCount } = usePatientPortal();

  return (
    <aside
      className={`${
        mobile ? 'w-full h-full min-h-0' : 'w-64 shrink-0 h-screen'
      } sticky top-0 flex flex-col border-r border-neutral-200 bg-white min-w-0`}
    >
      <div className="p-5 border-b border-neutral-200">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-sm">
            <Heart className="text-white" size={20} />
          </div>
          <div>
            <p className="font-bold text-sm text-neutral-900">NexaCare</p>
            <p className="text-[10px] text-neutral-500 uppercase tracking-wider">Patient Portal</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map(({ to, icon: Icon, key }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                  : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span className="flex-1 min-w-0 truncate">{t.nav[key]}</span>
            {key === 'notifications' && unreadCount > 0 && (
              <span className="h-5 min-w-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-neutral-200">
        <button
          type="button"
          onClick={() => {
            logout();
            onNavigate?.();
          }}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <LogOut size={18} />
          {t.nav.logout}
        </button>
      </div>
    </aside>
  );
}
