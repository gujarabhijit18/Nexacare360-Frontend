export interface StaffMember {
  id: string;
  name: string;
  role: string;
  department: string;
  shift: string;
  status: 'on-duty' | 'off-duty' | 'break';
  hoursThisWeek: number;
}

export const demoStaff: StaffMember[] = [
  { id: 's-1', name: 'Dr. Alexander Ross', role: 'Doctor', department: 'Cardiology', shift: '07:00 - 15:00', status: 'on-duty', hoursThisWeek: 38 },
  { id: 's-2', name: 'Nurse Clara Oswald', role: 'Nurse', department: 'ICU', shift: '07:00 - 19:00', status: 'on-duty', hoursThisWeek: 42 },
  { id: 's-3', name: 'Emily Watson', role: 'Receptionist', department: 'Front Desk', shift: '08:00 - 16:00', status: 'on-duty', hoursThisWeek: 40 },
  { id: 's-4', name: 'Dr. Sarah Vance', role: 'Doctor', department: 'Emergency', shift: '15:00 - 23:00', status: 'break', hoursThisWeek: 36 },
  { id: 's-5', name: 'James Miller', role: 'Nurse', department: 'General Ward', shift: '19:00 - 07:00', status: 'on-duty', hoursThisWeek: 44 },
  { id: 's-6', name: 'Christian Bale', role: 'Accountant', department: 'Finance', shift: '09:00 - 17:00', status: 'on-duty', hoursThisWeek: 40 },
];

export const shiftAnalytics = [
  { shift: 'Morning', staff: 45, coverage: 98 },
  { shift: 'Afternoon', staff: 38, coverage: 92 },
  { shift: 'Night', staff: 28, coverage: 88 },
];
