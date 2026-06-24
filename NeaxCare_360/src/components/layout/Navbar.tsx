import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { Search, Bell, Sun, Moon, Clock, Mic, Zap, User, Settings, LogOut } from 'lucide-react';
import { insightTicker } from '@/data/aiInsights';
import { AIQuickAction } from '@/components/ai/AIQuickAction';
import { AIAlertCenter } from '@/components/ai/AIAlertCenter';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PageId } from '@/context/AppContext';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import type { UserRole } from '@/data/roles';

interface NavbarProps {
  onVoiceOpen: () => void;
  onSearch?: (q: string) => void;
}

export function Navbar({ onVoiceOpen, onSearch }: NavbarProps) {
  const { theme, toggleTheme, notifications, markAllNotificationsRead, currentUser, logout } = useApp();
  const { role } = useParams();
  const navigate = useNavigate();
  const [time, setTime] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [search, setSearch] = useState('');
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(
      () =>
        setTime(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        ),
      1000
    );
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

  useEffect(() => {
    const t = setInterval(() => setTickerIdx((i) => (i + 1) % insightTicker.length), 5000);
    return () => clearInterval(t);
  }, []);

  const unread = notifications.filter((n) => !n.read);
  const alerts = notifications.slice(0, 4).map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    severity: (n.type === 'emergency' ? 'critical' : n.type === 'warning' ? 'warning' : 'info') as
      | 'critical'
      | 'warning'
      | 'info',
  }));

  const go = (page: PageId) => navigate(`/${role}/${page}`);

  const userRole = role || currentUser?.role;
  const hasPatientsAccess = userRole && ROLE_NAV_ITEMS[userRole as UserRole]?.includes('patients');
  const hasReportsAccess = userRole && ROLE_NAV_ITEMS[userRole as UserRole]?.includes('reports');
  const hasNotificationsAccess = userRole && ROLE_NAV_ITEMS[userRole as UserRole]?.includes('notifications');

  const handleSearch = (q: string) => {
    setSearch(q);
    onSearch?.(q);
    if (q.length > 1 && hasPatientsAccess) go('patients');
  };

  const quickActions = [
    { id: 'patients', label: 'Patients', icon: User },
    { id: 'reports', label: 'AI Reports', icon: Zap },
    { id: 'notifications', label: 'Alerts', icon: Bell },
  ].filter((action) => {
    if (action.id === 'patients') return hasPatientsAccess;
    if (action.id === 'reports') return hasReportsAccess;
    if (action.id === 'notifications') return hasNotificationsAccess;
    return true;
  });

  const cleanCustom = customAvatar && customAvatar !== 'removed' && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';
  const avatarSrc = cleanCustom || (customAvatar === 'removed' ? '' : cleanUser);

  return (
    <header
      className={`min-h-[4.5rem] w-full sticky top-0 flex flex-col border-b z-20 ${
        theme === 'dark'
          ? 'bg-[#030712]/90 border-white/5 backdrop-blur-xl'
          : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      <div
        className={`hidden lg:flex items-center px-4 py-1 border-b text-[10px] ${
          theme === 'dark'
            ? 'border-white/5 bg-blue-500/5 text-slate-400'
            : 'border-slate-100 bg-slate-50 text-slate-600'
        }`}
      >
        <Zap size={12} className="text-cyan-600 dark:text-cyan-400 mr-2 shrink-0" />
        <p className="truncate">
          <span className="text-cyan-600 dark:text-cyan-400 font-semibold">AI Insight:</span>{' '}
          {insightTicker[tickerIdx]}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-8 py-3">
        {hasPatientsAccess ? (
          <div className="flex items-center flex-1 min-w-[200px] max-w-md relative group">
            <Search className="absolute left-3 h-4 w-4 text-slate-400 group-focus-within:text-cyan-600 dark:group-focus-within:text-cyan-400" />
            <Input
              className="pl-10"
              placeholder="Search patients, records..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch(search)}
            />
          </div>
        ) : (
          <div className="flex-1" />
        )}
        <div className="flex items-center gap-2 md:gap-3 flex-wrap">
          <div
            className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono ${
              theme === 'dark'
                ? 'border-white/5 bg-[#0b0f19] text-cyan-300'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <Clock size={14} />
            <span>{time}</span>
          </div>
          <AIQuickAction actions={quickActions} onAction={(id) => go(id as PageId)} />
          <Button variant="secondary" size="icon" onClick={onVoiceOpen} title="Voice Assistant">
            <Mic size={16} />
          </Button>
          <Button variant="secondary" size="icon" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </Button>
          <div className="relative">
            <Button
              variant="secondary"
              size="icon"
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative"
            >
              <Bell size={16} />
              {unread.length > 0 && (
                <span className="absolute -top-1 -right-1 h-4 w-4 bg-rose-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">
                  {unread.length}
                </span>
              )}
            </Button>
            {showNotifications && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)} />
                <div
                  className={`absolute right-0 mt-2 w-80 md:w-96 p-4 z-50 rounded-2xl border shadow-lg ${
                    theme === 'dark'
                      ? 'glass-card border-white/10'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex justify-between mb-3">
                    <h4 className="text-xs font-bold uppercase text-slate-900 dark:text-white">
                      Notifications
                    </h4>
                    {unread.length > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[10px] text-cyan-600 dark:text-cyan-400"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <AIAlertCenter alerts={alerts} compact />
                  <button
                    type="button"
                    onClick={() => {
                      go('notifications');
                      setShowNotifications(false);
                    }}
                    className="w-full mt-3 text-xs text-cyan-600 dark:text-cyan-400 font-semibold"
                  >
                    View all
                  </button>
                </div>
              </>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5"
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt=""
                    className="h-9 w-9 rounded-xl object-cover ring-2 ring-purple-200 dark:ring-blue-500/20"
                  />
                ) : (
                  <div className="h-9 w-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400 ring-2 ring-purple-200 dark:ring-blue-500/20">
                    <User size={18} />
                  </div>
                )}
                <span className="text-slate-700 dark:text-slate-200 text-sm font-semibold hidden md:inline-block pr-1">
                  {displayName || 'User'}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => go('profile')}>
                <User size={14} className="mr-2" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => go('settings')}>
                <Settings size={14} className="mr-2" /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="text-rose-600 dark:text-rose-400"
              >
                <LogOut size={14} className="mr-2" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
