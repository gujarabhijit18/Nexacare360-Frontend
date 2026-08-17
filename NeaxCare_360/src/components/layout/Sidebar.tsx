import { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { ROLE_LABELS, type UserRole } from '@/data/roles';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import type { PageId } from '@/context/AppContext';
import {
  LayoutDashboard,
  Users,
  Calendar,
  CreditCard,
  Package,
  BarChart3,
  Bell,
  User,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Bot,
  UserCheck,
  Bed,
  Truck,
  Activity,
  Pill,
  ClipboardList,
  FileText,
  FlaskConical,
  MessageSquare,
  Clock,
  Building,
  ListOrdered,
  Receipt,
  Wallet,
  ShieldCheck,
  LogIn,
  ClipboardList as ClipboardListIcon,
} from 'lucide-react';
import { AI_HEALTHCARE_MODULES } from '@/config/aiModules';
import { CLINICAL_MONITORING_MODULES } from '@/config/clinicalMonitoringModules';

const ICONS: Record<PageId, React.ComponentType<{ size?: number }>> = {
  dashboard: LayoutDashboard,
  'pharmacy-dashboard': LayoutDashboard,
  'pharmacy-medicines': Pill,
  'pharmacy-inventory': Package,
  'pharmacy-prescriptions': Calendar,
  'pharmacy-billing': CreditCard,
  'pharmacy-suppliers': Users,
  'pharmacy-purchases': Truck,
  'pharmacy-reports': BarChart3,
  patients: Users,
  'doctor-management': User,
  'department-management': Building,
  'staff-management': UserCheck,
  'bed-allocation': Bed,
  appointments: Calendar,
  billing: CreditCard,
  expenses: Wallet,
  insurance: ShieldCheck,
  'transaction-history': ClipboardListIcon,
  inventory: Package,
  reports: BarChart3,
  notifications: Bell,
  profile: User,
  settings: Settings,
  'nurse-vitals': Activity,
  'nurse-medications': Pill,
  'nurse-tasks': ClipboardList,
  'nurse-lab': FlaskConical,
  'nurse-communication': MessageSquare,
  'nurse-shifts': Clock,
  'reception-token-queue': ListOrdered,
  'reception-billing': Receipt,
  'reception-check-in': LogIn,
  'prescription-management': ClipboardList,
  'medical-records': FileText,
  'lab-reports': FlaskConical,
  'lab-patient-test-management': UserCheck,
  'lab-test-orders': ClipboardList,
  'lab-samples': FlaskConical,
  'lab-processing': Activity,
  'lab-report-approval': ShieldCheck,
  'lab-result-sharing': MessageSquare,
  'lab-analytics': BarChart3,
};

const LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  'pharmacy-dashboard': 'Pharmacy Dashboard',
  'pharmacy-medicines': 'Medicine Management',
  'pharmacy-inventory': 'Inventory Management',
  'pharmacy-prescriptions': 'Prescriptions',
  'pharmacy-billing': 'Billing',
  'pharmacy-suppliers': 'Suppliers',
  'pharmacy-purchases': 'Purchase Management',
  'pharmacy-reports': 'Reports',
  patients: 'Patients',
  'doctor-management': 'Doctors',
  'department-management': 'Departments',
  'staff-management': 'Staff',
  'bed-allocation': 'Bed Allocation',
  appointments: 'Appointments',
  billing: 'Billing & Payments',
  expenses: 'Expense Management',
  insurance: 'Insurance Management',
  'transaction-history': 'Transaction Management',
  inventory: 'Resource Management',
  reports: 'Analytics & Reports',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings',
  'nurse-vitals': 'Vitals Monitoring',
  'nurse-medications': 'Medications',
  'nurse-tasks': 'Tasks',
  'nurse-lab': 'Lab & Reports',
  'nurse-communication': 'Communication',
  'nurse-shifts': 'Shift Management',
  'reception-token-queue': 'Token / Queue Management',
  'reception-billing': 'Basic Billing Information',
  'reception-check-in': 'Check-In / Check-Out',
  'prescription-management': 'Prescription Management',
  'medical-records': 'Medical Records',
  'lab-reports': 'Lab Reports',
  'lab-patient-test-management': 'Patient Test Management',
  'lab-test-orders': 'Test Orders',
  'lab-samples': 'Sample Collection',
  'lab-processing': 'Test Processing',
  'lab-report-approval': 'Reports & Approval',
  'lab-result-sharing': 'Result Sharing',
  'lab-analytics': 'Reports & Analytics',
};

interface SidebarProps {
  onOpenAI?: () => void;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ mobile, onNavigate }: SidebarProps) {
  const { currentUser, logout, notifications, theme } = useApp();
  const { role } = useParams<{ role: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [aiModulesExpanded, setAiModulesExpanded] = useState(true);
  const [cmsExpanded, setCmsExpanded] = useState(true);

  const userKey = currentUser ? `profile_override_${currentUser.email}` : 'profile_override_guest';
  const [customAvatar, setCustomAvatar] = useState('');
  const [displayName, setDisplayName] = useState(() => {
    try {
      const saved = localStorage.getItem(userKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.displayName) return parsed.displayName;
      }
    } catch {}
    return currentUser?.name || '';
  });

  useEffect(() => {
    const updateAvatar = () => {
      try {
        const saved = localStorage.getItem(userKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.avatar !== undefined && parsed.avatar !== null) {
            setCustomAvatar(parsed.avatar);
          } else {
            setCustomAvatar('');
          }
          if (parsed.displayName) {
            setDisplayName(parsed.displayName);
          } else {
            setDisplayName(currentUser?.name || '');
          }
          return;
        }
      } catch (e) {
        console.warn('Failed to parse profile avatar cache', e);
      }
      setCustomAvatar('');
      setDisplayName(currentUser?.name || '');
    };

    updateAvatar();

    window.addEventListener('profile-updated', updateAvatar);
    return () => window.removeEventListener('profile-updated', updateAvatar);
  }, [userKey, currentUser]);

  const cleanCustom = customAvatar && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';
  const avatarSrc = cleanCustom || (customAvatar === 'removed' ? '' : cleanUser);
  const userRole = (role || currentUser?.role || 'admin') as UserRole;
  const showAiModules = userRole === 'admin' || userRole === 'reception' || userRole === 'doctor';
  const showClinicalMonitoring = userRole === 'admin' || userRole === 'doctor' || userRole === 'nurse';
  const menuItems = ROLE_NAV_ITEMS[userRole] || ROLE_NAV_ITEMS.admin;
  const unread = notifications.filter((n) => !n.read).length;

  const currentPage = location.pathname.split('/').pop() as PageId || 'dashboard';
  const isAiModuleActive = AI_HEALTHCARE_MODULES.some((m) => location.pathname.endsWith(m.path));
  const isCmsModuleActive = CLINICAL_MONITORING_MODULES.some((m) => location.pathname.endsWith(m.path));
  const isModuleDropdownActive = isAiModuleActive || isCmsModuleActive;

  const go = (id: PageId) => {
    navigate(id === 'dashboard' ? `/${userRole}/dashboard` : `/${userRole}/${id}`);
    onNavigate?.();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const width = mobile ? 'w-full' : isCollapsed ? 'w-20' : 'w-72';

  const navBtnBase = 'w-full flex items-center gap-3 rounded-lg font-medium transition-colors shrink-0';
  const navBtnMain = `${navBtnBase} px-4 py-2.5 text-sm`;
  const navBtnAi = `${navBtnBase} px-3 py-2 text-xs`;

  const activeCls =
    theme === 'dark'
      ? 'bg-blue-500/10 text-cyan-400 border-l-2 border-cyan-500'
      : 'bg-purple-50 text-[#5B2D6E] border-l-2 border-[#5B2D6E]';
  const idleCls =
    theme === 'dark'
      ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900';

  return (
    <aside
      className={`h-screen flex flex-col z-30 ${width} ${mobile ? '' : 'sticky top-0'} ${theme === 'dark'
        ? 'bg-[#0b0f19] border-r border-white/5'
        : 'bg-white border-r border-slate-200 shadow-sm'
        }`}
    >
      {/* Header — fixed */}
      <div
        className={`shrink-0 p-4 flex items-center justify-between border-b ${theme === 'dark' ? 'border-white/5' : 'border-slate-200'
          }`}
      >
        <div className="flex items-center gap-3 overflow-hidden min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#5B2D6E] flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          {(!isCollapsed || mobile) && (
            <span className={`font-extrabold text-lg tracking-tight truncate ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
              NexaCare <span className={theme === 'dark' ? 'text-cyan-300' : 'text-[#5B2D6E]'}>AI 360</span>
            </span>
          )}
        </div>
        {!mobile && (
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={`shrink-0 p-1.5 rounded-lg border ${theme === 'dark'
              ? 'border-white/10 bg-white/5 text-slate-300'
              : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
          >
            {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
      </div>

      {/* Scrollable nav — all menu + AI modules */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-white/20">
        <nav className="px-3 py-2 space-y-0.5">
          {menuItems.map((id) => {
            const isActive = currentPage === id && !isModuleDropdownActive;
            const Icon = ICONS[id];
            return (
              <button
                key={id}
                type="button"
                title={LABELS[id]}
                onClick={() => go(id)}
                className={`${navBtnMain} ${isActive ? activeCls : idleCls}`}
              >
                <span className="shrink-0"><Icon size={20} /></span>
                {(!isCollapsed || mobile) && <span className="truncate text-left">{LABELS[id]}</span>}
                {id === 'notifications' && unread > 0 && (!isCollapsed || mobile) && (
                  <span className="ml-auto shrink-0 h-5 min-w-5 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                    {unread}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {showAiModules && (
          <div className={`px-3 pb-3 ${!isCollapsed || mobile ? 'pt-2' : 'pt-1'}`}>
            <button
              type="button"
              onClick={() => setAiModulesExpanded(!aiModulesExpanded)}
              title="AI Healthcare Modules"
              className={`w-full flex items-center gap-2 px-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider shrink-0 ${theme === 'dark' ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              {(!isCollapsed || mobile) && (
                <>
                  <span className="flex-1 text-left truncate">AI Healthcare Modules</span>
                  <span className="shrink-0">
                    {aiModulesExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </>
              )}
            </button>

            {aiModulesExpanded && (
              <nav className="mt-1 space-y-0.5 pl-1">
                {AI_HEALTHCARE_MODULES.filter((mod) => {
                  if (!mod.roles) return true;
                  return mod.roles.includes(userRole as 'admin' | 'reception' | 'doctor');
                }).map((mod) => {
                  const isActive = location.pathname.endsWith(mod.path);
                  const ModIcon = mod.icon;
                  return (
                    <button
                      key={mod.path}
                      type="button"
                      title={mod.label}
                      onClick={() => {
                        navigate(`/${userRole}/${mod.path}`);
                        onNavigate?.();
                      }}
                      className={`${navBtnAi} ${isActive ? activeCls : idleCls}`}
                    >
                      <span className="shrink-0"><ModIcon size={16} /></span>
                      {(!isCollapsed || mobile) && (
                        <span className="truncate text-left leading-tight">{mod.label}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        )}

        {showClinicalMonitoring && (
          <div className={`px-3 pb-3 ${!isCollapsed || mobile ? 'pt-2' : 'pt-1'}`}>
            <button
              type="button"
              onClick={() => setCmsExpanded(!cmsExpanded)}
              title="Clinical Monitoring System"
              className={`w-full flex items-center gap-2 px-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                theme === 'dark' ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500" />
              </span>
              {(!isCollapsed || mobile) && (
                <>
                  <span className="flex-1 text-left truncate">Clinical Monitoring System</span>
                  <span className="shrink-0">
                    {cmsExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </>
              )}
            </button>

            {cmsExpanded && (
              <nav className="mt-1 space-y-0.5 pl-1">
                {CLINICAL_MONITORING_MODULES.map((mod) => {
                  const isActive = location.pathname.endsWith(mod.path);
                  const ModIcon = mod.icon;
                  return (
                    <button
                      key={mod.path}
                      type="button"
                      title={mod.label}
                      onClick={() => {
                        navigate(`/${userRole}/${mod.path}`);
                        onNavigate?.();
                      }}
                      className={`${navBtnAi} ${isActive ? activeCls : idleCls}`}
                    >
                      <span className="shrink-0"><ModIcon size={16} /></span>
                      {(!isCollapsed || mobile) && (
                        <span className="truncate text-left leading-tight">{mod.label}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        )}
      </div>

      {/* Footer — fixed */}
      <div className={`shrink-0 p-3 border-t ${theme === 'dark' ? 'border-white/5' : 'border-slate-200'}`}>
        {(!isCollapsed || mobile) ? (
          <div
            className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${theme === 'dark' ? 'border-white/5 bg-white/5' : 'border-slate-200 bg-slate-50'
              }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt=""
                  className="h-9 w-9 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="h-9 w-9 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 border border-slate-200 shrink-0">
                  <User size={18} />
                </div>
              )}
              <div className="text-left overflow-hidden min-w-0">
                <h4 
                  className="font-semibold text-sm truncate"
                  style={{ color: theme === 'dark' ? '#ffffff' : '#090d16' }}
                >
                  {displayName}
                </h4>
                <p className="text-xs text-slate-500 truncate">
                  {currentUser ? ROLE_LABELS[currentUser.role] : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 shrink-0"
            >
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            className="w-full p-2 flex justify-center text-slate-500 hover:text-rose-600"
          >
            <LogOut size={18} />
          </button>
        )}
      </div>
    </aside>
  );
}
