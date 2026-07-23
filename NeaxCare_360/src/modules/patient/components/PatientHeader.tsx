import { useNavigate } from 'react-router-dom';
import { Bell, Search } from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { LanguageSwitcher } from './LanguageSwitcher';

export function PatientHeader() {
  const { patient, unreadCount, showToast } = usePatientPortal();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 md:px-8 py-3 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={patient.photoUrl}
          alt={patient.fullName}
          className="h-9 w-9 rounded-full border-2 border-indigo-100"
        />
        <div className="min-w-0 hidden sm:block">
          <p className="text-sm font-bold text-slate-900 truncate">{patient.fullName}</p>
          <p className="text-[10px] text-slate-500 font-mono">{patient.patientId}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-3">
        <div className="relative hidden md:block">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search records, appointments..."
            aria-label="Search"
            onKeyDown={(e) => {
              if (e.key === 'Enter') showToast('Search is available on individual pages');
            }}
            className="w-48 lg:w-64 pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
          />
        </div>

        <button
          type="button"
          onClick={() => navigate('/patient/notifications')}
          className="relative p-2 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-colors"
          aria-label="Notifications"
        >
          <Bell size={18} className="text-slate-600" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 h-4 min-w-4 px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
