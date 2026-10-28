import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '@/context/AppContext';
import { ROLE_LABELS, type UserRole } from '@/data/roles';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import { PROFILE_UPDATED_EVENT, resolveUserAvatarUrl } from '@/utils/userProfileSync';
import { toTitleCase } from '@/utils/formatDisplayText';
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
  Stethoscope,
  DoorOpen,
  FileSpreadsheet,
  LogOut as LogOutIcon,
  Flame,
  Radio,
  CheckSquare,
} from 'lucide-react';
import { AI_HEALTHCARE_MODULES } from '@/config/aiModules';
import { CLINICAL_MONITORING_MODULES } from '@/config/clinicalMonitoringModules';

const ICONS: Record<PageId, React.ComponentType<{ size?: number; className?: string }>> = {
  dashboard: LayoutDashboard,
  'pharmacy-dashboard': LayoutDashboard,
  'pharmacy-medicines': Pill,
  'pharmacy-inventory': Package,
  'pharmacy-prescriptions': Calendar,
  'pharmacy-dispense': Package,
  'pharmacy-billing': CreditCard,
  'pharmacy-suppliers': Users,
  'pharmacy-purchases': Truck,
  'pharmacy-reports': BarChart3,
  patients: Users,
  'doctor-management': User,
  'department-management': Building,
  'staff-management': UserCheck,
  'bed-allocation': Bed,
  consultation: Stethoscope,
  admissions: DoorOpen,
  'admissions-new': DoorOpen,
  ipd: FileSpreadsheet,
  discharge: LogOutIcon,
  'discharge-clearances': LogOutIcon,
  housekeeping: CheckSquare,
  emergency: Flame,
  'radiology-orders': Radio,
  'radiology-schedule': Clock,
  'radiology-processing': Activity,
  'radiology-reports': FileText,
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
  'pharmacy-dispense': 'Dispense & Returns',
  'pharmacy-billing': 'Pharmacy Billing',
  'pharmacy-suppliers': 'Suppliers',
  'pharmacy-purchases': 'Purchase Management',
  'pharmacy-reports': 'Reports',
  patients: 'Patients',
  'doctor-management': 'Doctors',
  'department-management': 'Departments',
  'staff-management': 'Staff',
  'bed-allocation': 'Bed Allocation',
  consultation: 'Doctor Consultation',
  admissions: 'IPD Admissions',
  'admissions-new': 'New IPD Admission',
  ipd: 'IPD Treatment Chart',
  discharge: 'Discharge Management',
  'discharge-clearances': 'Discharge & Clearances',
  housekeeping: 'Housekeeping Queue',
  emergency: 'ED Emergency Triage',
  'radiology-orders': 'Radiology Orders',
  'radiology-schedule': 'Radiology Schedule',
  'radiology-processing': 'Radiology Processing',
  'radiology-reports': 'Radiology Reports',
  appointments: 'Appointments',
  billing: 'Billing & Payments',
  expenses: 'Expense Management',
  insurance: 'Insurance Management',
  'transaction-history': 'Transaction Management',
  inventory: 'Inventory Management',
  reports: 'Analytics & Reports',
  notifications: 'Notifications',
  profile: 'My Profile',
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
  'lab-patient-test-management': 'New Lab Test',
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
  const { t } = useTranslation();
  const { currentUser, logout, notifications, theme } = useApp();
  const { role } = useParams<{ role: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const userRole = (role || currentUser?.role || 'admin') as UserRole;

  const getPageLabel = (id: PageId | string): string => {
    const fallback = (LABELS as Record<string, string>)[id] || String(id);
    switch (id) {
      case 'dashboard':
        return userRole === 'pharmacy'
          ? String(t('sidebar.dashboard', 'Dashboard'))
          : String(t('sidebar.dashboard', fallback));
      case 'pharmacy-dashboard':
        return String(t('sidebar.pharmacyDashboard', fallback));
      case 'pharmacy-medicines':
      case 'medicines':
        return String(t('sidebar.pharmacyMedicines', fallback));
      case 'pharmacy-inventory':
        return String(t('sidebar.pharmacyInventory', fallback));
      case 'inventory':
        return userRole === 'pharmacy'
          ? String(t('sidebar.pharmacyInventory', fallback))
          : String(t('sidebar.inventory', fallback));
      case 'pharmacy-prescriptions':
      case 'prescriptions':
        return String(t('sidebar.pharmacyPrescriptions', fallback));
      case 'reception-billing':
        return String(t('sidebar.receptionBilling', 'Basic Billing Information'));
      case 'pharmacy-billing':
        return String(t('sidebar.pharmaBilling', 'Pharmacy Billing'));
      case 'pharmacy-dispense':
      case 'dispense':
      case 'dispense-returns':
        return String(t('sidebar.pharmacyDispense', fallback));
      case 'pharmacy-suppliers':
      case 'suppliers':
        return String(t('sidebar.pharmacySuppliers', fallback));
      case 'pharmacy-purchases':
      case 'purchases':
        return String(t('sidebar.pharmacyPurchases', fallback));
      case 'pharmacy-reports':
        return String(t('sidebar.pharmacyReports', fallback));
      case 'reports':
        return userRole === 'pharmacy'
          ? String(t('sidebar.pharmacyReports', fallback))
          : String(t('sidebar.reports', fallback));
      case 'notifications':
        return String(t('sidebar.notifications', fallback));
      case 'profile':
        return String(t('sidebar.profile', fallback));
      case 'settings':
        return String(t('sidebar.settings', fallback));
      case 'reception-token-queue':
        return String(t('sidebar.receptionTokenQueue', fallback));
      case 'reception-check-in':
        return String(t('sidebar.receptionCheckIn', fallback));
      case 'doctor-management':
        return String(t('sidebar.doctorManagement', fallback));
      case 'department-management':
        return String(t('sidebar.departmentManagement', fallback));
      case 'staff-management':
        return String(t('sidebar.staffManagement', fallback));
      case 'bed-allocation':
        return String(t('sidebar.bedAllocation', fallback));
      case 'room-charges-setup':
        return String(t('sidebar.roomChargesSetup', fallback));
      case 'admissions':
        return String(t('sidebar.admissions', fallback));
      case 'admissions-new':
        return String(t('sidebar.admissionsNew', fallback));
      case 'ipd':
        return String(t('sidebar.ipd', fallback));
      case 'discharge':
        return String(t('sidebar.discharge', fallback));
      case 'discharge-clearances':
        return String(t('sidebar.dischargeClearances', fallback));
      case 'consultation':
        return String(t('sidebar.consultation', fallback));
      case 'prescription-management':
        return String(t('sidebar.prescriptionManagement', fallback));
      case 'medical-records':
        return String(t('sidebar.medicalRecords', fallback));
      case 'lab-reports':
        return String(t('sidebar.labReports', fallback));
      case 'lab-patient-test-management':
        return String(t('sidebar.labPatientTestManagement', fallback));
      case 'lab-test-orders':
        return String(t('sidebar.labTestOrders', fallback));
      case 'lab-samples':
        return String(t('sidebar.labSamples', fallback));
      case 'lab-processing':
        return String(t('sidebar.labProcessing', fallback));
      case 'lab-report-approval':
        return String(t('sidebar.labReportApproval', fallback));
      case 'lab-result-sharing':
        return String(t('sidebar.labResultSharing', fallback));
      case 'lab-analytics':
        return String(t('sidebar.labAnalytics', fallback));
      case 'patients':
        return String(t('sidebar.patients', fallback));
      case 'appointments':
        return String(t('sidebar.appointments', fallback));
      case 'billing':
        return String(t('sidebar.billing', fallback));
      case 'expenses':
        return String(t('sidebar.expenses', fallback));
      case 'insurance':
        return String(t('sidebar.insurance', fallback));
      case 'transaction-history':
        return String(t('sidebar.transactionHistory', fallback));
      case 'nurse-vitals':
        return String(t('sidebar.nurseVitals', fallback));
      case 'nurse-medications':
        return String(t('sidebar.nurseMedications', fallback));
      case 'nurse-tasks':
        return String(t('sidebar.nurseTasks', fallback));
      case 'nurse-lab':
        return String(t('sidebar.nurseLab', fallback));
      case 'nurse-communication':
        return String(t('sidebar.nurseCommunication', fallback));
      case 'nurse-shifts':
        return String(t('sidebar.nurseShifts', fallback));
      case 'radiology-orders':
        return String(t('sidebar.radiologyOrders', fallback));
      case 'radiology-schedule':
        return String(t('sidebar.radiologySchedule', fallback));
      case 'radiology-processing':
        return String(t('sidebar.radiologyProcessing', fallback));
      case 'radiology-reports':
        return String(t('sidebar.radiologyReports', fallback));
      case 'housekeeping':
        return String(t('sidebar.housekeeping', fallback));
      case 'emergency':
        return String(t('sidebar.emergency', fallback));
      default:
        return fallback;
    }
  };

  // Persistent sidebar collapse state
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexacare_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [aiModulesExpanded, setAiModulesExpanded] = useState(true);
  const [cmsExpanded, setCmsExpanded] = useState(true);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('nexacare_sidebar_collapsed', String(next));
      } catch { }
      return next;
    });
  };

  const userKey = currentUser ? `profile_override_${currentUser.email}` : 'profile_override_guest';
  const [customAvatar, setCustomAvatar] = useState('');
  const [displayName, setDisplayName] = useState(() => {
    try {
      const saved = localStorage.getItem(userKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.displayName) return parsed.displayName;
      }
    } catch { }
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
    window.addEventListener(PROFILE_UPDATED_EVENT, updateAvatar);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, updateAvatar);
  }, [userKey, currentUser]);

  const cleanCustom = customAvatar && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';
  const rawAvatar = cleanCustom || (customAvatar === 'removed' ? '' : cleanUser);
  const avatarSrc = resolveUserAvatarUrl(rawAvatar);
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

  const isCollapsedState = !mobile && isCollapsed;
  const widthClass = mobile ? 'w-full' : isCollapsed ? 'w-20' : 'w-72';

  const isDark = theme === 'dark';

  return (
    <aside
      className={`${mobile ? 'h-full' : 'h-[100dvh]'} flex flex-col shrink-0 min-w-0 z-30 transition-[width] duration-300 ease-in-out select-none ${widthClass} ${mobile ? 'pb-4' : 'sticky top-0'
        } ${isDark
          ? 'bg-[#0b0f19] border-r border-white/10 shadow-2xl'
          : 'bg-white border-r border-neutral-200 shadow-sm'
        }`}
    >
      {/* Header — Brand Logo & Collapse Toggle */}
      <div
        className={`shrink-0 h-16 px-4 flex items-center justify-between border-b transition-colors ${isDark ? 'border-white/10 bg-[#0b0f19]/80 backdrop-blur-md' : 'border-neutral-100 bg-white/80 backdrop-blur-md'
          }`}
      >
        <div className={`flex items-center gap-3 min-w-0 ${isCollapsedState ? 'justify-center w-full' : ''}`}>
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 p-0.5 shadow-md shadow-indigo-500/20 shrink-0 flex items-center justify-center">
            <div className="h-full w-full bg-[#0b0f19] rounded-[10px] flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-indigo-400 animate-pulse" />
            </div>
          </div>
          {!isCollapsedState && (
            <div className="flex flex-col truncate">
              <span className={`font-black text-base tracking-tight truncate leading-tight ${isDark ? 'text-white' : 'text-neutral-900'}`}>
                NexaCare <span className="text-indigo-600 font-black">360</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500/90">
                Healthcare
              </span>
            </div>
          )}
        </div>

        {!mobile && !isCollapsedState && (
          <button
            type="button"
            onClick={toggleCollapse}
            title="Collapse Sidebar"
            className={`shrink-0 p-2 rounded-xl border transition-all hover:scale-105 active:scale-95 cursor-pointer ${isDark
              ? 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
              : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {/* Collapse Button Centered when Collapsed */}
      {!mobile && isCollapsedState && (
        <div className="shrink-0 flex justify-center py-2 border-b border-neutral-100 dark:border-white/5">
          <button
            type="button"
            onClick={toggleCollapse}
            title="Expand Sidebar"
            className={`p-2 rounded-xl border transition-all hover:scale-110 active:scale-95 cursor-pointer ${isDark
              ? 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
              : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Main Navigation Items */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-dark overflow-x-hidden py-3 px-3 space-y-4">
        {/* Core Navigation Items */}
        <div className="space-y-1">
          {!isCollapsedState && (
            <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
              {t('sidebar.mainMenu', 'Main Menu')}
            </p>
          )}
          <nav className="space-y-1">
            {menuItems.map((id) => {
              const isActive = (id === 'dashboard' || id === 'pharmacy-dashboard')
                ? (currentPage === 'dashboard' || currentPage === 'pharmacy-dashboard') && !isModuleDropdownActive
                : currentPage === id && !isModuleDropdownActive;
              const Icon = ICONS[id];

              return (
                <button
                  key={id}
                  type="button"
                  title={isCollapsedState ? getPageLabel(id) : undefined}
                  onClick={() => go(id)}
                  className={`w-full relative flex items-center rounded-xl font-semibold transition-all duration-200 cursor-pointer ${isCollapsedState ? 'justify-center p-3' : 'px-3.5 py-2.5 gap-3 text-xs'
                    } ${isActive
                      ? isDark
                        ? 'bg-indigo-600 text-white font-bold shadow-lg shadow-indigo-600/30'
                        : 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/20'
                      : isDark
                        ? 'text-neutral-400 hover:bg-white/5 hover:text-neutral-100'
                        : 'text-neutral-600 hover:bg-neutral-100/80 hover:text-neutral-900'
                    }`}
                >
                  {/* Left Active Indicator Bar for Expanded Mode */}
                  {isActive && !isCollapsedState && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-white" />
                  )}

                  <span className="shrink-0 relative">
                    <Icon size={18} />
                  </span>

                  {!isCollapsedState && (
                    <span className="truncate flex-1 text-left">{getPageLabel(id)}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* AI Healthcare Modules */}
        {showAiModules && (
          <div className="space-y-1 pt-2 border-t border-neutral-100 dark:border-white/5">
            <button
              type="button"
              onClick={() => setAiModulesExpanded(!aiModulesExpanded)}
              title={isCollapsedState ? String(t('sidebar.aiHealthcareModules', 'AI Healthcare Modules')) : undefined}
              className={`w-full flex items-center rounded-xl transition-colors shrink-0 ${isCollapsedState ? 'justify-center p-2.5' : 'px-3 py-2 gap-2 text-[10px] font-extrabold uppercase tracking-wider'
                } ${isDark ? 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5' : 'text-neutral-500 hover:text-neutral-800 hover:bg-neutral-50'
                }`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              {!isCollapsedState && (
                <>
                  <span className="flex-1 text-left truncate">{t('sidebar.aiHealthcareModules', 'AI Healthcare Modules')}</span>
                  <span className="shrink-0">
                    {aiModulesExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </>
              )}
            </button>

            {(aiModulesExpanded || isCollapsedState) && (
              <nav className="space-y-1">
                {AI_HEALTHCARE_MODULES.filter((mod) => {
                  if (!mod.roles) return true;
                  return mod.roles.includes(userRole as 'admin' | 'reception' | 'doctor');
                }).map((mod) => {
                  const isActive = location.pathname.endsWith(mod.path);
                  const ModIcon = mod.icon;
                  const modLabel = String(t(`sidebar.aiModules.${mod.path}`, mod.label));
                  return (
                    <button
                      key={mod.path}
                      type="button"
                      title={isCollapsedState ? modLabel : undefined}
                      onClick={() => {
                        navigate(`/${userRole}/${mod.path}`);
                        onNavigate?.();
                      }}
                      className={`w-full relative flex items-center rounded-xl text-xs font-semibold transition-all cursor-pointer ${isCollapsedState ? 'justify-center p-2.5' : 'px-3 py-2 gap-2.5'
                        } ${isActive
                          ? isDark
                            ? 'bg-emerald-500/20 text-emerald-300 font-bold border-l-2 border-emerald-400'
                            : 'bg-emerald-50 text-emerald-800 font-bold border-l-2 border-emerald-600'
                          : isDark
                            ? 'text-neutral-400 hover:bg-white/5 hover:text-neutral-200'
                            : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                        }`}
                    >
                      <span className="shrink-0"><ModIcon size={16} /></span>
                      {!isCollapsedState && (
                        <span className="truncate text-left leading-tight">{modLabel}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        )}

        {/* Clinical Monitoring System */}
        {showClinicalMonitoring && (
          <div className="space-y-1 pt-2 border-t border-neutral-100 dark:border-white/5">
            <button
              type="button"
              onClick={() => setCmsExpanded(!cmsExpanded)}
              title={isCollapsedState ? String(t('sidebar.clinicalMonitoring', 'Clinical Monitoring')) : undefined}
              className={`w-full flex items-center rounded-xl transition-colors shrink-0 ${isCollapsedState ? 'justify-center p-2.5' : 'px-3 py-2 gap-2 text-[10px] font-extrabold uppercase tracking-wider'
                } ${isDark ? 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5' : 'text-neutral-500 hover:text-neutral-800 hover:bg-neutral-50'
                }`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500" />
              </span>
              {!isCollapsedState && (
                <>
                  <span className="flex-1 text-left truncate">{t('sidebar.clinicalMonitoring', 'Clinical Monitoring')}</span>
                  <span className="shrink-0">
                    {cmsExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </>
              )}
            </button>

            {(cmsExpanded || isCollapsedState) && (
              <nav className="space-y-1">
                {CLINICAL_MONITORING_MODULES.map((mod) => {
                  const isActive = location.pathname.endsWith(mod.path);
                  const ModIcon = mod.icon;
                  const modLabel = String(t(`sidebar.cmsModules.${mod.path}`, mod.label));
                  return (
                    <button
                      key={mod.path}
                      type="button"
                      title={isCollapsedState ? modLabel : undefined}
                      onClick={() => {
                        navigate(`/${userRole}/${mod.path}`);
                        onNavigate?.();
                      }}
                      className={`w-full relative flex items-center rounded-xl text-xs font-semibold transition-all cursor-pointer ${isCollapsedState ? 'justify-center p-2.5' : 'px-3 py-2 gap-2.5'
                        } ${isActive
                          ? isDark
                            ? 'bg-cyan-500/20 text-cyan-300 font-bold border-l-2 border-cyan-400'
                            : 'bg-cyan-50 text-cyan-900 font-bold border-l-2 border-cyan-600'
                          : isDark
                            ? 'text-neutral-400 hover:bg-white/5 hover:text-neutral-200'
                            : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                        }`}
                    >
                      <span className="shrink-0"><ModIcon size={16} /></span>
                      {!isCollapsedState && (
                        <span className="truncate text-left leading-tight">{modLabel}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        )}
      </div>

      {/* Footer — User Profile Card & Logout */}
      <div className={`shrink-0 p-3 border-t ${isDark ? 'border-white/10 bg-[#0b0f19]' : 'border-neutral-100 bg-white'}`}>
        {!isCollapsedState ? (
          <div
            className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all ${isDark ? 'border-white/10 bg-white/5 hover:bg-white/10' : 'border-neutral-200/80 bg-neutral-50/80 hover:bg-neutral-100/60'
              }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative shrink-0">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt=""
                    className="h-10 w-10 rounded-xl object-cover border border-indigo-200 shadow-xs"
                  />
                ) : (
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-xs">
                    <User size={20} />
                  </div>
                )}
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-900" />
              </div>
              <div className="text-left overflow-hidden min-w-0 flex-1">
                <h4
                  className="font-bold text-xs truncate leading-tight"
                  style={{ color: isDark ? '#ffffff' : '#090d16' }}
                >
                  {toTitleCase(displayName)}
                </h4>
                <p className="text-[10px] font-semibold text-neutral-500 truncate mt-0.5">
                  {currentUser ? (t(`roles.${currentUser.role}`, ROLE_LABELS[currentUser.role]) || ROLE_LABELS[currentUser.role]) : 'User'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="p-2 rounded-xl text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all shrink-0 cursor-pointer"
            >
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="relative group cursor-pointer" onClick={() => navigate(`/${userRole}/profile`)}>
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt=""
                  className="h-10 w-10 rounded-xl object-cover border border-indigo-200 shadow-xs"
                />
              ) : (
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-xs">
                  <User size={20} />
                </div>
              )}
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-900" />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="w-full p-2.5 flex justify-center rounded-xl text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
            >
              <LogOut size={18} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
