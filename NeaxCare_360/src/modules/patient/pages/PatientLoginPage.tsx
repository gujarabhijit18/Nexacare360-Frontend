import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import type { PortalLanguage } from '../types';
import { loginApi, sendOtpApi, forgotPasswordApi, resetPasswordApi, getApiErrorMessage, getMeApi } from '@/api/api';
import { LoginHeroPanel, NexaCareBrandLogo } from './patient-login/LoginHeroPanel';
import { PatientLoginFormCard } from './patient-login/PatientLoginFormCard';
import type { LoginMethod } from './patient-login/PatientLoginFormCard';
import { EMAIL_REGEX, OTP_LENGTH, OTP_RESEND_SECONDS } from './patient-login/assets';


function getLoginErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return getApiErrorMessage(err);
}

type LoginUserRecord = {
  is_active?: boolean;
  role_name?: string;
  role?: string;
  user_type?: string;
  hospital_id?: string | number;
  hospital_name?: string;
  hospital?: { name?: string };
};

type LoginResponsePayload = {
  success?: boolean;
  message?: string;
  access_token?: string;
  refresh_token?: string;
  token?: string;
  role?: string;
  user_type?: string;
  hospital_id?: string | number;
  hospital_name?: string;
  hospital?: { name?: string };
  user?: LoginUserRecord;
  data?: LoginResponsePayload;
};

type PatientOtpPayload = Parameters<typeof sendOtpApi>[0] & {
  user_type: 'patient';
};

function getSavedRememberEmail(): string {
  try {
    return localStorage.getItem('nexacare_remember_email') ?? '';
  } catch {
    return '';
  }
}

const LANGUAGE_OPTIONS: Array<{ value: PortalLanguage; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिंदी (Hindi)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
];

export function PatientLoginPage() {
  const navigate = useNavigate();
  const { isLoggedIn, isGuest, selectedPatientId, commitLoginSession, language, setLanguage } =
    usePatientPortal();

  const [authView, setAuthView] = useState<'signin' | 'forgot'>('signin');
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);

  const [email, setEmail] = useState(() => getSavedRememberEmail());
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('email-password');
  const [otpSent, setOtpSent] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [rememberMe, setRememberMe] = useState(() => Boolean(getSavedRememberEmail()));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const otpInputsRef = useRef<HTMLInputElement[]>([]);
  const [otpArray, setOtpArray] = useState<string[]>(Array(OTP_LENGTH).fill(''));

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

  useEffect(() => {
    if (!otpSent) return;
    const focusTimer = window.setTimeout(() => {
      otpInputsRef.current[0]?.focus();
    }, 50);
    return () => window.clearTimeout(focusTimer);
  }, [otpSent]);

  const activateOtpSession = useCallback(() => {
    setOtpArray(Array(OTP_LENGTH).fill(''));
    setOtp('');
    setResendSeconds(OTP_RESEND_SECONDS);
    setOtpSent(true);
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setResendSeconds((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const clearMessages = () => {
    setError('');
    setSuccessMessage('');
  };

  const resetOtpState = useCallback(() => {
    setOtpSent(false);
    setOtp('');
    setOtpArray(Array(OTP_LENGTH).fill(''));
    setResendSeconds(0);
  }, []);

  const onLoginMethodChange = (method: LoginMethod) => {
    setLoginMethod(method);
    clearMessages();
    resetOtpState();
  };

  const openForgotPassword = () => {
    setAuthView('forgot');
    setForgotStep(1);
    resetOtpState();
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

  const validateEmail = (trimmed: string): boolean => {
    if (!trimmed) {
      setError('Please enter your email.');
      return false;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Please enter a valid email address.');
      return false;
    }
    return true;
  };

  const sendLoginOtpEmail = async () => {
    const payload: PatientOtpPayload = { email: email.trim(), user_type: 'patient' };
    const response = await sendOtpApi(payload);
    if (response?.success) return true;
    setError(response?.message || 'Failed to send OTP');
    return false;
  };

  const sendLoginOtpPhone = async () => {
    const digitsOnly = phone.trim().replace(/\D/g, '');
    if (!digitsOnly) {
      setError('Please enter your mobile number.');
      return false;
    }
    if (digitsOnly.length !== 10) {
      setError('Please enter a valid mobile number.');
      return false;
    }
    const payload: PatientOtpPayload = { phone: digitsOnly, user_type: 'patient' };
    const response = await sendOtpApi(payload);
    if (response?.success) return true;
    setError(response?.message || 'Failed to send OTP');
    return false;
  };

  const performLogin = async (otpOverride?: string): Promise<LoginResponsePayload> => {
    const payload: Record<string, string> = {
      login_type: 'PATIENT',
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
    return (await loginApi(payload)) as unknown as LoginResponsePayload;
  };

  const finishLogin = async (trimmedEmail: string, trimmedPhone: string) => {
    try {
      const response = await performLogin();
      if (!response || !response.success) {
        setError(response?.message || 'Login failed.');
        return;
      }

      // Check account status if user data is provided
      if (response?.data?.user?.is_active === false) {
        setError('Your patient account is inactive. Please contact support.');
        return;
      }

      const accessToken =
        response?.data?.access_token || response?.access_token || response?.data?.token || response?.token;

      if (!accessToken) {
        setError('Access token was not provided by server.');
        return;
      }

      // Resolve role prioritizing canonical backend response fields
      let extractedRole: string | null = null;
      const roleCandidates = [
        response?.data?.role,
        response?.data?.user?.role_name,
        response?.data?.user?.role,
        response?.role,
        response?.user?.role_name,
        response?.user?.role,
        response?.data?.user?.user_type,
        response?.user?.user_type,
        response?.data?.user_type,
        response?.user_type,
      ];

      for (const cand of roleCandidates) {
        if (typeof cand === 'string' && cand.trim()) {
          extractedRole = cand.trim();
          break;
        }
      }

      // Optional profile check if role missing from login response
      if (!extractedRole) {
        try {
          const meRes = (await getMeApi(accessToken)) as unknown as {
            data?: LoginUserRecord & { data?: LoginUserRecord };
          } & LoginUserRecord;
          const profile = meRes?.data || meRes;
          if (profile) {
            const apiRole =
              profile.role_name ||
              profile.role ||
              profile.user_type ||
              profile.data?.role_name ||
              profile.data?.role ||
              profile.data?.user_type;
            if (typeof apiRole === 'string' && apiRole.trim()) {
              extractedRole = apiRole.trim();
            }
          }
        } catch (e) {
          console.error('Failed to fetch user profile for role check', e);
        }
      }

      // Fallback: check JWT token payload
      if (!extractedRole) {
        try {
          const payloadBase64 = accessToken.split('.')[1];
          if (payloadBase64) {
            const decodedPayload = JSON.parse(atob(payloadBase64));
            const tokenRole = decodedPayload.role_name || decodedPayload.role || decodedPayload.user_type;
            if (typeof tokenRole === 'string' && tokenRole.trim()) {
              extractedRole = tokenRole.trim();
            }
          }
        } catch (e) {
          console.error('Failed to decode token for role check', e);
        }
      }

      const normalizedRole = extractedRole ? extractedRole.trim().toLowerCase().replace(/[\s_-]+/g, '') : '';

      // Requirement 5 & 6: Allow access only when authenticated role is patient.
      // If organization role is returned, reject session, clear invalid auth state, and display error.
      if (!normalizedRole || normalizedRole !== 'patient') {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        sessionStorage.removeItem('nexacare_patient_portal_session');
        sessionStorage.removeItem('nexacare_patient_auth');

        const orgRoles = [
          'admin', 'hospitaladmin', 'doctor', 'nurse', 'reception', 'receptionist',
          'accountant', 'pharmacy', 'pharmacist', 'lab', 'labtechnician', 'housekeeping', 'radiology'
        ];

        if (orgRoles.includes(normalizedRole)) {
          setError('Access denied. Staff and organization accounts cannot access the patient portal. Please use the Staff Login page.');
        } else if (!normalizedRole) {
          setError('Unable to verify user role from server response. Access denied.');
        } else {
          setError(`Access denied. Role '${extractedRole}' is not authorized to access the Patient Portal.`);
        }
        return;
      }

      // Save refresh token if provided
      const refreshToken = response?.data?.refresh_token || response?.refresh_token;
      if (refreshToken) {
        localStorage.setItem('refresh_token', refreshToken);
      }

      setSuccessMessage(response?.message || 'Login successful');
      const identifier = loginMethod.includes('email') ? trimmedEmail : trimmedPhone.replace(/\D/g, '');
      if (rememberMe && trimmedEmail) {
        localStorage.setItem('nexacare_remember_email', trimmedEmail);
      } else if (!rememberMe) {
        localStorage.removeItem('nexacare_remember_email');
      }

      const userRecord = response?.data?.user || response?.user || {};
      const loginHospitalId =
        userRecord?.hospital_id ??
        response?.data?.hospital_id ??
        response?.hospital_id ??
        '';
      const loginHospitalName =
        userRecord?.hospital?.name ||
        userRecord?.hospital_name ||
        response?.data?.hospital?.name ||
        response?.data?.hospital_name ||
        '';

      await commitLoginSession(accessToken, identifier, {
        hospitalId: loginHospitalId ? String(loginHospitalId) : undefined,
        hospitalName: typeof loginHospitalName === 'string' ? loginHospitalName.trim() : undefined,
      });
    } catch (err) {
      setError(getLoginErrorMessage(err));
    }
  };

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    clearMessages();
    const trimmedEmail = email.trim();
    if (!validateEmail(trimmedEmail)) {
      setLoading(false);
      return;
    }
    if (!password.trim()) {
      setError('Please enter your password.');
      setLoading(false);
      return;
    }
    await finishLogin(trimmedEmail, phone);
    setLoading(false);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    clearMessages();
    try {
      if (loginMethod === 'email-otp') {
        if (!validateEmail(email.trim())) {
          setLoading(false);
          return;
        }
        const sent = await sendLoginOtpEmail();
        if (sent) {
          activateOtpSession();
          setSuccessMessage('OTP sent to your email.');
        }
      } else {
        const sent = await sendLoginOtpPhone();
        if (sent) {
          activateOtpSession();
          setSuccessMessage('OTP sent to your mobile number.');
        }
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    clearMessages();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    if (!otp.trim()) {
      setError('Please enter the OTP.');
      setLoading(false);
      return;
    }
    if (otp.trim().replace(/\D/g, '').length !== OTP_LENGTH) {
      setError('Invalid OTP. Please try again.');
      setLoading(false);
      return;
    }
    await finishLogin(trimmedEmail, trimmedPhone);
    setLoading(false);
  };

  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    clearMessages();
    if (!validateEmail(email.trim())) {
      setLoading(false);
      return;
    }
    try {
      const response = (await forgotPasswordApi({ email: email.trim(), user_type: 'patient' })) as {
        success?: boolean;
        message?: string;
      };
      if (response?.success) {
        setSuccessMessage('OTP sent successfully to your email.');
        setForgotStep(2);
      } else {
        setError(response?.message || 'Failed to send OTP.');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotResendOtp = async () => {
    setLoading(true);
    clearMessages();
    try {
      const response = (await forgotPasswordApi({ email: email.trim(), user_type: 'patient' })) as {
        success?: boolean;
        message?: string;
      };
      if (response?.success) {
        setSuccessMessage('OTP resent successfully.');
      } else {
        setError(response?.message || 'Failed to resend OTP.');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    clearMessages();
    if (!forgotOtp || forgotOtp.length !== OTP_LENGTH) {
      setError('Please enter a valid 6-digit OTP.');
      setLoading(false);
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      setLoading(false);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }
    try {
      const response = (await resetPasswordApi({
        email: email.trim(),
        otp: forgotOtp,
        new_password: newPassword,
        user_type: 'patient',
      })) as { success?: boolean; message?: string };
      if (response?.success) {
        setSuccessMessage('Password reset successfully. You can now sign in.');
        setTimeout(() => {
          backToSignIn();
        }, 2000);
      } else {
        setError(response?.message || 'Failed to reset password.');
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0) return;
    setLoading(true);
    clearMessages();
    try {
      let sent = false;
      if (loginMethod === 'email-otp') {
        sent = await sendLoginOtpEmail();
      } else {
        sent = await sendLoginOtpPhone();
      }
      if (sent) {
        setSuccessMessage('OTP resent successfully.');
        setResendSeconds(OTP_RESEND_SECONDS);
      }
    } catch (err) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOtpBoxChange = (val: string, index: number) => {
    if (!/^[0-9]*$/.test(val)) return;
    const newOtp = [...otpArray];
    newOtp[index] = val;
    setOtpArray(newOtp);
    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);
    if (val && index < OTP_LENGTH - 1) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      if (!otpArray[index] && index > 0) {
        otpInputsRef.current[index - 1]?.focus();
        const newOtp = [...otpArray];
        newOtp[index - 1] = '';
        setOtpArray(newOtp);
        setOtp(newOtp.join(''));
      } else {
        const newOtp = [...otpArray];
        newOtp[index] = '';
        setOtpArray(newOtp);
        setOtp(newOtp.join(''));
      }
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (pasteData.length === 0) return;
    const newOtp = [...otpArray];
    for (let i = 0; i < OTP_LENGTH; i++) {
      if (pasteData[i]) newOtp[i] = pasteData[i];
    }
    setOtpArray(newOtp);
    setOtp(newOtp.join(''));
    const nextFocusIndex = Math.min(pasteData.length, OTP_LENGTH - 1);
    otpInputsRef.current[nextFocusIndex]?.focus();
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#F2F7FF] font-sans text-[#102A56]">
      {/* Full-Page Atmospheric Sky & Seamless Bottom-Left Hospital Backdrop (Desktop) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        {/* Base soft sky-blue daylight gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#F4F9FF] via-[#EDF5FF] to-[#E5F0FF]" />

        {/* Subtle desktop full-bleed hospital building rising smoothly from bottom-left */}
        <div className="hidden lg:block absolute bottom-0 left-0 h-[54%] w-[58%] max-w-[1380px] overflow-hidden">
          <img
            src="/images/nexacare-hospital-building.jpg"
            alt=""
            className="h-full w-full object-cover object-[38%_55%]"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith('/hospital_login_bg.png')) {
                target.src = '/hospital_login_bg.png';
              }
            }}
          />
          {/* Seamless top sky fade into #F2F7FF */}
          <div className="absolute inset-x-0 top-0 h-[44%] bg-gradient-to-b from-[#EFF6FF] via-[#EFF6FF]/78 to-transparent" />
          {/* Seamless right edge fade behind the login card */}
          <div className="absolute inset-y-0 right-0 w-[30%] bg-gradient-to-l from-[#ECF4FF] via-[#ECF4FF]/70 to-transparent" />
          {/* Soft green sunlit foliage accents along bottom-left corner */}
          <div className="absolute -bottom-8 -left-10 h-28 w-64 rounded-full bg-emerald-700/25 blur-xl" />
        </div>

        {/* Soft blurred greenery accent on far bottom-right edge */}
        <div className="hidden lg:block absolute -bottom-10 -right-8 h-44 w-44 rounded-full bg-emerald-600/[0.08] blur-2xl" />
      </div>

      {/* Main Full-Width Showcase Container */}
      <main className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[1440px] 2xl:max-w-[1520px] flex-col justify-between px-3.5 py-4 min-[375px]:px-4 sm:px-7 md:px-10 lg:px-8 xl:px-14 lg:py-5">
        {/* Mobile & Tablet Top Bar: Brand + Language Selector */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 lg:hidden">
          <div className="min-w-0">
            <NexaCareBrandLogo />
          </div>
          <label className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE7F7] bg-white px-2.5 py-1.5 min-[375px]:px-3 text-[12.5px] font-semibold text-[#102A56] shadow-xs">
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#526580]" aria-hidden />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as PortalLanguage)}
              aria-label="Language"
              className="max-w-[104px] min-[375px]:max-w-none bg-transparent pr-0.5 text-[12.5px] font-semibold text-[#102A56] outline-none cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Mobile & Tablet Compact Headline */}
        <div className="mx-auto mb-4 w-full max-w-[660px] lg:hidden">
          <LoginHeroPanel compactMobile />
        </div>

        {/* Desktop 2-Column Horizontal Layout (44% Left Branding | 54% Right Unified Card) */}
        <div className="mx-auto my-auto flex w-full max-w-[660px] flex-col gap-6 lg:max-w-none lg:flex-row lg:items-stretch lg:justify-between lg:gap-7 xl:gap-12">
          {/* Left Branding Panel (renders below login on mobile/tablet, left 44% on desktop) */}
          <div className="order-2 w-full min-w-0 lg:order-1 lg:w-[44%]">
            <LoginHeroPanel />
          </div>

          {/* Right Unified Login Card Column (54% on desktop) */}
          <div className="order-1 flex w-full min-w-0 flex-col justify-between lg:order-2 lg:w-[54%]">
            {/* Desktop Top-Right Language Selector */}
            <div className="mb-3 hidden justify-end lg:flex">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#DCE7F7] bg-white/95 px-3.5 py-2 text-[13px] font-semibold text-[#102A56] shadow-xs backdrop-blur-xs transition-colors hover:border-[#BFD3EE]">
                <Globe className="h-4 w-4 text-[#526580]" aria-hidden />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as PortalLanguage)}
                  aria-label="Language"
                  className="bg-transparent pr-1 text-[13px] font-semibold text-[#102A56] outline-none cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <PatientLoginFormCard
              authView={authView}
              forgotStep={forgotStep}
              loginMethod={loginMethod}
              onLoginMethodChange={onLoginMethodChange}
              email={email}
              setEmail={setEmail}
              phone={phone}
              setPhone={setPhone}
              password={password}
              setPassword={setPassword}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              rememberMe={rememberMe}
              setRememberMe={setRememberMe}
              otpSent={otpSent}
              otpArray={otpArray}
              otpInputsRef={otpInputsRef}
              handleOtpBoxChange={handleOtpBoxChange}
              handleOtpKeyDown={handleOtpKeyDown}
              handleOtpPaste={handleOtpPaste}
              resendSeconds={resendSeconds}
              forgotOtp={forgotOtp}
              setForgotOtp={setForgotOtp}
              newPassword={newPassword}
              setNewPassword={setNewPassword}
              confirmPassword={confirmPassword}
              setConfirmPassword={setConfirmPassword}
              showNewPassword={showNewPassword}
              setShowNewPassword={setShowNewPassword}
              showConfirmPassword={showConfirmPassword}
              setShowConfirmPassword={setShowConfirmPassword}
              error={error}
              successMessage={successMessage}
              loading={loading}
              onEmailPasswordLogin={handleEmailPasswordLogin}
              onSendOtp={handleSendOtp}
              onVerifyLogin={handleVerifyLogin}
              handleForgotSendOtp={handleForgotSendOtp}
              handleResetPassword={handleResetPassword}
              handleForgotResendOtp={handleForgotResendOtp}
              handleResendOtp={handleResendOtp}
              openForgotPassword={openForgotPassword}
              backToSignIn={backToSignIn}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
