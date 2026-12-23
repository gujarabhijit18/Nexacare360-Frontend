import { getHospitalByIdApi, getHospitalSettingsApi } from '@/api/api';
import { getBillingSettings } from '@/services/settingsService';
import { resolveTenantHospitalId } from '@/utils/tenantHospitalId';
import type { HospitalPrintProfile } from './billPrintModel';

function asRecord(value: unknown): Record<string, any> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, any>;
}

function unwrap(value: unknown): Record<string, any> | null {
  const root = asRecord(value);
  if (!root) return null;
  return asRecord(root.data) ?? asRecord(root.hospital) ?? root;
}

function text(...values: unknown[]): string {
  for (const value of values) {
    if (value == null) continue;
    const raw = String(value).trim();
    if (raw && raw !== 'null' && raw !== 'undefined') return raw;
  }
  return '';
}

function joinAddress(record: Record<string, any> | null): string {
  if (!record) return '';
  const direct = text(record.address, record.full_address, record.hospital_address, record.location_address);
  const city = text(record.city);
  const state = text(record.state);
  const pin = text(record.pincode, record.postal_code, record.zip_code);
  const parts = [direct, city, state, pin].filter(Boolean);
  return [...new Set(parts)].join(', ');
}

function logoUrl(record: Record<string, any> | null): string {
  const raw = text(record?.logo_url, record?.logo, record?.logo_path, record?.hospital_logo);
  if (!raw) return '';
  if (/^(https?:|data:image\/|\/)/i.test(raw)) return raw;
  return raw;
}

export async function loadHospitalPrintProfile(): Promise<HospitalPrintProfile> {
  let storedName = '';
  try {
    storedName = text(window.localStorage.getItem('hospital_name'));
  } catch {
    storedName = '';
  }

  const empty: HospitalPrintProfile = {
    name: storedName,
    address: '',
    phone: '',
    email: '',
    gstin: '',
    logoUrl: '',
  };

  const hospitalId = resolveTenantHospitalId();
  if (!hospitalId) return empty;

  const [hospitalRes, settingsRes] = await Promise.all([
    getHospitalByIdApi(hospitalId).catch(() => null),
    getHospitalSettingsApi(hospitalId).catch(() => null),
  ]);

  let billing: Record<string, any> | null = null;
  try {
    billing = asRecord(await getBillingSettings(hospitalId));
  } catch {
    billing = null;
  }

  const hospital = unwrap(hospitalRes);
  const settings = unwrap(settingsRes);
  const address = joinAddress(hospital) || joinAddress(settings);

  return {
    name: text(hospital?.name, hospital?.hospital_name, hospital?.hospitalName, settings?.hospital_name, settings?.facility_name, settings?.name, storedName),
    address,
    phone: text(hospital?.phone, hospital?.contact_number, hospital?.mobile_number, settings?.phone, settings?.contact_number, settings?.helpline_phone),
    email: text(hospital?.email, hospital?.contact_email, settings?.email, settings?.contact_email),
    gstin: text(hospital?.gstin, hospital?.gst_number, hospital?.gst_no, settings?.gstin, settings?.gst_number, billing?.gstin, billing?.gst_number),
    logoUrl: logoUrl(hospital) || logoUrl(settings),
  };
}
