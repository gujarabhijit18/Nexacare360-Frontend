import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  Headset,
  Heart,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  ShieldPlus,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { OTP_LENGTH, PATIENT_LOGIN_SUPPORT } from './assets';
import { usePatientPortal } from '../../context/PatientPortalContext';
import { translations } from '../../data/translations';
import { PinLogin } from '@/components/login/PinLogin';
import { DEVICE_PIN_LENGTH } from '@/offline/devicePin';
import type { UnlockedOfflineSession, VerifiedAuthProfile } from '@/offline/offlineAuthTypes';

export type LoginMethod = 'email-password' | 'email-otp' | 'phone-otp';
export type LoginAuthView = 'signin' | 'pin' | 'set-pin' | 'forgot' | 'forgot-pin';

export type PatientLoginFormCardProps = {
  authView: LoginAuthView;
  forgotStep: 1 | 2;
  loginMethod: LoginMethod;
  onLoginMethodChange: (m: LoginMethod) => void;
  email: string;
  setEmail: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  rememberMe: boolean;
  setRememberMe: (v: boolean) => void;
  otpSent: boolean;
  otpArray: string[];
  otpInputsRef: React.MutableRefObject<HTMLInputElement[]>;
  handleOtpBoxChange: (val: string, index: number) => void;
  handleOtpKeyDown: (e: React.KeyboardEvent<HTMLInputElement>, index: number) => void;
  handleOtpPaste: (e: React.ClipboardEvent<HTMLInputElement>) => void;
  resendSeconds: number;
  forgotOtp: string;
  setForgotOtp: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  showNewPassword: boolean;
  setShowNewPassword: (v: boolean) => void;
  showConfirmPassword: boolean;
  setShowConfirmPassword: (v: boolean) => void;
  pinArray: string[];
  confirmPinArray: string[];
  pinInputsRef: React.MutableRefObject<HTMLInputElement[]>;
  confirmPinInputsRef: React.MutableRefObject<HTMLInputElement[]>;
  handlePinBoxChange: (val: string, index: number, which: 'pin' | 'confirm') => void;
  handlePinKeyDown: (e: React.KeyboardEvent<HTMLInputElement>, index: number, which: 'pin' | 'confirm') => void;
  handlePinPaste: (e: React.ClipboardEvent<HTMLInputElement>, which: 'pin' | 'confirm') => void;
  canSkipPinSetup: boolean;
  onPinLoginResponse: (response: unknown, email: string, phone: string) => Promise<void>;
  onPinOfflineUnlock: (profile: VerifiedAuthProfile, session?: UnlockedOfflineSession) => Promise<void>;
  onSaveDevicePin: (e: React.FormEvent) => void;
  onSkipDevicePin: () => void;
  onOpenPinLogin: () => void;
  onOpenForgotPin: () => void;
  onForgotSendPinOtp: (e: React.FormEvent) => void;
  onForgotResendPinOtp: () => void;
  onResetPin: (e: React.FormEvent) => void;
  error: string;
  successMessage: string;
  loading: boolean;
  onEmailPasswordLogin: (e: React.FormEvent) => void;
  onSendOtp: (e: React.FormEvent) => void;
  onVerifyLogin: (e: React.FormEvent) => void;
  handleForgotSendOtp: (e: React.FormEvent) => void;
  handleResetPassword: (e: React.FormEvent) => void;
  handleForgotResendOtp: () => void;
  handleResendOtp: () => void;
  openForgotPassword: () => void;
  backToSignIn: () => void;
};

const INPUT_CLASS =
  'h-11 sm:h-[50px] w-full min-w-0 rounded-xl border border-[#DCE6F5] bg-[#F8FAFD] pl-10 sm:pl-11 pr-4 text-[14px] sm:text-[14.5px] font-medium text-[#102A56] placeholder:text-[#7D8FA6] outline-none transition-all duration-200 hover:border-[#BFD3EE] focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10';

const READONLY_INPUT_CLASS =
  'h-11 sm:h-[50px] w-full min-w-0 rounded-xl border border-[#DCE6F5] bg-[#EEF3FA] pl-10 sm:pl-11 pr-4 text-[14px] sm:text-[14.5px] font-medium text-[#3B5272] outline-none cursor-default';

const PRIMARY_BTN_CLASS =
  'group flex h-11 sm:h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0866E8] px-4 sm:px-5 text-[14.5px] sm:text-[15px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(8,102,232,0.5)] transition-all duration-200 hover:bg-[#0756C4] hover:shadow-[0_12px_24px_-6px_rgba(8,102,232,0.55)] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer';

const TABS = [
  {
    id: 'email-password' as const,
    label: 'Email & Password',
    shortLabel: 'Password',
    icon: Mail,
    iconColor: 'text-[#0866E8]',
    activeBg: 'bg-[#EBF3FF]/90 text-[#0866E8]',
    activeBar: 'bg-[#0866E8]',
  },
  {
    id: 'email-otp' as const,
    label: 'Email OTP',
    shortLabel: 'Email OTP',
    icon: MailCheck,
    iconColor: 'text-[#16A34A]',
    activeBg: 'bg-emerald-50/90 text-emerald-700',
    activeBar: 'bg-[#16A34A]',
  },
  {
    id: 'phone-otp' as const,
    label: 'Mobile OTP',
    shortLabel: 'Mobile OTP',
    icon: Smartphone,
    iconColor: 'text-[#7C3AED]',
    activeBg: 'bg-violet-50/90 text-violet-700',
    activeBar: 'bg-[#7C3AED]',
  },
];

const SECURITY_INDICATORS = [
  {
    icon: Lock,
    title: 'Secure',
    subtitle: 'SSL Encrypted',
    iconBg: 'bg-[#EBF3FF] text-[#0866E8]',
  },
  {
    icon: ShieldCheck,
    title: 'Verified',
    subtitle: '100% Safe',
    iconBg: 'bg-emerald-50 text-emerald-600',
  },
  {
    icon: Headset,
    title: '24/7 Support',
    subtitle: "We're Here",
    iconBg: 'bg-[#EBF3FF] text-[#0866E8]',
  },
  {
    icon: UserCheck,
    title: 'Easy Access',
    subtitle: 'Anytime, Anywhere',
    iconBg: 'bg-[#EBF3FF] text-[#0866E8]',
  },
] as const;

function formatOtpErrorMessage(rawError: string, isOtpVerifyStage: boolean): string {
  const trimmed = rawError.trim();
  if (!trimmed) return '';
  if (!isOtpVerifyStage) return trimmed;

  if (
    /^(login failed\.?|invalid credentials\.?|unauthorized\.?|bad request\.?|request failed with status code (400|401|422)\.?|validation error \(422\) returned by api server\.?)$/i.test(
      trimmed
    )
  ) {
    return 'Wrong OTP entered. Please check the 6-digit OTP and try again.';
  }

  if (/^(invalid|wrong|incorrect)\s*otp\.?(\s*please try again\.?)?$/i.test(trimmed)) {
    return 'Invalid OTP entered. Please check the 6-digit code and try again.';
  }

  return trimmed;
}

function MessageAlerts({ successMessage, error }: { successMessage: string; error: string }) {
  const hasMessage = Boolean(successMessage || error);
  return (
    <AnimatePresence initial={false}>
      {hasMessage && (
        <motion.div
          key={error ? `error-${error}` : `success-${successMessage}`}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden space-y-2"
        >
          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[13px] font-medium text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
              <span className="min-w-0 break-words">{successMessage}</span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[13px] font-semibold text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function OtpInputs({
  otpArray,
  otpInputsRef,
  handleOtpBoxChange,
  handleOtpKeyDown,
  handleOtpPaste,
  disabled,
  hasError,
}: Pick<
  PatientLoginFormCardProps,
  'otpArray' | 'otpInputsRef' | 'handleOtpBoxChange' | 'handleOtpKeyDown' | 'handleOtpPaste'
> & { disabled?: boolean; hasError?: boolean }) {
  return (
    <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
      {Array.from({ length: OTP_LENGTH }).map((_, index) => {
        const digit = otpArray[index] || '';
        const boxStateClass = hasError
          ? 'border-rose-400 bg-rose-50/70 text-rose-700 ring-2 ring-rose-500/15 focus:border-rose-500 focus:bg-white'
          : digit
            ? 'border-[#0866E8] bg-[#EBF3FF] text-[#0866E8] ring-2 ring-[#0866E8]/15'
            : 'border-[#DCE6F5] bg-[#F8FAFD] text-[#102A56] hover:border-[#BFD3EE] focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10';

        return (
          <input
            key={index}
            ref={(el) => {
              if (el) otpInputsRef.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            disabled={disabled}
            aria-invalid={hasError || undefined}
            aria-label={`OTP digit ${index + 1}`}
            className={`h-10 min-[375px]:h-11 sm:h-12 min-w-0 w-full rounded-xl border text-center text-[15px] sm:text-[18px] font-extrabold outline-none transition-all duration-200 disabled:opacity-70 disabled:cursor-wait ${boxStateClass}`}
            value={digit}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const cleanVal = e.target.value.replace(/\D/g, '');
              handleOtpBoxChange(cleanVal ? cleanVal.slice(-1) : '', index);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' && index > 0) {
                e.preventDefault();
                otpInputsRef.current[index - 1]?.focus();
                return;
              }
              if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
                e.preventDefault();
                otpInputsRef.current[index + 1]?.focus();
                return;
              }
              handleOtpKeyDown(e, index);
            }}
            onPaste={handleOtpPaste}
          />
        );
      })}
    </div>
  );
}

function PinBoxes({
  which,
  values,
  inputsRef,
  onBoxChange,
  onBoxKeyDown,
  onBoxPaste,
  keyPrefix,
}: {
  which: 'pin' | 'confirm';
  values: string[];
  inputsRef: React.MutableRefObject<HTMLInputElement[]>;
  onBoxChange: (val: string, index: number, which: 'pin' | 'confirm') => void;
  onBoxKeyDown: (e: React.KeyboardEvent<HTMLInputElement>, index: number, which: 'pin' | 'confirm') => void;
  onBoxPaste: (e: React.ClipboardEvent<HTMLInputElement>, which: 'pin' | 'confirm') => void;
  keyPrefix: string;
}) {
  return (
    <div className="grid grid-cols-4 gap-2.5 max-w-[260px] mx-auto">
      {Array.from({ length: DEVICE_PIN_LENGTH }).map((_, index) => (
        <input
          key={`${keyPrefix}-${index}`}
          ref={(el) => {
            if (el) inputsRef.current[index] = el;
          }}
          type="password"
          inputMode="numeric"
          maxLength={4}
          aria-label={`${which === 'pin' ? 'PIN' : 'Confirm PIN'} digit ${index + 1}`}
          className="h-12 w-full rounded-xl border border-[#DCE6F5] bg-[#F8FAFD] text-center text-lg font-extrabold text-[#102A56] outline-none transition-all hover:border-[#BFD3EE] focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10"
          value={values[index] || ''}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => onBoxChange(e.target.value, index, which)}
          onKeyDown={(e) => onBoxKeyDown(e, index, which)}
          onPaste={(e) => onBoxPaste(e, which)}
          autoComplete="off"
        />
      ))}
    </div>
  );
}

export function PatientLoginFormCard(props: PatientLoginFormCardProps) {
  const reduceMotion = useReducedMotion();
  const { language } = usePatientPortal();
  const t = translations[language] ?? translations.en;

  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    if (!legalModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalModal]);

  const {
    authView,
    forgotStep,
    loginMethod,
    onLoginMethodChange,
    email,
    setEmail,
    phone,
    setPhone,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    rememberMe,
    setRememberMe,
    otpSent,
    otpArray,
    otpInputsRef,
    handleOtpBoxChange,
    handleOtpKeyDown,
    handleOtpPaste,
    resendSeconds,
    forgotOtp,
    setForgotOtp,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showNewPassword,
    setShowNewPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    pinArray,
    confirmPinArray,
    pinInputsRef,
    confirmPinInputsRef,
    handlePinBoxChange,
    handlePinKeyDown,
    handlePinPaste,
    canSkipPinSetup,
    onPinLoginResponse,
    onPinOfflineUnlock,
    onSaveDevicePin,
    onSkipDevicePin,
    onOpenPinLogin,
    onOpenForgotPin,
    onForgotSendPinOtp,
    onForgotResendPinOtp,
    onResetPin,
    error,
    successMessage,
    loading,
    onEmailPasswordLogin,
    onSendOtp,
    onVerifyLogin,
    handleForgotSendOtp,
    handleResetPassword,
    handleForgotResendOtp,
    handleResendOtp,
    openForgotPassword,
    backToSignIn,
  } = props;

  const isOtpMode = loginMethod === 'email-otp' || loginMethod === 'phone-otp';
  const otpDigits = otpArray.join('').replace(/\D/g, '');
  const isOtpComplete = otpDigits.length === OTP_LENGTH;

  const lastSubmittedOtpRef = useRef<string>('');
  const wasVerifyingRef = useRef<boolean>(false);
  const prevLoadingRef = useRef<boolean>(false);
  const autoFocusedForSentRef = useRef<boolean>(false);

  useEffect(() => {
    if (authView !== 'signin' || !isOtpMode || !otpSent) {
      autoFocusedForSentRef.current = false;
      lastSubmittedOtpRef.current = '';
      wasVerifyingRef.current = false;
      return;
    }
    if (!loading && !autoFocusedForSentRef.current) {
      autoFocusedForSentRef.current = true;
      const timer = window.setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [authView, isOtpMode, otpSent, loading, otpInputsRef]);

  useEffect(() => {
    const wasLoading = prevLoadingRef.current;
    prevLoadingRef.current = loading;

    if (authView !== 'signin' || !isOtpMode || !otpSent) return;
    if (wasLoading && !loading && wasVerifyingRef.current) {
      wasVerifyingRef.current = false;
      if (error) {
        const timer = window.setTimeout(() => {
          const lastInput = otpInputsRef.current[OTP_LENGTH - 1];
          lastInput?.focus();
          lastInput?.select();
        }, 50);
        return () => window.clearTimeout(timer);
      }
    }
  }, [authView, isOtpMode, otpSent, loading, error, otpInputsRef]);

  useEffect(() => {
    if (authView !== 'signin' || !isOtpMode || !otpSent) return;

    if (!isOtpComplete) {
      lastSubmittedOtpRef.current = '';
      return;
    }

    if (loading) return;
    if (lastSubmittedOtpRef.current === otpDigits) return;

    lastSubmittedOtpRef.current = otpDigits;
    wasVerifyingRef.current = true;
    onVerifyLogin({ preventDefault: () => {} } as React.FormEvent);
  }, [authView, isOtpMode, otpSent, isOtpComplete, otpDigits, loading, onVerifyLogin]);

  const handleUnifiedSubmit = (e: React.FormEvent) => {
    if (loginMethod === 'email-password') {
      onEmailPasswordLogin(e);
      return;
    }
    if (otpSent) {
      lastSubmittedOtpRef.current = otpDigits;
      wasVerifyingRef.current = true;
      onVerifyLogin(e);
      return;
    }
    onSendOtp(e);
  };

  const handleOtpPasteWithReset = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedDigits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (pastedDigits.length > 0) {
      lastSubmittedOtpRef.current = '';
    }
    handleOtpPaste(e);
  };

  const handleResendOtpClick = () => {
    lastSubmittedOtpRef.current = otpDigits;
    wasVerifyingRef.current = false;
    handleResendOtp();
    window.setTimeout(() => {
      otpInputsRef.current[0]?.focus();
    }, 60);
  };

  const displayedError = isOtpMode && otpSent ? formatOtpErrorMessage(error, true) : error;

  return (
    <>
      <article
        className="flex w-full min-w-0 flex-1 flex-col justify-between rounded-[20px] sm:rounded-[24px] border border-[#E2ECFA] bg-white px-4 py-5 min-[375px]:px-5 min-[375px]:py-6 sm:px-9 sm:py-8 lg:px-8 lg:py-7 xl:px-10 xl:py-9 lg:min-h-[min(690px,calc(100dvh-108px))] shadow-[0_22px_60px_-16px_rgba(16,42,86,0.11)]"
        aria-labelledby="patient-login-title"
      >
        <AnimatePresence mode="wait">
          {authView === 'signin' ? (
            <motion.div
              key="signin"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="flex flex-1 flex-col justify-center min-w-0"
            >
              {/* Card Top Header */}
              <header className="text-center">
                <div className="mx-auto mb-3 sm:mb-4 flex h-12 w-12 sm:h-14 sm:w-14 xl:h-16 xl:w-16 items-center justify-center rounded-full border border-[#D4E6FF] bg-[#EBF3FF] shadow-xs">
                  <ShieldPlus className="h-6 w-6 sm:h-7 sm:w-7 xl:h-8 xl:w-8 text-[#0866E8]" strokeWidth={1.9} />
                </div>

                <h2
                  id="patient-login-title"
                  className="text-[clamp(21px,5.2vw,29px)] font-extrabold tracking-tight text-[#102A56] leading-tight"
                >
                  Welcome to <span className="text-[#0866E8]">NexaCare</span>
                </h2>
                <p className="mt-0.5 sm:mt-1 text-[13.5px] sm:text-[14.5px] font-medium text-[#526580]">
                  Patient Login
                </p>

                {/* Decorative Heart Divider */}
                <div className="mx-auto my-3 sm:my-4 flex max-w-[260px] sm:max-w-[300px] items-center gap-3" aria-hidden>
                  <span className="h-px flex-1 bg-[#E5EEFA]" />
                  <Heart className="h-3.5 w-3.5 fill-[#0866E8] text-[#0866E8]" />
                  <span className="h-px flex-1 bg-[#E5EEFA]" />
                </div>

                <p className="text-[12.5px] sm:text-[13.5px] font-medium text-[#5B6F8A]">
                  Choose your preferred way to login
                </p>
              </header>

              {/* Unified Single Form with 3 Horizontal Tabs */}
              <div className="mt-4 sm:mt-6 min-w-0">
                <div
                  className="grid grid-cols-3 overflow-hidden rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] divide-x divide-[#E3ECF8]"
                  role="tablist"
                  aria-label="Login method"
                >
                  {TABS.map(({ id, label, shortLabel, icon: Icon, iconColor, activeBg, activeBar }) => {
                    const active = loginMethod === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onLoginMethodChange(id)}
                        className={`relative flex min-w-0 items-center justify-center gap-1 sm:gap-1.5 px-1.5 py-2.5 min-[375px]:px-2 sm:px-2.5 sm:py-3.5 text-[clamp(11.2px,2.9vw,13.5px)] font-bold transition-colors duration-200 cursor-pointer ${
                          active
                            ? activeBg
                            : 'text-[#526580] hover:bg-white/70 hover:text-[#102A56]'
                        }`}
                      >
                        <Icon className={`hidden min-[360px]:inline h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ${iconColor}`} />
                        <span className="hidden sm:inline truncate">{label}</span>
                        <span className="inline sm:hidden truncate">{shortLabel}</span>
                        {active && (
                          <motion.span
                            layoutId="nexacareActiveTabLine"
                            className={`absolute inset-x-0 bottom-0 h-[2.5px] ${activeBar}`}
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleUnifiedSubmit} className="mt-4 sm:mt-5 space-y-3.5 sm:space-y-4">
                  {loginMethod === 'email-password' && (
                    <>
                      <div className="relative">
                        <label htmlFor="patient-email" className="sr-only">
                          Email Address
                        </label>
                        <Mail
                          className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                          aria-hidden
                        />
                        <input
                          id="patient-email"
                          type="email"
                          className={INPUT_CLASS}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Email Address"
                          autoComplete="email"
                        />
                      </div>

                      <div className="relative">
                        <label htmlFor="patient-password" className="sr-only">
                          Password
                        </label>
                        <Lock
                          className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                          aria-hidden
                        />
                        <input
                          id="patient-password"
                          type={showPassword ? 'text' : 'password'}
                          className={`${INPUT_CLASS} pr-11`}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password"
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7D8FA6] transition-colors hover:text-[#0866E8] cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-[17px] w-[17px]" /> : <Eye className="h-[17px] w-[17px]" />}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <label className="inline-flex cursor-pointer items-center gap-2 select-none text-[12.5px] font-medium text-[#526580] hover:text-[#102A56]">
                          <span className="relative flex h-4 w-4 items-center justify-center">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="peer sr-only"
                            />
                            <span className="flex h-4 w-4 items-center justify-center rounded border border-[#C6D5EB] bg-white transition-all peer-checked:border-[#0866E8] peer-checked:bg-[#0866E8] peer-focus-visible:ring-2 peer-focus-visible:ring-[#0866E8]/30">
                              {rememberMe && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                            </span>
                          </span>
                          <span>Remember me</span>
                        </label>

                        <button
                          type="button"
                          onClick={openForgotPassword}
                          className="text-[12.5px] font-semibold text-[#0866E8] transition-colors hover:text-[#0756C4] hover:underline underline-offset-4 cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                    </>
                  )}

                  {loginMethod === 'email-otp' && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="patient-email-otp" className="text-[12.5px] font-semibold text-[#102A56]">
                            Email Address
                          </label>
                          {otpSent && (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => onLoginMethodChange('email-otp')}
                              className="text-[12.5px] font-bold text-[#0866E8] hover:underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                            >
                              Change Email
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Mail
                            className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                            aria-hidden
                          />
                          <input
                            id="patient-email-otp"
                            type="email"
                            readOnly={otpSent}
                            className={otpSent ? READONLY_INPUT_CLASS : INPUT_CLASS}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Enter your email address"
                            autoComplete="email"
                          />
                        </div>
                      </div>

                      {otpSent && (
                        <div className="space-y-2.5 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[12.5px] font-semibold text-[#102A56]">
                              {t.otpLabel}
                            </label>
                            {loading ? (
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0866E8]">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                Verifying OTP...
                              </span>
                            ) : (
                              <span className="text-[11.5px] font-medium text-[#5B6F8A]">
                                6-digit verification code
                              </span>
                            )}
                          </div>

                          <motion.div
                            key={displayedError ? 'email-otp-error' : 'email-otp-ok'}
                            initial={false}
                            animate={
                              displayedError && !reduceMotion
                                ? { x: [0, -6, 6, -4, 4, 0] }
                                : { x: 0 }
                            }
                            transition={{ duration: 0.35 }}
                          >
                            <OtpInputs
                              otpArray={otpArray}
                              otpInputsRef={otpInputsRef}
                              handleOtpBoxChange={handleOtpBoxChange}
                              handleOtpKeyDown={handleOtpKeyDown}
                              handleOtpPaste={handleOtpPasteWithReset}
                              disabled={loading}
                              hasError={Boolean(displayedError)}
                            />
                          </motion.div>

                          <div className="text-center">
                            {resendSeconds > 0 ? (
                              <span className="text-[12.5px] font-medium text-[#5B6F8A]">
                                Resend OTP in{' '}
                                <span className="font-bold tabular-nums text-[#102A56]">
                                  {resendSeconds}s
                                </span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={handleResendOtpClick}
                                disabled={loading}
                                className="text-[12.5px] font-bold text-[#0866E8] hover:underline underline-offset-4 disabled:opacity-60 cursor-pointer"
                              >
                                Resend OTP
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {loginMethod === 'phone-otp' && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="patient-phone" className="text-[12.5px] font-semibold text-[#102A56]">
                            {t.phoneLabel}
                          </label>
                          {otpSent && (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => onLoginMethodChange('phone-otp')}
                              className="text-[12.5px] font-bold text-[#0866E8] hover:underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                            >
                              Change Number
                            </button>
                          )}
                        </div>

                        <div className="relative">
                          <Smartphone
                            className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                            aria-hidden
                          />
                          <input
                            id="patient-phone"
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            readOnly={otpSent}
                            className={otpSent ? READONLY_INPUT_CLASS : INPUT_CLASS}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="Enter 10-digit mobile number"
                            autoComplete="tel"
                          />
                        </div>
                      </div>

                      {otpSent && (
                        <div className="space-y-2.5 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[12.5px] font-semibold text-[#102A56]">
                              {t.otpLabel}
                            </label>
                            {loading ? (
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0866E8]">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                Verifying OTP...
                              </span>
                            ) : (
                              <span className="text-[11.5px] font-medium text-[#5B6F8A]">
                                6-digit verification code
                              </span>
                            )}
                          </div>

                          <motion.div
                            key={displayedError ? 'phone-otp-error' : 'phone-otp-ok'}
                            initial={false}
                            animate={
                              displayedError && !reduceMotion
                                ? { x: [0, -6, 6, -4, 4, 0] }
                                : { x: 0 }
                            }
                            transition={{ duration: 0.35 }}
                          >
                            <OtpInputs
                              otpArray={otpArray}
                              otpInputsRef={otpInputsRef}
                              handleOtpBoxChange={handleOtpBoxChange}
                              handleOtpKeyDown={handleOtpKeyDown}
                              handleOtpPaste={handleOtpPasteWithReset}
                              disabled={loading}
                              hasError={Boolean(displayedError)}
                            />
                          </motion.div>

                          <div className="text-center">
                            {resendSeconds > 0 ? (
                              <span className="text-[12.5px] font-medium text-[#5B6F8A]">
                                Resend OTP in{' '}
                                <span className="font-bold tabular-nums text-[#102A56]">
                                  {resendSeconds}s
                                </span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={handleResendOtpClick}
                                disabled={loading}
                                className="text-[12.5px] font-bold text-[#0866E8] hover:underline underline-offset-4 disabled:opacity-60 cursor-pointer"
                              >
                                Resend OTP
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <MessageAlerts successMessage={successMessage} error={displayedError} />

                  <button type="submit" disabled={loading} className={PRIMARY_BTN_CLASS}>
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {loginMethod === 'email-password'
                        ? loading
                          ? 'Signing In...'
                          : t.login
                        : otpSent
                          ? loading
                            ? 'Verifying OTP...'
                            : 'Verify OTP'
                          : loading
                            ? 'Sending OTP...'
                            : t.sendOtp}
                    </span>
                    {!loading && (
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPinLogin}
                    className="w-full text-[13px] font-bold text-[#0866E8] hover:text-[#0756C4] hover:underline underline-offset-4 cursor-pointer text-center pt-0.5"
                  >
                    Use PIN instead
                  </button>
                </form>
              </div>

              {/* Security Information Section */}
              <div className="mt-6 sm:mt-7">
                <div className="mb-3 sm:mb-4 flex items-center gap-3" aria-hidden>
                  <span className="h-px flex-1 bg-[#E5EEFA]" />
                  <span className="text-[11.5px] font-semibold text-[#7A8BA3]">
                    Protected Healthcare Portal
                  </span>
                  <span className="h-px flex-1 bg-[#E5EEFA]" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-x-2 gap-y-3 sm:gap-0 lg:gap-x-3 lg:gap-y-3 xl:gap-0 sm:divide-x lg:divide-x-0 xl:divide-x sm:divide-[#E6EEF9] rounded-2xl border border-[#E5EEFA] bg-[#FAFBFD] py-3.5 sm:py-4 px-2.5">
                  {SECURITY_INDICATORS.map(({ icon: Icon, title, subtitle, iconBg }) => (
                    <div
                      key={title}
                      className="flex items-center justify-start sm:justify-center lg:justify-start xl:justify-center gap-2 px-1 sm:px-2 min-w-0"
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconBg}`}
                      >
                        <Icon className="h-4 w-4" strokeWidth={2} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12.2px] font-bold leading-tight text-[#102A56] break-words xl:whitespace-nowrap">
                          {title}
                        </p>
                        <p className="text-[10.6px] font-medium leading-tight text-[#5B6F8A] break-words xl:whitespace-nowrap">
                          {subtitle}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : authView === 'pin' ? (
            <motion.div
              key="pin"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="flex flex-1 flex-col justify-center min-w-0"
            >
              <PinLogin
                portal="patient"
                loginType="PATIENT"
                variant="patient"
                embedded
                initialIdentity={email || phone}
                onLoginResponse={onPinLoginResponse}
                onOfflineUnlock={onPinOfflineUnlock}
                onForgotPin={onOpenForgotPin}
                onUseOtherMethod={backToSignIn}
              />
            </motion.div>
          ) : authView === 'set-pin' ? (
            <motion.div
              key="set-pin"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="flex flex-1 flex-col justify-center min-w-0"
            >
              <header className="text-center mb-5">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#D4E6FF] bg-[#EBF3FF] shadow-xs">
                  <ShieldPlus className="h-6 w-6 text-[#0866E8]" strokeWidth={1.9} />
                </div>
                <h2
                  id="patient-login-title"
                  className="text-[22px] sm:text-[24px] font-extrabold tracking-tight text-[#102A56]"
                >
                  Set Login PIN
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#526580]">
                  Create a 4-digit PIN for this device so you can sign in quickly next time.
                </p>
              </header>

              <form onSubmit={onSaveDevicePin} className="space-y-4">
                <div>
                  <label className="mb-2 block text-center text-[12.5px] font-bold text-[#102A56]">
                    New PIN
                  </label>
                  <PinBoxes
                    which="pin"
                    values={pinArray}
                    inputsRef={pinInputsRef}
                    onBoxChange={handlePinBoxChange}
                    onBoxKeyDown={handlePinKeyDown}
                    onBoxPaste={handlePinPaste}
                    keyPrefix="patient-set-pin"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-center text-[12.5px] font-bold text-[#102A56]">
                    Confirm PIN
                  </label>
                  <PinBoxes
                    which="confirm"
                    values={confirmPinArray}
                    inputsRef={confirmPinInputsRef}
                    onBoxChange={handlePinBoxChange}
                    onBoxKeyDown={handlePinKeyDown}
                    onBoxPaste={handlePinPaste}
                    keyPrefix="patient-confirm-pin"
                  />
                </div>

                <MessageAlerts successMessage={successMessage} error={error} />

                <button type="submit" disabled={loading} className={PRIMARY_BTN_CLASS}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{loading ? 'Saving PIN...' : 'Save PIN and Continue'}</span>
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </button>

                {canSkipPinSetup && (
                  <button
                    type="button"
                    onClick={onSkipDevicePin}
                    disabled={loading}
                    className="w-full text-[12.5px] font-semibold text-[#526580] hover:text-[#102A56] cursor-pointer text-center"
                  >
                    Skip for now
                  </button>
                )}
              </form>
            </motion.div>
          ) : authView === 'forgot-pin' ? (
            <motion.div
              key="forgot-pin"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <header className="mb-5">
                <button
                  type="button"
                  onClick={onOpenPinLogin}
                  className="group mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#526580] transition-colors hover:text-[#0866E8] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                  Back to PIN Sign In
                </button>
                <h2
                  id="patient-login-title"
                  className="text-[22px] sm:text-[24px] font-extrabold tracking-tight text-[#102A56]"
                >
                  Reset PIN
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#526580]">
                  {forgotStep === 1
                    ? 'Enter your email or mobile number. We will send an OTP to reset your PIN.'
                    : 'Enter the 6-digit OTP and choose a new 4-digit PIN.'}
                </p>
              </header>

              {forgotStep === 1 ? (
                <form onSubmit={onForgotSendPinOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="patient-forgot-pin-identity" className="text-[12.5px] font-semibold text-[#102A56]">
                      Email or mobile
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                        aria-hidden
                      />
                      <input
                        id="patient-forgot-pin-identity"
                        type="text"
                        className={INPUT_CLASS}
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
                        placeholder="patient@example.com or 10-digit mobile"
                        required
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <MessageAlerts successMessage={successMessage} error={error} />

                  <button type="submit" disabled={loading} className={PRIMARY_BTN_CLASS}>
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Sending OTP...' : 'Send PIN Reset OTP'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={onResetPin} className="space-y-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="patient-forgot-pin-otp" className="text-[12.5px] font-semibold text-[#102A56]">
                        Verification OTP
                      </label>
                      <button
                        type="button"
                        onClick={onForgotResendPinOtp}
                        disabled={loading}
                        className="text-[12.5px] font-bold text-[#0866E8] hover:underline underline-offset-4 cursor-pointer"
                      >
                        Resend OTP
                      </button>
                    </div>
                    <input
                      id="patient-forgot-pin-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="h-11 sm:h-12 w-full rounded-xl border border-[#DCE6F5] bg-[#F8FAFD] px-4 text-center text-[16px] font-extrabold tracking-[0.28em] text-[#102A56] outline-none transition-all focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10"
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      required
                      autoComplete="one-time-code"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-center text-[12.5px] font-bold text-[#102A56]">
                      New PIN
                    </label>
                    <PinBoxes
                      which="pin"
                      values={pinArray}
                      inputsRef={pinInputsRef}
                      onBoxChange={handlePinBoxChange}
                      onBoxKeyDown={handlePinKeyDown}
                      onBoxPaste={handlePinPaste}
                      keyPrefix="patient-reset-pin"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-center text-[12.5px] font-bold text-[#102A56]">
                      Confirm PIN
                    </label>
                    <PinBoxes
                      which="confirm"
                      values={confirmPinArray}
                      inputsRef={confirmPinInputsRef}
                      onBoxChange={handlePinBoxChange}
                      onBoxKeyDown={handlePinKeyDown}
                      onBoxPaste={handlePinPaste}
                      keyPrefix="patient-reset-confirm-pin"
                    />
                  </div>

                  <MessageAlerts successMessage={successMessage} error={error} />

                  <button type="submit" disabled={loading} className={PRIMARY_BTN_CLASS}>
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Resetting PIN...' : 'Save New PIN'}</span>
                  </button>
                </form>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="forgot"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <header className="mb-5">
                <button
                  type="button"
                  onClick={backToSignIn}
                  className="group mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#526580] transition-colors hover:text-[#0866E8] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                  Back to Login
                </button>
                <h2
                  id="patient-login-title"
                  className="text-[22px] sm:text-[24px] font-extrabold tracking-tight text-[#102A56]"
                >
                  Reset Password
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#526580]">
                  {forgotStep === 1
                    ? 'Enter your registered email to receive a secure OTP for password reset.'
                    : 'Enter the 6-digit recovery OTP sent to your email and create a new password.'}
                </p>
              </header>

              {forgotStep === 1 ? (
                <form onSubmit={handleForgotSendOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-email" className="text-[12.5px] font-semibold text-[#102A56]">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                        aria-hidden
                      />
                      <input
                        id="forgot-email"
                        type="email"
                        className={INPUT_CLASS}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email address"
                        required
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <MessageAlerts successMessage={successMessage} error={error} />

                  <button type="submit" disabled={loading} className={PRIMARY_BTN_CLASS}>
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Sending OTP...' : 'Send Recovery OTP'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  <div className="space-y-1">
                    <label htmlFor="forgot-email-readonly" className="text-[12.5px] font-semibold text-[#102A56]">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                        aria-hidden
                      />
                      <input
                        id="forgot-email-readonly"
                        type="email"
                        className={READONLY_INPUT_CLASS}
                        value={email}
                        readOnly
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="forgot-otp" className="text-[12.5px] font-semibold text-[#102A56]">
                        Recovery OTP
                      </label>
                      <button
                        type="button"
                        onClick={handleForgotResendOtp}
                        disabled={loading}
                        className="text-[12.5px] font-bold text-[#0866E8] hover:underline underline-offset-4 cursor-pointer"
                      >
                        Resend OTP
                      </button>
                    </div>
                    <input
                      id="forgot-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="h-11 sm:h-12 w-full rounded-xl border border-[#DCE6F5] bg-[#F8FAFD] px-4 text-center text-[16px] font-extrabold tracking-[0.28em] text-[#102A56] outline-none transition-all focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10"
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="new-password" className="text-[12.5px] font-semibold text-[#102A56]">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                        aria-hidden
                      />
                      <input
                        id="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        className={`${INPUT_CLASS} pr-11`}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7D8FA6] hover:text-[#0866E8] cursor-pointer"
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      >
                        {showNewPassword ? <EyeOff className="h-[17px] w-[17px]" /> : <Eye className="h-[17px] w-[17px]" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="confirm-password" className="text-[12.5px] font-semibold text-[#102A56]">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#7D8FA6]"
                        aria-hidden
                      />
                      <input
                        id="confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className={`${INPUT_CLASS} pr-11`}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7D8FA6] hover:text-[#0866E8] cursor-pointer"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff className="h-[17px] w-[17px]" /> : <Eye className="h-[17px] w-[17px]" />}
                      </button>
                    </div>
                  </div>

                  <MessageAlerts successMessage={successMessage} error={error} />

                  <button type="submit" disabled={loading} className={PRIMARY_BTN_CLASS}>
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Resetting Password...' : 'Save New Password'}</span>
                  </button>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Card Footer */}
        <footer className="mt-7 border-t border-[#EDF3FB] pt-5 text-center">
          <p className="text-[12.5px] font-medium text-[#526580]">
            New to NexaCare? Contact your hospital to get started.
          </p>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12.5px] font-medium text-[#5B6F8A]">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="transition-colors hover:text-[#0866E8] hover:underline cursor-pointer"
            >
              {t.privacyPolicy}
            </button>
            <span className="text-[#CBD8EB]" aria-hidden>
              |
            </span>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="transition-colors hover:text-[#0866E8] hover:underline cursor-pointer"
            >
              Terms of Service
            </button>
            <span className="text-[#CBD8EB]" aria-hidden>
              |
            </span>
            <a
              href={PATIENT_LOGIN_SUPPORT.emailHref}
              className="transition-colors hover:text-[#0866E8] hover:underline"
            >
              Help &amp; Support
            </a>
          </div>

          <p className="mt-2 text-[11.5px] text-[#7A8BA3]">
            © 2026 NexaCare. All rights reserved.
          </p>
        </footer>
      </article>

      {/* Lightweight Policy Modal (keeps Privacy Policy & Terms links functional without extra routes) */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102A56]/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl border border-[#DCE7F7] bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EDF3FB] pb-3">
              <h3 id="legal-modal-title" className="text-[16px] font-extrabold text-[#102A56]">
                {legalModal === 'privacy' ? 'NexaCare Privacy Policy' : 'NexaCare Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg p-1.5 text-[#5B6F8A] hover:bg-[#F3F8FF] hover:text-[#102A56] cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[#526580]">
              {legalModal === 'privacy'
                ? 'Your electronic health records, prescriptions, diagnostic reports, and contact details are encrypted in transit via SSL/TLS and accessible only to authorized hospital care providers and your verified patient account.'
                : 'Access to the NexaCare Patient Portal is provided through your registered hospital. Keep your credentials and one-time verification codes confidential, and contact hospital support immediately if you suspect unauthorized access.'}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-xl bg-[#0866E8] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#0756C4] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
