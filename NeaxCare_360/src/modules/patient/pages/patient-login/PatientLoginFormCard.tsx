import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ArrowRight,
  ShieldCheck,
  ChevronLeft
} from 'lucide-react';
import { OTP_LENGTH } from './assets';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

export type LoginMethod = 'email-password' | 'email-otp' | 'phone-otp';

export type PatientLoginFormCardProps = {
  authView: 'signin' | 'forgot';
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
  'w-full h-[52px] rounded-xl border border-neutral-200/80 bg-white/60 backdrop-blur-md pl-11 pr-4 text-[15px] text-neutral-800 placeholder:text-neutral-400 outline-none transition-all duration-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 hover:bg-white hover:border-neutral-300';

const BTN_PRIMARY =
  'group relative flex h-[52px] w-full overflow-hidden items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 bg-[length:200%_100%] text-[15px] font-bold text-white shadow-[0_4px_14px_0_rgb(79,70,229,0.39)] transition-all duration-500 hover:bg-[100%_0] hover:shadow-[0_6px_20px_rgba(79,70,229,0.23)] hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:bg-[length:200%_100%] disabled:hover:shadow-none';

const TABS = [
  { id: 'email-password' as const, label: 'Password', icon: Lock },
  { id: 'email-otp' as const, label: 'Email OTP', icon: Mail },
  { id: 'phone-otp' as const, label: 'Mobile OTP', icon: Phone },
];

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
          initial={{ opacity: 0, height: 0, marginTop: 0 }}
          animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
          exit={{ opacity: 0, height: 0, marginTop: 0 }}
          className="overflow-hidden space-y-3"
        >
          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-xl border border-emerald-200/60 bg-emerald-50/80 backdrop-blur-sm p-3.5 text-sm font-medium text-emerald-800 shadow-sm"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" aria-hidden />
              <span className="min-w-0 break-words pt-0.5">{successMessage}</span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-3 rounded-xl border border-rose-300/80 bg-rose-50/90 backdrop-blur-sm p-3.5 text-sm font-semibold text-rose-800 shadow-sm"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" aria-hidden />
              <span className="min-w-0 break-words pt-0.5">{error}</span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function QuickTipsSection() {
  return (
    <div className="mt-8 rounded-2xl bg-gradient-to-br from-violet-50/50 to-purple-50/50 p-5 text-[13.5px] text-indigo-900/80 border border-indigo-100/50 backdrop-blur-sm">
      <div className="flex items-center gap-2 mb-3">
        <div className="bg-white/80 p-1.5 rounded-lg shadow-sm border border-indigo-100">
          <ShieldCheck size={16} className="text-indigo-600" />
        </div>
        <p className="font-bold text-indigo-950">Secure Login</p>
      </div>
      <ul className="space-y-2.5 pl-1">
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-400/80 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
          <span className="leading-snug">Ensure your account is verified before logging in.</span>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-400/80 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
          <span className="leading-snug">Contact support if you experience any issues.</span>
        </li>
      </ul>
    </div>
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
    <div className="grid grid-cols-6 gap-2 sm:gap-3">
      {Array.from({ length: OTP_LENGTH }).map((_, index) => {
        const digit = otpArray[index] || '';
        const boxStateClass = hasError
          ? 'border-rose-400 bg-rose-50/70 text-rose-700 ring-2 ring-rose-500/20 focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-500/20'
          : digit
            ? 'border-indigo-500 bg-indigo-50/40 text-indigo-700 ring-2 ring-indigo-500/20'
            : 'border-neutral-200/80 bg-white/60 text-neutral-800 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/15 hover:border-neutral-300';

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
            className={`h-12 sm:h-14 min-w-0 w-full rounded-xl border text-center text-lg sm:text-xl font-black outline-none transition-all duration-300 shadow-sm disabled:opacity-70 disabled:cursor-wait ${boxStateClass}`}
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

export function PatientLoginFormCard(props: PatientLoginFormCardProps) {
  const reduceMotion = useReducedMotion();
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

  const cardMotion = reduceMotion
    ? {}
    : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease: 'easeOut' as const } };

  const isOtpMode = loginMethod === 'email-otp' || loginMethod === 'phone-otp';
  const otpDigits = otpArray.join('').replace(/\D/g, '');
  const isOtpComplete = otpDigits.length === OTP_LENGTH;

  const lastSubmittedOtpRef = useRef<string>('');
  const wasVerifyingRef = useRef<boolean>(false);
  const prevLoadingRef = useRef<boolean>(false);
  const autoFocusedForSentRef = useRef<boolean>(false);

  // Automatically focus the first OTP digit input once the OTP field opens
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

  // Refocus the last OTP input when verification finishes with an error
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

  // Automatically trigger login once all 6 OTP digits are entered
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

  const handleOtpFormSubmit = (e: React.FormEvent) => {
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

  const displayedOtpError = formatOtpErrorMessage(error, isOtpMode && otpSent);
  const readonlyFieldClass =
    'w-full h-[52px] rounded-xl border border-neutral-200/80 bg-neutral-100/80 backdrop-blur-md pl-11 pr-4 text-[15px] font-medium text-neutral-700 outline-none cursor-default';

  return (
    <motion.article
      {...cardMotion}
      className="relative w-full overflow-hidden rounded-[28px] border border-white/60 bg-white/70 p-6 sm:p-10 shadow-[0_8px_40px_rgba(0,0,0,0.06)] backdrop-blur-xl"
      aria-labelledby="patient-login-title"
    >
      {/* Decorative ambient gradients */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-48 w-48 rounded-full bg-indigo-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-48 w-48 rounded-full bg-purple-400/15 blur-3xl" />

      <AnimatePresence mode="wait">
        {authView === 'signin' ? (
          <motion.div
            key="signin"
            initial={reduceMotion ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.3 }}
            className="relative z-10"
          >
            <div className="mb-8" role="tablist" aria-label="Sign in method">
              <div className="relative flex w-full rounded-xl bg-neutral-100/50 p-1.5 backdrop-blur-md border border-white/60 shadow-inner">
                {TABS.map(({ id, label, icon: Icon }) => {
                  const active = loginMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onLoginMethodChange(id)}
                      className={`relative flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-bold transition-colors duration-300 z-10 ${
                        active
                          ? 'text-indigo-700'
                          : 'text-neutral-500 hover:text-neutral-700'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="activeTab"
                          className="absolute inset-0 rounded-lg bg-white shadow-sm border border-neutral-200/50"
                          transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2">
                        <Icon size={16} className={active ? 'text-indigo-600' : ''} />
                        <span className="hidden sm:inline">{label}</span>
                        <span className="inline sm:hidden">{label.split(' ')[0]}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative min-h-[260px]">
              <AnimatePresence mode="wait">
                {loginMethod === 'email-password' && (
                  <motion.form 
                    key="email-password"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    onSubmit={onEmailPasswordLogin}
                    className="space-y-5"
                  >
                    <div className="space-y-1.5">
                      <label htmlFor="patient-email" className="block text-[14px] font-semibold text-neutral-700">
                        Email Address
                      </label>
                      <div className="relative group">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" aria-hidden />
                        <input
                          id="patient-email"
                          type="email"
                          className={INPUT_CLASS}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email"
                          autoComplete="email"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="patient-password" className="block text-[14px] font-semibold text-neutral-700">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={openForgotPassword}
                          className="text-[13px] font-bold text-indigo-600 hover:text-indigo-700 transition-colors hover:underline underline-offset-4"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative group">
                        <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" aria-hidden />
                        <input
                          id="patient-password"
                          type={showPassword ? 'text' : 'password'}
                          className={`${INPUT_CLASS} pr-12`}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:text-indigo-600 transition-colors"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    <MessageAlerts successMessage={successMessage} error={error} />
                    
                    <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                      <span className="flex items-center gap-2">
                        {loading ? 'Authenticating...' : 'Sign In to Account'}
                        {!loading && <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />}
                      </span>
                    </button>
                  </motion.form>
                )}

                {isOtpMode && (
                  <motion.form
                    key={loginMethod}
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    onSubmit={handleOtpFormSubmit}
                    className="space-y-5"
                  >
                    {loginMethod === 'email-otp' ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="patient-email-otp" className="block text-[14px] font-semibold text-neutral-700">
                            Email Address
                          </label>
                          {otpSent && (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => onLoginMethodChange('email-otp')}
                              className="text-[12.5px] font-bold text-indigo-600 hover:text-indigo-700 transition-colors hover:underline underline-offset-4 disabled:opacity-50"
                            >
                              Change Email
                            </button>
                          )}
                        </div>
                        <div className="relative group">
                          <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" aria-hidden />
                          <input
                            id="patient-email-otp"
                            type="email"
                            readOnly={otpSent}
                            className={otpSent ? readonlyFieldClass : INPUT_CLASS}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Enter your email address"
                            autoComplete="email"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="patient-phone" className="block text-[14px] font-semibold text-neutral-700">
                            Mobile Number
                          </label>
                          {otpSent && (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => onLoginMethodChange('phone-otp')}
                              className="text-[12.5px] font-bold text-indigo-600 hover:text-indigo-700 transition-colors hover:underline underline-offset-4 disabled:opacity-50"
                            >
                              Change Number
                            </button>
                          )}
                        </div>
                        <div className="relative group">
                          <Phone className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" aria-hidden />
                          <input
                            id="patient-phone"
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            readOnly={otpSent}
                            className={otpSent ? readonlyFieldClass : INPUT_CLASS}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="Enter mobile number"
                            autoComplete="tel"
                          />
                        </div>
                      </div>
                    )}

                    <AnimatePresence initial={false}>
                      {otpSent && (
                        <motion.div
                          key="otp-entry-section"
                          initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                          transition={{ duration: 0.25, ease: 'easeOut' }}
                          className="overflow-hidden"
                        >
                          <div className="space-y-4 px-1 -mx-1 pt-1 pb-1">
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <label className="block text-[14px] font-semibold text-neutral-700">
                                  Enter 6-digit OTP
                                </label>
                                {loading ? (
                                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-indigo-600">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                    Verifying OTP...
                                  </span>
                                ) : (
                                  <span className="text-[12px] font-medium text-neutral-500">
                                    Auto-logs in on 6th digit
                                  </span>
                                )}
                              </div>
                              <motion.div
                                key={displayedOtpError ? 'otp-error' : 'otp-normal'}
                                initial={false}
                                animate={
                                  displayedOtpError && !reduceMotion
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
                                  hasError={Boolean(displayedOtpError)}
                                />
                              </motion.div>
                            </div>

                            <div className="text-center">
                              {resendSeconds > 0 ? (
                                <span className="text-[14px] font-medium text-neutral-500">
                                  Resend code in <span className="font-bold tabular-nums text-neutral-700">{resendSeconds}s</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={handleResendOtpClick}
                                  disabled={loading}
                                  className="text-[14px] font-bold text-indigo-600 hover:text-indigo-700 transition-colors disabled:opacity-60 hover:underline underline-offset-4"
                                >
                                  Resend OTP Code
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <MessageAlerts successMessage={successMessage} error={displayedOtpError} />

                    <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                      <span className="flex items-center gap-2">
                        {otpSent ? (
                          <>
                            {loading ? 'Verifying & Signing In...' : 'Verify & Sign In'}
                            {!loading && <CheckCircle2 size={18} />}
                          </>
                        ) : (
                          <>
                            {loading ? 'Sending...' : 'Send Secure OTP'}
                            {!loading && <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />}
                          </>
                        )}
                      </span>
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>

            <QuickTipsSection />
          </motion.div>
        ) : (
          <motion.div
            key="forgot"
            initial={reduceMotion ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.3 }}
            className="relative z-10"
          >
            <header className="mb-8">
              <button
                onClick={backToSignIn}
                className="mb-5 flex items-center gap-1.5 text-[14px] font-bold text-neutral-500 hover:text-indigo-600 transition-colors group"
              >
                <ChevronLeft size={16} className="transition-transform group-hover:-translate-x-1" /> 
                Back to sign in
              </button>
              <h2 id="patient-login-title" className="text-[28px] font-extrabold tracking-tight text-neutral-900">
                Reset Password
              </h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-neutral-500">
                {forgotStep === 1 
                  ? 'Enter your registered email to receive a secure OTP for password reset.' 
                  : 'Verify the OTP sent to your email and create a new secure password.'}
              </p>
            </header>

            {forgotStep === 1 ? (
              <form onSubmit={handleForgotSendOtp} className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="forgot-email" className="block text-[14px] font-semibold text-neutral-700">
                    Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" />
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
                
                <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                  {loading ? 'Sending OTP...' : 'Send Recovery OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="forgot-email-readonly" className="block text-[14px] font-semibold text-neutral-700">
                    Email Address
                  </label>
                  <input
                    id="forgot-email-readonly"
                    type="email"
                    className="h-[52px] w-full rounded-xl border border-neutral-200/80 bg-neutral-100/70 px-4 text-[15px] font-medium text-neutral-600 cursor-not-allowed outline-none"
                    value={email}
                    readOnly
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="forgot-otp" className="block text-[14px] font-semibold text-neutral-700">Recovery OTP</label>
                    <button
                      type="button"
                      onClick={handleForgotResendOtp}
                      disabled={loading}
                      className="text-[13px] font-bold text-indigo-600 hover:text-indigo-700 transition-colors"
                    >
                      Resend OTP
                    </button>
                  </div>
                  <input
                    id="forgot-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={`${INPUT_CLASS} text-center font-bold tracking-widest text-lg`}
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="------"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="new-password" className="block text-[14px] font-semibold text-neutral-700">
                    New Password
                  </label>
                  <div className="relative group">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" />
                    <input
                      id="new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      className={`${INPUT_CLASS} pr-12`}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:text-indigo-600 transition-colors"
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="confirm-password" className="block text-[14px] font-semibold text-neutral-700">
                    Confirm Password
                  </label>
                  <div className="relative group">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400 transition-colors group-focus-within:text-indigo-500" />
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={`${INPUT_CLASS} pr-12`}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:text-indigo-600 transition-colors"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <MessageAlerts successMessage={successMessage} error={error} />
                
                <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                  {loading ? 'Resetting Password...' : 'Save New Password'}
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
