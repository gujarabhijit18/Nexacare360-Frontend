import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export interface PatientInfo {
  patientId: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  contact: string;
  address: string;
}

export interface TestRegistration {
  labTestId: string;
  patientId: string;
  testType: string;
  referredDoctor: string;
  priority: 'Normal' | 'Urgent' | 'Critical';
  remarks: string;
  registrationDate: string;
}

export interface TestOrder {
  id: string;
  dbId?: number;
  patientId: string;
  patientName: string;
  doctorName: string;
  doctorId?: string;
  testType: string;
  orderDate: string;
  priority: 'Normal' | 'Urgent' | 'Critical';
  notes: string;
  status: 'Pending' | 'In Progress' | 'Completed' | 'Approved';
}

export interface Sample {
  id: string;
  dbId?: number;
  orderId: string;
  testOrderId?: number | string;
  patientName: string;
  sampleType: 'Blood' | 'Urine' | 'Stool' | 'Saliva' | 'Sputum' | 'Tissue' | 'X-Ray' | 'MRI' | 'CT Scan' | 'Other';
  collectionDate: string;
  collectionTime: string;
  collectedBy: string;
  quantity: string;
  condition: 'Good' | 'Leaking' | 'Contaminated' | 'Insufficient' | 'Other';
  status: 'Pending Collection' | 'Collected' | 'Sent to Lab' | 'Processing' | 'Completed';
  notes?: string;
  hasRealSample?: boolean;
  isPendingOrder?: boolean;
}

export interface TestResult {
  id: string;
  dbId?: number;
  orderId: string;
  testId: string;
  testName: string;
  parameterName?: string;
  resultValue: string;
  unit: string;
  normalRange: string;
  abnormalFlag: 'Normal' | 'Abnormal' | 'Critical';
  remarks: string;
  processedBy: string;
  processedDate: string;
  attachments?: Array<{
    name: string;
    type: 'pdf' | 'image' | 'scan';
    url: string;
  }>;
  status: 'Pending' | 'Processing' | 'Completed';
}

export interface Report {
  id: string;
  dbId?: number;
  orderId: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientContact: string;
  doctorName: string;
  doctorSpecialization: string;
  testName: string;
  testType: string;
  resultSummary: string;
  generatedDate: string;
  reportNumber?: string;
  testOrderId?: number;
  remarks?: string;
  reportPath?: string | null;
  approvedAt?: string;
  createdAt?: string;
  approvedBy?: string;
  approvalDate?: string;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected';
  approvalHistory?: Array<{
    status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected';
    actionBy: string;
    actionDate: string;
    remarks?: string;
  }>;
}

export interface ResultShareLog {
  id: string;
  reportId: string;
  recipientName: string;
  email?: string;
  subject?: string;
  message?: string;
  mobileNumber?: string;
  sharedDate: string;
  sharedBy: string;
  method: 'Email' | 'SMS' | 'Patient Portal';
  deliveryStatus: 'Pending' | 'Sent' | 'Delivered' | 'Failed';
}

export interface CriticalAlert {
  id: string;
  type: 'Critical Value' | 'Rejected Report' | 'Pending Approval' | 'Overdue Test';
  message: string;
  date: string;
  isRead: boolean;
}
