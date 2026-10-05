import React, { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Mail, Eye, EyeOff, User, Phone, Calendar, Shield, ChevronDown, ArrowLeft, Stethoscope, Activity, FileText, Landmark, Beaker } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ROLE_LABELS, type UserRole } from '@/data/roles';
import { LoginVisualPanel } from '@/components/login/LoginVisualPanel';
import { LoginBrandHeader } from '@/components/login/LoginBrandHeader';
import { getRolesApi, registerApi, loginApi, getMeApi } from '../api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const REGISTER = {
  primary: '#5B2D6E',
  primaryHover: '#4A2458',
  focusRing: 'focus:ring-[#5B2D6E]/25 focus:border-[#5B2D6E]',
};

const inputClass = `w-full h-11 pl-4 pr-11 rounded-lg border border-neutral-200 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 outline-none ${REGISTER.focusRing}`;

const ROLE_DETAILS: Record<string, { desc: string; icon: React.ReactNode }> = {
  Patient: { desc: 'Access your health records and book appointments', icon: <User className="h-5 w-5" /> },
  Doctor: { desc: 'Manage your consultations and patient schedules', icon: <Stethoscope className="h-5 w-5" /> },
  Nurse: { desc: 'Coordinate ward care and monitor patient health', icon: <Activity className="h-5 w-5" /> },
  Reception: { desc: 'Front desk management and quick registrations', icon: <FileText className="h-5 w-5" /> },
  Accountant: { desc: 'Handle hospital invoices, billing, and statements', icon: <Landmark className="h-5 w-5" /> },
  Pharmacy: { desc: 'Manage medicines, suppliers, and stock flow', icon: <Shield className="h-5 w-5" /> },
  Lab: { desc: 'Process lab reports and diagnostics results', icon: <Beaker className="h-5 w-5" /> },
};

function getApiErrorMessage(err: unknown): string {
  if (typeof err === 'string') return err;
  if (!err || typeof err !== 'object') return 'Something went wrong';

  if ('detail' in err) {
    const detail = (err as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) =>
          typeof item === 'object' && item && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : String(item)
        )
        .join(', ');
    }
  }

  if ('message' in err) {
    return String((err as { message: unknown }).message);
  }

  return 'Something went wrong';
}

function mapApiRoleName(roleName: string): UserRole {
  const normalized = roleName.trim().toLowerCase().replace(/[\s_-]+/g, '');
  const aliasMap: Record<string, UserRole> = {
    admin: 'admin',
    hospitaladmin: 'admin',
    doctor: 'doctor',
    nurse: 'nurse',
    reception: 'reception',
    receptionist: 'reception',
    accountant: 'accountant',
    pharmacy: 'pharmacy',
    pharmacist: 'pharmacy',
    lab: 'lab',
    laboratory: 'lab',
    labtechnician: 'lab',
  };

  if (aliasMap[normalized]) return aliasMap[normalized];

  const roleEntry = Object.entries(ROLE_LABELS).find(
    ([, label]) => label.toLowerCase().replace(/\s+/g, '') === normalized
  );
  return (roleEntry?.[0] ?? 'admin') as UserRole;
}

export function RegisterPage() {
  const { currentUser } = useApp();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('Male');
  const [dob, setDob] = useState('');
  const [password, setPassword] = useState('');
  const [roleName, setRoleName] = useState('Patient');
  const [showPassword, setShowPassword] = useState(false);

  const [rolesList, setRolesList] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadRoles = async () => {
      try {
        const response = await getRolesApi();
        if (response && response.success && Array.isArray(response.data)) {
          // Normalizing the roles list to always hold pure string names
          const processedRoles = response.data.map((item: any) =>
            typeof item === 'object' && item !== null ? (item.name || item.role_name || String(item)) : String(item)
          );

          setRolesList(processedRoles);
          if (processedRoles.length > 0) {
            if (processedRoles.includes('Patient')) {
              setRoleName('Patient');
            } else {
              setRoleName(processedRoles[0]);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load roles', err);
        // Fallback roles
        setRolesList(['Patient', 'Doctor', 'Nurse', 'Reception', 'Accountant', 'Pharmacy', 'Lab']);
      }
    };
    loadRoles();
  }, []);

  if (currentUser) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }

  const clearMessages = () => {
    setError('');
    setSuccessMessage('');
  };

  const handleRegister = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    clearMessages();

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      setLoading(false);
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email.');
      setLoading(false);
      return;
    }
    if (!phone.trim()) {
      setError('Please enter your phone number.');
      setLoading(false);
      return;
    }
    if (!dob) {
      setError('Please select your date of birth.');
      setLoading(false);
      return;
    }
    if (!password.trim()) {
      setError('Please enter a password.');
      setLoading(false);
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      setLoading(false);
      return;
    }

    try {
      const payload = {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        gender: gender,
        date_of_birth: dob,
        password: password,
        role_name: roleName,
      };

      const response = await registerApi(payload);
      if (response && (response.success || response.id || response.email)) {
        setSuccessMessage(response.message || 'Registration successful! Directing you to Sign In.');
        setTimeout(() => {
          navigate('/login', { state: { email: email.trim() } });
        }, 1500);
      } else {
        setError(response?.message || 'Registration failed');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveLayout className="min-h-screen flex flex-col lg:flex-row bg-white" fullWidth padding="none" noOverflow>
      <LoginVisualPanel />

      <section className="flex-1 relative flex items-center justify-center px-6 py-10 lg:px-14 min-h-screen">
        <div
          className="absolute bottom-0 right-0 w-64 h-64 rounded-full bg-purple-100/70 translate-x-1/3 translate-y-1/3 pointer-events-none"
          aria-hidden
        />

        <div className="relative z-10 w-full max-w-2xl">
          <div className="lg:hidden mb-8 flex justify-center">
            <LoginBrandHeader />
          </div>

          <div className="hidden lg:block mb-8">
            <LoginBrandHeader />
          </div>

          <PageHeader title="Create Account" />
          <p className="mt-2 text-sm text-neutral-500 leading-relaxed">
            Join <strong className="text-neutral-700 font-semibold">NexaCare AI 360</strong>. Please fill out the form to register your account.
          </p>

          <form onSubmit={handleRegister} className="mt-6 space-y-5">
            {/* Visual Role Selector Grid */}
            <div>
              <label className="text-sm font-medium text-neutral-700 mb-2 block">
                Select Your Role
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(rolesList.length > 0 ? rolesList : ['Patient', 'Doctor', 'Nurse', 'Reception', 'Accountant', 'Pharmacy', 'Lab']).map((rName) => {
                  const details = ROLE_DETAILS[rName] || {
                    desc: `Register as ${rName}`,
                    icon: <Shield className="h-5 w-5" />,
                  };
                  const isSelected = roleName === rName;
                  return (
                    <button
                      key={rName}
                      type="button"
                      onClick={() => setRoleName(rName)}
                      className={`flex flex-col items-center justify-center p-3.5 rounded-xl border text-center transition-all cursor-pointer ${isSelected
                        ? 'border-[#5B2D6E] bg-purple-50/50 text-[#5B2D6E] shadow-sm shadow-purple-100 ring-1 ring-[#5B2D6E]'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50/50'
                        }`}
                    >
                      <div className={`p-2 rounded-lg mb-2 transition-colors ${isSelected ? 'bg-purple-100/50 text-[#5B2D6E]' : 'bg-neutral-50 text-neutral-400'}`}>
                        {details.icon}
                      </div>
                      <span className="text-sm font-semibold">{rName}</span>
                      <span className="text-[10px] text-neutral-400 mt-1 line-clamp-1 max-w-[130px] hidden sm:block">
                        {details.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Full Name */}
              <div>
                <label htmlFor="fullname" className="text-sm font-medium text-neutral-700 mb-1.5 block">
                  Full Name
                </label>
                <div className="relative">
                  <input
                    id="fullname"
                    type="text"
                    className={inputClass}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    required
                  />
                  <User className="absolute right-3 top-3 h-5 w-5 text-neutral-400 pointer-events-none" />
                </div>
              </div>

              {/* Email */}
              <div>
                <label htmlFor="email" className="text-sm font-medium text-neutral-700 mb-1.5 block">
                  Email
                </label>
                <div className="relative">
                  <input
                    id="email"
                    type="email"
                    className={inputClass}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@example.com"
                    required
                  />
                  <Mail className="absolute right-3 top-3 h-5 w-5 text-neutral-400 pointer-events-none" />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="phone" className="text-sm font-medium text-neutral-700 mb-1.5 block">
                  Phone Number
                </label>
                <div className="relative">
                  <input
                    id="phone"
                    type="tel"
                    className={inputClass}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 8856021156"
                    required
                  />
                  <Phone className="absolute right-3 top-3 h-5 w-5 text-neutral-400 pointer-events-none" />
                </div>
              </div>

              {/* Date of Birth */}
              <div>
                <label htmlFor="dob" className="text-sm font-medium text-neutral-700 mb-1.5 block">
                  Date of Birth
                </label>
                <div className="relative">
                  <input
                    id="dob"
                    type="date"
                    className={inputClass}
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    required
                  />
                  <Calendar className="absolute right-3 top-3 h-5 w-5 text-neutral-400 pointer-events-none" />
                </div>
              </div>

              {/* Gender */}
              <div>
                <label htmlFor="gender" className="text-sm font-medium text-neutral-700 mb-1.5 block">
                  Gender
                </label>
                <div className="relative">
                  <select
                    id="gender"
                    className={`${inputClass} appearance-none pr-10`}
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    required
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-3 h-5 w-5 text-neutral-400 pointer-events-none" />
                </div>
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="text-sm font-medium text-neutral-700 mb-1.5 block">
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
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-neutral-400 hover:text-[#5B2D6E]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
            </div>

            {successMessage && (
              <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                {successMessage}
              </p>
            )}

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#5B2D6E] text-white text-sm font-semibold hover:bg-[#4A2458] active:opacity-90 transition-all disabled:opacity-60 disabled:bg-neutral-400 cursor-pointer"
            >
              {loading ? 'Registering…' : 'Register Account'}
            </button>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full text-sm text-[#5B2D6E] hover:text-[#4A2458] font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft size={16} /> Back to Sign In
            </button>
          </form>

          <p className="text-center text-xs text-neutral-400 mt-8">© NexaCare AI 360</p>
        </div>
      </section>
    </ResponsiveLayout>
  );
}