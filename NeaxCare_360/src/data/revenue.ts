export interface MonthlyData {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface DepartmentEarnings {
  name: string;
  value: number;
  color: string;
}

export interface Transaction {
  id: string;
  patientName: string;
  department: 'Pharmacy' | 'Laboratory' | 'Consultation' | 'Surgery' | 'Emergency';
  amount: number;
  status: 'Paid' | 'Pending' | 'Refunded';
  date: string;
  paymentMethod: 'Credit Card' | 'Insurance' | 'Bank Transfer' | 'Cash';
}

export interface InsuranceClaim {
  id: string;
  patientName: string;
  provider: string;
  policyNumber: string;
  amountClaimed: number;
  amountApproved: number;
  status: 'Approved' | 'Pending' | 'Under Review' | 'Rejected';
  dateFiled: string;
}

export const monthlyFinancials: MonthlyData[] = [
  { month: 'Jan', revenue: 185000, expenses: 110000, profit: 75000 },
  { month: 'Feb', revenue: 210000, expenses: 125000, profit: 85000 },
  { month: 'Mar', revenue: 245000, expenses: 130000, profit: 115000 },
  { month: 'Apr', revenue: 220000, expenses: 115000, profit: 105000 },
  { month: 'May', revenue: 290000, expenses: 140000, profit: 150000 },
  { month: 'Jun', revenue: 310000, expenses: 155000, profit: 155000 }
];

export const departmentEarnings: DepartmentEarnings[] = [
  { name: 'Pharmacy', value: 92400, color: '#10b981' },
  { name: 'Laboratory', value: 45600, color: '#3b82f6' },
  { name: 'Consultations', value: 68100, color: '#6366f1' },
  { name: 'Surgery & Procedures', value: 125000, color: '#a855f7' },
  { name: 'Emergency Services', value: 34900, color: '#ef4444' }
];

export const recentTransactions: Transaction[] = [
  {
    id: 'TXN-90801',
    patientName: 'Eleanor Vance',
    department: 'Emergency',
    amount: 1450.00,
    status: 'Paid',
    date: '2026-05-22',
    paymentMethod: 'Insurance'
  },
  {
    id: 'TXN-90802',
    patientName: 'Arthur Dent',
    department: 'Consultation',
    amount: 150.00,
    status: 'Paid',
    date: '2026-05-22',
    paymentMethod: 'Credit Card'
  },
  {
    id: 'TXN-90803',
    patientName: 'Bruce Wayne',
    department: 'Surgery',
    amount: 8750.00,
    status: 'Pending',
    date: '2026-05-21',
    paymentMethod: 'Bank Transfer'
  },
  {
    id: 'TXN-90804',
    patientName: 'Sarah Connor',
    department: 'Laboratory',
    amount: 320.00,
    status: 'Paid',
    date: '2026-05-21',
    paymentMethod: 'Cash'
  },
  {
    id: 'TXN-90805',
    patientName: 'Peter Parker',
    department: 'Pharmacy',
    amount: 45.50,
    status: 'Paid',
    date: '2026-05-20',
    paymentMethod: 'Credit Card'
  },
  {
    id: 'TXN-90806',
    patientName: 'Clark Kent',
    department: 'Consultation',
    amount: 120.00,
    status: 'Refunded',
    date: '2026-05-19',
    paymentMethod: 'Credit Card'
  }
];

export const demoInsuranceClaims: InsuranceClaim[] = [
  {
    id: 'CLM-7890',
    patientName: 'Eleanor Vance',
    provider: 'Blue Cross Blue Shield',
    policyNumber: 'BCBS-987654',
    amountClaimed: 1450.00,
    amountApproved: 1450.00,
    status: 'Approved',
    dateFiled: '2026-05-22'
  },
  {
    id: 'CLM-7891',
    patientName: 'Sarah Connor',
    provider: 'Aetna Health',
    policyNumber: 'AET-102938',
    amountClaimed: 2400.00,
    amountApproved: 0.00,
    status: 'Under Review',
    dateFiled: '2026-05-21'
  },
  {
    id: 'CLM-7892',
    patientName: 'Tony Stark',
    provider: 'UnitedHealthcare',
    policyNumber: 'UHC-888444',
    amountClaimed: 12500.00,
    amountApproved: 11000.00,
    status: 'Approved',
    dateFiled: '2026-05-18'
  },
  {
    id: 'CLM-7893',
    patientName: 'Arthur Dent',
    provider: 'Cigna Global',
    policyNumber: 'CIG-555121',
    amountClaimed: 850.00,
    amountApproved: 0.00,
    status: 'Pending',
    dateFiled: '2026-05-22'
  },
  {
    id: 'CLM-7894',
    patientName: 'Bruce Wayne',
    provider: 'MetLife Medical',
    policyNumber: 'MET-000777',
    amountClaimed: 9800.00,
    amountApproved: 0.00,
    status: 'Rejected',
    dateFiled: '2026-05-15'
  }
];
