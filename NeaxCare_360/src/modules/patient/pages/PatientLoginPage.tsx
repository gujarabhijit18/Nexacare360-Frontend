import { useState, useEffect } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Eye,
  EyeOff,
  FileSearch,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  ArrowRight,
  Sparkles,
  KeyRound,
  CheckCircle2,
  Building2,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { DEMO_SCENARIOS, MOCK_VALID_OTP, MOCK_VALID_PHONE } from '../data/profile';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

type LoginMode = 'otp' | 'password';

const inputClass =
  'flex h-12 w-full rounded-xl border border-neutral-200 bg-neutral-50/80 pl-11 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-colors';

const FEATURES = [
  {
    icon: Calendar,
    label: 'Book Appointments',
    description: 'Schedule visits with your favorite doctors',
    bg: 'bg-blue-100',
    iconColor: 'text-blue-600',
  },
  {
    icon: FileSearch,
    label: 'View Prescriptions',
    description: 'Access your prescriptions and medication history',
    bg: 'bg-emerald-100',
    iconColor: 'text-emerald-600',
  },
  {
    icon: BarChart3,
    label: 'Health Reports',
    description: 'View and download your medical reports',
    bg: 'bg-violet-100',
    iconColor: 'text-violet-600',
  },
];

const FAMILY_HERO_IMAGE = '/images/patient-login-family.jpg';

function NexaCareLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0" aria-hidden>
      <path
        fill="#2563eb"
        d="M24 44S6 32.5 6 20.2C6 13.4 11.2 8 18 8c3.2 0 6.1 1.4 8 3.7C27.9 9.4 30.8 8 34 8c6.8 0 12 5.4 12 12.2C46 32.5 24 44 24 44z"
      />
      <rect x="21.5" y="14" width="5" height="14" rx="1.2" fill="#22c55e" />
      <rect x="17" y="18.5" width="14" height="5" rx="1.2" fill="#22c55e" />
    </svg>
  );
}

function DotGrid() {
  return (
    <div
      className="pointer-events-none absolute top-6 right-6 h-28 w-28 opacity-40"
      style={{
        backgroundImage: 'radial-gradient(circle, #94a3b8 1.2px, transparent 1.2px)',
        backgroundSize: '10px 10px',
      }}
      aria-hidden
    />
  );
}

function BlueWave() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] sm:h-[34%] lg:h-[32%]" aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 280" preserveAspectRatio="none">
        <defs>
          <linearGradient id="waveGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="55%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>
        <path
          fill="url(#waveGrad)"
          d="M0,80 C160,10 280,140 420,70 C560,0 680,90 800,40 L800,280 L0,280 Z"
        />
      </svg>
      <svg
        className="absolute right-6 sm:right-10 bottom-[42%] w-[42%] max-w-[240px] h-10 text-white/90"
        viewBox="0 0 200 40"
        fill="none"
      >
        <path
          d="M0 22 H48 L56 22 L62 8 L70 34 L78 14 L84 22 H200"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function PatientLoginPage() {
  const navigate = useNavigate();
  const { isLoggedIn, isGuest, selectedHospitalId, selectedPatientId, sendOtp, verifyOtp, showToast, authError, otpHint } = usePatientPortal();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState(MOCK_VALID_PHONE);
  const [otpInput, setOtpInput] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    if (isGuest) {
      navigate('/patient/dashboard', { replace: true });
    } else if (isLoggedIn) {
      if (!selectedPatientId) {
        navigate('/patient/select-patient', { replace: true });
      } else {
        navigate('/patient/dashboard', { replace: true });
      }
    }
  }, [isLoggedIn, isGuest, selectedPatientId, navigate]);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const success = sendOtp(phoneInput);
    if (success) {
      setStep('otp');
      setOtpInput(MOCK_VALID_OTP);
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    verifyOtp(phoneInput, otpInput);
  };

  const handleTestScenario = (phone: string) => {
    setPhoneInput(phone);
    sendOtp(phone);
    setStep('otp');
    setOtpInput(MOCK_VALID_OTP);
    setTimeout(() => {
      verifyOtp(phone, MOCK_VALID_OTP);
    }, 250);
  };

  return (
    <ResponsiveLayout className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#f4f7fb] text-neutral-900" fullWidth padding="none" noOverflow>
      {/* Left panel — 50% Branding */}
      <section className="relative flex flex-col min-h-[640px] lg:min-h-screen bg-[#f8fbff] overflow-hidden">
        <DotGrid />
        <BlueWave />

        <div className="relative z-10 flex flex-col flex-1 px-6 sm:px-8 lg:px-10 xl:px-12 pt-8 lg:pt-10 pb-0">
          <div className="flex items-center gap-3 mb-7 lg:mb-9">
            <NexaCareLogo />
            <div>
              <p className="font-bold text-[1.55rem] tracking-tight leading-none text-blue-600">NexaCare</p>
              <p className="text-sm text-neutral-500 mt-1.5">Compassionate Care, Always There</p>
            </div>
          </div>

          <div className="relative flex-1 flex flex-col">
            <div className="relative z-20 max-w-[360px]">
              <h1 className="text-[1.85rem] sm:text-[2.35rem] lg:text-[2.55rem] font-bold leading-[1.15] tracking-tight text-neutral-800 relative">
                Your Health, <br className="hidden sm:block" />
                <span className="text-blue-600">Our Priority</span>
                <svg className="absolute right-0 top-12 sm:right-16 sm:top-12 h-9 w-9 text-blue-400 rotate-12 opacity-80 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                </svg>
              </h1>
              <p className="mt-3.5 text-neutral-500 text-sm sm:text-[15px] leading-relaxed">
                Access multi-hospital health records, book appointments, view prescriptions and manage family profiles — all in one secure portal.
              </p>

              <div className="mt-7 lg:mt-8 flex flex-col gap-5">
                {FEATURES.map(({ icon: Icon, label, description, bg, iconColor }) => (
                  <div key={label} className="flex items-start gap-3.5">
                    <div className={`${bg} h-11 w-11 rounded-full flex items-center justify-center shrink-0`}>
                      <Icon size={20} className={iconColor} />
                    </div>
                    <div className="pt-0.5 min-w-0">
                      <p className="font-bold text-sm text-neutral-800">{label}</p>
                      <p className="text-xs sm:text-[13px] text-neutral-500 mt-0.5 leading-relaxed">{description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mt-6 lg:mt-0 lg:absolute lg:top-[18%] lg:right-[-1.5rem] xl:right-[-2rem] lg:w-[56%] lg:h-[54%] min-h-[200px] lg:min-h-0 rounded-2xl overflow-hidden max-w-full">
              <img
                src={FAMILY_HERO_IMAGE}
                alt="Doctor consulting with a happy family"
                className="h-full w-full object-cover object-[center_20%]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#f8fbff] via-[#f8fbff]/55 to-transparent" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#f8fbff] via-[#f8fbff]/80 to-transparent" aria-hidden />
              <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#f8fbff]/70 to-transparent" aria-hidden />
            </div>

            <div className="relative z-20 mt-auto mb-6 sm:mb-8 max-w-[360px] rounded-2xl bg-white px-4 py-3.5 shadow-[0_8px_30px_rgba(37,99,235,0.15)] border border-white">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                  <ShieldCheck size={20} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-neutral-800 leading-snug">Multi-Hospital & Patient Isolation</p>
                  <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                    Strict data security — view records for your selected hospital and patient context only.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 px-6 sm:px-8 lg:px-10 xl:px-12 py-4 bg-[#eef2f7]/95 border-t border-neutral-200/60">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <span className="text-neutral-600">Support Desk:</span>
            <a href="tel:+911234567890" className="inline-flex items-center gap-1.5 text-blue-600 font-medium hover:underline">
              <Phone size={14} /> +91 12345 67890
            </a>
            <span className="text-neutral-300">|</span>
            <a href="mailto:support@nexacare.com" className="inline-flex items-center gap-1.5 text-neutral-600 font-medium hover:text-blue-600 transition-colors">
              <Mail size={14} /> support@nexacare.com
            </a>
          </div>
        </div>
      </section>

      {/* Right panel — Auth & Multi-Hospital Flow */}
      <section className="flex flex-col min-h-[640px] lg:min-h-screen bg-[#f4f7fb] lg:bg-[#f7f9fc] lg:border-l lg:border-neutral-200 overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 pt-6 min-w-0 flex-wrap">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 rounded-xl"
          >
            <Link to="/patients">
              <ArrowLeft size={16} /> Back to Site
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <RefreshButton />
            <LanguageSwitcher />
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 lg:px-10 py-8">
          <div className="w-full max-w-[440px]">
            {/* Login Card */}
            <div className="rounded-3xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-[0_10px_40px_rgba(15,23,42,0.08)]">
              <div className="mb-6">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-semibold mb-2">
                  <Sparkles size={14} /> Patient Portal Authentication
                </div>
                <h2 className="text-2xl font-extrabold text-neutral-900">Patient Login</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Enter registered mobile number to receive OTP and select your hospital/patient profile
                </p>
              </div>

              <AnimatePresence mode="wait">
                {step === 'phone' ? (
                  <motion.form
                    key="phone-step"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    onSubmit={handleSendOtp}
                    className="space-y-4"
                  >
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 mb-1.5 block">
                        Mobile Number
                      </label>
                      <div className="relative">
                        <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="Enter 10-digit mobile number"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {authError && <p className="text-xs font-semibold text-rose-600">{authError}</p>}

                    <Button
                      type="submit"
                      className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-200 text-sm"
                    >
                      Get OTP & Continue <ArrowRight size={16} />
                    </Button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="otp-step"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    onSubmit={handleVerifyOtp}
                    className="space-y-4"
                  >
                    <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-blue-900">OTP Sent to +91 {phoneInput}</p>
                        {otpHint && <p className="text-[11px] font-mono text-blue-700 mt-0.5">{otpHint}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep('phone')}
                        className="text-xs text-blue-600 font-bold hover:underline"
                      >
                        Change
                      </button>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-neutral-700 mb-1.5 block">
                        Enter 6-Digit OTP
                      </label>
                      <div className="relative">
                        <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input
                          type="text"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="123456"
                          className={`${inputClass} tracking-widest text-base font-mono`}
                        />
                      </div>
                    </div>

                    {authError && <p className="text-xs font-semibold text-rose-600">{authError}</p>}

                    <Button
                      type="submit"
                      className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-200 text-sm"
                    >
                      Verify OTP & Login <ArrowRight size={16} />
                    </Button>
                  </motion.form>
                )}
              </AnimatePresence>
              
              <div className="mt-6 pt-5 border-t border-neutral-100 flex items-center justify-center gap-2.5 text-xs font-medium text-neutral-400">
                <Lock size={12} className="text-neutral-300" />
                <span>Secure</span> <span className="text-neutral-300">•</span> <span>Private</span> <span className="text-neutral-300">•</span> <span>Trusted</span>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 min-[400px]:grid-cols-3 gap-3 px-2">
              <div className="text-center flex flex-col items-center">
                <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center mb-3">
                  <ShieldCheck size={18} className="text-blue-600" />
                </div>
                <h4 className="text-[11px] font-bold text-neutral-800">Secure & Private</h4>
                <p className="text-[10px] text-neutral-500 mt-1 leading-relaxed px-1">Your data is encrypted and 100% secure</p>
              </div>
              <div className="text-center flex flex-col items-center">
                <div className="h-10 w-10 rounded-full bg-emerald-50 flex items-center justify-center mb-3">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                </div>
                <h4 className="text-[11px] font-bold text-neutral-800">Trusted by Millions</h4>
                <p className="text-[10px] text-neutral-500 mt-1 leading-relaxed px-1">Used by 1M+ patients across hospitals</p>
              </div>
              <div className="text-center flex flex-col items-center">
                <div className="h-10 w-10 rounded-full bg-purple-50 flex items-center justify-center mb-3">
                  <Building2 size={18} className="text-purple-600" />
                </div>
                <h4 className="text-[11px] font-bold text-neutral-800">Multi-Hospital Access</h4>
                <p className="text-[10px] text-neutral-500 mt-1 leading-relaxed px-1">Access your records across multiple hospitals</p>
              </div>
            </div>

            <p className="text-center text-[11px] text-neutral-500 font-medium mt-12">
              © {new Date().getFullYear()} NexaCare Enterprise Health Systems. All rights reserved.
            </p>
          </div>
        </div>
      </section>
    </ResponsiveLayout>
  );
}
