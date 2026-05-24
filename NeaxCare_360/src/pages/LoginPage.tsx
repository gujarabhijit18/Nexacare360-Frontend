import { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
  Mail,
  Eye,
  EyeOff,
  Building,
  Stethoscope,
  HeartPulse,
  UserPlus,
  Coins,
  Pill,
  FlaskConical,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { UserRole } from '@/data/roles';
import { LoginVisualPanel } from '@/components/login/LoginVisualPanel';
import { LoginBrandHeader } from '@/components/login/LoginBrandHeader';

const LOGIN = {
  primary: '#5B2D6E',
  primaryHover: '#4A2458',
  focusRing: 'focus:ring-[#5B2D6E]/25 focus:border-[#5B2D6E]',
};

const ROLES: {
  role: UserRole;
  email: string;
  name: string;
  icon: typeof Building;
}[] = [
  { role: 'admin', email: 'admin@nexacare.ai', name: 'Admin', icon: Building },
  { role: 'doctor', email: 'doctor@nexacare.ai', name: 'Doctor', icon: Stethoscope },
  { role: 'nurse', email: 'nurse@nexacare.ai', name: 'Nurse', icon: HeartPulse },
  { role: 'reception', email: 'reception@nexacare.ai', name: 'Reception', icon: UserPlus },
  { role: 'accountant', email: 'accountant@nexacare.ai', name: 'Accountant', icon: Coins },
  { role: 'pharmacy', email: 'pharmacy@nexacare.ai', name: 'Pharmacy', icon: Pill },
  { role: 'lab', email: 'lab@nexacare.ai', name: 'Lab', icon: FlaskConical },
];

const inputClass = `w-full h-11 pl-4 pr-11 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none ${LOGIN.focusRing}`;

export function LoginPage() {
  const { login, currentUser } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@nexacare.ai');
  const [password, setPassword] = useState('123456');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('nexacare_remember_email');
    if (saved) setEmail(saved);
  }, []);

  if (currentUser) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }

  const handleLogin = (e?: React.FormEvent, credEmail?: string, credPass?: string) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    const em = credEmail ?? email;
    const pw = credPass ?? password;
    const ok = login(em, pw);
    setLoading(false);
    if (ok) {
      if (rememberMe) localStorage.setItem('nexacare_remember_email', em);
      const user = ROLES.find((r) => r.email === em) || ROLES[0];
      navigate(`/${user.role}/dashboard`);
    } else {
      setError('Invalid email or password.');
    }
  };

  const quickRole = (r: (typeof ROLES)[0]) => {
    handleLogin(undefined, r.email, '123456');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      <LoginVisualPanel />

      <section className="flex-1 relative flex items-center justify-center px-6 py-10 lg:px-14 min-h-screen">
        <div
          className="absolute bottom-0 right-0 w-64 h-64 rounded-full bg-purple-100/70 translate-x-1/3 translate-y-1/3 pointer-events-none"
          aria-hidden
        />

        <div className="relative z-10 w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <LoginBrandHeader />
          </div>

          <div className="hidden lg:block mb-10">
            <LoginBrandHeader />
          </div>

          <h1 className="text-3xl font-bold text-slate-900">Sign In</h1>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">
            Welcome to <strong className="text-slate-700 font-semibold">NexaCare AI 360</strong>.
            Enter your credentials to access your role-based dashboard successfully.
          </p>

          <div className="mt-5 rounded-lg bg-[#F5F0F7] border border-purple-100 px-3 py-2.5">
            <p className="text-xs text-[#5B2D6E]">
              <span className="font-semibold">Demo:</span> admin@nexacare.ai /{' '}
              <span className="font-mono font-medium">123456</span>
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="text-sm font-medium text-slate-700 mb-1.5 block">
                Email
              </label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@nexacare.ai"
                  required
                  autoComplete="email"
                />
                <Mail className="absolute right-3 top-3 h-5 w-5 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="text-sm font-medium text-slate-700 mb-1.5 block">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className={inputClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-[#5B2D6E]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm pt-1">
              <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#5B2D6E] focus:ring-[#5B2D6E]"
                />
                Keep me signed in
              </label>
              <button
                type="button"
                onClick={() => alert('Demo mode — password reset is not available.')}
                className="text-[#5B2D6E] hover:text-[#4A2458] font-medium"
              >
                Forget Password?
              </button>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#5B2D6E] text-white text-sm font-semibold hover:bg-[#4A2458] active:opacity-90 disabled:opacity-60 disabled:bg-slate-400"
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => alert('Demo mode — account registration is not available. Use quick demo access below.')}
              className="font-semibold text-[#5B2D6E] hover:text-[#4A2458]"
            >
              Request Demo Access
            </button>
          </p>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Quick demo access
            </p>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.role}
                    type="button"
                    onClick={() => quickRole(r)}
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-white text-left hover:border-[#5B2D6E]/40 hover:bg-[#F5F0F7]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F5F0F7] text-[#5B2D6E]">
                      <Icon size={15} />
                    </span>
                    <span className="text-xs font-medium text-slate-700">{r.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-8">© NexaCare AI 360 · Demo environment</p>
        </div>
      </section>
    </div>
  );
}
