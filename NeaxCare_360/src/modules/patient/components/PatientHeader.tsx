import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Hospital as HospitalIcon,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';
import { getInitials } from '../services/patientPortalApi';
import { LanguageSwitcher } from './LanguageSwitcher';

export function PatientHeader() {
  const {
    patient,
    authAccount,
    selectedHospital,
    switchPatient,
    availablePatientsForHospital,
    logout,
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
    <header className="sticky top-0 z-30 flex items-center justify-end min-w-0 px-4 sm:px-6 md:px-8 py-3 border-b border-slate-200 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all">
      {/* Right-aligned Header Actions: Language & Patient Profile Switcher */}
      <div className="flex flex-wrap items-center justify-end gap-2 md:gap-3 min-w-0 max-w-full">
        <LanguageSwitcher />

        <div className="relative min-w-0 max-w-full" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((open) => !open)}
            aria-expanded={dropdownOpen}
            className="flex items-center gap-3 px-3.5 py-2 rounded-2xl hover:bg-slate-100/90 border border-slate-200 bg-white hover:border-slate-300 transition-all text-left group max-w-full shadow-xs cursor-pointer"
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
                <span className="truncate">{displayName}</span>
                {patient.relationship && (
                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
                    {patient.relationship}
                  </span>
                )}
              </span>
            </div>

            <ChevronDown
              size={16}
              className={`shrink-0 text-slate-400 group-hover:text-indigo-600 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''
                }`}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 z-50 mt-2 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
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
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 transition-colors text-left cursor-pointer"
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
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-left cursor-pointer"
                >
                  <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <User size={15} />
                  </div>
                  <span>My Profile & Records</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    navigate('/patient/settings');
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-left cursor-pointer"
                >
                  <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <Settings size={15} />
                  </div>
                  <span>Settings</span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                >
                  <div className="h-8 w-8 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
                    <LogOut size={15} />
                  </div>
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
