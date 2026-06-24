import {
  registerIcuDeviceApi,
  listIcuDevicesApi,
  getIcuDeviceByBedApi,
  updateIcuDeviceApi,
  deleteIcuDeviceApi,
  getApiErrorMessage,
} from '@/api/api';
import type {
  IcuDevice,
  RegisterIcuDevicePayload,
  UpdateIcuDevicePayload,
} from '@/types/icuDevice';

function unwrapDeviceList(res: unknown): IcuDevice[] {
  const root = res as { data?: IcuDevice | IcuDevice[] };
  if (Array.isArray(root?.data)) return root.data;
  if (root?.data && typeof root.data === 'object' && 'id' in root.data) {
    return [root.data as IcuDevice];
  }
  if (Array.isArray(res)) return res as IcuDevice[];
  return [];
}

function unwrapDevice(res: unknown): IcuDevice | null {
  const root = res as { data?: IcuDevice };
  if (root?.data && typeof root.data === 'object' && 'id' in root.data) {
    return root.data;
  }
  if (res && typeof res === 'object' && 'id' in res) {
    return res as IcuDevice;
  }
  return null;
}

function toServiceError(error: unknown): Error {
  const message = getApiErrorMessage(error);
  return new Error(message);
}

export async function registerDevice(payload: RegisterIcuDevicePayload): Promise<IcuDevice> {
  try {
    const res = await registerIcuDeviceApi(payload);
    const device = unwrapDevice(res);
    if (!device) throw new Error('Invalid response from server');
    return device;
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function listDevices(): Promise<IcuDevice[]> {
  try {
    const res = await listIcuDevicesApi();
    return unwrapDeviceList(res);
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function getDeviceByBed(bedId: number | string): Promise<IcuDevice | null> {
  try {
    const res = await getIcuDeviceByBedApi(bedId);
    const devices = unwrapDeviceList(res);
    return devices[0] ?? unwrapDevice(res);
  } catch (error) {
    const err = error as { response?: { status?: number }; message?: string };
    if (err?.response?.status === 404) return null;
    throw toServiceError(error);
  }
}

export async function updateDevice(
  deviceId: number | string,
  payload: UpdateIcuDevicePayload
): Promise<IcuDevice> {
  try {
    const res = await updateIcuDeviceApi(deviceId, payload);
    const device = unwrapDevice(res);
    if (!device) throw new Error('Invalid response from server');
    return device;
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function deleteDevice(deviceId: number | string): Promise<void> {
  try {
    await deleteIcuDeviceApi(deviceId);
  } catch (error) {
    throw toServiceError(error);
  }
}
