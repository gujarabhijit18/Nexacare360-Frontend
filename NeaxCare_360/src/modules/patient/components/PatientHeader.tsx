import React, { useState, useRef, useEffect } from 'react';
import { Bell, Search, ChevronDown, Hospital as HospitalIcon, User, RefreshCw, LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';
import { LanguageSwitcher } from './LanguageSwitcher';

export function PatientHeader() {
  const {
    patient,
    selectedHospital,
    switchHospital,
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

  return (
    <header className="sticky top-0 z-30 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0 px-3 sm:px-4 md:px-8 py-3 border-b border-neutral-200 bg-white/95 backdrop-blur-md shadow-sm">
      <div className="relative min-w-0 flex-1 max-w-full" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 rounded-2xl hover:bg-neutral-100/80 border border-neutral-200/80 bg-neutral-50/60 transition-all text-left group w-full sm:w-auto max-w-full"
        >
          {patient.photoUrl ? (
            <img
              src={patient.photoUrl}
              alt={patient.fullName}
              className="h-9 w-9 rounded-xl object-cover border border-neutral-200 shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
              {patient.firstName[0]}
            </div>
          )}

          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-blue-600 truncate flex items-center gap-1">
              <HospitalIcon size={12} className="shrink-0" />
              {selectedHospital?.name || 'NexaCare Hospital'}
            </span>
            <span className="text-sm font-bold text-neutral-900 truncate group-hover:text-blue-600 transition-colors">
              {patient.fullName}{' '}
              <span className="text-xs font-normal text-neutral-500">({patient.relationship})</span>
            </span>
          </div>

          <ChevronDown
            size={16}
            className={`shrink-0 text-neutral-400 group-hover:text-blue-600 transition-transform duration-200 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {dropdownOpen && (
          <div className="absolute left-0 right-0 sm:right-auto z-50 mt-2 w-full sm:w-72 max-w-[min(18rem,calc(100vw-1.5rem))] bg-white rounded-2xl shadow-2xl border border-neutral-200 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="px-4 py-3 border-b border-neutral-100 bg-neutral-50/60">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Current Session Context</p>
              <div className="mt-1.5 flex items-center gap-2 min-w-0">
                <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-800 truncate">{selectedHospital?.name}</p>
                  <p className="text-[11px] text-neutral-500 truncate break-words [overflow-wrap:anywhere]">
                    Patient: {patient.fullName} ({patient.uhid})
                  </p>
                </div>
              </div>
            </div>

            <div className="p-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  switchHospital();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-blue-50 hover:text-blue-600 transition-colors text-left"
              >
                <HospitalIcon size={16} className="text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="leading-tight">Switch Hospital</p>
                  <p className="text-[10px] font-normal text-neutral-400">Select a different hospital unit</p>
                </div>
              </button>

              {hasMultiplePatients && (
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    switchPatient();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-blue-50 hover:text-blue-600 transition-colors text-left"
                >
                  <RefreshCw size={16} className="text-indigo-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="leading-tight">Switch Patient</p>
                    <p className="text-[10px] font-normal text-neutral-400">Switch profile within this hospital</p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/patient/profile');
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900 transition-colors text-left"
              >
                <User size={16} className="text-neutral-500 shrink-0" />
                <span>My Profile</span>
              </button>

              <div className="my-1 border-t border-neutral-100" />

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left"
              >
                <LogOut size={16} className="shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 md:gap-3 shrink-0 w-full sm:w-auto">
        <div className="relative hidden md:block min-w-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            placeholder="Search records, appointments..."
            aria-label="Search"
            onKeyDown={(e) => {
              if (e.key === 'Enter') showToast('Search is available on individual pages');
            }}
            className="w-full min-w-0 max-w-[16rem] lg:max-w-[18rem] pl-9 pr-3 py-2 rounded-xl text-xs bg-neutral-50 border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300"
          />
        </div>

        <button
          type="button"
          onClick={() => navigate('/patient/notifications')}
          className="relative p-2 rounded-xl hover:bg-neutral-100 border border-transparent hover:border-neutral-200 transition-colors shrink-0"
          aria-label="Notifications"
        >
          <Bell size={18} className="text-neutral-600" />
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
