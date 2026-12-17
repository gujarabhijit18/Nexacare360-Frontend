import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export type TokenStatus = 'Pending' | 'Waiting' | 'Scheduled' | 'Called' | 'Checked In' | 'In Consultation' | 'Confirmed' | 'Checked Out' | 'Completed' | 'Cancelled' | 'No Show';

export interface QueueToken {
  tokenId: string;
  appointmentId: string;
  tokenNumber: string;
  patientName: string;
  patientPhone?: string;
  doctorId?: string;
  doctorName?: string;
  departmentId?: string;
  departmentName?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  status: TokenStatus;
  appointmentStatus?: string;
  tokenStatus?: string;
  queueStatus?: string;
  createdAt: string;
  cancelReason?: string;
  notes?: string;
  symptoms?: string;
  reason?: string;
}

export type VisitStatus =
  | 'Scheduled'
  | 'Arrived'
  | 'Confirmed'
  | 'Checked In'
  | 'In Consultation'
  | 'Completed'
  | 'Checked Out'
  | 'Cancelled';

export interface VisitAppointment {
  appointmentId: string;
  appointmentNumber?: string;
  patientId: string;
  patientName: string;
  doctorId?: string;
  doctorName: string;
  appointmentTime: string;
  appointmentDate: string;
  visitStatus: VisitStatus;
  checkInTime?: string;
  checkOutTime?: string;
  queueToken?: string;
  queueStatus?: string;
  departmentName?: string;
  appointmentType?: string;
  symptoms?: string;
  reason?: string;
  notes?: string;
  patientPhone?: string;
  patientEmail?: string;
  patientCode?: string;
  admissionStatus?: string;
  admissionNumber?: string;
  admissionRecommended?: boolean;
  recommendedWard?: string;
  allocatedBedName?: string;
  createdAt?: string;
  updatedAt?: string;
  rawStatus?: string;
}

export type ReceptionPaymentStatus = 'Pending' | 'Paid' | 'Partial' | 'Cancelled' | 'Overdue' | 'Refunded';

export interface ReceptionBill {
  id?: number;
  billId: string;
  billNumber?: string;
  patientId: string;
  patientName: string;
  appointmentId?: string;
  doctorId?: string;
  doctorName?: string;
  consultationFee: number;
  totalAmount: number;
  paidAmount?: number;
  balanceAmount?: number;
  paymentStatus: ReceptionPaymentStatus;
  createdAt?: string;
  updatedAt?: string;
  sentToBilling?: boolean;
  tax?: number;
  discount?: number;
  discountPercent?: number;
  paymentMode?: string;
  refundAmount?: number;
  refundReason?: string;
  refundMode?: string;
  createdBy?: string;
  source?: string;
  department?: string;
  billType?: string;
  notes?: string;
  dueDate?: string;
  billDate?: string;
  itemsList?: ReceptionBillItem[];
  is_deleted?: boolean;
  is_pharmacy?: boolean;
}

export interface ReceptionBillItem {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  itemType?: string;
  gstRate?: number;
}

export interface BillSummaryDetail extends ReceptionBill {
  itemsList?: ReceptionBillItem[];
  additionalCharges?: { description: string; amount: number }[];
  notes?: string;
}

export interface DoctorOption {
  id: string;
  name: string;
  specialization?: string;
  consultation_fee?: number;
}
