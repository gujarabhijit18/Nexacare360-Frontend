export interface IcuDevice {
  id: number;
  bed_id: number;
  bed_name?: string;
  device_serial: string;
  name: string;
  is_active: boolean;
  last_seen_at: string | null;
  created_at: string;
  api_key?: string;
}

export interface RegisterIcuDevicePayload {
  bed_id: number;
  device_serial: string;
  name: string;
}

export interface UpdateIcuDevicePayload {
  device_serial: string;
  name: string;
}

export interface BedDeviceContext {
  bedId: string;
  bedName: string;
  roomName: string;
  floorName: string;
}

export interface IcuDeviceFormState {
  deviceSerial: string;
  deviceName: string;
}

export interface IcuDeviceFormRow extends IcuDeviceFormState {
  id: string;
}
