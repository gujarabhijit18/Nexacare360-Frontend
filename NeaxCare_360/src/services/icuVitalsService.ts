import { getApiErrorMessage, getLatestBedVitalsApi, listIcuDevicesApi, listFloorsApi } from '@/api/api';
import type { BedApiBed, BedApiFloor, BedApiRoom } from '@/api/api';
import type { IcuDevice, LiveVitals, MonitoredBedOption } from '@/types/liveVitals';

function unwrapVitals(res: unknown): LiveVitals | null {
  const root = res as { data?: LiveVitals };
  if (root?.data && typeof root.data === 'object' && 'bed_id' in root.data) {
    return root.data;
  }
  if (res && typeof res === 'object' && 'bed_id' in res) {
    return res as LiveVitals;
  }
  return null;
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
  const root = res as { data?: BedApiFloor[] | { items?: BedApiFloor[] } };
  if (Array.isArray(root?.data)) return root.data;
  const nested = root?.data as { items?: BedApiFloor[] } | undefined;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(res)) return res as BedApiFloor[];
  return [];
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
  try {
    const res = await listFloorsApi();
    const floors = unwrapFloorList(res);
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
  } catch (error) {
    throw toServiceError(error);
  }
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
