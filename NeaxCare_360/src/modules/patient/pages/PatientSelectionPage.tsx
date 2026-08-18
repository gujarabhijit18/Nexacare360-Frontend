import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  User,
  ArrowRight,
  ArrowLeft,
  Droplets,
  Heart,
  Phone,
  Hospital,
  UserX,
  Sparkles,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function PatientSelectionPage() {
  const navigate = useNavigate();
  const {
    isLoggedIn,
    isLoading,
    availablePatientsForHospital,
    selectedHospital,
    selectPatient,
    switchHospital,
    logout,
    loggedInPhone,
  } = usePatientPortal();

  useEffect(() => {
    if (isLoading) return;
    if (!isLoggedIn) {
      navigate('/patient/login', { replace: true });
    } else if (!selectedHospital) {
      navigate('/patient/select-hospital', { replace: true });
    }
  }, [isLoading, isLoggedIn, selectedHospital, navigate]);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPatients = useMemo(() => {
    if (!searchTerm.trim()) return availablePatientsForHospital;
    const q = searchTerm.toLowerCase();
    return availablePatientsForHospital.filter(
      (p) =>
        p.patientName.toLowerCase().includes(q) ||
        p.uhid.toLowerCase().includes(q) ||
        p.relationship.toLowerCase().includes(q) ||
        p.patientId.toLowerCase().includes(q)
    );
  }, [availablePatientsForHospital, searchTerm]);

  return (
    <ResponsiveLayout className="min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col" fullWidth padding="none" noOverflow>
      {/* Header Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={switchHospital}
            className="rounded-full border-slate-200 bg-white text-slate-700 hover:bg-slate-50 gap-1.5 px-4 font-semibold shadow-sm"
          >
            <ArrowLeft size={16} className="text-slate-500" /> Switch Hospital
          </Button>

          {selectedHospital && (
            <div className="hidden sm:flex items-center gap-2 border-l border-slate-200 pl-3">
              <Hospital size={18} className="text-blue-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{selectedHospital.name}</p>
                <p className="text-[10px] text-slate-500 font-mono">{selectedHospital.city}, {selectedHospital.state}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <RefreshButton />
          <LanguageSwitcher />
          <Button variant="ghost" size="sm" onClick={logout} className="text-slate-600 hover:text-slate-900 rounded-xl">
            Logout
          </Button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-600 text-xs font-semibold mb-3">
            <Sparkles size={14} /> Step 2: Choose Patient Profile
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Choose Patient
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Select the patient profile linked to mobile <strong className="text-slate-800">+91 {loggedInPhone}</strong> at{' '}
            <strong className="text-blue-600">{selectedHospital?.name || 'Selected Hospital'}</strong>.
          </p>
        </div>

        {/* Search Bar (shown if >= 1 patient available) */}
        {availablePatientsForHospital.length > 0 && (
          <div className="max-w-xl mx-auto mb-8">
            <div className="relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search patient by name, UHID, or relationship..."
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        {/* Empty State */}
        {filteredPatients.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl border border-slate-200 bg-white p-10 sm:p-12 text-center max-w-md mx-auto shadow-sm"
          >
            {/* SVG Illustration */}
            <div className="h-24 w-24 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-6">
              <UserX size={44} className="text-slate-400" />
            </div>

            <h3 className="text-xl font-bold text-slate-900">No Patient Found</h3>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              We couldn&apos;t find any matching patient profile for this hospital. Please contact hospital reception for assistance.
            </p>

            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => setSearchTerm('')} className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
                Reset Search
              </Button>
            </div>
          </motion.div>
        ) : (
          /* Patient Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPatients.map((patient, idx) => (
              <motion.div
                key={patient.patientId}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
                className="group relative bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-xl hover:border-blue-400 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Relationship Badge & UHID */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100">
                      <Heart size={12} className="text-blue-500" />
                      {patient.relationship}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                      UHID : {patient.uhid}
                    </span>
                  </div>

                  {/* Avatar & Patient Name */}
                  <div className="flex items-start gap-4 mb-4">
                    {patient.photoUrl ? (
                      <img
                        src={patient.photoUrl}
                        alt={patient.patientName}
                        className="h-14 w-14 rounded-2xl object-cover border border-slate-200 shadow-sm shrink-0 group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xl shrink-0 border border-blue-100">
                        <User size={26} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-bold text-lg text-slate-900 group-hover:text-blue-600 transition-colors leading-snug truncate">
                        {patient.patientName}
                      </h3>
                      <p className="text-xs font-mono text-slate-400 mt-0.5">{patient.patientId}</p>
                    </div>
                  </div>

                  {/* Details Card Grid */}
                  <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-4">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Gender & Age</p>
                      <p className="font-bold text-slate-800 mt-1">
                        {patient.gender} • {patient.age} Years
                      </p>
                    </div>

                    <div className="rounded-xl bg-rose-50 border border-rose-100 p-3">
                      <p className="text-[10px] font-bold uppercase text-rose-500 flex items-center gap-1">
                        <Droplets size={12} /> Blood Group
                      </p>
                      <p className="font-bold text-rose-700 mt-1 text-sm">{patient.bloodGroup}</p>
                    </div>
                  </div>

                  {/* Mobile Number */}
                  <div className="mt-3 text-xs text-slate-500 flex items-center gap-2 px-1">
                    <Phone size={13} className="text-slate-400 shrink-0" />
                    <span>Mobile: <strong className="text-slate-700 font-mono">+91 {patient.phone}</strong></span>
                  </div>
                </div>

                {/* Continue Action Button */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => selectPatient(patient.patientId)}
                    className="w-full h-11 rounded-xl bg-blue-600 group-hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-md shadow-blue-200"
                  >
                    Continue
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>
    </ResponsiveLayout>
  );
}
