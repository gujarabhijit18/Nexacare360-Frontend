import type { PatientProfile } from '../types';

export const MOCK_VALID_PHONE = '9876543210';
export const MOCK_VALID_OTP = '123456';

export const patientProfile: PatientProfile = {
  patientId: 'PAT-2024-00891',
  fullName: 'Rahul Sharma',
  firstName: 'Rahul',
  lastName: 'Sharma',
  gender: 'Male',
  age: 36,
  dateOfBirth: '1990-05-15',
  bloodGroup: 'B+',
  maritalStatus: 'Married',
  phone: '9876543210',
  email: 'rahul.sharma@email.com',
  address: '42, Green Park Extension, Block C',
  city: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  emergencyContactName: 'Priya Sharma',
  emergencyContactRelationship: 'Spouse',
  emergencyContactPhone: '9876543211',
  allergies: 'Penicillin, Peanuts',
  chronicDiseases: 'Type 2 Diabetes',
  currentMedications: 'Metformin 500mg, Vitamin D3',
  insuranceProvider: 'Star Health Insurance',
  insuranceNumber: 'SH-99887766',
  photoUrl: 'https://ui-avatars.com/api/?name=Rahul+Sharma&background=4f46e5&color=fff&size=128',
};
