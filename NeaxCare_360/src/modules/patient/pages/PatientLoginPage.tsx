import { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { MOCK_VALID_OTP, MOCK_VALID_PHONE } from '../data/profile';

type AuthTab = 'login' | 'register';

const inputClass =
  'flex h-12 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 focus:bg-white transition-colors';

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
      {/* EKG line */}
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
  const { isLoggedIn, isGuest, login, showToast, t, authError } = usePatientPortal();

  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [identifier, setIdentifier] = useState(MOCK_VALID_PHONE);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  useEffect(() => {
    if (isLoggedIn || isGuest) navigate('/patient/dashboard', { replace: true });
  }, [isLoggedIn, isGuest, navigate]);

  const extractPhone = (value: string) => value.replace(/\D/g, '').slice(-10);

  const handleCredentialsLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = extractPhone(identifier);
    if (cleanedPhone.length !== 10) {
      showToast('Please enter a valid 10-digit mobile number or use demo: 9876543210');
      return;
    }
    if (password !== MOCK_VALID_OTP) {
      showToast(`Demo password: ${MOCK_VALID_OTP}`);
      return;
    }
    login(cleanedPhone, MOCK_VALID_OTP);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    showToast(`Account created for ${regName || 'patient'} (demo)`);
    setActiveTab('login');
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#f4f7fb] text-slate-900">
      {/* Left panel — 50% */}
      <section className="relative flex flex-col min-h-[640px] lg:min-h-screen bg-[#f8fbff] overflow-hidden">
        <DotGrid />
        <BlueWave />

        <div className="relative z-10 flex flex-col flex-1 px-6 sm:px-8 lg:px-10 xl:px-12 pt-8 lg:pt-10 pb-0">
          {/* Branding */}
          <div className="flex items-center gap-3 mb-7 lg:mb-9">
            <NexaCareLogo />
            <div>
              <p className="font-bold text-[1.55rem] tracking-tight leading-none text-blue-600">NexaCare</p>
              <p className="text-sm text-slate-500 mt-1.5">Compassionate Care, Always There</p>
            </div>
          </div>

          {/* Headline + features + photo */}
          <div className="relative flex-1 flex flex-col">
            <div className="relative z-20 max-w-[340px]">
              <h1 className="text-[1.85rem] sm:text-[2.35rem] lg:text-[2.55rem] font-bold leading-[1.15] tracking-tight text-slate-800">
                Your Health,{' '}
                <span className="text-blue-600">Our Priority</span>
              </h1>
              <p className="mt-3.5 text-slate-500 text-sm sm:text-[15px] leading-relaxed">
                Access your medical records, book appointments, view prescriptions and manage your health — all in one
                secure place.
              </p>

              <div className="mt-7 lg:mt-8 flex flex-col gap-5">
                {FEATURES.map(({ icon: Icon, label, description, bg, iconColor }) => (
                  <div key={label} className="flex items-start gap-3.5">
                    <div className={`${bg} h-11 w-11 rounded-full flex items-center justify-center shrink-0`}>
                      <Icon size={20} className={iconColor} />
                    </div>
                    <div className="pt-0.5 min-w-0">
                      <p className="font-bold text-sm text-slate-800">{label}</p>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5 leading-relaxed">{description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Family photo — clear, right side with soft fades */}
            <div className="relative mt-6 sm:mt-0 sm:absolute sm:top-[18%] sm:right-[-1.5rem] lg:right-[-2rem] xl:right-[-2.5rem] sm:w-[58%] lg:w-[56%] sm:h-[52%] lg:h-[54%] min-h-[200px] sm:min-h-0 rounded-2xl overflow-hidden">
              <img
                src={FAMILY_HERO_IMAGE}
                alt="Doctor consulting with a happy family"
                className="h-full w-full object-cover object-[center_20%]"
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#f8fbff] via-[#f8fbff]/55 to-transparent"
                aria-hidden
              />
              <div
                className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#f8fbff] via-[#f8fbff]/80 to-transparent"
                aria-hidden
              />
              <div
                className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#f8fbff]/70 to-transparent"
                aria-hidden
              />
            </div>

            {/* Security card — overlaps blue wave */}
            <div className="relative z-20 mt-auto mb-6 sm:mb-8 max-w-[340px] rounded-2xl bg-white px-4 py-3.5 shadow-[0_8px_30px_rgba(37,99,235,0.15)] border border-white">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                  <ShieldCheck size={20} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 leading-snug">Your data is safe with us</p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    We prioritize your privacy and security above all.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer bar */}
        <div className="relative z-10 px-6 sm:px-8 lg:px-10 xl:px-12 py-3.5 bg-[#eef2f7]/95 border-t border-slate-200/60">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="text-slate-600">Need help?</span>
            <a href="tel:+911234567890" className="inline-flex items-center gap-1.5 text-blue-600 font-medium hover:underline">
              <Phone size={14} />
              +91 12345 67890
            </a>
            <span className="hidden sm:inline h-3.5 w-px bg-slate-300" aria-hidden />
            <a
              href="mailto:support@nexacare.com"
              className="inline-flex items-center gap-1.5 text-blue-600 font-medium hover:underline"
            >
              <Mail size={14} />
              support@nexacare.com
            </a>
          </div>
        </div>
      </section>

      {/* Right panel — 50% */}
      <section className="flex flex-col min-h-[640px] lg:min-h-screen bg-[#f4f7fb] lg:bg-[#f7f9fc] lg:border-l lg:border-slate-200">
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 lg:px-10 pt-6">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-xl"
          >
            <Link to="/patients">
              <ArrowLeft size={16} />
              Back to Site
            </Link>
          </Button>
          <LanguageSwitcher />
        </div>

        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 lg:px-10 py-8">
          <div className="w-full max-w-[420px]">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_10px_40px_rgba(15,23,42,0.08)]">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Welcome Back!</h2>
                <p className="text-sm text-slate-500 mt-1">Login to continue to your account</p>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-200 mb-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className={`flex-1 flex items-center justify-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === 'login'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <User size={16} />
                  Patient Login
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className={`flex-1 flex items-center justify-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === 'register'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <UserPlus size={16} />
                  Register
                </button>
              </div>

              <AnimatePresence mode="wait">
                {activeTab === 'login' && (
                  <motion.form
                    key="credentials"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    onSubmit={handleCredentialsLogin}
                    className="space-y-5"
                  >
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                        Email or Mobile Number
                      </label>
                      <div className="relative">
                        <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="Enter email or mobile number"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Password</label>
                      <div className="relative">
                        <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className={`${inputClass} pr-11`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1.5">
                        Demo: mobile {MOCK_VALID_PHONE} · password {MOCK_VALID_OTP}
                      </p>
                    </div>

                    {authError && <p className="text-xs text-rose-600">{authError}</p>}

                    <div className="flex items-center justify-between text-sm">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        Remember me
                      </label>
                      <button
                        type="button"
                        onClick={() => showToast('Password reset link sent (demo)')}
                        className="text-blue-600 font-medium hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>

                    <Button
                      type="submit"
                      className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md shadow-blue-200"
                    >
                      Login
                    </Button>

                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-slate-200" />
                      </div>
                      <div className="relative flex justify-center text-xs">
                        <span className="bg-white px-3 text-slate-400">New to NexaCare?</span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-12 rounded-xl border-blue-600 text-blue-600 hover:bg-blue-50 font-semibold"
                      onClick={() => setActiveTab('register')}
                    >
                      <UserPlus size={16} />
                      Create Account
                    </Button>

                    <p className="text-center text-xs text-slate-400 leading-relaxed">
                      By continuing, you agree to our{' '}
                      <button
                        type="button"
                        onClick={() => setPrivacyOpen(true)}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        Privacy Policy
                      </button>{' '}
                      and Terms of Service.
                    </p>
                  </motion.form>
                )}

                {activeTab === 'register' && (
                  <motion.form
                    key="register"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    onSubmit={handleRegister}
                    className="space-y-4"
                  >
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Full Name</label>
                      <div className="relative">
                        <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Enter your full name"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Email</label>
                      <div className="relative">
                        <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="Enter your email"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Mobile Number</label>
                      <div className="relative">
                        <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="9876543210"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Password</label>
                      <div className="relative">
                        <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Create a password"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                    >
                      {t.register}
                    </Button>

                    <p className="text-center text-sm text-slate-500">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => setActiveTab('login')}
                        className="text-blue-600 font-semibold hover:underline"
                      >
                        Login
                      </button>
                    </p>

                    <p className="text-xs text-center text-slate-400">
                      By registering, you agree to our{' '}
                      <button type="button" onClick={() => setPrivacyOpen(true)} className="text-blue-600 hover:underline">
                        {t.privacyPolicy}
                      </button>
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>

            <p className="text-center text-xs text-slate-400 mt-6">
              © {new Date().getFullYear()} NexaCare. All rights reserved.
            </p>
          </div>
        </div>
      </section>

      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent className="bg-white text-slate-900 border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Privacy Policy</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            NexaCare is committed to protecting your health data. All information is encrypted and stored securely.
            We never share your medical records without your explicit consent. This is a demo portal with mock data only.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
