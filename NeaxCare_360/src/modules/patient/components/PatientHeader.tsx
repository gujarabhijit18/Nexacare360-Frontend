import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Hospital as HospitalIcon,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  CalendarPlus,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';
import { getInitials } from '../services/patientPortalApi';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Button } from '@/components/ui/button';

export function PatientHeader() {
  const {
    patient,
    authAccount,
    selectedHospital,
    switchPatient,
    availablePatientsForHospital,
    logout,
    unreadCount,
    showToast,
  } = usePatientPortal();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasMultiplePatients = availablePatientsForHospital.length > 1;
  const displayName = patient.fullName || authAccount?.fullName || 'Patient';
  const initials = getInitials(displayName);

  return (
    <header className="sticky top-0 z-30 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0 px-4 sm:px-6 md:px-8 py-3 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all">
      {/* Patient Profile & Hospital Switcher Button */}
      <div className="relative min-w-0 flex-1 max-w-full" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-3 px-3 py-2 rounded-2xl hover:bg-slate-100/80 border border-slate-200/70 bg-slate-50/70 hover:border-slate-300 transition-all text-left group w-full sm:w-auto max-w-full shadow-sm"
        >
          {patient.photoUrl ? (
            <img
              src={patient.photoUrl}
              alt={displayName}
              className="h-10 w-10 rounded-xl object-cover border border-slate-200 shrink-0 shadow-sm"
            />
          ) : (
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-md shadow-indigo-600/20">
              {initials}
            </div>
          )}

          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 truncate flex items-center gap-1.5">
              <HospitalIcon size={12} className="shrink-0 text-indigo-500" />
              {selectedHospital?.name || 'Registered Hospital'}
            </span>
            <span className="text-sm font-bold text-slate-900 truncate group-hover:text-indigo-600 transition-colors flex items-center gap-1.5">
              {displayName}
              {patient.relationship && (
                <span className="text-xs font-normal text-slate-500 bg-slate-200/60 px-1.5 py-0.2 rounded-md">
                  {patient.relationship}
                </span>
              )}
            </span>
          </div>

          <ChevronDown
            size={16}
            className={`shrink-0 text-slate-400 group-hover:text-indigo-600 transition-transform duration-200 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {dropdownOpen && (
          <div className="absolute left-0 right-0 sm:right-auto z-50 mt-2 w-full sm:w-80 max-w-[min(20rem,calc(100vw-1.5rem))] bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 rounded-t-xl">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                <ShieldCheck size={14} className="shrink-0" />
                <span>Verified Patient Session</span>
              </div>
              <div className="mt-2 min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">
                  {selectedHospital?.name || 'Registered Hospital'}
                </p>
                <p className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                  {patient.uhid ? `UHID: ${patient.uhid}` : 'Patient ID: Active'}
                </p>
              </div>
            </div>

            <div className="p-1.5 space-y-1">
              {hasMultiplePatients && (
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    switchPatient();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 transition-colors text-left"
                >
                  <div className="h-8 w-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
                    <RefreshCw size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="leading-tight font-bold">Switch Patient</p>
                    <p className="text-[10px] font-normal text-slate-400">
                      Family / dependent profile
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/patient/profile');
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-left"
              >
                <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                  <User size={15} />
                </div>
                <span>My Profile & Records</span>
              </button>

              <div className="my-1 border-t border-slate-100" />

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left"
              >
                <div className="h-8 w-8 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
                  <LogOut size={15} />
                </div>
                <span>Logout Session</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Header Actions: Search, Quick Book, Notifications, Language */}
      <div className="flex flex-wrap items-center justify-end gap-2 md:gap-3 shrink-0 w-full sm:w-auto">
        <div className="relative hidden md:block min-w-0">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search portal records, labs, doctors..."
            aria-label="Search"
            onKeyDown={(e) => {
              if (e.key === 'Enter') showToast('Use module filters to explore records in detail');
            }}
            className="w-full min-w-0 max-w-[16rem] lg:max-w-[18rem] pl-9 pr-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
          />
        </div>

        {/* Quick Book Appointment CTA */}
        <Button
          size="sm"
          onClick={() => navigate('/patient/appointments')}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 font-bold text-xs h-9 px-3 transition-colors shadow-none"
        >
          <CalendarPlus size={14} />
          <span>Appointments</span>
        </Button>

        {/* Notification Bell */}
        <button
          type="button"
          onClick={() => navigate('/patient/notifications')}
          className="relative p-2 rounded-xl hover:bg-slate-100 border border-slate-200/60 bg-white transition-colors shrink-0 shadow-sm"
          aria-label="Notifications"
        >
          <Bell size={18} className="text-slate-600" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
