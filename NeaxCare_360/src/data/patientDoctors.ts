export interface PatientDoctor {
  id: string;
  name: string;
  specialty: string;
  department: string;
  departmentId?: number;
  experience: string;
  rating: number;
  patientsServed: number;
  availability: string[];
  /** Day names on which the doctor is available, e.g. ['Mon','Wed','Fri'] */
  availableDays?: string[];
  aiRecommendation: string;
  isAiRecommended: boolean;
  avatar: string;
  email: string;
  phone: string;
}

export const patientDoctors: PatientDoctor[] = [
  {
    id: 'pdoc-1',
    name: 'Dr. Alexander Ross',
    specialty: 'Cardiologist (Heart Specialist)',
    department: 'Cardiology',
    experience: '15 years',
    rating: 4.9,
    patientsServed: 1200,
    availability: ['09:00 AM', '11:00 AM', '02:00 PM', '04:30 PM'],
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    aiRecommendation: '98% match for cardiovascular symptom sets, chest discomfort, and heart rate irregularities.',
    isAiRecommended: true,
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=150&auto=format&fit=crop&q=60',
    email: 'alexander.ross@nexacare.ai',
    phone: '+1 555-0101'
  },
  {
    id: 'pdoc-2',
    name: 'Dr. Sarah Taylor',
    specialty: 'General Practitioner',
    department: 'General Medicine',
    experience: '12 years',
    rating: 4.8,
    patientsServed: 2400,
    availability: ['08:30 AM', '10:00 AM', '11:30 AM', '01:30 PM', '03:00 PM', '05:00 PM'],
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    aiRecommendation: 'Excellent diagnostic record for seasonal flu, fatigue, standard pediatric & adult wellness checks.',
    isAiRecommended: true,
    avatar: 'https://images.unsplash.com/photo-1594824813573-246434de83fb?w=150&auto=format&fit=crop&q=60',
    email: 'sarah.taylor@nexacare.ai',
    phone: '+1 555-0102'
  },
  {
    id: 'pdoc-3',
    name: 'Dr. Lisa Park',
    specialty: 'Neurologist (Brain & Nerve Specialist)',
    department: 'Neurology',
    experience: '14 years',
    rating: 4.95,
    patientsServed: 950,
    availability: ['10:00 AM', '12:00 PM', '03:30 PM', '05:30 PM'],
    availableDays: ['Mon', 'Wed', 'Fri'],
    aiRecommendation: 'Top specialist for acute headache syndromes, neuropathic pain, slurred speech, and sensory issues.',
    isAiRecommended: true,
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&auto=format&fit=crop&q=60',
    email: 'lisa.park@nexacare.ai',
    phone: '+1 555-0105'
  },
  {
    id: 'pdoc-4',
    name: 'Dr. James Wilson',
    specialty: 'Orthopedic Surgeon (Bone & Joint Specialist)',
    department: 'Orthopedics',
    experience: '18 years',
    rating: 4.75,
    patientsServed: 1800,
    availability: ['09:30 AM', '11:30 AM', '02:30 PM', '04:00 PM'],
    availableDays: ['Tue', 'Thu', 'Sat'],
    aiRecommendation: 'Recommended for structural joint pains, acute sprains, spine strain, and post-injury recoveries.',
    isAiRecommended: false,
    avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150&auto=format&fit=crop&q=60',
    email: 'james.wilson@nexacare.ai',
    phone: '+1 555-0104'
  },
  {
    id: 'pdoc-5',
    name: 'Dr. Emily Chen',
    specialty: 'Pediatric Specialist (Child Care)',
    department: 'Pediatrics',
    experience: '10 years',
    rating: 4.9,
    patientsServed: 1600,
    availability: ['09:00 AM', '10:30 AM', '01:00 PM', '03:30 PM'],
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    aiRecommendation: 'Highly rated by parents. Perfect for juvenile infections, developmental concerns, and immunization schedules.',
    isAiRecommended: false,
    avatar: 'https://images.unsplash.com/photo-1651008011612-e79a404505ec?w=150&auto=format&fit=crop&q=60',
    email: 'emily.chen@nexacare.ai',
    phone: '+1 555-0103'
  },
  {
    id: 'pdoc-6',
    name: 'Dr. Elena Rostova',
    specialty: 'Dermatologist (Skin Specialist)',
    department: 'Dermatology',
    experience: '9 years',
    rating: 4.85,
    patientsServed: 1100,
    availability: ['11:00 AM', '02:00 PM', '03:00 PM', '04:30 PM'],
    availableDays: ['Mon', 'Wed', 'Thu', 'Fri'],
    aiRecommendation: 'Recommended for chronic rashes, atypical skin lesions, allergic reactions, and eczema control.',
    isAiRecommended: true,
    avatar: 'https://images.unsplash.com/photo-1591604021695-0c69b7c05981?w=150&auto=format&fit=crop&q=60',
    email: 'elena.rostova@nexacare.ai',
    phone: '+1 555-0106'
  }
];
