export interface PatientAppointment {
  id: string;
  doctorName: string;
  specialty: string;
  department: string;
  date: string;
  time: string;
  status: 'Upcoming' | 'Completed' | 'Cancelled';
  symptoms: string;
  urgency: 'Low' | 'Medium' | 'High' | 'Critical';
  aiConfidence: number;
  aiRecommendations: string[];
  reminderChannel: 'SMS' | 'WhatsApp' | 'Voice Call';
  reminderSchedule: string;
  reminderSent: boolean;
  avatar: string;
}

export const initialAppointments: PatientAppointment[] = [
  {
    id: 'PAPT-801',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'Cardiologist (Heart Specialist)',
    department: 'Cardiology',
    date: '2026-05-26',
    time: '11:00 AM',
    status: 'Upcoming',
    symptoms: 'Mild heart palpitations after running and occasional chest tightness.',
    urgency: 'High',
    aiConfidence: 94,
    aiRecommendations: [
      'Limit caffeine intake to zero until your consult.',
      'Record pulse rates when palpitations occur.',
      'Bring recent medical reports and active medications list.'
    ],
    reminderChannel: 'WhatsApp',
    reminderSchedule: '24 hours before',
    reminderSent: true,
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=150&auto=format&fit=crop&q=60'
  },
  {
    id: 'PAPT-792',
    doctorName: 'Dr. Sarah Taylor',
    specialty: 'General Practitioner',
    department: 'General Medicine',
    date: '2026-05-18',
    time: '03:00 PM',
    status: 'Completed',
    symptoms: 'Seasonal throat infection, fever (101°F) and extreme fatigue.',
    urgency: 'Medium',
    aiConfidence: 92,
    aiRecommendations: [
      'Prescribed antibiotics completed.',
      'Vitamins suggested for 15 days.',
      'Follow up if fatigue persists beyond 2 weeks.'
    ],
    reminderChannel: 'SMS',
    reminderSchedule: '12 hours before',
    reminderSent: true,
    avatar: 'https://images.unsplash.com/photo-1594824813573-246434de83fb?w=150&auto=format&fit=crop&q=60'
  },
  {
    id: 'PAPT-765',
    doctorName: 'Dr. Lisa Park',
    specialty: 'Neurologist (Brain & Nerve Specialist)',
    department: 'Neurology',
    date: '2026-05-10',
    time: '10:00 AM',
    status: 'Cancelled',
    symptoms: 'Frequent migraine attacks triggered by screen glare.',
    urgency: 'Medium',
    aiConfidence: 89,
    aiRecommendations: [
      'Patient cancelled due to personal travel.',
      'Suggested rescheduling within 7 days.',
      'AI recommended screen fatigue filters as temporary relief.'
    ],
    reminderChannel: 'Voice Call',
    reminderSchedule: '4 hours before',
    reminderSent: false,
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&auto=format&fit=crop&q=60'
  }
];
