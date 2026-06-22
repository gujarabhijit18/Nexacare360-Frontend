import type { VitalStatus } from '@/data/cms';

export type VitalMetricStatus = VitalStatus;

export function getHeartRateStatus(heartRate: number): VitalMetricStatus {
  if (heartRate < 60 || heartRate > 130) return 'critical';
  if (heartRate > 100) return 'warning';
  return 'normal';
}

export function getSpo2Status(spo2: number): VitalMetricStatus {
  if (spo2 < 90) return 'critical';
  if (spo2 < 95) return 'warning';
  return 'normal';
}

export function getTemperatureStatus(temperature: number): VitalMetricStatus {
  if (temperature > 38) return 'critical';
  if (temperature > 37.5 || temperature < 36.1) return 'warning';
  return 'normal';
}

export function getRespiratoryRateStatus(respiratoryRate: number): VitalMetricStatus {
  if (respiratoryRate > 24 || respiratoryRate < 12) return 'critical';
  if (respiratoryRate > 20) return 'warning';
  return 'normal';
}

export function getBloodPressureStatus(systolic: number, diastolic: number): VitalMetricStatus {
  if (systolic > 140 || systolic < 90 || diastolic > 100 || diastolic < 60) return 'critical';
  if (systolic > 130 || diastolic > 90) return 'warning';
  return 'normal';
}

export function getOverallVitalStatus(hasActiveAlerts: boolean): VitalMetricStatus {
  return hasActiveAlerts ? 'critical' : 'normal';
}
