import { useCallback, useEffect, useRef, type ClipboardEvent, type FocusEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { QUICK_PIN_LENGTH, sanitizePinInput } from '@/utils/pinValidation';

export interface PinInputProps {
  value: string;
  onChange: (pin: string) => void;
  id?: string;
  name?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Applied to each digit box; default off so password managers do not capture Set/Change PIN. */
  autoComplete?: string;
  className?: string;
  /** Marks the group invalid for assistive tech. */
  error?: boolean;
  ariaLabel?: string;
  onComplete?: (pin: string) => void;
}

function digitAt(value: string, index: number): string {
  return value[index] ?? '';
}

export function PinInput({
  value,
  onChange,
  id,
  name,
  disabled = false,
  autoFocus = false,
  autoComplete = 'off',
  className,
  error = false,
  ariaLabel = 'PIN',
  onComplete,
}: PinInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const pin = sanitizePinInput(value);

  useEffect(() => {
    if (!autoFocus || disabled) return;
    inputsRef.current[0]?.focus();
  }, [autoFocus, disabled]);

  const emit = useCallback(
    (next: string) => {
      const sanitized = sanitizePinInput(next);
      onChange(sanitized);
      if (sanitized.length === QUICK_PIN_LENGTH) {
        onComplete?.(sanitized);
      }
    },
    [onChange, onComplete]
  );

  const focusIndex = (index: number) => {
    const bounded = Math.max(0, Math.min(index, QUICK_PIN_LENGTH - 1));
    inputsRef.current[bounded]?.focus();
    inputsRef.current[bounded]?.select();
  };

  const handleChange = (raw: string, index: number) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      return;
    }

    if (digits.length > 1) {
      const merged = (pin.slice(0, index) + digits).slice(0, QUICK_PIN_LENGTH);
      emit(merged);
      focusIndex(Math.min(index + digits.length, QUICK_PIN_LENGTH - 1));
      return;
    }

    const chars = Array.from({ length: QUICK_PIN_LENGTH }, (_, i) => digitAt(pin, i));
    chars[index] = digits;
    const next = chars.join('');
    emit(next);
    if (index < QUICK_PIN_LENGTH - 1) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const chars = Array.from({ length: QUICK_PIN_LENGTH }, (_, i) => digitAt(pin, i));
      if (chars[index]) {
        chars[index] = '';
        emit(chars.join(''));
      } else if (index > 0) {
        chars[index - 1] = '';
        emit(chars.join(''));
        focusIndex(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusIndex(index - 1);
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusIndex(index + 1);
      return;
    }

    if (event.key === 'Delete') {
      event.preventDefault();
      const chars = Array.from({ length: QUICK_PIN_LENGTH }, (_, i) => digitAt(pin, i));
      chars[index] = '';
      emit(chars.join(''));
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    event.preventDefault();
    const pasted = sanitizePinInput(event.clipboardData.getData('text'));
    if (!pasted) return;
    const merged = (pin.slice(0, index) + pasted).slice(0, QUICK_PIN_LENGTH);
    emit(merged);
    focusIndex(Math.min(index + pasted.length, QUICK_PIN_LENGTH - 1));
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    event.target.select();
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-invalid={error || undefined}
      className={cn('grid grid-cols-4 gap-2 sm:gap-2.5 min-w-0', className)}
    >
      {name ? <input type="hidden" name={name} value={pin} disabled={disabled} /> : null}
      {Array.from({ length: QUICK_PIN_LENGTH }).map((_, index) => {
        const filled = Boolean(digitAt(pin, index));
        return (
          <input
            key={index}
            id={index === 0 ? id : undefined}
            ref={(el) => {
              inputsRef.current[index] = el;
            }}
            type="password"
            inputMode="numeric"
            autoComplete={index === 0 ? autoComplete : 'off'}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            pattern="[0-9]*"
            maxLength={1}
            enterKeyHint={index === QUICK_PIN_LENGTH - 1 ? 'done' : 'next'}
            disabled={disabled}
            aria-label={`${ariaLabel} digit ${index + 1} of ${QUICK_PIN_LENGTH}`}
            aria-invalid={error || undefined}
            value={digitAt(pin, index)}
            onChange={(e) => handleChange(e.target.value, index)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            onPaste={(e) => handlePaste(e, index)}
            onFocus={handleFocus}
            className={cn(
              'w-full h-12 text-center rounded-xl border text-lg font-black outline-none transition-all',
              'text-neutral-900 dark:text-white',
              filled
                ? 'border-[#5B2D6E] dark:border-purple-400 bg-white dark:bg-slate-900 shadow-sm ring-2 ring-[#5B2D6E]/15 dark:ring-purple-500/20'
                : 'border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 focus:border-[#5B2D6E] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#5B2D6E]/20 dark:focus:ring-purple-500/20',
              error && 'border-rose-400 dark:border-rose-400 ring-2 ring-rose-400/20',
              disabled && 'opacity-60 cursor-not-allowed'
            )}
          />
        );
      })}
    </div>
  );
}
