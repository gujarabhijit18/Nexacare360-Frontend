import { useEffect, useRef } from 'react';
import { extractHardwarePatientBarcode } from '@/utils/patientBarcode';

const MAX_GAP_MS = 450;
const IDLE_COMMIT_MS = 220;
const MAX_LEN = 64;
const SCANNER_AVG_GAP_MS = 90;
const SCANNER_ENTER_WINDOW_MS = 900;

function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type.toLowerCase();
    return type === 'text' || type === 'search' || type === 'tel' || type === '';
  }
  return false;
}

function shouldIgnoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('[data-hid-barcode-ignore="true"]')) return true;
  if (isTextEntryTarget(target)) return false;
  const tag = target.tagName;
  if (tag === 'SELECT') return true;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
  return false;
}

function isCommitKey(event: KeyboardEvent): boolean {
  return (
    event.key === 'Enter' ||
    event.key === 'Tab' ||
    event.key === 'NumpadEnter' ||
    event.code === 'Enter' ||
    event.code === 'NumpadEnter' ||
    event.key === '\r' ||
    event.key === '\n'
  );
}

function characterFromEvent(event: KeyboardEvent): string {
  if (event.key && event.key.length === 1 && event.key !== 'Unidentified') return event.key;
  const code = event.code || '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return code.slice(6);
  return '';
}

function isScannerBurst(firstAt: number, lastAt: number, length: number): boolean {
  if (!firstAt || length < 4) return false;
  const gaps = length - 1;
  return (lastAt - firstAt) / gaps <= SCANNER_AVG_GAP_MS;
}

function clearScannedTextFromFocusedField(scanned: string) {
  const el = document.activeElement;
  if (!(el instanceof HTMLInputElement) && !(el instanceof HTMLTextAreaElement)) return;
  if (el.closest('[data-hid-barcode-ignore="true"]')) return;
  const current = el.value;
  if (!current) return;
  const upper = scanned.toUpperCase();
  const idx = current.toUpperCase().indexOf(upper);
  let next = current;
  if (idx >= 0) {
    next = `${current.slice(0, idx)}${current.slice(idx + scanned.length)}`.trim();
  } else if (upper.startsWith(current.toUpperCase()) && current.trim().length >= 2) {
    next = '';
  } else if (extractHardwarePatientBarcode(current)) {
    next = current.replace(/NXH\d{7,}/gi, '').replace(/PAT[-_][A-Za-z0-9._-]+/gi, '').trim();
  } else {
    return;
  }
  if (next === current) return;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, next);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Listens for USB / HID barcode scanners (keyboard wedge), including slower
 * IR readers such as HY DECODER S104 when focus is not in a text field.
 * Scanners type a barcode then often send Enter.
 */
export function useHidBarcodeScanner(onScan: (barcode: string) => void, enabled = true): void {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let firstAt = 0;
    let lastAt = 0;
    let idleTimer: number | null = null;
    let lastEmitted = { value: '', at: 0 };

    const clearIdle = () => {
      if (idleTimer != null) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const reset = () => {
      buffer = '';
      firstAt = 0;
      lastAt = 0;
      clearIdle();
    };

    const emit = (raw: string) => {
      const extracted = extractHardwarePatientBarcode(raw);
      if (!extracted) return false;
      const now = Date.now();
      if (lastEmitted.value === extracted && now - lastEmitted.at < 1800) {
        reset();
        return true;
      }
      lastEmitted = { value: extracted, at: now };
      reset();
      clearScannedTextFromFocusedField(extracted);
      onScanRef.current(extracted);
      return true;
    };

    const scheduleIdleCommit = () => {
      clearIdle();
      if (!extractHardwarePatientBarcode(buffer)) return;
      idleTimer = window.setTimeout(() => {
        const editable = isTextEntryTarget(document.activeElement);
        if (editable && !isScannerBurst(firstAt, lastAt, buffer.length)) {
          reset();
          return;
        }
        emit(buffer);
      }, IDLE_COMMIT_MS);
    };

    const handler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.isComposing) return;
      if (shouldIgnoreTarget(event.target)) {
        reset();
        return;
      }

      const now = performance.now();
      const editable = isTextEntryTarget(event.target);

      if (isCommitKey(event)) {
        const extracted = extractHardwarePatientBarcode(buffer);
        const fastEnough = isScannerBurst(firstAt, lastAt, buffer.length)
          || (buffer.length >= 8 && firstAt > 0 && now - firstAt <= SCANNER_ENTER_WINDOW_MS);
        if (extracted && (!editable || fastEnough)) {
          event.preventDefault();
          event.stopPropagation();
          emit(buffer);
        } else {
          reset();
        }
        return;
      }

      if (event.key === 'Shift') return;
      const char = characterFromEvent(event);
      if (!char) {
        if (event.key !== 'Unidentified') reset();
        return;
      }

      if (lastAt && now - lastAt > MAX_GAP_MS) {
        buffer = '';
        firstAt = 0;
      }

      buffer += char;
      if (!firstAt) firstAt = now;
      lastAt = now;

      const burst = isScannerBurst(firstAt, lastAt, buffer.length);
      const looksLikePatient = /NXH/i.test(buffer) || /^PAT[-_]/i.test(buffer);
      if (looksLikePatient && (!editable || burst)) {
        event.preventDefault();
        event.stopPropagation();
      }
      if (buffer.length > MAX_LEN) {
        const extracted = extractHardwarePatientBarcode(buffer);
        if (extracted && (!editable || burst)) {
          event.preventDefault();
          event.stopPropagation();
          emit(buffer);
          return;
        }
        reset();
        return;
      }

      if (extractHardwarePatientBarcode(buffer) && (!editable || burst)) {
        scheduleIdleCommit();
      }
    };

    const onPasteOrInput = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;
      if (shouldIgnoreTarget(target)) return;
      const previousLength = Number(target.dataset.hidPrevLength || '0');
      target.dataset.hidPrevLength = String(target.value.length);
      const extracted = extractHardwarePatientBarcode(target.value);
      if (!extracted) return;
      const inserted = target.value.length - previousLength;
      if (inserted < Math.min(6, extracted.length)) return;
      clearScannedTextFromFocusedField(extracted);
      emit(extracted);
    };

    window.addEventListener('keydown', handler, true);
    document.addEventListener('input', onPasteOrInput, true);
    return () => {
      clearIdle();
      window.removeEventListener('keydown', handler, true);
      document.removeEventListener('input', onPasteOrInput, true);
    };
  }, [enabled]);
}
