export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  bloodType: string;
  phone: string;
  email: string;
  address: string;
  lastVisit: string;
  status: 'Inpatient' | 'Outpatient' | 'ICU' | 'Discharged';
  room: string;
  primaryDoctor: string;
  vitals: {
    heartRate: number;
    bloodPressure: string;
    temperature: string;
    oxygenLevel: number;
  };
  symptoms: string[];
  allergies: string[];
  medications: { name: string; dosage: string; frequency: string }[];
  aiRiskLevel?: 'low' | 'medium' | 'high';
  timeline?: { date: string; event: string; type?: string }[];
}

export const demoPatients: Patient[] = [
  {
    id: 'P-1001',
    name: 'Eleanor Vance',
    age: 34,
    gender: 'Female',
    bloodType: 'O+',
    phone: '+1 (555) 234-5678',
    email: 'eleanor.vance@gmail.com',
    address: '742 Evergreen Terrace, Springfield',
    lastVisit: '2026-05-20',
    status: 'ICU',
    room: 'ICU-B3',
    primaryDoctor: 'Dr. Alexander Ross',
    vitals: {
      heartRate: 98,
      bloodPressure: '135/88',
      temperature: '99.1°F',
      oxygenLevel: 94
    },
    symptoms: ['Chest Pain', 'Shortness of breath', 'Dizziness'],
    allergies: ['Penicillin', 'Sulfa'],
    medications: [
      { name: 'Aspirin', dosage: '81mg', frequency: 'Once daily' },
      { name: 'Metoprolol', dosage: '25mg', frequency: 'Twice daily' }
    ],
    aiRiskLevel: 'high',
    timeline: [
      { date: '2026-05-20', event: 'Admitted to ICU', type: 'admission' },
      { date: '2026-05-21', event: 'Cardiac enzyme panel ordered', type: 'lab' },
      { date: '2026-05-23', event: 'AI flagged elevated troponin risk', type: 'ai' },
    ]
  },
  {
    id: 'P-1002',
    name: 'Arthur Dent',
    age: 42,
    gender: 'Male',
    bloodType: 'A-',
    phone: '+1 (555) 876-5432',
    email: 'dent.arthur@hitchhiker.org',
    address: '42 Cottington Lane, West Country',
    lastVisit: '2026-05-22',
    status: 'Inpatient',
    room: 'Ward-204',
    primaryDoctor: 'Dr. Alexander Ross',
    vitals: {
      heartRate: 72,
      bloodPressure: '118/75',
      temperature: '98.6°F',
      oxygenLevel: 99
    },
    symptoms: ['Mild concussion', 'Confusion', 'Dehydration'],
    allergies: ['None'],
    medications: [
      { name: 'Saline IV', dosage: '1000ml', frequency: 'Continuous' },
      { name: 'Acetaminophen', dosage: '500mg', frequency: 'As needed' }
    ]
  },
  {
    id: 'P-1003',
    name: 'Sarah Connor',
    age: 29,
    gender: 'Female',
    bloodType: 'B+',
    phone: '+1 (555) 901-2345',
    email: 's.connor@skyline.net',
    address: 'P.O. Box 54, Mojave Desert',
    lastVisit: '2026-05-18',
    status: 'Inpatient',
    room: 'Ward-210',
    primaryDoctor: 'Dr. Sarah Vance',
    vitals: {
      heartRate: 85,
      bloodPressure: '125/82',
      temperature: '98.9°F',
      oxygenLevel: 97
    },
    symptoms: ['Lacerations on forearm', 'Physical exhaustion', 'Anxiety'],
    allergies: ['Latex'],
    medications: [
      { name: 'Ibuprofen', dosage: '400mg', frequency: 'Every 6 hours' },
      { name: 'Lorazepam', dosage: '1mg', frequency: 'Before sleep' }
    ]
  },
  {
    id: 'P-1004',
    name: 'Bruce Wayne',
    age: 38,
    gender: 'Male',
    bloodType: 'AB-',
    phone: '+1 (555) 100-2000',
    email: 'bwayne@waynecorp.com',
    address: '1007 Mountain Drive, Gotham City',
    lastVisit: '2026-05-21',
    status: 'Outpatient',
    room: 'Outpatient Clinic 2',
    primaryDoctor: 'Dr. Sarah Vance',
    vitals: {
      heartRate: 58,
      bloodPressure: '110/70',
      temperature: '98.4°F',
      oxygenLevel: 100
    },
    symptoms: ['Joint stiffness', 'Bruising on shoulders', 'Sleep deprivation'],
    allergies: ['Peanuts'],
    medications: [
      { name: 'Glucosamine', dosage: '1500mg', frequency: 'Once daily' },
      { name: 'Melatonin', dosage: '5mg', frequency: 'At bedtime' }
    ]
  },
  {
    id: 'P-1005',
    name: 'Ellen Ripley',
    age: 45,
    gender: 'Female',
    bloodType: 'O-',
    phone: '+1 (555) 456-7890',
    email: 'ripley.e@nostromo.org',
    address: 'Weyland-Yutani Colony A-9',
    lastVisit: '2026-05-15',
    status: 'Discharged',
    room: 'Discharged',
    primaryDoctor: 'Dr. Alexander Ross',
    vitals: {
      heartRate: 68,
      bloodPressure: '120/80',
      temperature: '98.6°F',
      oxygenLevel: 98
    },
    symptoms: ['Recovered from deep hypersleep exposure'],
    allergies: ['None'],
    medications: []
  },
  {
    id: 'P-1006',
    name: 'Peter Parker',
    age: 21,
    gender: 'Male',
    bloodType: 'A+',
    phone: '+1 (555) 345-6789',
    email: 'webbed.photog@dailybugle.com',
    address: '20 Ingram Street, Queens, NY',
    lastVisit: '2026-05-22',
    status: 'Outpatient',
    room: 'Outpatient Clinic 1',
    primaryDoctor: 'Dr. Alexander Ross',
    vitals: {
      heartRate: 52,
      bloodPressure: '105/68',
      temperature: '98.2°F',
      oxygenLevel: 100
    },
    symptoms: ['Rapid tissue recovery', 'Fatigue'],
    allergies: ['Insecticides'],
    medications: [
      { name: 'Multivitamins', dosage: '1 tablet', frequency: 'Once daily' }
    ]
  }
];
