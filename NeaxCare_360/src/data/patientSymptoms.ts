export interface SymptomMapping {
  keywords: string[];
  department: string;
  specialty: string;
  urgency: 'Low' | 'Medium' | 'High' | 'Critical';
  confidenceScore: number;
  explanation: string;
  suggestedDoctorId: string;
  alternativeDoctorId: string;
  slots: string[];
  insights: string[];
}

export const patientSymptoms: SymptomMapping[] = [
  {
    keywords: ['chest pain', 'heart', 'radiating pain', 'palpitation', 'shortness of breath', 'arm pain', 'angina'],
    department: 'Cardiology',
    specialty: 'Cardiologist (Heart Specialist)',
    urgency: 'Critical',
    confidenceScore: 98,
    explanation: 'Symptoms indicate potential cardiac distress or myocardial strain. Outward pain radiating down the arm is a high-correlation marker. Urgent evaluation recommended.',
    suggestedDoctorId: 'pdoc-1', // Dr. Alexander Ross
    alternativeDoctorId: 'pdoc-2', // Dr. Sarah Taylor
    slots: ['09:00 AM', '11:00 AM', '02:00 PM'],
    insights: [
      'Avoid high-stress activities or heavy physical strain immediately.',
      'If pain escalates or is accompanied by crushing pressure and cold sweats, call emergency services immediately.',
      'Check blood pressure and heart rate if home monitoring is available.'
    ]
  },
  {
    keywords: ['fever', 'cough', 'flu', 'seasonal', 'fatigue', 'cold', 'sore throat', 'body ache'],
    department: 'General Medicine',
    specialty: 'General Practitioner',
    urgency: 'Medium',
    confidenceScore: 94,
    explanation: 'Clinical symptoms align with viral upper respiratory tract infection or seasonal influenza. High diagnostic confidence based on local clinical trends.',
    suggestedDoctorId: 'pdoc-2', // Dr. Sarah Taylor
    alternativeDoctorId: 'pdoc-5', // Dr. Emily Chen (if child)
    slots: ['10:00 AM', '11:30 AM', '03:00 PM'],
    insights: [
      'Maintain continuous hydration with electrolyte fluids.',
      'Monitor body temperature every 4 hours. Keep a log for the doctor.',
      'Rest and isolate in a well-ventilated space to prevent viral spreading.'
    ]
  },
  {
    keywords: ['headache', 'migraine', 'slurred speech', 'dizziness', 'numbness', 'seizure', 'confusion', 'tingling'],
    department: 'Neurology',
    specialty: 'Neurologist (Brain & Nerve Specialist)',
    urgency: 'Critical',
    confidenceScore: 96,
    explanation: 'Neurological symptoms like severe focal headaches or slurred speech warrant quick professional profiling to exclude vascular spasms or cerebral incidents.',
    suggestedDoctorId: 'pdoc-3', // Dr. Lisa Park
    alternativeDoctorId: 'pdoc-2', // Dr. Sarah Taylor
    slots: ['10:00 AM', '03:30 PM', '05:30 PM'],
    insights: [
      'Lie down in a quiet, dark, and comfortable room immediately.',
      'Avoid driving or operating machinery until evaluated by a professional.',
      'Have someone nearby monitor your alertness levels.'
    ]
  },
  {
    keywords: ['back pain', 'joint pain', 'sprain', 'bone', 'muscle pull', 'fracture', 'knee', 'shoulder', 'sciatica'],
    department: 'Orthopedics',
    specialty: 'Orthopedic Surgeon (Bone & Joint Specialist)',
    urgency: 'Medium',
    confidenceScore: 91,
    explanation: 'Symptom pattern points toward orthopedic strain, ligament hyper-extension, or musculoskeletal joint inflammation.',
    suggestedDoctorId: 'pdoc-4', // Dr. James Wilson
    alternativeDoctorId: 'pdoc-2', // Dr. Sarah Taylor
    slots: ['09:30 AM', '11:30 AM', '04:00 PM'],
    insights: [
      'Apply R.I.C.E protocol (Rest, Ice, Compression, Elevation) to localized swellings.',
      'Avoid high-impact bending or lifting heavy items.',
      'Consider hot/cold fermentation to alleviate stiffness.'
    ]
  },
  {
    keywords: ['rash', 'skin', 'itching', 'spots', 'allergic', 'eczema', 'redness', 'hives', 'burn'],
    department: 'Dermatology',
    specialty: 'Dermatologist (Skin Specialist)',
    urgency: 'Low',
    confidenceScore: 89,
    explanation: 'Dermatological markers indicate localized contact dermatitis, hives, or acute eczema flare-up. Low immediate risk, but diagnostic profiling is useful.',
    suggestedDoctorId: 'pdoc-6', // Dr. Elena Rostova
    alternativeDoctorId: 'pdoc-2', // Dr. Sarah Taylor
    slots: ['11:00 AM', '02:00 PM', '03:00 PM'],
    insights: [
      'Avoid scratching the affected area to prevent secondary bacterial infections.',
      'Refrain from using heavily scented soaps, cosmetics, or harsh chemicals.',
      'Use cool, damp compresses on the skin to soothe intense itching.'
    ]
  },
  {
    keywords: ['child fever', 'baby', 'toddler', 'child cough', 'pediatric', 'kid', 'infant vomiting'],
    department: 'Pediatrics',
    specialty: 'Pediatric Specialist (Child Care)',
    urgency: 'High',
    confidenceScore: 95,
    explanation: 'Pediatric symptoms require careful monitoring. High fever or sudden vomiting in young children warrants swift clinical evaluation by a pediatrician.',
    suggestedDoctorId: 'pdoc-5', // Dr. Emily Chen
    alternativeDoctorId: 'pdoc-2', // Dr. Sarah Taylor
    slots: ['09:00 AM', '10:30 AM', '03:30 PM'],
    insights: [
      'Do not self-medicate children without accurate weight-based dosage guidance.',
      'Ensure the child is taking small sips of water or pediatric hydration fluids.',
      'Check for symptoms of lethargy, labored breathing, or refusal to drink liquids.'
    ]
  }
];

export const fallbackSymptomMapping = (symptomsText: string): SymptomMapping => {
  return {
    keywords: [],
    department: 'General Medicine',
    specialty: 'General Practitioner',
    urgency: 'Medium',
    confidenceScore: 85,
    explanation: `Symptom text: "${symptomsText}". Mapped to General Medicine for initial triage. Dr. Sarah Taylor will perform a comprehensive diagnostic review.`,
    suggestedDoctorId: 'pdoc-2',
    alternativeDoctorId: 'pdoc-1',
    slots: ['10:00 AM', '01:30 PM', '03:00 PM'],
    insights: [
      'Record times when symptoms feel most severe.',
      'Maintain a mild diet and proper hydration.',
      'Note any triggers or easing factors to share during your clinical consultation.'
    ]
  };
};
