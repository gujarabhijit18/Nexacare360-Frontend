export type UserRole =
  | 'admin'
  | 'doctor'
  | 'nurse'
  | 'reception'
  | 'accountant'
  | 'pharmacy'
  | 'lab'
  | 'housekeeping'
  | 'radiology';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Hospital Admin',
  doctor: 'Doctor',
  nurse: 'Nurse',
  reception: 'Reception',
  accountant: 'Accountant',
  pharmacy: 'Pharmacy',
  lab: 'Lab',
  housekeeping: 'Housekeeping',
  radiology: 'Radiology',
};

export const VALID_ROLES: UserRole[] = [
  'admin',
  'doctor',
  'nurse',
  'reception',
  'accountant',
  'pharmacy',
  'lab',
  'housekeeping',
  'radiology',
];

/** Demo login — primary @nexacare.ai + legacy @nexacare.com */
export const ROLE_CREDENTIALS: Record<string, string> = {
  'admin@nexacare.ai': '123456',
  'doctor@nexacare.ai': '123456',
  'nurse@nexacare.ai': '123456',
  'reception@nexacare.ai': '123456',
  'accountant@nexacare.ai': '123456',
  'pharmacy@nexacare.ai': '123456',
  'lab@nexacare.ai': '123456',
  'housekeeping@nexacare.ai': '123456',
  'radiology@nexacare.ai': '123456',
  'admin@nexacare.com': 'admin123',
  'doctor@nexacare.com': 'doctor123',
  'nurse@nexacare.com': 'nurse123',
  'reception@nexacare.com': 'reception123',
  'accountant@nexacare.com': 'accountant123',
  'pharmacy@nexacare.com': 'pharmacy123',
  'lab@nexacare.com': 'lab123',
  'housekeeping@nexacare.com': 'housekeeping123',
  'radiology@nexacare.com': 'radiology123',
};

export const ROLE_EMAIL_MAP: Record<string, string> = {
  'admin@nexacare.ai': 'admin@nexacare.ai',
  'doctor@nexacare.ai': 'doctor@nexacare.ai',
  'nurse@nexacare.ai': 'nurse@nexacare.ai',
  'reception@nexacare.ai': 'reception@nexacare.ai',
  'accountant@nexacare.ai': 'accountant@nexacare.ai',
  'pharmacy@nexacare.ai': 'pharmacy@nexacare.ai',
  'lab@nexacare.ai': 'lab@nexacare.ai',
  'housekeeping@nexacare.ai': 'housekeeping@nexacare.ai',
  'radiology@nexacare.ai': 'radiology@nexacare.ai',
};

