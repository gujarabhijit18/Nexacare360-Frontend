import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  ArrowRight,
  Users,
  IdCard,
  User as UserIcon,
  RefreshCw,
  Globe,
  ChevronDown,
  LogOut,
  Building2,
  HeartPulse,
  Sparkles,
  ShieldCheck,
  Clock,
  Heart,
  UserX,
  Plus,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';

function FamilyIllustration() {
  return (
    <div className="relative w-[280px] h-[210px] sm:w-[320px] sm:h-[230px] mx-auto select-none">
      {/* soft blobs */}
      <div className="absolute inset-0">
        <div className="absolute right-0 top-2 w-[240px] h-[190px] rounded-[48%_52%_55%_45%/55%_50%_50%_45%] bg-[#d8e9fd]" />
        <div className="absolute right-[40px] top-[30px] w-[150px] h-[130px] rounded-[50%] bg-[#e6f1fe]" />
        <div className="absolute left-[10px] top-[60px] w-[90px] h-[60px] rounded-[50%] bg-[#d3e7fc]/70" />
      </div>
      {/* shield */}
      <div className="absolute right-[18px] top-[8px] z-10">
        <div className="w-[52px] h-[60px] bg-[#7fb3f3] rounded-t-[14px] rounded-b-[26px] flex items-center justify-center shadow-[0_8px_20px_rgba(127,179,243,0.45)]" style={{ clipPath: 'path("M26 0 C26 0 2 8 2 14 L2 32 C2 46 14 56 26 60 C38 56 50 46 50 32 L50 14 C50 8 26 0 26 0 Z")' }}>
          <Plus size={26} strokeWidth={3} className="text-white" />
        </div>
      </div>
      {/* family */}
      <svg viewBox="0 0 300 200" className="absolute inset-0 w-full h-full z-[2]">
        {/* mother */}
        <ellipse cx="125" cy="188" rx="42" ry="10" fill="#c9ddf6" opacity="0.6" />
        {/* mother body pink */}
        <path d="M85 200 C85 155 95 135 125 132 C155 135 165 155 165 200 Z" fill="#f79db1" />
        <ellipse cx="125" cy="98" rx="28" ry="32" fill="#17233f" />
        <circle cx="125" cy="92" r="24" fill="#f7c08a" />
        <path d="M101 88 C101 62 149 62 149 88 C149 78 138 68 125 68 C112 68 101 78 101 88" fill="#17233f" />
        <circle cx="116" cy="92" r="2" fill="#1f2937" />
        <circle cx="134" cy="92" r="2" fill="#1f2937" />
        <path d="M116 105 Q125 112 134 105" stroke="#8a3b2a" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* father */}
        <path d="M175 200 C175 148 188 124 218 122 C248 124 261 148 261 200 Z" fill="#3a83d4" />
        <rect x="205" y="72" width="26" height="28" rx="6" fill="#e9a26b" />
        <circle cx="218" cy="58" r="24" fill="#f0b27e" />
        <path d="M194 52 C194 28 242 28 242 52 L240 38 C232 30 204 30 196 38 Z" fill="#152645" />
        <path d="M196 62 L196 78 L202 78 L202 62 Z M234 62 L234 78 L240 78 L240 62 Z" fill="#152645" opacity="0.15" />
        <circle cx="210" cy="58" r="2" fill="#1f2937" />
        <circle cx="227" cy="58" r="2" fill="#1f2937" />
        <path d="M208 71 Q218 79 228 71" stroke="#5b2a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* son front */}
        <path d="M118 200 C118 168 128 152 152 150 C176 152 186 168 186 200 Z" fill="#d9ecff" stroke="#b9d6f5" strokeWidth="1.5" />
        <circle cx="152" cy="130" r="20" fill="#f8c795" />
        <path d="M132 126 C132 108 172 108 172 126 L170 116 C164 110 140 110 134 116 Z" fill="#17233f" />
        <circle cx="145" cy="130" r="1.8" fill="#1f2937" />
        <circle cx="159" cy="130" r="1.8" fill="#1f2937" />
        <path d="M144 141 Q152 147 160 141" stroke="#7a3a20" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* father hand on son */}
        <ellipse cx="182" cy="160" rx="10" ry="12" fill="#f0b27e" />
      </svg>
      {/* script text */}
      <div className="absolute right-[6px] bottom-[18px] z-[3] text-right leading-[1.05] rotate-[-4deg]">
        <p className="font-serif italic text-[#3a83d4] text-[20px]">Care</p>
        <p className="font-serif italic text-[#3a83d4] text-[20px]">Connects</p>
        <p className="font-serif italic text-[#3a83d4] text-[20px] flex items-center gap-1 justify-end">Families <Heart size={16} className="text-[#7fb3f3]" /></p>
      </div>
    </div>
  );
}

function Leaf({ className, flip }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 100 140" className={className} style={flip ? { transform: 'scaleX(-1)' } : undefined} fill="none">
      <path d="M50 130 C50 80 50 40 50 10" stroke="#9cc3e6" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="28" cy="95" rx="18" ry="32" fill="#a9cfe9" transform="rotate(-28 28 95)" opacity="0.9" />
      <ellipse cx="72" cy="75" rx="16" ry="30" fill="#b9d9ef" transform="rotate(24 72 75)" opacity="0.9" />
      <ellipse cx="30" cy="52" rx="12" ry="22" fill="#b9d9ef" transform="rotate(-24 30 52)" opacity="0.8" />
    </svg>
  );
}

const AVATAR_PALETTES = [
  { bg: '#dbeafe', text: '#1d4ed8' },
  { bg: '#fce7f3', text: '#be185d' },
  { bg: '#d1fae5', text: '#047857' },
  { bg: '#ede9fe', text: '#6d28d9' },
  { bg: '#cffafe', text: '#0e7490' },
  { bg: '#fee2e2', text: '#b91c1c' },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function InitialAvatar({ name }: { name: string }) {
  const hash = name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  return (
    <div
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white text-base font-extrabold tracking-tight shadow-[0_4px_14px_rgba(47,124,246,0.15)]"
      style={{ backgroundColor: palette.bg, color: palette.text }}
      aria-hidden
    >
      {getInitials(name)}
    </div>
  );
}

function ProfileField({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5 min-w-0 py-2.5 border-b border-[#edf2f8] last:border-0">
      <Icon size={18} className="text-[#1a3a5f] shrink-0" aria-hidden />
      <span className="text-[13px] text-[#6b7a90] w-[5.75rem] sm:w-[6.25rem] shrink-0">{label}</span>
      <span className="hidden sm:block h-4 w-px bg-[#dbe4ef] shrink-0" aria-hidden />
      <span className="text-[14px] font-semibold text-[#0a2540] min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
        {value}
      </span>
    </div>
  );
}

export function PatientSelectionPage() {
  const navigate = useNavigate();
  const {
    isLoggedIn,
    isLoading,
    isRefreshing,
    refreshPortalData,
    availablePatientsForHospital,
    availableHospitalsForPhone,
    selectedHospital,
    selectPatient,
    selectHospital,
    logout,
    loggedInIdentifier,
    language,
    setLanguage,
  } = usePatientPortal();

  useEffect(() => {
    if (isLoading) return;
    if (!isLoggedIn) {
      navigate('/patient/login', { replace: true });
      return;
    }
    if (!selectedHospital) {
      if (availableHospitalsForPhone.length > 0) {
        selectHospital(availableHospitalsForPhone[0].id);
        return;
      }
      return;
    }
    if (availablePatientsForHospital.length === 1) {
      selectPatient(availablePatientsForHospital[0].patientId);
      navigate('/patient/dashboard', { replace: true });
    }
  }, [isLoading, isLoggedIn, selectedHospital, availableHospitalsForPhone, availablePatientsForHospital, navigate, selectHospital, selectPatient]);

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

  const totalCount = availablePatientsForHospital.length;

  const getBadge = (p: (typeof availablePatientsForHospital)[number], idx: number) => {
    const rel = p.relationship?.toLowerCase() || '';
    if (rel === 'self') return { label: 'Self', cls: 'bg-[#e1efff] text-[#2b78f6]' };
    const isFemale = p.gender?.toLowerCase().startsWith('f') || rel.includes('mother') || rel.includes('wife') || rel.includes('spouse') || rel.includes('daughter');
    if (isFemale && idx % 2 === 1) return { label: 'Family', cls: 'bg-[#ffe1eb] text-[#d63a68]' };
    if (!isFemale && idx % 2 === 0 && totalCount > 2) return { label: 'Family', cls: 'bg-[#ffe1eb] text-[#d63a68]' };
    // third card green in reference
    if (idx === 2 || (!isFemale && rel !== 'self')) return { label: 'Family', cls: 'bg-[#d9f2e2] text-[#2e7d4f]' };
    return { label: 'Family', cls: 'bg-[#ffe1eb] text-[#d63a68]' };
  };

  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    root.classList.remove('dark');
    return () => {
      const savedTheme = localStorage.getItem('nexacare_theme');
      if (wasDark || savedTheme === 'dark') {
        root.classList.add('dark');
      }
    };
  }, []);

  return (
    <div className="patient-portal-scope h-full min-h-0 max-h-full w-full min-w-0 flex flex-col overflow-hidden bg-[#eef5ff] text-[#0f2742]">
      <main className="patient-selection-scroll flex-1 min-h-0 w-full relative overflow-y-auto overflow-x-clip overscroll-y-contain scroll-smooth scroll-pb-16">
        {/* background washes — tall enough to cover full scroll height */}
        <div className="pointer-events-none absolute inset-x-0 top-0 min-h-full">
          <div className="absolute -left-[120px] top-[220px] w-[420px] h-[420px] rounded-full bg-[#d7e9fd]/60" />
          <div className="absolute left-[80px] top-[320px] w-[520px] h-[380px] rounded-[50%] bg-[#dbeafe]/50" />
          <div className="absolute right-[-140px] top-[90px] w-[420px] h-[420px] rounded-full bg-[#dbeafe]/60" />
          <div className="absolute right-[120px] bottom-[-80px] w-[600px] h-[300px] rounded-[50%] bg-[#e3f0fe]/70" />
          <Leaf className="absolute left-[-6px] top-[280px] w-[84px] h-[120px] opacity-70" />
          <Leaf className="absolute right-[8px] top-[360px] w-[72px] h-[104px] opacity-70" flip />
          <Leaf className="absolute right-[-8px] bottom-[20px] w-[110px] h-[150px] opacity-60" flip />
        </div>

        <div className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-[max(5rem,calc(env(safe-area-inset-bottom,0px)+3rem))]">
          {/* Header */}
          <header className="mt-3 bg-white rounded-[18px] shadow-[0_10px_30px_rgba(47,124,246,0.08)] border border-white px-4 sm:px-5 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
            <div className="flex flex-col gap-3 min-w-0 w-full sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <div className="h-11 w-11 rounded-2xl bg-[#e6f0fd] flex items-center justify-center shrink-0">
                  <HeartPulse size={28} className="text-[#2f7cf6]" strokeWidth={2.2} />
                </div>
                <div className="leading-tight">
                  <p className="font-extrabold text-[20px] tracking-tight text-[#0a2540]">NexaCare <span className="text-[#2f7cf6]">360</span></p>
                  <p className="text-[11px] font-medium text-[#8a99ad]">Your Health, Our Priority</p>
                </div>
              </div>
              {selectedHospital && (
                <div className="flex items-center gap-2.5 bg-[#eef4fe] rounded-xl px-3.5 py-2 sm:ml-4 min-w-0 max-w-full">
                  <Building2 size={26} className="text-[#2f7cf6] shrink-0" />
                  <div className="leading-tight min-w-0">
                    <p className="text-[13.5px] font-bold text-[#0a2540] truncate">{selectedHospital.name}</p>
                    <p className="text-[11.5px] text-[#6b7d94] truncate">
                      {[selectedHospital.city, selectedHospital.state].filter(Boolean).join(', ') ||
                        selectedHospital.address ||
                        selectedHospital.code}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto sm:justify-end">
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void refreshPortalData()}
                className="flex items-center gap-2 h-10 px-4 rounded-xl bg-[#eef2f7] hover:bg-[#e2e9f2] disabled:opacity-60 text-[#33475f] text-[13.5px] font-semibold transition-colors"
              >
                <RefreshCw size={17} className={isRefreshing ? 'animate-spin' : ''} />
                Refresh
              </button>
              <div className="relative">
                <Globe size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0a2540] pointer-events-none" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'en' | 'hi' | 'mr')}
                  aria-label="Language"
                  className="h-10 appearance-none bg-white border border-[#dbe4ef] rounded-xl pl-9 pr-9 text-[13.5px] font-semibold text-[#0a2540] shadow-sm focus:outline-none cursor-pointer"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी</option>
                  <option value="mr">मराठी</option>
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0a2540] pointer-events-none" />
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2 h-10 px-4 rounded-xl bg-[#fde7ec] hover:bg-[#fbd7e0] text-[#d63a5a] text-[13.5px] font-bold transition-colors"
              >
                <LogOut size={17} />
                Logout
              </button>
            </div>
          </header>

          {/* Hero — compact on large screens so cards stay in view */}
          <div className="mt-5 lg:mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,200px)_1fr_minmax(0,260px)] gap-5 lg:gap-8 items-center">
            <div className="hidden lg:block pl-1">
              <h2 className="text-[26px] leading-[1.15] font-extrabold text-[#0a2540] tracking-tight">
                Healthier<br />Tomorrows<br /><span className="text-[#2f7cf6]">Together</span>
              </h2>
              <p className="mt-2 text-[13px] leading-snug font-medium text-[#4a5d76]">Compassionate Care for Every Generation</p>
            </div>

            <div className="text-center px-1 min-w-0 lg:text-left">
              <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2 pl-3 pr-1.5 py-1.5 rounded-full bg-[#e7f0fe] border border-[#c8ddf9] shadow-sm max-w-full">
                <Sparkles size={15} className="text-[#2f7cf6] shrink-0" />
                <span className="text-[12.5px] font-bold text-[#1a4fa0]">Step 2: Choose Patient Profile</span>
                <span className="bg-[#2f7cf6] text-white px-3 py-1 rounded-full text-[11.5px] font-bold shrink-0 tabular-nums">
                  {totalCount} Profiles
                </span>
              </div>
              <h1
                id="patient-profiles-heading"
                className="mt-3 text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold tracking-tight leading-tight break-words"
              >
                <span className="text-[#0a2342]">Choose </span>
                <span className="text-[#2f7cf6]">Patient</span>
              </h1>
              <p className="mt-2 text-sm text-[#4a5d76] leading-relaxed break-words [overflow-wrap:anywhere] max-w-2xl mx-auto lg:mx-0">
                Profiles linked to <strong className="text-[#2f7cf6] font-bold">{loggedInIdentifier}</strong> at{' '}
                <strong className="text-[#1a4fa0] font-bold">{selectedHospital?.name || 'your hospital'}</strong>.
              </p>
            </div>

            <div className="hidden xl:flex justify-end pr-2">
              <FamilyIllustration />
            </div>
          </div>

          {/* Search — sticky while scrolling long profile lists */}
          <div className="sticky top-0 z-20 mt-5 -mx-1 px-1 py-3 bg-gradient-to-b from-[#eef5ff] from-85% to-transparent">
            <div className="relative max-w-[760px] mx-auto">
              <Search size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-[#0a2540] pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, UHID, relationship or patient ID..."
                aria-label="Search patient profiles"
                className="w-full h-[52px] sm:h-[54px] pl-[52px] pr-4 rounded-2xl bg-white border border-[#d3e3f7] text-[14px] text-[#0a2540] placeholder:text-[#8a99ad] shadow-[0_8px_24px_rgba(47,124,246,0.08)] focus:outline-none focus:ring-4 focus:ring-[#2f7cf6]/15 focus:border-[#2f7cf6]"
              />
              {searchTerm.trim() && (
                <p className="mt-2 text-center text-[12px] font-semibold text-[#6b7d94]">
                  Showing {filteredPatients.length} of {totalCount} profile{totalCount === 1 ? '' : 's'}
                </p>
              )}
            </div>
          </div>

          {/* Cards */}
          {isLoading ? (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[280px] rounded-[20px] border border-[#e0ebfa] bg-white p-6 shadow-[0_8px_28px_rgba(47,124,246,0.07)] animate-pulse"
                />
              ))}
            </div>
          ) : filteredPatients.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-[18px] border border-[#dbe6f5] bg-white p-10 text-center max-w-lg mx-auto shadow-sm mt-6"
            >
              <div className="h-20 w-20 mx-auto rounded-3xl bg-[#eef4fe] flex items-center justify-center mb-5">
                <UserX size={36} className="text-[#8aa0b8]" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0a2540]">No Patient Found</h3>
              <p className="text-sm text-[#6b7d94] mt-2">We couldn&apos;t find any matching patient profile. Try a different search or contact hospital reception.</p>
              <div className="mt-6 flex flex-wrap gap-3 justify-center">
                {searchTerm.trim() ? (
                  <button onClick={() => setSearchTerm('')} className="rounded-xl bg-[#0a2540] text-white px-6 h-11 text-sm font-bold">Reset Search</button>
                ) : (
                  <button onClick={() => navigate('/patient/dashboard', { replace: true })} className="rounded-xl bg-[#2f7cf6] text-white px-6 h-11 text-sm font-bold">Continue to Dashboard</button>
                )}
                <button disabled={isRefreshing} onClick={() => void refreshPortalData()} className="rounded-xl border border-[#dbe4ef] px-6 h-11 text-sm font-bold text-[#33475f]">Refresh</button>
              </div>
            </motion.div>
          ) : (
            <section aria-labelledby="patient-profiles-heading" className="mt-4 sm:mt-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6 items-stretch">
              {filteredPatients.map((patient, idx) => {
                const badge = getBadge(patient, idx);
                return (
                  <motion.article
                    key={patient.patientId}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.35) }}
                    className="group relative flex h-full min-h-[280px] flex-col overflow-visible rounded-[20px] border border-[#e0ebfa] bg-white p-5 sm:p-6 shadow-[0_8px_28px_rgba(47,124,246,0.07)] transition-all duration-200 hover:border-[#c8ddf9] hover:shadow-[0_16px_40px_rgba(47,124,246,0.12)]"
                  >
                    <span className={`absolute top-4 right-4 z-[1] px-3 py-1 rounded-full text-[11px] font-bold shadow-sm ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <div className="flex items-start gap-3.5 pr-16 min-w-0">
                      {patient.photoUrl ? (
                        <img
                          src={patient.photoUrl}
                          alt={patient.patientName}
                          className="h-14 w-14 rounded-full object-cover shrink-0 border-2 border-white shadow-[0_4px_14px_rgba(47,124,246,0.12)]"
                        />
                      ) : (
                        <InitialAvatar name={patient.patientName} />
                      )}
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h3 className="font-extrabold text-[17px] sm:text-lg text-[#0a2540] leading-snug break-words">
                          {patient.patientName}
                        </h3>
                        <p className="text-[13px] text-[#6b7d94] mt-1">
                          UHID: <span className="font-semibold text-[#4a5d76]">{patient.uhid}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex-1 min-h-0 rounded-xl bg-[#f8fbff]/80 px-1">
                      <ProfileField icon={Users} label="Relationship" value={patient.relationship} />
                      <ProfileField icon={IdCard} label="Patient ID" value={patient.patientId} />
                      <ProfileField
                        icon={UserIcon}
                        label="Age / Gender"
                        value={`${patient.age > 0 ? `${patient.age} Years` : 'Age —'} / ${patient.gender || '—'}`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => selectPatient(patient.patientId)}
                      className="mt-5 w-full min-h-[48px] rounded-xl bg-[#2f7cf6] text-white font-bold text-[14px] sm:text-[14.5px] flex items-center justify-center gap-2 shrink-0 shadow-[0_8px_22px_rgba(47,124,246,0.28)] transition-all hover:bg-[#2468d6] active:scale-[0.99] active:bg-[#1e5bbf] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2f7cf6]/30"
                    >
                      Select Patient
                      <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </motion.article>
                );
              })}
              </div>
            </section>
          )}

          {/* Trust strip */}
          <div className="mt-10 sm:mt-12 rounded-2xl border border-slate-200 bg-white shadow-[0_8px_28px_rgba(47,124,246,0.06)] px-4 sm:px-6 py-5 sm:py-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 sm:gap-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[#e8f0fd] flex items-center justify-center shrink-0">
                <ShieldCheck size={22} className="text-[#2f7cf6]" />
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#1a4fa0]">Secure & Private</p>
                <p className="text-[12px] text-[#6b7d94]">Your data is always protected</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[#e8f0fd] flex items-center justify-center shrink-0">
                <Users size={22} className="text-[#2f7cf6]" />
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#1a4fa0]">Family Access</p>
                <p className="text-[12px] text-[#6b7d94]">Manage care for your loved ones</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[#e8f0fd] flex items-center justify-center shrink-0">
                <Clock size={22} className="text-[#2f7cf6]" />
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#1a4fa0]">Quick & Easy</p>
                <p className="text-[12px] text-[#6b7d94]">Access in just a few taps</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                <Heart size={22} className="text-[#f2557a]" fill="#f2557a" />
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#1a4fa0]">Better Care</p>
                <p className="text-[12px] text-[#6b7d94]">Because your health matters</p>
              </div>
            </div>
          </div>

          <p className="text-center text-[11.5px] font-medium text-[#8a99ad] mt-6 sm:mt-8 mb-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-2">
            NexaCare 360 <span className="text-[#c3cfdd] hidden sm:inline">|</span> Patient Portal{' '}
            <span className="text-[#c3cfdd] hidden sm:inline">|</span> Care Beyond Walls{' '}
            <Heart size={14} className="text-[#8a99ad] inline shrink-0" aria-hidden />
          </p>
          <div className="h-6 sm:h-10 shrink-0" aria-hidden />
        </div>
      </main>
    </div>
  );
}
