export type IcuAlertSeverity = 'warning' | 'critical';
export type IcuAlertStatus = 'active' | 'acknowledged' | 'resolved';

export interface IcuAlert {
  id: number;
  bed_id: number;
  bed_name: string;
  patient_id: number | null;
  patient_name: string | null;
  vital_reading_id: number;
  vital_type: string;
  severity: IcuAlertSeverity;
  status: IcuAlertStatus;
  message: string;
  value: number;
  threshold_min: number | null;
  threshold_max: number | null;
  acknowledged_by: string | number | null;
  acknowledged_at: string | null;
  created_at: string;
}
