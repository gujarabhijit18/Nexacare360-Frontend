import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
} from 'lucide-react';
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
  'w-full h-[46px] rounded-lg border border-[#D1D5DB] bg-white pl-10 pr-4 text-[15px] text-[#111827] placeholder:text-[#6B7280] outline-none transition-[border-color,box-shadow] duration-200 focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/15';

const BTN_PRIMARY =
  'mt-6 flex h-[46px] w-full items-center justify-center rounded-lg bg-[#3B82F6] text-[15px] font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60';

const TABS = [
  { id: 'email-password' as const, label: 'Email + Password', icon: Mail },
  { id: 'email-otp' as const, label: 'Email + OTP', icon: Mail },
  { id: 'phone-otp' as const, label: 'Mobile + OTP', icon: Phone },
];

function MessageAlerts({ successMessage, error }: { successMessage: string; error: string }) {
  if (!successMessage && !error) return <div className="min-h-0" />;
  return (
    <div className="mt-3 space-y-3">
      {successMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{successMessage}</span>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200/80 bg-rose-50 p-3 text-xs font-medium text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      )}
    </div>
  );
}

function QuickTipsSection() {
  return (
    <div className="mt-8 rounded-lg bg-[#F8FAFC] p-4 text-[13px] text-[#374151]">
      <p className="font-semibold mb-2">Quick Tips:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Ensure your account is active before logging in.</li>
        <li>Contact support if you need assistance.</li>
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
}: Pick<
  PatientLoginFormCardProps,
  'otpArray' | 'otpInputsRef' | 'handleOtpBoxChange' | 'handleOtpKeyDown' | 'handleOtpPaste'
> & { disabled?: boolean }) {
  return (
    <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
      {Array.from({ length: 6 }).map((_, index) => (
        <input
          key={index}
          ref={(el) => {
            if (el) otpInputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          disabled={disabled}
          aria-label={`OTP digit ${index + 1}`}
          className={`h-11 min-w-0 w-full rounded-[10px] border text-center text-base font-bold outline-none transition-colors sm:h-12 ${otpArray[index]
              ? 'border-[#0F6FD6] bg-white ring-2 ring-[#0F6FD6]/15'
              : 'border-[#D1D5DB] bg-white focus:border-[#0F6FD6] focus:ring-2 focus:ring-[#0F6FD6]/15'
            }`}
          value={otpArray[index] || ''}
          onChange={(e) => handleOtpBoxChange(e.target.value, index)}
          onKeyDown={(e) => handleOtpKeyDown(e, index)}
          onPaste={handleOtpPaste}
        />
      ))}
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
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4 } };

  const isOtpMode = loginMethod === 'email-otp' || loginMethod === 'phone-otp';

  return (
    <motion.article
      {...cardMotion}
      className="relative w-full rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8"
      aria-labelledby="patient-login-title"
    >
      <AnimatePresence mode="wait">
        {authView === 'signin' ? (
          <motion.div
            key="signin"
            initial={reduceMotion ? false : { opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -8 }}
            transition={{ duration: 0.25 }}
          >
            <div className="mb-6" role="tablist" aria-label="Sign in method">
              <div className="flex w-full overflow-hidden rounded-lg border border-[#E5E7EB] bg-white p-1 shadow-sm">
                {TABS.map(({ id, label, icon: Icon }) => {
                  const active = loginMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onLoginMethodChange(id)}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2 text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-[#3B82F6] text-white shadow-sm'
                          : 'text-[#6B7280] hover:text-[#111827] bg-transparent'
                      }`}
                    >
                      <Icon size={14} aria-hidden />
                      <span className="hidden sm:inline">{label}</span>
                      <span className="inline sm:hidden">{label.split('+')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-[240px]">
              {loginMethod === 'email-password' && (
                <form onSubmit={onEmailPasswordLogin}>
                <div className="mb-4">
                  <label htmlFor="patient-email" className="mb-1.5 block text-[14px] font-medium text-[#111827]">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" aria-hidden />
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
                <div className="mb-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="patient-password" className="block text-[14px] font-medium text-[#111827]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={openForgotPassword}
                      className="text-[13px] font-medium text-[#3B82F6] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" aria-hidden />
                    <input
                      id="patient-password"
                      type={showPassword ? 'text' : 'password'}
                      className={`${INPUT_CLASS} pr-11`}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0F6FD6]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <MessageAlerts successMessage={successMessage} error={error} />
                
                <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                  {loading ? 'Logging in...' : 'Login'}
                </button>

                <div className="mt-6 rounded-lg bg-[#F9FAFB] p-4 text-[13px] text-[#374151]">
                  <p className="font-semibold text-[#111827] mb-2">Quick Tips:</p>
                  <ul className="list-inside list-disc space-y-1">
                    <li>Ensure your account is active before logging in.</li>
                    <li>Contact support if you need assistance.</li>
                  </ul>
                </div>
              </form>
            )}

            {isOtpMode && !otpSent && (
              <form onSubmit={onSendOtp} className="mt-5">
                {loginMethod === 'email-otp' ? (
                  <div>
                    <label htmlFor="patient-email-otp" className="mb-1.5 block text-sm font-medium text-[#111827]">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" aria-hidden />
                      <input
                        id="patient-email-otp"
                        type="email"
                        className={INPUT_CLASS}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email address"
                        autoComplete="email"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="patient-phone" className="mb-1.5 block text-sm font-medium text-[#111827]">
                      Mobile Number
                    </label>
                    <div className="flex gap-2">
                      <span
                        className="flex h-12 min-h-[48px] shrink-0 items-center rounded-xl border border-[#D1D5DB] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#374151] sm:h-[50px]"
                        aria-hidden
                      >
                        +91
                      </span>
                      <div className="relative min-w-0 flex-1">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" aria-hidden />
                        <input
                          id="patient-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          className={`${INPUT_CLASS} pl-10`}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="Enter your mobile number"
                          autoComplete="tel"
                        />
                      </div>
                    </div>
                  </div>
                )}
                <MessageAlerts successMessage={successMessage} error={error} />
                <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                  {loading ? 'Sending...' : 'Send OTP'}
                </button>
              </form>
            )}

            {isOtpMode && otpSent && (
              <form onSubmit={onVerifyLogin} className="mt-5">
                {loginMethod === 'email-otp' ? (
                  <div className="mb-3">
                    <label className="mb-1.5 block text-sm font-medium text-[#6B7280]">Email</label>
                    <p className="truncate text-sm font-medium text-[#111827]">{email}</p>
                  </div>
                ) : (
                  <div className="mb-3">
                    <label className="mb-1.5 block text-sm font-medium text-[#6B7280]">Mobile Number</label>
                    <p className="text-sm font-medium text-[#111827]">+91 {phone}</p>
                  </div>
                )}
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#111827]">Enter OTP</label>
                  <OtpInputs
                    otpArray={otpArray}
                    otpInputsRef={otpInputsRef}
                    handleOtpBoxChange={handleOtpBoxChange}
                    handleOtpKeyDown={handleOtpKeyDown}
                    handleOtpPaste={handleOtpPaste}
                    disabled={loading}
                  />
                </div>
                <div className="mt-3 text-center text-sm">
                  {resendSeconds > 0 ? (
                    <span className="text-[#6B7280]">Resend OTP in {resendSeconds}s</span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={loading}
                      className="font-semibold text-[#0F6FD6] hover:text-[#1677E8] disabled:opacity-60"
                    >
                      Resend OTP
                    </button>
                  )}
                </div>
                <MessageAlerts successMessage={successMessage} error={error} />
                <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                  {loading ? 'Verifying...' : 'Verify & Login'}
                </button>
              </form>
            )}
            </div>

            <QuickTipsSection />
          </motion.div>
        ) : (
          <motion.div
            key="forgot"
            initial={reduceMotion ? false : { opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -8 }}
            transition={{ duration: 0.25 }}
          >
            <header className="text-center lg:text-left">
              <h2 id="patient-login-title" className="text-2xl font-bold text-[#111827] sm:text-[26px]">
                Reset Password
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                {forgotStep === 1 ? 'Enter your email to receive an OTP' : 'Enter OTP and new password'}
              </p>
            </header>
            {forgotStep === 1 ? (
              <form onSubmit={handleForgotSendOtp} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium text-[#111827]">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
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
                  {loading ? 'Sending...' : 'Send OTP'}
                </button>
                <button type="button" onClick={backToSignIn} className="w-full text-sm font-semibold text-[#0F6FD6]">
                  Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="forgot-email-readonly" className="mb-1.5 block text-sm font-medium text-[#111827]">
                    Email
                  </label>
                  <input
                    id="forgot-email-readonly"
                    type="email"
                    className="h-12 w-full rounded-xl border border-[#D1D5DB] bg-neutral-100 px-4 text-sm text-neutral-700"
                    value={email}
                    readOnly
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="forgot-otp" className="text-sm font-medium text-[#111827]">OTP</label>
                    <button
                      type="button"
                      onClick={handleForgotResendOtp}
                      disabled={loading}
                      className="text-xs font-semibold text-[#0F6FD6]"
                    >
                      Resend OTP
                    </button>
                  </div>
                  <input
                    id="forgot-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={`${INPUT_CLASS} pl-4`}
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-[#111827]">
                    New password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                    <input
                      id="new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      className={`${INPUT_CLASS} pr-11`}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#6B7280]"
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium text-[#111827]">
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={`${INPUT_CLASS} pr-11`}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#6B7280]"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <MessageAlerts successMessage={successMessage} error={error} />
                <button type="submit" disabled={loading} className={BTN_PRIMARY}>
                  {loading ? 'Resetting...' : 'Reset Password'}
                </button>
                <button type="button" onClick={backToSignIn} className="w-full text-sm font-semibold text-[#0F6FD6]">
                  Back to Sign In
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
