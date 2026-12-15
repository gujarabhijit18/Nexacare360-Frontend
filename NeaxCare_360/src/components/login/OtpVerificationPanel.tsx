import { useEffect } from 'react';
import type React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Pencil,
  RotateCw,
  Smartphone,
} from 'lucide-react';

export type OtpDeliveryStatus = 'idle' | 'sending' | 'sent' | 'failed';

export interface OtpVerificationPanelProps {
  channel: 'email' | 'phone';
  targetValue: string;
  otpArray: string[];
  otpInputsRef: React.MutableRefObject<HTMLInputElement[]>;
  onBoxChange: (val: string, index: number) => void;
  onBoxKeyDown: (e: React.KeyboardEvent<HTMLInputElement>, index: number) => void;
  onBoxPaste: (e: React.ClipboardEvent<HTMLInputElement>) => void;
  onChangeTarget: () => void;
  onResendOtp: () => void;
  deliveryStatus: OtpDeliveryStatus;
  deliveryError?: string;
  resendSeconds: number;
  verifying: boolean;
  hasVerifyError: boolean;
}

function formatIndianMobile(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 10);
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return `+91 ${clean}`;
}

export function OtpDeliveryBanner({
  status,
  error,
  onRetry,
  sendingLabel = 'Sending 6-digit OTP in background…',
  sentLabel = 'OTP sent! Enter the code below.',
}: {
  status: OtpDeliveryStatus;
  error?: string;
  onRetry: () => void;
  sendingLabel?: string;
  sentLabel?: string;
}) {
  if (status === 'sending') {
    return (
      <div className="rounded-xl border border-[#5B2D6E]/20 dark:border-purple-500/30 bg-[#5B2D6E]/[0.05] dark:bg-purple-950/30 px-3.5 py-2.5 flex items-center gap-2.5">
        <Loader2 className="h-4 w-4 animate-spin text-[#5B2D6E] dark:text-purple-400 shrink-0" />
        <span className="text-xs font-semibold text-[#5B2D6E] dark:text-purple-200">
          {sendingLabel}
        </span>
      </div>
    );
  }
  if (status === 'sent') {
    return (
      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>{sentLabel}</span>
      </div>
    );
  }
  if (status === 'failed' && error) {
    return (
      <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-rose-700 dark:text-rose-300 text-xs font-semibold">
        <div className="flex items-center gap-2 min-w-0">
          <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }
  return null;
}

export function OtpVerificationPanel({
  channel,
  targetValue,
  otpArray,
  otpInputsRef,
  onBoxChange,
  onBoxKeyDown,
  onBoxPaste,
  onChangeTarget,
  onResendOtp,
  deliveryStatus,
  deliveryError,
  resendSeconds,
  verifying,
  hasVerifyError,
}: OtpVerificationPanelProps) {
  const reduceMotion = useReducedMotion();
  const formattedTarget =
    channel === 'phone' ? formatIndianMobile(targetValue) : targetValue.trim();
  const isOtpReady = deliveryStatus === 'sent';
  const boxesDisabled = verifying || !isOtpReady;

  useEffect(() => {
    if (deliveryStatus === 'sent') {
      const timer = window.setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 50);
      return () => window.clearTimeout(timer);
    }
  }, [deliveryStatus, otpInputsRef]);

  const handleBoxInput = (rawValue: string, index: number) => {
    if (boxesDisabled) return;
    const clean = rawValue.replace(/\D/g, '');
    if (clean.length > 1) {
      // Support mobile SMS one-time-code autofill or fast multi-digit entry
      onBoxChange(clean, index);
      return;
    }
    onBoxChange(clean, index);
  };

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-4"
    >
      {/* Target identity summary chip with 1-click Change */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200/90 dark:border-white/10 bg-neutral-50/80 dark:bg-slate-900/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5B2D6E]/10 dark:bg-purple-500/20 text-[#5B2D6E] dark:text-purple-300">
            {channel === 'email' ? (
              <Mail className="h-4 w-4" />
            ) : (
              <Smartphone className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              {channel === 'email' ? 'Email Verification' : 'Mobile Verification'}
            </p>
            <p className="text-xs sm:text-sm font-bold text-neutral-800 dark:text-white truncate">
              {formattedTarget}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onChangeTarget}
          disabled={verifying}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#5B2D6E] dark:text-purple-300 hover:bg-[#5B2D6E]/10 dark:hover:bg-purple-500/15 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Pencil className="h-3 w-3" />
          <span>Change</span>
        </button>
      </div>

      {/* Live non-blocking delivery status indicator */}
      {deliveryStatus === 'sending' && (
        <div className="relative overflow-hidden rounded-xl border border-[#5B2D6E]/20 dark:border-purple-500/30 bg-[#5B2D6E]/[0.05] dark:bg-purple-950/30 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <Loader2 className="h-4 w-4 animate-spin text-[#5B2D6E] dark:text-purple-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#5B2D6E] dark:text-purple-200">
                Sending OTP to {channel === 'email' ? 'your email' : 'your mobile number'}…
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                OTP fields will unlock automatically as soon as it is sent
              </p>
            </div>
          </div>
          {!reduceMotion && (
            <motion.div
              className="absolute bottom-0 left-0 h-[2px] w-1/3 bg-gradient-to-r from-transparent via-[#5B2D6E] dark:via-purple-400 to-transparent"
              animate={{ x: ['-100%', '400%'] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </div>
      )}

      {deliveryStatus === 'sent' && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/90 dark:bg-emerald-950/30 px-3.5 py-2.5 flex items-center gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
              OTP sent to {channel === 'email' ? 'your email' : 'your mobile number'}
            </p>
            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              {channel === 'email'
                ? 'Check your inbox for the OTP..'
                : 'Enter the 6-digit verification code from your SMS.'}
            </p>
          </div>
        </motion.div>
      )}

      {deliveryStatus === 'failed' && deliveryError && (
        <div className="rounded-xl border border-rose-200/90 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
              {deliveryError}
            </span>
          </div>
          <button
            type="button"
            onClick={onResendOtp}
            disabled={verifying}
            className="shrink-0 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* 6-digit OTP input grid */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
            Enter 6-digit OTP
          </label>
          {verifying ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5B2D6E] dark:text-purple-300">
              <Loader2 className="h-3 w-3 animate-spin" />
              Verifying…
            </span>
          ) : !isOtpReady ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
              <Lock className="h-3 w-3" />
              {deliveryStatus === 'sending' ? 'Unlocks when OTP is sent' : 'Waiting for OTP'}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              Auto-verifies on 6th digit
            </span>
          )}
        </div>

        <motion.div
          key={hasVerifyError ? 'otp-boxes-error' : 'otp-boxes-ok'}
          initial={false}
          animate={
            hasVerifyError && !reduceMotion
              ? { x: [0, -6, 6, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.32 }}
          className="grid grid-cols-6 gap-1.5 sm:gap-2.5 min-w-0"
        >
          {Array.from({ length: 6 }).map((_, index) => {
            const digit = otpArray[index] || '';
            return (
              <input
                key={index}
                ref={(el) => {
                  if (el) otpInputsRef.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                aria-label={`OTP digit ${index + 1}`}
                disabled={boxesDisabled}
                className={`w-full h-12 sm:h-[52px] text-center rounded-xl border text-lg font-black text-neutral-900 dark:text-white outline-none transition-all ${
                  !isOtpReady
                    ? 'border-dashed border-neutral-200 dark:border-white/10 bg-neutral-100/70 dark:bg-slate-900/40 text-neutral-400 opacity-60 cursor-not-allowed'
                    : hasVerifyError
                      ? 'border-rose-400 dark:border-rose-500/70 bg-rose-50/40 dark:bg-rose-950/20 focus:ring-2 focus:ring-rose-500/20 disabled:opacity-60'
                      : digit
                        ? 'border-[#5B2D6E] dark:border-purple-400 bg-purple-50/30 dark:bg-purple-950/20 shadow-sm ring-2 ring-[#5B2D6E]/15 dark:ring-purple-500/20 disabled:opacity-60'
                        : 'border-neutral-200 dark:border-white/10 bg-neutral-50/60 dark:bg-slate-900/80 focus:bg-white dark:focus:bg-slate-900 focus:border-[#5B2D6E] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/25 disabled:opacity-60'
                }`}
                value={digit}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => handleBoxInput(e.target.value, index)}
                onKeyDown={(e) => onBoxKeyDown(e, index)}
                onPaste={onBoxPaste}
                placeholder="•"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
              />
            );
          })}
        </motion.div>

        {/* Resend countdown / action */}
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-neutral-500 dark:text-neutral-400 font-medium">
            Didn&apos;t receive the code?
          </span>
          {resendSeconds > 0 ? (
            <span className="font-bold text-neutral-500 dark:text-neutral-400 tabular-nums">
              Resend in {resendSeconds}s
            </span>
          ) : (
            <button
              type="button"
              onClick={onResendOtp}
              disabled={deliveryStatus === 'sending' || verifying}
              className="inline-flex items-center gap-1.5 font-extrabold text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300 cursor-pointer disabled:opacity-50"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Resend OTP</span>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
