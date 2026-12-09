import { useEffect, useState } from 'react';
import type { Patient } from '@/api/api';
import {
  DEFAULT_HOSPITAL_NAME,
  HOSPITAL_LOGO_SRC,
  encodePatientBarcodeValue,
  formatPatientRegistrationDate,
  generateCode128DataUrl,
  generateQrCodeDataUrl,
  getPatientDisplayName,
  getPatientSafeIdentifier,
} from '@/utils/patientBarcode';

export interface PatientBarcodeCardProps {
  patient: Patient;
  hospitalName?: string;
  cardId?: string;
}

export function PatientBarcodeCard({
  patient,
  hospitalName = DEFAULT_HOSPITAL_NAME,
  cardId = 'patient-barcode-card',
}: PatientBarcodeCardProps) {
  const identifier = getPatientSafeIdentifier(patient);
  const encoded = encodePatientBarcodeValue(patient);
  const [barcodeSrc, setBarcodeSrc] = useState('');
  const [qrSrc, setQrSrc] = useState('');

  useEffect(() => {
    if (!encoded) {
      setBarcodeSrc('');
      setQrSrc('');
      return;
    }
    try {
      setBarcodeSrc(generateCode128DataUrl(encoded));
    } catch {
      setBarcodeSrc('');
    }
    let cancelled = false;
    generateQrCodeDataUrl(encoded)
      .then((url) => {
        if (!cancelled) setQrSrc(url);
      })
      .catch(() => {
        if (!cancelled) setQrSrc('');
      });
    return () => {
      cancelled = true;
    };
  }, [encoded]);

  return (
    <article
      id={cardId}
      className="w-full max-w-[36rem] mx-auto overflow-hidden rounded-2xl border border-cyan-700/20 bg-white text-slate-900 shadow-lg"
    >
      <header className="flex items-center gap-3 bg-gradient-to-r from-cyan-700 to-sky-600 px-4 py-3 text-white">
        <img
          src={HOSPITAL_LOGO_SRC}
          alt=""
          className="h-10 w-10 rounded-lg bg-white object-contain p-1"
        />
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-100">Patient identification</p>
          <h3 className="truncate text-sm font-bold sm:text-base">{hospitalName}</h3>
        </div>
      </header>

      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="min-w-0 space-y-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient name</p>
            <p className="text-lg font-bold leading-tight text-slate-900 break-words">{getPatientDisplayName(patient)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient ID / UHID</p>
              <p className="font-mono text-sm font-semibold text-cyan-800 break-all">{identifier || '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Registration date</p>
              <p className="text-sm font-semibold text-slate-800">{formatPatientRegistrationDate(patient.created_at)}</p>
            </div>
          </div>
        </div>
        <div className="flex justify-center">
          {qrSrc ? (
            <img src={qrSrc} alt={`QR code for patient ${identifier}`} className="h-28 w-28 rounded-lg border border-slate-200 bg-white p-1" />
          ) : (
            <div className="h-28 w-28 rounded-lg border border-dashed border-slate-200 bg-slate-50" />
          )}
        </div>
      </div>

      <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
        {barcodeSrc ? (
          <img src={barcodeSrc} alt={`Code 128 barcode for patient ${identifier}`} className="mx-auto h-16 w-full max-w-md object-contain" />
        ) : (
          <p className="text-center text-xs text-slate-400">Barcode unavailable</p>
        )}
        <p className="mt-1 text-center text-[10px] text-slate-400">Contains Patient ID only · Code 128 + QR</p>
      </div>
    </article>
  );
}
