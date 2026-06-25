export interface LiveVitalsEcgData {
  samples: number[];
  sampling_hz: number;
}

export interface LiveVitals {
  id: number;
  bed_id: number;
  bed_name: string;
  patient_id: number | null;
  patient_name: string | null;
  device_id: number;
  recorded_at: string;
  heart_rate: number;
  systolic_bp: number;
  diastolic_bp: number;
  spo2: number;
  respiratory_rate: number;
  temperature: number;
  has_active_alerts: boolean;
  ecg_data: LiveVitalsEcgData;
}

export interface MonitoredBedOption {
  bedId: number;
  bedName: string;
  patientName: string | null;
  patientId: number | null;
  floorName: string;
  roomName: string;
  label: string;
  isOccupied: boolean;
}

export interface IcuDevice {
  id: number;
  bed_id: number;
  bed_name?: string;
  device_serial: string;
  name: string;
  is_active: boolean;
  last_seen_at: string | null;
  created_at: string;
}
