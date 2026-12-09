import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import type { Patient } from '../api/api';

export const PATIENT_BARCODE_PREFIX = 'NXC:';
export const DEFAULT_HOSPITAL_NAME = 'NexaCare 360';
export const HOSPITAL_LOGO_SRC = '/nexacare-app-logo.png';

export function getPatientDisplayName(
  patient: Pick<Patient, 'first_name' | 'last_name' | 'name' | 'full_name'>,
): string {
  const combined = `${patient.first_name || ''} ${patient.last_name || ''}`.trim();
  const raw = combined || patient.full_name || patient.name || '';
  if (!raw) return 'Patient';
  return raw
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getPatientSafeIdentifier(patient: Pick<Patient, 'id' | 'patient_code'>): string {
  const code = String(patient.patient_code || '').trim();
  if (code) return code;
  if (patient.id != null && String(patient.id).trim() !== '') return String(patient.id);
  return '';
}

export function encodePatientBarcodeValue(patient: Pick<Patient, 'id' | 'patient_code'>): string {
  const identifier = getPatientSafeIdentifier(patient);
  if (!identifier) return '';
  return `${PATIENT_BARCODE_PREFIX}${identifier}`;
}

export function formatPatientRegistrationDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function generateCode128DataUrl(value: string): string {
  if (!value) return '';
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, value, {
    format: 'CODE128',
    displayValue: true,
    fontSize: 12,
    margin: 8,
    height: 56,
    width: 1.8,
    background: '#ffffff',
    lineColor: '#0f172a',
  });
  return canvas.toDataURL('image/png');
}

export async function generateQrCodeDataUrl(value: string): Promise<string> {
  if (!value) return '';
  return QRCode.toDataURL(value, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 220,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}
