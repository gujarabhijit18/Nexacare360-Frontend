import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { Search, Bell, Sun, Moon, Clock, Zap, User, Settings, LogOut } from 'lucide-react';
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
import {
  getNavSearchResults,
  getSearchableEntityKinds,
  mapPatientSearchResults,
  mapDoctorSearchResults,
  mapStaffSearchResults,
  mapAppointmentSearchResults,
  ENTITY_SECTION_LABELS,
  type NavSearchResult,
  type SearchableEntityKind,
} from '@/config/navSearch';
import {
  searchPatientsApi,
  searchDoctorsApi,
  listStaffApi,
  listAppointmentsApi,
} from '@/api/api';

interface NavbarProps {
  onVoiceOpen: () => void;
  onSearch?: (q: string) => void;
}

function extractItems(res: unknown): unknown[] {
  if (!res || typeof res !== 'object') return [];
  const r = res as { data?: { items?: unknown[] } | unknown[]; items?: unknown[] };
  if (Array.isArray(r.data)) return r.data;
  if (r.data && typeof r.data === 'object' && Array.isArray((r.data as { items?: unknown[] }).items)) {
    return (r.data as { items: unknown[] }).items;
  }
  if (Array.isArray(r.items)) return r.items;
  return [];
}

export function Navbar({ onVoiceOpen, onSearch }: NavbarProps) {
  const { theme, toggleTheme, notifications, markAllNotificationsRead, currentUser, logout } = useApp();
  const { role } = useParams();
  const navigate = useNavigate();
  const [time, setTime] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [search, setSearch] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [contentResults, setContentResults] = useState<NavSearchResult[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchRequestId = useRef(0);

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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
  const hasReportsAccess = userRole && ROLE_NAV_ITEMS[userRole as UserRole]?.includes('reports');
  const hasNotificationsAccess = userRole && ROLE_NAV_ITEMS[userRole as UserRole]?.includes('notifications');

  const pageResults = useMemo(
    () => getNavSearchResults(role || currentUser?.role, search),
    [role, currentUser?.role, search]
  );

  useEffect(() => {
    const q = search.trim();
    if (q.length < 1) {
      searchRequestId.current += 1;
      setContentResults([]);
      setContentLoading(false);
      return;
    }

    const kinds = getSearchableEntityKinds(role || currentUser?.role);
    if (kinds.length === 0) {
      searchRequestId.current += 1;
      setContentResults([]);
      setContentLoading(false);
      return;
    }

    const requestId = ++searchRequestId.current;
    setContentLoading(true);

    const timer = setTimeout(async () => {
      const activeRole = role || currentUser?.role;
      const tasks: Promise<NavSearchResult[]>[] = [];

      if (kinds.includes('patient')) {
        tasks.push(
          searchPatientsApi({ q, size: 5 })
            .then((res) =>
              mapPatientSearchResults(
                activeRole,
                extractItems(res) as Parameters<typeof mapPatientSearchResults>[1]
              )
            )
            .catch(() => [])
        );
      }
      if (kinds.includes('doctor')) {
        tasks.push(
          searchDoctorsApi({ q, size: 5 })
            .then((res) =>
              mapDoctorSearchResults(
                activeRole,
                extractItems(res) as Parameters<typeof mapDoctorSearchResults>[1]
              )
            )
            .catch(() => [])
        );
      }
      if (kinds.includes('staff')) {
        tasks.push(
          listStaffApi({ q, size: 5 })
            .then((res) =>
              mapStaffSearchResults(
                activeRole,
                extractItems(res) as Parameters<typeof mapStaffSearchResults>[1]
              )
            )
            .catch(() => [])
        );
      }
      if (kinds.includes('appointment')) {
        tasks.push(
          listAppointmentsApi({ search: q, size: 5 })
            .then((res) =>
              mapAppointmentSearchResults(
                activeRole,
                extractItems(res) as Parameters<typeof mapAppointmentSearchResults>[1]
              )
            )
            .catch(() => [])
        );
      }

      const groups = await Promise.all(tasks);
      if (requestId !== searchRequestId.current) return;
      setContentResults(groups.flat());
      setContentLoading(false);
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [search, role, currentUser?.role]);

  const allResults = useMemo(
    () => [...pageResults, ...contentResults],
    [pageResults, contentResults]
  );

  const groupedContent = useMemo(() => {
    const order: SearchableEntityKind[] = ['patient', 'doctor', 'staff', 'appointment'];
    return order
      .map((kind) => ({
        kind,
        label: ENTITY_SECTION_LABELS[kind],
        items: contentResults.filter((r) => r.kind === kind),
      }))
      .filter((g) => g.items.length > 0);
  }, [contentResults]);

  const handleSearchChange = (q: string) => {
    setSearch(q);
    onSearch?.(q);
    setShowResults(q.trim().length >= 1);
  };

  const navigateToResult = (path: string) => {
    navigate(path);
    setSearch('');
    setShowResults(false);
    setContentResults([]);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && allResults.length > 0) {
      navigateToResult(allResults[0].path);
    } else if (e.key === 'Escape') {
      setShowResults(false);
    }
  };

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
  const avatarSrc = cleanCustom || (customAvatar === 'removed' ? '' : cleanUser);

  const resultRowClass = `w-full text-left px-4 py-2.5 flex flex-col gap-0.5 transition-colors ${
    theme === 'dark'
      ? 'hover:bg-white/5 text-slate-200'
      : 'hover:bg-slate-50 text-slate-800'
  }`;

  const sectionHeaderClass = `px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wide ${
    theme === 'dark' ? 'text-slate-500' : 'text-slate-400'
  }`;

  const hasAnyResults = pageResults.length > 0 || contentResults.length > 0;

  return (
    <header
      className={`min-h-[4.5rem] w-full sticky top-0 flex flex-col border-b z-30 ${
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
      <div className="flex items-center justify-between gap-2 sm:gap-4 px-4 md:px-8 py-3 w-full min-w-0">
        <div ref={searchRef} className="flex items-center flex-1 min-w-0 max-w-md relative group">
          <Search className="absolute left-3 h-4 w-4 text-slate-400 group-focus-within:text-cyan-600 dark:group-focus-within:text-cyan-400 z-10" />
          <Input
            className="pl-10"
            placeholder="Search pages, patients, doctors..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            onFocus={() => search.trim().length >= 1 && setShowResults(true)}
            onKeyDown={handleSearchKeyDown}
          />
          {showResults && search.trim().length >= 1 && (
            <div
              className={`absolute top-full left-0 right-0 mt-1.5 rounded-xl border shadow-lg overflow-hidden z-50 ${
                theme === 'dark'
                  ? 'bg-[#0b0f19] border-white/10'
                  : 'bg-white border-slate-200'
              }`}
            >
              {!hasAnyResults && !contentLoading ? (
                <p className="px-4 py-3 text-xs text-slate-500 font-medium">No matching results.</p>
              ) : (
                <ul className="max-h-72 overflow-y-auto py-1">
                  {pageResults.length > 0 && (
                    <>
                      <li className={sectionHeaderClass}>Pages</li>
                      {pageResults.map((result) => (
                        <li key={result.id}>
                          <button
                            type="button"
                            onClick={() => navigateToResult(result.path)}
                            className={resultRowClass}
                          >
                            <span className="text-sm font-semibold">{result.label}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{result.path}</span>
                          </button>
                        </li>
                      ))}
                    </>
                  )}
                  {groupedContent.map((group) => (
                    <li key={group.kind} className="list-none">
                      <div className={sectionHeaderClass}>{group.label}</div>
                      <ul>
                        {group.items.map((result) => (
                          <li key={result.id}>
                            <button
                              type="button"
                              onClick={() => navigateToResult(result.path)}
                              className={resultRowClass}
                            >
                              <span className="text-sm font-semibold">{result.label}</span>
                              <span className="text-[10px] text-slate-400">
                                {result.subtitle || result.path}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                  {contentLoading && (
                    <li className="px-4 py-2 text-[10px] text-slate-400 font-medium">Searching…</li>
                  )}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 sm:gap-2 md:gap-3 shrink-0 ml-auto justify-end min-w-max">
          <div
            className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono shrink-0 ${
              theme === 'dark'
                ? 'border-white/5 bg-[#0b0f19] text-cyan-300'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <Clock size={14} />
            <span>{time}</span>
          </div>
          <AIQuickAction actions={quickActions} onAction={(id) => go(id as PageId)} />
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
                className={`flex items-center gap-2 p-1.5 rounded-xl transition-all cursor-pointer shrink-0 min-w-max select-none ${
                  theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-100'
                }`}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt=""
                    className={`h-9 w-9 shrink-0 rounded-xl object-cover ring-2 ${
                      theme === 'dark' ? 'ring-blue-500/20' : 'ring-purple-200'
                    }`}
                  />
                ) : (
                  <div
                    className={`h-9 w-9 shrink-0 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400 ring-2 ${
                      theme === 'dark' ? 'ring-blue-500/20' : 'ring-purple-200'
                    }`}
                  >
                    <User size={18} />
                  </div>
                )}
                <span
                  className="text-xs sm:text-sm font-semibold inline-block max-w-[110px] xs:max-w-[140px] sm:max-w-[180px] truncate pr-1 shrink-0 whitespace-nowrap"
                  style={{ color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                >
                  {displayName || 'User'}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel
                className="font-semibold"
                style={{ color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
              >
                {displayName}
              </DropdownMenuLabel>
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
