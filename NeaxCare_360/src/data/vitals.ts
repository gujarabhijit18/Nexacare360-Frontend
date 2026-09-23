export interface VitalsReading {
  time: string;
  heartRate: number;
  bloodPressure: string;
  oxygenLevel: number;
  temperature: number;
  notes?: string;
  nurseId?: string | number;
}

export const vitalsTimeSeries: Record<string, VitalsReading[]> = {
  'P-1001': [
    { nurseId: 'NUR-101', time: '06:00', heartRate: 88, bloodPressure: '128/82', oxygenLevel: 96, temperature: 98.4 },
    { nurseId: 'NUR-101', time: '08:00', heartRate: 92, bloodPressure: '132/85', oxygenLevel: 95, temperature: 98.6 },
    { nurseId: 'NUR-102', time: '10:00', heartRate: 98, bloodPressure: '135/88', oxygenLevel: 94, temperature: 99.1 },
    { nurseId: 'NUR-102', time: '12:00', heartRate: 96, bloodPressure: '133/86', oxygenLevel: 94, temperature: 98.9 },
  ],
  'P-1002': [
    { nurseId: 'NUR-101', time: '06:00', heartRate: 70, bloodPressure: '115/72', oxygenLevel: 99, temperature: 98.4 },
    { nurseId: 'NUR-101', time: '10:00', heartRate: 72, bloodPressure: '118/75', oxygenLevel: 99, temperature: 98.6 },
  ],
};

export const bedMonitoring = [
  { ward: 'ICU A', occupied: 18, total: 20 },
  { ward: 'General', occupied: 62, total: 80 },
  { ward: 'Pediatric', occupied: 15, total: 25 },
  { ward: 'Surgical', occupied: 12, total: 15 },
];
