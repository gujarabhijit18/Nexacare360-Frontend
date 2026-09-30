import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { Bell, Sun, Moon, Clock, Zap, User, Settings, LogOut, Activity, Menu } from 'lucide-react';
import { AIQuickAction } from '@/components/ai/AIQuickAction';
import { AIAlertCenter } from '@/components/ai/AIAlertCenter';
import { getNotificationsApi, getUnreadNotificationCountApi, markAllNotificationsAsReadApi } from '@/services/notificationService';
import type { NotificationItem } from '@/types/notification';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import type { PageId } from '@/context/AppContext';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import { ROLE_LABELS, type UserRole } from '@/data/roles';
import { LanguageDropdown } from '@/components/layout/LanguageDropdown';
import { PROFILE_UPDATED_EVENT, resolveUserAvatarUrl } from '@/utils/userProfileSync';
import { toTitleCase } from '@/utils/formatDisplayText';

interface NavbarProps {
  onVoiceOpen?: () => void;
  onSearch?: (q: string) => void;
  onOpenMenu?: () => void;
}

export function Navbar({ onOpenMenu }: NavbarProps) {
  const { theme, toggleTheme, currentUser, logout } = useApp();
  const { role } = useParams();
  const navigate = useNavigate();
  const [time, setTime] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [apiNotifications, setApiNotifications] = useState<NotificationItem[]>([]);
  const [apiUnreadCount, setApiUnreadCount] = useState(0);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchNotifs = async () => {
      try {
        const [unreadRes, listRes] = await Promise.all([
          getUnreadNotificationCountApi(),
          getNotificationsApi({ limit: 4 })
        ]);
        if (unreadRes.success) setApiUnreadCount(unreadRes.data.unread_count);
        if (listRes.success) setApiNotifications(listRes.data.items);
      } catch (err) {
        console.error('Failed to load notifications', err);
      }
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsReadApi();
      setApiUnreadCount(0);
      setApiNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all as read', err);
    }
  };

  useEffect(() => {
    const updateTime = () => {
      setTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateTime();
    const t = setInterval(updateTime, 1000);
    return () => clearInterval(t);
  }, []);

  const userKey = currentUser ? `profile_override_${currentUser.email}` : 'profile_override_guest';
  const [customAvatar, setCustomAvatar] = useState('');
  const [displayName, setDisplayName] = useState(() => {
    try {
      const saved = localStorage.getItem(userKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.displayName) return parsed.displayName;
      }
    } catch {
      // ignore
    }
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

  const alerts = apiNotifications.map((n) => {
    const p = n.priority?.toLowerCase() || 'low';
    const severity: "critical" | "warning" | "info" = p === 'critical' ? 'critical' : p === 'high' ? 'warning' : 'info';
    return {
      id: String(n.id),
      title: n.title,
      message: n.message,
      severity,
    };
  });

  const go = (page: PageId) => navigate(`/${role}/${page}`);

  const userRole = (role || currentUser?.role || 'admin') as UserRole;
  const hasReportsAccess = userRole && ROLE_NAV_ITEMS[userRole]?.includes('reports');
  const hasNotificationsAccess = userRole && ROLE_NAV_ITEMS[userRole]?.includes('notifications');

  const quickActions = [
    { id: 'reports', label: 'AI Reports', icon: Zap },
    { id: 'notifications', label: 'Alerts', icon: Bell },
  ].filter((action) => {
    if (action.id === 'reports') return hasReportsAccess;
    if (action.id === 'notifications') return hasNotificationsAccess;
    return true;
  });

  const cleanCustom = customAvatar && customAvatar !== 'removed' && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';
  const rawAvatar = cleanCustom || (customAvatar === 'removed' ? '' : cleanUser);
  const avatarSrc = resolveUserAvatarUrl(rawAvatar);

  const isDark = theme === 'dark';

  return (
    <header
      className={`h-16 w-full min-w-0 sticky top-0 flex items-center justify-between gap-2 px-3 sm:px-4 md:px-6 z-20 border-b transition-colors select-none ${
        isDark
          ? 'bg-[#030712]/90 border-white/10 backdrop-blur-xl shadow-lg'
          : 'bg-white/90 border-neutral-200/80 backdrop-blur-xl shadow-xs'
      }`}
    >
      {/* Left System Badge / Greeting */}
      <div className="flex items-center gap-3">
        {onOpenMenu && (
          <Button variant="ghost" size="icon" onClick={onOpenMenu} className="md:hidden shrink-0">
            <Menu size={20} />
          </Button>
        )}
        {onOpenMenu && (
          <span className="font-bold text-[13px] sm:text-sm text-neutral-800 dark:text-cyan-400 md:hidden truncate">NexaCare AI 360</span>
        )}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-indigo-100 dark:border-white/10 bg-indigo-50/50 dark:bg-white/5 text-indigo-700 dark:text-indigo-300 text-xs font-bold shadow-xs">
          <Activity size={15} className="text-indigo-600 dark:text-indigo-400 animate-pulse" />
          <span>NexaCare System Online</span>
        </div>
      </div>

      {/* Right Controls Container */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto">
        {/* Live Clock Badge */}
        {time && (
          <div
            className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all ${
              isDark
                ? 'border-white/10 bg-white/5 text-indigo-300'
                : 'border-neutral-200/80 bg-neutral-50 text-neutral-700 shadow-xs'
            }`}
          >
            <Clock size={14} className="text-indigo-600 dark:text-indigo-400" />
            <span>{time}</span>
          </div>
        )}

        {/* AI Quick Actions Removed */}        <LanguageDropdown isDark={isDark} />

        {/* Dark/Light Mode Switcher */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title="Dark/Light Mode"
          className={`h-9 w-9 rounded-xl border transition-all cursor-pointer ${
            isDark
              ? 'border-white/10 bg-white/5 text-amber-400 hover:bg-white/10'
              : 'border-neutral-200/80 bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
          }`}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </Button>

        {/* Notifications Button & Dropdown */}
        <div className="relative" ref={notificationsRef}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="Notifications"
            title="Notifications"
            className={`h-9 w-9 rounded-xl border relative transition-all cursor-pointer ${
              isDark
                ? 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10'
                : 'border-neutral-200/80 bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
          >
            <Bell size={16} />
            {apiUnreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 bg-rose-500 rounded-full text-[9px] font-black text-white flex items-center justify-center ring-2 ring-white dark:ring-neutral-900 shadow-xs">
                {apiUnreadCount > 9 ? '9+' : apiUnreadCount}
              </span>
            )}
          </Button>

          {showNotifications && (
            <div
              className={`absolute right-0 mt-2 w-80 md:w-96 p-4 z-50 rounded-2xl border shadow-xl ${
                isDark ? 'bg-[#0b0f19] border-white/10' : 'bg-white border-neutral-200 shadow-indigo-500/5'
              }`}
            >
                <div className="flex justify-between items-center mb-3 shrink-0">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-neutral-900 dark:text-white">
                    System Alerts & Notifications
                  </h4>
                  {apiUnreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-[60vh] overflow-y-auto pr-1">
                  <AIAlertCenter alerts={alerts} compact />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    go('notifications');
                    setShowNotifications(false);
                  }}
                  className="w-full mt-3 text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline text-center block cursor-pointer"
                >
                  View all notifications
                </button>
              </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={`flex items-center gap-2.5 p-1.5 pl-2 rounded-xl border transition-all cursor-pointer ${
                isDark
                  ? 'border-white/10 bg-white/5 hover:bg-white/10'
                  : 'border-neutral-200/80 bg-neutral-50/80 hover:bg-neutral-100/80'
              }`}
            >
              <div className="relative shrink-0">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt=""
                    className="h-8 w-8 rounded-lg object-cover border border-indigo-200 shadow-xs"
                  />
                ) : (
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-xs">
                    <User size={16} />
                  </div>
                )}
                <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-900" />
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span
                  className="text-xs font-bold truncate max-w-[120px] leading-tight"
                  style={{ color: isDark ? '#ffffff' : '#0f172a' }}
                >
                  {toTitleCase(displayName) || 'User'}
                </span>
                <span className="text-[9.5px] font-semibold text-neutral-400 uppercase tracking-wider">
                  {ROLE_LABELS[userRole] || userRole}
                </span>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5 shadow-xl">
            <DropdownMenuLabel
              className="font-bold text-xs"
              style={{ color: isDark ? '#ffffff' : '#0f172a' }}
            >
              {toTitleCase(displayName)}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => go('profile')} className="cursor-pointer rounded-lg text-xs font-semibold">
              <User size={14} className="mr-2 text-indigo-600" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => go('settings')} className="cursor-pointer rounded-lg text-xs font-semibold">
              <Settings size={14} className="mr-2 text-indigo-600" /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="text-rose-600 dark:text-rose-400 font-semibold cursor-pointer rounded-lg text-xs"
            >
              <LogOut size={14} className="mr-2" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
