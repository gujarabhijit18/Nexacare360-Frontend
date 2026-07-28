import React, { useState, useRef, useEffect } from 'react';
import { Bell, Search, ChevronDown, Hospital as HospitalIcon, User, RefreshCw, LogOut, ShieldCheck, Heart } from 'lucide-react';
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
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 md:px-8 py-3 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-sm">
      {/* Left / Center Top Navigation Selector (Hospital Name + Patient Name ▼) */}
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-3 px-3 py-2 rounded-2xl hover:bg-slate-100/80 border border-slate-200/80 bg-slate-50/60 transition-all text-left group"
        >
          {patient.photoUrl ? (
            <img
              src={patient.photoUrl}
              alt={patient.fullName}
              className="h-9 w-9 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
              {patient.firstName[0]}
            </div>
          )}

          <div className="flex flex-col min-w-0 pr-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-blue-600 truncate flex items-center gap-1">
              <HospitalIcon size={12} className="shrink-0" />
              {selectedHospital?.name || 'NexaCare Hospital'}
            </span>
            <span className="text-sm font-bold text-slate-900 truncate group-hover:text-blue-600 transition-colors">
              {patient.fullName} <span className="text-xs font-normal text-slate-500">({patient.relationship})</span>
            </span>
          </div>

          <ChevronDown
            size={16}
            className={`text-slate-400 group-hover:text-blue-600 transition-transform duration-200 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Dropdown Menu */}
        {dropdownOpen && (
          <div className="absolute left-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
            {/* Active Session Snapshot */}
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Session Context</p>
              <div className="mt-1.5 flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{selectedHospital?.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Patient: {patient.fullName} ({patient.uhid})
                  </p>
                </div>
              </div>
            </div>

            {/* Menu Options */}
            <div className="p-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  switchHospital();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors text-left"
              >
                <HospitalIcon size={16} className="text-blue-600 shrink-0" />
                <div>
                  <p className="leading-tight">Switch Hospital</p>
                  <p className="text-[10px] font-normal text-slate-400">Select a different hospital unit</p>
                </div>
              </button>

              {hasMultiplePatients && (
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    switchPatient();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors text-left"
                >
                  <RefreshCw size={16} className="text-indigo-600 shrink-0" />
                  <div>
                    <p className="leading-tight">Switch Patient</p>
                    <p className="text-[10px] font-normal text-slate-400">Switch profile within this hospital</p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/patient/profile');
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors text-left"
              >
                <User size={16} className="text-slate-500 shrink-0" />
                <span>My Profile</span>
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
                <LogOut size={16} className="shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Controls */}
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
            className="w-48 lg:w-64 pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300"
          />
        </div>

        <button
          type="button"
          onClick={() => navigate('/patient/notifications')}
          className="relative p-2 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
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
