import { QUICK_PIN_LENGTH } from '@/types/auth';

export { QUICK_PIN_LENGTH };

const PIN_DIGIT_PATTERN = /^\d*$/;
const COMPLETE_PIN_PATTERN = new RegExp(`^\\d{${QUICK_PIN_LENGTH}}$`);

export const PIN_REQUIRED_MESSAGE = `PIN must contain exactly ${QUICK_PIN_LENGTH} numbers.`;
export const PIN_CONFIRM_MISMATCH_MESSAGE = 'PIN and Confirmation PIN must match.';

/** Keep only numeric characters, capped at 4 digits. */
export function sanitizePinInput(raw: string | null | undefined): string {
  if (raw == null) return '';
  return String(raw).replace(/\D/g, '').slice(0, QUICK_PIN_LENGTH);
}

export function isCompletePin(pin: string | null | undefined): boolean {
  return COMPLETE_PIN_PATTERN.test(pin ?? '');
}

/**
 * Any 4-digit numeric PIN is valid (including 0000, 1111, 1234, 4321).
 * Rejects empty, non-numeric, and wrong-length values only.
 */
export function getPinError(pin: string | null | undefined): string | undefined {
  const value = pin ?? '';
  if (!PIN_DIGIT_PATTERN.test(value) || value.length !== QUICK_PIN_LENGTH) {
    return PIN_REQUIRED_MESSAGE;
  }
  return undefined;
}

export function getConfirmPinError(
  pin: string | null | undefined,
  confirmPin: string | null | undefined
): string | undefined {
  const pinError = getPinError(pin);
  if (pinError) return pinError;
  if ((confirmPin ?? '') !== pin) {
    return PIN_CONFIRM_MISMATCH_MESSAGE;
  }
  return undefined;
}

export function validatePin(pin: string | null | undefined): {
  ok: boolean;
  pin: string;
  error?: string;
} {
  const sanitized = sanitizePinInput(pin);
  const error = getPinError(pin ?? '');
  if (error) {
    return { ok: false, pin: sanitized, error };
  }
  return { ok: true, pin: sanitized };
}

export function validatePinPair(
  pin: string | null | undefined,
  confirmPin: string | null | undefined
): {
  ok: boolean;
  pin: string;
  confirmPin: string;
  error?: string;
} {
  const sanitizedPin = sanitizePinInput(pin);
  const sanitizedConfirm = sanitizePinInput(confirmPin);
  const error = getConfirmPinError(pin ?? '', confirmPin ?? '');
  if (error) {
    return { ok: false, pin: sanitizedPin, confirmPin: sanitizedConfirm, error };
  }
  return { ok: true, pin: sanitizedPin, confirmPin: sanitizedConfirm };
}
