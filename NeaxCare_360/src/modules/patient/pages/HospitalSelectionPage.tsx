import React, { useState, useMemo, useEffect } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Hospital as HospitalIcon, MapPin, ArrowRight, Activity, Calendar, ShieldCheck, Sparkles } from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function HospitalSelectionPage() {
  const navigate = useNavigate();
  const { availableHospitalsForPhone, selectHospital, loggedInPhone, logout, isLoggedIn, isLoading } = usePatientPortal();
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (isLoading) return;
    if (!isLoggedIn) {
      navigate('/patient/login', { replace: true });
    }
  }, [isLoading, isLoggedIn, navigate]);

  const filteredHospitals = useMemo(() => {
    if (!searchTerm.trim()) return availableHospitalsForPhone;
    const q = searchTerm.toLowerCase();
    return availableHospitalsForPhone.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.state.toLowerCase().includes(q) ||
        h.code.toLowerCase().includes(q) ||
        (h.speciality && h.speciality.toLowerCase().includes(q))
    );
  }, [availableHospitalsForPhone, searchTerm]);

  return (
    <ResponsiveLayout className="min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col" fullWidth padding="none" noOverflow>
      {/* Header Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-200">
            <HospitalIcon size={22} />
          </div>
          <div>
            <h1 className="font-bold text-lg text-slate-900 leading-none">NexaCare Health Network</h1>
            <p className="text-xs text-slate-500 mt-1">Mobile: +91 {loggedInPhone}</p>
          </div>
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
            <Sparkles size={14} /> Hospital Selection Required
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Select Your Hospital
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Your registered mobile number is associated with multiple hospital locations. Please select a hospital to view your records and dashboard.
          </p>
        </div>

        {/* Search Bar */}
        <div className="max-w-xl mx-auto mb-8">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search hospitals by name, code, city, or speciality..."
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

        {/* Hospital List Grid */}
        {filteredHospitals.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto shadow-sm">
            <div className="h-16 w-16 mx-auto rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 mb-4">
              <HospitalIcon size={32} />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No Hospitals Found</h3>
            <p className="text-sm text-slate-500 mt-1">
              No hospital matched &ldquo;{searchTerm}&rdquo;. Try clearing your search term.
            </p>
            <Button className="mt-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl" onClick={() => setSearchTerm('')}>
              View All Hospitals
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredHospitals.map((hospital, idx) => (
              <motion.div
                key={hospital.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
                className="group relative bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-xl hover:border-blue-300 transition-all duration-300 flex flex-col justify-between"
              >
                {/* Status & Code */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <ShieldCheck size={12} /> Active Unit
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg">
                      {hospital.code}
                    </span>
                  </div>

                  {/* Logo + Name */}
                  <div className="flex items-start gap-4 mb-4">
                    {hospital.logo ? (
                      <img
                        src={hospital.logo}
                        alt={hospital.name}
                        className="h-14 w-14 rounded-2xl object-cover border border-slate-100 shadow-sm shrink-0 group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className={`h-14 w-14 rounded-2xl flex items-center justify-center font-bold text-lg shrink-0 text-white shadow-sm ${
                        ['bg-blue-600', 'bg-sky-600', 'bg-teal-600', 'bg-indigo-600', 'bg-violet-600'][idx % 5]
                      }`}>
                        {hospital.name.split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-bold text-base sm:text-lg text-slate-900 group-hover:text-blue-600 transition-colors leading-snug">
                        {hospital.name}
                      </h3>
                      {hospital.speciality && (
                        <p className="text-xs font-medium text-blue-600 mt-1 flex items-center gap-1">
                          <Activity size={12} /> {hospital.speciality}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Location & Details */}
                  <div className="space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3.5">
                    <div className="flex items-start gap-2">
                      <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
                      <span className="flex-1 min-w-0 break-words overflow-hidden">
                        <ExpandableText text={`${hospital.address}, ${hospital.city}, ${hospital.state}`} maxLength={50} />
                      </span>
                    </div>

                    {hospital.lastVisitDate && (
                      <div className="flex items-center gap-2 text-slate-500 pt-1">
                        <Calendar size={14} className="text-slate-400 shrink-0" />
                        <span>Last Visit: <strong className="text-slate-700">{hospital.lastVisitDate}</strong></span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Continue Action */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => selectHospital(hospital.id)}
                    className="w-full h-11 rounded-xl bg-blue-50 group-hover:bg-blue-600 text-blue-600 group-hover:text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-sm"
                  >
                    Select Hospital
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
