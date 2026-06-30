import { getApiErrorMessage, getLatestBedVitalsApi, listIcuDevicesApi, listFloorsApi } from '@/api/api';
import type { BedApiBed, BedApiFloor, BedApiRoom } from '@/api/api';
import type { AIModuleKpi } from '@/components/ai/AIModulePageShell';
import { Activity, AlertTriangle, Monitor, Stethoscope, Users } from 'lucide-react';
import type { IcuDevice, LiveVitals, LiveVitalsEcgData, MonitoredBedOption } from '@/types/liveVitals';

function pickNumber(source: Record<string, unknown>, ...keys: string[]): number {
  for (const key of keys) {
    const value = source[key];
    if (value != null && value !== '' && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }
  return 0;
}

function pickNullableNumber(source: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = source[key];
    if (value == null || value === '') continue;
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return null;
}

function normalizeEcgData(raw: unknown): LiveVitalsEcgData {
  if (!raw || typeof raw !== 'object') {
    return { samples: [], sampling_hz: 250 };
  }

  const ecg = raw as Record<string, unknown>;
  const samplesRaw = ecg.samples ?? ecg.Samples ?? ecg.values ?? [];
  const samples = Array.isArray(samplesRaw)
    ? samplesRaw.map((value) => Number(value)).filter((value) => !Number.isNaN(value))
    : [];
  const sampling_hz =
    pickNumber(ecg, 'sampling_hz', 'samplingHz', 'sampling_rate', 'samplingRate') || 250;

  return { samples, sampling_hz };
}

function normalizeLiveVitals(raw: unknown): LiveVitals | null {
  if (!raw || typeof raw !== 'object') return null;

  let source = raw as Record<string, unknown>;

  if (source.data && typeof source.data === 'object') {
    const nested = source.data as Record<string, unknown>;
    if (
      'bed_id' in nested ||
      'bedId' in nested ||
      'heart_rate' in nested ||
      'heartRate' in nested
    ) {
      source = nested;
    } else if (nested.reading && typeof nested.reading === 'object') {
      source = nested.reading as Record<string, unknown>;
    } else if (nested.vitals && typeof nested.vitals === 'object') {
      source = nested.vitals as Record<string, unknown>;
    } else if (nested.latest && typeof nested.latest === 'object') {
      source = nested.latest as Record<string, unknown>;
    }
  }

  const bedId = pickNumber(source, 'bed_id', 'bedId');
  const hasVitals =
    bedId > 0 ||
    source.heart_rate != null ||
    source.heartRate != null ||
    source.spo2 != null ||
    source.sp_o2 != null;

  if (!hasVitals) return null;

  return {
    id: pickNumber(source, 'id', 'reading_id', 'vital_reading_id', 'vitalReadingId'),
    bed_id: bedId,
    bed_name: String(source.bed_name ?? source.bedName ?? ''),
    patient_id: pickNullableNumber(source, 'patient_id', 'patientId'),
    patient_name: (source.patient_name ?? source.patientName ?? null) as string | null,
    device_id: pickNumber(source, 'device_id', 'deviceId'),
    recorded_at: String(source.recorded_at ?? source.recordedAt ?? new Date().toISOString()),
    heart_rate: pickNumber(source, 'heart_rate', 'heartRate', 'pulse_rate', 'pulseRate'),
    systolic_bp: pickNumber(source, 'systolic_bp', 'systolicBp', 'systolic', 'systolicBP'),
    diastolic_bp: pickNumber(source, 'diastolic_bp', 'diastolicBp', 'diastolic', 'diastolicBP'),
    spo2: pickNumber(source, 'spo2', 'sp_o2', 'SpO2', 'oxygen_saturation', 'oxygenSaturation'),
    respiratory_rate: pickNumber(
      source,
      'respiratory_rate',
      'respiratoryRate',
      'resp_rate',
      'respRate',
      'rr'
    ),
    temperature: pickNumber(source, 'temperature', 'temp'),
    has_active_alerts: Boolean(source.has_active_alerts ?? source.hasActiveAlerts ?? false),
    ecg_data: normalizeEcgData(source.ecg_data ?? source.ecgData ?? source.ecg),
  };
}

function unwrapVitals(res: unknown): LiveVitals | null {
  return normalizeLiveVitals(res);
}

function unwrapDeviceList(res: unknown): IcuDevice[] {
  const root = res as { data?: IcuDevice | IcuDevice[] };
  if (Array.isArray(root?.data)) return root.data;
  if (root?.data && typeof root.data === 'object' && 'id' in root.data) {
    return [root.data as IcuDevice];
  }
  if (Array.isArray(res)) return res as IcuDevice[];
  return [];
}

function unwrapFloorList(res: unknown): BedApiFloor[] {
  if (Array.isArray(res)) return res as BedApiFloor[];

  const root = res as Record<string, unknown>;
  const data = root?.data;

  if (Array.isArray(data)) return data as BedApiFloor[];

  if (data && typeof data === 'object') {
    const nested = data as Record<string, unknown>;
    if (Array.isArray(nested.items)) return nested.items as BedApiFloor[];
    if (Array.isArray(nested.floors)) return nested.floors as BedApiFloor[];
    if (Array.isArray(nested.results)) return nested.results as BedApiFloor[];
  }

  if (Array.isArray(root.floors)) return root.floors as BedApiFloor[];

  return [];
}

function extractBedsFromFloors(floors: BedApiFloor[]): MonitoredBedOption[] {
  const beds: MonitoredBedOption[] = [];

  floors.forEach((floor) => {
    (floor.rooms ?? []).forEach((room: BedApiRoom) => {
      (room.beds ?? []).forEach((bed: BedApiBed) => {
        const patientName =
          bed.patient_name ?? bed.patient?.name ?? bed.patient?.patient_name ?? null;
        const patientId = bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id ?? null;
        const isOccupied = bed.status === 'Occupied' || Boolean(patientName || patientId);

        beds.push({
          bedId: bed.id,
          bedName: bed.name,
          patientName: patientName ? String(patientName) : null,
          patientId: patientId != null ? Number(patientId) : null,
          floorName: floor.name,
          roomName: room.name,
          isOccupied,
          label: patientName
            ? `${patientName} — ${bed.name}`
            : `${bed.name} — ${room.name}`,
        });
      });
    });
  });

  return beds.sort((a, b) => {
    if (a.isOccupied !== b.isOccupied) return a.isOccupied ? -1 : 1;
    return a.bedId - b.bedId;
  });
}

async function listMonitoredBedsFromDevices(): Promise<MonitoredBedOption[]> {
  const res = await listIcuDevicesApi();
  const devices = unwrapDeviceList(res);
  const bedMap = new Map<number, MonitoredBedOption>();

  devices.forEach((device) => {
    if (!device.bed_id) return;

    const bedName = device.bed_name ?? `Bed ${device.bed_id}`;
    const existing = bedMap.get(device.bed_id);

    bedMap.set(device.bed_id, {
      bedId: device.bed_id,
      bedName,
      patientName: existing?.patientName ?? null,
      patientId: existing?.patientId ?? null,
      floorName: existing?.floorName ?? 'ICU',
      roomName: existing?.roomName ?? bedName,
      isOccupied: existing?.isOccupied || device.is_active,
      label: existing?.label ?? `${bedName} — ${device.name}`,
    });
  });

  return Array.from(bedMap.values()).sort((a, b) => a.bedId - b.bedId);
}

function toServiceError(error: unknown): Error {
  return new Error(getApiErrorMessage(error));
}

export async function getLatestBedVitals(bedId: number): Promise<LiveVitals> {
  try {
    const res = await getLatestBedVitalsApi(bedId);
    const vitals = unwrapVitals(res);
    if (!vitals) throw new Error('No live vitals available for this bed');
    return vitals;
  } catch (error) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 404) {
      throw new Error('No live vitals available for this bed');
    }
    throw toServiceError(error);
  }
}

export async function listMonitoredBeds(): Promise<MonitoredBedOption[]> {
  let floorsError: Error | null = null;

  try {
    const res = await listFloorsApi();
    const beds = extractBedsFromFloors(unwrapFloorList(res));
    if (beds.length > 0) return beds;
  } catch (error) {
    floorsError = toServiceError(error);
  }

  try {
    const bedsFromDevices = await listMonitoredBedsFromDevices();
    if (bedsFromDevices.length > 0) return bedsFromDevices;
  } catch (error) {
    if (floorsError) throw floorsError;
    throw toServiceError(error);
  }

  if (floorsError) throw floorsError;
  return [];
}

export function buildLiveMonitoringKpis(
  beds: MonitoredBedOption[],
  devices: IcuDevice[] = []
): AIModuleKpi[] {
  const occupiedBeds = beds.filter((bed) => bed.isOccupied);
  const icuBeds = beds.filter(
    (bed) =>
      bed.floorName.toLowerCase().includes('icu') || bed.roomName.toLowerCase().includes('icu')
  );
  const machineBeds = devices.length > 0 ? devices.length : icuBeds.length;
  const manualBeds = Math.max(occupiedBeds.length - machineBeds, 0);
  const activeDevices = devices.filter((device) => device.is_active).length;
  const totalDevices = devices.length;

  return [
    {
      title: 'Monitored Patients',
      value: occupiedBeds.length || beds.length,
      trend: `${icuBeds.length} ICU · ${Math.max(beds.length - icuBeds.length, 0)} General`,
      icon: Users,
      color: 'indigo',
    },
    {
      title: 'Machine-Fed',
      value: machineBeds,
      trend: machineBeds > 0 ? 'ICU continuous' : 'No devices linked',
      icon: Monitor,
      color: 'cyan',
    },
    {
      title: 'Manual Entry',
      value: manualBeds,
      trend: manualBeds > 0 ? 'General ward' : 'All machine-fed',
      icon: Stethoscope,
      color: 'amber',
    },
    {
      title: 'Critical Status',
      value: 0,
      trend: 'From live alerts',
      icon: AlertTriangle,
      color: 'rose',
    },
    {
      title: 'Devices Online',
      value: totalDevices > 0 ? `${activeDevices}/${totalDevices}` : '0',
      trend:
        totalDevices > 0
          ? `${Math.round((activeDevices / totalDevices) * 100)}% connectivity`
          : 'No ICU devices registered',
      icon: Activity,
      color: 'emerald',
    },
  ];
}

export async function listDevicesByBed(bedId: number): Promise<IcuDevice[]> {
  try {
    const res = await listIcuDevicesApi({ bed_id: bedId });
    return unwrapDeviceList(res).filter((device) => device.bed_id === bedId);
  } catch (error) {
    throw toServiceError(error);
  }
}

export function formatVitalsTimestamp(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}
