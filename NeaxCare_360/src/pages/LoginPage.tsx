import { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, Eye, EyeOff, User, Phone, Calendar, Shield, ChevronDown, ArrowLeft, Lock, Smartphone, CheckCircle2, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { demoUsers } from '../data/users';
import { ROLE_LABELS } from '@/data/roles';
import type { UserRole } from '@/data/roles';
import { LoginVisualPanel } from '@/components/login/LoginVisualPanel';
import { LoginBrandHeader } from '@/components/login/LoginBrandHeader';
import { OtpDeliveryBanner, OtpVerificationPanel, type OtpDeliveryStatus } from '@/components/login/OtpVerificationPanel';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  loginApi,
  sendOtpApi,
  activateAccountApi,
  getMeApi,
  forgotPasswordApi,
  resetPasswordApi,
  setPinApi,
  forgotPinApi,
  resetPinApi,
  getRolesApi,
  registerApi,
  getApiErrorMessage,
} from '../api/api';
import { DEMO_AUTH_ENABLED } from '@/config/demoAuth';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';
import {
  applyUnlockedTokens,
  markOfflineVerifiedMode,
  saveVerifiedOfflineSession,
  unlockVerifiedOfflineSession,
} from '@/offline/offlineAuth';
import type { VerifiedAuthProfile } from '@/offline/offlineAuthTypes';
import {
  clearDevicePin,
  DEVICE_PIN_LENGTH,
  getDevicePinMeta,
  isDevicePinLocked,
  isValidPinFormat,
  isWeakPin,
  normalizePin,
  saveDevicePin,
  unlockWithDevicePin,
  type DevicePinMeta,
} from '@/offline/devicePin';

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_RESEND_SECONDS = 30;
const OTP_OPTIMISTIC_TRANSITION_MS = 180;

function isCancelledRequestError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; name?: string };
  return e.code === 'ERR_CANCELED' || e.name === 'AbortError' || e.name === 'CanceledError';
}

function isDefinitiveClientOtpError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: number }).status;
  return typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429;
}

const inputClass = `w-full h-11 pl-4 pr-11 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none ${LOGIN.focusRing}`;

type AuthView = 'signin' | 'forgot' | 'register' | 'set-pin' | 'forgot-pin';
type LoginMethod = 'email-password' | 'email-otp' | 'phone-otp' | 'pin';

type PendingOrgLogin = {
  appProfile: VerifiedAuthProfile;
  accessToken: string;
  refreshToken?: string;
  currentEmail: string;
  currentPhone: string;
  mappedOrgRole: UserRole;
  hospitalId?: string;
  password?: string;
  setupToken?: string;
};

function pickNonEmptyString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function extractSetupToken(response: any): string {
  return pickNonEmptyString(
    response?.data?.setup_token,
    response?.setup_token,
    response?.data?.pin_setup_token,
    response?.data?.user?.setup_token
  );
}

function isServerPinSetupRequired(response: any, setupToken: string): boolean {
  if (setupToken) return true;
  const data = response?.data;
  if (data?.requires_pin_setup === true || data?.must_set_pin === true || data?.pin_required === true) {
    return true;
  }
  if (data?.pin_set === false || data?.has_pin === false || data?.user?.pin_set === false) {
    return true;
  }
  return false;
}

function extractTokenPair(source: any): { accessToken: string; refreshToken: string } {
  return {
    accessToken: pickNonEmptyString(source?.data?.access_token, source?.access_token),
    refreshToken: pickNonEmptyString(source?.data?.refresh_token, source?.refresh_token),
  };
}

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

  const [authView, setAuthView] = useState<AuthView>('signin');
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('email-password');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDeliveryStatus, setOtpDeliveryStatus] = useState<OtpDeliveryStatus>('idle');
  const [otpDeliveryError, setOtpDeliveryError] = useState('');
  const [isPreparingOtp, setIsPreparingOtp] = useState(false);
  const [otpResendSeconds, setOtpResendSeconds] = useState(0);
  const [otpVerifyErrorShake, setOtpVerifyErrorShake] = useState(false);

  const [forgotDeliveryStatus, setForgotDeliveryStatus] = useState<OtpDeliveryStatus>('idle');
  const [forgotDeliveryError, setForgotDeliveryError] = useState('');
  const [isPreparingForgotOtp, setIsPreparingForgotOtp] = useState(false);
  const [forgotResendSeconds, setForgotResendSeconds] = useState(0);

  const [pinMeta, setPinMeta] = useState<DevicePinMeta | null>(null);
  const [pendingOrgLogin, setPendingOrgLogin] = useState<PendingOrgLogin | null>(null);
  const [pinArray, setPinArray] = useState<string[]>(Array(DEVICE_PIN_LENGTH).fill(''));
  const [confirmPinArray, setConfirmPinArray] = useState<string[]>(Array(DEVICE_PIN_LENGTH).fill(''));
  const [pinValue, setPinValue] = useState('');
  const [confirmPinValue, setConfirmPinValue] = useState('');
  const pinInputsRef = useRef<HTMLInputElement[]>([]);
  const confirmPinInputsRef = useRef<HTMLInputElement[]>([]);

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
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const otpAbortRef = useRef<AbortController | null>(null);
  const otpTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const otpRequestIdRef = useRef(0);
  const otpValueRef = useRef('');
  const otpSentRef = useRef(false);
  const lastSubmittedOtpRef = useRef('');
  const forgotAbortRef = useRef<AbortController | null>(null);
  const forgotTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forgotRequestIdRef = useRef(0);
  const [otpArray, setOtpArray] = useState<string[]>(Array(6).fill(''));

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
    const saved =
      localStorage.getItem('nexacare_remember_email') ||
      localStorage.getItem('nexacare_last_offline_email');
    if (location.state && (location.state as { email?: string }).email) {
      const regEmail = (location.state as { email: string }).email;
      setEmail(regEmail);
      setSuccessMessage('Registration successful! Please sign in using your credentials.');
    } else if (saved) {
      setEmail(saved);
    }
  }, [location.state]);

  useEffect(() => {
    otpValueRef.current = otp;
  }, [otp]);

  useEffect(() => {
    otpSentRef.current = otpSent;
    if (otpSent) {
      setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 60);
    }
  }, [otpSent]);

  useEffect(() => {
    if (otpResendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setOtpResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpResendSeconds]);

  useEffect(() => {
    if (forgotResendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setForgotResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [forgotResendSeconds]);

  useEffect(() => {
    return () => {
      if (otpTransitionTimerRef.current) clearTimeout(otpTransitionTimerRef.current);
      otpAbortRef.current?.abort();
      if (forgotTransitionTimerRef.current) clearTimeout(forgotTransitionTimerRef.current);
      forgotAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const meta = getDevicePinMeta('organization');
    if (meta) {
      setPinMeta(meta);
      setLoginMethod('pin');
      if (meta.email) setEmail(meta.email);
      if (meta.phone) setPhone(meta.phone);
    }
  }, []);

  useEffect(() => {
    if ((loginMethod === 'pin' && authView === 'signin') || authView === 'set-pin') {
      setTimeout(() => {
        pinInputsRef.current[0]?.focus();
      }, 50);
    }
  }, [loginMethod, authView]);

  useEffect(() => {
    const loadRoles = async () => {
      if (isBrowserOffline()) {
        setRolesList(['Patient', 'Doctor', 'Nurse', 'Reception', 'Accountant', 'Pharmacy', 'Lab']);
        return;
      }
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

  const cancelPendingOtpFlow = (options?: { resetSent?: boolean }) => {
    if (otpTransitionTimerRef.current) {
      clearTimeout(otpTransitionTimerRef.current);
      otpTransitionTimerRef.current = null;
    }
    otpAbortRef.current?.abort();
    otpAbortRef.current = null;
    otpRequestIdRef.current += 1;
    setIsPreparingOtp(false);
    setOtpDeliveryStatus('idle');
    setOtpDeliveryError('');
    setOtpVerifyErrorShake(false);
    lastSubmittedOtpRef.current = '';
    if (options?.resetSent !== false) {
      setOtpSent(false);
      setOtp('');
      otpValueRef.current = '';
      setOtpArray(Array(6).fill(''));
      setOtpResendSeconds(0);
    }
  };

  const cancelPendingForgotOtpFlow = () => {
    if (forgotTransitionTimerRef.current) {
      clearTimeout(forgotTransitionTimerRef.current);
      forgotTransitionTimerRef.current = null;
    }
    forgotAbortRef.current?.abort();
    forgotAbortRef.current = null;
    forgotRequestIdRef.current += 1;
    setIsPreparingForgotOtp(false);
    setForgotDeliveryStatus('idle');
    setForgotDeliveryError('');
    setForgotResendSeconds(0);
  };

  const openForgotPassword = () => {
    cancelPendingOtpFlow();
    cancelPendingForgotOtpFlow();
    setAuthView('forgot');
    setForgotStep(1);
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const backToSignIn = () => {
    cancelPendingForgotOtpFlow();
    setAuthView('signin');
    setForgotStep(1);
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    resetPinInputs();
    clearMessages();
  };

  const openForgotPin = () => {
    cancelPendingOtpFlow();
    cancelPendingForgotOtpFlow();
    setAuthView('forgot-pin');
    setForgotStep(1);
    setForgotOtp('');
    resetPinInputs();
    clearMessages();
    if (!email.trim() && pinMeta?.email) setEmail(pinMeta.email);
    if (!phone.trim() && pinMeta?.phone) setPhone(pinMeta.phone);
  };

  const validateLoginOtpTarget = (channel: 'email' | 'phone'): { valid: boolean; value: string } => {
    if (channel === 'email') {
      const trimmed = email.trim();
      if (!trimmed) {
        setError('Please enter your email.');
        return { valid: false, value: '' };
      }
      if (!EMAIL_REGEX.test(trimmed)) {
        setError('Please enter a valid email address.');
        return { valid: false, value: '' };
      }
      return { valid: true, value: trimmed };
    }
    const digitsOnly = phone.trim().replace(/\D/g, '');
    if (!digitsOnly) {
      setError('Please enter your mobile number.');
      return { valid: false, value: '' };
    }
    if (digitsOnly.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return { valid: false, value: '' };
    }
    return { valid: true, value: digitsOnly };
  };

  const dispatchLoginOtp = async (
    channel: 'email' | 'phone',
    options?: { isResend?: boolean; preserveErrorBanner?: boolean }
  ) => {
    const check = validateLoginOtpTarget(channel);
    if (!check.valid) return false;

    if (isBrowserOffline()) {
      setError('You are offline. Connect to the internet to receive an OTP.');
      return false;
    }

    if (otpTransitionTimerRef.current) {
      clearTimeout(otpTransitionTimerRef.current);
      otpTransitionTimerRef.current = null;
    }
    otpAbortRef.current?.abort();
    const controller = new AbortController();
    otpAbortRef.current = controller;
    const requestId = ++otpRequestIdRef.current;

    if (!options?.preserveErrorBanner) {
      clearMessages();
    }
    setOtpDeliveryError('');
    setOtpDeliveryStatus('sending');
    setOtpVerifyErrorShake(false);

    setOtpArray(Array(6).fill(''));
    setOtp('');
    otpValueRef.current = '';
    lastSubmittedOtpRef.current = '';
    if (options?.isResend) {
      setOtpResendSeconds(OTP_RESEND_SECONDS);
    } else {
      setIsPreparingOtp(true);
      otpTransitionTimerRef.current = setTimeout(() => {
        otpTransitionTimerRef.current = null;
        if (requestId !== otpRequestIdRef.current || controller.signal.aborted) return;
        setIsPreparingOtp(false);
        setOtpSent(true);
        setOtpResendSeconds((prev) => (prev > 0 ? prev : OTP_RESEND_SECONDS));
      }, OTP_OPTIMISTIC_TRANSITION_MS);
    }

    try {
      const payload = channel === 'email' ? { email: check.value } : { phone: check.value };
      const response = (await sendOtpApi(payload, { signal: controller.signal })) as {
        success?: boolean;
        message?: string;
        data?: { message?: string };
      };

      if (otpTransitionTimerRef.current) {
        clearTimeout(otpTransitionTimerRef.current);
        otpTransitionTimerRef.current = null;
      }
      if (requestId !== otpRequestIdRef.current || controller.signal.aborted) {
        return false;
      }

      setIsPreparingOtp(false);

      if (response?.success !== false) {
        setOtpSent(true);
        setOtpDeliveryStatus('sent');
        setOtpDeliveryError('');
        setOtpResendSeconds((prev) => (prev > 0 ? prev : OTP_RESEND_SECONDS));
        return true;
      }

      const failMsg = response?.message || 'Failed to send OTP';
      setOtpResendSeconds(0);
      if (!otpSentRef.current) {
        setOtpDeliveryStatus('failed');
        setError(failMsg);
      } else {
        setOtpDeliveryStatus('failed');
        setOtpDeliveryError(failMsg);
      }
      return false;
    } catch (err) {
      if (otpTransitionTimerRef.current) {
        clearTimeout(otpTransitionTimerRef.current);
        otpTransitionTimerRef.current = null;
      }
      if (
        isCancelledRequestError(err) ||
        controller.signal.aborted ||
        requestId !== otpRequestIdRef.current
      ) {
        return false;
      }

      setIsPreparingOtp(false);
      setOtpResendSeconds(0);
      const errMsg = getLoginErrorMessage(err);

      // Fast failure before transition or definitive client error (e.g. account not found) with empty OTP:
      // return cleanly to step 1 so the user can fix the email/number immediately.
      if (
        !otpSentRef.current ||
        (!options?.isResend && otpValueRef.current.length === 0 && isDefinitiveClientOtpError(err))
      ) {
        setOtpSent(false);
        setOtpDeliveryStatus('failed');
        setOtpDeliveryError('');
        setError(errMsg);
        setTimeout(() => {
          if (channel === 'email') emailInputRef.current?.focus();
          else phoneInputRef.current?.focus();
        }, 40);
      } else {
        setOtpDeliveryStatus('failed');
        setOtpDeliveryError(errMsg);
      }
      return false;
    }
  };

  const handleChangeOtpTarget = () => {
    cancelPendingOtpFlow({ resetSent: true });
    clearMessages();
    setTimeout(() => {
      if (loginMethod === 'email-otp') emailInputRef.current?.focus();
      else if (loginMethod === 'phone-otp') phoneInputRef.current?.focus();
    }, 40);
  };

  const handleResendOtp = async () => {
    if (otpResendSeconds > 0 || otpDeliveryStatus === 'sending') return;
    if (loginMethod === 'email-otp') {
      await dispatchLoginOtp('email', { isResend: true });
    } else if (loginMethod === 'phone-otp') {
      await dispatchLoginOtp('phone', { isResend: true });
    }
  };

  const dispatchForgotStepOtp = async (
    requestFn: (signal: AbortSignal) => Promise<{
      success?: boolean;
      message?: string;
      data?: { message?: string };
    }>,
    options: { isResend?: boolean; allowSuccessFalseCheck?: boolean; fallbackError: string; onTransition?: () => void }
  ) => {
    if (isBrowserOffline()) {
      setError('You are offline. Connect to the internet to receive an OTP.');
      return;
    }
    if (forgotTransitionTimerRef.current) {
      clearTimeout(forgotTransitionTimerRef.current);
      forgotTransitionTimerRef.current = null;
    }
    forgotAbortRef.current?.abort();
    const controller = new AbortController();
    forgotAbortRef.current = controller;
    const requestId = ++forgotRequestIdRef.current;

    clearMessages();
    setForgotDeliveryError('');
    setForgotDeliveryStatus('sending');

    if (options.isResend) {
      setForgotResendSeconds(OTP_RESEND_SECONDS);
    } else {
      setIsPreparingForgotOtp(true);
      forgotTransitionTimerRef.current = setTimeout(() => {
        forgotTransitionTimerRef.current = null;
        if (requestId !== forgotRequestIdRef.current || controller.signal.aborted) return;
        setIsPreparingForgotOtp(false);
        setForgotStep(2);
        options.onTransition?.();
        setForgotResendSeconds((prev) => (prev > 0 ? prev : OTP_RESEND_SECONDS));
      }, OTP_OPTIMISTIC_TRANSITION_MS);
    }

    try {
      const response = await requestFn(controller.signal);
      if (forgotTransitionTimerRef.current) {
        clearTimeout(forgotTransitionTimerRef.current);
        forgotTransitionTimerRef.current = null;
      }
      if (requestId !== forgotRequestIdRef.current || controller.signal.aborted) return;

      setIsPreparingForgotOtp(false);
      const isOk = options.allowSuccessFalseCheck ? response?.success !== false : Boolean(response?.success);
      if (isOk) {
        setForgotStep(2);
        options.onTransition?.();
        setForgotDeliveryStatus('sent');
        setForgotDeliveryError('');
        setForgotResendSeconds((prev) => (prev > 0 ? prev : OTP_RESEND_SECONDS));
      } else {
        setForgotResendSeconds(0);
        setForgotDeliveryStatus('failed');
        const msg = response?.message || options.fallbackError;
        if (options.isResend) setForgotDeliveryError(msg);
        else {
          setForgotStep(1);
          setError(msg);
        }
      }
    } catch (err) {
      if (forgotTransitionTimerRef.current) {
        clearTimeout(forgotTransitionTimerRef.current);
        forgotTransitionTimerRef.current = null;
      }
      if (
        isCancelledRequestError(err) ||
        controller.signal.aborted ||
        requestId !== forgotRequestIdRef.current
      ) {
        return;
      }
      setIsPreparingForgotOtp(false);
      setForgotResendSeconds(0);
      setForgotDeliveryStatus('failed');
      const errMsg = getLoginErrorMessage(err);
      if (options.isResend) {
        setForgotDeliveryError(errMsg);
      } else if (isDefinitiveClientOtpError(err)) {
        setForgotStep(1);
        setError(errMsg);
      } else {
        setForgotStep(2);
        setForgotDeliveryError(errMsg);
      }
    }
  };

  const handleForgotSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Please enter your email.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }
    await dispatchForgotStepOtp(
      (signal) =>
        forgotPasswordApi({ email: trimmed }, { signal }) as Promise<{
          success?: boolean;
          message?: string;
          data?: { message?: string };
        }>,
      { fallbackError: 'Failed to send reset OTP' }
    );
  };

  const handleForgotResendOtp = async () => {
    if (forgotResendSeconds > 0 || forgotDeliveryStatus === 'sending') return;
    const trimmed = email.trim();
    if (!trimmed) return;
    await dispatchForgotStepOtp(
      (signal) =>
        forgotPasswordApi({ email: trimmed }, { signal }) as Promise<{
          success?: boolean;
          message?: string;
          data?: { message?: string };
        }>,
      { isResend: true, fallbackError: 'Failed to send reset OTP' }
    );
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

  const buildPinIdentityPayload = () => {
    const trimmedEmail = email.trim();
    const digits = phone.trim().replace(/\D/g, '') || pinMeta?.phone || '';
    if (trimmedEmail.includes('@')) return { email: trimmedEmail };
    if (digits.length >= 10) return { phone: digits };
    if (trimmedEmail) return { identifier: trimmedEmail };
    if (digits) return { identifier: digits };
    return {};
  };

  const handleForgotSendPinOtp = async (e?: React.FormEvent, isResend = false) => {
    e?.preventDefault();
    if (isResend && (forgotResendSeconds > 0 || forgotDeliveryStatus === 'sending')) return;
    const identity = buildPinIdentityPayload();
    if (!identity.email && !identity.phone && !identity.identifier) {
      setError('Enter your email or mobile number to reset PIN.');
      return;
    }
    await dispatchForgotStepOtp(
      (signal) =>
        forgotPinApi(identity, { signal }) as Promise<{
          success?: boolean;
          message?: string;
          data?: { message?: string };
        }>,
      {
        isResend,
        allowSuccessFalseCheck: true,
        fallbackError: 'Failed to send PIN reset OTP',
        onTransition: resetPinInputs,
      }
    );
  };

  const handleResetPin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    clearMessages();
    const identity = buildPinIdentityPayload();
    const nextPin = normalizePin(pinValue);
    const confirm = normalizePin(confirmPinValue);
    if (!identity.email && !identity.phone && !identity.identifier) {
      setError('Enter your email or mobile number.');
      return;
    }
    if (!forgotOtp.trim()) {
      setError('Please enter the OTP.');
      return;
    }
    if (!isValidPinFormat(nextPin)) {
      setError('Enter a new 4-digit PIN.');
      return;
    }
    if (isWeakPin(nextPin)) {
      setError('Choose a stronger PIN. Avoid sequences like 1234 or repeating digits.');
      return;
    }
    if (nextPin !== confirm) {
      setError('PIN and confirm PIN do not match.');
      return;
    }
    try {
      setLoading(true);
      const response = (await resetPinApi({
        ...identity,
        otp: forgotOtp.trim(),
        new_pin: nextPin,
        confirm_pin: confirm,
      })) as { success?: boolean; message?: string; data?: { message?: string } };
      if (response?.success !== false) {
        clearDevicePin();
        setPinMeta(null);
        setAuthView('signin');
        setLoginMethod('pin');
        setForgotStep(1);
        setForgotOtp('');
        resetPinInputs();
        setSuccessMessage(response?.message || response?.data?.message || 'PIN reset successful. Sign in with your new PIN.');
      } else {
        setError(response?.message || 'PIN reset failed');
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
    } else if (loginMethod === 'pin') {
      const loginEmail = email.trim() || pinMeta?.email || '';
      const loginPhone = phone.trim().replace(/\D/g, '') || pinMeta?.phone || '';
      payload.pin = (otpOverride ?? pinValue).trim();
      if (loginEmail) payload.email = loginEmail;
      else if (loginPhone) payload.phone = loginPhone;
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
    if (otpDeliveryStatus !== 'sent') return;
    const cleanVal = val.replace(/\D/g, '');
    setOtpVerifyErrorShake(false);
    if (error) setError('');
    lastSubmittedOtpRef.current = '';

    // Handle clearing a single digit via mobile keyboard backspace/delete
    if (!cleanVal) {
      const newOtp = [...otpArray];
      newOtp[index] = '';
      setOtpArray(newOtp);
      const combined = newOtp.join('');
      setOtp(combined);
      otpValueRef.current = combined;
      return;
    }

    // Handle multi-digit paste or SMS one-time-code autofill dropped into a box
    if (cleanVal.length > 1) {
      const digits = cleanVal.slice(0, 6);
      const newOtp = [...otpArray];
      for (let i = 0; i < digits.length && index + i < 6; i++) {
        newOtp[index + i] = digits[i];
      }
      setOtpArray(newOtp);
      const combined = newOtp.join('');
      setOtp(combined);
      otpValueRef.current = combined;
      const nextFocus = Math.min(index + digits.length, 5);
      otpInputsRef.current[nextFocus]?.focus();
      if (combined.length === 6) {
        void triggerAutoLogin(combined);
      }
      return;
    }

    const newOtp = [...otpArray];
    newOtp[index] = cleanVal;
    setOtpArray(newOtp);

    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);
    otpValueRef.current = combinedOtp;

    if (index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }

    if (combinedOtp.length === 6) {
      void triggerAutoLogin(combinedOtp);
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputsRef.current[index - 1]?.focus();
      return;
    }
    if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputsRef.current[index + 1]?.focus();
      return;
    }
    if (e.key === 'Backspace') {
      setOtpVerifyErrorShake(false);
      lastSubmittedOtpRef.current = '';
      const newOtp = [...otpArray];
      if (newOtp[index]) {
        newOtp[index] = '';
        setOtpArray(newOtp);
        const combined = newOtp.join('');
        setOtp(combined);
        otpValueRef.current = combined;
      } else if (index > 0) {
        newOtp[index - 1] = '';
        setOtpArray(newOtp);
        const combined = newOtp.join('');
        setOtp(combined);
        otpValueRef.current = combined;
        otpInputsRef.current[index - 1]?.focus();
      }
      e.preventDefault();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (otpDeliveryStatus !== 'sent') return;
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasteData.length === 0) return;

    setOtpVerifyErrorShake(false);
    if (error) setError('');
    lastSubmittedOtpRef.current = '';

    const newOtp = Array(6).fill('') as string[];
    for (let i = 0; i < pasteData.length; i++) {
      newOtp[i] = pasteData[i];
    }
    setOtpArray(newOtp);
    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);
    otpValueRef.current = combinedOtp;

    const nextFocusIndex = Math.min(pasteData.length, 5);
    otpInputsRef.current[nextFocusIndex]?.focus();

    if (combinedOtp.length === 6) {
      void triggerAutoLogin(combinedOtp);
    }
  };

  const resetPinInputs = () => {
    setPinArray(Array(DEVICE_PIN_LENGTH).fill(''));
    setConfirmPinArray(Array(DEVICE_PIN_LENGTH).fill(''));
    setPinValue('');
    setConfirmPinValue('');
  };

  const handlePinBoxChange = (
    val: string,
    index: number,
    which: 'pin' | 'confirm',
    onComplete?: (combined: string) => void
  ) => {
    const cleanVal = val.replace(/\D/g, '');
    if (!cleanVal) return;
    const current = which === 'pin' ? [...pinArray] : [...confirmPinArray];
    const refs = which === 'pin' ? pinInputsRef : confirmPinInputsRef;
    const char = cleanVal.slice(-1);
    current[index] = char;
    if (which === 'pin') {
      setPinArray(current);
      setPinValue(current.join(''));
    } else {
      setConfirmPinArray(current);
      setConfirmPinValue(current.join(''));
    }
    if (index < DEVICE_PIN_LENGTH - 1 && char) {
      refs.current[index + 1]?.focus();
    }
    const combined = current.join('');
    if (combined.length === DEVICE_PIN_LENGTH) {
      onComplete?.(combined);
    }
  };

  const handlePinKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    which: 'pin' | 'confirm'
  ) => {
    if (e.key !== 'Backspace') return;
    const current = which === 'pin' ? [...pinArray] : [...confirmPinArray];
    const refs = which === 'pin' ? pinInputsRef : confirmPinInputsRef;
    if (current[index]) {
      current[index] = '';
    } else if (index > 0) {
      current[index - 1] = '';
      refs.current[index - 1]?.focus();
    }
    if (which === 'pin') {
      setPinArray(current);
      setPinValue(current.join(''));
    } else {
      setConfirmPinArray(current);
      setConfirmPinValue(current.join(''));
    }
    e.preventDefault();
  };

  const handlePinPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    which: 'pin' | 'confirm',
    onComplete?: (combined: string) => void
  ) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, DEVICE_PIN_LENGTH);
    if (!pasteData) return;
    const next = Array(DEVICE_PIN_LENGTH).fill('') as string[];
    for (let i = 0; i < pasteData.length; i += 1) next[i] = pasteData[i];
    const refs = which === 'pin' ? pinInputsRef : confirmPinInputsRef;
    if (which === 'pin') {
      setPinArray(next);
      setPinValue(next.join(''));
    } else {
      setConfirmPinArray(next);
      setConfirmPinValue(next.join(''));
    }
    refs.current[Math.min(pasteData.length, DEVICE_PIN_LENGTH - 1)]?.focus();
    if (pasteData.length === DEVICE_PIN_LENGTH) onComplete?.(pasteData);
  };

  const finishOrgLogin = async (pending: PendingOrgLogin) => {
    localStorage.setItem('access_token', pending.accessToken);
    if (pending.refreshToken) {
      localStorage.setItem('refresh_token', pending.refreshToken);
    }

    markOfflineVerifiedMode(false);
    await saveVerifiedOfflineSession({
      profile: {
        ...pending.appProfile,
        hospital_id: pending.hospitalId,
      },
      accessToken: pending.accessToken,
      refreshToken: pending.refreshToken,
      password: pending.password,
      loginEmail: pending.currentEmail,
      loginPhone: pending.currentPhone,
      hospitalId: pending.hospitalId,
    });

    if (rememberMe && pending.currentEmail) {
      localStorage.setItem('nexacare_remember_email', pending.currentEmail);
    } else if (!rememberMe) {
      localStorage.removeItem('nexacare_remember_email');
    }

    const sessionOk = loginWithApiUser(pending.appProfile);
    if (!sessionOk) {
      setError('Failed to establish session.');
      return false;
    }
    navigate(getOrgDashboardRoute(pending.mappedOrgRole));
    return true;
  };

  const handleSaveDevicePin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pendingOrgLogin) return;
    clearMessages();
    const pin = normalizePin(pinValue);
    const confirm = normalizePin(confirmPinValue);
    if (!isValidPinFormat(pin)) {
      setError('Enter a 4-digit PIN.');
      return;
    }
    if (isWeakPin(pin)) {
      setError('Choose a stronger PIN. Avoid sequences like 1234 or repeating digits.');
      return;
    }
    if (pin !== confirm) {
      setError('PIN and confirm PIN do not match.');
      return;
    }
    setLoading(true);
    try {
      const setupToken = pendingOrgLogin.setupToken || '';
      if (!setupToken) {
        setError('PIN setup token is missing. Sign in again with password or OTP, then set your PIN.');
        setLoading(false);
        return;
      }

      const setPinResponse = (await setPinApi({
        pin,
        confirm_pin: confirm,
        setup_token: setupToken,
      })) as { success?: boolean; message?: string; data?: Record<string, unknown> };

      if (setPinResponse && setPinResponse.success === false) {
        setError(setPinResponse.message || 'Failed to set PIN.');
        setLoading(false);
        return;
      }

      const tokens = extractTokenPair(setPinResponse);
      const pending: PendingOrgLogin = {
        ...pendingOrgLogin,
        accessToken: tokens.accessToken || pendingOrgLogin.accessToken,
        refreshToken: tokens.refreshToken || pendingOrgLogin.refreshToken,
      };

      if (pending.accessToken) {
        try {
          const meRes = await getMeApi(pending.accessToken);
          const meData = ((meRes as { data?: VerifiedAuthProfile })?.data || meRes) as VerifiedAuthProfile & {
            role?: string;
            id?: string | number;
          };
          if (meData && typeof meData === 'object') {
            const roleName = meData.role_name || (meData as { role?: string }).role || pending.appProfile.role_name;
            const mapped = mapOrgRoleToUserRole(roleName);
            pending.appProfile = {
              ...pending.appProfile,
              id: meData.id != null ? String(meData.id) : pending.appProfile.id,
              email: meData.email || pending.appProfile.email,
              full_name: meData.full_name || pending.appProfile.full_name,
              role_name: roleName,
              profile_image: meData.profile_image ?? pending.appProfile.profile_image,
              hospital_id: meData.hospital_id || pending.appProfile.hospital_id,
            };
            if (mapped) pending.mappedOrgRole = mapped;
            pending.hospitalId = meData.hospital_id || pending.hospitalId;
          }
        } catch {
          /* keep pending profile from login */
        }
      }

      if (!pending.accessToken) {
        setError('PIN saved, but no access token was returned. Sign in with your PIN.');
        setPinMeta(getDevicePinMeta('organization'));
        setAuthView('signin');
        setLoginMethod('pin');
        setPendingOrgLogin(null);
        resetPinInputs();
        setLoading(false);
        return;
      }

      await saveDevicePin({
        pin,
        portal: 'organization',
        profile: pending.appProfile,
        accessToken: pending.accessToken,
        refreshToken: pending.refreshToken,
        email: pending.currentEmail || pending.appProfile.email,
        phone: pending.currentPhone,
      });
      setPinMeta(getDevicePinMeta('organization'));
      setAuthView('signin');
      setPendingOrgLogin(null);
      resetPinInputs();
      await finishOrgLogin(pending);
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSkipDevicePin = async () => {
    if (!pendingOrgLogin) return;
    if (!pendingOrgLogin.accessToken) {
      setError('Complete PIN setup to continue. A setup token login does not include an access token yet.');
      return;
    }
    setLoading(true);
    clearMessages();
    try {
      setAuthView('signin');
      const pending = pendingOrgLogin;
      setPendingOrgLogin(null);
      resetPinInputs();
      await finishOrgLogin(pending);
    } finally {
      setLoading(false);
    }
  };

  const handlePinLogin = async (pinOverride?: string) => {
    if (loading) return;
    const pin = normalizePin(pinOverride ?? pinValue);
    if (!isValidPinFormat(pin)) {
      setError('Enter your 4-digit PIN.');
      return;
    }
    const loginEmail = email.trim() || pinMeta?.email || '';
    const loginPhone = phone.trim().replace(/\D/g, '') || pinMeta?.phone || '';
    if (!loginEmail && !loginPhone) {
      setError('Enter your email or mobile number, then your PIN.');
      return;
    }

    setLoading(true);
    clearMessages();
    try {
      if (!isBrowserOffline()) {
        try {
          const payload: Record<string, string> = {
            login_type: 'ORGANIZATION',
            pin,
          };
          if (loginEmail) payload.email = loginEmail;
          else payload.phone = loginPhone;
          const response = await loginApi(payload);
          await processLoginSuccess(response, loginEmail, loginPhone);
          return;
        } catch (err) {
          if (!isNetworkFailureError(err)) {
            setError(getLoginErrorMessage(err));
            resetPinInputs();
            setTimeout(() => pinInputsRef.current[0]?.focus(), 50);
            return;
          }
        }
      }

      if (isDevicePinLocked('organization')) {
        clearDevicePin();
        setPinMeta(null);
        setLoginMethod('email-password');
        setError('PIN was locked after too many attempts. Sign in with email, OTP, or mobile.');
        resetPinInputs();
        return;
      }
      const unlocked = await unlockWithDevicePin(pin, 'organization');
      if ('reason' in unlocked) {
        if (unlocked.reason === 'locked') {
          setPinMeta(null);
          setLoginMethod('email-password');
          setError('PIN locked after too many attempts. Sign in with another method, then set a new PIN.');
        } else if (unlocked.reason === 'expired') {
          setError('PIN session expired. Sign in with email, OTP, or mobile, then you can use PIN again.');
          setLoginMethod('email-password');
        } else if (unlocked.reason === 'attempts_left') {
          setError(`Incorrect PIN. ${unlocked.attemptsLeft} attempt${unlocked.attemptsLeft === 1 ? '' : 's'} left.`);
        } else if (unlocked.reason === 'missing') {
          setError('Unable to sign in with PIN while offline. Connect to the network or use another method.');
        } else {
          setError('Unable to unlock with PIN. Sign in with another method.');
        }
        resetPinInputs();
        setTimeout(() => pinInputsRef.current[0]?.focus(), 50);
        return;
      }
      applyUnlockedTokens(unlocked.session);
      const profile = unlocked.session.profile;
      const mapped = mapOrgRoleToUserRole(profile.role_name);
      if (!mapped) {
        setError('Unable to restore the role for this PIN session.');
        return;
      }
      const sessionOk = loginWithApiUser(profile);
      if (!sessionOk) {
        setError('Failed to establish session.');
        return;
      }
      setSuccessMessage('Signed in with PIN (offline).');
      navigate(getOrgDashboardRoute(mapped));
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const processLoginSuccess = async (response: any, currentEmail: string, currentPhone: string) => {
    if (!response || !response.success) {
      setError(response?.message || 'Login failed.');
      return false;
    }

    const { accessToken, refreshToken } = extractTokenPair(response);
    const setupToken = extractSetupToken(response);

    if (!accessToken && !setupToken) {
      setError('Access token was not provided by the server.');
      return false;
    }

    if (!accessToken && setupToken) {
      const placeholderName = currentEmail
        ? currentEmail.split('@')[0]
        : currentPhone
          ? `Staff ${currentPhone}`
          : 'Staff';
      setPendingOrgLogin({
        appProfile: {
          id: 'pending-pin-setup',
          email: currentEmail || `${currentPhone}@nexacare.ai`,
          full_name: placeholderName,
          role_name: 'admin',
        },
        accessToken: '',
        currentEmail,
        currentPhone,
        mappedOrgRole: 'admin',
        setupToken,
      });
      setAuthView('set-pin');
      resetPinInputs();
      setSuccessMessage(response?.message || 'Set a 4-digit PIN to finish signing in.');
      return true;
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

    setSuccessMessage(response?.message || 'Login successful');

    const userId = profileData?.id ? String(profileData.id) : 'api-user';
    const userEmail = profileData?.email || currentEmail || `${currentPhone}@nexacare.ai`;
    const userFullName = profileData?.full_name || (currentEmail ? currentEmail.split('@')[0] : `Staff ${currentPhone}`);

    const appProfile: VerifiedAuthProfile = {
      id: userId,
      email: userEmail,
      full_name: userFullName,
      role_name: rawRole,
      profile_image: profileData?.profile_image || null,
      user_code: profileData?.user_code,
      nurse_id: profileData?.nurse_id,
      hospital_id: profileData?.hospital_id,
    };

    const pending: PendingOrgLogin = {
      appProfile,
      accessToken,
      refreshToken,
      currentEmail,
      currentPhone,
      mappedOrgRole,
      hospitalId: profileData?.hospital_id,
      password: loginMethod === 'email-password' ? password : undefined,
      setupToken,
    };

    if (isServerPinSetupRequired(response, setupToken)) {
      setPendingOrgLogin(pending);
      setAuthView('set-pin');
      resetPinInputs();
      return true;
    }

    return finishOrgLogin(pending);
  };

  const triggerAutoLogin = async (targetOtp: string) => {
    const cleanOtp = targetOtp.trim().replace(/\D/g, '');
    if (loading || cleanOtp.length !== 6 || lastSubmittedOtpRef.current === cleanOtp) return;
    lastSubmittedOtpRef.current = cleanOtp;
    setLoading(true);
    setOtpVerifyErrorShake(false);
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
          payload.otp = cleanOtp;
        } else if (loginMethod === 'phone-otp') {
          payload.phone = trimmedPhone.replace(/\D/g, '');
          payload.otp = cleanOtp;
        }
        response = await loginApi(payload);
      } catch (loginErr) {
        if (isNotActivatedError(loginErr)) {
          const payload: any = {
            otp: cleanOtp,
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
              retryPayload.otp = cleanOtp;
            } else if (loginMethod === 'phone-otp') {
              retryPayload.phone = trimmedPhone.replace(/\D/g, '');
              retryPayload.otp = cleanOtp;
            }
            response = await loginApi(retryPayload);
          } else {
            setOtpVerifyErrorShake(true);
            setError(actResponse?.message || 'Activation failed');
            setLoading(false);
            return;
          }
        } else {
          throw loginErr;
        }
      }

      const ok = await processLoginSuccess(response, trimmedEmail, trimmedPhone);
      if (!ok) {
        setOtpVerifyErrorShake(true);
      }
    } catch (err) {
      setOtpVerifyErrorShake(true);
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading || isPreparingOtp) return;
    if (loginMethod === 'pin') {
      await handlePinLogin();
      return;
    }

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (loginMethod === 'email-otp' && !otpSent) {
      await dispatchLoginOtp('email');
      return;
    }

    if (loginMethod === 'phone-otp' && !otpSent) {
      await dispatchLoginOtp('phone');
      return;
    }

    setLoading(true);
    setOtpVerifyErrorShake(false);
    clearMessages();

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
      const cleanOtp = otp.trim().replace(/\D/g, '');
      if (!cleanOtp) {
        setOtpVerifyErrorShake(true);
        setError('Please enter the 6-digit OTP.');
        setLoading(false);
        return;
      }
      if (cleanOtp.length !== 6) {
        setOtpVerifyErrorShake(true);
        setError('Please enter a valid 6-digit OTP.');
        setLoading(false);
        return;
      }
    } else if (loginMethod === 'phone-otp') {
      const digitsOnly = trimmedPhone.replace(/\D/g, '');
      if (!digitsOnly || digitsOnly.length !== 10) {
        setError('Please enter a valid 10-digit mobile number.');
        setLoading(false);
        return;
      }
      const cleanOtp = otp.trim().replace(/\D/g, '');
      if (!cleanOtp) {
        setOtpVerifyErrorShake(true);
        setError('Please enter the 6-digit OTP.');
        setLoading(false);
        return;
      }
      if (cleanOtp.length !== 6) {
        setOtpVerifyErrorShake(true);
        setError('Please enter a valid 6-digit OTP.');
        setLoading(false);
        return;
      }
    }

    const tryVerifiedOfflineUnlock = async (): Promise<boolean> => {
      if (loginMethod !== 'email-password') return false;
      const unlocked = await unlockVerifiedOfflineSession(trimmedEmail, password);
      if ('reason' in unlocked) {
        if (unlocked.reason === 'expired') {
          setError('Your offline session has expired. Connect to the network and sign in again.');
        } else if (unlocked.reason === 'invalid_password') {
          setError('Incorrect email or password for your last verified session.');
        } else {
          setError(
            'You are offline. Sign in once while online with this email and password, then you can use offline login on this device.'
          );
        }
        return false;
      }
      applyUnlockedTokens(unlocked.session);
      const profile = unlocked.session.profile;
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

    if (loginMethod === 'email-password' && isBrowserOffline()) {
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

    try {
      let response;
      try {
        response = await performLogin();
      } catch (loginErr) {
        if (loginMethod === 'email-password' && (isNetworkFailureError(loginErr) || isBrowserOffline())) {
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
            const targetChannel = loginMethod === 'phone-otp' ? 'phone' : 'email';
            if (loginMethod === 'email-password') {
              setLoginMethod('email-otp');
            }
            setError('Account not activated. Please verify using the OTP sent to you.');
            setLoading(false);
            await dispatchLoginOtp(targetChannel, { preserveErrorBanner: true });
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

      const ok = await processLoginSuccess(response, trimmedEmail, trimmedPhone);
      if (!ok && loginMethod !== 'email-password') {
        setOtpVerifyErrorShake(true);
      }
    } catch (err) {
      if (loginMethod !== 'email-password') {
        setOtpVerifyErrorShake(true);
      }
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const switchLoginMethod = (method: Exclude<LoginMethod, 'pin'>) => {
    if (loginMethod === method && !otpSent) return;
    cancelPendingOtpFlow({ resetSent: true });
    setLoginMethod(method);
    clearMessages();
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
            <img
              src="/nexacare-app-logo.png"
              alt="NexaCare 360"
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-full object-contain mb-3"
            />
            <h2 className="text-lg sm:text-2xl font-black text-neutral-900 dark:text-white tracking-wide uppercase break-words text-center">
              NEXACARE <span className="text-[#5B2D6E] dark:text-purple-400">AI 360</span>
            </h2>
            <p className="text-[9px] sm:text-xs font-bold tracking-widest sm:tracking-[0.22em] text-neutral-400 dark:text-neutral-400 uppercase mt-1 break-words text-center">
              INTELLIGENT HEALTHCARE MANAGEMENT
            </p>
          </div>

          {/* Main Card Box matching screenshot */}
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-100 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-xl shadow-purple-950/5 dark:shadow-black/50 w-full transition-colors">
            {authView === 'set-pin' && pendingOrgLogin && (
              <>
                <PageHeader title="Set login PIN" />
                <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center font-medium leading-relaxed">
                  Create a 4-digit PIN for this device. Next time you can sign in with PIN instead of password or OTP.
                </p>
                <form onSubmit={handleSaveDevicePin} className="mt-6 space-y-5">
                  <div>
                    <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2 block text-center">
                      New PIN
                    </label>
                    <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-[260px] mx-auto">
                      {Array.from({ length: DEVICE_PIN_LENGTH }).map((_, index) => (
                        <input
                          key={`set-pin-${index}`}
                          ref={(el) => {
                            if (el) pinInputsRef.current[index] = el;
                          }}
                          type="password"
                          inputMode="numeric"
                          maxLength={1}
                          className="h-12 w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-center text-lg font-bold text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                          value={pinArray[index] || ''}
                          onChange={(e) => handlePinBoxChange(e.target.value, index, 'pin')}
                          onKeyDown={(e) => handlePinKeyDown(e, index, 'pin')}
                          onPaste={(e) => handlePinPaste(e, 'pin')}
                          autoComplete="off"
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2 block text-center">
                      Confirm PIN
                    </label>
                    <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-[260px] mx-auto">
                      {Array.from({ length: DEVICE_PIN_LENGTH }).map((_, index) => (
                        <input
                          key={`confirm-pin-${index}`}
                          ref={(el) => {
                            if (el) confirmPinInputsRef.current[index] = el;
                          }}
                          type="password"
                          inputMode="numeric"
                          maxLength={1}
                          className="h-12 w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-center text-lg font-bold text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                          value={confirmPinArray[index] || ''}
                          onChange={(e) => handlePinBoxChange(e.target.value, index, 'confirm')}
                          onKeyDown={(e) => handlePinKeyDown(e, index, 'confirm')}
                          onPaste={(e) => handlePinPaste(e, 'confirm')}
                          autoComplete="off"
                        />
                      ))}
                    </div>
                  </div>
                  {error && (
                    <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl p-3 flex items-center gap-2.5">
                      <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    style={{ color: '#ffffff' }}
                    className="w-full h-11 sm:h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <span>{loading ? 'Saving…' : 'Save PIN and continue'}</span>
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleSkipDevicePin}
                    disabled={loading}
                    className="w-full text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer text-center font-medium"
                  >
                    Skip for now
                  </button>
                </form>
              </>
            )}

            {authView === 'signin' && (
              <>
                <PageHeader title={loginMethod === 'pin' ? 'PIN Sign In' : 'Sign In'} />
                <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center font-medium leading-relaxed">
                  {loginMethod === 'pin' && pinMeta ? (
                    <>
                      Welcome back, <strong className="text-[#5B2D6E] dark:text-purple-400 font-bold">{pinMeta.displayName}</strong>.
                      <br />
                      Enter your 4-digit PIN to access your dashboard.
                    </>
                  ) : (
                    <>
                      Welcome to <strong className="text-[#5B2D6E] dark:text-purple-400 font-bold">NexaCare AI 360</strong>.
                      <br />
                      Choose your preferred login method to access your dashboard.
                    </>
                  )}
                </p>

                {loginMethod !== 'pin' && (
                <div className="mt-6 flex flex-col sm:flex-row p-1 bg-neutral-100/90 dark:bg-slate-900/90 border border-neutral-200/60 dark:border-white/10 rounded-2xl gap-1">
                  {(
                    [
                      { id: 'email-password', label: 'Email & Password', icon: Lock },
                      { id: 'email-otp', label: 'Email & OTP', icon: Mail },
                      { id: 'phone-otp', label: 'Mobile & OTP', icon: Smartphone },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = loginMethod === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => switchLoginMethod(id)}
                        className={`relative flex-1 w-full sm:w-auto py-2.5 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                          active
                            ? 'text-[#5B2D6E] dark:text-purple-300'
                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="staffLoginMethodTab"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-xl bg-white dark:bg-slate-800 shadow-sm border border-transparent dark:border-white/10"
                            aria-hidden
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                        <span className="relative z-10 whitespace-nowrap">{label}</span>
                      </button>
                    );
                  })}
                </div>
                )}

                {loginMethod === 'pin' ? (
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  {pinMeta?.displayName && (
                  <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-900/50 px-4 py-3 text-center">
                    <p className="text-sm font-bold text-neutral-800 dark:text-white">{pinMeta.displayName}</p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {pinMeta.email || (pinMeta.phone ? `+91 ${pinMeta.phone}` : '')}
                    </p>
                  </div>
                  )}
                  <div>
                    <label htmlFor="pin-email" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                      Email or mobile
                    </label>
                    <div className="relative">
                      <input
                        id="pin-email"
                        type="text"
                        className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                        value={email || phone}
                        onChange={(e) => {
                          const value = e.target.value.trim();
                          if (/^\d+$/.test(value)) {
                            setPhone(value.replace(/\D/g, '').slice(0, 10));
                            setEmail('');
                          } else {
                            setEmail(e.target.value);
                            setPhone('');
                          }
                        }}
                        placeholder="hospitaladmin@example.com"
                        autoComplete="username"
                      />
                      <Mail className="absolute right-3.5 top-3 h-5 w-5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-[260px] mx-auto">
                    {Array.from({ length: DEVICE_PIN_LENGTH }).map((_, index) => (
                      <input
                        key={`login-pin-${index}`}
                        ref={(el) => {
                          if (el) pinInputsRef.current[index] = el;
                        }}
                        type="password"
                        inputMode="numeric"
                        maxLength={1}
                        className="h-12 w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-center text-lg font-bold text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                        value={pinArray[index] || ''}
                        onChange={(e) =>
                          handlePinBoxChange(e.target.value, index, 'pin', (combined) => {
                            void handlePinLogin(combined);
                          })
                        }
                        onKeyDown={(e) => handlePinKeyDown(e, index, 'pin')}
                        onPaste={(e) =>
                          handlePinPaste(e, 'pin', (combined) => {
                            void handlePinLogin(combined);
                          })
                        }
                        autoComplete="off"
                      />
                    ))}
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
                    style={{ color: '#ffffff' }}
                    className="w-full h-11 sm:h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <span>{loading ? 'Unlocking…' : 'Unlock with PIN'}</span>
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('email-password');
                      clearMessages();
                      resetPinInputs();
                    }}
                    className="w-full text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold cursor-pointer text-center"
                  >
                    Sign in another way
                  </button>
                  <button
                    type="button"
                    onClick={openForgotPin}
                    className="w-full text-[11px] text-neutral-400 hover:text-rose-500 cursor-pointer text-center"
                  >
                    Forgot PIN?
                  </button>
                </form>
                ) : (
                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <AnimatePresence mode="wait" initial={false}>
                    {loginMethod !== 'email-password' && otpSent ? (
                      <OtpVerificationPanel
                        key={`otp-panel-${loginMethod}`}
                        channel={loginMethod === 'email-otp' ? 'email' : 'phone'}
                        targetValue={loginMethod === 'email-otp' ? email : phone}
                        otpArray={otpArray}
                        otpInputsRef={otpInputsRef}
                        onBoxChange={handleOtpBoxChange}
                        onBoxKeyDown={handleOtpKeyDown}
                        onBoxPaste={handleOtpPaste}
                        onChangeTarget={handleChangeOtpTarget}
                        onResendOtp={() => void handleResendOtp()}
                        deliveryStatus={otpDeliveryStatus}
                        deliveryError={otpDeliveryError}
                        resendSeconds={otpResendSeconds}
                        verifying={loading}
                        hasVerifyError={otpVerifyErrorShake || Boolean(error)}
                      />
                    ) : (
                      <motion.div
                        key={`input-panel-${loginMethod}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-4"
                      >
                        {loginMethod !== 'phone-otp' ? (
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label htmlFor="email" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                                Email
                              </label>
                              {EMAIL_REGEX.test(email.trim()) && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Valid email
                                </span>
                              )}
                            </div>
                            <div className="relative">
                              <input
                                ref={emailInputRef}
                                id="email"
                                type="email"
                                className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 transition-all"
                                value={email}
                                onChange={(e) => {
                                  setEmail(e.target.value);
                                  if (error || successMessage) clearMessages();
                                }}
                                placeholder="hospitaladmin@example.com"
                                required
                                autoComplete="email"
                              />
                              <Mail className="absolute right-3.5 top-3 h-5 w-5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label htmlFor="phone" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                                Mobile Number
                              </label>
                              {phone.length > 0 && (
                                <span
                                  className={`text-[11px] font-semibold tabular-nums ${
                                    phone.length === 10
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-neutral-400 dark:text-neutral-500'
                                  }`}
                                >
                                  {phone.length === 10 ? '10 digits ready' : `${phone.length}/10 digits`}
                                </span>
                              )}
                            </div>
                            <div className="relative flex items-center">
                              <span className="inline-flex h-11 items-center rounded-l-xl border border-r-0 border-neutral-200 dark:border-white/10 bg-neutral-100/80 dark:bg-slate-800/80 px-3 text-xs font-bold text-neutral-600 dark:text-neutral-300 select-none">
                                +91
                              </span>
                              <input
                                ref={phoneInputRef}
                                id="phone"
                                type="tel"
                                inputMode="numeric"
                                maxLength={10}
                                className="w-full h-11 pl-3.5 pr-11 rounded-r-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 transition-all"
                                value={phone}
                                onChange={(e) => {
                                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                                  if (error || successMessage) clearMessages();
                                }}
                                placeholder="Enter 10-digit mobile number"
                                required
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
                                onChange={(e) => {
                                  setPassword(e.target.value);
                                  if (error || successMessage) clearMessages();
                                }}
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
                      </motion.div>
                    )}
                  </AnimatePresence>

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
                    disabled={
                      loading ||
                      isPreparingOtp ||
                      (loginMethod !== 'email-password' && otpSent && otpDeliveryStatus !== 'sent')
                    }
                    style={{ color: '#ffffff' }}
                    className="w-full h-11 sm:h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold shadow-md shadow-[#5B2D6E]/20 dark:shadow-purple-900/30 hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {(loading ||
                      isPreparingOtp ||
                      (loginMethod !== 'email-password' && otpSent && otpDeliveryStatus === 'sending')) && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>
                      {isPreparingOtp
                        ? 'Sending Code…'
                        : loginMethod !== 'email-password' && otpSent && otpDeliveryStatus === 'sending'
                          ? 'Sending OTP…'
                          : loginMethod !== 'email-password' && otpSent && otpDeliveryStatus === 'failed'
                            ? 'Retry OTP to Continue'
                            : loading
                              ? loginMethod === 'email-password'
                                ? 'Signing In…'
                                : 'Verifying OTP…'
                              : loginMethod === 'email-password'
                                ? 'Sign In'
                                : otpSent
                                  ? 'Verify & Sign In'
                                  : 'Send OTP'}
                    </span>
                    {!loading &&
                      !isPreparingOtp &&
                      !(loginMethod !== 'email-password' && otpSent && otpDeliveryStatus !== 'sent') && (
                        <ArrowRight className="h-4 w-4" />
                      )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cancelPendingOtpFlow({ resetSent: true });
                      setLoginMethod('pin');
                      clearMessages();
                      resetPinInputs();
                    }}
                    className="w-full text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold cursor-pointer text-center"
                  >
                    Use PIN instead
                  </button>
                </form>
                )}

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
                      disabled={isPreparingForgotOtp}
                      style={{ color: '#ffffff' }}
                      className="w-full h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-75"
                    >
                      {isPreparingForgotOtp && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{isPreparingForgotOtp ? 'Sending Code…' : 'Send OTP'}</span>
                      {!isPreparingForgotOtp && <ArrowRight className="h-4 w-4" />}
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
                    <OtpDeliveryBanner
                      status={forgotDeliveryStatus}
                      error={forgotDeliveryError}
                      onRetry={() => void handleForgotResendOtp()}
                    />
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
                        {forgotResendSeconds > 0 ? (
                          <span className="text-xs font-bold text-neutral-400 tabular-nums">
                            Resend in {forgotResendSeconds}s
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleForgotResendOtp()}
                            disabled={loading || forgotDeliveryStatus === 'sending'}
                            className="text-xs text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 font-bold disabled:opacity-60 cursor-pointer"
                          >
                            Resend OTP
                          </button>
                        )}
                      </div>
                      <input
                        id="forgot-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        disabled={forgotDeliveryStatus !== 'sent'}
                        className="w-full h-11 pl-4 pr-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 disabled:opacity-60 disabled:cursor-not-allowed"
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder={forgotDeliveryStatus === 'sending' ? 'Waiting for OTP…' : 'Enter 6-digit OTP'}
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
                      disabled={loading || forgotDeliveryStatus !== 'sent'}
                      style={{ color: '#ffffff' }}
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

            {authView === 'forgot-pin' && (
              <>
                <PageHeader title="Reset PIN" />
                <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center font-medium leading-relaxed">
                  {forgotStep === 1
                    ? 'Enter your email or mobile number. We will send an OTP to reset your PIN.'
                    : 'Enter the OTP, then choose a new 4-digit PIN.'}
                </p>

                {forgotStep === 1 ? (
                  <form onSubmit={handleForgotSendPinOtp} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="forgot-pin-identity" className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5 block">
                        Email or mobile
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-pin-identity"
                          type="text"
                          className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400"
                          value={email || phone}
                          onChange={(e) => {
                            const value = e.target.value.trim();
                            if (/^\d+$/.test(value)) {
                              setPhone(value.replace(/\D/g, '').slice(0, 10));
                              setEmail('');
                            } else {
                              setEmail(e.target.value);
                              setPhone('');
                            }
                          }}
                          placeholder="you@example.com"
                          required
                          autoComplete="username"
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
                      disabled={isPreparingForgotOtp}
                      style={{ color: '#ffffff' }}
                      className="w-full h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-75"
                    >
                      {isPreparingForgotOtp && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{isPreparingForgotOtp ? 'Sending Code…' : 'Send OTP'}</span>
                      {!isPreparingForgotOtp && <ArrowRight className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={backToSignIn}
                      className="w-full text-xs text-[#5B2D6E] dark:text-purple-400 font-bold cursor-pointer text-center"
                    >
                      Back to Sign In
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleResetPin} className="mt-6 space-y-5">
                    <OtpDeliveryBanner
                      status={forgotDeliveryStatus}
                      error={forgotDeliveryError}
                      onRetry={() => void handleForgotSendPinOtp(undefined, true)}
                    />
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="forgot-pin-otp" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                          OTP
                        </label>
                        {forgotResendSeconds > 0 ? (
                          <span className="text-xs font-bold text-neutral-400 tabular-nums">
                            Resend in {forgotResendSeconds}s
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleForgotSendPinOtp(undefined, true)}
                            disabled={loading || forgotDeliveryStatus === 'sending'}
                            className="text-xs text-[#5B2D6E] dark:text-purple-400 font-bold disabled:opacity-60 cursor-pointer"
                          >
                            Resend OTP
                          </button>
                        )}
                      </div>
                      <input
                        id="forgot-pin-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        disabled={forgotDeliveryStatus !== 'sent'}
                        className="w-full h-11 pl-4 pr-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400 disabled:opacity-60 disabled:cursor-not-allowed"
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder={forgotDeliveryStatus === 'sending' ? 'Waiting for OTP…' : 'Enter 6-digit OTP'}
                        required
                        autoComplete="one-time-code"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2 block text-center">
                        New PIN
                      </label>
                      <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-[260px] mx-auto">
                        {Array.from({ length: DEVICE_PIN_LENGTH }).map((_, index) => (
                          <input
                            key={`reset-pin-${index}`}
                            ref={(el) => {
                              if (el) pinInputsRef.current[index] = el;
                            }}
                            type="password"
                            inputMode="numeric"
                            maxLength={1}
                            className="h-12 w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-center text-lg font-bold text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 focus:border-[#5B2D6E]"
                            value={pinArray[index] || ''}
                            onChange={(e) => handlePinBoxChange(e.target.value, index, 'pin')}
                            onKeyDown={(e) => handlePinKeyDown(e, index, 'pin')}
                            onPaste={(e) => handlePinPaste(e, 'pin')}
                            autoComplete="off"
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2 block text-center">
                        Confirm PIN
                      </label>
                      <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-[260px] mx-auto">
                        {Array.from({ length: DEVICE_PIN_LENGTH }).map((_, index) => (
                          <input
                            key={`reset-confirm-pin-${index}`}
                            ref={(el) => {
                              if (el) confirmPinInputsRef.current[index] = el;
                            }}
                            type="password"
                            inputMode="numeric"
                            maxLength={1}
                            className="h-12 w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-center text-lg font-bold text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 focus:border-[#5B2D6E]"
                            value={confirmPinArray[index] || ''}
                            onChange={(e) => handlePinBoxChange(e.target.value, index, 'confirm')}
                            onKeyDown={(e) => handlePinKeyDown(e, index, 'confirm')}
                            onPaste={(e) => handlePinPaste(e, 'confirm')}
                            autoComplete="off"
                          />
                        ))}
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
                      disabled={loading || forgotDeliveryStatus !== 'sent'}
                      style={{ color: '#ffffff' }}
                      className="w-full h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <span>{loading ? 'Resetting…' : 'Reset PIN'}</span>
                      {!loading && <ArrowRight className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        clearMessages();
                      }}
                      className="w-full text-xs text-neutral-500 dark:text-neutral-400 cursor-pointer text-center"
                    >
                      Change email or mobile
                    </button>
                    <button
                      type="button"
                      onClick={backToSignIn}
                      className="w-full text-xs text-[#5B2D6E] dark:text-purple-400 font-bold cursor-pointer text-center"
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
