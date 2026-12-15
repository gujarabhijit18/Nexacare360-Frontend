import { useEffect, useRef, useState } from 'react';
import { Mail, ArrowRight, AlertCircle, CheckCircle2, KeyRound, Loader2, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { loginApi, getApiErrorMessage } from '@/api/api';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';
import { applyUnlockedTokens } from '@/offline/offlineAuth';
import type { UnlockedOfflineSession, VerifiedAuthProfile } from '@/offline/offlineAuthTypes';
import {
    clearDevicePin,
    DEVICE_PIN_LENGTH,
    getDevicePinMeta,
    isDevicePinLocked,
    isValidPinFormat,
    normalizePin,
    unlockWithDevicePin,
    type DevicePinMeta,
    type DevicePinPortal,
} from '@/offline/devicePin';

/**
 * PIN-only login form.
 *
 * Props
 * - portal:            device-PIN portal key (e.g. 'organization' | 'patient')
 * - loginType:         value sent as `login_type` to loginApi (e.g. 'ORGANIZATION' | 'PATIENT')
 * - onLoginResponse:   called with the raw API response after an online PIN login.
 *                      Do your processLoginSuccess / token storage / navigate here.
 * - onOfflineUnlock:   called with the restored profile after an offline PIN unlock.
 *                      Do your loginWithApiUser(profile) + navigate here.
 * - onForgotPin:       open your "Reset PIN" screen.
 * - onUseOtherMethod:  (optional) switch back to email/password/OTP.
 */
export interface PinLoginProps {
    portal?: DevicePinPortal;
    loginType?: string;
    variant?: 'organization' | 'patient';
    embedded?: boolean;
    initialIdentity?: string;
    onLoginResponse: (response: unknown, email: string, phone: string) => Promise<boolean | void> | boolean | void;
    onOfflineUnlock: (
        profile: VerifiedAuthProfile,
        session?: UnlockedOfflineSession
    ) => Promise<boolean | void> | boolean | void;
    onForgotPin?: () => void;
    onUseOtherMethod?: () => void;
}

function getErrorMessage(err: unknown): string {
    if (err && typeof err === 'object' && 'message' in err) {
        return String((err as { message: unknown }).message);
    }
    return getApiErrorMessage(err);
}

export function PinLogin({
    portal = 'organization',
    loginType = 'ORGANIZATION',
    variant,
    embedded = false,
    initialIdentity = '',
    onLoginResponse,
    onOfflineUnlock,
    onForgotPin,
    onUseOtherMethod,
}: PinLoginProps) {
    const resolvedVariant = variant ?? (portal === 'patient' ? 'patient' : 'organization');
    const isPatient = resolvedVariant === 'patient';

    const [pinMeta, setPinMeta] = useState<DevicePinMeta | null>(() => getDevicePinMeta(portal));
    const [email, setEmail] = useState(() => {
        const meta = getDevicePinMeta(portal);
        if (meta?.email) return meta.email;
        const trimmed = initialIdentity.trim();
        return trimmed && !/^\d+$/.test(trimmed) ? trimmed : '';
    });
    const [phone, setPhone] = useState(() => {
        const meta = getDevicePinMeta(portal);
        if (meta?.phone) return meta.phone;
        const trimmed = initialIdentity.trim();
        return trimmed && /^\d+$/.test(trimmed) ? trimmed.replace(/\D/g, '').slice(0, 10) : '';
    });
    const [pinArray, setPinArray] = useState<string[]>(Array(DEVICE_PIN_LENGTH).fill(''));
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const pinInputsRef = useRef<HTMLInputElement[]>([]);

    const pinValue = pinArray.join('');

    const clearMessages = () => {
        setError('');
        setSuccessMessage('');
    };

    const resetPinInputs = () => {
        setPinArray(Array(DEVICE_PIN_LENGTH).fill(''));
        setTimeout(() => pinInputsRef.current[0]?.focus(), 50);
    };

    // Focus first PIN box on mount / portal change
    useEffect(() => {
        const timer = setTimeout(() => pinInputsRef.current[0]?.focus(), 50);
        return () => clearTimeout(timer);
    }, [portal]);

    const handlePinLogin = async (pinOverride?: string) => {
        if (loading) return;
        const pin = normalizePin(pinOverride ?? pinValue);
        if (!isValidPinFormat(pin)) {
            setError('Enter your 4-digit PIN.');
            return;
        }
        const loginEmail = email.trim();
        const loginPhone = phone.trim().replace(/\D/g, '');
        if (!loginEmail && !loginPhone) {
            setError('Enter your email or mobile number, then your PIN.');
            return;
        }

        setLoading(true);
        clearMessages();
        try {
            // 1) Online PIN login
            if (!isBrowserOffline()) {
                try {
                    const payload: Record<string, string> = { login_type: loginType, pin };
                    if (loginEmail) payload.email = loginEmail;
                    else payload.phone = loginPhone;
                    const response = await loginApi(payload);
                    await onLoginResponse(response, loginEmail, loginPhone);
                    return;
                } catch (err) {
                    if (!isNetworkFailureError(err)) {
                        setError(getErrorMessage(err));
                        resetPinInputs();
                        return;
                    }
                    // network failure -> fall through to offline unlock
                }
            }

            // 2) Offline PIN unlock
            if (isDevicePinLocked(portal)) {
                clearDevicePin(portal);
                setPinMeta(null);
                setError('PIN was locked after too many attempts. Sign in with email, OTP, or mobile.');
                resetPinInputs();
                return;
            }
            const unlocked = await unlockWithDevicePin(pin, portal);
            if ('reason' in unlocked) {
                if (unlocked.reason === 'locked') {
                    setPinMeta(null);
                    setError('PIN locked after too many attempts. Sign in with another method, then set a new PIN.');
                } else if (unlocked.reason === 'expired') {
                    setError('PIN session expired. Sign in with email, OTP, or mobile, then you can use PIN again.');
                } else if (unlocked.reason === 'attempts_left') {
                    setError(`Incorrect PIN. ${unlocked.attemptsLeft} attempt${unlocked.attemptsLeft === 1 ? '' : 's'} left.`);
                } else if (unlocked.reason === 'missing') {
                    setError('Unable to sign in with PIN while offline. Connect to the network or use another method.');
                } else {
                    setError('Unable to unlock with PIN. Sign in with another method.');
                }
                resetPinInputs();
                return;
            }
            applyUnlockedTokens(unlocked.session);
            setSuccessMessage('Signed in with PIN (offline).');
            await onOfflineUnlock(unlocked.session.profile, unlocked.session);
        } catch (err) {
            setError(getErrorMessage(err));
            resetPinInputs();
        } finally {
            setLoading(false);
        }
    };

    const handlePinBoxChange = (val: string, index: number) => {
        const cleanVal = val.replace(/\D/g, '');
        if (!cleanVal) {
            const next = [...pinArray];
            next[index] = '';
            setPinArray(next);
            return;
        }
        if (cleanVal.length > 1) {
            const digits = cleanVal.slice(0, DEVICE_PIN_LENGTH);
            const next = [...pinArray];
            for (let i = 0; i < digits.length && index + i < DEVICE_PIN_LENGTH; i += 1) {
                next[index + i] = digits[i];
            }
            setPinArray(next);
            pinInputsRef.current[Math.min(index + digits.length, DEVICE_PIN_LENGTH - 1)]?.focus();
            const combined = next.join('');
            if (combined.length === DEVICE_PIN_LENGTH) void handlePinLogin(combined);
            return;
        }
        const next = [...pinArray];
        next[index] = cleanVal;
        setPinArray(next);
        if (index < DEVICE_PIN_LENGTH - 1) pinInputsRef.current[index + 1]?.focus();
        const combined = next.join('');
        if (combined.length === DEVICE_PIN_LENGTH) void handlePinLogin(combined);
    };

    const handlePinKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
        if (e.key === 'ArrowLeft' && index > 0) {
            e.preventDefault();
            pinInputsRef.current[index - 1]?.focus();
            return;
        }
        if (e.key === 'ArrowRight' && index < DEVICE_PIN_LENGTH - 1) {
            e.preventDefault();
            pinInputsRef.current[index + 1]?.focus();
            return;
        }
        if (e.key !== 'Backspace') return;
        const next = [...pinArray];
        if (next[index]) {
            next[index] = '';
        } else if (index > 0) {
            next[index - 1] = '';
            pinInputsRef.current[index - 1]?.focus();
        }
        setPinArray(next);
        e.preventDefault();
    };

    const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, DEVICE_PIN_LENGTH);
        if (!pasteData) return;
        const next = Array(DEVICE_PIN_LENGTH).fill('') as string[];
        for (let i = 0; i < pasteData.length; i += 1) next[i] = pasteData[i];
        setPinArray(next);
        pinInputsRef.current[Math.min(pasteData.length, DEVICE_PIN_LENGTH - 1)]?.focus();
        if (pasteData.length === DEVICE_PIN_LENGTH) void handlePinLogin(pasteData);
    };

    const normalizedInputEmail = email.trim().toLowerCase();
    const normalizedInputPhone = phone.trim().replace(/\D/g, '');
    const matchesSavedPinIdentity = Boolean(
        pinMeta &&
            ((pinMeta.email && normalizedInputEmail === pinMeta.email.toLowerCase()) ||
                (pinMeta.phone && normalizedInputPhone === pinMeta.phone))
    );

    const inputFieldClass = isPatient
        ? 'w-full h-11 sm:h-[50px] pl-4 pr-11 rounded-xl border border-[#DCE6F5] bg-[#F8FAFD] text-[14px] font-medium text-[#102A56] placeholder:text-[#7D8FA6] outline-none transition-all hover:border-[#BFD3EE] focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10'
        : 'w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400';

    const pinBoxClass = isPatient
        ? 'h-12 w-full rounded-xl border border-[#DCE6F5] bg-[#F8FAFD] text-center text-lg font-extrabold text-[#102A56] outline-none transition-all hover:border-[#BFD3EE] focus:border-[#0866E8] focus:bg-white focus:ring-4 focus:ring-[#0866E8]/10'
        : 'h-12 w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/80 text-center text-lg font-bold text-neutral-900 dark:text-white outline-none focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20 focus:border-[#5B2D6E] dark:focus:border-purple-400';

    const submitBtnClass = isPatient
        ? 'group flex h-11 sm:h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0866E8] px-4 sm:px-5 text-[14.5px] sm:text-[15px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(8,102,232,0.5)] transition-all duration-200 hover:bg-[#0756C4] hover:shadow-[0_12px_24px_-6px_rgba(8,102,232,0.55)] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer'
        : 'w-full h-11 sm:h-12 rounded-xl bg-[#5B2D6E] hover:bg-[#4A2458] dark:bg-purple-600 dark:hover:bg-purple-500 text-white text-sm font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60';

    const content = (
        <>
            {isPatient ? (
                <header className="text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border border-[#D4E6FF] bg-[#EBF3FF] shadow-xs">
                        <KeyRound className="h-6 w-6 text-[#0866E8]" strokeWidth={2} />
                    </div>
                    <h2 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight text-[#102A56] leading-tight">
                        PIN Sign In
                    </h2>
                    <p className="mt-1.5 text-[13px] sm:text-[14px] font-medium text-[#526580] leading-relaxed">
                        {matchesSavedPinIdentity && pinMeta ? (
                            <>
                                Welcome back, <strong className="font-bold text-[#0866E8]">{pinMeta.displayName}</strong>.
                                <br />
                                Enter your 4-digit PIN to access your patient portal.
                            </>
                        ) : (
                            <>Enter your email or mobile number and your 4-digit PIN.</>
                        )}
                    </p>
                </header>
            ) : (
                <>
                    <PageHeader title="PIN Sign In" />
                    <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center font-medium leading-relaxed">
                        {matchesSavedPinIdentity && pinMeta ? (
                            <>
                                Welcome back, <strong className="text-[#5B2D6E] dark:text-purple-400 font-bold">{pinMeta.displayName}</strong>.
                                <br />
                                Enter your 4-digit PIN to access your dashboard.
                            </>
                        ) : (
                            <>Enter your email or mobile number and your 4-digit PIN.</>
                        )}
                    </p>
                </>
            )}

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void handlePinLogin();
                }}
                className="mt-5 sm:mt-6 space-y-4"
            >
                <div>
                    <label
                        htmlFor="pin-identity"
                        className={`text-xs font-bold mb-1.5 block ${isPatient ? 'text-[#102A56]' : 'text-neutral-700 dark:text-neutral-300'}`}
                    >
                        Email or mobile
                    </label>
                    <div className="relative">
                        <input
                            id="pin-identity"
                            type="text"
                            className={inputFieldClass}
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
                                if (error || successMessage) clearMessages();
                            }}
                            placeholder={isPatient ? 'patient@example.com or 10-digit mobile' : 'hospitaladmin@example.com'}
                            autoComplete="username"
                        />
                        {(email || phone) ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setEmail('');
                                    setPhone('');
                                    clearMessages();
                                }}
                                aria-label="Clear email or mobile"
                                className={`absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 transition-colors cursor-pointer ${
                                    isPatient
                                        ? 'text-[#7D8FA6] hover:bg-[#EBF3FF] hover:text-[#102A56]'
                                        : 'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-slate-800 hover:text-neutral-700 dark:hover:text-neutral-200'
                                }`}
                            >
                                <X className="h-4 w-4" />
                            </button>
                        ) : (
                            <Mail
                                className={`absolute right-3.5 top-1/2 -translate-y-1/2 h-5 w-5 pointer-events-none ${
                                    isPatient ? 'text-[#7D8FA6]' : 'text-neutral-400 dark:text-neutral-500'
                                }`}
                            />
                        )}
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
                            maxLength={4}
                            aria-label={`PIN digit ${index + 1}`}
                            className={pinBoxClass}
                            value={pinArray[index] || ''}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => handlePinBoxChange(e.target.value, index)}
                            onKeyDown={(e) => handlePinKeyDown(e, index)}
                            onPaste={handlePinPaste}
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
                    className={submitBtnClass}
                >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{loading ? 'Unlocking…' : 'Unlock with PIN'}</span>
                    {!loading && <ArrowRight className="h-4 w-4" />}
                </button>

                <div className="flex flex-col gap-2 pt-1">
                    {onUseOtherMethod && (
                        <button
                            type="button"
                            onClick={() => {
                                clearMessages();
                                onUseOtherMethod();
                            }}
                            className={`w-full text-xs font-bold cursor-pointer text-center ${
                                isPatient
                                    ? 'text-[#0866E8] hover:text-[#0756C4] hover:underline underline-offset-4'
                                    : 'text-[#5B2D6E] dark:text-purple-400 hover:text-[#4A2458] dark:hover:text-purple-300'
                            }`}
                        >
                            Sign in another way
                        </button>
                    )}
                    {onForgotPin && (
                        <button
                            type="button"
                            onClick={onForgotPin}
                            className={`w-full text-[11.5px] cursor-pointer text-center font-semibold ${
                                isPatient
                                    ? 'text-[#526580] hover:text-rose-600'
                                    : 'text-neutral-400 hover:text-rose-500'
                            }`}
                        >
                            Forgot PIN?
                        </button>
                    )}
                </div>
            </form>
        </>
    );

    if (embedded) {
        return <div className="w-full">{content}</div>;
    }

    return (
        <div
            className={
                isPatient
                    ? 'w-full rounded-[20px] sm:rounded-[24px] border border-[#E2ECFA] bg-white p-6 sm:p-8 shadow-[0_22px_60px_-16px_rgba(16,42,86,0.11)]'
                    : 'bg-white dark:bg-[#0b0f19] border border-neutral-100 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-xl shadow-purple-950/5 dark:shadow-black/50 w-full transition-colors'
            }
        >
            {content}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Example usage on another login page                                 */
/* ------------------------------------------------------------------ */
/*
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { PinLogin } from '@/components/login/PinLogin';

export function PatientPinLoginPage() {
  const navigate = useNavigate();
  const { loginWithApiUser } = useApp();

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-neutral-50/70 dark:bg-[#030712]">
      <div className="w-full max-w-lg">
        <PinLogin
          portal="patient"
          loginType="PATIENT"
          onLoginResponse={async (response, email, phone) => {
            if (!response?.success) throw new Error(response?.message || 'Login failed.');
            const access = response?.data?.access_token ?? response?.access_token;
            const refresh = response?.data?.refresh_token ?? response?.refresh_token;
            localStorage.setItem('access_token', access);
            if (refresh) localStorage.setItem('refresh_token', refresh);
            // build your profile from response.data.user and call:
            // loginWithApiUser(profile);
            navigate('/patient/dashboard');
          }}
          onOfflineUnlock={(profile) => {
            if (loginWithApiUser(profile)) navigate('/patient/dashboard');
          }}
          onForgotPin={() => navigate('/patient/forgot-pin')}
          onUseOtherMethod={() => navigate('/patient/login')}
        />
      </div>
    </div>
  );
}
*/