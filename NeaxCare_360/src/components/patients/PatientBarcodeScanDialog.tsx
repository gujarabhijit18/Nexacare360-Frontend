import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, Loader2, ScanBarcode, Usb } from 'lucide-react';
import type { Patient } from '@/api/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  PatientBarcodeLookupError,
  extractHardwarePatientBarcode,
  lookupPatientByScannedValue,
  parseScannedPatientIdentifier,
  patientBarcodeLookupMessage,
} from '@/utils/patientBarcode';

interface PatientBarcodeScanDialogProps {
  open: boolean;
  localPatients?: Patient[];
  onOpenChange: (open: boolean) => void;
  onPatientFound: (patient: Patient) => void;
}

type ScanStatus = 'idle' | 'scanning' | 'loading' | 'error';

function cameraErrorMessage(error: unknown): string {
  const err = error as { name?: string; message?: string };
  if (err?.name === 'NotAllowedError' || /permission/i.test(err?.message || '')) {
    return 'Camera permission was denied. Allow camera access or use a USB scanner.';
  }
  if (err?.name === 'NotFoundError' || /requested device not found|no camera/i.test(err?.message || '')) {
    return 'No camera is available on this device. Use a USB barcode scanner instead.';
  }
  if (err?.name === 'NotReadableError') {
    return 'The camera is already in use by another application.';
  }
  return err?.message || 'Unable to start the camera scanner.';
}

export function PatientBarcodeScanDialog({
  open,
  localPatients = [],
  onOpenChange,
  onPatientFound,
}: PatientBarcodeScanDialogProps) {
  const scannerHostId = `patient-barcode-scanner-${useId().replace(/:/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lookingUpRef = useRef(false);
  const lastScanRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });
  const hardwareInputRef = useRef<HTMLInputElement>(null);
  const [hardwareValue, setHardwareValue] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [status, setStatus] = useState<ScanStatus>('idle');
  const [message, setMessage] = useState('Scan a patient barcode or QR code to open the profile.');

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setCameraOn(false);
    if (!scanner) return;
    try {
      if (scanner.isScanning) await scanner.stop();
    } catch {
      /* already stopped */
    }
    try {
      scanner.clear();
    } catch {
      /* ignore */
    }
  }, []);

  const resolveScan = useCallback(async (raw: string) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed || lookingUpRef.current) return;

    const now = Date.now();
    if (lastScanRef.current.value === trimmed && now - lastScanRef.current.at < 2500) {
      return;
    }
    lastScanRef.current = { value: trimmed, at: now };

    if (!parseScannedPatientIdentifier(trimmed)) {
      setStatus('error');
      setMessage('Invalid Barcode');
      return;
    }

    lookingUpRef.current = true;
    setStatus('loading');
    setMessage('Looking up patient…');
    try {
      const patient = await lookupPatientByScannedValue(trimmed, localPatients);
      setStatus('idle');
      setMessage('Patient Found');
      setHardwareValue('');
      await stopCamera();
      onOpenChange(false);
      onPatientFound(patient);
    } catch (error) {
      const fallback = patientBarcodeLookupMessage(error)
        || (error instanceof PatientBarcodeLookupError ? error.message : 'Unable to Fetch Patient Details');
      setStatus('error');
      setMessage(fallback);
    } finally {
      lookingUpRef.current = false;
    }
  }, [localPatients, onOpenChange, onPatientFound, stopCamera]);

  const startCamera = useCallback(async () => {
    setStatus('scanning');
    setMessage('Starting camera…');
    try {
      await stopCamera();
      const scanner = new Html5Qrcode(scannerHostId, {
        verbose: false,
        formatsToSupport: [Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.QR_CODE],
      });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 140 } },
        (decoded) => {
          void resolveScan(decoded);
        },
        () => undefined,
      );
      setCameraOn(true);
      setStatus('scanning');
      setMessage('Point the camera at a Code 128 barcode or QR code.');
    } catch (error) {
      setCameraOn(false);
      setStatus('error');
      setMessage(cameraErrorMessage(error));
    }
  }, [resolveScan, scannerHostId, stopCamera]);

  useEffect(() => {
    if (!open) {
      void stopCamera();
      setHardwareValue('');
      setStatus('idle');
      setMessage('Scan a patient barcode or QR code to open the profile.');
      lookingUpRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => hardwareInputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [open, stopCamera]);

  useEffect(() => {
    if (!open) return;
    const extracted = extractHardwarePatientBarcode(hardwareValue);
    if (!extracted) return;
    const timer = window.setTimeout(() => {
      void resolveScan(hardwareValue);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [hardwareValue, open, resolveScan]);

  useEffect(() => () => {
    void stopCamera();
  }, [stopCamera]);

  const submitHardware = (event: FormEvent) => {
    event.preventDefault();
    void resolveScan(hardwareValue);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) void stopCamera();
        onOpenChange(next);
      }}
    >
      <DialogContent className="w-[min(100%,32rem)] max-w-[calc(100vw-1.5rem)] dark:bg-slate-900 dark:border-white/10">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white pr-6">
            Scan patient barcode
          </DialogTitle>
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            Use a USB scanner, or the device camera for barcode and QR codes.
          </p>
        </DialogHeader>

        <form onSubmit={submitHardware} className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
            <Usb size={13} /> USB / hardware scanner
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              ref={hardwareInputRef}
              value={hardwareValue}
              autoComplete="off"
              data-hid-barcode-ignore="true"
              placeholder="Scan or type barcode (e.g. NXH0000087)"
              onChange={(event) => setHardwareValue(event.target.value)}
              className="font-mono"
            />
            <Button
              type="submit"
              disabled={status === 'loading' || !hardwareValue.trim()}
              className="bg-cyan-600 hover:bg-cyan-700 text-white shrink-0"
            >
              {status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <ScanBarcode size={14} />}
              Look up
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
              <Camera size={13} /> Camera scanner
            </p>
            {cameraOn ? (
              <Button type="button" size="sm" variant="outline" onClick={() => void stopCamera()}>
                Stop camera
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void startCamera()}
                className="border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300"
              >
                Start camera
              </Button>
            )}
          </div>
          <div
            id={scannerHostId}
            className="min-h-[180px] overflow-hidden rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-950/40"
          />
        </div>

        <div
          className={`rounded-xl px-3 py-2 text-sm ${
            status === 'error'
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
              : status === 'loading'
                ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-200'
                : 'bg-neutral-50 text-neutral-600 dark:bg-white/5 dark:text-neutral-300'
          }`}
        >
          {status === 'loading' && <Loader2 size={14} className="inline animate-spin mr-1.5" />}
          {message}
        </div>
      </DialogContent>
    </Dialog>
  );
}
