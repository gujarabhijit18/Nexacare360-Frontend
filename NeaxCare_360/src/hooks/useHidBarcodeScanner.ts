import { useEffect, useRef } from 'react';
import { extractHardwarePatientBarcode } from '@/utils/patientBarcode';

const MAX_GAP_MS = 450;
const IDLE_COMMIT_MS = 220;
const MAX_LEN = 64;

function shouldIgnoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type.toLowerCase();
    if (['password', 'email', 'number', 'date', 'datetime-local', 'time', 'file', 'color', 'range'].includes(type)) {
      return true;
    }
  }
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

/**
 * Listens for USB / HID barcode scanners (keyboard wedge), including slower
 * IR readers such as HY DECODER S104. Scanners type a barcode then often send Enter.
 */
export function useHidBarcodeScanner(onScan: (barcode: string) => void, enabled = true): void {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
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
      onScanRef.current(extracted);
      return true;
    };

    const scheduleIdleCommit = () => {
      clearIdle();
      if (!extractHardwarePatientBarcode(buffer)) return;
      idleTimer = window.setTimeout(() => {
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

      if (isCommitKey(event)) {
        if (extractHardwarePatientBarcode(buffer)) {
          event.preventDefault();
          event.stopPropagation();
          emit(buffer);
        } else {
          reset();
        }
        return;
      }

      if (event.key === 'Shift') return;
      if (event.key.length !== 1) {
        if (event.key !== 'Unidentified') reset();
        return;
      }

      if (lastAt && now - lastAt > MAX_GAP_MS) {
        buffer = '';
      }

      buffer += event.key;
      lastAt = now;
      if (/NXH/i.test(buffer) || /^PAT[-_]/i.test(buffer)) {
        event.preventDefault();
        event.stopPropagation();
      }
      if (buffer.length > MAX_LEN) {
        const extracted = extractHardwarePatientBarcode(buffer);
        if (extracted) {
          event.preventDefault();
          event.stopPropagation();
          emit(buffer);
          return;
        }
        reset();
        return;
      }

      if (extractHardwarePatientBarcode(buffer)) {
        scheduleIdleCommit();
      }
    };

    const onPasteOrInput = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;
      if (shouldIgnoreTarget(target)) return;
      const extracted = extractHardwarePatientBarcode(target.value);
      if (!extracted) return;
      if (String(target.value).trim().toUpperCase() === extracted || /NXH\d{7,}/i.test(target.value)) {
        const cleaned = target.value.replace(/NXH\d{7,}/gi, '').trim();
        if (cleaned !== target.value) {
          target.value = cleaned;
          target.dispatchEvent(new Event('input', { bubbles: true }));
        }
        emit(extracted);
      }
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
