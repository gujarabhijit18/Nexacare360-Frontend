import { useState } from 'react';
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
  Sparkles,
  Bot,
} from 'lucide-react';

const ICONS: Record<PageId, React.ComponentType<{ size?: number }>> = {
  dashboard: LayoutDashboard,
  patients: Users,
  appointments: Calendar,
  billing: CreditCard,
  inventory: Package,
  reports: BarChart3,
  notifications: Bell,
  profile: User,
  settings: Settings,
  'ai-assistant': Bot,
};

const LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  patients: 'Patients',
  appointments: 'Appointments',
  billing: 'Billing & Payments',
  inventory: 'Inventory',
  reports: 'Analytics & Reports',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings',
  'ai-assistant': 'AI Assistant',
};

interface SidebarProps {
  onOpenAI?: () => void;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ onOpenAI, mobile, onNavigate }: SidebarProps) {
  const { currentUser, logout, notifications, theme } = useApp();
  const { role } = useParams<{ role: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const userRole = (role || currentUser?.role || 'admin') as UserRole;
  const menuItems = ROLE_NAV_ITEMS[userRole] || ROLE_NAV_ITEMS.admin;
  const unread = notifications.filter((n) => !n.read).length;

  const currentPage = location.pathname.split('/').pop() as PageId || 'dashboard';

  const go = (id: PageId) => {
    navigate(id === 'dashboard' ? `/${userRole}/dashboard` : `/${userRole}/${id}`);
    onNavigate?.();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const width = mobile ? 'w-full' : isCollapsed ? 'w-20' : 'w-72';

  return (
    <aside
      className={`h-screen flex flex-col justify-between z-30 ${width} ${mobile ? '' : 'sticky top-0'} ${
        theme === 'dark'
          ? 'bg-[#0b0f19] border-r border-white/5'
          : 'bg-white border-r border-slate-200 shadow-sm'
      }`}
    >
      <div>
        <div
          className={`p-6 flex items-center justify-between border-b ${
            theme === 'dark' ? 'border-white/5' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="h-10 w-10 rounded-xl bg-[#5B2D6E] flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            {(!isCollapsed || mobile) && (
              <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
                NexaCare <span className="text-[#5B2D6E] dark:text-cyan-400">AI 360</span>
              </span>
            )}
          </div>
          {!mobile && (
            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className={`p-1.5 rounded-lg border ${
                theme === 'dark'
                  ? 'border-white/10 bg-white/5 text-slate-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          )}
        </div>

        {onOpenAI && (!isCollapsed || mobile) && (
          <div className="px-4 pt-4">
            <button
              type="button"
              onClick={onOpenAI}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold ${
                theme === 'dark'
                  ? 'bg-purple-500/10 border-purple-500/30 text-purple-300'
                  : 'bg-purple-50 border-purple-200 text-[#5B2D6E]'
              }`}
            >
              <Bot size={18} />
              AI Assistant
            </button>
          </div>
        )}

        <nav className="p-4 space-y-1">
          {menuItems.map((id) => {
            const isActive = currentPage === id;
            const Icon = ICONS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium relative ${
                  isActive
                    ? theme === 'dark'
                      ? 'bg-blue-500/10 text-cyan-400 border-l-2 border-cyan-500'
                      : 'bg-purple-50 text-[#5B2D6E] border-l-2 border-[#5B2D6E]'
                    : theme === 'dark'
                      ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon size={20} />
                {(!isCollapsed || mobile) && <span>{LABELS[id]}</span>}
                {id === 'notifications' && unread > 0 && (!isCollapsed || mobile) && (
                  <span className="ml-auto h-5 min-w-5 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                    {unread}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className={`p-4 border-t ${theme === 'dark' ? 'border-white/5' : 'border-slate-200'}`}>
        {(!isCollapsed || mobile) ? (
          <div
            className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
              theme === 'dark' ? 'border-white/5 bg-white/5' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={currentUser?.avatar}
                alt=""
                className="h-10 w-10 rounded-lg object-cover border border-slate-200"
              />
              <div className="text-left overflow-hidden">
                <h4 className="font-semibold text-sm truncate text-slate-900 dark:text-white">
                  {currentUser?.name}
                </h4>
                <p className="text-xs text-slate-500 truncate">
                  {currentUser ? ROLE_LABELS[currentUser.role] : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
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
