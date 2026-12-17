import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import {
  extractPatientRecord,
  getPatientByBarcodeApi,
  getPatientByIdApi,
  mapBarcodeScanPatient,
  searchPatientsApi,
  type Patient,
} from '@/api/api';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';

export const PATIENT_BARCODE_PREFIX = 'NXC:';
export const DEFAULT_HOSPITAL_NAME = 'NexaCare 360';
export const HOSPITAL_LOGO_SRC = '/nexacare-app-logo.png';

const MAX_BARCODE_LENGTH = 48;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/;

export type PatientBarcodeLookupKind =
  | 'invalid'
  | 'not_found'
  | 'duplicate'
  | 'network'
  | 'unauthorized'
  | 'api';

export class PatientBarcodeLookupError extends Error {
  kind: PatientBarcodeLookupKind;

  constructor(kind: PatientBarcodeLookupKind, message: string) {
    super(message);
    this.name = 'PatientBarcodeLookupError';
    this.kind = kind;
  }
}

export function patientBarcodeLookupMessage(error: unknown): string | null {
  if (error instanceof PatientBarcodeLookupError) {
    if (error.kind === 'unauthorized' && /session has expired/i.test(error.message)) return null;
    if (error.kind === 'invalid') return 'Invalid Barcode';
    if (error.kind === 'not_found') return 'Patient Not Found';
    if (error.kind === 'duplicate') return error.message;
    if (error.kind === 'unauthorized') return error.message;
    return 'Unable to Fetch Patient Details';
  }
  return 'Unable to Fetch Patient Details';
}

export function getPatientDisplayName(patient: Pick<Patient, 'first_name' | 'last_name' | 'name' | 'full_name'>): string {
  const combined = `${patient.first_name || ''} ${patient.last_name || ''}`.trim();
  const raw = combined || patient.full_name || patient.name || '';
  if (!raw) return 'Patient';
  return raw
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getPatientSafeIdentifier(patient: Pick<Patient, 'id' | 'patient_code' | 'barcode_number'>): string {
  const barcode = String(patient.barcode_number || '').trim();
  if (barcode) return barcode;
  const code = String(patient.patient_code || '').trim();
  if (code) return code;
  if (patient.id != null && String(patient.id).trim() !== '') return String(patient.id);
  return '';
}

export function formatHospitalBarcodeNumber(patientId: number | string): string {
  const numeric = Number(String(patientId).replace(/\D/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return '';
  return `NXH${String(Math.trunc(numeric)).padStart(7, '0')}`;
}

export function encodePatientBarcodeValue(
  patient: Pick<Patient, 'id' | 'patient_code' | 'barcode_number' | 'patient_id'>,
): string {
  const explicit = String(patient.barcode_number || '').trim();
  if (explicit) return explicit;
  const numericId = resolveInternalPatientId(patient as Patient & Record<string, unknown>);
  if (numericId != null) return formatHospitalBarcodeNumber(numericId);
  const identifier = getPatientSafeIdentifier(patient);
  if (!identifier) return '';
  if (/^NXH\d+$/i.test(identifier)) return identifier.toUpperCase();
  return `${PATIENT_BARCODE_PREFIX}${identifier}`;
}

export function parseScannedPatientIdentifier(raw: string): string | null {
  const value = String(raw || '')
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!value) return null;

  let identifier = value;
  const prefixed = identifier.match(/^NXC\s*[:\-_]\s*(.+)$/i);
  if (prefixed?.[1]) {
    identifier = prefixed[1].trim();
  }

  if (!identifier || identifier.length > MAX_BARCODE_LENGTH) return null;
  if (/\s/.test(identifier)) return null;
  if (!IDENTIFIER_PATTERN.test(identifier)) return null;
  return identifier;
}

export function resolveInternalPatientId(patient: Partial<Patient> & Record<string, unknown>): number | null {
  const candidates = [patient.id, patient.patient_id, patient.dbId, patient.db_id, patient.pk];
  for (const candidate of candidates) {
    if (candidate == null || candidate === '') continue;
    const text = String(candidate).trim();
    if (!/^\d+$/.test(text)) continue;
    const numeric = Number(text);
    if (Number.isFinite(numeric) && numeric > 0) return numeric;
  }
  return null;
}

function patientIdentifierValues(patient: Partial<Patient> & Record<string, unknown>): string[] {
  return [
    patient.barcode_number,
    patient.id,
    patient.patient_id,
    patient.patient_code,
    patient.patientCode,
    patient.uhid,
    patient.UHID,
    patient.mrn,
  ]
    .map((value) => String(value ?? '').trim().toLowerCase())
    .filter(Boolean);
}

export function isTempOrUnsavedPatientId(id: unknown): boolean {
  const value = String(id ?? '');
  return !value || /temp|offline|local/i.test(value) || Number(value) < 0;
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

function normalizeLookupPatient(raw: unknown): Patient | null {
  const mapped = mapBarcodeScanPatient(raw);
  const extracted = (mapped || extractPatientRecord(raw)) as (Patient & Record<string, unknown>) | null;
  const source = (extracted || (raw && typeof raw === 'object' ? raw : null)) as
    | (Partial<Patient> & Record<string, unknown>)
    | null;
  if (!source) return null;
  const numericId = resolveInternalPatientId(source);
  const code = String(source.patient_code || source.patientCode || source.uhid || '').trim();
  const barcode = String(source.barcode_number || '').trim();
  if (numericId == null && !code && !barcode && !source.first_name && !source.patient_name) return null;
  return {
    ...(source as Patient),
    id: numericId ?? (source.id as number),
    patient_code: code || source.patient_code,
    barcode_number: barcode || source.barcode_number,
  };
}

function unwrapSearchPatients(res: unknown): Patient[] {
  const record = (res || {}) as Record<string, unknown>;
  const data = (record.data && typeof record.data === 'object' ? record.data : record) as Record<string, unknown>;
  const nested = (data.data && typeof data.data === 'object' ? data.data : null) as Record<string, unknown> | null;
  const candidates = [
    data.items,
    data.patients,
    data.results,
    data.records,
    record.items,
    record.patients,
    record.results,
    nested?.items,
    nested?.patients,
    data.data,
    record.data,
    data,
    record,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate
        .map((item) => normalizeLookupPatient(item))
        .filter((item): item is Patient => Boolean(item));
    }
  }
  const single = normalizeLookupPatient(res);
  return single ? [single] : [];
}

function identifiersMatch(patient: Patient, identifier: string): boolean {
  const needle = identifier.trim().toLowerCase();
  if (!needle) return false;
  return patientIdentifierValues(patient as Patient & Record<string, unknown>).includes(needle);
}

function httpStatus(error: unknown): number {
  return Number(
    (error as { status?: number; response?: { status?: number } })?.status
      ?? (error as { response?: { status?: number } })?.response?.status,
  );
}

function lookupErrorFromUnknown(error: unknown): PatientBarcodeLookupError {
  if (error instanceof PatientBarcodeLookupError) return error;
  if (isBrowserOffline() || isNetworkFailureError(error)) {
    return new PatientBarcodeLookupError('network', 'Unable to Fetch Patient Details');
  }
  const status = httpStatus(error);
  if (status === 401) {
    return new PatientBarcodeLookupError('unauthorized', 'Your session has expired. Please log in again.');
  }
  if (status === 403) {
    return new PatientBarcodeLookupError('unauthorized', 'You are not authorized to view this patient.');
  }
  if (status === 404) {
    return new PatientBarcodeLookupError('not_found', 'Patient Not Found');
  }
  return new PatientBarcodeLookupError('api', 'Unable to Fetch Patient Details');
}

function patientMatchesScannedIdentifier(patient: Patient, identifier: string): boolean {
  if (identifiersMatch(patient, identifier)) return true;
  const scanned = identifier.trim().toUpperCase();
  const explicit = String(patient.barcode_number || '').trim().toUpperCase();
  const code = String(patient.patient_code || '').trim().toUpperCase();
  if (explicit && explicit === scanned) return true;
  if (code && code === scanned) return true;
  const internalId = resolveInternalPatientId(patient as Patient & Record<string, unknown>);
  if (internalId == null || explicit) return false;
  return formatHospitalBarcodeNumber(internalId).toUpperCase() === scanned;
}

async function ensureOpenablePatient(patient: Patient, identifier: string): Promise<Patient> {
  if (resolveInternalPatientId(patient as Patient & Record<string, unknown>) != null) return patient;
  const source = `${identifier} ${patient.barcode_number || ''}`;
  const nxh = source.match(/NXH0*(\d+)/i);
  if (!nxh?.[1] || isBrowserOffline()) return patient;
  const byId = await tryGetPatientById(String(Number(nxh[1])), identifier);
  return byId || patient;
}

async function tryGetPatientById(id: number | string, identifier: string): Promise<Patient | null> {
  try {
    const detailRes = await getPatientByIdApi(id);
    const detailed = normalizeLookupPatient(detailRes);
    if (!detailed || !patientMatchesScannedIdentifier(detailed, identifier)) return null;
    return hydratePatientRecord(detailed, identifier);
  } catch (error) {
    const status = httpStatus(error);
    if (status === 401 || status === 403 || isNetworkFailureError(error)) {
      throw lookupErrorFromUnknown(error);
    }
    if (!status || status === 400 || status === 404 || status === 405 || status === 422) return null;
    throw lookupErrorFromUnknown(error);
  }
}

async function hydratePatientRecord(patient: Patient, barcodeNumber?: string): Promise<Patient> {
  const barcode = barcodeNumber || String(patient.barcode_number || '').trim();
  const matchedId = resolveInternalPatientId(patient as Patient & Record<string, unknown>);
  if (matchedId == null) {
    return barcode ? { ...patient, barcode_number: barcode } : patient;
  }
  try {
    const detailRes = await getPatientByIdApi(matchedId);
    const detailed = normalizeLookupPatient(detailRes);
    if (detailed) {
      return {
        ...patient,
        ...detailed,
        barcode_number: barcode || detailed.barcode_number || patient.barcode_number,
        age: detailed.age ?? patient.age,
        hospital_name: detailed.hospital_name || patient.hospital_name,
        hospital_id: detailed.hospital_id ?? patient.hospital_id,
      };
    }
  } catch (error) {
    if (isNetworkFailureError(error)) {
      throw lookupErrorFromUnknown(error);
    }
  }
  return barcode ? { ...patient, barcode_number: barcode } : patient;
}

export async function lookupPatientByScannedValue(
  rawValue: string,
  localPatients: Patient[] = [],
): Promise<Patient> {
  const identifier = parseScannedPatientIdentifier(rawValue);
  if (!identifier) {
    throw new PatientBarcodeLookupError('invalid', 'Invalid Barcode');
  }

  const barcodeCandidates = Array.from(
    new Set(
      [
        String(rawValue || '').trim(),
        identifier,
        /^NXH\d+$/i.test(identifier) ? identifier.toUpperCase() : '',
        /^\d+$/.test(identifier) ? formatHospitalBarcodeNumber(identifier) : '',
      ].filter(Boolean),
    ),
  );

  if (!isBrowserOffline()) {
    let lastBarcodeError: unknown;
    for (const barcode of barcodeCandidates) {
      try {
        const barcodeRes = await getPatientByBarcodeApi(barcode);
        const scanned = normalizeLookupPatient(barcodeRes);
        if (scanned) {
          return ensureOpenablePatient(
            await hydratePatientRecord(scanned, String((scanned as Patient).barcode_number || barcode)),
            identifier,
          );
        }
      } catch (error) {
        lastBarcodeError = error;
        const status = Number(
          (error as { status?: number; response?: { status?: number } })?.status
            ?? (error as { response?: { status?: number } })?.response?.status,
        );
        if (status === 401 || status === 403) throw lookupErrorFromUnknown(error);
        if (status && status !== 400 && status !== 404 && status !== 405 && status !== 422) {
          if (!/^NXH\d+$/i.test(identifier)) throw lookupErrorFromUnknown(error);
          break;
        }
      }
    }
    if (lastBarcodeError && barcodeCandidates.length === 1 && !/^[A-Za-z0-9]/.test(identifier)) {
      throw lookupErrorFromUnknown(lastBarcodeError);
    }

    if (!/^\d+$/.test(identifier)) {
      try {
        const byUhId = await tryGetPatientById(identifier, identifier);
        if (byUhId) return byUhId;
      } catch (error) {
        const lookupError = lookupErrorFromUnknown(error);
        if (lookupError.kind === 'unauthorized' || lookupError.kind === 'network') throw lookupError;
        if (!/^NXH\d+$/i.test(identifier)) throw lookupError;
      }
    }
  }

  const localMatch = localPatients
    .map((patient) => normalizeLookupPatient(patient))
    .find((patient) => patient && patientMatchesScannedIdentifier(patient, identifier));
  const localId = localMatch ? resolveInternalPatientId(localMatch as Patient & Record<string, unknown>) : null;
  if (localMatch && localId != null) {
    try {
      return await ensureOpenablePatient(await hydratePatientRecord(localMatch, identifier), identifier);
    } catch (error) {
      if (isNetworkFailureError(error)) {
        throw lookupErrorFromUnknown(error);
      }
    }
    return ensureOpenablePatient(localMatch, identifier);
  }

  if (isBrowserOffline()) {
    throw new PatientBarcodeLookupError('network', 'Unable to Fetch Patient Details');
  }

  let searchMatches: Patient[] = [];
  const collectExactMatches = (res: unknown): Patient[] => {
    const results = unwrapSearchPatients(res);
    const exact = results.filter((patient) => patientMatchesScannedIdentifier(patient, identifier));
    if (exact.length > 0) return exact;
    if (/^NXH\d+$/i.test(identifier) || /^PAT[-_]/i.test(identifier)) return [];
    return results.length === 1 ? results : [];
  };
  try {
    const searchRes = await searchPatientsApi({ q: identifier, page: 1, size: 20 });
    searchMatches = collectExactMatches(searchRes);
    if (searchMatches.length === 0) {
      const retryRes = await searchPatientsApi({ search: identifier, page: 1, size: 20, _retried: true });
      searchMatches = collectExactMatches(retryRes);
    }
  } catch (error) {
    const lookupError = lookupErrorFromUnknown(error);
    if (lookupError.kind === 'unauthorized' || lookupError.kind === 'network') throw lookupError;
    if (!/^\d+$/.test(identifier) && !/^NXH\d+$/i.test(identifier)) throw lookupError;
  }

  if (searchMatches.length > 1) {
    throw new PatientBarcodeLookupError(
      'duplicate',
      'Multiple patients matched this barcode. Open the patient list and search by ID instead.',
    );
  }

  const matched = searchMatches[0];
  const matchedId = matched ? resolveInternalPatientId(matched as Patient & Record<string, unknown>) : null;
  if (matched && matchedId != null) {
    return ensureOpenablePatient(await hydratePatientRecord(matched, identifier), identifier);
  }
  if (matched) return ensureOpenablePatient(matched, identifier);

  if (/^\d+$/.test(identifier)) {
    const byNumericId = await tryGetPatientById(identifier, identifier);
    if (byNumericId) return byNumericId;
  }

  const nxhNumeric = identifier.match(/^NXH0*(\d+)$/i);
  if (nxhNumeric?.[1]) {
    const numericId = String(Number(nxhNumeric[1]));
    if (numericId !== '0' && numericId !== identifier) {
      const byEncodedId = await tryGetPatientById(numericId, identifier);
      if (byEncodedId) return byEncodedId;
    }
  }

  throw new PatientBarcodeLookupError('not_found', 'Patient Not Found');
}

export function formatPatientRegistrationDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/** USB scanners should only auto-open patient records, not medicine/SKU barcodes. */
export function isHardwarePatientBarcode(raw: string): boolean {
  return Boolean(extractHardwarePatientBarcode(raw));
}

export function extractHardwarePatientBarcode(raw: string): string | null {
  const value = String(raw || '')
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!value) return null;
  const nxh = value.match(/NXH\d{7,}/i);
  if (nxh?.[0]) return nxh[0].toUpperCase();
  const identifier = parseScannedPatientIdentifier(value);
  if (identifier && /^(NXH\d{3,}|PAT[-_][A-Za-z0-9._-]+)$/i.test(identifier)) {
    return identifier;
  }
  return null;
}
