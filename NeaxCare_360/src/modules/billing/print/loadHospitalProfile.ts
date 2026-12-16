import { getHospitalByIdApi, getHospitalSettingsApi, resolveUploadFileUrl } from '@/api/api';
import { getBillingSettings } from '@/services/settingsService';
import { resolveTenantHospitalId } from '@/utils/tenantHospitalId';
import type { HospitalPrintProfile } from './billPrintModel';

type DataRecord = Record<string, unknown>;

function asRecord(value: unknown): DataRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as DataRecord;
}

function unwrap(value: unknown): DataRecord | null {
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

function joinAddress(record: DataRecord | null): string {
  if (!record) return '';
  const direct = text(record.address, record.full_address, record.hospital_address, record.location_address);
  const city = text(record.city);
  const state = text(record.state);
  const pin = text(record.pincode, record.postal_code, record.zip_code);
  const parts = [direct, city, state, pin].filter(Boolean);
  return [...new Set(parts)].join(', ');
}

function resolveLogo(record: DataRecord | null, keys: string[]): string {
  for (const key of keys) {
    const raw = text(record?.[key]);
    if (!raw) continue;
    if (/^(https?:|data:image\/|blob:)/i.test(raw)) return raw;
    const resolved = resolveUploadFileUrl(raw);
    return resolved || (raw.startsWith('/') ? raw : `/${raw}`);
  }
  return '';
}

const cachedProfiles = new Map<string, { expiresAt: number; profile: HospitalPrintProfile }>();
const CACHE_TTL_MS = 60_000;

export async function loadHospitalPrintProfile(): Promise<HospitalPrintProfile> {
  let storedName: string;
  try {
    storedName = text(window.localStorage.getItem('hospital_name'));
  } catch {
    storedName = '';
  }

  const hospitalId = resolveTenantHospitalId();
  if (!hospitalId) {
    return {
      name: storedName,
      address: '',
      phone: '',
      email: '',
      gstin: '',
      logoUrl: '',
      website: '',
      isNabhAccredited: false,
      accreditationLogoUrl: '',
    };
  }

  const cacheKey = String(hospitalId);
  const cached = cachedProfiles.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.profile;
  }

  const [hospitalRes, settingsRes, billingRes] = await Promise.all([
    getHospitalByIdApi(hospitalId).catch(() => null),
    getHospitalSettingsApi(hospitalId).catch(() => null),
    getBillingSettings(hospitalId).catch(() => null),
  ]);

  const hospital = unwrap(hospitalRes);
  const settings = unwrap(settingsRes);
  const billing = asRecord(billingRes);
  const address = joinAddress(hospital) || joinAddress(settings);

  const logoKeys = ['logo_url', 'logo_path', 'logo', 'hospital_logo'];
  const accKeys = ['accreditation_logo_url', 'accreditation_logo_path', 'nabh_logo_url', 'nabh_logo'];

  const isNabh = Boolean(
    hospital?.is_nabh_accredited ??
      settings?.is_nabh_accredited ??
      false,
  );

  const profile: HospitalPrintProfile = {
    name: text(
      hospital?.name,
      hospital?.hospital_name,
      hospital?.hospitalName,
      settings?.hospital_name,
      settings?.facility_name,
      settings?.name,
      storedName,
    ),
    address,
    phone: text(
      hospital?.phone,
      hospital?.contact_number,
      hospital?.mobile_number,
      settings?.phone,
      settings?.contact_number,
      settings?.helpline_phone,
    ),
    email: text(hospital?.email, hospital?.contact_email, settings?.email, settings?.contact_email),
    gstin: text(
      hospital?.gstin,
      hospital?.gst_number,
      hospital?.gst_no,
      settings?.gstin,
      settings?.gst_number,
      billing?.gstin,
      billing?.gst_number,
    ),
    logoUrl: resolveLogo(hospital, logoKeys) || resolveLogo(settings, logoKeys),
    website: text(hospital?.website, settings?.website),
    isNabhAccredited: isNabh,
    accreditationLogoUrl: isNabh
      ? resolveLogo(hospital, accKeys) || resolveLogo(settings, accKeys)
      : '',
  };

  cachedProfiles.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, profile });
  return profile;
}
