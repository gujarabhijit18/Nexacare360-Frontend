import { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate, useLocation } from 'react-router-dom';
import { Mail, Eye, EyeOff, User, Phone, Calendar, Shield, ChevronDown, ArrowLeft, Lock, Smartphone, CheckCircle2, ArrowRight, Activity, AlertCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { demoUsers } from '../data/users';
import { ROLE_LABELS } from '@/data/roles';
import type { UserRole } from '@/data/roles';
import { LoginVisualPanel } from '@/components/login/LoginVisualPanel';
import { LoginBrandHeader } from '@/components/login/LoginBrandHeader';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  loginApi,
  sendOtpApi,
  activateAccountApi,
  getMeApi,
  forgotPasswordApi,
  resetPasswordApi,
  getRolesApi,
  registerApi,
  getApiErrorMessage,
} from '../api/api';
import { DEMO_AUTH_ENABLED } from '@/config/demoAuth';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import {
  applyUnlockedTokens,
  markOfflineVerifiedMode,
  saveVerifiedOfflineSession,
  unlockVerifiedOfflineSession,
  unlockVerifiedOfflineSessionByIdentifier,
  getRememberedOfflineEmail,
  getRememberedOfflinePhone,
  listSavedOfflineLoginHints,
  type SavedOfflineLoginHint,
  type UnlockedOfflineSession,
} from '@/offline/offlineAuth';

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


const LOGIN = {
  primary: '#5B2D6E',
  primaryHover: '#4A2458',
  focusRing: 'focus:ring-[#5B2D6E]/25 focus:border-[#5B2D6E] dark:focus:ring-purple-500/25 dark:focus:border-purple-400',
};

const inputClass = `w-full h-11 pl-4 pr-11 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none ${LOGIN.focusRing}`;

type AuthView = 'signin' | 'forgot' | 'register';

function getLoginErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return getApiErrorMessage(err);
}

function buildLoginPayload(
  email: string,
  password: string,
  otp: string,
  useOtpMode: boolean
) {
  const trimmedEmail = email.trim();
  const trimmedOtp = otp.trim();

  if (useOtpMode) {
    return {
      email: trimmedEmail,
      password,
      otp: trimmedOtp,
    };
  }

  const payload: { email: string; password: string; otp?: string } = {
    email: trimmedEmail,
    password,
  };

  if (trimmedOtp) payload.otp = trimmedOtp;

  return payload;
}

function isNotActivatedError(err: unknown): boolean {
  const message = getLoginErrorMessage(err).toLowerCase();
  return message.includes('not activated') || message.includes('verify otp');
}

export function mapOrgRoleToUserRole(roleName: string): UserRole | null {
  if (!roleName) return null;
  const normalized = roleName.trim().toLowerCase().replace(/[\s_-]+/g, '');

  if (normalized === 'patient' || normalized === 'patients') {
    return null;
  }

  const aliasMap: Record<string, UserRole> = {
    admin: 'admin',
    hospitaladmin: 'admin',
    administrator: 'admin',
    doctor: 'doctor',
    physician: 'doctor',
    nurse: 'nurse',
    reception: 'reception',
    receptionist: 'reception',
    frontdesk: 'reception',
    accountant: 'accountant',
    accounting: 'accountant',
    billing: 'accountant',
    pharmacy: 'pharmacy',
    pharmacist: 'pharmacy',
    lab: 'lab',
    laboratory: 'lab',
    labtechnician: 'lab',
    pathology: 'lab',
    pathologist: 'lab',
    housekeeping: 'housekeeping',
    cleaning: 'housekeeping',
    radiology: 'radiology',
    radiologist: 'radiology',
  };

  if (aliasMap[normalized]) return aliasMap[normalized];

  const roleEntry = Object.entries(ROLE_LABELS).find(
    ([, label]) => label.toLowerCase().replace(/\s+/g, '') === normalized
  );
  if (roleEntry) return roleEntry[0] as UserRole;

  return null;
}

export function getOrgDashboardRoute(role: UserRole): string {
  if (role === 'housekeeping') return '/housekeeping/housekeeping';
  if (role === 'radiology') return '/radiology/radiology-orders';
  return `/${role}/dashboard`;
}


export function LoginPage() {
  const { login, loginWithApiUser, currentUser, theme, toggleTheme } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { isOffline } = useNetworkStatus();

  const [authView, setAuthView] = useState<AuthView>('signin');
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMethod, setLoginMethod] = useState<'email-password' | 'email-otp' | 'phone-otp'>('email-password');
  const [otpSent, setOtpSent] = useState(false);

  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const otpInputsRef = useRef<HTMLInputElement[]>([]);
  const [otpArray, setOtpArray] = useState<string[]>(Array(6).fill(''));
  const [offlineHints, setOfflineHints] = useState<SavedOfflineLoginHint[]>([]);

  // Registration Form States
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regDob, setRegDob] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRoleName, setRegRoleName] = useState('Patient');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [rolesList, setRolesList] = useState<string[]>([]);

  useEffect(() => {
    const saved = getRememberedOfflineEmail() || localStorage.getItem('nexacare_remember_email');
    const savedPhone = getRememberedOfflinePhone();
    if (location.state && (location.state as { email?: string }).email) {
      const regEmail = (location.state as { email: string }).email;
      setEmail(regEmail);
      setSuccessMessage('Registration successful! Please sign in using your credentials.');
    } else if (saved) {
      setEmail(saved);
    }
    if (savedPhone) setPhone(savedPhone);
  }, [location.state]);

  useEffect(() => {
    let cancelled = false;
    void listSavedOfflineLoginHints().then((hints) => {
      if (!cancelled) setOfflineHints(hints.filter((hint) => !hint.expired));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (otpSent) {
      setOtpArray(Array(6).fill(''));
      setOtp('');
      setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 50);
    }
  }, [otpSent]);

  useEffect(() => {
    const loadRoles = async () => {
      try {
        const response = await getRolesApi();
        if (response && response.success && Array.isArray(response.data)) {
          setRolesList(response.data);
          if (response.data.length > 0) {
            if (response.data.includes('Patient')) {
              setRegRoleName('Patient');
            } else {
              setRegRoleName(response.data[0]);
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

  const handleRegister = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    clearMessages();

    if (!regFullName.trim()) {
      setError('Please enter your full name.');
      setLoading(false);
      return;
    }
    if (!regEmail.trim()) {
      setError('Please enter your email.');
      setLoading(false);
      return;
    }
    if (!regPhone.trim()) {
      setError('Please enter your phone number.');
      setLoading(false);
      return;
    }
    if (!regDob) {
      setError('Please select your date of birth.');
      setLoading(false);
      return;
    }
    if (!regPassword.trim()) {
      setError('Please enter a password.');
      setLoading(false);
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      setLoading(false);
      return;
    }

    try {
      const payload = {
        full_name: regFullName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        gender: regGender,
        date_of_birth: regDob,
        password: regPassword,
        role_name: regRoleName,
      };

      const response = await registerApi(payload);
      if (response && (response.success || response.id || response.email)) {
        setSuccessMessage(response.message || 'Registration successful! You can sign in now.');
        // Set email in login page for easy login
        setEmail(regEmail.trim());
        setAuthView('signin');
        // Clear reg form
        setRegFullName('');
        setRegEmail('');
        setRegPhone('');
        setRegDob('');
        setRegPassword('');
      } else {
        setError(response?.message || 'Registration failed');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (currentUser) {
    if (currentUser.role === ('patient' as any)) {
      return <Navigate to="/patient/dashboard" replace />;
    }
    const dashboardRoute = getOrgDashboardRoute(currentUser.role);
    return <Navigate to={dashboardRoute} replace />;
  }

  const clearMessages = () => {
    setError('');
    setSuccessMessage('');
  };

  const openForgotPassword = () => {
    setAuthView('forgot');
    setForgotStep(1);
    setOtpSent(false);
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const backToSignIn = () => {
    setAuthView('signin');
    setForgotStep(1);
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const sendLoginOtpEmail = async () => {
    const response = (await sendOtpApi({ email: email.trim() })) as {
      success?: boolean;
      message?: string;
      data?: { message?: string };
    };
    if (response?.success) {
      return true;
    }
    setError(response?.message || 'Failed to send OTP');
    return false;
  };

  const sendLoginOtpPhone = async () => {
    const digitsOnly = phone.trim().replace(/\D/g, '');
    if (!digitsOnly || digitsOnly.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return false;
    }
    const response = (await sendOtpApi({ phone: digitsOnly })) as {
      success?: boolean;
      message?: string;
      data?: { message?: string };
    };
    if (response?.success) {
      return true;
    }
    setError(response?.message || 'Failed to send OTP');
    return false;
  };

  const handleResendOtp = async () => {
    clearMessages();
    setLoading(true);
    try {
      if (loginMethod === 'email-otp') {
        const sent = await sendLoginOtpEmail();
        if (sent) setSuccessMessage('OTP resent to your email.');
      } else if (loginMethod === 'phone-otp') {
        const sent = await sendLoginOtpPhone();
        if (sent) setSuccessMessage('OTP resent to your mobile number.');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email.');
      return;
    }
    try {
      setLoading(true);
      clearMessages();
      const response = (await forgotPasswordApi({ email: email.trim() })) as {
        success?: boolean;
        message?: string;
        data?: { message?: string };
      };
      if (response?.success) {
        setForgotStep(2);
        setSuccessMessage(
          response?.message ||
          response?.data?.message ||
          'If the email exists, an OTP has been sent'
        );
      } else {
        setError(response?.message || 'Failed to send reset OTP');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotResendOtp = async () => {
    await handleForgotSendOtp();
  };

  const handleResetPassword = async (e?: React.FormEvent) => {
    e?.preventDefault();
    clearMessages();

    if (!email.trim()) {
      setError('Please enter your email.');
      return;
    }
    if (!forgotOtp.trim()) {
      setError('Please enter the OTP.');
      return;
    }
    if (!newPassword.trim()) {
      setError('Please enter a new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      const response = (await resetPasswordApi({
        email: email.trim(),
        otp: forgotOtp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      })) as {
        success?: boolean;
        message?: string;
        data?: { message?: string };
      };
      if (response?.success) {
        setPassword(newPassword);
        setOtp('');
        setForgotOtp('');
        setNewPassword('');
        setConfirmPassword('');
        setAuthView('signin');
        setForgotStep(1);
        setSuccessMessage(
          response?.message ||
          response?.data?.message ||
          'Password reset successful. You can sign in now.'
        );
      } else {
        setError(response?.message || 'Password reset failed');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const performLogin = async (otpOverride?: string) => {
    const payload: Record<string, string> = {
      login_type: 'ORGANIZATION',
    };
    if (loginMethod === 'email-password') {
      payload.email = email.trim();
      payload.password = password;
    } else if (loginMethod === 'email-otp') {
      payload.email = email.trim();
      payload.otp = (otpOverride ?? otp).trim();
    } else if (loginMethod === 'phone-otp') {
      payload.phone = phone.trim().replace(/\D/g, '');
      payload.otp = (otpOverride ?? otp).trim();
    }
    return await loginApi(payload);
  };

  const activateAccount = async () => {
    if (!otp.trim()) {
      setError('Please enter the OTP to activate your account.');
      return false;
    }
    const payload: any = {
      otp: otp.trim(),
    };
    if (loginMethod === 'phone-otp') {
      payload.phone = phone.trim().replace(/\D/g, '');
    } else {
      payload.email = email.trim();
    }
    const response = (await activateAccountApi(payload)) as { success?: boolean; message?: string };
    if (response?.success) {
      return true;
    }
    setError(response?.message || 'Activation failed');
    return false;
  };

  const handleOtpBoxChange = (val: string, index: number) => {
    const cleanVal = val.replace(/\D/g, '');
    if (!cleanVal) return;

    const newOtp = [...otpArray];
    const char = cleanVal.slice(-1);
    newOtp[index] = char;
    setOtpArray(newOtp);

    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);

    if (index < 5 && char) {
      otpInputsRef.current[index + 1]?.focus();
    }

    if (combinedOtp.length === 6) {
      triggerAutoLogin(combinedOtp);
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      const newOtp = [...otpArray];
      if (newOtp[index]) {
        newOtp[index] = '';
        setOtpArray(newOtp);
        setOtp(newOtp.join(''));
      } else if (index > 0) {
        newOtp[index - 1] = '';
        setOtpArray(newOtp);
        setOtp(newOtp.join(''));
        otpInputsRef.current[index - 1]?.focus();
      }
      e.preventDefault();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasteData.length === 0) return;

    const newOtp = [...otpArray];
    for (let i = 0; i < 6; i++) {
      if (pasteData[i]) {
        newOtp[i] = pasteData[i];
      }
    }
    setOtpArray(newOtp);
    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);

    const nextFocusIndex = Math.min(pasteData.length, 5);
    otpInputsRef.current[nextFocusIndex]?.focus();

    if (combinedOtp.length === 6) {
      triggerAutoLogin(combinedOtp);
    }
  };

  const processLoginSuccess = async (response: any, currentEmail: string, currentPhone: string) => {
    if (!response || !response.success) {
      setError(response?.message || 'Login failed.');
      return false;
    }

    const accessToken = response?.data?.access_token || response?.access_token;
    const refreshToken = response?.data?.refresh_token || response?.refresh_token;

    if (!accessToken) {
      setError('Access token was not provided by the server.');
      return false;
    }

    // Check account status if user object is returned
    if (response?.data?.user?.is_active === false) {
      setError('Your account is currently inactive. Please contact the administrator.');
      return false;
    }

    // Resolve authenticated role prioritizing canonical fields
    let rawRole: string | null = null;
    const roleCandidates = [
      response?.data?.role,
      response?.data?.user?.role_name,
      response?.data?.user?.role,
      response?.role,
      response?.user?.role_name,
      response?.user?.role,
    ];

    for (const cand of roleCandidates) {
      if (typeof cand === 'string' && cand.trim()) {
        rawRole = cand.trim();
        break;
      }
    }

    let profileData = response?.data?.user;

    // Fetch user profile if needed
    if (!profileData || !rawRole) {
      try {
        const meRes = await getMeApi(accessToken);
        const meData = (meRes?.data || meRes) as any;
        if (meData) {
          profileData = profileData ? { ...profileData, ...meData } : meData;
          if (!rawRole) {
            rawRole = meData.role_name || meData.role || null;
          }
        }
      } catch (err) {
        console.warn('Failed to retrieve profile via getMeApi:', err);
      }
    }

    // Decode token fallback if role is still unresolved
    if (!rawRole) {
      try {
        const base64Url = accessToken.split('.')[1];
        if (base64Url) {
          const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
          const jsonPayload = decodeURIComponent(
            window
              .atob(base64)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
          const decoded = JSON.parse(jsonPayload);
          rawRole = decoded?.role || decoded?.role_name || null;
        }
      } catch (jwtErr) {
        console.error('Error decoding JWT token:', jwtErr);
      }
    }

    // Local staff directory lookup fallback
    if (!rawRole) {
      const normEmail = currentEmail.toLowerCase();
      const normPhone = currentPhone.replace(/\D/g, '');
      try {
        const localStaffRaw = localStorage.getItem('nexacare_local_doctors_staff');
        if (localStaffRaw) {
          const staffList = JSON.parse(localStaffRaw);
          const matchingStaff = staffList.find(
            (s: any) =>
              (s.email && s.email.toLowerCase() === normEmail) ||
              (s.phone && s.phone.replace(/\D/g, '') === normPhone)
          );
          if (matchingStaff?.role) {
            rawRole = matchingStaff.role;
          }
        }
      } catch (e) {
        console.warn('Error reading local staff directory:', e);
      }
    }

    if (!rawRole) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      setError('Unable to determine user role from authentication response. Access denied.');
      return false;
    }

    const normalizedRole = rawRole.trim().toLowerCase().replace(/[\s_-]+/g, '');

    // Requirement 8: If backend returns a patient role for organization login request, do not grant access
    if (normalizedRole === 'patient' || normalizedRole === 'patients') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      setError('Access denied. Patient accounts cannot access the organization portal. Please use the Patient Login page.');
      return false;
    }

    // Requirement 9: Map to supported organization role or reject safely
    const mappedOrgRole = mapOrgRoleToUserRole(rawRole);
    if (!mappedOrgRole) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      setError(`Access denied. The role '${rawRole}' is unsupported or does not have access to an organization dashboard.`);
      return false;
    }

    // Valid Organization Role -> Persist tokens
    localStorage.setItem('access_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
    }

    setSuccessMessage(response?.message || 'Login successful');

    const userId = profileData?.id ? String(profileData.id) : 'api-user';
    const userEmail = profileData?.email || currentEmail || `${currentPhone}@nexacare.ai`;
    const userFullName = profileData?.full_name || (currentEmail ? currentEmail.split('@')[0] : `Staff ${currentPhone}`);

    const appProfile = {
      id: userId,
      email: userEmail,
      full_name: userFullName,
      role_name: rawRole,
      profile_image: profileData?.profile_image || null,
      user_code: profileData?.user_code,
      nurse_id: profileData?.nurse_id,
    };

    const sessionOk = loginWithApiUser(appProfile);
    if (sessionOk) {
      markOfflineVerifiedMode(false);
      const profilePhone = profileData?.phone || currentPhone;
      await saveVerifiedOfflineSession({
        profile: {
          ...appProfile,
          hospital_id: profileData?.hospital_id,
          phone: profilePhone,
        },
        accessToken,
        refreshToken,
        password: loginMethod === 'email-password' ? password : undefined,
        hospitalId: profileData?.hospital_id,
        phone: profilePhone,
        loginMethod,
      });
      if (rememberMe && currentEmail) {
        localStorage.setItem('nexacare_remember_email', currentEmail);
      } else if (!rememberMe) {
        localStorage.removeItem('nexacare_remember_email');
      }

      const dashboardRoute = getOrgDashboardRoute(mappedOrgRole);
      navigate(dashboardRoute);
      return true;
    } else {
      setError('Failed to establish session.');
      return false;
    }
  };

  const triggerAutoLogin = async (targetOtp: string) => {
    if (loading) return;
    setLoading(true);
    clearMessages();

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    try {
      let response;
      try {
        const payload: Record<string, string> = {
          login_type: 'ORGANIZATION',
        };
        if (loginMethod === 'email-otp') {
          payload.email = trimmedEmail;
          payload.otp = targetOtp.trim();
        } else if (loginMethod === 'phone-otp') {
          payload.phone = trimmedPhone.replace(/\D/g, '');
          payload.otp = targetOtp.trim();
        }
        response = await loginApi(payload);
      } catch (loginErr) {
        if (isNotActivatedError(loginErr)) {
          const payload: any = {
            otp: targetOtp.trim(),
          };
          if (loginMethod === 'phone-otp') {
            payload.phone = trimmedPhone.replace(/\D/g, '');
          } else {
            payload.email = trimmedEmail;
          }
          const actResponse = (await activateAccountApi(payload)) as { success?: boolean; message?: string };
          if (actResponse?.success) {
            const retryPayload: Record<string, string> = {
              login_type: 'ORGANIZATION',
            };
            if (loginMethod === 'email-otp') {
              retryPayload.email = trimmedEmail;
              retryPayload.otp = targetOtp.trim();
            } else if (loginMethod === 'phone-otp') {
              retryPayload.phone = trimmedPhone.replace(/\D/g, '');
              retryPayload.otp = targetOtp.trim();
            }
            response = await loginApi(retryPayload);
          } else {
            setError(actResponse?.message || 'Activation failed');
            setLoading(false);
            return;
          }
        } else {
          throw loginErr;
        }
      }

      await processLoginSuccess(response, trimmedEmail, trimmedPhone);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading) return;
    setLoading(true);
    clearMessages();

    const trimmedEmail = email.trim() || getRememberedOfflineEmail();
    const trimmedPhone = phone.trim() || getRememberedOfflinePhone();

    const applyUnlockedSession = (session: UnlockedOfflineSession) => {
      applyUnlockedTokens(session);
      const profile = session.profile;
      const mapped = mapOrgRoleToUserRole(profile.role_name);
      if (!mapped) {
        setError('Unable to restore the verified role for this offline session.');
        return false;
      }
      const sessionOk = loginWithApiUser(profile);
      if (!sessionOk) return false;
      setSuccessMessage('Offline Mode – Using your last verified session.');
      navigate(getOrgDashboardRoute(mapped));
      return true;
    };

    const tryVerifiedOfflineUnlock = async (): Promise<boolean> => {
      let unlocked;
      if (loginMethod === 'email-password') {
        unlocked = await unlockVerifiedOfflineSession(trimmedEmail, password);
      } else if (loginMethod === 'email-otp') {
        unlocked = await unlockVerifiedOfflineSessionByIdentifier({ email: trimmedEmail });
      } else {
        unlocked = await unlockVerifiedOfflineSessionByIdentifier({ phone: trimmedPhone });
      }
      if (!unlocked.ok) {
        if (unlocked.reason === 'expired') {
          setError('Your offline session has expired. Connect to the network and sign in again.');
        } else if (unlocked.reason === 'invalid_password') {
          setError('Incorrect email or password for your last verified session.');
        } else if (unlocked.reason === 'unavailable') {
          setError('A saved session exists but cannot be opened on this device. Connect to the network and sign in once.');
        } else if (unlocked.reason === 'missing') {
          const hint = offlineHints[0];
          if (hint?.email || hint?.phone) {
            setError(
              `No saved session for this ${loginMethod === 'phone-otp' ? 'number' : 'email'}. This device has ${hint.email || hint.phone}.`
            );
          } else {
            setError('You are offline and no verified session is available for this account. Connect once to save it on this device.');
          }
        }
        return false;
      }
      return applyUnlockedSession(unlocked.session);
    };

    const tryDemoLogin = (): boolean => {
      if (!DEMO_AUTH_ENABLED || loginMethod !== 'email-password') return false;
      const demoSuccess = login(trimmedEmail, password);
      if (!demoSuccess) return false;
      setSuccessMessage('Logged in successfully (Demo Mode)');
      const matchingUser = demoUsers.find(u => u.email.toLowerCase() === trimmedEmail.toLowerCase());
      if (matchingUser) {
        navigate(getOrgDashboardRoute(matchingUser.role));
      } else {
        navigate('/admin/dashboard');
      }
      return true;
    };

    if (loginMethod === 'email-password') {
      if (!trimmedEmail) {
        setError('Please enter your email.');
        setLoading(false);
        return;
      }
      if (!password.trim()) {
        setError('Please enter your password.');
        setLoading(false);
        return;
      }
    } else if (loginMethod === 'email-otp') {
      if (!trimmedEmail) {
        setError('Please enter your email.');
        setLoading(false);
        return;
      }
    } else if (loginMethod === 'phone-otp') {
      const digitsOnly = trimmedPhone.replace(/\D/g, '');
      if (!digitsOnly) {
        setError('Please enter your mobile number.');
        setLoading(false);
        return;
      }
      if (digitsOnly.length !== 10) {
        setError('Please enter a valid 10-digit mobile number.');
        setLoading(false);
        return;
      }
    }

    if (isBrowserOffline()) {
      try {
        const unlocked = await tryVerifiedOfflineUnlock();
        if (unlocked) {
          setLoading(false);
          return;
        }
        if (tryDemoLogin()) {
          setLoading(false);
          return;
        }
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (loginMethod === 'email-otp' && !otpSent) {
      try {
        const sent = await sendLoginOtpEmail();
        if (sent) {
          setOtpSent(true);
          setSuccessMessage('OTP sent to your email.');
        }
      } catch (err) {
        if (isNetworkFailureError(err)) {
          const unlocked = await tryVerifiedOfflineUnlock();
          if (unlocked) {
            setLoading(false);
            return;
          }
        }
        setError(getLoginErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (loginMethod === 'email-otp' && !otp.trim()) {
      setError('Please enter the OTP.');
      setLoading(false);
      return;
    }

    if (loginMethod === 'phone-otp' && !otpSent) {
      try {
        const sent = await sendLoginOtpPhone();
        if (sent) {
          setOtpSent(true);
          setSuccessMessage('OTP sent to your mobile number.');
        }
      } catch (err) {
        if (isNetworkFailureError(err)) {
          const unlocked = await tryVerifiedOfflineUnlock();
          if (unlocked) {
            setLoading(false);
            return;
          }
        }
        setError(getLoginErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (loginMethod === 'phone-otp' && !otp.trim()) {
      setError('Please enter the 6-digit OTP.');
      setLoading(false);
      return;
    }
    if (loginMethod === 'phone-otp' && otp.trim().replace(/\D/g, '').length !== 6) {
      setError('Please enter a valid 6-digit OTP.');
      setLoading(false);
      return;
    }

    try {
      let response;
      try {
        response = await performLogin();
      } catch (loginErr) {
        if (isNetworkFailureError(loginErr) || isBrowserOffline()) {
          const unlocked = await tryVerifiedOfflineUnlock();
          if (unlocked) {
            setLoading(false);
            return;
          }
        }
        if (tryDemoLogin()) {
          setLoading(false);
          return;
        }

        if (isNotActivatedError(loginErr)) {
          if (!otpSent && !otp.trim()) {
            setError(
              'Account not activated. Please use OTP verification.'
            );
            setOtpSent(true);
            if (loginMethod === 'email-password') {
              setLoginMethod('email-otp');
            }
            try {
              if (loginMethod === 'email-password' || loginMethod === 'email-otp') {
                await sendLoginOtpEmail();
              } else {
                await sendLoginOtpPhone();
              }
            } catch (otpErr) {
              setError(getLoginErrorMessage(otpErr));
            } finally {
              setLoading(false);
            }
            return;
          }
          const activated = await activateAccount();
          if (!activated) {
            setLoading(false);
            return;
          }
          response = await performLogin();
        } else {
          throw loginErr;
        }
      }

      await processLoginSuccess(response, trimmedEmail, trimmedPhone);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveLayout className="min-h-screen flex flex-col xl:flex-row bg-neutral-50/70 dark:bg-[#030712] relative overflow-hidden text-neutral-900 dark:text-white transition-colors" fullWidth padding="none">
      {/* Decorative soft purple glow shapes & dot matrix matching tablet background design */}
      <div className="absolute top-10 -left-16 w-80 h-80 rounded-full bg-purple-200/40 dark:bg-purple-900/20 blur-3xl pointer-events-none" aria-hidden />
      <div className="absolute bottom-0 -right-16 w-96 h-96 rounded-full bg-purple-300/30 dark:bg-purple-950/25 blur-3xl pointer-events-none" aria-hidden />
      <div className="absolute top-1/3 left-10 w-24 h-24 rounded-full bg-purple-100/50 dark:bg-purple-900/15 blur-xl pointer-events-none" aria-hidden />

      {/* Top right Theme Toggle for direct dark/light mode switching */}
      <div className="absolute top-4 right-4 z-50">
        <ThemeToggle isDark={theme === 'dark'} onToggle={toggleTheme} />
      </div>

      {/* Decorative dots grid pattern top right */}
      <div className="absolute top-12 right-16 hidden sm:grid grid-cols-5 gap-2 opacity-15 dark:opacity-25 pointer-events-none" aria-hidden>
        {Array.from({ length: 25 }).map((_, i) => (
          <div key={i} className="w-1.5 h-1.5 rounded-full bg-[#5B2D6E] dark:bg-purple-400" />
        ))}
      </div>

      <LoginVisualPanel />

      <section className="flex-1 relative flex flex-col items-center justify-between px-4 py-8 sm:px-10 min-h-screen z-10">
        <div className="w-full max-w-lg my-auto flex flex-col items-center">

          {/* Centered Brand Header matching screenshot */}
          <div className="flex flex-col items-center text-center mb-6 px-2">
            <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-[#5B2D6E] dark:bg-purple-600 text-white flex items-center justify-center shadow-lg shadow-[#5B2D6E]/30 dark:shadow-purple-900/40 mb-3">
              <Activity className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-neutral-900 dark:text-white tracking-wide uppercase break-words text-center">
              NEXACARE <span className="text-[#5B2D6E] dark:text-purple-400">AI 360</span>
            </h2>
            <p className="text-[9px] sm:text-xs font-bold tracking-widest sm:tracking-[0.22em] text-neutral-400 dark:text-neutral-400 uppercase mt-1 break-words text-center">
              INTELLIGENT HEALTHCARE MANAGEMENT
            </p>
          </div>

          {/* Main Card Box matching screenshot */}
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-100 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-xl shadow-purple-950/5 dark:shadow-black/50 w-full transition-colors">
            {authView === 'signin' && (
              <>
                <PageHeader title="Sign In" />
                <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center font-medium leading-relaxed">
                  Welcome to <strong className="text-[#5B2D6E] dark:text-purple-400 font-bold">NexaCare AI 360</strong>.
                  <br />
                  Choose your preferred login method to access your dashboard.
                </p>

                {/* Login Method Tabs */}
                <div className="mt-6 flex flex-col sm:flex-row p-1 bg-neutral-100/90 dark:bg-slate-900/90 border border-neutral-200/60 dark:border-white/10 rounded-2xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('email-password');
                      clearMessages();
                      setOtpSent(false);
                      setOtp('');
                    }}
                    className={`flex-1 w-full sm:w-auto py-2.5 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      loginMethod === 'email-password'
                        ? 'bg-white dark:bg-slate-800 text-[#5B2D6E] dark:text-purple-300 shadow-sm border border-transparent dark:border-white/10'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Email & Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('email-otp');
                      clearMessages();
                      setOtpSent(false);
                      setOtp('');
                    }}
                    className={`flex-1 w-full sm:w-auto py-2.5 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      loginMethod === 'email-otp'
                        ? 'bg-white dark:bg-slate-800 text-[#5B2D6E] dark:text-purple-300 shadow-sm border border-transparent dark:border-white/10'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Email & OTP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('phone-otp');
                      clearMessages();
                      setOtpSent(false);
                      setOtp('');
                    }}
                    className={`flex-1 w-full sm:w-auto py-2.5 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      loginMethod === 'phone-otp'
                        ? 'bg-white dark:bg-slate-800 text-[#5B2D6E] dark:text-purple-300 shadow-sm border border-transparent dark:border-white/10'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Mobile & OTP</span>
                  </button>
                </div>

                {isOffline && (
                  <p className="mt-4 rounded-xl border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-50">
                    No internet. Sign in with a saved session
                    {offlineHints[0]?.email || offlineHints[0]?.phone
                      ? ` for ${offlineHints[0].email || offlineHints[0].phone}`
                      : ' for this account'}
                    . OTP cannot be sent offline.
                  </p>
                )}

                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  {loginMethod !== 'phone-otp' ? (
                    <div>
                      <label htmlFor="email" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        Email
                      </label>
                      <div className="relative">
                        <input
                          id="email"
                          type="email"
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 transition-all"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="hospitaladmin@example.com"
                          required={!isOffline}
                          autoComplete="email"
                        />
                        <Mail className="absolute right-3.5 top-3 h-5 w-5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="phone" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        Mobile Number
                      </label>
                      <div className="relative">
                        <input
                          id="phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 transition-all"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="Enter 10-digit mobile number"
                          required={!isOffline}
                          autoComplete="tel"
                        />
                        <Phone className="absolute right-3.5 top-3 h-5 w-5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {loginMethod === 'email-password' && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="password" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                          Password
                        </label>
                      </div>
                      <div className="relative">
                        <input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 transition-all"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-3 text-neutral-400 dark:text-neutral-500 hover:text-[#5B2D6E] dark:hover:text-purple-400 cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {loginMethod !== 'email-password' && otpSent && !isOffline && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                          OTP Code
                        </label>
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={loading}
                          className="text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Resend OTP
                        </button>
                      </div>

                      <div className="grid grid-cols-6 gap-1 sm:gap-2.5 mb-2 min-w-0">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <input
                            key={index}
                            ref={(el) => {
                              if (el) otpInputsRef.current[index] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            className={`w-full h-12 text-center rounded-xl border text-lg font-black text-neutral-900 dark:text-white outline-none transition-all ${
                              otpArray[index]
                                ? 'border-[#5B2D6E] dark:border-purple-400 bg-white dark:bg-slate-900 shadow-sm ring-2 ring-[#5B2D6E]/15 dark:ring-purple-500/20'
                                : 'border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 focus:border-[#5B2D6E] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20'
                            }`}
                            value={otpArray[index] || ''}
                            onChange={(e) => handleOtpBoxChange(e.target.value, index)}
                            onKeyDown={(e) => handleOtpKeyDown(e, index)}
                            onPaste={handleOtpPaste}
                            placeholder="-"
                            required
                            autoComplete="one-time-code"
                          />
                        ))}
                      </div>

                      <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                        Enter the 6-digit OTP sent to your <strong className="text-neutral-700 dark:text-neutral-300">{loginMethod === 'email-otp' ? 'email' : 'mobile number'}</strong>.
                      </p>
                    </div>
                  )}

                  {loginMethod === 'email-password' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                      <label className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300 cursor-pointer font-medium">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-neutral-300 dark:border-neutral-700 bg-white dark:bg-slate-900 text-[#5B2D6E] dark:text-purple-500 focus:ring-[#5B2D6E] dark:focus:ring-purple-500"
                        />
                        Keep me signed in
                      </label>
                      <button
                        type="button"
                        onClick={openForgotPassword}
                        className="text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold cursor-pointer"
                      >
                        Forget Password?
                      </button>
                    </div>
                  )}

                  {successMessage && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  {error && (
                    <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                      <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 sm:h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold shadow-md shadow-[#5B2D6E]/20 dark:shadow-purple-900/30 hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:bg-neutral-400 dark:disabled:bg-slate-700"
                  >
                    <span>
                      {loading
                        ? 'Loading...'
                        : isOffline
                          ? 'Continue offline'
                          : loginMethod === 'email-password'
                            ? 'Sign In'
                            : otpSent
                              ? 'Sign In'
                              : 'Send OTP'}
                    </span>
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>

                <p className="mt-6 text-center text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 font-medium">
                  Don&apos;t have an account?{' '}
                  <span className="text-[#5B2D6E] dark:text-purple-400 font-bold cursor-pointer hover:underline">
                    Contact Admin
                  </span>
                </p>
              </>
            )}

            {authView === 'forgot' && (
              <>
                <PageHeader title="Reset Password" />
                <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center font-medium leading-relaxed">
                  {forgotStep === 1
                    ? 'Enter your email and we will send you an OTP to reset your password.'
                    : 'Enter the OTP and your new password below.'}
                </p>

                {forgotStep === 1 ? (
                  <form onSubmit={handleForgotSendOtp} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="forgot-email" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        Email
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-email"
                          type="email"
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 transition-all"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          required
                          autoComplete="email"
                        />
                        <Mail className="absolute right-3.5 top-3 h-5 w-5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                      </div>
                    </div>

                    {successMessage && (
                      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{successMessage}</span>
                      </div>
                    )}

                    {error && (
                      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                        <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <span>{loading ? 'Sending OTP…' : 'Send OTP'}</span>
                      {!loading && <ArrowRight className="h-4 w-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={backToSignIn}
                      className="w-full text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold cursor-pointer text-center"
                    >
                      Back to Sign In
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="forgot-email-readonly" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        Email
                      </label>
                      <input
                        id="forgot-email-readonly"
                        type="email"
                        className="w-full h-11 pl-4 pr-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-100 dark:bg-slate-800 text-sm text-neutral-700 dark:text-neutral-300 outline-none"
                        value={email}
                        readOnly
                      />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="forgot-otp" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                          OTP
                        </label>
                        <button
                          type="button"
                          onClick={handleForgotResendOtp}
                          disabled={loading}
                          className="text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold disabled:opacity-60 cursor-pointer"
                        >
                          Resend OTP
                        </button>
                      </div>
                      <input
                        id="forgot-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        className="w-full h-11 pl-4 pr-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        required
                        autoComplete="one-time-code"
                      />
                    </div>

                    <div>
                      <label htmlFor="new-password" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3.5 top-3 text-neutral-400 dark:text-neutral-500 hover:text-[#5B2D6E] dark:hover:text-purple-400 cursor-pointer"
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        >
                          {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="confirm-password" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          id="confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3.5 top-3 text-neutral-400 dark:text-neutral-500 hover:text-[#5B2D6E] dark:hover:text-purple-400 cursor-pointer"
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                        >
                          {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    {successMessage && (
                      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{successMessage}</span>
                      </div>
                    )}

                    {error && (
                      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                        <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <span>{loading ? 'Resetting…' : 'Reset Password'}</span>
                      {!loading && <ArrowRight className="h-4 w-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        clearMessages();
                      }}
                      className="w-full text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer text-center"
                    >
                      Change email
                    </button>

                    <button
                      type="button"
                      onClick={backToSignIn}
                      className="w-full text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold cursor-pointer text-center"
                    >
                      Back to Sign In
                    </button>
                  </form>
                )}
              </>
            )}
          </div>

          {/* Page Footer matching screenshot */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] sm:text-xs font-semibold text-neutral-400 dark:text-neutral-500 mt-6 sm:mt-8 text-center px-4 w-full">
            <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#5B2D6E] dark:text-purple-400 shrink-0" />
            <span>© NexaCare AI 360 All rights reserved.</span>
          </div>
        </div>
      </section>
    </ResponsiveLayout>
  );
}
